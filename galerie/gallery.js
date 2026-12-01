(() => {
  'use strict';

  const find = selector => document.querySelector(selector);
  const story = find('#gallery-story');
  const search = find('#gallery-search');
  const choices = find('#gallery-choices');
  const title = find('#gallery-title');
  const loading = find('#gallery-load');
  const viewport = find('#gallery-viewport');
  const canvas = find('#gallery-canvas');
  const picture = find('.gallery-painting');
  const tray = find('#gallery-tray');
  const count = find('#gallery-count');
  const guide = find('#gallery-guide');
  const announcement = find('#gallery-announcement');
  const curator = find('#curator-line');
  const beginning = curator.textContent;
  const collect = find('#gallery-collect');
  const lift = find('#gallery-lift');
  const returnButton = find('#gallery-return');
  const plus = find('#gallery-plus');
  const minus = find('#gallery-minus');
  // Coordinates and hit sizes use each painting's native pixels.
  const paintings = [
    {
      id: 'garden', title: balikT("Slavnost v zahradě"), src: 'art/garden.webp?v=5',
      description: balikT("Rušná slavnost v hotelové zahradě s kašnou, hudbou a hrami."),
      width: 1536, height: 1024, saveKey: 'balik.gallery.v1',
      items: [
        {id: 'mug', name: balikT("Hrnek"), x: 701, y: 642, hitSize: 58},
        {id: 'key', name: balikT("Klíč"), x: 108, y: 925, hitSize: 58},
        {id: 'umbrella', name: balikT("Deštník"), x: 1506, y: 600, hitSize: 66},
        {id: 'glasses', name: balikT("Brýle"), x: 1258, y: 396, hitSize: 54},
        {id: 'sock', name: balikT("Ponožka"), x: 1102, y: 885, hitSize: 60},
        {id: 'spoon', name: balikT("Lžíce"), x: 250, y: 497, hitSize: 58},
        {id: 'toothbrush', name: balikT("Zubní kartáček"), x: 1302, y: 785, hitSize: 60},
        {id: 'wateringcan', name: balikT("Konev"), x: 599, y: 132, hitSize: 51},
      ]
    },
    {
      id: 'station', title: balikT("Čekárna za deště"), src: 'art/station.webp?v=3',
      description: balikT("Noční nádraží s čekajícími cestujícími, zavazadly a vlakem v dešti."),
      width: 1024, height: 1536, saveKey: 'balik.gallery.station.v1',
      items: [
        {id: 'apple', name: balikT("Jablko"), x: 69, y: 557, hitSize: 55},
        {id: 'newspaper', name: balikT("Noviny"), x: 902, y: 607, hitSize: 83},
        {id: 'scarf', name: balikT("Šála"), x: 182, y: 815, hitSize: 140},
        {id: 'thermos', name: balikT("Termoska"), x: 671, y: 849, hitSize: 96},
        {id: 'glove', name: balikT("Rukavice"), x: 184, y: 1417, hitSize: 70},
        {id: 'locomotive', name: balikT("Vláček"), x: 505, y: 1210, hitSize: 76},
        {id: 'pocketwatch', previousId: 'headphones', name: balikT("Kapesní hodinky"), x: 887, y: 1223, hitSize: 58},
        {id: 'lantern', name: balikT("Lucerna"), x: 667, y: 506, hitSize: 52},
      ]
    },
    {
      id: 'picnic', title: balikT("Snídaně pod stromy"), src: 'art/picnic.webp?v=2',
      description: balikT("Snídaně na lesní pasece pod břízami. Obraz inspirovaný Claudem Monetem."),
      width: 1024, height: 1536, saveKey: 'balik.gallery.picnic.v1',
      items: [
        {id: 'pear', name: balikT("Hruška"), x: 165, y: 1267, hitSize: 70},
        {id: 'fan', name: balikT("Vějíř"), x: 762, y: 723, hitSize: 135},
        {id: 'ribbon', name: balikT("Stuha"), x: 166, y: 272, hitSize: 73},
        {id: 'jug', name: balikT("Džbánek"), x: 526, y: 1031, hitSize: 120},
        {id: 'parasol', name: balikT("Slunečník"), x: 968, y: 621, hitSize: 75, hitHeight: 262, hitAngle: 17},
        {id: 'bread', name: balikT("Chléb"), x: 525, y: 1219, hitSize: 130},
        {id: 'book', name: balikT("Kniha"), x: 75, y: 716, hitSize: 95},
        {id: 'bucket', name: balikT("Kbelík"), x: 591, y: 392, hitSize: 54},
      ]
    },
  ];
  const run = balikProgress.load()?.run;
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const camera = {x: 0, y: 0, scale: 1, width: 0, height: 0, min: 1, max: 1};
  let active = paintings[0];
  let rewardClaimed = ['carrying', 'installed'].includes(balikProgress.checkpoint('7'));
  let imageRequest = 0;
  let drag;
  let returnTimer;

  const elevator = createElevatorPanel({
    floor: '7',
    destination: '8',
    onPress: () => galleryAudio.cue('click')
  });

  function readFinds(painting) {
    if (run) {
      try {
        const saved = JSON.parse(localStorage.getItem(painting.saveKey));
        if (saved?.run === run && Array.isArray(saved.found)) {
          const previous = new Set(saved.found);
          const found = new Set(painting.items
            .filter(({id, previousId}) => previous.has(id) || (previousId && previous.has(previousId)))
            .map(({id}) => id));
          // Before the eighth item was added, the first seven earned the reward.
          const completed = saved.completed === true || found.size === painting.items.length ||
            (saved.completed === undefined && painting.items.slice(0, 7).every(({id}) => found.has(id)));
          return {found, completed};
        }
      } catch {}
    }
    return {found: new Set(), completed: false};
  }

  function saveFinds(painting) {
    if (!run || balikProgress.load()?.run !== run) return;
    try {
      localStorage.setItem(painting.saveKey, JSON.stringify({
        run, found: [...painting.found], completed: painting.completed
      }));
    } catch {}
  }

  function icon(item) {
    const img = document.createElement('img');
    img.src = 'art/' + item.id + '.webp';
    img.alt = '';
    img.draggable = false;
    return img;
  }

  function placeItems() {
    canvas.replaceChildren(picture);
    tray.replaceChildren();
    for (const item of active.items) {
      const target = document.createElement('button');
      target.type = 'button';
      target.className = 'gallery-target';
      target.dataset.item = item.id;
      target.setAttribute('aria-label', item.name);
      target.style.left = item.x + 'px';
      target.style.top = item.y + 'px';
      target.style.setProperty('--target-size', item.hitSize + 'px');
      if (item.hitHeight) target.style.height = item.hitHeight + 'px';
      if (item.hitAngle) target.style.rotate = item.hitAngle + 'deg';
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
  }

  function renderFinds() {
    const {items, found} = active;
    for (const {id, name, target, slot} of items) {
      const done = found.has(id);
      target.disabled = done;
      target.classList.toggle('is-found', done);
      slot.classList.toggle('is-found', done);
      slot.setAttribute('aria-label', name + (done ? balikT(' – nalezeno') : balikT(" – hledá se")));
    }
    count.textContent = balikT("Nalezeno ") + found.size + ' / ' + items.length;
    const finished = found.size === items.length;
    guide.hidden = finished;
    returnButton.hidden = !finished;
  }

  function showStory(focus = false) {
    clearTimeout(returnTimer);
    imageRequest++;
    const prize = !rewardClaimed && paintings.some(painting => painting.completed);
    story.hidden = false;
    search.hidden = true;
    collect.hidden = !prize;
    lift.hidden = !rewardClaimed;
    for (const {button, found, items} of paintings) {
      const progress = button.querySelector('small');
      progress.hidden = found.size === 0;
      progress.textContent = found.size + ' / ' + items.length;
    }
    const line = prize
      ? balikT("„Máš hotovo! Vsadím se, že sis cestou všiml i něčeho dalšího. Tady máš tlačítko do kanceláří.“")
      : rewardClaimed ? balikT("„Klidně si prohlédni i další obrazy. Kanceláře jsou výtahem o patro výš.“") : beginning;
    if (curator.textContent !== line) curator.textContent = line;
    if (focus) (prize ? collect : active.button).focus({preventScroll: true});
  }

  function discover(item) {
    const {items, found} = active;
    if (search.hidden || canvas.hidden || found.has(item.id)) return;
    found.add(item.id);
    const finished = found.size === items.length;
    if (finished) active.completed = true;
    saveFinds(active);
    renderFinds();
    announcement.textContent = item.name + balikT(' — nalezeno. ') + count.textContent + '.';
    galleryAudio.cue(finished ? 'win' : 'find');
    if (finished) {
      returnTimer = setTimeout(() => {
        if (!document.hidden && !document.querySelector('dialog[open]')) showStory(true);
      }, 1200);
    }
  }

  function applyCamera() {
    const width = active.width * camera.scale;
    const height = active.height * camera.scale;
    camera.x = width < camera.width ? (camera.width - width) / 2 : clamp(camera.x, camera.width - width, 0);
    camera.y = height < camera.height ? (camera.height - height) / 2 : clamp(camera.y, camera.height - height, 0);
    canvas.style.transform = 'translate(' + camera.x + 'px, ' + camera.y + 'px) scale(' + camera.scale + ')';
    plus.disabled = camera.scale >= camera.max;
    minus.disabled = camera.scale <= camera.min;
  }

  function resizeCamera(initial = false) {
    if (search.hidden || !viewport.clientWidth || !viewport.clientHeight) return;
    const centerX = initial ? active.width / 2 : (camera.width / 2 - camera.x) / camera.scale;
    const centerY = initial ? active.height / 2 : (camera.height / 2 - camera.y) / camera.scale;
    camera.width = viewport.clientWidth;
    camera.height = viewport.clientHeight;
    const horizontal = camera.width / active.width;
    const vertical = camera.height / active.height;
    camera.min = Math.min(horizontal, vertical);
    const fill = Math.max(horizontal, vertical);
    camera.max = Math.max(1.4, fill * 1.6, camera.min * 4.15);
    const entryScale = active.width < active.height ? camera.min : Math.max(fill, camera.min * 1.45);
    camera.scale = clamp(initial ? entryScale : camera.scale, camera.min, camera.max);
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
    const item = active.items.find(item => item.target === target);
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
    const item = active.items.find(item => item.target === event.target);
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

  function openPainting(painting) {
    active = painting;
    const request = ++imageRequest;
    title.textContent = painting.title;
    picture.width = painting.width;
    picture.height = painting.height;
    picture.alt = painting.description;
    canvas.hidden = true;
    loading.hidden = false;
    loading.textContent = balikT("Načítám obraz…");
    announcement.textContent = '';
    placeItems();
    renderFinds();
    story.hidden = true;
    search.hidden = false;
    resizeCamera(true);
    viewport.focus({preventScroll: true});
    galleryAudio.cue('click');
    picture.src = painting.src;
    picture.decode().then(() => {
      if (imageRequest !== request) return;
      canvas.hidden = false;
      loading.hidden = true;
    }).catch(() => {
      if (imageRequest === request) loading.textContent = balikT("Obraz se nepodařilo načíst. Zkus ho otevřít znovu.");
    });
  }

  for (const painting of paintings) {
    Object.assign(painting, readFinds(painting));
    painting.button = choices.querySelector('[data-painting="' + painting.id + '"]');
    painting.button.addEventListener('click', () => openPainting(painting));
  }
  for (const button of [returnButton, find('#gallery-back')]) {
    button.addEventListener('click', () => showStory(true));
  }
  collect.addEventListener('click', () => {
    balikProgress.collect('7');
    rewardClaimed = true;
    galleryAudio.cue('click');
    showStory(true);
    lift.focus({preventScroll: true});
  });
  lift.addEventListener('click', () => elevator.open());
  find('#reset').addEventListener('click', () => {
    for (const painting of paintings) {
      painting.found.clear();
      painting.completed = false;
      saveFinds(painting);
    }
    announcement.textContent = '';
    elevator.reset();
    showStory(true);
  });

  showStory();
})();
