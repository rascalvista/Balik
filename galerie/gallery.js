(() => {
  'use strict';

  const find = selector => document.querySelector(selector);
  const story = find('#gallery-story');
  const search = find('#gallery-search');
  const viewport = find('#gallery-viewport');
  const canvas = find('#gallery-canvas');
  const picture = find('.gallery-painting');
  const tray = find('#gallery-tray');
  const count = find('#gallery-count');
  const guide = find('#gallery-guide');
  const announcement = find('#gallery-announcement');
  const curator = find('#curator-line');
  const beginning = curator.textContent;
  const begin = find('#gallery-begin');
  const collect = find('#gallery-collect');
  const lift = find('#gallery-lift');
  const returnButton = find('#gallery-return');
  const plus = find('#gallery-plus');
  const minus = find('#gallery-minus');
  const items = [
    {id: 'mug', name: 'Hrnek', x: 747, y: 695, size: 33, angle: 0},
    {id: 'key', name: 'Klíč', x: 106, y: 927, size: 35, angle: -12},
    {id: 'umbrella', name: 'Deštník', x: 1457, y: 603, size: 72, angle: 35},
    {id: 'glasses', name: 'Brýle', x: 1495, y: 319, size: 42, angle: -7},
    {id: 'sock', name: 'Ponožka', x: 1107, y: 878, size: 43, angle: -31},
    {id: 'spoon', name: 'Lžíce', x: 266, y: 541, size: 39, angle: 14},
    {id: 'toothbrush', name: 'Zubní kartáček', x: 921, y: 285, size: 43, angle: 6},
  ];
  const saveKey = 'balik.gallery.v1';
  const run = balikProgress.load()?.run;
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const camera = {x: 0, y: 0, scale: 1, width: 0, height: 0, min: 1, max: 1};
  let found = readFinds();
  let drag;
  let returnTimer;

  const elevator = createElevatorPanel({
    floor: '7',
    destination: '8',
    onPress: () => galleryAudio.cue('click'),
    onTravel: () => find('#office-preview').showModal()
  });

  function readFinds() {
    if (run) {
      try {
        const saved = JSON.parse(localStorage.getItem(saveKey));
        if (saved?.run === run && Array.isArray(saved.found)) {
          return new Set(items.filter(item => saved.found.includes(item.id)).map(item => item.id));
        }
      } catch {}
    }
    return new Set();
  }

  function saveFinds() {
    if (!run || balikProgress.load()?.run !== run) return;
    try {
      localStorage.setItem(saveKey, JSON.stringify({run, found: [...found]}));
    } catch {}
  }

  function icon(item) {
    const img = document.createElement('img');
    img.src = 'art/' + item.id + '.webp';
    img.alt = '';
    img.draggable = false;
    return img;
  }

  for (const item of items) {
    const target = document.createElement('button');
    target.type = 'button';
    target.className = 'gallery-target';
    target.dataset.item = item.id;
    target.setAttribute('aria-label', item.name);
    target.style.left = item.x + 'px';
    target.style.top = item.y + 'px';
    target.style.setProperty('--target-size', Math.max(66, item.size + 24) + 'px');
    target.style.setProperty('--item-size', item.size + 'px');
    target.style.setProperty('--item-angle', item.angle + 'deg');
    target.append(icon(item));
    target.addEventListener('click', event => {
      if (event.detail === 0) discover(item);
    });
    const slot = document.createElement('li');
    slot.title = item.name;
    slot.append(icon(item));
    canvas.append(target);
    tray.append(slot);
    item.target = target;
    item.slot = slot;
  }

  function renderFinds() {
    for (const {id, name, target, slot} of items) {
      const done = found.has(id);
      target.disabled = done;
      target.classList.toggle('is-found', done);
      slot.classList.toggle('is-found', done);
      slot.setAttribute('aria-label', name + (done ? ' – nalezeno' : ' – hledá se'));
    }
    count.textContent = 'Nalezeno ' + found.size + ' / ' + items.length;
    const finished = found.size === items.length;
    guide.hidden = finished;
    returnButton.hidden = !finished;
  }

  function showStory(phase, focus = false) {
    clearTimeout(returnTimer);
    story.hidden = false;
    search.hidden = true;
    begin.hidden = phase !== 'intro';
    collect.hidden = phase !== 'prize';
    lift.hidden = phase !== 'complete';
    begin.textContent = found.size ? 'Vrátit se k obrazu' : 'Prohlédnout obraz';
    const line = phase === 'prize'
      ? '„Všech sedm! Vsadím se, že sis cestou všiml i něčeho dalšího. Tady máš tlačítko do kanceláří.“'
      : phase === 'complete' ? '„Na ochozu se klidně zdrž. Kanceláře jsou výtahem o patro výš.“' : beginning;
    if (curator.textContent !== line) curator.textContent = line;
    if (focus) (phase === 'prize' ? collect : phase === 'complete' ? lift : begin).focus({preventScroll: true});
  }

  function discover(item) {
    if (search.hidden || found.has(item.id)) return;
    found.add(item.id);
    saveFinds();
    renderFinds();
    announcement.textContent = item.name + ' — nalezeno. ' + count.textContent + '.';
    galleryAudio.cue(found.size === items.length ? 'win' : 'find');
    if (found.size === items.length) {
      returnTimer = setTimeout(() => {
        if (!document.hidden && !document.querySelector('dialog[open]')) showStory('prize', true);
      }, 1200);
    }
  }

  function applyCamera() {
    const width = picture.width * camera.scale;
    const height = picture.height * camera.scale;
    camera.x = width < camera.width ? (camera.width - width) / 2 : clamp(camera.x, camera.width - width, 0);
    camera.y = height < camera.height ? (camera.height - height) / 2 : clamp(camera.y, camera.height - height, 0);
    canvas.style.transform = 'translate(' + camera.x + 'px, ' + camera.y + 'px) scale(' + camera.scale + ')';
    plus.disabled = camera.scale >= camera.max;
    minus.disabled = camera.scale <= camera.min;
  }

  function resizeCamera(initial = false) {
    if (search.hidden || !viewport.clientWidth || !viewport.clientHeight) return;
    const centerX = initial ? picture.width / 2 : (camera.width / 2 - camera.x) / camera.scale;
    const centerY = initial ? picture.height / 2 : (camera.height / 2 - camera.y) / camera.scale;
    camera.width = viewport.clientWidth;
    camera.height = viewport.clientHeight;
    const horizontal = camera.width / picture.width;
    const vertical = camera.height / picture.height;
    camera.min = Math.min(horizontal, vertical);
    const fill = Math.max(horizontal, vertical);
    camera.max = Math.max(fill * 1.35, camera.min * 3.45);
    camera.scale = initial ? Math.min(Math.max(fill, camera.min * 1.45), camera.max)
      : clamp(camera.scale, camera.min, camera.max);
    camera.x = camera.width / 2 - centerX * camera.scale;
    camera.y = camera.height / 2 - centerY * camera.scale;
    applyCamera();
  }

  function zoom(factor, x = camera.width / 2, y = camera.height / 2) {
    const scale = clamp(camera.scale * factor, camera.min, camera.max);
    const ratio = scale / camera.scale;
    camera.x = x - (x - camera.x) * ratio;
    camera.y = y - (y - camera.y) * ratio;
    camera.scale = scale;
    applyCamera();
  }

  function pan(x, y) {
    camera.x += x;
    camera.y += y;
    applyCamera();
  }

  viewport.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, cameraX: camera.x, cameraY: camera.y, moved: false};
    viewport.setPointerCapture(event.pointerId);
  });

  viewport.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const x = event.clientX - drag.x;
    const y = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(x, y) < 7) return;
    drag.moved = true;
    viewport.classList.add('is-dragging');
    camera.x = drag.cameraX + x;
    camera.y = drag.cameraY + y;
    applyCamera();
  });

  function endDrag(event) {
    if (drag?.id !== event.pointerId) return;
    const tap = event.type === 'pointerup' && !drag.moved;
    drag = undefined;
    viewport.classList.remove('is-dragging');
    if (!tap) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.gallery-target');
    const item = items.find(item => item.target === target);
    if (item) discover(item);
  }

  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);
  viewport.addEventListener('lostpointercapture', endDrag);
  viewport.addEventListener('wheel', event => {
    event.preventDefault();
    const bounds = viewport.getBoundingClientRect();
    zoom(event.deltaY < 0 ? 1.16 : 1 / 1.16, event.clientX - bounds.left, event.clientY - bounds.top);
  }, {passive: false});

  const directions = {ArrowLeft: [44, 0], ArrowRight: [-44, 0], ArrowUp: [0, 44], ArrowDown: [0, -44]};
  viewport.addEventListener('keydown', event => {
    if (directions[event.key]) pan(...directions[event.key]);
    else if (event.key === '+' || event.key === '=') zoom(1.29);
    else if (event.key === '-') zoom(1 / 1.29);
    else return;
    event.preventDefault();
  });

  viewport.addEventListener('focusin', event => {
    const item = items.find(item => item.target === event.target);
    if (!item || !event.target.matches(':focus-visible')) return;
    const x = camera.x + item.x * camera.scale;
    const y = camera.y + item.y * camera.scale;
    if (x < 20 || x > camera.width - 20 || y < 20 || y > camera.height - 20) {
      pan(camera.width / 2 - x, camera.height / 2 - y);
    }
  });

  plus.addEventListener('click', () => zoom(1.29));
  minus.addEventListener('click', () => zoom(1 / 1.29));
  new ResizeObserver(() => resizeCamera()).observe(viewport);

  begin.addEventListener('click', () => {
    story.hidden = true;
    search.hidden = false;
    resizeCamera(true);
    viewport.focus({preventScroll: true});
    galleryAudio.cue('click');
  });
  returnButton.addEventListener('click', () => showStory('prize', true));
  collect.addEventListener('click', () => {
    balikProgress.collect('7');
    galleryAudio.cue('click');
    showStory('complete', true);
  });
  lift.addEventListener('click', () => elevator.open());
  find('#reset').addEventListener('click', () => {
    found.clear();
    saveFinds();
    renderFinds();
    announcement.textContent = '';
    elevator.reset();
    showStory('intro', true);
  });

  renderFinds();
  const checkpoint = balikProgress.checkpoint('7');
  showStory(['carrying', 'installed'].includes(checkpoint) ? 'complete'
    : found.size === items.length ? 'prize' : 'intro');
})();
