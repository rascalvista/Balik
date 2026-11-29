'use strict';

const balikIntro = (() => {
  const dialog = document.querySelector('#hotel-intro');
  const stage = dialog.querySelector('.intro-stage');
  const viewport = dialog.querySelector('.intro-viewport');
  const images = [...viewport.querySelectorAll('.intro-shot')];
  const skip = dialog.querySelector('#intro-skip');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(orientation: portrait)');
  const scenes = [
    {
      duration: 5650, pan: [1250, 4700],
      // The supplied views show the full image height, at these horizontal crops in the original.
      crop: [[221, 753], [726, 780]]
    },
    {
      duration: 7750, pan: [2000, 5450],
      portrait: [[.366, .48, 1], [.715, .827, 2.22]],
      landscape: [[.355, .49, 1.65], [.711, .827, 2.24]]
    }
  ];
  let destination;
  let frame;
  let loading;
  let started;
  let previous;
  let elapsed;

  function loadScenes() {
    loading ??= Promise.all(images.map(image => {
      image.src = image.dataset.src;
      return image.decode();
    })).catch(error => {
      loading = undefined;
      throw error;
    });
    return loading;
  }

  function frameImage(image, from, to, fraction) {
    const [focusX, focusY, zoom] = from.map((value, index) => value + (to[index] - value) * fraction);
    const {clientWidth: width, clientHeight: height} = viewport;
    const {naturalWidth, naturalHeight} = image;
    const scale = Math.max(width / naturalWidth, height / naturalHeight) * zoom;
    const pictureWidth = naturalWidth * scale;
    const pictureHeight = naturalHeight * scale;
    const x = Math.min(0, Math.max(width - pictureWidth, width / 2 - focusX * pictureWidth));
    const y = Math.min(0, Math.max(height - pictureHeight, height / 2 - focusY * pictureHeight));
    image.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  }

  function frameCrop(image, from, to, fraction) {
    const left = from[0] + (to[0] - from[0]) * fraction;
    const width = from[1] + (to[1] - from[1]) * fraction;
    const height = image.naturalHeight;
    const scale = Math.min(stage.clientWidth / width, stage.clientHeight / height);
    viewport.style.width = `${width * scale}px`;
    viewport.style.height = `${height * scale}px`;
    image.style.transform = `translateX(${-left * scale}px) scale(${scale})`;
  }

  function finish() {
    if (!destination) return;
    const next = destination;
    destination = undefined;
    clearTimeout(started);
    cancelAnimationFrame(frame);
    // Keep the last frame over the menu while the garage document loads.
    skip.disabled = true;
    document.dispatchEvent(new CustomEvent('balik:intro-audio', {detail: 'silent'}));
    location.assign(next);
  }

  function animate(time) {
    if (!destination) return;
    if (!document.hidden && previous !== undefined) elapsed += Math.min(time - previous, 80);
    previous = time;
    const index = elapsed < scenes[0].duration ? 0 : 1;
    const scene = scenes[index];
    const sceneTime = elapsed - (index ? scenes[0].duration : 0);
    if (sceneTime >= scene.duration) {
      finish();
      return;
    }
    const [panStart, panEnd] = scene.pan;
    const fraction = reducedMotion.matches ? Number(sceneTime >= panEnd)
      : Math.min(1, Math.max(0, (sceneTime - panStart) / (panEnd - panStart)));
    const ease = fraction * fraction * (3 - 2 * fraction);
    const image = images[index];
    if (image.hidden) {
      viewport.style.removeProperty('width');
      viewport.style.removeProperty('height');
      images[1 - index].hidden = true;
      image.hidden = false;
    }
    if (scene.crop) frameCrop(image, ...scene.crop, ease);
    else frameImage(image, ...(portrait.matches ? scene.portrait : scene.landscape), ease);
    frame = requestAnimationFrame(animate);
  }

  skip.addEventListener('click', finish);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    finish();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted && dialog.open && !destination) dialog.close();
  });
  window.addEventListener('load', () => { loadScenes().catch(() => {}); }, {once: true});

  return {
    open(next) {
      if (destination) return;
      destination = next;
      elapsed = 0;
      previous = undefined;
      for (const image of images) image.hidden = true;
      skip.disabled = false;
      dialog.showModal();
      document.dispatchEvent(new CustomEvent('balik:intro-audio', {detail: 'intro'}));
      started = setTimeout(finish, 4500);
      loadScenes().then(() => {
        if (destination !== next) return;
        clearTimeout(started);
        frame = requestAnimationFrame(animate);
      }).catch(finish);
    }
  };
})();
