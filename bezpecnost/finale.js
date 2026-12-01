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
  const speaker = byId('roof-speaker');
  const line = byId('roof-line');
  const next = byId('roof-next');
  const back = byId('roof-back');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const pictureSources = JSON.parse(byId('roof-picture-sources')?.textContent ?? '{}');

  const pictures = {
    sign: ['00-grand-bar', 'Cedule Grand Bar International ukazuje ke schodům.'],
    stairs: ['00-schody', 'Kurýr s balíčkem vykročí k hotelovému schodišti.'],
    corridor: ['00-terasa', 'Za otevřenými dveřmi na terasu sedí na parapetu holub.'],
    wave: ['01-holub-mava', 'Holub na parapetu mává na kurýra s balíčkem.'],
    sealed: ['02-zavreny-balicek', 'Kurýr položí zavřený balíček před holuba.'],
    open: ['03-otevreny-balicek', 'V otevřené krabici je plno zrní.'],
    peck: ['04-holub-zobe', 'Holub zobe zrní a kurýr se mračí.'],
    drop: ['05-parapet-opraveno', 'Holub shodí krabici i se zrním a pokálí parapet.'],
    flight: ['06-odlet-opraveno', 'Kurýr schová tvář do dlaně. Holub odlétá nad Prahou.']
  };

  const beats = [
    {art: 'sign', time: 1700, motion: 'sign'},
    {art: 'stairs', time: 2500, motion: 'stairs', sounds: [[500, 'step'], [1100, 'step'], [1690, 'step']]},
    {art: 'corridor', time: 2250, motion: 'corridor'},
    {art: 'wave', time: 2500, speaker: 'Kurýr', line: 'Haló? Mám tady balíček.'},
    {art: 'wave', time: 2850, speaker: 'Holub', line: 'Tady! To je pro mě.'},
    {art: 'sealed', time: 1950, speaker: 'Kurýr', line: 'Pro vás?'},
    {art: 'sealed', time: 3300, speaker: 'Holub', line: 'Jo. Rozbalil byste mi to, prosím?'},
    {art: 'open', time: 5700, speaker: 'Kurýr', line: 'Zrní? Já kvůli tomu prošel celej hotel. To jste si pro něj nemohl sletět dolů?'},
    {art: 'open', time: 1700, speaker: 'Holub', line: 'Mohl.'},
    {art: 'peck', time: 2250, sounds: [[440, 'peck'], [1060, 'peck'], [1680, 'peck']]},
    {art: 'drop', time: 2050, sounds: [[200, 'drop'], [850, 'splat']]},
    {art: 'flight', time: 4650, sounds: [[480, 'wing'], [980, 'wing'], [1480, 'wing']]},
    {art: 'flight', line: 'Balíček doručen', finished: true}
  ];

  const effects = {
    step: [142, 70, .105, .11],
    peck: [1250, 670, .075, .12],
    drop: [176, 53, .28, .12],
    splat: [450, 180, .14, .09],
    wing: [280, 114, .14, .05]
  };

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
  let context;
  let mixer;
  let sounding;

  function warmAudio() {
    if (!AudioEngine) return;
    try {
      if (!context) {
        context = new AudioEngine();
        mixer = balikSound.createMixer(context, stopEffect, () => {
          if (dialog.open) context.resume().catch(() => {});
        });
      }
      context.resume().catch(() => {});
    } catch {}
  }

  function stopEffect() {
    if (!sounding) return;
    sounding.stop();
    sounding = undefined;
  }

  function stopSound() {
    balikSound.stopSpeaking();
    stopEffect();
  }

  function playEffect(name) {
    if (context?.state !== 'running' || !mixer || !balikSound.isPageActive()) return;
    stopEffect();
    const [high, low, duration, volume] = effects[name];
    const time = context.currentTime;
    const source = context.createOscillator();
    const envelope = context.createGain();
    source.type = 'triangle';
    source.frequency.setValueAtTime(high, time);
    source.frequency.exponentialRampToValueAtTime(low, time + duration);
    envelope.gain.setValueAtTime(.001, time);
    envelope.gain.exponentialRampToValueAtTime(volume, time + .008);
    envelope.gain.exponentialRampToValueAtTime(.001, time + duration);
    source.connect(envelope).connect(mixer.effects);
    source.onended = () => {
      if (sounding === source) sounding = undefined;
      source.disconnect();
      envelope.disconnect();
    };
    sounding = source;
    source.start(time);
    source.stop(time + duration);
  }

  function loadPicture(name) {
    if (frames.has(name)) return Promise.resolve(frames.get(name));
    if (loading.has(name)) return loading.get(name);

    const [file] = pictures[name];
    const failed = failures.get(name) ?? 0;
    const url = new URL('art/finale/' + file + '.webp', document.baseURI);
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
    stopSound();

    if (frames.has(art)) {
      render(index);
      return;
    }

    speaker.hidden = true;
    line.textContent = 'Načítám záběr…';
    next.disabled = true;
    loadPicture(art).then(() => {
      if (request === generation && dialog.open) render(index);
    }, () => {
      if (request !== generation || !dialog.open) return;
      retrying = true;
      line.textContent = 'Záběr se nepodařilo načíst. Zkus to znovu.';
      setNext('Zkusit znovu', '↻');
      next.disabled = false;
    });
  }

  function render(index) {
    const current = beats[index];
    const leaveSky = current.finished && beat?.art === 'flight' && !sky.hidden;

    beat = current;
    elapsed = 0;
    previous = undefined;
    nextSound = 0;
    dialog.toggleAttribute('data-finished', Boolean(current.finished));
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
    setNext(current.finished ? 'Přehrát znovu' : 'Další', current.finished ? '↻' : '→');
    next.disabled = false;
    back.textContent = current.finished ? 'Hotovo' : 'Zpět';
    if (current.speaker) {
      balikSound.speak(current.line, current.speaker === 'Holub' ? 'pigeon' : 'courier');
    }
    if (current.finished) return;

    const following = beats.slice(index + 1).find(({art}) => art !== current.art);
    if (following) loadPicture(following.art).catch(() => {});
    if (current.art === 'flight' && !reducedMotion.matches) paintFlight();
    frame = requestAnimationFrame(time => update(time, index));
  }

  function update(time, index) {
    if (previous !== undefined && !document.hidden) elapsed += Math.min(time - previous, 80);
    previous = time;
    const cues = beat.sounds;
    while (cues?.[nextSound]?.[0] <= elapsed) {
      playEffect(cues[nextSound][1]);
      nextSound += 1;
    }
    if (elapsed >= beat.time) show(index + 1);
    else frame = requestAnimationFrame(now => update(now, index));
  }

  function start() {
    beat = undefined;
    shot.hidden = true;
    sky.hidden = true;
    flight.hidden = true;
    grains.hidden = true;
    dialog.removeAttribute('data-finished');
    setNext('Další', '→');
    back.textContent = 'Zpět';
    show(0);
  }

  function advance() {
    if (next.disabled) return;
    warmAudio();
    if (retrying) show(cueIndex);
    else if (beat.finished) start();
    else show(cueIndex + 1);
  }

  balikSound.bindSpeaker(byId('roof-sound'));
  next.addEventListener('click', advance);
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'ArrowRight' || event.repeat) return;
    event.preventDefault();
    advance();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    generation += 1;
    cancelAnimationFrame(frame);
    stopSound();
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
      warmAudio();
      start();
    }
  };
})();
