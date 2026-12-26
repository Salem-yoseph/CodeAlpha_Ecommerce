const jwt = require('jsonwebtoken');
const { get } = require('../db');
const { JWT_SECRET } = require('../config');

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ error: 'Authentication token is missing.' });
    }

    let payload;
    try {
      payload = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      const message =
        err.name === 'TokenExpiredError'
          ? 'Your session has expired. Please sign in again.'
          : 'Invalid authentication token. Please sign in again.';
      return res.status(401).json({ error: message });
    }

    const user = await get(
      'SELECT id, name, email, created_at FROM users WHERE id = ?',
      [payload.sub]
    );

    if (!user) {
      return res.status(401).json({ error: 'Account no longer exists. Please sign in again.' });
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { requireAuth };
