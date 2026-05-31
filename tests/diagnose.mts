import {
  computeElectromagneticField,
  solveVelocityField,
  computeMetrics,
} from '../src/utils/physics'

const params = { current: 200, frequency: 3, mode: 'rotary' as const, castingSpeed: 1.2 }
const emField = computeElectromagneticField(params)

let maxF = 0, avgF = 0, count = 0
for (const row of emField) {
  for (const p of row) {
    maxF = Math.max(maxF, p.forceMag)
    avgF += p.forceMag
    count++
  }
}
avgF /= count

console.log('=== 物理量级诊断 ===')
console.log(`参数: I=${params.current}A, f=${params.frequency}Hz`)
console.log(`最大洛伦兹力: ${(maxF * 1000).toFixed(6)} N/m³`)
console.log(`平均洛伦兹力: ${(avgF * 1000).toFixed(6)} N/m³`)

const velField = solveVelocityField(emField, params, 12)
let maxV = 0, avgV = 0
for (const row of velField) {
  for (const p of row) {
    maxV = Math.max(maxV, p.speed)
    avgV += p.speed
  }
}
avgV /= count

console.log(`最大流速: ${(maxV * 100).toFixed(4)} cm/s`)
console.log(`平均流速: ${(avgV * 100).toFixed(4)} cm/s`)

const params2 = { current: 200, frequency: 10, mode: 'rotary' as const, castingSpeed: 1.2 }
const emField2 = computeElectromagneticField(params2)
const velField2 = solveVelocityField(emField2, params2, 12)

let maxV2 = 0, maxF2 = 0
for (const row of velField2) {
  for (const p of row) {
    maxV2 = Math.max(maxV2, p.speed)
    maxF2 = Math.max(maxF2, p.forceMag)
  }
}

console.log(`\n10Hz时:`)
console.log(`最大洛伦兹力: ${(maxF2 * 1000).toFixed(6)} N/m³`)
console.log(`最大流速: ${(maxV2 * 100).toFixed(4)} cm/s`)

console.log(`\n3Hz→10Hz变化:`)
console.log(`力比值: ${(maxF2 / maxF).toFixed(4)}`)
console.log(`流速比值: ${(maxV2 / maxV).toFixed(4)}`)
