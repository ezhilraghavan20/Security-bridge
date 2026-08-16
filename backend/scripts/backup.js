#!/usr/bin/env node
/**
 * backup.js — online SQLite backup using better-sqlite3's built-in
 * Database.backup() which wraps SQLite's official online-backup API.
 *
 * Safe to run while the app is live: the backup API acquires only
 * brief shared locks between pages, so it does not block reads or writes.
 *
 * Usage:
 *   node scripts/backup.js                      # timestamped file in ./backups/
 *   node scripts/backup.js /path/to/output.db   # explicit path
 *
 * Suggested cron (daily at 02:00, keeping 30 days):
 *   0 2 * * * cd /app && node scripts/backup.js >> /app/logs/backup.log 2>&1
 *   0 3 * * * find /app/backups -name "*.db" -mtime +30 -delete
 */

require('dotenv').config();
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || './data/security_bridge.db';
const BACKUP_DIR = process.env.BACKUP_DIR || './backups';

if (!fs.existsSync(DB_PATH)) {
  console.error(`Source database not found: ${DB_PATH}`);
  process.exit(1);
}

fs.mkdirSync(BACKUP_DIR, { recursive: true });

const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const dest = process.argv[2] || path.join(BACKUP_DIR, `security_bridge_${timestamp}.db`);

console.log(`[${new Date().toISOString()}] Backup starting: ${DB_PATH} → ${dest}`);

const db = new Database(DB_PATH, { readonly: true });

db.backup(dest)
  .then(() => {
    const sizeMB = (fs.statSync(dest).size / 1024 / 1024).toFixed(2);
    console.log(`[${new Date().toISOString()}] Backup complete: ${dest} (${sizeMB} MB)`);
    db.close();
  })
  .catch((err) => {
    console.error(`[${new Date().toISOString()}] Backup failed:`, err.message);
    db.close();
    process.exit(1);
  });
