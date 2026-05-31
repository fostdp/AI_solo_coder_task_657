import type { FieldPoint, Particle } from '@/utils/physics'

const COLOR_SMOOTH = [
  [10, 14, 26],
  [15, 30, 60],
  [0, 80, 160],
  [0, 180, 220],
  [0, 212, 255],
  [100, 255, 200],
  [255, 220, 100],
  [255, 120, 0],
  [255, 60, 0],
  [255, 30, 0],
]

function speedToColor(speed: number, maxSpeed: number): string {
  const t = Math.min(speed / Math.max(maxSpeed, 0.001), 1)
  const idx = t * (COLOR_SMOOTH.length - 1)
  const lo = Math.floor(idx)
  const hi = Math.min(lo + 1, COLOR_SMOOTH.length - 1)
  const frac = idx - lo
  const r = Math.round(COLOR_SMOOTH[lo][0] * (1 - frac) + COLOR_SMOOTH[hi][0] * frac)
  const g = Math.round(COLOR_SMOOTH[lo][1] * (1 - frac) + COLOR_SMOOTH[hi][1] * frac)
  const b = Math.round(COLOR_SMOOTH[lo][2] * (1 - frac) + COLOR_SMOOTH[hi][2] * frac)
  return `rgb(${r},${g},${b})`
}

export interface DrawOptions {
  viewMode?: 'top' | 'side'
  showVectors?: boolean
  showMeniscus?: boolean
  showParticles?: boolean
  showLorentz?: boolean
}

export function drawSimulation(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  field: FieldPoint[][],
  meniscus: number[],
  particles: Particle[],
  time: number,
  options: DrawOptions = {}
) {
  const {
    viewMode = 'side',
    showVectors = false,
    showMeniscus = true,
    showParticles = true,
    showLorentz = true
  } = options

  ctx.clearRect(0, 0, width, height)

  const pad = 40
  const simW = width - pad * 2
  const simH = height - pad * 2
  const cx = width / 2
  const cy = height / 2

  drawBackground(ctx, width, height)

  if (viewMode === 'side') {
    drawSideView(ctx, pad, simW, simH, cx, cy, field, meniscus, particles, time, {
      showVectors,
      showMeniscus,
      showParticles,
      showLorentz
    })
  } else {
    drawTopView(ctx, pad, simW, simH, cx, cy, field, particles, time, showVectors)
  }
}

function drawBackground(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const gradient = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.7)
  gradient.addColorStop(0, '#0f1525')
  gradient.addColorStop(1, '#060810')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, w, h)
}

function drawSideView(
  ctx: CanvasRenderingContext2D,
  pad: number,
  simW: number,
  simH: number,
  cx: number,
  cy: number,
  field: FieldPoint[][],
  meniscus: number[],
  particles: Particle[],
  time: number,
  options: {
    showVectors?: boolean
    showMeniscus?: boolean
    showParticles?: boolean
    showLorentz?: boolean
  } = {}
) {
  const {
    showVectors = false,
    showMeniscus = true,
    showParticles = true,
    showLorentz = true
  } = options

  const moldLeft = cx - simW * 0.35
  const moldRight = cx + simW * 0.35
  const moldTop = cy - simH * 0.45
  const moldBottom = cy + simH * 0.45
  const moldW = moldRight - moldLeft
  const moldH = moldBottom - moldTop

  drawMoldWalls(ctx, moldLeft, moldRight, moldTop, moldBottom)

  drawMoltenSteelBody(ctx, moldLeft, moldRight, moldTop, moldBottom, time)

  if (showMeniscus) {
    drawMeniscusCurve(ctx, moldLeft, moldRight, moldTop, meniscus, simW, time)
  }

  let maxSpeed = 0
  for (const row of field) {
    for (const p of row) {
      maxSpeed = Math.max(maxSpeed, p.speed)
    }
  }

  drawVelocityField(ctx, field, moldLeft, moldTop, moldW, moldH, maxSpeed, showVectors)
  if (showParticles) {
    drawParticlesSide(ctx, particles, moldLeft, moldTop, moldW, moldH, maxSpeed)
  }
  if (showLorentz) {
    drawLorentzArrows(ctx, field, moldLeft, moldTop, moldW, moldH)
  }

  drawStirringCoils(ctx, moldLeft, moldRight, moldTop, moldBottom, time)
}

