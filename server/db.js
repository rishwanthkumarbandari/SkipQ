const Database = require('better-sqlite3')
const bcrypt = require('bcryptjs')

const db = new Database(process.env.DB_PATH || 'skipq.db')
db.pragma('journal_mode = WAL')

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer'
);
CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  prefix TEXT NOT NULL,
  avg_minutes REAL NOT NULL DEFAULT 5,
  counters INTEGER NOT NULL DEFAULT 2,
  paused INTEGER NOT NULL DEFAULT 0,
  seq INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  service_id INTEGER NOT NULL REFERENCES services(id),
  user_id INTEGER REFERENCES users(id),
  guest_name TEXT,
  number INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting',
  counter INTEGER,
  created_at INTEGER NOT NULL,
  called_at INTEGER,
  done_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_tokens_queue ON tokens(service_id, status, number);
CREATE TABLE IF NOT EXISTS ratings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_id INTEGER NOT NULL UNIQUE REFERENCES tokens(id),
  service_id INTEGER NOT NULL REFERENCES services(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  stars INTEGER NOT NULL,
  comment TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
`)

const hasCol = (t, c) => db.prepare(`PRAGMA table_info(${t})`).all().some(x => x.name === c)
if (!hasCol('users', 'phone')) db.exec('ALTER TABLE users ADD COLUMN phone TEXT')

if (!db.prepare('SELECT COUNT(*) c FROM services').get().c) {
  const add = db.prepare('INSERT INTO services(name,category,prefix,avg_minutes) VALUES(?,?,?,?)')
  add.run('City General Hospital', 'Hospital', 'H', 8)
  add.run('Metro Bank – Main Branch', 'Bank', 'B', 5)
  add.run('Government Services Centre', 'Government', 'G', 10)
  add.run('State University Registrar', 'College', 'C', 6)
  add.run('Customer Support Centre', 'Support', 'S', 4)
}

if (!db.prepare("SELECT 1 FROM users WHERE role='admin'").get()) {
  db.prepare('INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)')
    .run('Admin', 'admin@skipq.app', bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'admin123', 10), 'admin')
}
require('./migrate').migrateAndSeed(db)

module.exports = db