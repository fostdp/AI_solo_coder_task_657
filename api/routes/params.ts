import { Router, type Request, type Response } from 'express'
import { getDb, saveDb } from '../database.js'

const router = Router()

function mapParamRow(obj: any) {
  return {
    id: obj.id,
    name: obj.name,
    current: obj.current,
    frequency: obj.frequency,
    mode: obj.mode,
    castingSpeed: obj.casting_speed,
    created_at: obj.created_at,
  }
}

router.get('/', (_req: Request, res: Response) => {
  try {
    const db = getDb()
    const stmt = db.prepare('SELECT * FROM stirring_params ORDER BY created_at DESC')
    const rows: any[] = []
    while (stmt.step()) {
      rows.push(mapParamRow(stmt.getAsObject()))
    }
    stmt.free()
    res.json({ success: true, data: rows })
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch params' })
  }
})

router.get('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const stmt = db.prepare('SELECT * FROM stirring_params WHERE id = ?')
    stmt.bind([req.params.id])
    if (!stmt.step()) {
      stmt.free()
      res.status(404).json({ success: false, error: 'Param not found' })
      return
    }
    const row = mapParamRow(stmt.getAsObject())
    stmt.free()
    res.json({ success: true, data: row })
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch param' })
  }
})

router.post('/', (req: Request, res: Response) => {
  try {
    const { name, current, frequency, mode, castingSpeed } = req.body
    if (!name) {
      res.status(400).json({ success: false, error: 'Name is required' })
      return
    }
    const db = getDb()
    db.run(
      'INSERT INTO stirring_params (name, current, frequency, mode, casting_speed) VALUES (?, ?, ?, ?, ?)',
      [name, current ?? 200, frequency ?? 3, mode ?? 'rotary', castingSpeed ?? 1.2]
    )

    const idStmt = db.prepare('SELECT last_insert_rowid() as id')
    idStmt.step()
    const id = (idStmt.getAsObject() as any).id
    idStmt.free()

    const stmt = db.prepare('SELECT * FROM stirring_params WHERE id = ?')
    stmt.bind([id])
    if (!stmt.step()) {
      stmt.free()
      res.status(500).json({ success: false, error: 'Failed to retrieve created param' })
      return
    }
    const row = mapParamRow(stmt.getAsObject())
    stmt.free()
    saveDb()
    res.status(201).json({ success: true, data: row })
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to create param' })
  }
})

router.delete('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb()
    db.run('DELETE FROM stirring_params WHERE id = ?', [req.params.id])
    saveDb()
    res.json({ success: true, message: 'Deleted' })
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to delete param' })
  }
})

export default router
