import { Router, type Request, type Response } from 'express'
import { getDb, saveDb } from '../database.js'

interface SnapshotRow {
  id: number
  param_id: number
  name: string
  velocity_field: string
  lorentz_field: string
  meniscus_profile: string
  max_velocity: number
  max_lorentz_force: number
  meniscus_height_diff: number
  stirring_power: number
  created_at: string
  param_name?: string
  current?: number
  frequency?: number
  mode?: string
  casting_speed?: number
}

function mapSnapshotRow(obj: any): SnapshotRow {
  return {
    id: obj.id,
    param_id: obj.param_id,
    name: obj.name,
    velocity_field: obj.velocity_field,
    lorentz_field: obj.lorentz_field,
    meniscus_profile: obj.meniscus_profile,
    max_velocity: obj.max_velocity,
    max_lorentz_force: obj.max_lorentz_force,
    meniscus_height_diff: obj.meniscus_height_diff,
    stirring_power: obj.stirring_power,
    created_at: obj.created_at,
  }
}

function mapSnapshotWithParam(obj: any): SnapshotRow {
  return {
    ...mapSnapshotRow(obj),
    param_name: obj.param_name,
    current: obj.current,
    frequency: obj.frequency,
    mode: obj.mode,
    casting_speed: obj.casting_speed,
  }
}

const router = Router()

router.get('/', (_req: Request, res: Response) => {
  try {
    const db = getDb()
    const stmt = db.prepare(`
      SELECT s.id, s.param_id, s.name, s.velocity_field, s.lorentz_field, s.meniscus_profile,
             s.max_velocity, s.max_lorentz_force, s.meniscus_height_diff, s.stirring_power, s.created_at,
             p.name as param_name, p.current, p.frequency, p.mode, p.casting_speed
      FROM flow_snapshots s
      LEFT JOIN stirring_params p ON s.param_id = p.id
      ORDER BY s.created_at DESC
    `)
    const rows: any[] = []
    while (stmt.step()) {
      rows.push(mapSnapshotWithParam(stmt.getAsObject()))
    }
    stmt.free()
    res.json({ success: true, data: rows })
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch snapshots' })
  }
})

router.get('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const stmt = db.prepare(`
      SELECT s.id, s.param_id, s.name, s.velocity_field, s.lorentz_field, s.meniscus_profile,
             s.max_velocity, s.max_lorentz_force, s.meniscus_height_diff, s.stirring_power, s.created_at,
             p.name as param_name, p.current, p.frequency, p.mode, p.casting_speed
      FROM flow_snapshots s LEFT JOIN stirring_params p ON s.param_id = p.id WHERE s.id = ?
    `)
    stmt.bind([req.params.id])
    if (!stmt.step()) {
      stmt.free()
      res.status(404).json({ success: false, error: 'Snapshot not found' })
      return
    }
    const row = mapSnapshotWithParam(stmt.getAsObject())
    stmt.free()
    res.json({ success: true, data: row })
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch snapshot' })
  }
})

router.post('/', (req: Request, res: Response) => {
  try {
    const {
      paramId, name, velocityField, lorentzField, meniscusProfile,
      maxVelocity, maxLorentzForce, meniscusHeightDiff, stirringPower,
      current, frequency, mode, castingSpeed
    } = req.body

    if (!name) {
      res.status(400).json({ success: false, error: 'Name is required' })
      return
    }

    const db = getDb()

    let resolvedParamId = paramId
    if (!resolvedParamId) {
      db.run(
        'INSERT INTO stirring_params (name, current, frequency, mode, casting_speed) VALUES (?, ?, ?, ?, ?)',
        [`参数-${name}`, current ?? 200, frequency ?? 3, mode ?? 'rotary', castingSpeed ?? 1.2]
      )
      const idStmt = db.prepare('SELECT last_insert_rowid() as id')
      idStmt.step()
      resolvedParamId = (idStmt.getAsObject() as any).id
      idStmt.free()
    }

    db.run(`
      INSERT INTO flow_snapshots
        (param_id, name, velocity_field, lorentz_field, meniscus_profile,
         max_velocity, max_lorentz_force, meniscus_height_diff, stirring_power)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      resolvedParamId,
      name,
      JSON.stringify(velocityField ?? []),
      JSON.stringify(lorentzField ?? []),
      JSON.stringify(meniscusProfile ?? []),
      maxVelocity ?? 0,
      maxLorentzForce ?? 0,
      meniscusHeightDiff ?? 0,
      stirringPower ?? 0,
    ])

    const idStmt = db.prepare('SELECT last_insert_rowid() as id')
    idStmt.step()
    const id = (idStmt.getAsObject() as any).id
    idStmt.free()

    const stmt = db.prepare('SELECT * FROM flow_snapshots WHERE id = ?')
    stmt.bind([id])
    if (!stmt.step()) {
      stmt.free()
      res.status(500).json({ success: false, error: 'Failed to retrieve created snapshot' })
      return
    }
    const row = mapSnapshotRow(stmt.getAsObject())
    stmt.free()
    saveDb()
    res.status(201).json({ success: true, data: row })
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to create snapshot' })
  }
})

router.delete('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb()
    db.run('DELETE FROM flow_snapshots WHERE id = ?', [req.params.id])
    saveDb()
    res.json({ success: true, message: 'Deleted' })
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to delete snapshot' })
  }
})

router.post('/compare', (req: Request, res: Response) => {
  try {
    const { id1, id2 } = req.body
    if (!id1 || !id2) {
      res.status(400).json({ success: false, error: 'Both id1 and id2 are required' })
      return
    }

    const db = getDb()

    const stmt1 = db.prepare(`
      SELECT s.id, s.param_id, s.name, s.velocity_field, s.lorentz_field, s.meniscus_profile,
             s.max_velocity, s.max_lorentz_force, s.meniscus_height_diff, s.stirring_power, s.created_at,
             p.name as param_name, p.current, p.frequency, p.mode, p.casting_speed
      FROM flow_snapshots s LEFT JOIN stirring_params p ON s.param_id = p.id WHERE s.id = ?
    `)
    stmt1.bind([id1])
    if (!stmt1.step()) {
      stmt1.free()
      res.status(404).json({ success: false, error: 'Snapshot 1 not found' })
      return
    }
    const s1 = mapSnapshotWithParam(stmt1.getAsObject())
    stmt1.free()

    const stmt2 = db.prepare(`
      SELECT s.id, s.param_id, s.name, s.velocity_field, s.lorentz_field, s.meniscus_profile,
             s.max_velocity, s.max_lorentz_force, s.meniscus_height_diff, s.stirring_power, s.created_at,
             p.name as param_name, p.current, p.frequency, p.mode, p.casting_speed
      FROM flow_snapshots s LEFT JOIN stirring_params p ON s.param_id = p.id WHERE s.id = ?
    `)
    stmt2.bind([id2])
    if (!stmt2.step()) {
      stmt2.free()
      res.status(404).json({ success: false, error: 'Snapshot 2 not found' })
      return
    }
    const s2 = mapSnapshotWithParam(stmt2.getAsObject())
    stmt2.free()

    res.json({ success: true, data: { snapshot1: s1, snapshot2: s2 } })
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to compare snapshots' })
  }
})

export default router
