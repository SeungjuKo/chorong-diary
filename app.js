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
  let objectUrls = new Map();
  let loadNumber = 0;
  let ready = false;
  let saving = false;

  function photoUrl(record) {
    if (!objectUrls.has(record.id)) {
      objectUrls.set(record.id, URL.createObjectURL(record.blob));
    }
    return objectUrls.get(record.id);
  }

  function clearUrls() {
    for (const url of objectUrls.values()) URL.revokeObjectURL(url);
    objectUrls.clear();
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
    byId('month-title').textContent = selected.getFullYear() + '년 ' + (selected.getMonth() + 1) + '월';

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
        thumb.src = photoUrl(records[0]);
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
    const gallery = document.createDocumentFragment();
    for (const [index, record] of records.entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'photo';
      button.dataset.index = index;
      button.setAttribute('aria-label', (index + 1) + '번째 사진 크게 보기');
      const image = document.createElement('img');
      image.alt = record.name;
      image.src = photoUrl(record);
      image.loading = 'lazy';
      button.append(image);
      gallery.append(button);
    }
    byId('gallery').replaceChildren(gallery);
  }

  async function loadMonth(message = '') {
    const version = ++loadNumber;
    ready = false;
    photosByDate.clear();
    clearUrls();
    renderCalendar();
    renderAlbum();
    byId('status').textContent = '사진을 불러오는 중입니다.';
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
    } catch {
      if (version === loadNumber) byId('status').textContent = '사진을 불러올 수 없습니다. 브라우저의 저장 공간 설정을 확인한 뒤 다시 열어주세요.';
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

  async function upload(files, key) {
    if (!files.length || saving) return;
    saving = true;
    byId('upload').disabled = true;
    byId('status').textContent = '사진을 저장하는 중입니다.';
    try {
      const supported = [];
      for (const file of files) {
        if (await readableImage(file)) supported.push(file);
      }
      if (supported.length) await window.photoStore.add(key, supported);
      const skipped = files.length - supported.length;
      const message = [
        supported.length ? key + '에 사진 ' + supported.length + '장을 저장했습니다.' : '',
        skipped ? '읽을 수 없는 파일 ' + skipped + '개를 건너뛰었습니다.' : ''
      ].filter(Boolean).join(' ');
      if (supported.length) await loadMonth(message);
      else byId('status').textContent = message;
    } catch (error) {
      byId('status').textContent = error?.name === 'QuotaExceededError'
        ? '저장 공간이 부족합니다. 브라우저의 여유 공간을 확인해주세요.'
        : '사진을 저장할 수 없습니다. 브라우저의 저장 공간 설정을 확인해주세요.';
    } finally {
      saving = false;
      byId('upload').disabled = !ready;
    }
  }

  byId('prev-month').onclick = () => changeMonth(-1);
  byId('next-month').onclick = () => changeMonth(1);
  byId('today').onclick = () => selectDate(new Date());
  byId('calendar-grid').addEventListener('click', event => {
    const button = event.target.closest('button[data-date]');
    if (!button) return;
    const [year, month, day] = button.dataset.date.split('-').map(Number);
    selectDate(new Date(year, month - 1, day));
    byId('calendar-grid').querySelector('.is-selected')?.focus({ preventScroll: true });
    if (window.matchMedia('(max-width: 700px)').matches) byId('album').scrollIntoView({ block: 'start' });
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
  byId('gallery').addEventListener('click', event => {
    const button = event.target.closest('button[data-index]');
    if (!button) return;
    const record = photosByDate.get(dateKey(selected))?.[Number(button.dataset.index)];
    if (!record) return;
    byId('viewer-image').src = photoUrl(record);
    byId('viewer-image').alt = record.name;
    viewer.showModal();
  });
  byId('close-viewer').onclick = () => viewer.close();
  viewer.onclick = event => { if (event.target === viewer) viewer.close(); };
  viewer.onclose = () => byId('viewer-image').removeAttribute('src');

  loadMonth();
})();
