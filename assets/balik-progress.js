'use strict';

const balikProgress = (() => {
  const base = new URL('../', document.currentScript.src);
  const key = 'balik.progress.v1';
  const floorAccessKey = 'balik.settings.all-floors';

  function allFloorsEnabled() {
    try {
      return localStorage.getItem(floorAccessKey) === '1';
    } catch {
      return false;
    }
  }

  function setAllFloorsEnabled(enabled) {
    try {
      if (enabled) localStorage.setItem(floorAccessKey, '1');
      else localStorage.removeItem(floorAccessKey);
    } catch {}
  }
  const floors = [
    {id: 'B2', name: balikT("Garáže"), path: 'b2/'},
    {id: 'B1', name: balikT("Strojovna"), path: 'b1/'},
    {id: '0', name: balikT("Recepce"), path: 'recepce/'},
    {id: '1', name: balikT("Kuchyně"), path: 'kuchyne/'},
    {id: '2', name: balikT("Restaurace"), path: 'restaurace/'},
    {id: '3', name: balikT("Hotelové pokoje"), path: 'pokoje/', rememberCompletion: true},
    {id: '4', name: balikT("Prádelna"), path: 'pradelna/', rememberCompletion: true},
    {id: '5', name: balikT("Bazén"), path: 'bazen/'},
    {id: '6', name: balikT("Posilovna"), path: 'posilovna/'},
    {id: '7', name: balikT("Galerie"), path: 'galerie/'},
    {id: '8', name: balikT("Kanceláře"), path: 'kancelare/'},
    {id: '9', name: balikT("Bezpečnostní centrum"), path: 'bezpecnost/'}
  ];
  const indexOf = id => floors.findIndex(floor => floor.id === id);

  function read(store) {
    try {
      const saved = JSON.parse(window[store].getItem(key));
      if (typeof saved?.run === 'string' &&
          Number.isInteger(saved.highest) && saved.highest >= 0 && saved.highest < floors.length &&
          Number.isInteger(saved.last) && saved.last >= 0 && saved.last <= saved.highest && floors[saved.last].path &&
          typeof saved.hasButton === 'boolean' &&
          (saved.completedFloors === undefined ||
            (Array.isArray(saved.completedFloors) && saved.completedFloors.every(id => indexOf(id) >= 0)))) {
        return saved;
      }
    } catch {}
    return null;
  }

  const load = () => read('sessionStorage') ?? read('localStorage');

  function save(progress) {
    const data = JSON.stringify(progress);
    try {
      localStorage.setItem(key, data);
      try { sessionStorage.removeItem(key); } catch {}
      return true;
    } catch {
      try {
        sessionStorage.setItem(key, data);
        return true;
      } catch {
        return false;
      }
    }
  }

  const room = document.documentElement.dataset.balikFloor;
  const roomIndex = indexOf(room);
  const run = load()?.run;
  const home = base.href;

  function isUnlocked(progress, index) {
    const floor = floors[index];
    return Boolean(floor && !floor.planned && index <= (progress?.highest ?? -1));
  }

  function canEnter(progress, index) {
    return Boolean(floors[index]?.path && (!progress || isUnlocked(progress, index) || allFloorsEnabled()));
  }

  function enter() {
    const progress = load();
    if (!canEnter(progress, roomIndex)) {
      document.documentElement.style.visibility = 'hidden';
      location.replace(home);
      return;
    }
    if (!progress) return;
    if (progress.run !== run) {
      location.reload();
      return;
    }
    if (roomIndex <= progress.highest && progress.last !== roomIndex) save({...progress, last: roomIndex});
  }

  if (room) {
    enter();
    window.addEventListener('pageshow', event => {
      if (event.persisted) enter();
    });
    window.addEventListener('storage', event => {
      if ((event.key === key || event.key === null) && load()?.run !== run) enter();
    });
  }

  function checkpoint(id) {
    const progress = load();
    const index = indexOf(id);
    if (!canEnter(progress, index)) return 'locked';
    if (!progress || index > progress.highest) return 'playing';
    if (index < progress.highest) {
      const needsCompletion = floors[index].rememberCompletion && !progress.completedFloors?.includes(id);
      return needsCompletion ? 'playing' : 'installed';
    }
    return progress.hasButton ? 'carrying' : 'playing';
  }

  return {
    home,
    floors,
    load,
    checkpoint,
    floorUrl: id => new URL(floors[indexOf(id)].path, base).href,
    allFloorsEnabled,
    setAllFloorsEnabled,
    canVisit: id => canEnter(load(), indexOf(id)),
    isUnlocked: id => isUnlocked(load(), indexOf(id)),
    start() {
      return save({run: crypto.randomUUID(), highest: 0, last: 0, hasButton: false});
    },
    collect(id) {
      const progress = load();
      const index = indexOf(id);
      if (!progress || progress.run !== run || index > progress.highest || !canEnter(progress, index)) return;
      const updated = {...progress};
      if (floors[index].rememberCompletion && !progress.completedFloors?.includes(id)) {
        updated.completedFloors = [...(progress.completedFloors ?? []), id];
      }
      if (index === progress.highest) updated.hasButton = true;
      if (updated.completedFloors !== progress.completedFloors || updated.hasButton !== progress.hasButton) save(updated);
    },
    install(id, destination) {
      const progress = load();
      const index = indexOf(id);
      const next = floors.findIndex((floor, position) => position > index && !floor.planned);
      if (progress?.run !== run || !progress?.hasButton ||
          index !== progress.highest || next < 0 || floors[next].id !== destination) return false;
      return save({...progress, highest: next, hasButton: false});
    }
  };
})();
