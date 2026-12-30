/**
 * Errors carry an untranslated template and its values, so the website can
 * translate the sentence instead of showing raw server text.
 */
class HttpError extends Error {
  constructor(status, template, { params = {}, field, code } = {}) {
    super(template.replace(/\{(\w+)\}/g, (all, key) => (key in params ? params[key] : all)));
    Object.assign(this, { status, template, params, field, code });
  }
}

const fail = (status, template, options) => {
  throw new HttpError(status, template, options);
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Reads one page number from the query string and turns it into skip/limit. */
function paging(query, defaultLimit = 10, maxLimit = 50) {
  const page = Math.min(1000, Math.max(1, Number.parseInt(query.page, 10) || 1));
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

module.exports = { HttpError, fail, escapeRegex, paging };
