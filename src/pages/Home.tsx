import { useState } from 'react'
import SimulationCanvas from '@/components/SimulationCanvas'
import ControlPanel from '@/components/ControlPanel'
import DataDashboard from '@/components/DataDashboard'
import SnapshotPanel from '@/components/SnapshotPanel'
import DisplayControls from '@/components/DisplayControls'
import FrequencySpectrum from '@/components/FrequencySpectrum'
import OptimizationPanel from '@/components/OptimizationPanel'
import QualityPrediction from '@/components/QualityPrediction'
import { useSimulationStore } from '@/store/simulationStore'
import { Activity, Settings, BarChart2, Sparkles, Shield, Layers } from 'lucide-react'

type RightPanelTab = 'analysis' | 'optimization' | 'quality'

export default function Home() {
  const isRunning = useSimulationStore(s => s.isRunning)
  const viewMode = useSimulationStore(s => s.viewMode)
  const params = useSimulationStore(s => s.params)
  const [rightTab, setRightTab] = useState<RightPanelTab>('analysis')

  const rightTabs: { id: RightPanelTab; label: string; icon: any }[] = [
    { id: 'analysis', label: '频谱分析', icon: BarChart2 },
    { id: 'optimization', label: '参数优化', icon: Sparkles },
    { id: 'quality', label: '质量预测', icon: Shield }
  ]

  return (
    <div className="h-screen w-screen flex flex-col bg-[#060810] overflow-hidden">
      <header className="flex items-center justify-between px-5 py-3 border-b border-[#1e293b]/60 bg-[#0a0e1a]/90 backdrop-blur-sm shrink-0">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#ff4d00] to-[#ff8c00] flex items-center justify-center">
              <Activity size={16} className="text-white" />
            </div>
            <div className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#00d4ff] animate-pulse" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-[#e2e8f0] tracking-wide" style={{ fontFamily: 'Oxanium, monospace' }}>
              EMS 连铸模拟系统
            </h1>
            <p className="text-[10px] text-[#475569]">
              电磁搅拌连铸过程实时仿真 | MHD框架
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-[10px]">
            <span className={`inline-block w-1.5 h-1.5 rounded-full ${isRunning ? 'bg-[#10b981] animate-pulse' : 'bg-[#475569]'}`} />
            <span className={isRunning ? 'text-[#10b981]' : 'text-[#475569]'}>
              {isRunning ? '仿真运行中' : '已暂停'}
            </span>
          </div>
          <div className="px-2 py-1 rounded bg-[#1e293b]/50 text-[10px] text-[#64748b]">
            {viewMode === 'side' ? '侧视截面' : '俯视截面'}
          </div>
          <div className="px-2 py-1 rounded bg-[#1e293b]/50 text-[10px] text-[#64748b]">
            {params.mode === 'rotary' ? '旋转搅拌' : '线性搅拌'}
          </div>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        <aside className="w-64 shrink-0 p-3 pr-0 overflow-y-auto custom-scrollbar space-y-3">
          <ControlPanel />
          <DisplayControls />
          <DataDashboard />
        </aside>

        <main className="flex-1 p-3 min-w-0 flex flex-col">
          <div className="flex-1 rounded-xl border border-[#1e293b]/40 overflow-hidden shadow-2xl shadow-black/40">
            <SimulationCanvas />
          </div>
        </main>

        <aside className="w-72 shrink-0 p-3 pl-0 overflow-y-auto custom-scrollbar">
          <div className="flex mb-3 bg-[#0d1220] rounded-lg p-1 border border-[#1e293b]">
            {rightTabs.map(tab => {
              const Icon = tab.icon
              const isActive = rightTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setRightTab(tab.id)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded text-[10px] transition-all ${
                    isActive
                      ? 'bg-[rgba(0,212,255,0.15)] text-[#00d4ff]'
                      : 'text-[#64748b] hover:text-[#94a3b8]'
                  }`}
                >
                  <Icon size={12} />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>

          <div className="space-y-3">
            {rightTab === 'analysis' && (
              <>
                <FrequencySpectrum />
                <SnapshotPanel />
              </>
            )}
            {rightTab === 'optimization' && (
              <OptimizationPanel />
            )}
            {rightTab === 'quality' && (
              <QualityPrediction />
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
