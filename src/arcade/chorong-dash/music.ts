import type { Note } from './types'

export const tracks = [
  { name: 'Pink Sugar Rush', bpm: 138, levels: ['NORMAL', 'HARD'], genre: 'Future Bass' },
  { name: 'Feather Overdrive', bpm: 166, levels: ['HARD', 'MASTER'], genre: 'Artcore DnB' },
  { name: 'Hyper Parakeet 190', bpm: 190, levels: ['MASTER EX'], genre: 'Speedcore Pop' },
]

// A/G = air/ground, lowercase curves, S/s = air/ground saw, + = recovery.
// Each row is one bar, with four independently scored difficulty parts.
const bars = {
  i: ['G... A... G... A...', 'G... A.G. A... G.A.', 'G.A. G.A. G... A.G.', 'G.AG A.G. A.G. AG..'],
  b: ['G.A. G... A.G. A...', 'G.A. G.G. A.G. A.A.', 'G.AG A.G. A.GA G.A.', 'GAGA G.A. G.A. G.A.'],
  c: ['A... G.A. G... A.G.', 'A.G. A.A. G.A. G.G.', 'A.GA G.A. G.AG A.G.', 'AGAG A.G. A.G. A.G.'],
  d: ['G..A ..G. A... G.A.', 'G..A ..G. AG.. G.A.', 'G..A GA.. G.AG A.G.', 'G.AG AGA. G.AG AG..'],
  e: ['A..G ..A. G..A ..G.', 'A..G ..A. G.AG A.G.', 'A.GA G.A. GA.. G.A.', 'A.GA GAG. A.GA GAG.'],
  f: ['G.A. g... A.G. a...', 'G.A. g..A G.A. g.A.', 'G.A. g.AG A.G. a.G.', 'G.AG a.GA G.AG a.G.'],
  j: ['A.G. a... G.A. g...', 'A.G. a..G A.G. a.G.', 'A.G. a.GA G.A. g.A.', 'A.GA g.AG A.GA g.A.'],
  t: ['G... A... GAGA ....', 'G.A. G.A. GAGA G...', 'GAGA G.A. GAGA G.A.', 'GAGA G.A. GAGA G...'],
  u: ['A... G... AGAG ....', 'A.G. A.G. AGAG A...', 'AGAG A.G. AGAG A.G.', 'AGAG A.G. AGAG A...'],
  p: ['X... G.A. X... A.G.', 'X..G A.G. X..A G.A.', 'X..G A.GA G.A. X...', 'X.AG A.GA G.A. X.G.'],
  x: ['X... A.G. A.G. X...', 'X..A G.A. G.A. X...', 'X.AG A.G. A.G. X...', 'X.GA GAGA G.A. X.A.'],
  h: ['H--- --.. G... A.G.', 'H--- --.. G.A. G.A.', 'H--- --.. G.AG A.G.', 'H--- --.. GAGA G.A.'],
  l: ['h--- --.. A... G.A.', 'h--- --.. A.G. A.G.', 'h--- --.. A.GA G.A.', 'h--- --.. AGAG A.G.'],
  s: ['G... .... S... G.A.', 'G.A. .... S... G.A.', 'G.A. .... S... G.A.', 'G.A. .... S... G.A.'],
  v: ['A... .... s... A.G.', 'A.G. .... s... A.G.', 'A.G. .... s... A.G.', 'A.G. .... s... A.G.'],
  r: ['+... A... G... A...', '+... A.G. A... G.A.', '+... A.G. AG.. A.G.', '+.G. A.GA G.A. G.A.'],
  m: ['M--- ---- ---- ----'],
  n: ['.... G.A. G... A.G.', '.... G.A. G.A. G.A.', '.... GAGA G.A. G.A.', '.... GAGA G.AG A.G.'],
  z: ['X... .... .... ....'],
}

// Seven eight-bar phrases. Chord letters refer to the voicings below.
// The final column chooses the lead contour by bar, low to high.
const scores = [
  [
    ['ibcdirfh', 'FGaeFGaG', '01230124'],
    ['befjsdct', 'FGaeFdCG', '01243215'],
    ['pbfcvdtx', 'FaCGFaCG', '34213245'],
    ['lrejhsfu', 'daCGdFeE', '10122135'],
    ['pbcxjmne', 'FGaeFGaG', '34452013'],
    ['tdvfuesx', 'FaCGFdGE', '43253415'],
    ['pbcrtunz', 'FGaeFGaC', '34324550'],
  ],
  [
    ['icjdeblt', 'aFGeaFdE', '30124015'],
    ['edbsjvcu', 'dGeaFdBE', '23412534'],
    ['xutdpjbt', 'aGFCdFeE', '54324534'],
    ['hrfjlevu', 'FCGadBEE', '02101345'],
    ['cedxsmnt', 'aFGeaFdE', '31452015'],
    ['pujfbtcx', 'dGeaFdBE', '43325245'],
    ['xvrutdpz', 'aGFCdFEa', '41255430'],
  ],
  [
    ['ibtfcpdu', 'aFaGaFdE', '12431525'],
    ['pcsvtjux', 'FCGadGeE', '34215345'],
    ['tbxufmnc', 'aGaFaGFE', '53445213'],
    ['lrhjevsu', 'dFeaFdBE', '01212345'],
    ['pbtuxtfc', 'aFaGaFdE', '32554534'],
    ['jvdsumnt', 'FCGadGeE', '42135125'],
    ['xutrptuz', 'aGaFaGEa', '45423550'],
  ],
]
const voicing: Record<string, number[]> = {
  C: [36, 55, 59, 60, 64, 67], F: [41, 53, 57, 60, 64, 65],
  G: [31, 55, 57, 59, 62, 67], a: [33, 55, 57, 60, 64, 67],
  d: [38, 53, 57, 60, 62, 65], e: [40, 55, 59, 62, 64, 67],
  B: [34, 53, 58, 62, 65, 70], E: [40, 56, 59, 62, 64, 68],
}

