(() => {
  'use strict';

  const capacity = 4;
  const originalLoads = 3;
  const loads = [
    [[2, 0, 1, 1], [2, 1, 0, 0], [0, 2, 2, 1], [], []],
    [[2, 1, 0, 3], [2, 2, 0, 2], [1, 3, 3, 3], [1, 0, 1, 0], [], []],
    [[0, 1, 2, 4], [4, 1, 2, 0], [2, 4, 1, 3], [1, 0, 3, 2], [3, 4, 3, 0], [], []],
    [[0, 0, 0, 4], [3, 2, 3, 4], [5, 2, 1, 1], [4, 5, 3, 1], [2, 1, 0, 5], [5, 2, 3, 4], [], []],
    [[4, 4, 3, 2], [5, 3, 1, 4], [5, 1, 5, 0], [3, 0, 2, 0], [0, 5, 2, 1], [1, 4, 2, 3], [], []],
    [[6, 5, 1, 3], [2, 0, 4, 4], [3, 2, 4, 5], [6, 5, 0, 4], [1, 2, 3, 0], [6, 1, 1, 3], [6, 5, 2, 0], [], []],
    [[0, 1, 0, 3], [5, 4, 2, 5], [1, 2, 7, 4], [5, 7, 2, 0], [6, 3, 4, 0], [7, 3, 2, 6], [4, 7, 5, 1], [1, 6, 6, 3], [], []]
  ];
  const towels = [
    {name: balikT("červená"), mark: '◆'},
    {name: balikT("tyrkysová"), mark: '●'},
    {name: balikT("zlatá"), mark: '═'},
    {name: balikT("fialová"), mark: '✦'},
    {name: balikT("zelená"), mark: '▲'},
    {name: balikT("modrá"), mark: '■'},
    {name: balikT("růžová"), mark: '+'},
    {name: balikT("krémová"), mark: '○'}
  ];
  const find = selector => document.querySelector(selector);
  const board = find('.laundry-board');
  const line = find('#laundry-line');
  const tally = find('#move-count');
  const setLabel = find('#set-label');
  const undo = find('#undo-sort');
  const resetSet = find('#reset-set');
  const next = find('#next-set');
  const bonusButton = find('#bonus-sort');
  const run = balikProgress.load()?.run;
  const saveKey = 'balik.laundry-set.v1';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let set;
  let bins;
  let selection;
  let history;
  let phase;
  let animation;
  let bonus;

  const elevator = createElevatorPanel({
    floor: '4',
    destination: '5',
    onPress: () => laundryAudio.cue('click')
  });

  function loadSet() {
    for (const key of ['sessionStorage', 'localStorage']) {
      try {
        const saved = JSON.parse(window[key].getItem(saveKey));
        if (saved?.run === run && Number.isInteger(saved.set) && saved.set >= 0 && saved.set <= loads.length) return saved;
      } catch {}
    }
    return {set: 0};
  }

  function saveSet(set) {
    const data = JSON.stringify({run, set, version: 2});
    try {
      localStorage.setItem(saveKey, data);
      try { sessionStorage.removeItem(saveKey); } catch {}
    } catch {
      try { sessionStorage.setItem(saveKey, data); } catch {}
    }
  }

  function tell(message) { line.textContent = message; }

  function sorted(bin) { return bin.length === capacity && bin.every(color => color === bin[0]); }

  function transferAmount(source, target) {
    if (!source.length || target.length === capacity) return 0;
    const color = source.at(-1);
    if (target.length && target.at(-1) !== color) return 0;
    let contiguous = 0;
    while (source[source.length - 1 - contiguous] === color) contiguous++;
    return Math.min(contiguous, capacity - target.length);
  }

  function generateBonusLoad(round) {
    const count = Math.min(8, 5 + round);
    let load = Array.from({length: count + 2}, (_, index) => index < count ? Array(capacity).fill(index) : []);
    const seen = new Set([load.join('|')]);
    let best = load;
    let mostMixed = 0;
    for (let step = 0; step < 36; step++) {
      const choices = [];
      for (const [from, origin] of load.entries()) {
        if (!origin.length) continue;
        for (const [to, target] of load.entries()) {
          if (from === to) continue;
          for (let size = 1; size <= Math.min(origin.length, capacity - target.length); size++) {
            if (origin[origin.length - size] !== origin.at(-1)) break;
            const remaining = origin.slice(0, -size);
            if (!remaining.length && !target.length) continue;
            const stacked = [...target, ...origin.slice(-size)];
            // Only accept moves that can be undone by one ordinary group transfer.
            if (transferAmount(stacked, remaining) !== size) continue;
            const candidate = load.slice();
            candidate[from] = remaining;
            candidate[to] = stacked;
            if (!seen.has(candidate.join('|'))) choices.push(candidate);
          }
        }
      }
      if (!choices.length) break;
      load = choices[Math.floor(Math.random() * choices.length)];
      seen.add(load.join('|'));
      const mixed = load.reduce((total, bin) => total + bin.filter((color, index) => index > 0 && color !== bin[index - 1]).length, 0);
      if (mixed > mostMixed) {
        best = load;
        mostMixed = mixed;
      }
    }
    return mostMixed ? best : loads.find(puzzle => puzzle.length === count + 2);
  }

  function hasUsefulMove() {
    return bins.some((source, from) => bins.some((target, to) => {
      if (from === to) return false;
      const count = transferAmount(source, target);
      return count > 0 && (target.length > 0 || count < source.length);
    }));
  }

  function foldedTowel(color) {
    const towel = document.createElement('span');
    towel.className = 'towel';
    towel.dataset.color = color;
    towel.textContent = towels[color].mark;
    return towel;
  }

  function render() {
    const controls = [...board.children];
    for (const [index, bin] of bins.entries()) {
      const button = controls[index];
      const active = index === selection;
      const target = selection !== null && !active && transferAmount(bins[selection], bin) > 0;
      button.classList.toggle('is-selected', active);
      button.classList.toggle('is-target', target);
      button.classList.toggle('is-sorted', sorted(bin));
      button.disabled = phase !== 'sorting';
      button.setAttribute('aria-pressed', String(active));
      const contents = bin.length ? bin.slice().reverse().map(color => towels[color].name).join(', ') : balikT("prázdný");
      button.setAttribute('aria-label', balikT("Koš {0}, {1}{2}", index + 1, bin.length ? 'shora ' : '', contents));
      button.querySelector('.basket-towels').replaceChildren(...bin.map(foldedTowel));
    }
    tally.textContent = balikT("Tahů: {0}", history.length);
    setLabel.textContent = bonus ? balikT("Bonusová várka {0}", bonus.round) : balikT("Várka {0} / {1}", set + 1, loads.length);
    undo.disabled = !history.length || phase !== 'sorting';
    undo.hidden = resetSet.hidden = phase !== 'sorting';
    next.hidden = phase === 'sorting';
    next.textContent = phase === 'finished' ? balikT("Nastoupit do výtahu") : balikT("Další várka");
    bonusButton.hidden = phase !== 'finished' && !bonus;
    const bonusLabel = bonus ? balikT("Zpět k výtahu") : balikT("Hrát dál");
    bonusButton.setAttribute('aria-label', bonusLabel);
    bonusButton.title = bonusLabel;
    bonusButton.querySelector('[aria-hidden]').textContent = bonus ? '↩' : '∞';
    bonusButton.querySelector('.bonus-text').hidden = Boolean(bonus);
  }

  function createBaskets() {
    board.style.setProperty('--columns', Math.ceil(bins.length / 2));
    board.replaceChildren(...bins.map((_, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'laundry-basket';
      button.dataset.bin = index;
      const stack = document.createElement('span');
      stack.className = 'basket-towels';
      stack.setAttribute('aria-hidden', 'true');
      const number = document.createElement('span');
      number.className = 'basket-number';
      number.textContent = index + 1;
      number.setAttribute('aria-hidden', 'true');
      button.append(stack, number);
      return button;
    }));
  }

  function cancelAnimation() {
    if (!animation) return;
    animation.cancel();
    animation.effect.target.remove();
    animation = undefined;
  }

  function startSorting(load, finished = false) {
    cancelAnimation();
    bins = load;
    history = [];
    selection = null;
    phase = finished ? 'finished' : 'sorting';
    createBaskets();
    render();
  }

  function startSet(value, finished = false) {
    bonus = undefined;
    set = value;
    const load = loads[set];
    startSorting(finished ? load.map((_, index) =>
      index < load.length - 2 ? Array(capacity).fill(index) : []) : load, finished);
    if (finished) tell(balikT("Ručníky jsou roztříděné. Můžu nastoupit do výtahu."));
    else if (set === 0) tell(balikT("Klepni na koš a přesuň vrchní ručníky do prázdného koše nebo na stejnou barvu. Každý koš pojme čtyři."));
    else tell(balikT("Roztřiď další várku. Každá barva patří do vlastního koše."));
  }

  function startBonus(round, load = generateBonusLoad(round)) {
    bonus = {round, load};
    startSorting(load);
    tell(balikT("Bonusová várka. Hraj, jak dlouho chceš."));
  }

  function finishSet() {
    if (bonus) {
      phase = 'clear';
      tell(balikT("Bonusová várka je hotová. Můžeš si dát další."));
      return;
    }
    if (set + 1 < loads.length) {
      phase = 'clear';
      saveSet(set + 1);
      tell(balikT("Várka je roztříděná. Můžu vzít další."));
      return;
    }
    phase = 'finished';
    saveSet(loads.length);
    balikProgress.collect('4');
    tell(balikProgress.isUnlocked('5')
      ? balikT("Všechny ručníky jsou roztříděné. Můžu zpátky do výtahu.")
      : balikT("Všechny ručníky jsou roztříděné. Tady je tlačítko 5 do bazénu!"));
  }

  function animateTowelling(rect, colors, to) {
    if (!rect || reducedMotion.matches) return;
    const stack = board.children[to].querySelector('.basket-towels');
    const destination = stack.lastElementChild.getBoundingClientRect();
    const layer = document.createElement('span');
    layer.className = 'moving-towels';
    Object.assign(layer.style, {left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px`});
    layer.append(...colors.slice().reverse().map(foldedTowel));
    document.body.append(layer);
    const dx = destination.x - rect.x;
    const dy = destination.y - rect.y;
    const flight = layer.animate([
      {transform: 'translate(0, 0)', opacity: 1},
      {transform: `translate(${dx / 2}px, ${dy / 2 - 24}px)`, opacity: 1},
      {transform: `translate(${dx}px, ${dy}px)`, opacity: .12}
    ], {duration: 220, easing: 'ease-out'});
    animation = flight;
    flight.finished.then(() => {
      layer.remove();
      if (animation === flight) animation = undefined;
    }).catch(() => {});
  }

  function choose(index) {
    if (phase !== 'sorting') return;
    const target = bins[index];
    if (selection === index) return;
    const origin = selection === null ? null : bins[selection];
    const amount = origin ? transferAmount(origin, target) : 0;
    if (!amount) {
      if (target.length) {
        selection = index;
        laundryAudio.cue('click');
        tell(balikT("Vybrán koš {0}. Kam přeložíš ručníky?", index + 1));
      } else tell(balikT("Tenhle koš je prázdný. Vyber koš s ručníky."));
      render();
      return;
    }
    cancelAnimation();
    const source = board.children[selection].querySelector('.basket-towels');
    const bottom = source.children[origin.length - amount].getBoundingClientRect();
    const top = source.lastElementChild.getBoundingClientRect();
    const rect = {x: top.x, y: top.y, height: bottom.bottom - top.y, width: top.width};
    history.push(bins);
    const moved = origin.slice(-amount);
    bins = bins.map((bin, position) => {
      if (position === selection) return origin.slice(0, -amount);
      if (position === index) return [...target, ...moved];
      return bin;
    });
    selection = null;
    if (bins.every(bin => !bin.length || sorted(bin))) {
      finishSet();
      laundryAudio.cue('ding');
    } else {
      laundryAudio.cue('fold');
      if (!hasUsefulMove()) tell(balikT("Další přesun by už třídění neposunul. Vrať tah nebo začni várku znovu."));
      else tell(balikT("{0} Vyber další koš.", amount === 1 ? balikT("Ručník přeložen.") : balikT("Skupina přeložena.")));
    }
    render();
    animateTowelling(rect, moved, index);
  }

  board.addEventListener('click', event => {
    const button = event.target.closest('.laundry-basket');
    if (button) choose(Number(button.dataset.bin));
  });

  undo.addEventListener('click', () => {
    if (phase !== 'sorting' || !history.length) return;
    cancelAnimation();
    bins = history.pop();
    selection = null;
    tell(balikT("Tah vrácen."));
    render();
  });

  resetSet.addEventListener('click', () => bonus ? startBonus(bonus.round, bonus.load) : startSet(set));
  next.addEventListener('click', () => {
    if (phase === 'finished') elevator.open();
    else if (phase === 'clear') {
      if (bonus) startBonus(bonus.round + 1);
      else startSet(set + 1);
    }
  });
  bonusButton.addEventListener('click', () => {
    if (bonus) startSet(loads.length - 1, true);
    else if (phase === 'finished') startBonus(1);
  });
  find('#reset').addEventListener('click', () => {
    elevator.reset();
    saveSet(0);
    startSet(0);
  });

  const checkpoint = balikProgress.checkpoint('4');
  const {set: saved, version} = loadSet();
  const finished = saved === loads.length;
  // Earlier saves earned the elevator button after the first three loads.
  const earnedEarlier = !version && (checkpoint === 'carrying' || checkpoint === 'installed');
  const nextLoad = earnedEarlier ? originalLoads : saved;
  if (finished) balikProgress.collect('4');
  startSet(finished ? loads.length - 1 : nextLoad, finished);
})();
