const crypto = require('crypto');
const { Campaign, Delivery, Lock, Notification, PushDevice, CHANNELS } = require('../models/notifications');
const { Booking, Trip } = require('../models/transport');
const User = require('../models/User');
const { inBackground } = require('../utils/background');
const { HOUR, MINUTE } = require('../utils/time');
const { sendDue, wants } = require('./delivery');
const { describe, topicOf } = require('./messages');
const { tripStops } = require('./trips');

const REMINDER_HOURS = [48, 24, 12, 6, 3, 1];
const CAMPAIGN_BATCH = 50;

/**
 * Writes one notification into the person's history and queues the email and
 * push messages they want. Returns null when this event was handled before.
 */
async function createNotification(user, { type, params = {}, link = '/', key, email, campaign }) {
  let notification;
  try {
    notification = await Notification.create({ user: user._id, type, params, link, key, campaign });
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }
  const topic = topicOf(type);
  const devices = await PushDevice.countDocuments({ user: user._id });
  await Delivery.insertMany(
    CHANNELS.map((channel) => {
      const code = !wants(user, topic, channel) ? 'switched-off' : channel === 'push' && !devices ? 'no-device' : '';
      return {
        notification: notification._id,
        user: user._id,
        campaign,
        channel,
        to: channel === 'email' ? email || user.email : '',
        receipt: crypto.randomBytes(18).toString('base64url'),
        ...(code && { status: 'skipped', code, nextAttemptAt: null }),
      };
    }),
  );
  return notification;
}

/** Creates a notification and sends it without letting anybody wait. */
async function notify(user, message) {
  const notification = await createNotification(user, message);
  if (notification) inBackground(() => sendDue({ filter: { notification: notification._id } }));
  return notification;
}

/* Bookings */

async function bookingFacts(booking, trip) {
  const stops = await tripStops(trip);
  const boardAt = stops.boarding.find((s) => s.name === booking.boarding)?.time || trip.departureAt;
  return {
    reference: booking.reference,
    from: trip.route.from,
    to: trip.route.to,
    operator: trip.bus.operator,
    busNumber: trip.bus.number,
    boarding: booking.boarding,
    dropping: booking.dropping,
    when: boardAt,
    passengers: booking.passengers.map((p) => ({ name: p.name, seat: p.seat })),
  };
}

/**
 * Tells the traveller about a booking. The booking itself is already saved, so
 * a problem here is written to the log and never breaks the page.
 */
async function notifyBooking(type, booking, { trip, extra = {}, key } = {}) {
  try {
    const fullTrip = trip || (await Trip.findById(booking.trip).populate('route bus'));
    const user = await User.findById(booking.user);
    if (!user) return;
    await notify(user, {
      type,
      params: { ...(await bookingFacts(booking, fullTrip)), ...extra },
      link: `/booking/${booking._id}`,
      key: key || `${type}:${booking._id}`,
      email: booking.contact.email,
    });
  } catch (error) {
    console.error('Notification could not be created:', error);
  }
}

/** Tells every passenger of a trip that it leaves at another time. */
async function notifyDelay(trip, previousMinutes) {
  const moved = (trip.delayMinutes - previousMinutes) * MINUTE;
  const bookings = await Booking.find({ trip: trip._id, status: 'confirmed' });
  for (const booking of bookings) {
    const { when } = await bookingFacts(booking, trip);
    await notifyBooking(trip.delayMinutes ? 'trip_delayed' : 'trip_on_time', booking, {
      trip,
      extra: { minutes: trip.delayMinutes, before: new Date(when - moved), note: trip.note },
      key: `schedule:${booking._id}:${Date.now()}`,
    });
  }
}

/* Reminders */