function score(track: number, level: number) {
  const tick = 15 / tracks[track].bpm
  const tier = track === 2 ? 3 : track + level
  const notes: Note[] = []
  const chords: string[] = []
  const contours: number[] = []
  for (const [phrase, progression, melody] of scores[track]) {
    for (let i = 0; i < phrase.length; i++) {
      const parts = bars[phrase[i] as keyof typeof bars]
      const line = (parts[tier] ?? parts[0]).replaceAll(' ', '')
      const start = chords.length * 16
      chords.push(progression[i])
      contours.push(Number(melody[i]))
      for (let j = 0; j < line.length; j++) {
        const key = line[j]
        if (key === '.' || key === '-') continue
        const kind = key === 'X' ? 'pair' : key === '+' ? 'heal' : key === 'M' ? 'mash'
          : 'Ss'.includes(key) ? 'saw' : 'Hh'.includes(key) ? 'hold' : 'ag'.includes(key) ? 'curve' : 'tap'
        const note: Note = { time: (start + j) * tick, lane: 'AaHS+'.includes(key) ? 0 : 1, kind }
        if (kind === 'hold' || kind === 'mash') {
          while (line[j + 1] === '-') j++
          note.end = (start + j + 1) * tick
        }
        notes.push(note)
      }
    }
  }
  return { notes, chords, contours, tick }
}

export function chart(trackIndex: number, levelIndex: number): Note[] {
  return score(trackIndex, levelIndex).notes
}

// Sixteenth-note accents in a two-bar break. Kicks also key the sidechain.
const breaks = [
  ['K... ..K. S... K.S.', 'K..K ..K. S..K ..S.'],
  ['K... S..K ..K. S..s', 'K..s S.K. .K.s S.K.'],
  ['K... B... K... B.K.', 'K..K B... K.K. B.ss'],
]
const hooks = [
  ['0121', '1232', '2432', '4321', '3243', '4210'],
  ['0213', '3210', '1423', '4231', '2431', '4320'],
  ['0012', '1301', '2321', '4142', '3432', '4321'],
]
const rate = 32000
const tau = 2 * Math.PI
const hz = (key: number) => 440 * 2 ** ((key - 69) / 12)