function drawMoldWalls(
  ctx: CanvasRenderingContext2D,
  left: number, right: number,
  top: number, bottom: number
) {
  ctx.save()

  const wallGrad = ctx.createLinearGradient(left - 12, 0, left, 0)
  wallGrad.addColorStop(0, '#2a2d35')
  wallGrad.addColorStop(0.5, '#4a4d55')
  wallGrad.addColorStop(1, '#3a3d45')
  ctx.fillStyle = wallGrad
  ctx.fillRect(left - 12, top - 8, 12, bottom - top + 16)

  const wallGrad2 = ctx.createLinearGradient(right, 0, right + 12, 0)
  wallGrad2.addColorStop(0, '#3a3d45')
  wallGrad2.addColorStop(0.5, '#4a4d55')
  wallGrad2.addColorStop(1, '#2a2d35')
  ctx.fillStyle = wallGrad2
  ctx.fillRect(right, top - 8, 12, bottom - top + 16)

  ctx.strokeStyle = '#5a5d65'
  ctx.lineWidth = 1
  ctx.strokeRect(left - 12, top - 8, 12, bottom - top + 16)
  ctx.strokeRect(right, top - 8, 12, bottom - top + 16)

  ctx.strokeStyle = '#3a3d45'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(left, top - 8)
  ctx.lineTo(left, bottom + 8)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(right, top - 8)
  ctx.lineTo(right, bottom + 8)
  ctx.stroke()

  ctx.restore()
}

function drawMoltenSteelBody(
  ctx: CanvasRenderingContext2D,
  left: number, right: number,
  top: number, bottom: number,
  time: number
) {
  ctx.save()

  const gradient = ctx.createLinearGradient(0, top, 0, bottom)
  const pulse = 0.85 + 0.15 * Math.sin(time * 2)
  gradient.addColorStop(0, `rgba(255, ${Math.round(120 * pulse)}, 0, 0.9)`)
  gradient.addColorStop(0.3, `rgba(255, ${Math.round(80 * pulse)}, 0, 0.85)`)
  gradient.addColorStop(0.7, `rgba(200, ${Math.round(40 * pulse)}, 0, 0.8)`)
  gradient.addColorStop(1, `rgba(140, ${Math.round(20 * pulse)}, 0, 0.75)`)

  ctx.fillStyle = gradient
  ctx.fillRect(left, top, right - left, bottom - top)

  const innerGlow = ctx.createRadialGradient(
    (left + right) / 2, top + (bottom - top) * 0.3, 0,
    (left + right) / 2, top + (bottom - top) * 0.3, (right - left) * 0.4
  )
  innerGlow.addColorStop(0, 'rgba(255, 200, 50, 0.15)')
  innerGlow.addColorStop(1, 'rgba(255, 100, 0, 0)')
  ctx.fillStyle = innerGlow
  ctx.fillRect(left, top, right - left, bottom - top)

  ctx.restore()
}

