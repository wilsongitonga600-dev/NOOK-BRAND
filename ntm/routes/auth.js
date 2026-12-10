const express = require('express');
const argon2 = require('argon2');
const { rateLimit } = require('express-rate-limit');
const pool = require('../db/postgres');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again later.' },
});

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => error ? reject(error) : resolve());
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => error ? reject(error) : resolve());
  });
}

router.get('/me', (req, res) => {
  if (req.session?.adminId !== 1) {
    return res.status(401).json({ authenticated: false });
  }
  res.json({ authenticated: true, email: req.session.adminEmail });
});

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password || password.length > 128) {
      return res.status(400).json({ error: 'Enter a valid email and password.' });
    }

    const result = await pool.query(
      'SELECT id, email, password_hash FROM ntm_admin WHERE email = $1 LIMIT 1',
      [email]
    );
    const admin = result.rows[0];

    if (!admin || !(await argon2.verify(admin.password_hash, password))) {
      return res.status(401).json({ error: 'Incorrect email or password.' });
    }

    await regenerateSession(req);
    req.session.adminId = 1;
    req.session.adminEmail = admin.email;
    await saveSession(req);

    res.json({ authenticated: true, email: admin.email });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', async (req, res, next) => {
  if (!req.session) return res.json({ authenticated: false });

  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie('ntm.sid');
    res.json({ authenticated: false });
  });
});

module.exports = router;
