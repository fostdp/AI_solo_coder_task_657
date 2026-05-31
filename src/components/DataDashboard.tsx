import { useSimulationStore } from '@/store/simulationStore'
import { Zap, Wind, Waves, Gauge } from 'lucide-react'

export default function DataDashboard() {
  const metrics = useSimulationStore(s => s.metrics)

  const cards = [
    {
      label: '最大流速',
      value: metrics.maxVelocity.toFixed(2),
      unit: 'm/s',
      icon: Wind,
      color: '#ff4d00',
      bgColor: 'rgba(255,77,0,0.1)',
      borderColor: 'rgba(255,77,0,0.2)',
    },
    {
      label: '最大洛伦兹力',
      value: metrics.maxLorentzForce.toFixed(3),
      unit: 'kN/m³',
      icon: Zap,
      color: '#00d4ff',
      bgColor: 'rgba(0,212,255,0.1)',
      borderColor: 'rgba(0,212,255,0.2)',
    },
    {
      label: '弯月面高度差',
      value: metrics.meniscusHeightDiff.toFixed(2),
      unit: 'mm',
      icon: Waves,
      color: '#ffcc44',
      bgColor: 'rgba(255,204,68,0.1)',
      borderColor: 'rgba(255,204,68,0.2)',
    },
    {
      label: '搅拌功率',
      value: metrics.stirringPower.toFixed(2),
      unit: 'kW/m³',
      icon: Gauge,
      color: '#a78bfa',
      bgColor: 'rgba(167,139,250,0.1)',
      borderColor: 'rgba(167,139,250,0.2)',
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-2">
      {cards.map(card => {
        const Icon = card.icon
        return (
          <div
            key={card.label}
            className="rounded-lg p-3 border transition-all duration-300"
            style={{
              background: card.bgColor,
              borderColor: card.borderColor,
            }}
          >
            <div className="flex items-center gap-1.5 mb-1.5">
              <Icon size={11} style={{ color: card.color }} />
              <span className="text-[10px] text-[#94a3b8]">{card.label}</span>
            </div>
            <div className="flex items-baseline gap-1">
              <span
                className="text-lg font-bold tabular-nums tracking-tight"
                style={{ color: card.color, fontFamily: 'Oxanium, monospace' }}
              >
                {card.value}
              </span>
              <span className="text-[10px] text-[#64748b]">{card.unit}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
