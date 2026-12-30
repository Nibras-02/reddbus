// Every bus runs on Indian time, whatever time zone the server is in.
const IST_OFFSET_MS = 330 * 60 * 1000;
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** 'YYYY-MM-DD' in India for a moment in time. */
const istDate = (moment = new Date()) =>
  new Date(moment.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);

/** The moment when an Indian clock shows this date and 'HH:mm'. */
const istMoment = (date, time) => new Date(`${date}T${time}:00+05:30`);

const addDays = (date, days) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

/** 0 is Sunday. */
const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

function isRealDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

module.exports = { MINUTE, HOUR, DAY, istDate, istMoment, addDays, weekday, isRealDate };
