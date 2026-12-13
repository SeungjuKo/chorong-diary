import test from 'node:test'
import assert from 'node:assert/strict'
import { tracks, chart, renderTrack } from '../src/arcade/chorong-dash/music.ts'

for (const [i, track] of tracks.entries()) {
  for (const [j, level] of track.levels.entries()) {
    test(track.name + ' ' + level, () => {
      const notes = chart(i, j)
      const tick = 15 / track.bpm
      assert.ok(notes.length >= 250 && notes.length <= 550)
      assert.equal(new Set(notes.map(n => n.kind)).size, 7)
      assert.equal(new Set(notes.filter(n => n.kind === 'saw').map(n => n.lane)).size, 2)
      for (const [k, n] of notes.entries()) {
        const previous = notes[k - 1]
        assert.ok(Math.abs(Math.round(n.time / tick) * tick - n.time) < 1e-6)
        if (previous) {
          const gap = n.time - (previous.end ?? previous.time)
          assert.ok(gap >= tick - 1e-6)
          if (n.kind === 'saw') assert.ok(gap > .42)
          if (n.kind === 'pair' || previous.kind === 'pair' || previous.lane === n.lane) {
            assert.ok(gap >= 2 * tick - 1e-6, 'repeat step ' + Math.round(n.time / tick))
          }
        }
        if (n.kind === 'mash' || n.kind === 'hold') {
          assert.ok(n.end > n.time)
          if (n.kind === 'mash') assert.equal(Math.round((n.end - n.time) / tick), 16)
        } else assert.equal(n.end, undefined)
      }
    })
  }
}

test('all lead onsets and sustain lengths match the chart', async t => {
  const onsets = []
  // use an isolated context stub for Node without browser audio
  const original = globalThis.OfflineAudioContext
  t.after(() => {
    if (original) globalThis.OfflineAudioContext = original
    else delete globalThis.OfflineAudioContext
  })
  globalThis.OfflineAudioContext = class {
    createWaveShaper() { return { connect() {} } }
    createDelay() { return { delayTime: {}, connect: target => target } }
    createGain() { return { gain: {}, connect(target) { if (target.delayTime) this.lead = true } } }
    createBuffer(channels, frames) {
      return { frames, numberOfChannels: channels, getChannelData: () => new Float32Array(frames) }
    }
    createBufferSource() {
      return {
        connect(node) { this.node = node; return node },
        start(time) { if (this.node.lead) onsets.push([time, this.buffer.frames]) },
      }
    }
    startRendering() {}
  }
  for (const [i, track] of tracks.entries()) {
    for (const [j] of track.levels.entries()) {
      onsets.length = 0
      await renderTrack(i, j)
      const notes = chart(i, j)
      assert.deepEqual(onsets.map(([time]) => time), notes.map(n => n.time))
      for (const [k, n] of notes.entries()) {
        if (n.end) assert.ok(Math.abs(onsets[k][1] - 32000 * (n.end - n.time)) <= 1.01)
      }
    }
  }
})
