const mongoose = require('mongoose');
const { fail } = require('./http');

/**
 * Small input checks. Every value is forced to the expected type first, so a
 * request can never pass an object such as {"$ne": null} into a query.
 */
function text(value, label, { min = 0, max = 200, field, optional = false } = {}) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (!clean) {
    if (optional) return '';
    fail(400, '{label} is required', { params: { label }, field });
  }
  if (clean.length < min) {
    fail(400, '{label} must be at least {min} characters', { params: { label, min }, field });
  }
  if (clean.length > max) {
    fail(400, '{label} must be at most {max} characters', { params: { label, max }, field });
  }
  return clean;
}

function email(value, field = 'email') {
  const clean = text(value, 'Email', { max: 160, field }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
    fail(400, 'Enter a valid email address', { field });
  }
  return clean;
}

function password(value, field = 'password') {
  const raw = typeof value === 'string' ? value : '';
  if (raw.length < 8 || raw.length > 72 || !/[a-zA-Z]/.test(raw) || !/\d/.test(raw)) {
    fail(400, 'Use 8 to 72 characters with at least one letter and one number', { field });
  }
  return raw;
}

function phone(value, field = 'phone') {
  const clean = String(value || '').replace(/[\s-]/g, '').replace(/^\+?91(?=\d{10}$)/, '');
  if (!/^[6-9]\d{9}$/.test(clean)) {
    fail(400, 'Enter a valid 10-digit Indian mobile number', { field });
  }
  return clean;
}

function oneOf(value, allowed, label, field) {
  if (!allowed.includes(value)) {
    fail(400, 'Choose a valid option for {label}', { params: { label }, field });
  }
  return value;
}

function integer(value, label, { min, max, field }) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    fail(400, '{label} must be between {min} and {max}', { params: { label, min, max }, field });
  }
  return number;
}

function id(value, label = 'Item') {
  if (typeof value !== 'string' || !mongoose.isValidObjectId(value) || value.length !== 24) {
    fail(404, '{label} not found', { params: { label } });
  }
  return value;
}

module.exports = { text, email, password, phone, oneOf, integer, id };
