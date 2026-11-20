'use strict';

const requireAuth = (req, res, next) => {
  if (req.isAuthenticated()) return next();
  res.status(401).json({ ok: false, error: 'authentication required' });
};

// Who is making the request, as recorded in transactions_log.
const actorFrom = (req) => (req.user ? { id: req.user.id, email: req.user.email } : null);

module.exports = { requireAuth, actorFrom };
