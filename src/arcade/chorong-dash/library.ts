import Dexie from 'dexie'
import { analyse, chart, type Analysis } from './analyse'
import type { Note } from './types'

type Song = { id: string, name: string, bpm: number }
const db = new Dexie('chorong-dash-local')
db.version(1).stores({ songs: 'id', audio: '', analysis: '', edits: '' })
const songs = db.table<Song, string>('songs')
const audio = db.table<Blob, string>('audio')
const analysis = db.table<Analysis, string>('analysis')
const edits = db.table<Note[], string>('edits')

async function decode(file: Blob, ctx: AudioContext) {
  try {
    return await ctx.decodeAudioData(await file.arrayBuffer())
  } catch {
    throw new Error('음원을 열 수 없어요. 이 브라우저에서 재생 가능한 파일인지 확인해 주세요.')
  }
}

export async function addSong(file: File, ctx: AudioContext): Promise<string> {
  if (!/\.(mp3|wav|ogg)$/i.test(file.name)) throw new Error('MP3, WAV, OGG 파일을 선택해 주세요.')
  const data = analyse(await decode(file, ctx))
  if (!data.hits.length) throw new Error('음원에서 박자를 찾을 수 없어요.')
  const id = crypto.randomUUID()
  await db.transaction('rw', songs, audio, analysis, async () => {
    await songs.add({ id, name: file.name.replace(/\.[^.]+$/, '') || file.name, bpm: data.bpm })
    await audio.add(file, id)
    await analysis.add(data, id)
  })
  return id
}

export function listSongs(): Promise<Song[]> {
  return songs.toArray()
}

export async function loadSong(id: string, ctx: AudioContext, level: number) {
  const [file, data] = await Promise.all([audio.get(id), analysis.get(id)])
  if (!file || !data) throw new Error('저장한 곡을 찾을 수 없어요.')
  const buffer = await decode(file, ctx)
  return { buffer, notes: chart(data, level, buffer.duration), offset: data.phase * 60 / data.bpm }
}

export function readEdit(key: string): Promise<Note[] | undefined> {
  return edits.get(key)
}

export function saveEdit(key: string, notes: Note[]) {
  return edits.put(notes, key)
}

export async function deleteSong(id: string) {
  await db.transaction('rw', songs, audio, analysis, edits, async () => {
    await songs.delete(id)
    await audio.delete(id)
    await analysis.delete(id)
    await edits.bulkDelete([0, 1, 2].map(level => `${id}:${level}`))
  })
}
