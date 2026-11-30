'use strict';

const { Router } = require('express');
const passport = require('passport');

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
  (req, res) => res.redirect(CLIENT_URL),
);

// Test-only sign-in for automated browser tests, which cannot get past
// Google's login. The route only exists when E2E_AUTH=1 outside production.
if (process.env.E2E_AUTH === '1' && process.env.NODE_ENV !== 'production') {
  const TEST_USER = { id: 'e2e-user', name: 'E2E Tester', email: 'e2e@example.test', avatar: null };
  router.post('/test-login', (req, res, next) =>
    req.login(TEST_USER, (loginError) => {
      if (loginError) return next(loginError);
      res.json({ ok: true, user: TEST_USER });
    }),
  );
}

router.post('/logout', (req, res, next) => {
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
