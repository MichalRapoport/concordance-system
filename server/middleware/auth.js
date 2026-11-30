'use strict';

// Lets the request through only for a signed-in user.
const requireAuth = (req, res, next) => {
  if (req.isAuthenticated()) return next();
  res.status(401).json({ ok: false, error: 'authentication required' });
};

module.exports = { requireAuth };
