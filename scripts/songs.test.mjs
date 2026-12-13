import { test } from 'node:test'
import assert from 'node:assert/strict'
import { songs } from '../src/arcade/songs.ts'
import { SoundEngine } from '../src/arcade/SoundEngine.ts'

for (const [index, song] of songs.entries()) {
  test(song.level + ' grid, rests, hands and patterns', () => {
    assert.equal(song.bpm, [132, 158, 182][index])
    const tick = 15 / song.bpm
    const grid = Array(Math.round(song.duration / tick)).fill('.')
    const last = [-1, -1, -1, -1]
    let previous = -1
    for (const n of song.notes) {
      const step = Math.round(n.time / tick)
      assert.ok(Math.abs(n.time - step * tick) < 1e-8)
      assert.ok(n.time >= previous && n.time < song.duration)
      previous = n.time
      assert.ok(n.lane >= 0 && n.lane <= 3 && Number.isFinite(n.pitch))
      assert.ok(n.time - last[n.lane] >= 0.12, 'rapid repeat at ' + step)
      last[n.lane] = n.end ?? n.time
      const key = 'DFJK'[n.lane]
      if (grid[step] === '.') grid[step] = key
      else {
        assert.ok(['DK','FJ'].includes(grid[step] + key))
        grid[step] = grid[step] === 'D' ? 'X' : 'O'
      }
      if (n.end) {
        assert.ok(n.end < song.duration)
        const during = song.notes.filter(other => other.time > n.time && other.time < n.end + tick)
        assert.equal(during.length, 5)
        during.forEach((other, i) => {
          assert.notEqual(other.lane >> 1, n.lane >> 1)
          assert.ok(Math.abs(other.time - n.time - 2 * tick * (i + 1)) < 1e-8)
        })
      }
    }
    const line = grid.join('')
    assert.equal(line.slice(240, 256), '.'.repeat(16))
    assert.equal(line[256], 'X')
    for (const motif of ['D..J..F...K.J.F.', 'DFJKJF', 'FJFJ', 'O', 'D.F.J.K.J.F.D.J.']) {
      assert.ok(line.includes(motif), motif)
    }
    assert.ok(song.notes.some(n => n.end))
  })

  test(song.level + ' audio queue follows the score once per key', () => {
    const engine = new SoundEngine(1)
    const ctx = { currentTime: 5, state: 'running', createGain: () => ({
      gain: { setTargetAtTime() {} }, connect() {},
    }) }
    engine.graph = { ctx }
    const played = []
    engine.perform = (_, at, note) => played.push([at, note.lane])
    const start = engine.mode(3, index)
    assert.equal(start, 7.3)
    try {
      while (ctx.currentTime < start + song.duration) {
        ctx.currentTime += 0.03
        clearTimeout(engine.timer)
        engine.timer = undefined
        engine.schedule()
      }
      assert.deepEqual(played, song.notes.map(n => [start + n.time, n.lane]))
    } finally {
      engine.stopSong()
      assert.equal(engine.timer, undefined)
      assert.equal(engine.music, undefined)
    }
  })
}
