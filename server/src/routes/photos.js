const express = require('express');
const { Photo, Post } = require('../models/community');
const { requireVerified } = require('../middleware/auth');
const { writeLimiter } = require('../middleware/limits');
const { canSee } = require('../services/community');
const check = require('../utils/validate');
const { fail } = require('../utils/http');
const { DAY } = require('../utils/time');

const router = express.Router();
const MAX_UNUSED = 12;

/** Looks at the first bytes, because the file name and type can be faked. */
function imageType(data) {
  if (data.length < 12) return null;
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg';
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

router.post(
  '/',
  writeLimiter,
  requireVerified,
  express.raw({ type: 'image/*', limit: '2mb' }),
  async (req, res) => {
    const contentType = Buffer.isBuffer(req.body) ? imageType(req.body) : null;
    if (!contentType) fail(400, 'Use a JPG, PNG or WebP photo', { field: 'photos' });
    if ((await Photo.countDocuments({ owner: req.user._id, post: null })) >= MAX_UNUSED) {
      fail(429, 'You have too many unused photos. Publish your post first.', { field: 'photos' });
    }
    const photo = await Photo.create({
      owner: req.user._id,
      contentType,
      data: req.body,
      expiresAt: new Date(Date.now() + DAY),
    });
    res.status(201).json({ id: String(photo._id) });
  },
);

router.get('/:id', async (req, res) => {
  const photo = await Photo.findById(check.id(req.params.id, 'Photo'));
  if (!photo) fail(404, '{label} not found', { params: { label: 'Photo' } });
  // A photo follows its post: when the post is taken down, the photo goes too.
  const post = photo.post && (await Post.findById(photo.post).select('status author'));
  const isPublic = post?.status === 'published';
  const allowed = post ? canSee(post, req.user) : req.user?._id.equals(photo.owner);
  if (!allowed) fail(404, '{label} not found', { params: { label: 'Photo' } });
  res.set({
    'Content-Type': photo.contentType,
    'Cache-Control': isPublic ? 'public, max-age=3600' : 'private, no-store',
    'Content-Disposition': 'inline',
  });
  res.send(photo.data);
});

module.exports = router;
