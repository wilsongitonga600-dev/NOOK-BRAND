const fs = require('node:fs');
const path = require('node:path');
const pool = require('../db/postgres');

async function migrate() {
  const migrationDir = path.join(__dirname, '..', 'migrations');
  const files = fs.readdirSync(migrationDir)
    .filter((name) => /^\d+.*\.sql$/.test(name))
    .sort();

  try {
    for (const file of files) {
      const sql = fs.readFileSync(path.join(migrationDir, file), 'utf8');
      await pool.query(sql);
      console.log(`Applied migration: ${file}`);
    }
  } finally {
    await pool.end();
  }
}

migrate().catch((error) => {
  console.error('Database migration failed:', error.message);
  process.exitCode = 1;
});
