type Effect = 'flap' | 'hit' | 'seed' | 'chirp' | 'joy' | 'hurt' | 'bell' | 'dash' | 'land'

const seeds = [523.25, 587.33, 659.26, 783.99, 880, 1046.5]
const chords = [
  [48, 55, 60, 64, 67], [45, 52, 57, 60, 64],
  [41, 48, 57, 60, 65], [43, 50, 55, 59, 62],
]
const melody = [
  [76, 0, 79, 81, 0, 79, 74, 0], [72, 0, 76, 0, 0, 72, 69, 0],
  [69, 72, 0, 77, 76, 0, 72, 0], [74, 0, 0, 71, 67, 0, 0, 0],
  [72, 0, 0, 76, 79, 0, 84, 0], [81, 0, 79, 0, 76, 0, 72, 0],
  [77, 0, 76, 72, 0, 69, 72, 0], [74, 0, 79, 0, 0, 74, 71, 0],
]
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)
const seconds = () => performance.now() / 1000

function makeGraph() {
  const ctx = new AudioContext({ latencyHint: 'interactive' })
  try {
    const mix = ctx.createDynamicsCompressor()
    mix.threshold.value = -14
    mix.ratio.value = 5
    mix.knee.value = 10
    mix.attack.value = 0.003
    mix.release.value = 0.14
    const master = ctx.createGain()
    master.gain.value = 0
    mix.connect(master).connect(ctx.destination)
    const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.4), ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    return { ctx, mix, master, noise }
  } catch (error) {
    void ctx.close().catch(() => {})
    throw error
  }
}

export class SoundEngine {
  beat = 0.55
  private graph?: ReturnType<typeof makeGraph>
  private music?: GainNode
  private timer?: ReturnType<typeof setInterval>
  private paused = false
  private disposed = false
  private elapsed = 0
  private started = seconds()
  private origin = 0
  private step = 0
  private track = 0
  private hot = false

  constructor(volume: number) {
    try {
      this.graph = makeGraph()
    } catch {
      // Keep the rhythm game playable on devices without Web Audio.
      return
    }
    this.volume(volume)
    this.resume()
  }

  now() {
    return this.graph?.ctx.currentTime ?? this.elapsed + (this.paused ? 0 : seconds() - this.started)
  }

  volume(v: number) {
    const g = this.graph
    if (!g) return
    const level = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0
    g.master.gain.setTargetAtTime(level, g.ctx.currentTime, 0.008)
  }

  pause() {
    if (this.paused) return
    this.elapsed = this.now()
    this.paused = true
    clearInterval(this.timer)
    this.timer = undefined
    void this.graph?.ctx.suspend().catch(() => {})
  }

  resume() {
    if (this.disposed) return
    if (this.paused) this.started = seconds()
    this.paused = false
    const ctx = this.graph?.ctx
    if (!ctx) return
    void ctx.resume().catch(() => {
      if (this.disposed || this.paused || !this.graph) return
      this.elapsed = ctx.currentTime
      this.started = seconds()
      this.release()
    })
    this.schedule()
  }

  private release() {
    clearInterval(this.timer)
    this.timer = undefined
    void this.graph?.ctx.close().catch(() => {})
    this.graph = undefined
    this.music = undefined
  }

  dispose() {
    this.pause()
    this.disposed = true
    this.release()
  }

  mode(mode: number) {
    this.track = mode
    this.beat = [0.72, 0.5, 0.46, 0.55][mode] ?? 0.55
    this.hot = false
    this.step = 0
    const t = this.now()
    this.origin = t + 0.2
    if (this.graph) {
      // Fade out already queued notes without cutting off the player's effects.
      this.music?.gain.setTargetAtTime(0, t, 0.008)
      this.music = this.graph.ctx.createGain()
      this.music.connect(this.graph.mix)
      this.schedule()
    }
    return this.origin
  }

  fever(enabled: boolean) {
    this.hot = enabled
  }

  private schedule() {
    if (!this.music || this.paused) return
    if (this.timer === undefined) this.timer = setInterval(() => this.schedule(), 30)
    const t = this.now()
    const eighth = this.beat / 2
    // Skip missed notes after a stall. Each onset stays locked to the game clock.
    this.step = Math.max(this.step, Math.ceil((t - this.origin) / eighth))
    while (this.origin + this.step * eighth < t + 0.16) {
      this.score(this.music, this.origin + this.step * eighth, this.step)
      this.step++
    }
  }

