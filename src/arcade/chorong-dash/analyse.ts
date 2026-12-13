import type { Note } from './types'

type Hit = { time: number, bass: number, treble: number, sustain: number }
export type Analysis = { bpm: number, phase: number, hits: Hit[] }

const fps = 100
// 10 ms RMS envelopes. Measure channels independently so stereo cancellation
// doesn't hide an attack. Two low-pass stages reject upper harmonics.
function envelopes(buffer: AudioBuffer) {
  const size = Math.max(1, Math.round(buffer.sampleRate / fps))
  const frames = Math.ceil(buffer.length / size)
  const low = new Float32Array(frames), high = new Float32Array(frames)
  const alpha = (hz: number) => 1 - Math.exp(-2 * Math.PI * hz / buffer.sampleRate)
  const a = alpha(200), b = alpha(1800)
  for (let c = 0; c < Math.min(2, buffer.numberOfChannels); c++) {
    const samples = buffer.getChannelData(c)
    let first = 0, bass = 0, mid = 0
    for (let i = 0; i < frames; i++) {
      let l = 0, h = 0
      const limit = Math.min(samples.length, (i + 1) * size)
      for (let j = i * size; j < limit; j++) {
        first += a * (samples[j] - first)
        bass += a * (first - bass)
        mid += b * (samples[j] - mid)
        l += bass * bass
        h += (samples[j] - mid) ** 2
      }
      low[i] += Math.sqrt(l / size)
      high[i] += Math.sqrt(h / size)
    }
  }
  return [low, high]
}

function attacks(band: Float32Array, floor: number) {
  let peak = floor, baseline = 0
  for (const value of band) peak = Math.max(peak, value)
  return band.map((value, i) => {
    const rise = Math.max(0, value - (band[i - 2] || 0) - baseline * .35 - peak * .025)
    baseline += .09 * (value - baseline)
    return rise / peak
  })
}

export function analyse(buffer: AudioBuffer): Analysis {
  const [low, high] = envelopes(buffer)
  let peak = 0
  for (let i = 0; i < low.length; i++) peak = Math.max(peak, low[i], high[i])
  const floor = Math.max(1e-6, peak * .25)
  const bass = attacks(low, floor), treble = attacks(high, floor)
  const flux = bass.map((v, i) => v + treble[i])
  const hits: Hit[] = []
  for (let i = 0; i < flux.length; i++) {
    if (flux[i] < .055 || flux[i] < (flux[i-1] || 0) || flux[i] <= (flux[i+1] || 0)) continue
    let j = i
    const band = bass[i] > treble[i] ? low : high
    while (j < i + 200 && band[j] >= band[i] * .56) j++
    hits.push({ time: i / fps, bass: bass[i], treble: treble[i], sustain: (j - i) / fps })
    i += 7
  }
  // Correlate onset strength at candidate periods, allowing for frame rounding.
  let bpm = 120, best = 0
  for (let tempo = 75; tempo <= 185; tempo++) {
    const lag = 60 * fps / tempo
    let sum = 0
    for (const hit of hits) {
      const at = Math.round(hit.time * fps + lag)
      const nearby = (flux[at] || 0) + .6 * ((flux[at-1] || 0) + (flux[at+1] || 0))
      sum += nearby * (hit.bass + hit.treble)
    }
    sum *= 1 - Math.abs(120 - tempo) / 500
    if (sum > best) { best = sum; bpm = tempo }
  }
  const beat = 60 / bpm
  let x = 0, y = 0
  for (const hit of hits) {
    const angle = 2 * Math.PI * hit.time / beat
    x += Math.cos(angle) * (hit.bass + hit.treble)
    y += Math.sin(angle) * (hit.bass + hit.treble)
  }
  return { bpm, phase: Math.atan2(y, x) / (2 * Math.PI), hits }
}

export function chart({ hits, bpm, phase }: Analysis, level: number, duration: number) {
  const beat = 60 / bpm, gap = beat * ([.91, .46, .29][level] ?? .46)
  const notes: Note[] = []
  let next = 0
  for (const {time, bass, treble, sustain} of hits) {
    if (time < next || time > duration - .12) continue
    const offset = time / beat - phase
    const lane = bass >= treble ? 1 : 0
    const note: Note = { time, lane, kind: 'tap' }
    if (sustain >= beat * 1.4 && time + beat < duration) {
      note.kind = 'hold'
      note.end = Math.min(duration, time + Math.floor(sustain / beat) * beat)
    } else if (Math.min(bass, treble) > .45 * Math.max(bass, treble)) note.kind = 'pair'
    else if (Math.abs(offset - Math.round(offset)) > .33) note.kind = 'saw'
    notes.push(note)
    next = (note.end ?? time) + gap
  }
  return notes
}
