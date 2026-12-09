// 초롱이 다이어리 데이터 API (Vercel 함수 + Vercel Blob)
// - 인증·사진 원본: 기존 Supabase chorong-api 를 그대로 사용
// - 사진 메모/즐겨찾기: 기존 v1 키 경로를 그대로 사용(예전 기록 호환)
// - 날짜별 케어·일기, 설정: v2 경로에 월 단위 JSON 으로 저장
import { list, get, put, del } from '@vercel/blob';
import { randomUUID } from 'node:crypto';

const DIARY_API = 'https://cmfteohycprcjrkknmoz.supabase.co/functions/v1/chorong-api';
const PUBLIC_KEY = 'sb_publishable_NoMkmdMoxhHc3l1ItNYTtw_B9RCy0wX';
const V1 = 'chorong/v1/';
const V2 = 'chorong/v2/';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PHOTO_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const MAX_MEMO = 200;

const CARE_KEYS = new Set(['wing', 'vet', 'weight', 'trim', 'molt', 'bath', 'poop', 'treat']);
const MOODS = new Set(['', 'excited', 'sweet', 'sleepy', 'grumpy', 'fluffy']);

function fail(status, message) {
  return Object.assign(new Error(message), { status });
}

function validDate(date) {
  if (typeof date !== 'string' || !DAY.test(date)) return false;
  const parsed = new Date(date + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

async function diary(token, action, payload = {}) {
  const response = await fetch(DIARY_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: PUBLIC_KEY, 'x-chorong-token': token },
    body: JSON.stringify({ action, ...payload }),
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw fail(response.status === 401 ? 401 : 502, '사진 서버에 연결할 수 없어요.');
  return response.json();
}

async function paths(prefix) {
  const result = [];
  let cursor;
  do {
    const page = await list({ prefix, cursor, limit: 1000 });
    result.push(...page.blobs.map(blob => blob.pathname));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return result;
}

async function readText(path) {
  const result = await get(path, { access: 'private', useCache: false });
  return result ? new Response(result.stream).text() : '';
}

async function readJson(path, fallback) {
  const result = await get(path, { access: 'private', useCache: false });
  if (!result) return { data: fallback, etag: null };
  return { data: await new Response(result.stream).json(), etag: result.blob.etag };
}

async function writeJson(path, data, etag) {
  await put(path, JSON.stringify(data), {
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite: Boolean(etag),
    ...(etag ? { ifMatch: etag } : {}),
    contentType: 'application/json',
  });
}

function isConflict(error) {
  return error?.name === 'BlobPreconditionFailedError' || /already exists|precondition/i.test(error?.message || '');
}

/* ---------- 사진 메모·즐겨찾기 (v1 호환) ---------- */

const metaKey = (field, photo) => V1 + field + '/' + photo.date + '/' + photo.id;

async function decorate(photos) {
  if (!photos.length) return [];
  const months = [...new Set(photos.map(photo => photo.date.slice(0, 7)))];
  const prefixes = months.flatMap(month => ['memo', 'favorite'].map(field => V1 + field + '/' + month));
  const stored = new Set((await Promise.all(prefixes.map(paths))).flat());
  return Promise.all(photos.map(async photo => ({
    ...photo,
    favorite: stored.has(metaKey('favorite', photo)),
    memo: stored.has(metaKey('memo', photo)) ? await readText(metaKey('memo', photo)) : '',
  })));
}

async function range(token, from, to) {
  const { photos } = await diary(token, 'list', { from, to });
  if (!Array.isArray(photos)) throw fail(502, '사진 목록을 읽지 못했어요.');
  return photos;
}

async function favorites(token) {
  const prefix = V1 + 'favorite/';
  const marked = new Set(await paths(prefix));
  const dates = [...new Set([...marked].map(p => p.slice(prefix.length).split('/')[0]).filter(validDate))].sort().reverse();
  const result = [];
  for (const date of dates) {
    const photos = await range(token, date, date);
    const matching = photos.filter(photo => marked.has(metaKey('favorite', photo)));
    result.push(...await Promise.all(matching.map(async photo => ({
      ...photo, favorite: true, memo: await readText(metaKey('memo', photo)),
    }))));
  }
  return result;
}

/* ---------- 날짜별 케어·일기 (v2) ---------- */

function cleanText(value, max) {
  if (value == null) return undefined;
  if (typeof value !== 'string' || value.length > max) throw fail(400, '입력한 글이 너무 길어요.');
  return value;
}

function cleanCare(care) {
  if (!care || typeof care !== 'object' || Array.isArray(care)) throw fail(400, '케어 기록을 확인해 주세요.');
  const out = {};
  for (const [key, raw] of Object.entries(care)) {
    if (!CARE_KEYS.has(key) || !raw || typeof raw !== 'object') throw fail(400, '케어 항목을 확인해 주세요.');
    const item = { note: cleanText(raw.note, 300) ?? '' };
    if (key === 'weight') {
      const grams = Number(raw.grams);
      if (!Number.isFinite(grams) || grams <= 0 || grams > 2000) throw fail(400, '몸무게를 확인해 주세요.');
      item.grams = Math.round(grams * 10) / 10;
    }
    if (key === 'vet') {
      if (raw.cost != null && raw.cost !== '') {
        const cost = Number(raw.cost);
        if (!Number.isFinite(cost) || cost < 0 || cost > 100000000) throw fail(400, '진료비를 확인해 주세요.');
        item.cost = Math.round(cost);
      }
      if (raw.nextVisit) {
        if (!validDate(raw.nextVisit)) throw fail(400, '다음 예약일을 확인해 주세요.');
        item.nextVisit = raw.nextVisit;
      }
      if (raw.hospital) item.hospital = cleanText(raw.hospital, 60);
    }
    if (key === 'molt') {
      const level = Number(raw.level ?? 1);
      if (![1, 2, 3].includes(level)) throw fail(400, '털갈이 정도를 확인해 주세요.');
      item.level = level;
    }
    if (key === 'poop') {
      if (!['ok', 'warn'].includes(raw.status)) throw fail(400, '컨디션을 확인해 주세요.');
      item.status = raw.status;
    }
    if (key === 'treat') {
      const items = Array.isArray(raw.items) ? raw.items : [];
      if (items.length > 12 || items.some(t => typeof t !== 'string' || t.length > 20)) throw fail(400, '특식을 확인해 주세요.');
      item.items = items;
    }
    out[key] = item;
  }
  return out;
}

function cleanDay(input) {
  if (!input || !validDate(input.date)) throw fail(400, '날짜를 확인해 주세요.');
  const mood = input.mood ?? '';
  if (!MOODS.has(mood)) throw fail(400, '기분 스탬프를 확인해 주세요.');
  return {
    date: input.date,
    care: cleanCare(input.care ?? {}),
    mood,
    diary: cleanText(input.diary, 3000) ?? '',
  };
}

async function allDays() {
  const days = [];
  for (const path of await paths(V2 + 'days/')) {
    const { data } = await readJson(path, {});
    days.push(...Object.values(data));
  }
  return days;
}

async function saveDay(input) {
  const row = cleanDay(input);
  const path = V2 + 'days/' + row.date.slice(0, 7) + '.json';
  const empty = !Object.keys(row.care).length && !row.mood && !row.diary;
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data, etag } = await readJson(path, {});
    if (empty) delete data[row.date];
    else data[row.date] = { ...row, updatedAt: new Date().toISOString(), version: randomUUID() };
    try {
      await writeJson(path, data, etag);
      return data[row.date] ?? null;
    } catch (error) {
      if (!isConflict(error)) throw error;
    }
  }
  throw fail(409, '동시에 저장되고 있어요. 잠시 후 다시 시도해 주세요.');
}

/* ---------- 설정 ---------- */

const SETTINGS_PATH = V2 + 'settings.json';
const DEFAULT_SETTINGS = { wingCycleDays: 45, weighCycleDays: 7 };

async function getSettings() {
  const { data } = await readJson(SETTINGS_PATH, {});
  return { ...DEFAULT_SETTINGS, ...data };
}

async function saveSettings(input) {
  const wing = Number(input?.wingCycleDays);
  const weigh = Number(input?.weighCycleDays);
  if (!Number.isInteger(wing) || wing < 7 || wing > 365) throw fail(400, '윙컷 주기를 확인해 주세요.');
  if (!Number.isInteger(weigh) || weigh < 1 || weigh > 60) throw fail(400, '체중 측정 주기를 확인해 주세요.');
  const next = { wingCycleDays: wing, weighCycleDays: weigh };
  for (let attempt = 0; attempt < 3; attempt++) {
    const { etag } = await readJson(SETTINGS_PATH, {});
    try {
      await writeJson(SETTINGS_PATH, next, etag);
      return next;
    } catch (error) {
      if (!isConflict(error)) throw error;
    }
  }
  throw fail(409, '설정을 저장하지 못했어요.');
}

/* ---------- 핸들러 ---------- */

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST 요청을 사용해 주세요.' });
  const token = req.headers['x-chorong-token'];
  if (typeof token !== 'string' || !token) return res.status(401).json({ error: '다이어리를 먼저 열어 주세요.' });
  try {
    const state = await diary(token, 'status');
    if (state.authenticated !== true) throw fail(401, '비밀번호를 다시 입력해 주세요.');
    const body = req.body || {};
    const { action } = body;

    if (action === 'bootstrap') {
      const [days, settings] = await Promise.all([allDays(), getSettings()]);
      return res.json({ days, settings });
    }
    if (action === 'day-save') return res.json({ day: await saveDay(body.day) });
    if (action === 'settings-save') return res.json({ settings: await saveSettings(body.settings) });

    if (action === 'photos') {
      const { from, to } = body;
      if (!validDate(from) || !validDate(to) || to < from || Date.parse(to) - Date.parse(from) > 45 * 86400000) {
        throw fail(400, '날짜 범위를 확인해 주세요.');
      }
      const photos = await range(token, from, to);
      try {
        return res.json({ photos: await decorate(photos) });
      } catch {
        return res.json({ photos: photos.map(photo => ({ ...photo, favorite: false, memo: '', metadataUnavailable: true })) });
      }
    }
    if (action === 'favorites') return res.json({ photos: await favorites(token) });

    if (action === 'photo-update' || action === 'photo-cleared') {
      const { date, id, field, value } = body;
      if (!validDate(date) || !['string', 'number'].includes(typeof id) || !PHOTO_ID.test(String(id))) {
        throw fail(400, '사진 정보를 확인해 주세요.');
      }
      const photos = await range(token, date, date);
      const exists = photos.some(photo => String(photo.id) === String(id));
      const photo = { date, id };
      if (action === 'photo-cleared') {
        if (exists) throw fail(409, '사진이 아직 남아 있어요.');
        await del([metaKey('memo', photo), metaKey('favorite', photo)]);
        return res.json({ ok: true });
      }
      if (!exists) throw fail(404, '사진을 찾을 수 없어요.');
      if (field === 'favorite' ? typeof value !== 'boolean'
        : field !== 'memo' || typeof value !== 'string' || value.length > MAX_MEMO || /[\r\n]/.test(value)) {
        throw fail(400, '저장할 내용을 확인해 주세요.');
      }
      const path = metaKey(field, photo);
      if (value === '' || value === false) await del(path);
      else await put(path, field === 'memo' ? value : '1', {
        access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'text/plain;charset=utf-8',
      });
      return res.json({ ok: true });
    }
    throw fail(400, '요청을 확인해 주세요.');
  } catch (error) {
    const status = error.status || 503;
    return res.status(status).json({ error: error.status ? error.message : '다이어리 저장소에 연결할 수 없어요.' });
  }
}
