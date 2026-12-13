// One character per sixteenth. X = D+K, O = F+J. A dash sustains the
// preceding single key while the other hand can play on the same grid.
const patterns = {
  rest:   '.... .... .... ....',
  light:  'D... .... J... ....',
  answer: 'K... .... F... J...',
  pulse:  'D... F... K... J...',
  skip:   'F... J.K. J... D...',
  echo:   'K... J.F. D... F.J.',
  sync:   'D..J ..F. ..K. J.F.',
  mirror: 'K..F ..J. ..D. F.J.',
  wave:   'D.F. J.K. J.F. D.J.',
  weave:  'K.D. J.F. D.K. F.J.',
  climb:  'D.F. J... DFJK JF..',
  fall:   'K.J. F... KJFD FJ..',
  roll:   'D... FJFJ K... O...',
  rise:   'D.F. J.K. FJFJ FJ..',
  left:   'D--- ---- ---- ..F.',
  right:  'K--- ---- ---- ..J.',
  crash:  'X... F... O... K...',
  bounce: 'X..J ..F. ..O. D.K.',
  back:   'D.J. O.K. F.D. O.J.',
  fly:    'X.FJ K.J. DFJK JF..',
  spin:   'D.K. FJFJ K.D. JFJ.',
  run:    'DFJK JF.. KJFD FJ..',
  flash:  'X..F J.K. O.D. FJK.',
  peak:   'D.FJ KJFD J.K. FJFJ',
  close:  'X... .... .... ....',
}
const harmony = {
  C: [36, 64, 67, 71, 74], Am: [33, 60, 64, 67, 71],
  F: [41, 60, 64, 67, 69], G: [43, 62, 67, 69, 71],
  Dm: [38, 62, 65, 69, 72], Em: [40, 64, 67, 71, 74],
  Bb: [34, 62, 65, 69, 72], A: [33, 61, 64, 67, 69],
  Bm: [35, 62, 66, 69, 73], D: [38, 62, 66, 69, 76],
  Fs: [42, 61, 66, 70, 73],
}
type Pattern = keyof typeof patterns
type Bar = [keyof typeof harmony, Pattern]
type Arrangement = Record<'Intro' | 'Verse' | 'Build' | 'Drop' | 'Outro', Bar[]>
type Note = { lane: number, time: number, end?: number }
type Hit = Note & { pitch: number, chord: number[], accent: string, section: keyof Arrangement, cutoff: number }

function compose(name: string, level: string, bpm: number, score: Arrangement) {
  const tick = 15 / bpm
  const notes: Hit[] = []
  const sections = Object.keys(score) as (keyof Arrangement)[]
  const bars = sections.flatMap(section => score[section].map(([key, pattern]) => ({ section, key, pattern })))
  const silence = bars.findIndex(b => b.pattern === 'rest')
  bars.forEach(({ section, key, pattern }, i) => {
    const chord = harmony[key]
    const grid = patterns[pattern].replaceAll(' ', '')
    const cutoff = (i < silence ? silence : bars.length) * 16 * tick
    for (let j = 0; j < 16; j++) {
      const accent = grid[j]
      if (accent === '.' || accent === '-') continue
      const time = (i * 16 + j) * tick
      let sustain = 0
      if (grid[j + 1] === '-') {
        sustain = 1
        while (grid[j + sustain] === '-') sustain++
      }
      const keys = accent === 'X' ? 'DK' : accent === 'O' ? 'FJ' : accent
      for (const letter of keys) {
        const lane = 'DFJK'.indexOf(letter)
        const hit: Hit = { lane, time, pitch: chord[lane + 1], chord, accent, section, cutoff }
        if (sustain) hit.end = time + sustain * tick
        notes.push(hit)
      }
      const other = accent === 'D' ? 'JK' : 'FD'
      for (let offset = 2; offset < sustain; offset += 2) {
        const letter = other[(offset / 2 - 1) % 2]
        const lane = 'DFJK'.indexOf(letter)
        notes.push({ lane, time: time + offset * tick, pitch: chord[lane + 1],
          chord, accent: letter, section, cutoff })
      }
    }
  })
  return { name, bpm, level, duration: bars.length * 16 * tick, notes }
}

export const songs = [
  compose('구름 위의 산책', 'NORMAL', 132, {
    Intro: [['C','light'], ['Am','answer'], ['F','pulse'], ['G','skip']],
    Verse: [['C','pulse'], ['Em','skip'], ['Am','sync'], ['G','echo'],
      ['F','left'], ['Em','pulse'], ['Dm','right'], ['G','wave']],
    Build: [['Am','mirror'], ['F','wave'], ['G','climb'], ['G','rest']],
    Drop: [['C','crash'], ['Em','sync'], ['F','wave'], ['G','roll'],
      ['Am','bounce'], ['G','skip'], ['F','right'], ['G','crash']],
    Outro: [['F','echo'], ['Em','pulse'], ['Dm','answer'], ['C','close']],
  }),
  compose('유성 우체국', 'HARD', 158, {
    Intro: [['Dm','answer'], ['Bb','sync'], ['F','echo'], ['C','wave']],
    Verse: [['Dm','mirror'], ['Am','weave'], ['Bb','left'], ['C','climb'],
      ['Dm','sync'], ['F','back'], ['Bb','right'], ['A','roll']],
    Build: [['Bb','wave'], ['C','rise'], ['A','run'], ['A','rest']],
    Drop: [['Dm','bounce'], ['Bb','back'], ['F','fly'], ['C','fall'],
      ['Dm','flash'], ['C','weave'], ['Bb','roll'], ['A','run']],
    Outro: [['Bb','right'], ['C','mirror'], ['A','pulse'], ['Dm','close']],
  }),
  compose('오로라 질주', 'MASTER', 182, {
    Intro: [['Bm','pulse'], ['G','mirror'], ['D','climb'], ['Fs','roll']],
    Verse: [['Bm','wave'], ['D','spin'], ['G','left'], ['Fs','run'],
      ['Bm','bounce'], ['D','fly'], ['Em','right'], ['Fs','rise']],
    Build: [['Em','back'], ['G','run'], ['Fs','peak'], ['Fs','rest']],
    Drop: [['Bm','fly'], ['G','spin'], ['D','flash'], ['Fs','run'],
      ['Bm','peak'], ['G','bounce'], ['Em','run'], ['Fs','spin']],
    Outro: [['G','sync'], ['D','fall'], ['Fs','right'], ['Bm','close']],
  }),
]
