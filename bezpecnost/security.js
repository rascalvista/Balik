'use strict';

(() => {
  const {size, maxGuesses, normalize, daily, mark, accepts} = securityWords;
  const byId = id => document.getElementById(id);
  const guesses = byId('guesses');
  const keyboard = byId('keys');
  const verify = byId('verify');
  const retry = byId('retry');
  const status = byId('game-status');
  const lock = byId('lock-status');
  const date = byId('today');
  const guard = byId('guard-line');
  const stairs = byId('stairs');
  const introduction = guard.textContent;
  const run = balikProgress.load()?.run ?? null;
  const saveKey = 'balik.security.daily.v1' + (balikLanguage.english ? '.en' : '');
  const symbols = {exact: '✓', present: '•', absent: '×'};
  const meanings = {exact: balikT("na správném místě"), present: balikT("na jiném místě"), absent: balikT("chybí")};
  const priority = {absent: 1, present: 2, exact: 3};
  let puzzle = daily();
  let state = readState();

  function readState() {
    try {
      const saved = JSON.parse(localStorage.getItem(saveKey));
      if (saved?.day === puzzle.day && (saved.run ?? null) === run && Array.isArray(saved.guesses)) {
        const words = saved.guesses.filter(word => typeof word === 'string' && accepts(word)).slice(0, maxGuesses);
        const draft = typeof saved.draft === 'string' && /^[A-Z]{0,5}$/.test(saved.draft) ? saved.draft : '';
        return {guesses: words, draft};
      }
    } catch {}
    return {guesses: [], draft: ''};
  }

  function save() {
    try {
      localStorage.setItem(saveKey, JSON.stringify({day: puzzle.day, run, ...state}));
    } catch {}
  }

  const rows = Array.from({length: maxGuesses}, () => {
    const row = document.createElement('li');
    row.className = 'guess';
    const tiles = Array.from({length: size}, () => {
      const tile = document.createElement('span');
      tile.className = 'tile';
      tile.setAttribute('aria-hidden', 'true');
      const letter = document.createTextNode('');
      const icon = document.createElement('span');
      icon.className = 'mark';
      tile.append(letter, icon);
      row.append(tile);
      return {tile, letter, icon};
    });
    guesses.append(row);
    return {row, tiles};
  });

  const keys = new Map();
  const keyboardRows = balikLanguage.english ? ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']
    : ['QWERTZUIOP', 'ASDFGHJKL', 'YXCVBNM'];
  for (const [index, letters] of keyboardRows.entries()) {
    const row = document.createElement('div');
    row.className = 'key-row';
    const labels = [...letters];
    if (index === keyboardRows.length - 1) labels.push('Backspace');
    for (const letter of labels) {
      const key = document.createElement('button');
      key.className = 'key';
      key.type = 'button';
      key.dataset.key = letter;
      key.textContent = letter === 'Backspace' ? '⌫' : letter;
      keys.set(letter, key);
      row.append(key);
    }
    keyboard.append(row);
  }

  function phase() {
    if (state.guesses.includes(puzzle.answer)) return 'won';
    return state.guesses.length >= maxGuesses ? 'lost' : 'active';
  }

  function render(message = '') {
    const currentPhase = phase();
    const isActive = currentPhase === 'active';
    const won = currentPhase === 'won';
    const reached = new Map();
    for (const [index, {row, tiles}] of rows.entries()) {
      const submitted = state.guesses[index];
      const current = isActive && index === state.guesses.length;
      const word = submitted ?? (current ? state.draft : '');
      const states = submitted ? mark(submitted, puzzle.answer) : [];
      row.toggleAttribute('data-current', current);
      for (let i = 0; i < tiles.length; i++) {
        const {tile, letter, icon} = tiles[i];
        const value = word[i] ?? '';
        const match = states[i];
        letter.data = value;
        icon.textContent = symbols[match] ?? '';
        tile.className = match ? 'tile ' + match : 'tile';
        tile.toggleAttribute('data-next', current && i === word.length);
        if (match && priority[match] > (priority[reached.get(value)] ?? 0)) reached.set(value, match);
      }
      const label = submitted ? [...submitted].map((letter, i) => letter + ' ' + meanings[states[i]]).join(', ')
        : current ? state.draft || balikT("rozepsaný") : balikT("prázdný");
      row.setAttribute('aria-label', balikT("Pokus ") + (index + 1) + '. ' + label);
    }

    for (const [letter, key] of keys) {
      const match = reached.get(letter);
      if (match) key.dataset.state = match;
      else delete key.dataset.state;
      key.disabled = !isActive;
      key.setAttribute('aria-label', letter === 'Backspace' ? balikT("Smazat písmeno") : match ? letter + ', ' + meanings[match] : letter);
    }

    date.dateTime = puzzle.day;
    date.textContent = puzzle.label;
    lock.toggleAttribute('data-unlocked', won);
    lock.textContent = won ? balikT("Střecha povolena") : balikT("Zamčeno");
    guard.textContent = won ? balikT("Dobře, už můžeš jít. Tady tudy po schodech.") : introduction;
    stairs.hidden = !won;
    byId('attempt-count').textContent = state.guesses.length + ' / ' + maxGuesses;
    verify.disabled = !isActive || state.draft.length !== size;
    verify.hidden = !isActive;
    retry.hidden = currentPhase !== 'lost';
    status.textContent = won ? balikT("Heslo ověřeno.") : currentPhase === 'lost'
      ? balikT("Všechny pokusy využité. Dnešní heslo můžeš zkusit znovu.")
      : message || balikT("Zadej slovo a ověř ho.");
  }

  function syncDay() {
    const next = daily();
    if (next.day === puzzle.day) return;
    puzzle = next;
    state = readState();
    render(balikT("Terminál načetl nové heslo dne."));
  }

  function write(letter) {
    syncDay();
    if (phase() !== 'active') return;
    if (letter === 'Backspace') state.draft = state.draft.slice(0, -1);
    else if (state.draft.length < size && /^[A-Z]$/.test(letter)) state.draft += letter;
    else return;
    save();
    render();
  }

  function submit() {
    syncDay();
    if (phase() !== 'active') return;
    if (state.draft.length !== size) {
      render(balikT("Doplň všech pět písmen."));
      return;
    }
    if (!accepts(state.draft)) {
      render(balikT("Tohle slovo ve slovníku nemám. Zkus jiné."));
      return;
    }
    if (state.guesses.includes(state.draft)) {
      render(balikT("Tohle slovo už jsi zkusil."));
      return;
    }
    state.guesses.push(state.draft);
    state.draft = '';
    save();
    render(balikT("Pokus ověřen."));
    if (!stairs.hidden) stairs.focus();
  }

  keyboard.addEventListener('click', event => {
    const key = event.target.closest('button[data-key]');
    if (key) write(key.dataset.key);
  });
  verify.addEventListener('click', submit);
  stairs.addEventListener('click', () => {
    syncDay();
    if (phase() === 'won') roofFinale.open();
  });
  retry.addEventListener('click', () => {
    syncDay();
    if (phase() !== 'lost') return;
    state = {guesses: [], draft: ''};
    save();
    render();
    keys.get('A').focus({preventScroll: true});
  });
  document.addEventListener('keydown', event => {
    if (roofFinale.isOpen() || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.target.closest('a, input, textarea, [contenteditable]')) return;
    if (event.key === 'Enter') {
      if (event.target.closest('button:not(.key)')) return;
      event.preventDefault();
      if (!event.repeat) submit();
      return;
    }
    const key = event.key === 'Backspace' ? event.key : normalize(event.key);
    if (!keys.has(key)) return;
    event.preventDefault();
    write(key);
  });
  window.addEventListener('focus', syncDay);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncDay(); });
  setInterval(syncDay, 15000);
  render();
})();
