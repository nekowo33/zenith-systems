class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Wraps async route handlers so rejected promises reach errorHandler.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function notFound(req, res) {
  res.status(404).json({ error: `No route for ${req.method} ${req.originalUrl}` });
}

const DB_DOWN = ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET', '57P01', '08006', '08001', 'XX000'];

// Every error leaves the API in the same shape: { "error": "message" }
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large' });
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err.code === '23514') return res.status(400).json({ error: 'That value breaks a database rule (' + (err.constraint || 'check') + ')' });
  if (DB_DOWN.includes(err.code) || /timeout|terminat/i.test(err.message || ''))
    return res.status(503).json({ error: 'The database is not reachable right now. Please try again in a moment.' });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
}

module.exports = { HttpError, wrap, notFound, errorHandler };
