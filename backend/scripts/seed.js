require('dotenv').config();
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/db');

const SEED_PASSWORD = process.env.SEED_PASSWORD || 'ChangeMe123!';

function upsertOrg(name) {
  const existing = db.prepare('SELECT * FROM organizations WHERE name = ?').get(name);
  if (existing) return existing;
  const id = uuidv4();
  db.prepare('INSERT INTO organizations (id, name) VALUES (?, ?)').run(id, name);
  return db.prepare('SELECT * FROM organizations WHERE id = ?').get(id);
}

function upsertUser(orgId, email, role, passwordHash) {
  const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (existing) return existing;
  const id = uuidv4();
  db.prepare(`
    INSERT INTO users (id, org_id, email, password_hash, role)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, orgId, email, passwordHash, role);
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

async function main() {
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12);

  const alpha = upsertOrg('Org Alpha');
  const bravo = upsertOrg('Org Bravo');

  upsertUser(alpha.id, 'admin@alpha.example', 'admin', passwordHash);
  upsertUser(alpha.id, 'analyst@alpha.example', 'analyst', passwordHash);
  upsertUser(bravo.id, 'admin@bravo.example', 'admin', passwordHash);
  upsertUser(bravo.id, 'analyst@bravo.example', 'analyst', passwordHash);

  console.log('Seed complete.');
  console.log(`Org Alpha: ${alpha.id}`);
  console.log(`Org Bravo: ${bravo.id}`);
  console.log(`Demo password for all seeded users: ${SEED_PASSWORD}`);
  console.log('Change these credentials before any real use.');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
