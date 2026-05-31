import { useState } from 'react'
import { useSimulationStore } from '@/store/simulationStore'
import { Save, Download, Trash2, Clock, ChevronRight } from 'lucide-react'

interface SnapshotRecord {
  id: number
  name: string
  current: number
  frequency: number
  mode: string
  casting_speed: number
  max_velocity: number
  max_lorentz_force: number
  meniscus_height_diff: number
  stirring_power: number
  velocity_field: string
  lorentz_field: string
  meniscus_profile: string
  created_at: string
}

export default function SnapshotPanel() {
  const params = useSimulationStore(s => s.params)
  const field = useSimulationStore(s => s.field)
  const meniscus = useSimulationStore(s => s.meniscus)
  const metrics = useSimulationStore(s => s.metrics)
  const loadSnapshot = useSimulationStore(s => s.loadSnapshot)

  const [snapshots, setSnapshots] = useState<SnapshotRecord[]>([])
  const [snapshotName, setSnapshotName] = useState('')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')

  const fetchSnapshots = async () => {
    try {
      const res = await fetch('/api/snapshots')
      const data = await res.json()
      if (data.success) setSnapshots(data.data)
    } catch {
      setMsg('获取快照列表失败')
    }
  }

  const saveSnapshot = async () => {
    if (!snapshotName.trim()) return
    setLoading(true)
    try {
      const fieldData = field.map(row =>
        row.map(p => ({
          x: p.x, y: p.y,
          vx: p.vx, vy: p.vy,
          fx: p.fx, fy: p.fy,
          speed: p.speed, forceMag: p.forceMag
        }))
      )
      const lorentzData = field.map(row =>
        row.map(p => ({ fx: p.fx, fy: p.fy, mag: p.forceMag }))
      )

      const res = await fetch('/api/snapshots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: snapshotName,
          current: params.current,
          frequency: params.frequency,
          mode: params.mode,
          castingSpeed: params.castingSpeed,
          velocityField: fieldData,
          lorentzField: lorentzData,
          meniscusProfile: meniscus,
          maxVelocity: metrics.maxVelocity,
          maxLorentzForce: metrics.maxLorentzForce,
          meniscusHeightDiff: metrics.meniscusHeightDiff,
          stirringPower: metrics.stirringPower,
        }),
      })
      const data = await res.json()
      if (data.success) {
        setMsg('快照保存成功')
        setSnapshotName('')
        fetchSnapshots()
      } else {
        setMsg('保存失败: ' + (data.error || '未知错误'))
      }
    } catch {
      setMsg('保存失败: 网络错误')
    }
    setLoading(false)
    setTimeout(() => setMsg(''), 3000)
  }

  const loadSnapshotFromServer = async (id: number) => {
    try {
      const res = await fetch(`/api/snapshots/${id}`)
      const data = await res.json()
      if (data.success && data.data) {
        const snap = data.data
        const velocityField = JSON.parse(snap.velocity_field || '[]')
        const snapParams = {
          current: snap.current ?? 200,
          frequency: snap.frequency ?? 3,
          mode: snap.mode ?? 'rotary',
          castingSpeed: snap.casting_speed ?? 1.2,
        }

        const loadedField = velocityField.length > 0
          ? velocityField.map((row: any[]) =>
              row.map((p: any) => ({
                x: p.x ?? 0,
                y: p.y ?? 0,
                vx: p.vx ?? 0,
                vy: p.vy ?? 0,
                fx: p.fx ?? 0,
                fy: p.fy ?? 0,
                speed: p.speed ?? Math.sqrt((p.vx ?? 0) ** 2 + (p.vy ?? 0) ** 2),
                forceMag: p.forceMag ?? Math.sqrt((p.fx ?? 0) ** 2 + (p.fy ?? 0) ** 2),
              }))
            )
          : field

        const loadedMeniscus = JSON.parse(snap.meniscus_profile || '[]')
        loadSnapshot({
          params: snapParams,
          field: loadedField,
          meniscus: loadedMeniscus,
        })
        setMsg('快照加载成功')
      }
    } catch {
      setMsg('加载失败: 网络错误')
    }
    setTimeout(() => setMsg(''), 3000)
  }

  const deleteSnapshot = async (id: number) => {
    try {
      await fetch(`/api/snapshots/${id}`, { method: 'DELETE' })
      fetchSnapshots()
    } catch {
      setMsg('删除失败')
    }
  }

  return (
    <div className="bg-[#111827]/90 backdrop-blur border border-[#1e293b] rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-semibold text-[#94a3b8] uppercase tracking-wider">
          快照管理
        </h3>
        <button
          onClick={fetchSnapshots}
          className="text-[10px] text-[#64748b] hover:text-[#00d4ff] transition-colors flex items-center gap-1"
        >
          <Download size={10} />
          刷新列表
        </button>
      </div>

      <div className="flex gap-2 mb-3">
        <input
          type="text"
          value={snapshotName}
          onChange={e => setSnapshotName(e.target.value)}
          placeholder="快照名称..."
          className="flex-1 bg-[#0f1525] border border-[#1e293b] rounded-lg px-3 py-1.5
            text-xs text-[#e2e8f0] placeholder-[#475569]
            focus:outline-none focus:border-[#00d4ff]/40 transition-colors"
        />
        <button
          onClick={saveSnapshot}
          disabled={loading || !snapshotName.trim()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
            bg-[#00d4ff]/15 border border-[#00d4ff]/30 text-[#00d4ff]
            hover:bg-[#00d4ff]/25 disabled:opacity-40 disabled:cursor-not-allowed
            transition-all duration-200"
        >
          <Save size={12} />
          保存
        </button>
      </div>

      {msg && (
        <div className="text-[10px] text-[#10b981] mb-2 px-1">{msg}</div>
      )}

      <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar">
        {snapshots.length === 0 ? (
          <div className="text-[10px] text-[#475569] text-center py-4">
            点击"刷新列表"加载历史快照
          </div>
        ) : (
          snapshots.map(snap => (
            <div
              key={snap.id}
              className="flex items-center gap-2 p-2 rounded-lg bg-[#0f1525]/60 border border-[#1e293b]/50
                hover:border-[#00d4ff]/20 transition-all duration-200 group"
            >
              <div className="flex-1 min-w-0">
                <div className="text-[11px] text-[#e2e8f0] font-medium truncate">
                  {snap.name}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[9px] text-[#64748b]">
                  <span className="text-[#ff4d00]/80">{snap.current}A</span>
                  <span className="text-[#00d4ff]/80">{snap.frequency}Hz</span>
                  <span className="text-[#ffcc44]/80">
                    {(snap.meniscus_height_diff ?? 0).toFixed(1)}mm
                  </span>
                  <span className="text-[#a78bfa]/80">
                    {(snap.stirring_power ?? 0).toFixed(1)}kW
                  </span>
                  <span className="flex items-center gap-0.5">
                    <Clock size={8} />
                    {snap.created_at?.slice(5, 16)}
                  </span>
                </div>
              </div>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => loadSnapshotFromServer(snap.id)}
                  className="p-1 rounded text-[#00d4ff] hover:bg-[#00d4ff]/10 transition-colors"
                  title="加载"
                >
                  <ChevronRight size={12} />
                </button>
                <button
                  onClick={() => deleteSnapshot(snap.id)}
                  className="p-1 rounded text-[#ef4444] hover:bg-[#ef4444]/10 transition-colors"
                  title="删除"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
