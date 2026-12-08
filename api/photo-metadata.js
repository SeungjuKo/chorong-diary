const { list, get, put, del } = require('@vercel/blob');

const DIARY_API = 'https://cmfteohycprcjrkknmoz.supabase.co/functions/v1/chorong-api';
const PUBLIC_KEY = 'sb_publishable_NoMkmdMoxhHc3l1ItNYTtw_B9RCy0wX';
const PREFIX = 'chorong/v1/';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PHOTO_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const MAX_MEMO = 200;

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
  if (!response.ok) throw fail(response.status === 401 ? 401 : 502, '사진 서버에 연결할 수 없습니다.');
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

function key(field, photo) {
  return PREFIX + field + '/' + photo.date + '/' + photo.id;
}

async function readMemo(path) {
  const result = await get(path, { access: 'private', useCache: false });
  return result ? new Response(result.stream).text() : '';
}

async function decorate(photos) {
  if (!photos.length) return [];
  const months = [...new Set(photos.map(photo => photo.date.slice(0, 7)))];
  const prefixes = months.flatMap(month => ['memo', 'favorite'].map(field => PREFIX + field + '/' + month));
  const stored = new Set((await Promise.all(prefixes.map(paths))).flat());
  return Promise.all(photos.map(async photo => ({
    ...photo,
    favorite: stored.has(key('favorite', photo)),
    memo: stored.has(key('memo', photo)) ? await readMemo(key('memo', photo)) : '',
  })));
}

async function range(token, from, to) {
  const { photos } = await diary(token, 'list', { from, to });
  if (!Array.isArray(photos)) throw fail(502, '사진 목록을 읽지 못했습니다.');
  return photos;
}

async function favorites(token) {
  const prefix = PREFIX + 'favorite/';
  const marked = new Set(await paths(prefix));
  const dates = [...new Set([...marked].map(path => path.slice(prefix.length).split('/')[0]).filter(validDate))].sort().reverse();
  const result = [];
  // Date-scoped queries keep deleted photos and obsolete signed URLs out of the album.
  for (const date of dates) {
    const photos = await range(token, date, date);
    const matching = photos.filter(photo => marked.has(key('favorite', photo)));
    result.push(...await Promise.all(matching.map(async photo => ({
      ...photo, favorite: true, memo: await readMemo(key('memo', photo)),
    }))));
  }
  return result;
}

async function handle(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.headers.origin === 'null') {
    res.setHeader('Access-Control-Allow-Origin', 'null');
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-chorong-token');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST 요청을 사용해 주세요.' });
  const token = req.headers['x-chorong-token'];
  if (typeof token !== 'string' || !token) return res.status(401).json({ error: '사진일기를 먼저 열어 주세요.' });
  try {
    const state = await diary(token, 'status');
    if (state.authenticated !== true) throw fail(401, '비밀번호를 다시 입력해 주세요.');
    const { action, from, to, date, id, field, value } = req.body || {};
    if (action === 'list') {
      if (!validDate(from) || !validDate(to) || to < from || Date.parse(to) - Date.parse(from) > 45 * 86400000) {
        throw fail(400, '날짜 범위를 확인해 주세요.');
      }
      const photos = await range(token, from, to);
      try {
        return res.json({ photos: await decorate(photos) });
      } catch {
        return res.json({ photos: photos.map(photo => ({ ...photo, metadataUnavailable: true })) });
      }
    }
    if (action === 'favorites') return res.json({ photos: await favorites(token) });
    if (action !== 'update' && action !== 'clear-deleted') throw fail(400, '요청을 확인해 주세요.');
    if (!validDate(date) || !['string', 'number'].includes(typeof id) || !PHOTO_ID.test(String(id))) {
      throw fail(400, '사진 정보를 확인해 주세요.');
    }
    const photos = await range(token, date, date);
    const exists = photos.some(photo => String(photo.id) === String(id));
    const photo = { date, id };
    if (action === 'clear-deleted') {
      if (exists) throw fail(409, '사진이 아직 남아 있습니다.');
      await del([key('memo', photo), key('favorite', photo)]);
      return res.json({ ok: true });
    }
    if (!exists) throw fail(404, '사진을 찾을 수 없습니다.');
    if (field === 'favorite' ? typeof value !== 'boolean' :
      field !== 'memo' || typeof value !== 'string' || value.length > MAX_MEMO || /[\r\n]/.test(value)) {
      throw fail(400, '저장할 내용을 확인해 주세요.');
    }
    const path = key(field, photo);
    if (value === '' || value === false) await del(path);
    else await put(path, field === 'memo' ? value : '1', {
      access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'text/plain;charset=utf-8',
    });
    return res.json({ ok: true });
  } catch (error) {
    const status = error.status || 503;
    return res.status(status).json({ error: error.status ? error.message : '메모와 즐겨찾기 저장소에 연결할 수 없습니다.' });
  }
}

module.exports = handle;
