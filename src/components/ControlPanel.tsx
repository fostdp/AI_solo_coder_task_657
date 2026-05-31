import { useSimulationStore } from '@/store/simulationStore'
import { Play, Pause, RotateCcw, Eye, Layers } from 'lucide-react'

export default function ControlPanel() {
  const params = useSimulationStore(s => s.params)
  const isRunning = useSimulationStore(s => s.isRunning)
  const viewMode = useSimulationStore(s => s.viewMode)
  const setParams = useSimulationStore(s => s.setParams)
  const toggleRunning = useSimulationStore(s => s.toggleRunning)
  const reset = useSimulationStore(s => s.reset)
  const setViewMode = useSimulationStore(s => s.setViewMode)

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-[#111827]/90 backdrop-blur border border-[#1e293b] rounded-xl p-4">
        <h3 className="text-xs font-semibold text-[#94a3b8] uppercase tracking-wider mb-4">
          搅拌参数
        </h3>

        <div className="space-y-5">
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-xs text-[#cbd5e1]">电流强度</label>
              <span className="text-sm font-mono text-[#ff4d00] font-bold">
                {params.current.toFixed(0)} A
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={500}
              step={5}
              value={params.current}
              onChange={e => setParams({ current: +e.target.value })}
              className="w-full h-1.5 rounded-full appearance-none cursor-pointer
                bg-[#1e293b] accent-[#ff4d00]
                [&::-webkit-slider-thumb]:appearance-none
                [&::-webkit-slider-thumb]:w-4
                [&::-webkit-slider-thumb]:h-4
                [&::-webkit-slider-thumb]:rounded-full
                [&::-webkit-slider-thumb]:bg-[#ff4d00]
                [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(255,77,0,0.6)]
                [&::-webkit-slider-thumb]:cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-[#475569] mt-1">
              <span>0 A</span>
              <span>500 A</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-xs text-[#cbd5e1]">搅拌频率</label>
              <span className="text-sm font-mono text-[#00d4ff] font-bold">
                {params.frequency.toFixed(1)} Hz
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              step={0.5}
              value={params.frequency}
              onChange={e => setParams({ frequency: +e.target.value })}
              className="w-full h-1.5 rounded-full appearance-none cursor-pointer
                bg-[#1e293b] accent-[#00d4ff]
                [&::-webkit-slider-thumb]:appearance-none
                [&::-webkit-slider-thumb]:w-4
                [&::-webkit-slider-thumb]:h-4
                [&::-webkit-slider-thumb]:rounded-full
                [&::-webkit-slider-thumb]:bg-[#00d4ff]
                [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(0,212,255,0.6)]
                [&::-webkit-slider-thumb]:cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-[#475569] mt-1">
              <span>1 Hz</span>
              <span>10 Hz</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-xs text-[#cbd5e1]">铸造速度</label>
              <span className="text-sm font-mono text-[#a78bfa] font-bold">
                {params.castingSpeed.toFixed(1)} m/min
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.5}
              step={0.1}
              value={params.castingSpeed}
              onChange={e => setParams({ castingSpeed: +e.target.value })}
              className="w-full h-1.5 rounded-full appearance-none cursor-pointer
                bg-[#1e293b] accent-[#a78bfa]
                [&::-webkit-slider-thumb]:appearance-none
                [&::-webkit-slider-thumb]:w-4
                [&::-webkit-slider-thumb]:h-4
                [&::-webkit-slider-thumb]:rounded-full
                [&::-webkit-slider-thumb]:bg-[#a78bfa]
                [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(167,139,250,0.6)]
                [&::-webkit-slider-thumb]:cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-[#475569] mt-1">
              <span>0.5</span>
              <span>2.5</span>
            </div>
          </div>

          <div>
            <label className="text-xs text-[#cbd5e1] mb-2 block">搅拌模式</label>
            <div className="flex gap-2">
              <button
                onClick={() => setParams({ mode: 'rotary' })}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-all duration-200
                  border ${params.mode === 'rotary'
                    ? 'bg-[#ff4d00]/20 border-[#ff4d00]/50 text-[#ff4d00] shadow-[0_0_12px_rgba(255,77,0,0.2)]'
                    : 'bg-[#1e293b]/50 border-[#1e293b] text-[#64748b] hover:border-[#334155]'
                  }`}
              >
                旋转搅拌
              </button>
              <button
                onClick={() => setParams({ mode: 'linear' })}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-all duration-200
                  border ${params.mode === 'linear'
                    ? 'bg-[#00d4ff]/20 border-[#00d4ff]/50 text-[#00d4ff] shadow-[0_0_12px_rgba(0,212,255,0.2)]'
                    : 'bg-[#1e293b]/50 border-[#1e293b] text-[#64748b] hover:border-[#334155]'
                  }`}
              >
                线性搅拌
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[#111827]/90 backdrop-blur border border-[#1e293b] rounded-xl p-4">
        <h3 className="text-xs font-semibold text-[#94a3b8] uppercase tracking-wider mb-3">
          控制操作
        </h3>
        <div className="flex gap-2">
          <button
            onClick={toggleRunning}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-medium
              transition-all duration-200 border
              ${isRunning
                ? 'bg-[#ff4d00]/15 border-[#ff4d00]/30 text-[#ff4d00] hover:bg-[#ff4d00]/25'
                : 'bg-[#10b981]/15 border-[#10b981]/30 text-[#10b981] hover:bg-[#10b981]/25'
              }`}
          >
            {isRunning ? <Pause size={14} /> : <Play size={14} />}
            {isRunning ? '暂停' : '运行'}
          </button>
          <button
            onClick={reset}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-medium
              bg-[#1e293b]/50 border border-[#1e293b] text-[#94a3b8]
              hover:bg-[#1e293b] hover:text-[#e2e8f0] transition-all duration-200"
          >
            <RotateCcw size={14} />
            重置
          </button>
        </div>

        <div className="flex gap-2 mt-3">
          <button
            onClick={() => setViewMode('side')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[11px] font-medium
              transition-all duration-200 border ${viewMode === 'side'
                ? 'bg-[#00d4ff]/15 border-[#00d4ff]/30 text-[#00d4ff]'
                : 'bg-[#1e293b]/50 border-[#1e293b] text-[#64748b] hover:border-[#334155]'
              }`}
          >
            <Layers size={12} />
            侧视
          </button>
          <button
            onClick={() => setViewMode('top')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-[11px] font-medium
              transition-all duration-200 border ${viewMode === 'top'
                ? 'bg-[#00d4ff]/15 border-[#00d4ff]/30 text-[#00d4ff]'
                : 'bg-[#1e293b]/50 border-[#1e293b] text-[#64748b] hover:border-[#334155]'
              }`}
          >
            <Eye size={12} />
            俯视
          </button>
        </div>
      </div>
    </div>
  )
}
