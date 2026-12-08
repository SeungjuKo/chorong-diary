(() => {
  'use strict';

  const dialog = document.getElementById('viewer');
  const image = document.getElementById('viewer-image');
  const message = document.getElementById('viewer-message');
  const position = document.getElementById('viewer-position');
  const previous = document.getElementById('viewer-prev');
  const next = document.getElementById('viewer-next');
  const close = document.getElementById('close-viewer');
  const remove = document.getElementById('delete-photo');
  const favorite = document.getElementById('favorite-photo');
  const favoriteMark = document.getElementById('favorite-mark');
  const memo = document.getElementById('photo-memo');
  const memoForm = document.getElementById('memo-form');
  const saveMemo = document.getElementById('save-memo');
  const editStatus = document.getElementById('edit-status');
  const stage = dialog.querySelector('.viewer-stage');
  let records = [];
  let index = 0;
  let busy = false;
  let viewVersion = 0;
  let touchStart = null;

  function unsaved() {
    return dialog.open && records[index] && memo.value !== (records[index].memo || '');
  }

  function mayLeave() {
    return !busy && (!unsaved() || window.confirm('작성 중인 메모를 저장하지 않고 이동할까요?'));
  }

  function updateControls() {
    const single = records.length < 2;
    previous.hidden = next.hidden = position.hidden = single;
    previous.disabled = busy || index === 0;
    next.disabled = busy || index >= records.length - 1;
    close.disabled = busy;
    remove.disabled = busy || image.hidden;
    const readOnly = busy || image.hidden || records[index]?.metadataUnavailable;
    favorite.disabled = readOnly;
    memo.disabled = readOnly;
    saveMemo.hidden = !unsaved();
    saveMemo.disabled = readOnly;
    favorite.setAttribute('aria-pressed', String(Boolean(records[index]?.favorite)));
    favoriteMark.textContent = records[index]?.favorite ? '★' : '☆';
  }

  async function show(target) {
    if (!records[target] || !mayLeave()) return;
    const version = ++viewVersion;
    index = target;
    image.hidden = true;
    memo.value = records[index].memo || '';
    editStatus.textContent = records[index].metadataUnavailable ? '메모와 즐겨찾기를 불러오지 못했어요. 잠시 후 페이지를 새로고침해 주세요.' : '';
    message.textContent = '사진을 불러오는 중입니다.';
    image.src = records[index].url;
    image.alt = records[index].name || '초롱이 사진';
    position.textContent = (index + 1) + ' / ' + records.length;
    updateControls();
    try {
      await image.decode();
      if (version !== viewVersion) return;
      image.hidden = false;
      message.textContent = '';
      updateControls();
    } catch {
      if (version === viewVersion) message.textContent = '사진을 불러오지 못했습니다.';
    }
  }

  function open(items, startIndex) {
    if (!items?.[startIndex] || busy || dialog.open) return;
    records = items.slice();
    show(startIndex);
    if (!dialog.open) dialog.showModal();
  }

  function setBusy(value) {
    busy = value;
    touchStart = null;
    updateControls();
  }

  async function save(patch) {
    if (busy || image.hidden || !dialog.open || records[index]?.metadataUnavailable) return;
    const record = records[index];
    setBusy(true);
    editStatus.textContent = '';
    try {
      await window.photoStore.updatePhoto(record.id, patch, record.date);
      Object.assign(record, patch);
      window.dispatchEvent(new CustomEvent('photo-updated', { detail: { id: record.id, ...patch } }));
      if ('memo' in patch) {
        memo.value = record.memo;
        editStatus.textContent = '메모를 저장했어요.';
      }
    } catch (error) {
      if (error?.unauthorized) {
        dialog.close();
        window.dispatchEvent(new Event('photo-unauthorized'));
        return;
      }
      editStatus.textContent = error?.message || '저장하지 못했어요. 다시 시도해 주세요.';
    } finally {
      setBusy(false);
    }
  }

  memo.addEventListener('input', () => {
    editStatus.textContent = '';
    updateControls();
  });
  memoForm.addEventListener('submit', event => {
    event.preventDefault();
    if (unsaved()) save({ memo: memo.value.trim() });
  });
  favorite.addEventListener('click', () => save({ favorite: !records[index].favorite }));
  window.addEventListener('beforeunload', event => {
    if (unsaved()) {
      event.preventDefault();
      event.returnValue = '';
    }
  });

  previous.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  dialog.addEventListener('keydown', event => {
    if (event.target === memo || event.isComposing) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(index + (event.key === 'ArrowRight' ? 1 : -1));
  });

  stage.addEventListener('touchstart', event => {
    touchStart = null;
    if (busy || event.touches.length !== 1 || event.target.closest('button')) return;
    const { clientX, clientY } = event.touches[0];
    touchStart = { x: clientX, y: clientY };
  }, { passive: true });
  stage.addEventListener('touchcancel', () => { touchStart = null; });
  stage.addEventListener('touchend', event => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.x;
    const dy = touch.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      show(index + (dx < 0 ? 1 : -1));
    }
  }, { passive: true });

  close.addEventListener('click', () => { if (mayLeave()) dialog.close(); });
  dialog.addEventListener('click', event => {
    if (event.target === dialog && mayLeave()) dialog.close();
  });
  dialog.addEventListener('cancel', event => {
    if (!mayLeave()) event.preventDefault();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    viewVersion++;
    image.hidden = true;
    message.textContent = '';
    records = [];
    memo.value = '';
    editStatus.textContent = '';
    index = 0;
    setBusy(false);
    image.removeAttribute('src');
    image.alt = '';
    position.textContent = '';
  });

  window.photoViewer = Object.freeze({
    open,
    current: () => dialog.open && !image.hidden ? records[index] : null,
    setBusy
  });
})();
