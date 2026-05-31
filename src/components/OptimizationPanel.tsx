import { useState } from 'react'
import { useSimulationStore } from '@/store/simulationStore'
import { Sparkles, Target, TrendingUp, Zap, Loader2 } from 'lucide-react'

interface OptimizationPreset {
  id: string
  name: string
  description: string
  target: {
    weightVelocity?: number
    weightMeniscus?: number
    weightPower?: number
    weightUniformity?: number
  }
  constraints: {
    minCurrent?: number
    maxCurrent?: number
    minFrequency?: number
    maxFrequency?: number
    mode?: string
  }
}

const presets: OptimizationPreset[] = [
  {
    id: 'high_mixing',
    name: '强搅拌混合',
    description: '追求高流速，适用于成分均匀化',
    target: { weightVelocity: 0.5, weightMeniscus: 0.2, weightPower: 0.15, weightUniformity: 0.15 },
    constraints: { minCurrent: 200, maxCurrent: 600, minFrequency: 3, maxFrequency: 10, mode: 'rotary' }
  },
  {
    id: 'surface_quality',
    name: '表面质量优先',
    description: '控制弯月面波动，减少表面缺陷',
    target: { weightVelocity: 0.2, weightMeniscus: 0.5, weightPower: 0.15, weightUniformity: 0.15 },
    constraints: { minCurrent: 100, maxCurrent: 400, minFrequency: 2, maxFrequency: 8, mode: 'both' }
  },
  {
    id: 'energy_efficient',
    name: '节能高效',
    description: '低功率消耗，平衡搅拌效果',
    target: { weightVelocity: 0.3, weightMeniscus: 0.2, weightPower: 0.4, weightUniformity: 0.1 },
    constraints: { minCurrent: 100, maxCurrent: 400, minFrequency: 2, maxFrequency: 15, mode: 'both' }
  }
]

export default function OptimizationPanel() {
  const setParams = useSimulationStore(s => s.setParams)
  const [selectedPreset, setSelectedPreset] = useState<string>('')
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [result, setResult] = useState<{
    bestParams: { current: number; frequency: number; mode: string }
    bestMetrics: { maxVelocity: number; meniscusHeightDiff: number; stirringPower: number; fitness: number }
  } | null>(null)

  const runOptimization = async (preset: OptimizationPreset) => {
    setIsOptimizing(true)
    setSelectedPreset(preset.id)

    try {
      const response = await fetch('/api/optimization', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target: preset.target,
          constraints: preset.constraints
        })
      })

      const data = await response.json()
      if (data.success) {
        setResult({
          bestParams: data.data.bestParams,
          bestMetrics: data.data.bestMetrics
        })
      }
    } catch (error) {
      console.error('Optimization failed:', error)
    } finally {
      setIsOptimizing(false)
    }
  }

  const applyOptimizedParams = () => {
    if (result) {
      setParams({
        current: result.bestParams.current,
        frequency: result.bestParams.frequency,
        mode: result.bestParams.mode as 'rotary' | 'linear'
      })
    }
  }

  return (
    <div className="bg-[#0d1220] rounded-lg p-3 border border-[#1e293b]">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles size={14} className="text-[#a78bfa]" />
        <span className="text-xs text-[#94a3b8] font-medium">参数优化</span>
      </div>

      <div className="space-y-2 mb-3">
        {presets.map(preset => (
          <button
            key={preset.id}
            onClick={() => runOptimization(preset)}
            disabled={isOptimizing}
            className={`w-full p-2 rounded text-left transition-all ${
              selectedPreset === preset.id
                ? 'bg-[rgba(167,139,250,0.15)] border border-[rgba(167,139,250,0.4)]'
                : 'bg-[#121826] border border-[#1e293b] hover:border-[#2a3448]'
            } ${isOptimizing ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <div className="flex items-center gap-2">
              {isOptimizing && selectedPreset === preset.id ? (
                <Loader2 size={12} className="animate-spin text-[#a78bfa]" />
              ) : (
                <Target size={12} className="text-[#a78bfa]" />
              )}
              <span className="text-xs text-[#e2e8f0] font-medium">{preset.name}</span>
            </div>
            <p className="text-[10px] text-[#64748b] mt-1">{preset.description}</p>
          </button>
        ))}
      </div>

      {result && (
        <div className="bg-[#080d18] rounded p-2 border border-[#2a3448]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] text-[#64748b]">优化结果</span>
            <TrendingUp size={10} className="text-[#22c55e]" />
          </div>

          <div className="grid grid-cols-2 gap-2 mb-2">
            <div>
              <div className="text-[9px] text-[#64748b]">电流</div>
              <div className="text-sm font-bold text-[#00d4ff]" style={{ fontFamily: 'Oxanium, monospace' }}>
                {result.bestParams.current} A
              </div>
            </div>
            <div>
              <div className="text-[9px] text-[#64748b]">频率</div>
              <div className="text-sm font-bold text-[#00d4ff]" style={{ fontFamily: 'Oxanium, monospace' }}>
                {result.bestParams.frequency} Hz
              </div>
            </div>
            <div>
              <div className="text-[9px] text-[#64748b]">流速</div>
              <div className="text-sm font-bold text-[#ff4d00]" style={{ fontFamily: 'Oxanium, monospace' }}>
                {result.bestMetrics.maxVelocity.toFixed(1)} cm/s
              </div>
            </div>
            <div>
              <div className="text-[9px] text-[#64748b]">适应度</div>
              <div className="text-sm font-bold text-[#22c55e]" style={{ fontFamily: 'Oxanium, monospace' }}>
                {(result.bestMetrics.fitness * 100).toFixed(0)}%
              </div>
            </div>
          </div>

          <button
            onClick={applyOptimizedParams}
            className="w-full py-1.5 bg-[rgba(167,139,250,0.2)] border border-[rgba(167,139,250,0.4)] rounded text-[10px] text-[#e2e8f0] hover:bg-[rgba(167,139,250,0.3)] transition-all flex items-center justify-center gap-1"
          >
            <Zap size={10} />
            应用优化参数
          </button>
        </div>
      )}
    </div>
  )
}
