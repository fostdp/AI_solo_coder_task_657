import { useState, useEffect, useMemo } from 'react'
import { useSimulationStore } from '@/store/simulationStore'
import { computeFFT, generateMeniscusTimeSeries, getFrequencyBandPower } from '@/utils/fft'
import { Activity, BarChart3, Waves } from 'lucide-react'

export default function FrequencySpectrum() {
  const params = useSimulationStore(s => s.params)
  const meniscusHeightDiff = useSimulationStore(s => s.metrics.meniscusHeightDiff)

  const [fftData, setFftData] = useState<{
    frequencies: number[]
    magnitudes: number[]
    dominantFreq: number
    dominantMag: number
    lowBandPower: number
    midBandPower: number
    highBandPower: number
  } | null>(null)

  useEffect(() => {
    const { signal } = generateMeniscusTimeSeries(
      { frequency: params.frequency, mode: params.mode },
      4,
      128
    )

    const fft = computeFFT(signal, 128)

    const lowBandPower = getFrequencyBandPower(fft, 0, 1)
    const midBandPower = getFrequencyBandPower(fft, 1, 5)
    const highBandPower = getFrequencyBandPower(fft, 5, 20)

    setFftData({
      frequencies: fft.frequencies,
      magnitudes: fft.magnitudes,
      dominantFreq: fft.dominantFrequency,
      dominantMag: fft.dominantMagnitude,
      lowBandPower,
      midBandPower,
      highBandPower
    })
  }, [params.frequency, params.mode])

  const maxMag = useMemo(() => {
    if (!fftData) return 1
    return Math.max(...fftData.magnitudes) * 1.1
  }, [fftData])

  const getBarColor = (freq: number): string => {
    if (freq < 1) return '#22c55e'
    if (freq < 5) return '#00d4ff'
    return '#ff4d00'
  }

  return (
    <div className="bg-[#0d1220] rounded-lg p-3 border border-[#1e293b]">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Activity size={14} className="text-[#00d4ff]" />
          <span className="text-xs text-[#94a3b8] font-medium">弯月面频谱分析</span>
        </div>
        <Waves size={12} className="text-[#ffcc44]" />
      </div>

      <div className="mb-3">
        <div className="h-24 bg-[#080d18] rounded border border-[#1e293b] p-2 relative overflow-hidden">
          {fftData && (
            <div className="flex items-end gap-px h-full w-full">
              {fftData.frequencies.slice(0, 32).map((freq, i) => {
                const height = (fftData.magnitudes[i] / maxMag) * 100
                return (
                  <div
                    key={i}
                    className="flex-1 rounded-t"
                    style={{
                      height: `${height}%`,
                      backgroundColor: getBarColor(freq),
                      opacity: 0.8
                    }}
                    title={`${freq.toFixed(1)} Hz: ${(fftData.magnitudes[i] * 1000).toFixed(2)} mm`}
                  />
                )
              })}
            </div>
          )}
          <div className="absolute bottom-0 left-0 right-0 h-px bg-[#1e293b]" />
        </div>
        <div className="flex justify-between mt-1 text-[10px] text-[#4a5568]">
          <span>0 Hz</span>
          <span>10 Hz</span>
          <span>20 Hz</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="bg-[#080d18] rounded p-2 border border-[#1e293b]">
          <div className="text-[10px] text-[#64748b] mb-1">主频</div>
          <div className="text-lg font-bold text-[#00d4ff]" style={{ fontFamily: 'Oxanium, monospace' }}>
            {fftData?.dominantFreq.toFixed(2)}
            <span className="text-xs text-[#4a5568] ml-1">Hz</span>
          </div>
        </div>
        <div className="bg-[#080d18] rounded p-2 border border-[#1e293b]">
          <div className="text-[10px] text-[#64748b] mb-1">波高</div>
          <div className="text-lg font-bold text-[#ffcc44]" style={{ fontFamily: 'Oxanium, monospace' }}>
            {meniscusHeightDiff.toFixed(2)}
            <span className="text-xs text-[#4a5568] ml-1">mm</span>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-[10px] text-[#64748b] flex items-center gap-1">
          <BarChart3 size={10} />
          频谱能量分布
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded bg-[#22c55e]" />
            <span className="text-[10px] text-[#94a3b8] w-16">低频 (0-1Hz)</span>
            <div className="flex-1 h-2 bg-[#121826] rounded overflow-hidden">
              <div
                className="h-full bg-[#22c55e]"
                style={{ width: `${Math.min((fftData?.lowBandPower ?? 0) * 100, 100)}%` }}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded bg-[#00d4ff]" />
            <span className="text-[10px] text-[#94a3b8] w-16">中频 (1-5Hz)</span>
            <div className="flex-1 h-2 bg-[#121826] rounded overflow-hidden">
              <div
                className="h-full bg-[#00d4ff]"
                style={{ width: `${Math.min((fftData?.midBandPower ?? 0) * 100, 100)}%` }}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded bg-[#ff4d00]" />
            <span className="text-[10px] text-[#94a3b8] w-16">高频 (5-20Hz)</span>
            <div className="flex-1 h-2 bg-[#121826] rounded overflow-hidden">
              <div
                className="h-full bg-[#ff4d00]"
                style={{ width: `${Math.min((fftData?.highBandPower ?? 0) * 100, 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