/** Creates the reminders that are due now. Safe to run as often as you like. */
async function createReminders(now = new Date()) {
  const trips = await Trip.find({
    departureAt: { $gt: now, $lte: new Date(now.getTime() + REMINDER_HOURS[0] * HOUR) },
    status: { $ne: 'cancelled' },
  }).populate('route bus');
  const tripById = new Map(trips.map((t) => [String(t._id), t]));
  const bookings = await Booking.find({ trip: { $in: trips.map((t) => t._id) }, status: 'confirmed' });
  const users = await User.find({ _id: { $in: bookings.map((b) => b.user) } });
  const userById = new Map(users.map((u) => [String(u._id), u]));

  const due = [];
  for (const booking of bookings) {
    const trip = tripById.get(String(booking.trip));
    const user = userById.get(String(booking.user));
    if (!user) continue;
    // A reminder whose time was over before the ticket was bought makes no sense.
    const hours = user.notify.reminderHours.filter((h) => {
      const at = trip.departureAt - h * HOUR;
      return at <= now && booking.payment.paidAt <= at;
    });
    if (hours.length) due.push({ booking, trip, key: `reminder:${booking._id}:${Math.min(...hours)}` });
  }
  const known = new Set(await Notification.distinct('key', { key: { $in: due.map((d) => d.key) } }));
  const fresh = due.filter((d) => !known.has(d.key));
  for (const { booking, trip, key } of fresh) await notifyBooking('trip_reminder', booking, { trip, key });
  return fresh.length;
}

/* Offers */

const offerAudience = { 'notify.offers': true, emailVerified: true };

/** Works through the members in small steps, so a stop half way loses nobody. */
async function continueCampaigns(stopAt) {
  let campaign = await Campaign.findOne({ status: 'sending' }).sort('createdAt');
  while (campaign && Date.now() < stopAt) {
    const users = await User.find({
      ...offerAudience,
      ...(campaign.lastUser && { _id: { $gt: campaign.lastUser } }),
    })
      .sort('_id')
      .limit(CAMPAIGN_BATCH);
    for (const user of users) {
      await createNotification(user, {
        type: 'offer',
        params: { texts: campaign.texts },
        link: campaign.link,
        key: `offer:${campaign._id}:${user._id}`,
        campaign: campaign._id,
      });
    }
    if (users.length) campaign.lastUser = users.at(-1)._id;
    if (users.length < CAMPAIGN_BATCH) {
      campaign.status = 'done';
      campaign.recipients = await Notification.countDocuments({ campaign: campaign._id });
    }
    await campaign.save();
    if (campaign.status === 'done') campaign = await Campaign.findOne({ status: 'sending' }).sort('createdAt');
  }
}

/* Background work */

/** Reminders, offers, first attempts that were missed, and retries. One server at a time. */
async function runDueWork({ now = new Date(), limitMs = 20000 } = {}) {
  const until = new Date(Date.now() + limitMs + 10000);
  try {
    await Lock.findOneAndUpdate(
      { _id: 'notifications', until: { $lte: new Date() } },
      { $set: { until } },
      { upsert: true },
    );
  } catch (error) {
    if (error.code === 11000) return { busy: true }; // another server is at work
    throw error;
  }
  const stopAt = Date.now() + limitMs;
  try {
    const reminders = await createReminders(now);
    await continueCampaigns(stopAt);
    const sent = await sendDue({ stopAt });
    return { reminders, sent };
  } finally {
    await Lock.updateOne({ _id: 'notifications', until }, { $set: { until: new Date(0) } });
  }
}

let lastRun = 0;
/**
 * Vercel has no program that is always running. While people use the site, each
 * visit may start the due work, at most once a minute.
 */
function workWhileVisited(req, res, next) {
  if (process.env.VERCEL && Date.now() - lastRun > MINUTE) {
    lastRun = Date.now();
    inBackground(() => runDueWork());
  }
  next();
}

/* What the website receives */

const describeDelivery = (delivery) => ({
  id: String(delivery._id),
  channel: delivery.channel,
  to: delivery.to,
  status: delivery.status,
  code: delivery.code,
  attempts: delivery.attempts,
  nextAttemptAt: delivery.status === 'retrying' ? delivery.nextAttemptAt : undefined,
  at: delivery.log.at(-1)?.at,
});

async function describeNotifications(list, language) {
  const deliveries = await Delivery.find({ notification: { $in: list.map((n) => n._id) } }).sort('channel');
  return list.map((n) => ({
    id: String(n._id),
    type: n.type,
    topic: topicOf(n.type),
    ...describe(n, language),
    note: n.params.note || undefined,
    link: n.link,
    read: Boolean(n.readAt),
    createdAt: n.createdAt,
    deliveries: deliveries.filter((d) => d.notification.equals(n._id)).map(describeDelivery),
  }));
}

module.exports = {
  REMINDER_HOURS,
  offerAudience,
  notify,
  notifyBooking,
  notifyDelay,
  createReminders,
  continueCampaigns,
  runDueWork,
  workWhileVisited,
  describeDelivery,
  describeNotifications,
};
