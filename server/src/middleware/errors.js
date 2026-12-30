const { HttpError } = require('../utils/http');

function notFound(req, res) {
  const message = 'This address does not exist';
  res.status(404).json({ message, template: message, params: {} });
}

// Express recognises an error handler by its four arguments.
// eslint-disable-next-line no-unused-vars
function onError(error, req, res, next) {
  if (error instanceof HttpError) {
    const { status, message, template, params, field, code } = error;
    return res.status(status).json({ message, template, params, field, code });
  }
  let status = 500;
  let message = 'Something went wrong on our side. Please try again.';
  if (error.type === 'entity.too.large') {
    status = 413;
    message = 'That file is too large';
  } else if (error.type === 'entity.parse.failed') {
    status = 400;
    message = 'The request could not be read';
  } else if (error.code === 11000) {
    status = 409;
    message = 'That already exists';
  } else if (error.name === 'MongooseServerSelectionError') {
    status = 503;
    message = 'The database cannot be reached right now';
  }
  if (status >= 500) console.error(error);
  return res.status(status).json({ message, template: message, params: {} });
}

module.exports = { notFound, onError };
