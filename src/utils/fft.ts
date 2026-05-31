export interface FFTResult {
  frequencies: number[]
  magnitudes: number[]
  phases: number[]
  dominantFrequency: number
  dominantMagnitude: number
}

export function computeFFT(
  signal: number[],
  sampleRate: number
): FFTResult {
  const n = signal.length
  const powerOf2 = Math.pow(2, Math.floor(Math.log2(n)))
  const paddedSignal = signal.slice(0, powerOf2)

  const N = paddedSignal.length
  const magnitudes: number[] = []
  const phases: number[] = []
  const frequencies: number[] = []

  for (let k = 0; k < N / 2; k++) {
    let re = 0
    let im = 0
    for (let t = 0; t < N; t++) {
      const angle = (-2 * Math.PI * k * t) / N
      re += paddedSignal[t] * Math.cos(angle)
      im += paddedSignal[t] * Math.sin(angle)
    }

    const magnitude = Math.sqrt(re * re + im * im) / N
    const phase = Math.atan2(im, re)

    magnitudes.push(magnitude)
    phases.push(phase)
    frequencies.push((k * sampleRate) / N)
  }

  let maxMag = 0
  let maxIdx = 0
  for (let i = 1; i < magnitudes.length; i++) {
    if (magnitudes[i] > maxMag) {
      maxMag = magnitudes[i]
      maxIdx = i
    }
  }

  return {
    frequencies,
    magnitudes,
    phases,
    dominantFrequency: frequencies[maxIdx],
    dominantMagnitude: maxMag
  }
}

export function generateMeniscusTimeSeries(
  params: { frequency: number; mode: string },
  duration: number = 2,
  sampleRate: number = 100
): { time: number[]; signal: number[] } {
  const n = Math.floor(duration * sampleRate)
  const time: number[] = []
  const signal: number[] = []

  const omega = 2 * Math.PI * params.frequency
  const amp = 0.005 * (params.frequency / 5)

  for (let i = 0; i < n; i++) {
    const t = i / sampleRate
    time.push(t)

    let h: number
    if (params.mode === 'rotary') {
      h = amp * Math.cos(omega * t * 0.1) *
        (1 + 0.2 * Math.sin(3 * omega * t * 0.1)) +
        0.2 * amp * Math.sin(2 * omega * t * 0.1)
    } else {
      h = amp * Math.cos(omega * t * 0.1) *
        Math.cos(2 * Math.PI * 0.5) +
        0.3 * amp * Math.sin(omega * t * 0.1)
    }

    signal.push(h)
  }

  return { time, signal }
}

export function normalizeArray(arr: number[]): number[] {
  const max = Math.max(...arr)
  const min = Math.min(...arr)
  const range = max - min || 1
  return arr.map(v => (v - min) / range)
}

export function getFrequencyBandPower(
  fft: FFTResult,
  lowFreq: number,
  highFreq: number
): number {
  let power = 0
  for (let i = 0; i < fft.frequencies.length; i++) {
    if (fft.frequencies[i] >= lowFreq && fft.frequencies[i] <= highFreq) {
      power += fft.magnitudes[i] * fft.magnitudes[i]
    }
  }
  return power
}
