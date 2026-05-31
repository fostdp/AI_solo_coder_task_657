import { useSimulationStore } from '@/store/simulationStore'
import { Eye, EyeOff, Layers, Waves, Zap, ArrowRight } from 'lucide-react'

export default function DisplayControls() {
  const drawOptions = useSimulationStore(s => s.drawOptions)
  const setDrawOptions = useSimulationStore(s => s.setDrawOptions)

  const controls = [
    {
      key: 'showVectors',
      label: '速度矢量',
      icon: ArrowRight,
      color: '#00d4ff'
    },
    {
      key: 'showMeniscus',
      label: '弯月面',
      icon: Waves,
      color: '#ffcc44'
    },
    {
      key: 'showParticles',
      label: '流迹粒子',
      icon: Layers,
      color: '#ff8833'
    },
    {
      key: 'showLorentz',
      label: '洛伦兹力',
      icon: Zap,
      color: '#a78bfa'
    }
  ] as const

  return (
    <div className="bg-[#0d1220] rounded-lg p-3 border border-[#1e293b]">
      <div className="flex items-center gap-2 mb-3">
        <Eye size={14} className="text-[#94a3b8]" />
        <span className="text-xs text-[#94a3b8] font-medium">显示控制</span>
      </div>

      <div className="space-y-2">
        {controls.map(ctrl => {
          const Icon = ctrl.icon
          const isActive = drawOptions[ctrl.key]
          return (
            <button
              key={ctrl.key}
              onClick={() => setDrawOptions({ [ctrl.key]: !isActive })}
              className={`w-full flex items-center gap-2 px-2 py-1.5 rounded transition-all ${
                isActive
                  ? 'bg-[rgba(0,212,255,0.1)] border border-[rgba(0,212,255,0.3)]'
                  : 'bg-[#121826] border border-[#1e293b] hover:border-[#2a3448]'
              }`}
            >
              <Icon
                size={12}
                style={{ color: isActive ? ctrl.color : '#4a5568' }}
              />
              <span className={`text-xs flex-1 text-left ${
                isActive ? 'text-[#e2e8f0]' : 'text-[#64748b]'
              }`}>
                {ctrl.label}
              </span>
              {isActive ? (
                <Eye size={10} className="text-[#00d4ff]" />
              ) : (
                <EyeOff size={10} className="text-[#4a5568]" />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
