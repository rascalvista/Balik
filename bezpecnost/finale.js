'use strict';

const roofFinale = (() => {
  const byId = id => document.getElementById(id);
  const dialog = byId('roof-finale');
  const stage = byId('roof-stage');
  const shot = byId('roof-shot');
  const sky = byId('roof-sky');
  const flight = byId('roof-flight');
  const bird = byId('roof-bird');
  const grains = byId('roof-grains');
  const endCard = byId('roof-end-card');
  const endTitle = byId('roof-end-title');
  const endClouds = byId('roof-end-clouds');
  const speaker = byId('roof-speaker');
  const line = byId('roof-line');
  const next = byId('roof-next');
  const back = byId('roof-back');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const pictureSources = JSON.parse(byId('roof-picture-sources')?.textContent ?? '{}');

  const pictures = {
    sign: ['00-grand-bar', balikT("Cedule Grand Bar International ukazuje ke schodům.")],
    stairs: ['00-schody', balikT("Kurýr s balíčkem vykročí k hotelovému schodišti.")],
    corridor: ['00-terasa', balikT("Za otevřenými dveřmi na terasu sedí na parapetu holub.")],
    wave: ['01-holub-mava', balikT("Holub na parapetu mává na kurýra s balíčkem.")],
    sealed: ['02-zavreny-balicek', balikT("Kurýr položí zavřený balíček před holuba.")],
    open: ['03-otevreny-balicek', balikT("V otevřené krabici je plno zrní."), 2],
    peck: ['04-holub-zobe', balikT("Holub zobe zrní a kurýr se mračí."), 2],
    drop: ['05-parapet-opraveno', balikT("Holub shodí krabici i se zrním a pokálí parapet.")],
    flight: ['06-odlet-opraveno', balikT("Kurýr schová tvář do dlaně. Holub odlétá nad Prahou.")]
  };

  const beats = [
    {art: 'sign', time: 1700, motion: 'sign'},
    {art: 'stairs', time: 2500, motion: 'stairs', sounds: [[500, 'step'], [1100, 'step'], [1690, 'step']]},
    {art: 'corridor', time: 2250, motion: 'corridor'},
    {art: 'wave', time: 2500, speaker: balikT("Kurýr"), line: balikT("Haló? Mám tady balíček.")},
    {art: 'wave', time: 2850, voice: 'pigeon', speaker: balikT("Holub"), line: balikT("Tady! To je pro mě.")},
    {art: 'sealed', time: 1950, speaker: balikT("Kurýr"), line: balikT("Pro vás?")},
    {art: 'sealed', time: 3300, voice: 'pigeon', speaker: balikT("Holub"), line: balikT("Jo. Rozbalil byste mi to, prosím?")},
    {art: 'open', time: 5700, speaker: balikT("Kurýr"), line: balikT("Zrní? Já kvůli tomu prošel celej hotel. To jste si pro něj nemohl sletět dolů?"), sounds: [[90, 'tape']]},
    {art: 'open', time: 1700, voice: 'pigeon', speaker: balikT("Holub"), line: balikT("Mohl.")},
    {art: 'peck', time: 2250, sounds: [[440, 'peck'], [1060, 'peck'], [1680, 'peck']]},
    {art: 'drop', time: 2050, sounds: [[200, 'drop'], [850, 'splat']]},
    {art: 'flight', time: 4650, sounds: [[480, 'wing'], [980, 'wing'], [1480, 'wing'], [1980, 'wing']]},
    {art: 'flight', time: 2700, speaker: balikT("Kurýr"), line: balikT("A i podpis máme.")},
    {art: 'flight', line: balikT("Balíček doručen"), finished: true}
  ];

  const frames = new Map();
  const loading = new Map();
  const failures = new Map();
  let generation = 0;
  let cueIndex;
  let retrying;
  let beat;
  let elapsed;
  let previous;
  let nextSound;
  let frame;

  function loadPicture(name) {
    if (frames.has(name)) return Promise.resolve(frames.get(name));
    if (loading.has(name)) return loading.get(name);

    const [file, , version] = pictures[name];
    const failed = failures.get(name) ?? 0;
    const url = new URL('art/finale/' + file + '.webp', document.baseURI);
    if (version) url.searchParams.set('v', version);
    if (failed) url.searchParams.set('retry', failed);
    const request = new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        loading.delete(name);
        frames.set(name, image);
        resolve(image);
      };
      image.onerror = () => {
        loading.delete(name);
        failures.set(name, failed + 1);
        reject(new Error('Could not load ' + file));
      };
      image.src = pictureSources[file] ?? url.href;
    });
    loading.set(name, request);
    return request;
  }

  function paintFlight() {
    // Crop the painted silhouette, and restore its launch spot with the matching sky from an earlier shot.
    const x = 149;
    const y = 531;
    const {width, height} = bird;
    const skyContext = sky.getContext('2d');
    const birdContext = bird.getContext('2d');
    if (!skyContext || !birdContext) return;

    skyContext.drawImage(frames.get('open'), x, y, width, height, 0, 0, width, height);
    birdContext.drawImage(frames.get('flight'), x, y, width, height, 0, 0, width, height);
    const pixels = birdContext.getImageData(0, 0, width, height);
    for (let offset = 0; offset < pixels.data.length; offset += 4) {
      // The blue sky is much brighter than the pigeon in this small crop.
      pixels.data[offset + 3] = 255 * Math.min(1, Math.max(0, (186 - pixels.data[offset + 1]) / 25));
    }
    birdContext.putImageData(pixels, 0, 0);
    sky.hidden = false;
    flight.hidden = false;
  }

  function paintEndClouds() {
    const cloudContext = endClouds.getContext('2d');
    if (!cloudContext || reducedMotion.matches) return;
    const {width, height} = endClouds;
    // Keep only the bright cloud pixels from the same part of the closing shot.
    cloudContext.drawImage(frames.get('flight'), 90, 0, width, height, 0, 0, width, height);
    const pixels = cloudContext.getImageData(0, 0, width, height);
    for (let offset = 0; offset < pixels.data.length; offset += 4) {
      pixels.data[offset + 3] = 255 * Math.min(1, Math.max(0, (pixels.data[offset] - 141) / 78));
    }
    cloudContext.putImageData(pixels, 0, 0);
  }

  function setNext(label, icon) {
    next.firstChild.nodeValue = label + ' ';
    next.lastElementChild.textContent = icon;
  }

  function show(index) {
    const request = ++generation;
    const {art} = beats[index];
    cueIndex = index;
    retrying = false;
    cancelAnimationFrame(frame);
    roofAudio.stopCues();

    if (frames.has(art)) {
      render(index);
      return;
    }

    speaker.hidden = true;
    line.textContent = balikT("Načítám záběr…");
    next.disabled = true;
    loadPicture(art).then(() => {
      if (request === generation && dialog.open) render(index);
    }, () => {
      if (request !== generation || !dialog.open) return;
      retrying = true;
      line.textContent = balikT("Záběr se nepodařilo načíst. Zkus to znovu.");
      setNext(balikT("Zkusit znovu"), '↻');
      next.disabled = false;
    });
  }

  function render(index) {
    const current = beats[index];
    const leaveSky = current.art === 'flight' && beat?.art === 'flight' && !sky.hidden;

    beat = current;
    elapsed = 0;
    previous = undefined;
    nextSound = 0;
    dialog.toggleAttribute('data-finished', Boolean(current.finished));
    endCard.hidden = !current.finished;
    flight.hidden = true;
    sky.hidden = !leaveSky;
    grains.hidden = current.art !== 'peck';
    shot.src = frames.get(current.art).src;
    shot.alt = pictures[current.art][1];
    shot.hidden = false;
    shot.dataset.motion = current.motion ?? '';
    speaker.textContent = current.speaker ?? '';
    speaker.hidden = !current.speaker;
    line.textContent = current.line ?? '';
    setNext(current.finished ? balikT("Přehrát znovu") : balikT("Další"), current.finished ? '↻' : '→');
    next.disabled = false;
    back.textContent = current.finished ? balikT("Hotovo") : balikT("Zpět");
    roofAudio.dialogue(Boolean(current.speaker));
    if (current.speaker) {
      if (current.voice === 'pigeon') roofAudio.effect('coo', 1);
      else balikSound.speak(current.line, 'courier');
    }
    if (current.finished) {
      paintEndClouds();
      roofAudio.music('resolve');
      return;
    }

    const following = beats.slice(index + 1).find(({art}) => art !== current.art);
    if (following) loadPicture(following.art).catch(() => {});
    if (current.art === 'flight' && !current.speaker) {
      if (!reducedMotion.matches) paintFlight();
    }
    frame = requestAnimationFrame(time => update(time, index));
  }

  function update(time, index) {
    if (previous !== undefined && !document.hidden) elapsed += Math.min(time - previous, 80);
    previous = time;
    const cues = beat.sounds;
    while (cues?.[nextSound]?.[0] <= elapsed) {
      roofAudio.effect(cues[nextSound][1], nextSound);
      nextSound += 1;
    }
    if (elapsed >= beat.time) show(index + 1);
    else frame = requestAnimationFrame(now => update(now, index));
  }

  function start() {
    roofAudio.music('score');
    beat = undefined;
    shot.hidden = true;
    sky.hidden = true;
    flight.hidden = true;
    grains.hidden = true;
    endCard.hidden = true;
    const endArtwork = balikLanguage.english ? 'the-end' : 'konec';
    if (!endTitle.hasAttribute('src')) endTitle.src = pictureSources[endArtwork] ?? 'art/finale/' + endArtwork + '.webp';
    dialog.removeAttribute('data-finished');
    setNext(balikT("Další"), '→');
    back.textContent = balikT("Zpět");
    show(0);
  }

  function advance() {
    if (next.disabled) return;
    roofAudio.enable();
    if (retrying) show(cueIndex);
    else if (beat.finished) start();
    else show(cueIndex + 1);
  }

  const sound = byId('roof-sound');
  balikSound.bindSpeaker(sound);
  sound.addEventListener('click', roofAudio.enable);
  balikSound.bindMusic(byId('roof-music'), roofAudio.retryMusic);
  next.addEventListener('click', advance);
  back.form.addEventListener('submit', event => {
    if (!beat?.finished) return;
    event.preventDefault();
    // Keep the finale visible until navigation commits.
    location.assign(balikProgress.home);
  });
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'ArrowRight' || event.repeat) return;
    event.preventDefault();
    advance();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    generation += 1;
    cancelAnimationFrame(frame);
    roofAudio.close();
  });
  document.addEventListener('visibilitychange', () => {
    previous = undefined;
    stage.toggleAttribute('data-paused', document.hidden);
  });

  return {
    isOpen: () => dialog.open,
    open() {
      if (dialog.open) return;
      dialog.showModal();
      roofAudio.enable();
      start();
    }
  };
})();
