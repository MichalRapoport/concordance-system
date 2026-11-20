'use strict';

const { Router } = require('express');
const passport = require('passport');
const { actorFrom } = require('#middleware/auth');
const { logEvent } = require('#services/transactionLogService');

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const router = Router();

// prompt=select_account: replaying this URL from browser history after logout
// stops at Google's account chooser instead of silently signing back in.
router.get(
  '/google',
  passport.authenticate('google', { scope: ['profile', 'email'], prompt: 'select_account' }),
);

router.get(
  '/google/callback',
  passport.authenticate('google', { failureRedirect: `${CLIENT_URL}?auth=failed` }),
  async (req, res) => {
    await logEvent({ actor: actorFrom(req), action: 'auth.login', entityType: 'session' });
    res.redirect(CLIENT_URL);
  },
);

router.post('/logout', async (req, res, next) => {
  // Read the user before logout clears it from the request.
  const actor = actorFrom(req);
  if (actor) await logEvent({ actor, action: 'auth.logout', entityType: 'session' });

  req.logout((logoutError) => {
    if (logoutError) return next(logoutError);
    req.session.destroy((destroyError) => {
      if (destroyError) return next(destroyError);
      res.clearCookie('connect.sid');
      res.json({ ok: true });
    });
  });
});

router.get('/me', (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ ok: false });
  res.json({ ok: true, user: req.user });
});

module.exports = router;
