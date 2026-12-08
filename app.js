(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const pad = value => String(value).padStart(2, '0');
  const monthKey = date => date.getFullYear() + '-' + pad(date.getMonth() + 1);
  const dateKey = date => monthKey(date) + '-' + pad(date.getDate());
  const dateTitle = date => date.toLocaleDateString('ko-KR', {
    month: 'long', day: 'numeric', weekday: 'long'
  });

  let selected = new Date();
  let photosByDate = new Map();
  let loadNumber = 0;
  let ready = false;
  let saving = false;
  let gateMode = 'unlock';

  let favorites = [];
  let memories = [];
  let favoritesRequest = 0;
  let memoryRequest = 0;
  let session = 0;

  function showGate(mode, message = '') {
    session++;
    loadNumber++;
    favoritesRequest++;
    memoryRequest++;
    favorites = [];
    memories = [];
    photosByDate.clear();
    ready = false;
    byId('memory').hidden = true;
    byId('memory-image').removeAttribute('src');
    byId('favorites-gallery').replaceChildren();
    byId('gallery').replaceChildren();
    byId('calendar-grid').replaceChildren();
    if (byId('undated-dialog').open) byId('undated-dialog').close();
    if (byId('viewer').open) byId('viewer').close();
    gateMode = mode;
    byId('top').hidden = true;
    byId('gate').hidden = false;
    const isSetup = mode === 'setup';
    byId('gate-description').textContent = isSetup
      ? '처음 사용하는 기기에서 사진일기 비밀번호를 설정해 주세요. 설정한 비밀번호로 다른 기기에서도 같은 사진을 볼 수 있어요.'
      : '비밀번호를 입력하면 클라우드에 저장된 초롱이 사진을 불러옵니다.';
    byId('pin-confirm').hidden = !isSetup;
    byId('pin-confirm').required = isSetup;
    byId('pin-input').autocomplete = isSetup ? 'new-password' : 'current-password';
    byId('gate-submit').textContent = isSetup ? '비밀번호 설정하고 시작' : '열기';
    byId('gate-error').textContent = message;
    byId('pin-input').value = '';
    byId('pin-confirm').value = '';
    byId('pin-input').focus();
  }

  function showDiary() {
    byId('gate').hidden = true;
    byId('top').hidden = false;
    switchView(false);
    loadMemory();
  }

  function calendarDates() {
    const year = selected.getFullYear();
    const month = selected.getMonth();
    const start = new Date(year, month, 1).getDay();
    const days = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: Math.ceil((start + days) / 7) * 7 },
      (_, i) => new Date(year, month, i - start + 1));
  }

  function renderCalendar() {
    const today = dateKey(new Date());
    const current = dateKey(selected);
    const grid = document.createDocumentFragment();
    updateHeading();

    for (const date of calendarDates()) {
      const key = dateKey(date);
      const records = photosByDate.get(key) || [];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'day';
      button.dataset.date = key;
      button.classList.toggle('is-outside', date.getMonth() !== selected.getMonth());
      button.classList.toggle('is-selected', key === current);
      button.classList.toggle('is-today', key === today);
      button.classList.toggle('has-photo', records.length > 0);
      button.setAttribute('aria-pressed', String(key === current));
      if (key === today) button.setAttribute('aria-current', 'date');
      button.setAttribute('aria-label', dateTitle(date) + (records.length ? ', 사진 ' + records.length + '장' : ''));
      const number = document.createElement('span');
      number.className = 'day-number';
      number.textContent = date.getDate();
      button.append(number);
      if (records.length) {
        const thumb = document.createElement('img');
        thumb.className = 'day-thumb';
        thumb.src = records[0].url;
        thumb.alt = '';
        button.append(thumb);
        const count = document.createElement('span');
        count.className = 'day-count';
        count.textContent = records.length;
        button.append(count);
      }
      grid.append(button);
    }
    byId('calendar-grid').replaceChildren(grid);
  }

  function renderAlbum() {
    const records = photosByDate.get(dateKey(selected)) || [];
    byId('day-title').textContent = dateTitle(selected);
    byId('photo-count').textContent = ready ? '사진 ' + records.length + '장' : '';
    byId('empty-state').hidden = !ready || records.length > 0;
    byId('upload').disabled = saving || !ready;
    renderGallery('gallery', records);
  }

  function renderGallery(id, records) {
    const gallery = document.createDocumentFragment();
    for (const [index, record] of records.entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'photo';
      button.dataset.index = index;
      button.setAttribute('aria-label', (index + 1) + '번째 사진 크게 보기');
      const image = document.createElement('img');
      image.alt = record.name;
      image.src = record.url;
      image.loading = 'lazy';
      button.append(image);
      gallery.append(button);
    }
    byId(id).replaceChildren(gallery);
  }

  function updateHeading() {
    byId('month-title').textContent = byId('favorites-view').hidden
      ? selected.getFullYear() + '년 ' + (selected.getMonth() + 1) + '월'
      : '즐겨찾기';
  }

  function switchView(starred) {
    byId('calendar-view').hidden = starred;
    byId('favorites-view').hidden = !starred;
    byId('calendar-tab').setAttribute('aria-pressed', String(!starred));
    byId('favorites-tab').setAttribute('aria-pressed', String(starred));
    updateHeading();
    if (starred) loadFavorites();
  }

  function renderFavorites() {
    renderGallery('favorites-gallery', favorites);
    byId('favorites-status').textContent = favorites.length ? '' : '별표를 누른 사진이 여기에 모여요.';
  }

  async function loadFavorites() {
    const request = ++favoritesRequest;
    favorites = [];
    byId('favorites-gallery').replaceChildren();
    byId('favorites-status').textContent = '사진을 불러오는 중입니다.';
    try {
      const records = await window.photoStore.listFavorites();
      if (request !== favoritesRequest) return;
      favorites = records;
      renderFavorites();
    } catch (error) {
      if (request !== favoritesRequest) return;
      if (error.unauthorized) return showGate('unlock', '비밀번호를 다시 입력해 주세요.');
      byId('favorites-status').textContent = '즐겨찾기를 불러오지 못했어요. 즐겨찾기를 다시 눌러 주세요.';
    }
  }

  async function loadMemory() {
    const request = ++memoryRequest;
    const today = new Date();
    const yearAgo = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate());
    if (yearAgo.getMonth() !== today.getMonth()) return;
    const key = dateKey(yearAgo);
    try {
      const records = await window.photoStore.listRange(key, key);
      if (request !== memoryRequest) return;
      memories = records;
      byId('memory').hidden = !records.length;
      if (records.length) byId('memory-image').src = records[0].url;
    } catch (error) {
      if (request !== memoryRequest) return;
      byId('memory').hidden = true;
      if (error.unauthorized) showGate('unlock', '비밀번호를 다시 입력해 주세요.');
    }
  }

  byId('calendar-tab').onclick = () => switchView(false);
  byId('favorites-tab').onclick = () => switchView(true);
  byId('memory-open').onclick = () => window.photoViewer.open(memories, 0);
  window.addEventListener('photo-unauthorized', () => showGate('unlock', '비밀번호를 다시 입력해 주세요.'));
  window.addEventListener('photo-updated', ({ detail }) => {
    for (const list of [...photosByDate.values(), memories, favorites]) {
      const record = list.find(item => item.id === detail.id);
      if (record) Object.assign(record, detail);
    }
    if (detail.favorite === false) favorites = favorites.filter(item => item.id !== detail.id);
    if (!byId('favorites-view').hidden) {
      if (detail.favorite === true && !favorites.some(item => item.id === detail.id)) {
        loadFavorites();
      } else {
        renderFavorites();
      }
    }
  });

  async function loadMonth(message = '') {
    const version = ++loadNumber;
    ready = false;
    photosByDate.clear();
    renderCalendar();
    renderAlbum();
    byId('status').textContent = '클라우드에서 사진을 불러오는 중입니다.';
    try {
      const dates = calendarDates();
      const records = await window.photoStore.listRange(dateKey(dates[0]), dateKey(dates[dates.length - 1]));
      if (version !== loadNumber) return;
      for (const record of records) {
        if (!photosByDate.has(record.date)) photosByDate.set(record.date, []);
        photosByDate.get(record.date).push(record);
      }
      ready = true;
      byId('status').textContent = message;
      renderCalendar();
      renderAlbum();
    } catch (error) {
      if (version !== loadNumber) return;
      if (error?.unauthorized) {
        showGate('unlock', '로그인이 만료되었습니다. 비밀번호를 다시 입력해 주세요.');
        return;
      }
      byId('status').textContent = error?.message || '사진을 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.';
    }
  }

  function selectDate(date) {
    const sameMonth = monthKey(date) === monthKey(selected);
    selected = date;
    if (!sameMonth || !ready) {
      loadMonth();
    } else {
      byId('status').textContent = '';
      renderCalendar();
      renderAlbum();
    }
  }

  function changeMonth(step) {
    const year = selected.getFullYear();
    const month = selected.getMonth() + step;
    const lastDay = new Date(year, month + 1, 0).getDate();
    selectDate(new Date(year, month, Math.min(selected.getDate(), lastDay)));
  }

  function readableImage(file) {
    if (file.type && !file.type.startsWith('image/')) return Promise.resolve(false);
    return new Promise(resolve => {
      const image = new Image();
      const url = URL.createObjectURL(file);
      function finish(result) {
        URL.revokeObjectURL(url);
        resolve(result);
      }
      image.onload = () => finish(true);
      image.onerror = () => finish(false);
      image.src = url;
    });
  }

  function chooseMissingDate(count, key) {
    const dialog = byId('undated-dialog');
    const input = byId('undated-date');
    byId('undated-info').textContent = '촬영일 정보가 없는 사진 ' + count + '장을 어느 날짜에 담을까요?';
    input.value = key;
    dialog.returnValue = '';
    return new Promise(resolve => {
      byId('undated-apply').onclick = event => {
        event.preventDefault();
        if (input.value && input.reportValidity()) dialog.close('apply');
      };
      byId('undated-cancel').onclick = event => { event.preventDefault(); dialog.close(); };
      dialog.addEventListener('close', () => resolve(dialog.returnValue === 'apply' ? input.value : null), { once: true });
      dialog.showModal();
    });
  }

  async function upload(files, key) {
    if (!files.length || saving) return;
    saving = true;
    byId('upload').disabled = true;
    byId('status').textContent = '클라우드에 사진을 올리는 중입니다.';
    const activeSession = session;
    const photos = [];
    const groups = new Map();
    const saved = [];
    let skipped = 0;
    let failure = '';
    let expired = false;
    try {
      for (const file of files) {
        if (!await readableImage(file)) {
          skipped++;
          continue;
        }
        const captureDate = await window.readCaptureDate(file);
        photos.push({ file, captureDate });
      }
      if (activeSession !== session) return;
      const missing = photos.filter(photo => !photo.captureDate).length;
      const fallback = missing ? await chooseMissingDate(missing, key) : key;
      if (!fallback) {
        byId('status').textContent = '사진 추가를 취소했습니다.';
        return;
      }
      for (const { file, captureDate } of photos) {
        const date = captureDate || fallback;
        if (!groups.has(date)) groups.set(date, { date, files: [], undated: 0 });
        const group = groups.get(date);
        group.files.push(file);
        if (!captureDate) group.undated++;
      }
      for (const group of groups.values()) {
        if (activeSession !== session) return;
        await window.photoStore.add(group.date, group.files);
        saved.push(group);
      }
    } catch (error) {
      expired = Boolean(error?.unauthorized);
      failure = expired ? '로그인이 만료되었습니다. 비밀번호를 다시 입력해 주세요.'
        : error?.message || '사진을 저장할 수 없습니다.';
    } finally {
      saving = false;
      byId('upload').disabled = !ready;
    }
    if (activeSession !== session) return;
    const report = [];
    if (saved.length) {
      report.push('저장 완료 · ' + saved.map(group => group.date + ' (' + group.files.length + '장)').join(', '));
      const undated = saved.reduce((sum, group) => sum + group.undated, 0);
      if (undated) report.push('촬영일 정보가 없는 ' + undated + '장은 선택한 날짜에 저장했습니다.');
    }
    if (skipped) report.push('읽을 수 없는 파일 ' + skipped + '개를 건너뛰었습니다.');
    if (failure) report.push(failure);
    const message = report.join(' ');
    if (expired) {
      showGate('unlock', message);
      return;
    }
    if (saved.length) {
      if (dateKey(selected) === key) {
        const [year, month, day] = saved[0].date.split('-').map(Number);
        selected = new Date(year, month - 1, day);
      }
      switchView(false);
      loadMemory();
      await loadMonth(message);
    } else {
      byId('status').textContent = message;
    }
  }

  byId('gate-form').addEventListener('submit', async event => {
    event.preventDefault();
    const pin = byId('pin-input').value.trim();
    const confirmPin = byId('pin-confirm').value.trim();
    const submitBtn = byId('gate-submit');
    byId('gate-error').textContent = '';

    if (pin.length < 4 || pin.length > 20) {
      byId('gate-error').textContent = '비밀번호는 4자 이상 20자 이하로 입력해 주세요.';
      return;
    }
    if (gateMode === 'setup' && pin !== confirmPin) {
      byId('gate-error').textContent = '비밀번호 확인이 일치하지 않습니다.';
      return;
    }

    submitBtn.disabled = true;
    try {
      if (gateMode === 'setup') await window.photoStore.setupPin(pin);
      else await window.photoStore.unlock(pin);
      showDiary();
      await loadMonth();
    } catch (error) {
      byId('gate-error').textContent = error?.message || '인증에 실패했습니다.';
    } finally {
      submitBtn.disabled = false;
    }
  });

  byId('lock-button').onclick = () => {
    window.photoStore.lock();
    photosByDate.clear();
    ready = false;
    showGate('unlock');
  };

  byId('prev-month').onclick = () => changeMonth(-1);
  byId('next-month').onclick = () => changeMonth(1);
  byId('today').onclick = () => selectDate(new Date());
  byId('calendar-grid').addEventListener('click', event => {
    const button = event.target.closest('button[data-date]');
    if (!button) return;
    const [year, month, day] = button.dataset.date.split('-').map(Number);
    selectDate(new Date(year, month - 1, day));
    byId('calendar-grid').querySelector('.is-selected')?.focus({ preventScroll: true });
    if (byId('day-title').getBoundingClientRect().bottom > window.innerHeight) {
      byId('album').scrollIntoView({ block: 'start' });
    }
  });

  let uploadDate;
  byId('upload').onclick = () => {
    uploadDate = dateKey(selected);
    byId('file-input').click();
  };
  byId('file-input').onchange = event => {
    const files = Array.from(event.target.files);
    event.target.value = '';
    upload(files, uploadDate || dateKey(selected));
  };

  const viewer = byId('viewer');
  function openThumbnail(event, records) {
    const button = event.target.closest('button[data-index]');
    if (!button) return;
    window.photoViewer.open(records, Number(button.dataset.index));
  }
  byId('gallery').onclick = event => openThumbnail(event, photosByDate.get(dateKey(selected)) || []);
  byId('favorites-gallery').onclick = event => openThumbnail(event, favorites);

  byId('delete-photo').onclick = async () => {
    const record = window.photoViewer.current();
    if (!record || !window.confirm('이 사진을 삭제할까요?')) return;
    const targetId = record.id;
    window.photoViewer.setBusy(true);
    try {
      await window.photoStore.remove(targetId, record.date);
      viewer.close();
      if (!byId('favorites-view').hidden) loadFavorites();
      loadMemory();
      await loadMonth('사진을 삭제했습니다.');
    } catch (error) {
      window.photoViewer.setBusy(false);
      if (error?.unauthorized) {
        viewer.close();
        showGate('unlock', '로그인이 만료되었습니다. 비밀번호를 다시 입력해 주세요.');
        return;
      }
      byId('edit-status').textContent = error?.message || '사진을 삭제하지 못했습니다.';
    }
  };

  async function init() {
    try {
      const info = await window.photoStore.status();
      if (!info.pinConfigured) {
        showGate('setup');
        return;
      }
      if (!info.authenticated) {
        showGate('unlock');
        return;
      }
      showDiary();
      await loadMonth();
    } catch {
      showGate('unlock', '서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.');
    }
  }

  init();
})();