function drawMeniscusCurve(
  ctx: CanvasRenderingContext2D,
  left: number, right: number,
  top: number,
  meniscus: number[],
  simW: number,
  time: number = 0
) {
  if (!meniscus.length) return
  ctx.save()

  const baseY = top + 15
  const scaleX = (right - left) / meniscus.length
  const waveScale = simW * 0.03

  ctx.beginPath()
  ctx.moveTo(left, baseY)
  for (let i = 0; i < meniscus.length; i++) {
    const x = left + i * scaleX
    const y = baseY - meniscus[i] * waveScale
    if (i === 0) ctx.lineTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.lineTo(right, baseY)
  ctx.closePath()

  const meniscusGrad = ctx.createLinearGradient(0, baseY - 20, 0, baseY + 5)
  meniscusGrad.addColorStop(0, 'rgba(255, 200, 100, 0.9)')
  meniscusGrad.addColorStop(1, 'rgba(255, 130, 0, 0.3)')
  ctx.fillStyle = meniscusGrad
  ctx.fill()

  ctx.beginPath()
  for (let i = 0; i < meniscus.length; i++) {
    const x = left + i * scaleX
    const y = baseY - meniscus[i] * waveScale
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.strokeStyle = '#ffcc44'
  ctx.lineWidth = 2
  ctx.shadowColor = '#ffaa00'
  ctx.shadowBlur = 8
  ctx.stroke()

  ctx.shadowBlur = 0
  const sparkleCount = 5
  for (let s = 0; s < sparkleCount; s++) {
    const si = Math.floor(((time * 2 + s * 0.2) % 1) * meniscus.length)
    const x = left + si * scaleX
    const y = baseY - meniscus[si] * waveScale
    const sparkle = 0.5 + 0.5 * Math.sin(time * 10 + s)
    
    ctx.beginPath()
    ctx.arc(x, y - 3, 1 + sparkle, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(255, 255, 200, ${0.3 + 0.5 * sparkle})`
    ctx.fill()
  }

  ctx.restore()
}

function drawVelocityField(
  ctx: CanvasRenderingContext2D,
  field: FieldPoint[][],
  ox: number, oy: number,
  w: number, h: number,
  maxSpeed: number,
  showVectors: boolean = false
) {
  ctx.save()

  const stepX = showVectors ? 4 : 3
  const stepY = showVectors ? 5 : 4

  for (let j = stepY; j < field.length - stepY; j += stepY) {
    for (let i = stepX; i < field[j].length - stepX; i += stepX) {
      const p = field[j][i]
      if (p.speed < maxSpeed * 0.05) continue

      const px = ox + p.x * w
      const py = oy + p.y * h
      const color = speedToColor(p.speed, maxSpeed)
      const speedRatio = p.speed / Math.max(maxSpeed, 0.001)
      const alpha = 0.3 + 0.5 * speedRatio

      if (showVectors) {
        const vx = p.vx
        const vy = p.vy
        const vecAngle = Math.atan2(vy, vx)
        const vecLen = 8 + 20 * speedRatio

        const endX = px + Math.cos(vecAngle) * vecLen
        const endY = py + Math.sin(vecAngle) * vecLen

        ctx.beginPath()
        ctx.moveTo(px, py)
        ctx.lineTo(endX, endY)
        ctx.strokeStyle = color
        ctx.globalAlpha = alpha * 0.8
        ctx.lineWidth = 1 + 2 * speedRatio
        ctx.stroke()

        const headLen = 4 + 3 * speedRatio
        const headAngle = Math.PI / 6
        ctx.beginPath()
        ctx.moveTo(endX, endY)
        ctx.lineTo(
          endX - headLen * Math.cos(vecAngle - headAngle),
          endY - headLen * Math.sin(vecAngle - headAngle)
        )
        ctx.lineTo(
          endX - headLen * Math.cos(vecAngle + headAngle),
          endY - headLen * Math.sin(vecAngle + headAngle)
        )
        ctx.closePath()
        ctx.fillStyle = color
        ctx.globalAlpha = alpha
        ctx.fill()
      } else {
        ctx.fillStyle = color
        ctx.globalAlpha = alpha
        const size = 2 + 4 * speedRatio
        ctx.fillRect(px - size / 2, py - size / 2, size, size)
      }
    }
  }

  ctx.globalAlpha = 1
  ctx.restore()
}

function drawParticlesSide(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  ox: number, oy: number,
  w: number, h: number,
  maxSpeed: number
) {
  ctx.save()

  for (const p of particles) {
    const px = ox + p.x * w
    const py = oy + p.y * h
    const lifeRatio = 1 - p.age / p.maxAge
    const alpha = lifeRatio * 0.8

    const color = speedToColor(0.5, 1)
    ctx.globalAlpha = alpha

    if (p.trail.length > 1) {
      ctx.beginPath()
      ctx.moveTo(ox + p.trail[0].x * w, oy + p.trail[0].y * h)
      for (let t = 1; t < p.trail.length; t++) {
        ctx.lineTo(ox + p.trail[t].x * w, oy + p.trail[t].y * h)
      }
      ctx.lineTo(px, py)
      ctx.strokeStyle = `rgba(255, 180, 50, ${alpha * 0.4})`
      ctx.lineWidth = 1
      ctx.stroke()
    }

    ctx.beginPath()
    ctx.arc(px, py, 1.5, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }

  ctx.globalAlpha = 1
  ctx.restore()
}

function drawLorentzArrows(
  ctx: CanvasRenderingContext2D,
  field: FieldPoint[][],
  ox: number, oy: number,
  w: number, h: number
) {
  ctx.save()

  const stepX = 6
  const stepY = 6
  let maxForce = 0
  for (const row of field) {
    for (const p of row) {
      maxForce = Math.max(maxForce, p.forceMag)
    }
  }

  for (let j = stepY; j < field.length - stepY; j += stepY) {
    for (let i = stepX; i < field[j].length - stepX; i += stepX) {
      const p = field[j][i]
      if (p.forceMag < maxForce * 0.1) continue

      const px = ox + p.x * w
      const py = oy + p.y * h
      const scale = 15 * (p.forceMag / Math.max(maxForce, 0.001))
      const angle = Math.atan2(p.fy, p.fx)

      const endX = px + Math.cos(angle) * scale
      const endY = py + Math.sin(angle) * scale

      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(endX, endY)
      ctx.strokeStyle = 'rgba(0, 212, 255, 0.5)'
      ctx.lineWidth = 1.5
      ctx.stroke()

      const headLen = 4
      const headAngle = Math.PI / 6
      ctx.beginPath()
      ctx.moveTo(endX, endY)
      ctx.lineTo(
        endX - headLen * Math.cos(angle - headAngle),
        endY - headLen * Math.sin(angle - headAngle)
      )
      ctx.moveTo(endX, endY)
      ctx.lineTo(
        endX - headLen * Math.cos(angle + headAngle),
        endY - headLen * Math.sin(angle + headAngle)
      )
      ctx.strokeStyle = 'rgba(0, 212, 255, 0.6)'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
  }

  ctx.restore()
}

function drawStirringCoils(
  ctx: CanvasRenderingContext2D,
  left: number, right: number,
  top: number, bottom: number,
  time: number
) {
  ctx.save()

  const coilY = top + (bottom - top) * 0.4
  const coilH = 30
  const pulse = 0.5 + 0.5 * Math.sin(time * 8)

  ;[left - 20, right + 8].forEach(coilX => {
    ctx.strokeStyle = `rgba(0, 212, 255, ${0.3 + 0.4 * pulse})`
    ctx.lineWidth = 2
    ctx.shadowColor = '#00d4ff'
    ctx.shadowBlur = 6 * pulse

    for (let i = 0; i < 4; i++) {
      const y = coilY - coilH / 2 + (coilH / 3) * i
      ctx.beginPath()
      ctx.arc(coilX + 6, y, 4, 0, Math.PI * 2)
      ctx.stroke()
    }

    ctx.beginPath()
    ctx.moveTo(coilX + 6, coilY - coilH / 2)
    ctx.lineTo(coilX + 6, coilY + coilH / 2)
    ctx.strokeStyle = `rgba(0, 212, 255, ${0.2 + 0.3 * pulse})`
    ctx.lineWidth = 1
    ctx.stroke()
  })

  ctx.shadowBlur = 0
  ctx.restore()
}

function drawTopView(
  ctx: CanvasRenderingContext2D,
  pad: number,
  simW: number, simH: number,
  cx: number, cy: number,
  field: FieldPoint[][],
  particles: Particle[],
  time: number,
  showVectors: boolean = false
) {
  const radius = Math.min(simW, simH) * 0.42

  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radius + 8, 0, Math.PI * 2)
  ctx.strokeStyle = '#4a4d55'
  ctx.lineWidth = 8
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2)
  ctx.strokeStyle = '#5a5d65'
  ctx.lineWidth = 1
  ctx.stroke()

  const steelGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius)
  const pulse = 0.85 + 0.15 * Math.sin(time * 2)
  steelGrad.addColorStop(0, `rgba(255, ${Math.round(150 * pulse)}, 30, 0.9)`)
  steelGrad.addColorStop(0.5, `rgba(255, ${Math.round(90 * pulse)}, 0, 0.85)`)
  steelGrad.addColorStop(1, `rgba(180, ${Math.round(40 * pulse)}, 0, 0.75)`)
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.fillStyle = steelGrad
  ctx.fill()

  let maxSpeed = 0
  for (const row of field) {
    for (const p of row) {
      maxSpeed = Math.max(maxSpeed, p.speed)
    }
  }

  const step = 3
  for (let j = step; j < field.length - step; j += step) {
    for (let i = step; i < field[j].length - step; i += step) {
      const p = field[j][i]
      const px = cx + (p.x - 0.5) * 2 * radius * 0.85
      const py = cy + (p.y - 0.5) * 2 * radius * 0.85

      const dist = Math.sqrt((px - cx) ** 2 + (py - cy) ** 2)
      if (dist > radius * 0.9) continue

      const speed = p.speed
      const speedRatio = speed / Math.max(maxSpeed, 0.001)
      const color = speedToColor(speed, maxSpeed)

      if (showVectors && speed > maxSpeed * 0.1) {
        const vecAngle = Math.atan2(p.vy, p.vx)
        const vecLen = 10 + 25 * speedRatio

        ctx.save()
        ctx.translate(px, py)
        ctx.rotate(vecAngle)

        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(vecLen, 0)
        ctx.strokeStyle = color
        ctx.globalAlpha = 0.4 + 0.4 * speedRatio
        ctx.lineWidth = 1 + 2 * speedRatio
        ctx.stroke()

        const headLen = 4 + 3 * speedRatio
        ctx.beginPath()
        ctx.moveTo(vecLen, 0)
        ctx.lineTo(vecLen - headLen, -headLen * 0.5)
        ctx.lineTo(vecLen - headLen, headLen * 0.5)
        ctx.closePath()
        ctx.fillStyle = color
        ctx.fill()

        ctx.restore()
      } else {
        ctx.fillStyle = color
        ctx.globalAlpha = 0.3 + 0.5 * speedRatio
        const size = 2 + 3 * speedRatio
        ctx.beginPath()
        ctx.arc(px, py, size, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  ctx.globalAlpha = 1
  for (const p of particles) {
    const px = cx + (p.x - 0.5) * 2 * radius
    const py = cy + (p.y - 0.5) * 2 * radius
    const lifeRatio = 1 - p.age / p.maxAge
    const dist = Math.sqrt((px - cx) ** 2 + (py - cy) ** 2)
    if (dist > radius) continue

    ctx.globalAlpha = lifeRatio * 0.7
    ctx.beginPath()
    ctx.arc(px, py, 1.5, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(255, 200, 80, ${lifeRatio * 0.8})`
    ctx.fill()
  }

  ctx.globalAlpha = 1
  const coilPulse = 0.5 + 0.5 * Math.sin(time * 8)
  for (let a = 0; a < 8; a++) {
    const angle = (a / 8) * Math.PI * 2 + time * 0.3
    const px = cx + Math.cos(angle) * (radius + 16)
    const py = cy + Math.sin(angle) * (radius + 16)
    ctx.beginPath()
    ctx.arc(px, py, 3, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(0, 212, 255, ${0.3 + 0.5 * coilPulse})`
    ctx.lineWidth = 1.5
    ctx.shadowColor = '#00d4ff'
    ctx.shadowBlur = 4 * coilPulse
    ctx.stroke()
  }

  ctx.shadowBlur = 0
  ctx.restore()
}

export function drawColorLegend(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  w: number, h: number
) {
  ctx.save()

  const gradient = ctx.createLinearGradient(x, y, x, y + h)
  for (let i = 0; i < COLOR_SMOOTH.length; i++) {
    const t = i / (COLOR_SMOOTH.length - 1)
    const [r, g, b] = COLOR_SMOOTH[i]
    gradient.addColorStop(t, `rgb(${r},${g},${b})`)
  }

  ctx.fillStyle = gradient
  ctx.fillRect(x, y, w, h)

  ctx.strokeStyle = 'rgba(255,255,255,0.3)'
  ctx.lineWidth = 1
  ctx.strokeRect(x, y, w, h)

  ctx.fillStyle = 'rgba(200,210,220,0.8)'
  ctx.font = '10px Oxanium, monospace'
  ctx.textAlign = 'left'
  ctx.fillText('High', x + w + 4, y + 10)
  ctx.fillText('Med', x + w + 4, y + h / 2 + 4)
  ctx.fillText('Low', x + w + 4, y + h - 2)

  ctx.restore()
}
