import { useState, useEffect } from 'react'
import { useSimulationStore } from '@/store/simulationStore'
import { Gauge, Shield, AlertTriangle, CheckCircle, RefreshCw } from 'lucide-react'

interface QualityData {
  overallScore: number
  overallGrade: string
  surfaceQuality: {
    score: number
    grade: string
    oscillationMarkDepth: number
    meniscusStability: number
    heatFluxUniformity: number
    defectRisk: string
  }
  internalQuality: {
    score: number
    grade: string
    macrosegregationIndex: number
    inclusionFloatation: number
    equiaxedRatio: number
    porosityRisk: string
  }
  processEfficiency: {
    score: number
    grade: string
    powerDensity: number
    mixingEfficiency: number
    temperatureGradient: number
    productivityIndex: number
  }
  recommendations: {
    category: string
    priority: string
    suggestion: string
    expectedImprovement: number
  }[]
}

export default function QualityPrediction() {
  const params = useSimulationStore(s => s.params)
  const [qualityData, setQualityData] = useState<QualityData | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    predictQuality()
  }, [params.current, params.frequency, params.mode])

  const predictQuality = async () => {
    setIsLoading(true)
    try {
      const response = await fetch('/api/quality/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ params })
      })

      const data = await response.json()
      if (data.success) {
        setQualityData(data.data)
      }
    } catch (error) {
      console.error('Quality prediction failed:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const getGradeColor = (grade: string): string => {
    switch (grade) {
      case 'Excellent': return '#22c55e'
      case 'Good': return '#00d4ff'
      case 'Fair': return '#ffcc44'
      case 'Poor': return '#ff4d00'
      default: return '#64748b'
    }
  }

  const getPriorityColor = (priority: string): string => {
    switch (priority) {
      case 'high': return '#ff4d00'
      case 'medium': return '#ffcc44'
      case 'low': return '#22c55e'
      default: return '#64748b'
    }
  }

  return (
    <div className="bg-[#0d1220] rounded-lg p-3 border border-[#1e293b]">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Shield size={14} className="text-[#22c55e]" />
          <span className="text-xs text-[#94a3b8] font-medium">铸坯质量预测</span>
        </div>
        <button
          onClick={predictQuality}
          disabled={isLoading}
          className="p-1 rounded hover:bg-[#1e293b] transition-all disabled:opacity-50"
        >
          <RefreshCw size={12} className={`text-[#64748b] ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {qualityData && (
        <>
          <div className="bg-[#080d18] rounded p-3 border border-[#1e293b] mb-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] text-[#64748b]">综合评分</span>
              <div
                className="text-xs px-2 py-0.5 rounded"
                style={{
                  backgroundColor: `${getGradeColor(qualityData.overallGrade)}20`,
                  color: getGradeColor(qualityData.overallGrade)
                }}
              >
                {qualityData.overallGrade === 'Excellent' ? '优秀' :
                 qualityData.overallGrade === 'Good' ? '良好' :
                 qualityData.overallGrade === 'Fair' ? '一般' : '较差'}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative w-12 h-12">
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="24" cy="24" r="20"
                    fill="none"
                    stroke="#1e293b"
                    strokeWidth="4"
                  />
                  <circle
                    cx="24" cy="24" r="20"
                    fill="none"
                    stroke={getGradeColor(qualityData.overallGrade)}
                    strokeWidth="4"
                    strokeDasharray={`${qualityData.overallScore * 1.26} 126`}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span
                    className="text-sm font-bold"
                    style={{
                      color: getGradeColor(qualityData.overallGrade),
                      fontFamily: 'Oxanium, monospace'
                    }}
                  >
                    {qualityData.overallScore.toFixed(0)}
                  </span>
                </div>
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#64748b]">表面质量</span>
                  <span style={{ color: getGradeColor(qualityData.surfaceQuality.grade) }}>
                    {qualityData.surfaceQuality.score.toFixed(0)}
                  </span>
                </div>
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#64748b]">内部质量</span>
                  <span style={{ color: getGradeColor(qualityData.internalQuality.grade) }}>
                    {qualityData.internalQuality.score.toFixed(0)}
                  </span>
                </div>
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#64748b]">过程效率</span>
                  <span style={{ color: getGradeColor(qualityData.processEfficiency.grade) }}>
                    {qualityData.processEfficiency.score.toFixed(0)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-3">
            <div className="bg-[#080d18] rounded p-2 border border-[#1e293b]">
              <div className="text-[9px] text-[#64748b] mb-1">振痕深度</div>
              <div className="text-sm font-bold text-[#ff4d00]" style={{ fontFamily: 'Oxanium, monospace' }}>
                {qualityData.surfaceQuality.oscillationMarkDepth.toFixed(2)}
                <span className="text-xs text-[#4a5568] ml-1">mm</span>
              </div>
            </div>
            <div className="bg-[#080d18] rounded p-2 border border-[#1e293b]">
              <div className="text-[9px] text-[#64748b] mb-1">等轴晶率</div>
              <div className="text-sm font-bold text-[#22c55e]" style={{ fontFamily: 'Oxanium, monospace' }}>
                {(qualityData.internalQuality.equiaxedRatio * 100).toFixed(0)}
                <span className="text-xs text-[#4a5568] ml-1">%</span>
              </div>
            </div>
            <div className="bg-[#080d18] rounded p-2 border border-[#1e293b]">
              <div className="text-[9px] text-[#64748b] mb-1">混合效率</div>
              <div className="text-sm font-bold text-[#00d4ff]" style={{ fontFamily: 'Oxanium, monospace' }}>
                {(qualityData.processEfficiency.mixingEfficiency * 100).toFixed(0)}
                <span className="text-xs text-[#4a5568] ml-1">%</span>
              </div>
            </div>
            <div className="bg-[#080d18] rounded p-2 border border-[#1e293b]">
              <div className="text-[9px] text-[#64748b] mb-1">缺陷风险</div>
              <div className="text-sm font-bold" style={{
                fontFamily: 'Oxanium, monospace',
                color: qualityData.surfaceQuality.defectRisk === 'Very Low' ? '#22c55e' :
                       qualityData.surfaceQuality.defectRisk === 'Low' ? '#00d4ff' :
                       qualityData.surfaceQuality.defectRisk === 'Medium' ? '#ffcc44' : '#ff4d00'
              }}>
                {qualityData.surfaceQuality.defectRisk === 'Very Low' ? '极低' :
                 qualityData.surfaceQuality.defectRisk === 'Low' ? '低' :
                 qualityData.surfaceQuality.defectRisk === 'Medium' ? '中' : '高'}
              </div>
            </div>
          </div>

          {qualityData.recommendations.length > 0 && (
            <div>
              <div className="text-[10px] text-[#64748b] mb-2 flex items-center gap-1">
                <AlertTriangle size={10} />
                优化建议
              </div>
              <div className="space-y-1.5">
                {qualityData.recommendations.slice(0, 3).map((rec, i) => (
                  <div
                    key={i}
                    className="bg-[#080d18] rounded p-2 border-l-2"
                    style={{ borderLeftColor: getPriorityColor(rec.priority) }}
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      {rec.expectedImprovement > 10 ? (
                        <AlertTriangle size={10} style={{ color: getPriorityColor(rec.priority) }} />
                      ) : (
                        <CheckCircle size={10} style={{ color: getPriorityColor(rec.priority) }} />
                      )}
                      <span className="text-[9px] font-medium" style={{ color: getPriorityColor(rec.priority) }}>
                        {rec.category}
                      </span>
                      <span className="text-[9px] text-[#4a5568] ml-auto">
                        +{rec.expectedImprovement}%
                      </span>
                    </div>
                    <p className="text-[9px] text-[#94a3b8]">{rec.suggestion}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
