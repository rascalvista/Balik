(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const story = byId('office-story');
  const arcade = byId('office-arcade');
  const canvas = byId('arcade-board');
  const ctx = canvas.getContext('2d');
  const result = byId('arcade-result');
  const retry = byId('arcade-retry');
  const claim = byId('arcade-claim');
  const launch = byId('office-start');
  const collect = byId('office-collect');
  const lift = byId('office-lift');
  const line = byId('office-line');
  const status = byId('arcade-status');
  const scoreValue = byId('arcade-score');
  const bestValue = byId('arcade-best');
  const pressure = byId('arcade-pressure');
  const shootButton = byId('arcade-shoot');
  const swapButton = byId('arcade-swap');
  const leftButton = byId('arcade-left');
  const rightButton = byId('arcade-right');
  const targetScore = 240;
  const missLimit = 4;
  const saveKey = 'balik.office.v1';
  const playerRun = balikProgress.load()?.run ?? 'preview';
  const geometry = officeBubbles;
  const center = geometry.width / 2;
  const maxAngle = 1.21;
  const palette = {
    A: {name: 'korálová', shade: '#ad3d55', base: '#ef7a86', light: '#ffb8aa'},
    B: {name: 'mátová', shade: '#147568', base: '#4dc7a7', light: '#b9f4cb'},
    C: {name: 'modrá', shade: '#3b51a6', base: '#7894ed', light: '#bdd7ff'},
    D: {name: 'žlutá', shade: '#9f6233', base: '#ebaf51', light: '#ffe2a0'},
    E: {name: 'fialová', shade: '#733978', base: '#b779c3', light: '#edb4ed'},
  };
  const sprites = Object.fromEntries(Object.entries(palette).map(([color, tones]) => [color, bubbleSprite(color, tones)]));
  const elevator = createElevatorPanel({
    floor: '8',
    destination: '9',
    onPress: () => officeAudio.cue('click'),
    onTravel: () => byId('security-preview').showModal()
  });
  let best = readBest();
  let rewardClaimed = ['carrying', 'installed'].includes(balikProgress.checkpoint('8'));
  let round;
  let frame;
  let aim = 0;
  let pointer;

  function readBest() {
    try {
      const saved = JSON.parse(localStorage.getItem(saveKey));
      if (saved?.run === playerRun && Number.isInteger(saved.best) && saved.best >= 0) return saved.best;
    } catch {}
    return 0;
  }

  function rememberBest(score) {
    if (score <= best) return;
    best = score;
    if ((balikProgress.load()?.run ?? 'preview') !== playerRun) return;
    try { localStorage.setItem(saveKey, JSON.stringify({run: playerRun, best})); } catch {}
  }

  function showOffice(focus = false) {
    cancelAnimationFrame(frame);
    pointer = undefined;
    round = undefined;
    arcade.hidden = true;
    story.hidden = false;
    officeAudio.stage('room');
    const canCollect = best > targetScore && !rewardClaimed;
    collect.hidden = !canCollect;
    launch.hidden = canCollect;
    lift.hidden = !rewardClaimed;
    launch.textContent = rewardClaimed ? 'Zahrát si znovu' : 'Zahrát si';
    line.textContent = canCollect
      ? '„' + best + ' bodů? Tak to klobouk dolů. Tady máš devítku, jak jsem slíbil.“'
      : rewardClaimed
        ? '„Rekord je tvůj. Kdybys to chtěl ještě zkusit, automat je volný. Výtah tě vezme dál.“'
        : '„Práce počká. Mám rekord ' + targetScore + ' bodů. Překonej ho a tlačítko 9 je tvoje.“';
    if (focus) (canCollect ? collect : rewardClaimed ? lift : launch).focus({preventScroll: true});
  }

  function bubbleSprite(color, tones) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 44;
    const pen = sprite.getContext('2d');
    const glow = pen.createRadialGradient(15, 12, 2, 24, 25, 23);
    glow.addColorStop(0, tones.light);
    glow.addColorStop(.53, tones.base);
    glow.addColorStop(1, tones.shade);
    pen.beginPath();
    pen.arc(22, 22, 20, 0, Math.PI * 2);
    pen.fillStyle = glow;
    pen.fill();
    pen.lineWidth = 2;
    pen.strokeStyle = tones.shade;
    pen.stroke();
    pen.fillStyle = '#fff8dbb5';
    pen.beginPath();
    pen.ellipse(15, 12, 5.4, 2.4, -.52, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = '#24243c91';
    pen.strokeStyle = '#24243c91';
    pen.lineWidth = 2;
    pen.beginPath();
    if (color === 'A') {
      pen.arc(22, 24, 3.6, 0, Math.PI * 2);
      pen.fill();
    } else if (color === 'B') {
      pen.moveTo(22, 19);
      pen.lineTo(27, 28);
      pen.lineTo(17, 28);
      pen.closePath();
      pen.fill();
    } else if (color === 'C') {
      pen.fillRect(18, 20, 8, 8);
    } else if (color === 'D') {
      pen.moveTo(21, 19);
      pen.lineTo(21, 29);
      pen.moveTo(16, 24);
      pen.lineTo(26, 24);
      pen.stroke();
    } else {
      pen.arc(22, 24, 4.5, 0, Math.PI * 2);
      pen.stroke();
    }
    return sprite;
  }

  function drawBubble(color, x, y, size = 44) {
    ctx.drawImage(sprites[color], x - size / 2, y - size / 2, size, size);
  }

  function draw(now = performance.now()) {
    ctx.clearRect(0, 0, geometry.width, geometry.height);
    if (!round) return;
    ctx.fillStyle = '#16182f';
    ctx.fillRect(geometry.left - geometry.radius - 5, 0,
      geometry.right - geometry.left + (geometry.radius + 5) * 2, geometry.height);
    ctx.strokeStyle = '#77627b66';
    ctx.lineWidth = 1.5;
    for (const x of [geometry.left - geometry.radius - 2, geometry.right + geometry.radius + 2]) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, geometry.floor);
      ctx.stroke();
    }
    ctx.fillStyle = '#524660';
    ctx.fillRect(geometry.left - 21, 8, geometry.right - geometry.left + 42, 5);
    ctx.strokeStyle = '#edba7973';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(geometry.left - geometry.radius, geometry.floor);
    ctx.lineTo(geometry.right + geometry.radius, geometry.floor);
    ctx.stroke();
    ctx.setLineDash([]);

    if (!round.flight && !round.finished) {
      ctx.fillStyle = '#ecdbc490';
      for (let i = 6; i < round.guide.path.length; i += 5) {
        const spot = round.guide.path[i];
        ctx.beginPath();
        ctx.arc(spot.x, spot.y, 2.3, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
    for (const cell of round.board.values()) {
      const {x, y} = geometry.point(cell, round.phase);
      drawBubble(cell.color, x, y);
    }
    for (const spark of round.effects) {
      const elapsed = (now - spark.started) / spark.duration;
      if (elapsed >= 1) continue;
      ctx.globalAlpha = 1 - elapsed;
      if (spark.drop) {
        drawBubble(spark.color, spark.x, spark.y + 115 * elapsed * elapsed, 44 - 10 * elapsed);
      } else {
        ctx.strokeStyle = palette[spark.color].light;
        ctx.lineWidth = 3 - 2 * elapsed;
        ctx.beginPath();
        ctx.arc(spark.x, spark.y, 8 + 26 * elapsed, 0, 2 * Math.PI);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#362943';
    ctx.beginPath();
    ctx.roundRect(center - 40, 393, 80, 36, 10);
    ctx.fill();
    ctx.strokeStyle = '#a77758';
    ctx.stroke();
    if (round.flight) {
      const spot = round.flight.path[round.flight.index];
      drawBubble(round.color, spot.x, spot.y);
    } else if (round.color) {
      drawBubble(round.color, center, geometry.launcherY);
    }
    if (round.next) {
      drawBubble(round.next, 374, 400, 32);
      ctx.font = 'bold 11px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#dec4a5';
      ctx.fillText('DALŠÍ', 374, 427);
    }
  }

  function setAim(angle) {
    aim = Math.max(-maxAngle, Math.min(maxAngle, angle));
    round.guide = geometry.trace(round.board, round.phase, aim);
    draw();
  }

  function takeColor() {
    const available = [...new Set(Array.from(round.board.values(), ({color}) => color))];
    return available[Math.floor(Math.random() * available.length)];
  }

  function queueColors() {
    const available = new Set(Array.from(round.board.values(), ({color}) => color));
    round.color = available.has(round.next) ? round.next : takeColor();
    round.next = takeColor();
  }

  function syncHud() {
    scoreValue.textContent = round.score;
    bestValue.textContent = Math.max(best, round.score);
    const remaining = missLimit - round.misses;
    pressure.textContent = remaining + (remaining === 1 ? ' chybu' : ' chyby');
    const busy = Boolean(round.flight || round.finished);
    for (const button of [shootButton, swapButton, leftButton, rightButton]) button.disabled = busy;
    const label = round.color ? 'Připravená bublina ' + palette[round.color].name +
      '. Další bublina ' + palette[round.next].name + '.' : 'Hrací plocha bublin';
    canvas.setAttribute('aria-label', label);
  }

  function startRound() {
    cancelAnimationFrame(frame);
    round = {board: geometry.start(), phase: 0, score: 0, misses: 0, effects: [], finished: false};
    queueColors();
    story.hidden = true;
    arcade.hidden = false;
    status.textContent = '';
    result.hidden = true;
    officeAudio.stage('arcade');
    syncHud();
    setAim(0);
    canvas.focus({preventScroll: true});
  }

  function finish(won) {
    round.finished = true;
    rememberBest(round.score);
    syncHud();
    byId('arcade-result-text').textContent = won ? 'Nový rekord! ' + round.score + ' bodů.' : 'Strop je dole. Skóre ' + round.score + '.';
    retry.hidden = won;
    claim.hidden = !won;
    result.hidden = false;
    officeAudio.cue(won ? 'win' : 'lose');
    if (!document.querySelector('dialog[open]')) (won ? claim : retry).focus({preventScroll: true});
  }

  function arrive(now) {
    const {slot} = round.flight;
    round.flight = undefined;
    if (!slot) {
      finish(false);
      return;
    }
    const {popped, dropped} = geometry.settle(round.board, round.phase, slot, round.color);
    if (popped.length) {
      const points = 10 * popped.length + 15 * dropped.length;
      round.score += points;
      round.misses = 0;
      round.effects = [...popped.map(cell => ({...geometry.point(cell, round.phase), color: cell.color, started: now, duration: 280})),
        ...dropped.map(cell => ({...geometry.point(cell, round.phase), color: cell.color, drop: true, started: now, duration: 430}))];
      status.textContent = 'Plus ' + points + ' bodů.';
      officeAudio.cue('pop');
      if (round.score > targetScore) {
        finish(true);
        return;
      }
    } else {
      round.misses++;
      if (round.misses === missLimit) {
        round.phase = geometry.lower(round.board, round.phase);
        round.misses = 0;
        status.textContent = 'Strop klesl.';
        officeAudio.cue('drop');
      } else {
        status.textContent = 'Bublina přichycená.';
        officeAudio.cue('land');
      }
      if ([...round.board.values()].some(cell => geometry.point(cell, round.phase).y >= geometry.floor)) {
        finish(false);
        return;
      }
    }
    queueColors();
    syncHud();
    setAim(aim);
  }

  function tick(now) {
    if (!round) return;
    if (round.flight) {
      const flight = round.flight;
      flight.index = Math.min(flight.path.length - 1, Math.floor((now - flight.started) * .235));
      if (flight.index === flight.path.length - 1) arrive(now);
    }
    round.effects = round.effects.filter(spark => now - spark.started < spark.duration);
    draw(now);
    if (round.flight || round.effects.length) frame = requestAnimationFrame(tick);
  }

  function active() {
    return round && !round.finished && !round.flight && !document.querySelector('dialog[open]');
  }

  function shoot() {
    if (!active()) return;
    cancelAnimationFrame(frame);
    round.flight = {...round.guide, index: 0, started: performance.now()};
    syncHud();
    officeAudio.cue('shoot');
    frame = requestAnimationFrame(tick);
  }

  function aimAt(event) {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * geometry.width / bounds.width;
    const y = (event.clientY - bounds.top) * geometry.height / bounds.height;
    setAim(Math.atan2(x - center, Math.max(24, geometry.launcherY - y)));
  }

  canvas.addEventListener('pointerdown', event => {
    if (!active() || !event.isPrimary || event.button !== 0) return;
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    aimAt(event);
  });
  canvas.addEventListener('pointermove', event => {
    if (active() && (pointer === event.pointerId || event.pointerType === 'mouse')) aimAt(event);
  });
  canvas.addEventListener('pointerup', event => {
    if (pointer !== event.pointerId) return;
    pointer = undefined;
    if (!active()) return;
    aimAt(event);
    shoot();
  });
  for (const name of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(name, event => { if (pointer === event.pointerId) pointer = undefined; });
  }
  canvas.addEventListener('keydown', event => {
    if (!active()) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') setAim(aim + (event.key === 'ArrowLeft' ? -.065 : .065));
    else if (event.key === ' ' || event.key === 'Enter') shoot();
    else return;
    event.preventDefault();
  });
  shootButton.addEventListener('click', shoot);
  leftButton.addEventListener('click', () => { if (active()) setAim(aim - .065); });
  rightButton.addEventListener('click', () => { if (active()) setAim(aim + .065); });
  swapButton.addEventListener('click', () => {
    if (!active()) return;
    [round.next, round.color] = [round.color, round.next];
    syncHud();
    draw();
    officeAudio.cue('click');
  });
  launch.addEventListener('click', startRound);
  retry.addEventListener('click', startRound);
  for (const button of [byId('arcade-back'), claim]) button.addEventListener('click', () => showOffice(true));
  collect.addEventListener('click', () => {
    if (rewardClaimed || best <= targetScore) return;
    balikProgress.collect('8');
    rewardClaimed = true;
    officeAudio.cue('click');
    showOffice(true);
  });
  lift.addEventListener('click', () => elevator.open());
  byId('reset').addEventListener('click', () => {
    elevator.reset();
    showOffice(true);
  });
  byId('arcade-record').textContent = targetScore;
  showOffice();
})();
