(() => {
  'use strict';

  const text = new TextDecoder('latin1');

  function label(view, offset, length) {
    return text.decode(new Uint8Array(view.buffer, view.byteOffset + offset, length));
  }

  function section(view, start, length) {
    if (start < 0 || length < 0 || start + length > view.byteLength) return null;
    return new DataView(view.buffer, view.byteOffset + start, length);
  }

  function calendarDay(stamp) {
    const match = /^(\d{4}):(\d{2}):(\d{2}) \d{2}:\d{2}:\d{2}$/.exec(stamp);
    if (!match) return null;
    const [, yyyy, mm, dd] = match;
    const date = new Date(0);
    date.setUTCFullYear(Number(yyyy), Number(mm) - 1, Number(dd));
    if (yyyy === '0000' || date.getUTCMonth() + 1 !== Number(mm) || date.getUTCDate() !== Number(dd)) return null;
    return yyyy + '-' + mm + '-' + dd;
  }

  function tiffDate(view) {
    if (view.byteLength < 8) return null;
    const order = view.getUint16(0);
    if (order !== 0x4949 && order !== 0x4d4d) return null;
    const little = order === 0x4949;
    const short = offset => view.getUint16(offset, little);
    const long = offset => view.getUint32(offset, little);
    if (short(2) !== 42) return null;

    // Read the main image's Exif directory. Thumbnail and modification dates
    // do not identify when this picture was taken.
    let original = null;
    function directory(offset) {
      if (offset < 8 || offset + 2 > view.byteLength) return null;
      const count = short(offset);
      if (offset + 2 + 12 * count > view.byteLength) return null;
      let exifOffset = null;
      for (let index = 0; index < count; index++) {
        const entry = offset + 2 + 12 * index;
        const tag = short(entry);
        const type = short(entry + 2);
        const size = long(entry + 4);
        const value = long(entry + 8);
        if (tag === 0x8769 && type === 4 && size === 1) exifOffset = value;
        if (tag === 0x9003 && type === 2 && size >= 19 && value + size <= view.byteLength) {
          original = calendarDay(label(view, value, 19)) || original;
        }
      }
      return exifOffset;
    }
    const exifOffset = directory(long(4));
    if (exifOffset !== null) directory(exifOffset);
    return original;
  }

  function exifDate(view, start, size) {
    if (size >= 6 && label(view, start, 6) === 'Exif\0\0') {
      start += 6;
      size -= 6;
    }
    const payload = section(view, start, size);
    return payload && tiffDate(payload);
  }

  function jpegDate(view) {
    let pos = 2;
    while (pos + 4 <= view.byteLength && view.getUint8(pos) === 0xff) {
      while (pos < view.byteLength && view.getUint8(pos) === 0xff) pos++;
      const marker = view.getUint8(pos++);
      if (marker === 0xda || marker === 0xd9) break;
      const size = view.getUint16(pos);
      if (size < 2 || pos + size > view.byteLength) break;
      if (marker === 0xe1 && size >= 8 && label(view, pos + 2, 6) === 'Exif\0\0') {
        const date = exifDate(view, pos + 2, size - 2);
        if (date) return date;
      }
      pos += size;
    }
    return null;
  }

  function chunkDate(view, png) {
    let pos = png ? 8 : 12;
    while (pos + 8 <= view.byteLength) {
      const size = view.getUint32(pos + (png ? 0 : 4), !png);
      if (pos + 8 + size > view.byteLength) break;
      const type = label(view, pos + (png ? 4 : 0), 4);
      if (type === (png ? 'eXIf' : 'EXIF')) return exifDate(view, pos + 8, size);
      pos += 8 + size + (png ? 4 : size % 2);
    }
    return null;
  }

  function* boxes(view, start, end) {
    while (start + 8 <= end) {
      let size = view.getUint32(start);
      const type = label(view, start + 4, 4);
      let header = 8;
      if (size === 0) size = end - start;
      else if (size === 1) {
        if (start + 16 > end || view.getUint32(start + 8) !== 0) return;
        size = view.getUint32(start + 12);
        header = 16;
      }
      if (size < header || start + size > end) return;
      yield { type, start: start + header, end: start + size };
      start += size;
    }
  }

  // HEIF stores Exif as an item. Follow its declared extent in mdat/idat
  // rather than treating incidental byte sequences in image data as metadata.
  function heifDate(view) {
    const meta = Array.from(boxes(view, 0, view.byteLength)).find(box => box.type === 'meta');
    if (!meta) return null;
    const children = Array.from(boxes(view, meta.start + 4, meta.end));
    const info = children.find(box => box.type === 'iinf');
    const locations = children.find(box => box.type === 'iloc');
    if (!info || !locations) return null;
    const first = info.start + (view.getUint8(info.start) === 0 ? 6 : 8);
    const ids = new Set();
    for (const entry of boxes(view, first, info.end)) {
      if (entry.type !== 'infe') continue;
      const version = view.getUint8(entry.start);
      if (version !== 2 && version !== 3) continue;
      const wide = version === 3;
      const typeOffset = entry.start + (wide ? 10 : 8);
      if (typeOffset + 4 <= entry.end && label(view, typeOffset, 4) === 'Exif') {
        ids.add(wide ? view.getUint32(entry.start + 4) : view.getUint16(entry.start + 4));
      }
    }
    if (!ids.size) return null;

    let pos = locations.start;
    function read(size) {
      if (size > 8 || pos + size > locations.end) throw new RangeError();
      let value = 0;
      for (let i = 0; i < size; i++) value = value * 256 + view.getUint8(pos++);
      if (!Number.isSafeInteger(value)) throw new RangeError();
      return value;
    }
    const version = read(1);
    if (version > 2) return null;
    read(3);
    const sizes = read(1);
    if (!(sizes & 15)) return null;
    const baseAndIndex = read(1);
    const entries = read(version === 2 ? 4 : 2);
    for (let i = 0; i < entries; i++) {
      const id = read(version === 2 ? 4 : 2);
      const method = version ? read(2) & 15 : 0;
      const reference = read(2);
      const base = read(baseAndIndex >> 4);
      const extents = read(2);
      const data = method === 1 ? children.find(box => box.type === 'idat') : null;
      for (let j = 0; j < extents; j++) {
        if (version) read(baseAndIndex & 15);
        const offset = read(sizes >> 4);
        const length = read(sizes & 15);
        if (!ids.has(id) || reference || extents !== 1 || (method !== 0 && !data)) continue;
        const start = (data?.start || 0) + base + offset;
        if (length < 8 || start + length > (data?.end ?? view.byteLength)) continue;
        const tiff = 4 + view.getUint32(start);
        if (tiff >= length) continue;
        const date = exifDate(view, start + tiff, length - tiff);
        if (date) return date;
      }
    }
    return null;
  }

  window.readCaptureDate = async function readCaptureDate(file) {
    try {
      const view = new DataView(await file.arrayBuffer());
      if (view.byteLength < 12) return null;
      if (view.getUint16(0) === 0xffd8) return jpegDate(view);
      if (view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a) return chunkDate(view, true);
      if (label(view, 0, 4) === 'RIFF' && label(view, 8, 4) === 'WEBP') return chunkDate(view, false);
      if (label(view, 4, 4) === 'ftyp') return heifDate(view);
      return tiffDate(view);
    } catch {
      return null;
    }
  };
})();
