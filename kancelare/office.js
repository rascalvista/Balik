(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const story = byId('office-story');
  const arcade = byId('office-arcade');
  const canvas = byId('arcade-board');
  const ctx = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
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
  const remainingValue = byId('arcade-remaining');
  const shootButton = byId('arcade-shoot');
  const leftButton = byId('arcade-left');
  const rightButton = byId('arcade-right');
  const targetScore = 720;
  const shotLimit = 5;
  const saveKey = 'balik.office.v2';
  const playerRun = balikProgress.load()?.run ?? 'preview';
  const geometry = officeBubbles;
  const {palette, bubble, field, launcher} = officeCabinet;
  const center = geometry.width / 2;
  const maxAngle = 1.21;
  const aimStep = .055;
  const elevator = createElevatorPanel({
    floor: '8',
    destination: '9',
    onPress: () => officeAudio.cue('click'),
    onTravel: () => byId('security-preview').showModal()
  });
  let best = readBest(saveKey);
  const legacyBest = readBest('balik.office.v1');
  let rewardClaimed = ['carrying', 'installed'].includes(balikProgress.checkpoint('8'));
  let round;
  let frame;
  let aim = 0;
  let held;
  let repeatFrame;
  let floor;
  let launcherY;

  function readBest(key) {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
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

  function qualifyingScore() {
    return Math.max(best > targetScore ? best : 0, legacyBest > 240 ? legacyBest : 0);
  }

  function showOffice(focus = false) {
    stopHolding();
    cancelAnimationFrame(frame);
    round = undefined;
    arcade.hidden = true;
    document.body.classList.remove('office-playing');
    story.hidden = false;
    officeAudio.stage('room');
    const score = qualifyingScore();
    const canCollect = score > 0 && !rewardClaimed;
    collect.hidden = !canCollect;
    launch.hidden = canCollect;
    lift.hidden = !rewardClaimed;
    launch.textContent = rewardClaimed ? 'Zahrát si znovu' : 'Zahrát si';
    line.textContent = canCollect
      ? '„' + score + ' bodů? Tak to klobouk dolů. Tady máš devítku, jak jsem slíbil.“'
      : rewardClaimed
        ? '„Rekord je tvůj. Kdybys to chtěl ještě zkusit, automat je volný. Výtah tě vezme dál.“'
        : '„Práce počká. Mám rekord ' + targetScore + ' bodů. Překonej ho a tlačítko 9 je tvoje.“';
    if (focus) (canCollect ? collect : rewardClaimed ? lift : launch).focus({preventScroll: true});
  }

  function sizeField() {
    if (!round || !canvas.clientWidth) return;
    const height = Math.round(canvas.clientHeight * geometry.width / canvas.clientWidth);
    if (backdrop.height !== height || backdrop.width !== geometry.width) {
      canvas.height = backdrop.height = height;
      backdrop.width = geometry.width;
      floor = height - 123;
      launcherY = height - 68;
      ctx.imageSmoothingEnabled = false;
      field(backdrop.getContext('2d'), geometry.width, height, floor);
    }
    draw();
  }

  function draw(now = performance.now()) {
    if (!round) return;
    ctx.drawImage(backdrop, 0, 0);
    if (round.shots === shotLimit - 1) {
      ctx.fillStyle = '#ff796e';
      ctx.fillRect(10, 10, geometry.width - 20, 2);
    }

    if (!round.flight && !round.finished) {
      for (let i = 0; i < 5; i++) {
        const reach = 70 + i * 12;
        ctx.fillStyle = i % 2 ? '#ffd28d' : '#e7fff2';
        ctx.fillRect(Math.round(center + Math.sin(aim) * reach) - 2,
          Math.round(launcherY - Math.cos(aim) * reach) - 2, 4, 4);
      }
    }
    for (const cell of round.board.values()) {
      const {x, y} = geometry.point(cell, round.phase);
      bubble(ctx, cell.color, x, y);
    }

    launcher(ctx, center, launcherY, aim, geometry.width);
    if (round.next) {
      ctx.fillStyle = '#111c26';
      ctx.fillRect(geometry.width - 89, launcherY - 27, 69, 69);
      ctx.strokeStyle = '#528780';
      ctx.strokeRect(geometry.width - 89, launcherY - 27, 69, 69);
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#c7efdc';
      ctx.fillText('DALŠÍ', geometry.width - 55, launcherY - 10);
      bubble(ctx, round.next, geometry.width - 55, launcherY + 15, 37);
    }
    if (round.flight) {
      const spot = round.flight.path[round.flight.index];
      bubble(ctx, round.color, spot.x, spot.y);
    } else if (round.color) {
      bubble(ctx, round.color, center, launcherY);
    }
    for (const spark of round.effects) {
      const elapsed = (now - spark.started) / spark.duration;
      if (elapsed >= 1) continue;
      ctx.globalAlpha = 1 - elapsed;
      if (spark.drop) {
        bubble(ctx, spark.color, spark.x, spark.y + 155 * elapsed ** 2, 44 - 9 * elapsed);
      } else {
        ctx.fillStyle = palette[spark.color].shades[4];
        for (let i = 0; i < 8; i++) {
          const angle = i * Math.PI / 4;
          const distance = 10 + 33 * elapsed;
          const size = i % 2 ? 4 : 6;
          ctx.fillRect(Math.round(spark.x + Math.sin(angle) * distance), Math.round(spark.y + Math.cos(angle) * distance), size, size);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function setAim(angle) {
    aim = Math.max(-maxAngle, Math.min(maxAngle, angle));
    if (!round.flight) draw();
  }

  function takeColor(available) {
    round.bag = round.bag.filter(color => available.has(color));
    if (!round.bag.length) {
      round.bag = [...available];
      for (let i = round.bag.length - 1; i > 0; i--) {
        const choice = Math.floor(Math.random() * (i + 1));
        [round.bag[i], round.bag[choice]] = [round.bag[choice], round.bag[i]];
      }
    }
    return round.bag.pop();
  }

  function queueColors() {
    const available = new Set(Array.from(round.board.values(), ({color}) => color));
    round.color = available.has(round.next) ? round.next : takeColor(available);
    round.next = takeColor(available);
  }

  function syncHud() {
    scoreValue.textContent = round.score;
    bestValue.textContent = Math.max(best, round.score);
    const remaining = shotLimit - round.shots;
    pressure.value = remaining;
    pressure.toggleAttribute('data-urgent', remaining === 1);
    remainingValue.textContent = remaining;
    shootButton.disabled = Boolean(round.flight || round.finished);
    leftButton.disabled = rightButton.disabled = round.finished;
    const label = round.color && round.next ? 'Připravená bublina ' + palette[round.color].name +
      '. Další bublina ' + palette[round.next].name + '.' : 'Hrací plocha bublin';
    canvas.setAttribute('aria-label', label);
  }

  function startRound() {
    stopHolding();
    cancelAnimationFrame(frame);
    round = {board: geometry.start(), phase: 0, score: 0, shots: 0, effects: [], bag: [], finished: false};
    aim = 0;
    queueColors();
    story.hidden = true;
    arcade.hidden = false;
    document.body.classList.add('office-playing');
    status.textContent = '';
    result.hidden = true;
    officeAudio.stage('arcade');
    syncHud();
    sizeField();
    canvas.focus({preventScroll: true});
  }

  function finish(won) {
    stopHolding();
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
    round.shots++;
    if (popped.length) {
      const points = 10 * popped.length + 15 * dropped.length + (round.board.size ? 0 : 350);
      round.score += points;
      round.effects.push(...popped.map(cell => ({...geometry.point(cell, round.phase), color: cell.color, started: now, duration: 280})),
        ...dropped.map(cell => ({...geometry.point(cell, round.phase), color: cell.color, drop: true, started: now, duration: 490})));
      status.textContent = 'Plus ' + points + ' bodů.';
      officeAudio.cue('pop');
      if (round.score > targetScore) {
        finish(true);
        return;
      }
    } else {
      status.textContent = 'Bublina přichycená.';
      officeAudio.cue('land');
    }
    if (round.shots === shotLimit) {
      round.phase = geometry.lower(round.board, round.phase);
      round.shots = 0;
      status.textContent = 'Strop klesl.';
      officeAudio.cue('drop');
    }
    if ([...round.board.values()].some(cell => geometry.point(cell, round.phase).y >= floor)) {
      finish(false);
      return;
    }
    queueColors();
    syncHud();
  }

  function tick(now) {
    if (!round) return;
    if (round.flight) {
      const flight = round.flight;
      flight.index = Math.min(flight.path.length - 1, Math.floor((now - flight.started) * flight.speed));
      if (flight.index === flight.path.length - 1) arrive(now);
    }
    round.effects = round.effects.filter(spark => now - spark.started < spark.duration);
    draw(now);
    if (round.flight || round.effects.length) frame = requestAnimationFrame(tick);
  }

  function active() {
    return round && !round.finished && !document.querySelector('dialog[open]');
  }

  function shoot() {
    if (!active() || round.flight) return;
    cancelAnimationFrame(frame);
    const path = geometry.trace(round.board, round.phase, aim, launcherY);
    round.flight = {...path, index: 0, started: performance.now(), speed: Math.max(.26, (path.path.length - 1) / 630)};
    syncHud();
    officeAudio.cue('shoot');
    frame = requestAnimationFrame(tick);
  }

  function stopHolding() {
    if (!held) return;
    held.button.classList.remove('is-held');
    held = undefined;
    cancelAnimationFrame(repeatFrame);
  }

  function repeatAim(now) {
    if (!active() || !held) {
      stopHolding();
      return;
    }
    if (now > held.at) {
      setAim(aim + held.direction * Math.min(now - held.at, 50) * .00165);
      held.at = now;
    }
    repeatFrame = requestAnimationFrame(repeatAim);
  }

  function holdAim(button, direction, trigger) {
    if (!active()) return;
    stopHolding();
    setAim(aim + direction * aimStep);
    held = {button, direction, trigger, at: performance.now() + 160};
    button.classList.add('is-held');
    repeatFrame = requestAnimationFrame(repeatAim);
  }

  for (const [button, direction] of [[leftButton, -1], [rightButton, 1]]) {
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !active()) return;
      button.setPointerCapture(event.pointerId);
      holdAim(button, direction, event.pointerId);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(name, event => {
        if (held?.trigger === event.pointerId) stopHolding();
      });
    }
    button.addEventListener('click', event => {
      if (!event.detail && active()) setAim(aim + direction * aimStep);
    });
  }

  arcade.addEventListener('keydown', event => {
    if (!active()) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (!event.repeat) holdAim(event.key === 'ArrowLeft' ? leftButton : rightButton, event.key === 'ArrowLeft' ? -1 : 1, event.key);
    } else if ((event.key === ' ' || event.key === 'Enter') && event.target === canvas) {
      if (!event.repeat) shoot();
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', event => { if (held?.trigger === event.key) stopHolding(); });
  window.addEventListener('blur', stopHolding);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopHolding(); });
  new ResizeObserver(sizeField).observe(canvas);

  shootButton.addEventListener('click', shoot);
  launch.addEventListener('click', startRound);
  retry.addEventListener('click', startRound);
  for (const button of [byId('arcade-back'), claim]) button.addEventListener('click', () => showOffice(true));
  collect.addEventListener('click', () => {
    if (rewardClaimed || !qualifyingScore()) return;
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
  pressure.max = shotLimit;
  byId('arcade-record').textContent = targetScore;
  balikSound.bindSpeaker(byId('arcade-sound'));
  officeCabinet.standby(byId('office-monitor'));
  showOffice();
})();