  private score(out: GainNode, t: number, step: number) {
    const bar = Math.floor(step / 8)
    const i = step % 8
    const chord = chords[bar % chords.length]
    const note = melody[bar % melody.length][i]
    const rhythm = this.track === 3
    const arcade = this.track !== 0
    if (note) this.mallet(out, t, hz(note), rhythm ? 0.045 : 0.075, arcade ? 0.48 : 0.86)
    if (!arcade || i % 2) {
      const arp = chord[[0, 2, 1, 3, 2, 4, 3, 1][i]]
      this.tone(out, t, hz(arp), 0.046, this.beat * 1.3)
    }
    if (!arcade) return
    if (i === 0 || i === 4) {
      this.tone(out, t, hz(chord[i === 0 ? 0 : 1] - 12), 0.135, this.beat * 1.6, 'triangle')
    }
    if (i % 2 === 0) {
      this.tone(out, t, 145, rhythm ? 0.24 : 0.13, 0.18, 'sine', 49)
      if (rhythm) this.mallet(out, t, i === 0 ? 1568 : 1046.5, i === 0 ? 0.17 : 0.12, 0.105)
      if (i % 4 === 2) this.air(out, t, 0.1, 1850, 0.15)
    } else {
      this.air(out, t, 0.065, 6900, 0.065)
    }
    if (this.hot) {
      this.mallet(out, t, hz(chord[2 + step % 3] + 24), 0.055, 0.19)
      this.air(out, t + this.beat / 4, 0.05, 5400, 0.075)
    }
  }

  private envelope(out: AudioNode, t: number, gain: number, len: number, attack = 0.003) {
    const env = this.graph!.ctx.createGain()
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(gain, t + attack)
    env.gain.exponentialRampToValueAtTime(0.00001, t + len)
    env.connect(out)
    return env
  }

  private tone(out: AudioNode, t: number, freq: number, gain: number, len: number,
    type: OscillatorType = 'sine', end = freq, attack = 0.003) {
    const osc = this.graph!.ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    if (end !== freq) osc.frequency.exponentialRampToValueAtTime(end, t + len * 0.34)
    osc.connect(this.envelope(out, t, gain, len, attack))
    osc.start(t)
    osc.stop(t + len)
    return osc
  }

  private air(out: AudioNode, t: number, gain: number, freq: number, len: number, attack = 0.003) {
    const { ctx, noise } = this.graph!
    const src = ctx.createBufferSource()
    src.buffer = noise
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = freq
    band.Q.value = 0.85
    src.connect(band).connect(this.envelope(out, t, gain, len, attack))
    src.start(t, Math.random() * (noise.duration - len))
    src.stop(t + len)
  }

  private mallet(out: AudioNode, t: number, f: number, gain: number, len: number) {
    this.tone(out, t, f, gain, len)
    this.tone(out, t, f * 4.02, gain * 0.27, len * 0.31)
    this.tone(out, t, f * 2, gain * 0.17, len * 0.62)
  }

  play(name: Effect, combo = 0, power = 1) {
    if (!this.graph || this.paused) return
    const { ctx, mix } = this.graph
    const t = ctx.currentTime
    const p = 0.92 + Math.random() * 0.16
    switch (name) {
      case 'flap':
      case 'dash': {
        const dash = name === 'dash'
        this.air(mix, t, 0.46, (dash ? 2100 : 870) * p, dash ? 0.3 : 0.19, 0.028)
        this.tone(mix, t, 165 * p, 0.15, 0.18, 'sine', (dash ? 540 : 84) * p, 0.016)
        break
      }
      case 'hit': {
        const k = Math.max(0.5, Math.min(1.5, power))
        this.tone(mix, t, 190 * p, 0.38 * k, 0.25, 'sine', 42 * p)
        const wood = this.tone(mix, t, 720 * p, 0.17 * k, 0.1, 'sine', 370 * p)
        const fm = ctx.createOscillator()
        fm.frequency.value = 1120 * p
        const depth = ctx.createGain()
        depth.gain.setValueAtTime(920 * k, t)
        depth.gain.exponentialRampToValueAtTime(1, t + 0.045)
        fm.connect(depth).connect(wood.frequency)
        fm.start(t)
        fm.stop(t + 0.05)
        this.mallet(mix, t + 0.012, 435 * p, 0.1 * k, 0.19)
        break
      }
      case 'land':
        this.tone(mix, t, 122 * p, 0.17, 0.16, 'triangle', 58 * p)
        this.air(mix, t, 0.23, 610 * p, 0.12)
        break
      case 'seed':
        this.mallet(mix, t, seeds[Math.max(0, Math.floor(combo) - 1) % seeds.length] * p, 0.23, 0.54)
        break
      case 'bell':
        this.mallet(mix, t, 1046.5 * p, 0.19, 1.2)
        this.mallet(mix, t + 0.09, 1568 * p, 0.12, 1)
        break
      default: {
        const hurt = name === 'hurt'
        const formant = ctx.createBiquadFilter()
        formant.type = 'peaking'
        formant.frequency.value = hurt ? 1550 : 3100
        formant.gain.value = 6
        formant.Q.value = 2.2
        formant.connect(mix)
        const notes = hurt ? [1150, 790] : name === 'joy' ? [1220, 1540, 1360, 1790] : [1350, 1640]
        notes.forEach((note, i) => {
          const at = t + i * (hurt ? 0.105 : 0.068)
          const f = note * p
          const end = f * (hurt ? 0.46 : 1.55)
          const len = hurt ? 0.22 : 0.14
          this.tone(formant, at, f, 0.105, len, 'sine', end, 0.018)
          this.tone(formant, at, f * 2.01, 0.026, len, 'sine', end * 2, 0.015)
        })
      }
    }
  }
}
