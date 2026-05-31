import initSqlJs, { type Database as SqlJsDatabase } from 'sql.js'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const dataDir = path.join(__dirname, '..', 'data')
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

const dbPath = path.join(dataDir, 'simulation.db')

let db: SqlJsDatabase

function saveDb() {
  if (!db) return
  const data = db.export()
  const buffer = Buffer.from(data)
  fs.writeFileSync(dbPath, buffer)
}

export async function initDatabase(): Promise<SqlJsDatabase> {
  const SQL = await initSqlJs()

  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath)
    db = new SQL.Database(fileBuffer)
  } else {
    db = new SQL.Database()
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS stirring_params (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      current REAL NOT NULL DEFAULT 200,
      frequency REAL NOT NULL DEFAULT 3,
      mode TEXT NOT NULL DEFAULT 'rotary',
      casting_speed REAL NOT NULL DEFAULT 1.2,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)

  db.run(`
    CREATE TABLE IF NOT EXISTS flow_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      param_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      velocity_field TEXT NOT NULL,
      lorentz_field TEXT NOT NULL,
      meniscus_profile TEXT NOT NULL,
      max_velocity REAL NOT NULL,
      max_lorentz_force REAL NOT NULL,
      meniscus_height_diff REAL NOT NULL,
      stirring_power REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (param_id) REFERENCES stirring_params(id) ON DELETE CASCADE
    )
  `)

  db.run(`CREATE INDEX IF NOT EXISTS idx_snapshots_param_id ON flow_snapshots(param_id)`)
  db.run(`CREATE INDEX IF NOT EXISTS idx_snapshots_created ON flow_snapshots(created_at)`)

  saveDb()
  return db
}

export function getDb(): SqlJsDatabase {
  return db
}

export { saveDb }