export async function renderTrack(trackIndex: number, levelIndex: number): Promise<AudioBuffer> {
  const { notes, chords, contours, tick } = score(trackIndex, levelIndex)
  const duration = 16 * tick * chords.length
  const ctx = new OfflineAudioContext(2, Math.ceil(duration * rate), rate)
  const master = ctx.createWaveShaper()
  master.curve = Float32Array.from({ length: 2049 }, (_, i) => .93 * Math.tanh(1.55 * (i / 1024 - 1)))
  master.connect(ctx.destination)
  const delay = ctx.createDelay()
  delay.delayTime.value = 3 * tick
  const echo = ctx.createGain()
  echo.gain.value = .19
  delay.connect(echo).connect(master)

  // Reuse short rendered instruments across the score. No live audio timers.
  const cache = new Map<string, AudioBuffer>()
  function voice(id: string, length: number, wave: (t: number, side: number) => number, stereo = false) {
    const hit = cache.get(id)
    if (hit) return hit
    const sample = ctx.createBuffer(stereo ? 2 : 1, Math.ceil(length * rate), rate)
    for (let channel = 0; channel < sample.numberOfChannels; channel++) {
      const data = sample.getChannelData(channel)
      for (let i = 0; i < data.length; i++) {
        data[i] = wave(i / rate, channel ? 1 : -1) * Math.min(1, (data.length - i) / 240)
      }
    }
    cache.set(id, sample)
    return sample
  }
  function play(buffer: AudioBuffer, at: number, volume: number, send = false) {
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const gain = ctx.createGain()
    gain.gain.value = volume
    src.connect(gain).connect(master)
    if (send) gain.connect(delay)
    src.start(at)
  }

  let seed = 17
  const noise = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) / 2147483648)
  const kick = voice('kick', .31, t => {
    const phase = tau * (51 * t + 3.3 * (1 - Math.exp(-59 * t)))
    return Math.tanh((trackIndex === 2 ? 3 : 1.5) * Math.sin(phase)) * Math.exp(-12 * t)
      + .3 * noise() * Math.exp(-340 * t)
  })
  const snare = voice('snare', .24, t => .65 * Math.sin(tau * 194 * t) * Math.exp(-29 * t)
    + noise() * Math.exp(-18 * t) * (.55 + .3 * Math.cos(tau * 71 * t)), true)
  let previous = 0
  const hat = voice('hat', .14, t => {
    const next = noise()
    const result = (next - previous) * Math.exp(-38 * t)
    previous = next
    return result
  }, true)
  const crash = voice('crash', 1, t => noise() * Math.exp(-5 * t), true)
  const shift = [2, 0, 3][trackIndex]

  for (const [bar, chord] of chords.entries()) {
    const start = bar * 16 * tick
    const soft = bar < 2 || (bar >= 24 && bar < 28)
    const last = bar === chords.length - 1
    const pattern = (last ? 'K...............' : soft ? 'K.......S.......'
      : breaks[trackIndex][bar % 2].replaceAll(' ', ''))
    const pumps: number[] = []
    for (let i = 0; i < 16; i++) {
      const at = start + tick * i
      const drum = pattern[i]
      if (drum === 'K' || drum === 'B') {
        play(kick, at, .57)
        pumps.push(i * tick)
      }
      if ('SsB'.includes(drum)) play(snare, at, drum === 's' ? .17 : .46)
      if (last) continue
      if (i % 2 === 0 || (!soft && (trackIndex === 1 || bar % 4 === 3))) {
        play(hat, at, i % 4 === 2 ? .11 : i % 2 ? .038 : .055)
      }
      if (bar % 8 === 7 && i >= 12) play(snare, at, .06 * (i - 10))
    }
    if (last || bar % 8 === 0) play(crash, start, .15)
    const [root, ...tones] = voicing[chord].map(k => hz(k + shift))
    // Detuned stereo saw banks, modulated low-pass, and a centered sub.
    // The envelope recovers after each actual kick, including syncopations.
    let low = 0
    const pad = voice(chord + pattern, 16 * tick, (t, side) => {
      if (!t) low = 0
      const beat = t / (tick * 4)
      let since = t
      for (const pump of pumps) if (t >= pump) since = t - pump
      const duck = .14 + .86 * Math.min(1, since / (2.7 * tick)) ** 1.4
      const swell = .5 + .5 * Math.sin(tau * beat - 1.1)
      let sum = 0
      for (const f of tones) {
        const cycle = t * f
        sum += (cycle * (1 + .003 * side)) % 1 + (cycle * (1 - .007 * side)) % 1 - 1
      }
      low += (.055 + .17 * swell) * (sum - low)
      const phase = tau * root * t
      const sub = Math.sin(phase) + .28 * Math.sin(phase * 2)
      return duck * (.27 * sub + low * (.068 + .077 * swell)) * Math.min(1, 80 * t)
        * (last ? Math.exp(-3 * t) : 1)
    }, true)
    play(pad, start, soft ? .55 : 1)
  }

  // Exactly one lead onset per target. A pair adds a fifth, long targets
  // sustain through their release, and curves scoop into the written pitch.
  for (const note of notes) {
    const step = Math.round(note.time / tick)
    const bar = Math.floor(step / 16)
    const hook = hooks[trackIndex][contours[bar]]
    const degree = Number(hook[Math.floor(step % 16 / 4)])
    const key = voicing[chords[bar]][degree + 1] + shift + (note.lane ? 12 : 24)
    const f = hz(key)
    const length = note.end ? note.end - note.time : 2.25 * tick
    const kind = note.kind
    const lead = voice(kind + key, length, t => {
      const pitch = kind === 'curve' ? t - .009 * (1 - Math.exp(-22 * t))
        : kind === 'saw' ? t * (1 - 1.6 * t) : t
      const p = tau * f * pitch + .09 * Math.sin(tau * 6 * t)
      const color = trackIndex === 1 ? .85 * Math.exp(-24 * t) : .22
      let tone = Math.sin(p + color * Math.sin(2 * p)) + .23 * Math.sin(p * 2.004)
      if (kind === 'pair') tone += .62 * Math.sin(p * 1.5)
      if (kind === 'heal') tone += .42 * Math.sin(p * 3)
      if (kind === 'mash') tone *= .84 + .38 * Math.cos(tau * t / tick)
      const envelope = note.end ? .63 + .37 * Math.exp(-24 * t) : Math.exp(-2.8 * t / length)
      return Math.min(1, t * 330) * envelope * tone
    })
    play(lead, note.time, kind === 'pair' ? .18 : .235, true)
  }
  return ctx.startRendering()
}
