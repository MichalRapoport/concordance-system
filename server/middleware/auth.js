'use strict';

const requireAuth = (req, res, next) => {
  if (req.isAuthenticated()) return next();
  res.status(401).json({ ok: false, error: 'authentication required' });
};

module.exports = { requireAuth };
