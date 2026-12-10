const express = require('express');
const path = require('node:path');

// Keep the existing SQLite data layer available while the PostgreSQL
// migration is developed. PostgreSQL authentication is enabled when
// DATABASE_URL is configured; the frontend is not switched in this stage.
let db;
try {
  db = require('./db/database');
} catch (err) {
  console.error('Failed to open the existing SQLite database:', err.message);
  console.error('Check that ./data is writable and that Node >= 22.5 is in use.');
  process.exit(1);
}

const app = express();
const authEnabled = Boolean(process.env.DATABASE_URL);
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

if (process.env.DATABASE_URL) {
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    console.error('SESSION_SECRET must be configured with at least 32 characters.');
    process.exit(1);
  }

  const session = require('express-session');
  const PgSession = require('connect-pg-simple')(session);
  const pool = require('./db/postgres');

  app.use(session({
    name: 'ntm.sid',
    store: new PgSession({
      pool,
      tableName: 'ntm_sessions',
      createTableIfMissing: true,
    }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 8 * 60 * 60 * 1000,
      path: '/',
    },
  }));

  app.use('/api/auth', require('./routes/auth'));
} else {
  app.use('/api/auth', (req, res) => {
    res.status(503).json({ error: 'PostgreSQL authentication is not configured.' });
  });
}

// The legacy SQLite endpoints are protected whenever PostgreSQL auth is
// enabled. They remain available without auth only for local development.
const legacyApiGuards = authEnabled ? [require('./middleware/require-admin')] : [];
app.use('/api/tasks', ...legacyApiGuards, require('./routes/tasks'));
app.use('/api/categories', ...legacyApiGuards, require('./routes/categories'));
app.use('/api/stats', ...legacyApiGuards, require('./routes/stats'));
app.use('/api/settings', ...legacyApiGuards, require('./routes/settings'));

app.get('/api/health', (req, res) => {
  try {
    db.prepare('SELECT 1').get();
    res.json({
      ok: true,
      db: 'sqlite-legacy',
      postgresAuth: authEnabled,
    });
  } catch (err) {
    res.status(500).json({ ok: false, db: 'unreachable' });
  }
});

// Fallback 404 for unknown API routes.
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, () => {
  console.log(`NTM running at http://localhost:${PORT}`);
});
