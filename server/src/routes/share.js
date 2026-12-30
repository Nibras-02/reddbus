const express = require('express');
const mongoose = require('mongoose');
const { env } = require('../config/env');
const { Post } = require('../models/community');
const { escapeHtml } = require('../services/mailer');

const router = express.Router();

const siteUrl = (req) => env.publicUrl || `${req.protocol}://${req.get('host')}`;

/**
 * The link that people share. WhatsApp, Facebook and X read the title, text and
 * photo from here to draw a preview card. A person is sent on to the post.
 */
router.get('/:id', async (req, res) => {
  const site = siteUrl(req);
  const post = mongoose.isValidObjectId(req.params.id)
    ? await Post.findOne({ _id: req.params.id, status: 'published' })
    : null;
  const via = /^[a-z]{1,12}$/.test(req.query.via) ? req.query.via : 'link';
  const target = post ? `${site}/community/post/${post._id}?ref=share&via=${via}` : `${site}/community`;
  const title = post ? post.title : 'ReddBus travel community';
  const text = post ? post.body.replace(/\s+/g, ' ').slice(0, 180) : 'Bus journey stories, tips and photos from travellers.';
  const image = post?.photos.length ? `${site}/api/photos/${post.photos[0]}` : `${site}/share-cover.jpg`;
  const [t, d, i, u] = [title, text, image, target].map(escapeHtml);
  res
    .status(post ? 200 : 404)
    .set('Cache-Control', 'public, max-age=300')
    .type('html')
    .send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${t} | ReddBus</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${d}">
<meta property="og:site_name" content="ReddBus">
<meta property="og:type" content="article">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:image" content="${i}">
<meta property="og:url" content="${escapeHtml(`${site}/s/${req.params.id}`)}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${u}">
</head><body><p><a href="${u}">Open this post on ReddBus</a></p></body></html>`);
});

module.exports = router;
