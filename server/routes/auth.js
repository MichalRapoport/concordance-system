'use strict';

const { Router } = require('express');
const passport = require('passport');

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const router = Router();

router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

router.get(
  '/google/callback',
  passport.authenticate('google', { failureRedirect: `${CLIENT_URL}?auth=failed` }),
  (req, res) => res.redirect(CLIENT_URL),
);

router.post('/logout', (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    res.json({ ok: true });
  });
});

router.get('/me', (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ ok: false });
  res.json({ ok: true, user: req.user });
});

module.exports = router;
