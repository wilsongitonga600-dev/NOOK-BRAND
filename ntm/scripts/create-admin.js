const argon2 = require('argon2');
const pool = require('../db/postgres');

async function createAdmin() {
  const email = String(process.env.NTM_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.NTM_ADMIN_PASSWORD || '';

  if (!/^\S+@\S+\.\S+$/.test(email)) {
    throw new Error('Set NTM_ADMIN_EMAIL to a valid email address.');
  }
  if (password.length < 14 || password.length > 128) {
    throw new Error('NTM_ADMIN_PASSWORD must be between 14 and 128 characters.');
  }

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  await pool.query(
    `INSERT INTO ntm_admin (id, email, password_hash)
     VALUES (1, $1, $2)
     ON CONFLICT (id) DO UPDATE
       SET email = EXCLUDED.email,
           password_hash = EXCLUDED.password_hash,
           updated_at = NOW()`,
    [email, passwordHash]
  );

  console.log('NTM admin credentials created/updated.');
}

createAdmin()
  .catch((error) => {
    console.error('Could not create NTM admin:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
