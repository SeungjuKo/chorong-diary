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
  const stage = dialog.querySelector('.viewer-stage');
  let records = [];
  let index = 0;
  let busy = false;
  let viewVersion = 0;
  let touchStart = null;

  function updateControls() {
    const single = records.length < 2;
    previous.hidden = next.hidden = position.hidden = single;
    previous.disabled = busy || index === 0;
    next.disabled = busy || index >= records.length - 1;
    close.disabled = busy;
    remove.disabled = busy || image.hidden;
  }

  async function show(target) {
    if (busy || !records[target]) return;
    const version = ++viewVersion;
    index = target;
    image.hidden = true;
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
    if (!items?.[startIndex] || busy) return;
    records = items.slice();
    show(startIndex);
    if (!dialog.open) dialog.showModal();
  }

  function setBusy(value) {
    busy = value;
    touchStart = null;
    updateControls();
  }

  previous.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  dialog.addEventListener('keydown', event => {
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

  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog && !busy) dialog.close();
  });
  dialog.addEventListener('cancel', event => {
    if (busy) event.preventDefault();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    viewVersion++;
    image.hidden = true;
    message.textContent = '';
    records = [];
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
