(() => {
  'use strict';

  const find = selector => document.querySelector(selector);
  const board = find('.bistro');
  const tickets = find('.restaurant-tickets');
  const tally = find('#tally');
  const lives = find('.restaurant-lives');
  const failureDialog = find('#missed-shift');
  const waiter = find('.waiter');
  const managerActor = find('.bistro-manager');
  const reward = find('.bistro-reward');
  const sprite = find('.waiter-sprite');
  const itemInHand = find('.waiter-item');
  const liftDoors = find('.bistro-lift');
  const liftFacade = find('.bistro-lift-facade');
  const liftSign = find('[data-station="lift"]');
  const line = find('#restaurant-line');
  const stick = find('.service-stick');
  const action = find('.service-action');
  const actionName = find('.action-name');
  const actionSpot = find('.action-spot');
  const menu = find('#balik-menu-toggle');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const meal = (name, art) => ({name, art, station: 'pass'});
  const layer = (name, color, goal, fillTime, tail) => ({name, color, goal, fillTime, tail});
  const drink = (name, ...layers) => ({name, color: layers[0].color, layers, station: 'bar'});
  const tables = [
    {name: balikT("Stůl 1"), bounds: [15.2, 25.4, 37, 54.8], patience: 24, items: [
      meal(balikT("Špagety"), 'spaghetti.png'),
      drink(balikT("Citronáda"), layer(balikT("Citronáda"), '#d98e30', [73, 87], 2190, 11))
    ]},
    {name: balikT("Stůl 2"), bounds: [44.6, 54.8, 37, 54.8], patience: 29, items: [
      drink(balikT("Malinovka"), layer(balikT("Malinovka"), '#b84660', [73, 86], 2130, 13)),
      meal(balikT("Steak"), 'steak.png')
    ]},
    {name: balikT("Stůl 3"), bounds: [74.8, 85, 37, 54.8], patience: 27, items: [
      meal(balikT("Rizoto"), 'risotto.png'),
      drink(balikT("Ledový čaj"), layer(balikT("Ledový čaj"), '#9c552e', [76, 88], 1980, 9))
    ]},
    {name: balikT("Stůl 4"), bounds: [26, 36.5, 63, 80], patience: 30, items: [
      meal(balikT("Zeleninová polévka"), 'soup.png'),
      drink(balikT("Broskvový fizz"), layer(balikT("Broskvový fizz"), '#cf7840', [72, 86], 1950, 14))
    ]},
    {name: balikT("Stůl 5"), bounds: [63.4, 74, 63, 80], patience: 34, items: [
      drink(balikT("Hotelová limonáda"),
        layer(balikT("Malinový sirup"), '#ac3158', [38, 49], 2070, 9),
        layer(balikT("Citrusová soda"), '#e9ae42', [77, 89], 1910, 13)),
      meal(balikT("Omeleta"), 'omelet.png')
    ]}
  ];
  const pass = {name: balikT("Výdej"), x: 28, y: 34.3, sign: find('[data-station="pass"]')};
  const bar = {name: 'Bar', x: 72, y: 37, sign: find('[data-station="bar"]')};
  const lift = {name: balikT("Výtah"), x: 49.7, y: 70.5, sign: liftSign};
  const managerHome = [52, 82];
  const meeting = [46, 82];
  // Serving reach follows the whole table. Only the furniture footprint blocks the courier's feet.
  const furniture = tables.map(({bounds: [left, right, top, bottom]}) => ({
    x: (left + right) / 2,
    y: (top + bottom) / 2 + 1.1,
    radiusX: (right - left) / 2 - .4,
    radiusY: (bottom - top) / 2 - 1.5
  }));
  const aisle = {left: 5, right: 95, top: 31.5, bottom: 90};
  const tableReach = 5.6;
  const openSpacing = 2.4;
  const directionRows = [4, 3, 2, 1, 0, 7, 6, 5];
  const turn = Math.PI / 4;
  const walkKeys = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'w', 'd', 's', 'a'];
  const keys = new Set();
  const total = tables.reduce((count, table) => count + table.items.length, 0);
  const maxLives = 5;
  const faces = Array.from({length: maxLives}, () => {
    const face = document.createElement('span');
    face.className = 'restaurant-life';
    face.setAttribute('aria-hidden', 'true');
    return face;
  });
  lives.append(...faces);
  const marks = directionRows.map((_, index) => {
    const mark = document.createElement('i');
    mark.style.setProperty('--angle', `${index * 45}deg`);
    stick.firstElementChild.append(mark);
    return mark;
  });

  let state;
  let rendered = [];
  let time;
  let pointer = null;
  let touchDirection = -1;
  let nearby;
  const sceneAnimations = new Set();

  function place(element, x, y) {
    element.style.left = `${x}%`;
    element.style.top = `${y}%`;
  }

  for (const [index, table] of tables.entries()) {
    const [left, right, top, bottom] = table.bounds;
    const sign = document.createElement('span');
    sign.className = 'table-marker';
    sign.textContent = index + 1;
    place(sign, (left + right) / 2, bottom -.6);
    find('.table-markers').append(sign);
    const bubble = document.createElement('span');
    bubble.className = 'guest-order';
    bubble.hidden = true;
    bubble.dataset.table = index + 1;
    place(bubble, right + 3.4, top + 1);
    find('.guest-orders').append(bubble);
    table.bubble = bubble;
  }

  const pourGame = createPourGame((order, precise) => {
    carry(order);
    restaurantAudio.cue('glass');
    say(balikT("{0}{1} patří ke stolu {2}.", precise ? balikT("Perfektně nalito! ") : '', order.item.name, order.table + 1));
  });

  const elevator = createElevatorPanel({
    floor: '2',
    destination: '3',
    onPress: () => restaurantAudio.cue('click')
  });

  function say(message) { line.textContent = message; }

  function itemIcon(item) {
    const icon = document.createElement('span');
    icon.className = `item-icon is-${item.art ? 'food' : 'drink'}`;
    icon.setAttribute('aria-hidden', 'true');
    if (item.art) {
      const image = new Image();
      image.src = '../kuchyne/art/' + item.art;
      image.alt = '';
      icon.append(image);
    } else icon.style.setProperty('--drink-color', item.color);
    return icon;
  }

  function orderFor(table, step, delay = 0) {
    const item = tables[table].items[step];
    if (!item) return null;
    return {table, item, readyAt: state.elapsed + delay, step};
  }

  function isActive(order) {
    return !state.failed && order?.deadline > state.elapsed;
  }

  function openOrder() {
    if (state.elapsed < state.nextOpen) return false;
    const waiting = state.orders
      .filter(order => order && order.deadline === undefined && order.readyAt <= state.elapsed)
      .reduce((first, order) => !first || order.readyAt < first.readyAt ? order : first, undefined);
    if (!waiting) return false;
    waiting.deadline = state.elapsed + tables[waiting.table].patience;
    state.nextOpen = state.elapsed + openSpacing;
    return true;
  }

  function nextOrder(station) {
    const options = state.orders.filter(order => isActive(order) && (!station || order.item.station === station));
    return options.find(order => order.table === state.selected) ??
      options.reduce((first, order) => !first || order.deadline < first.deadline ? order : first, undefined);
  }

  function renderTickets() {
    tickets.replaceChildren();
    tally.textContent = `${state.served} / ${total}`;
    rendered = tables.map((table, index) => {
      const pending = state.orders[index];
      const order = isActive(pending) ? pending : null;
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ticket-card';
      button.disabled = !order;
      button.classList.toggle('is-waiting', Boolean(pending && !order));
      button.setAttribute('aria-pressed', order && index === state.selected ? 'true' : 'false');
      const item = document.createElement('span');
      item.className = 'ticket-item';
      const label = document.createElement('small');
      label.className = 'ticket-table';
      label.textContent = table.name;
      button.append(label);
      if (order) {
        item.textContent = order.item.name;
        button.append(itemIcon(order.item), item);
      } else if (!pending) {
        item.textContent = balikT("Obslouženo");
        button.append(item);
      }
      table.bubble.hidden = !order;
      if (order && table.bubble.dataset.item !== order.item.name) {
        table.bubble.dataset.item = order.item.name;
        table.bubble.replaceChildren(itemIcon(order.item));
      }
      let bar;
      let clock;
      if (order) {
        clock = document.createElement('span');
        clock.className = 'ticket-clock';
        button.append(clock);
        const timer = document.createElement('span');
        timer.className = 'ticket-timer';
        timer.setAttribute('aria-hidden', 'true');
        bar = document.createElement('i');
        timer.append(bar);
        button.append(timer);
      }
      row.append(button);
      tickets.append(row);
      button.addEventListener('click', () => {
        if (state.held) {
          say(balikT("{0} patří ke stolu {1}.", state.held.item.name, state.held.table + 1));
          return;
        }
        state.selected = index;
        renderSelection();
        say(balikT("Stůl {0} si objednal {1}. {2}", index + 1, order.item.name.toLocaleLowerCase(balikLanguage.locale), order.item.station === 'bar' ? balikT("Připrav drink u baru.") : balikT("Vyzvedni jídlo u výdeje.")));
      });
      return {button, bar, clock};
    });
    renderSelection();
    updateTimers();
  }

  function renderSelection() {
    for (const [index, {button}] of rendered.entries()) {
      button.setAttribute('aria-pressed', String(Boolean(isActive(state.orders[index]) && state.selected === index)));
    }
    const order = state.held ?? nextOrder();
    pass.sign.classList.toggle('is-target', !state.held && order?.item.station === 'pass');
    bar.sign.classList.toggle('is-target', !state.held && order?.item.station === 'bar');
    lift.sign.classList.toggle('is-target', state.done && !state.scene);
  }

  function secondsUntil(order) {
    return Math.max(0, Math.ceil(order.deadline - state.elapsed));
  }

  function updateTimers() {
    for (const [index, order] of state.orders.entries()) {
      if (!isActive(order)) continue;
      const {button, bar, clock} = rendered[index];
      const remaining = order.deadline - state.elapsed;
      const ratio = remaining / tables[index].patience;
      bar.style.transform = `scaleX(${ratio.toFixed(3)})`;
      button.classList.toggle('is-late', remaining <= 7);
      tables[index].bubble.classList.toggle('is-late', remaining <= 7);
      const label = `${secondsUntil(order)} s`;
      if (clock.textContent !== label) clock.textContent = label;
      if (pourGame.isPreparing(order)) pourGame.updateTime(secondsUntil(order));
    }
  }

  function renderLives() {
    const remaining = maxLives - state.missed;
    faces.forEach((face, index) => face.classList.toggle('is-lost', index >= remaining));
    lives.setAttribute('aria-label', balikT("Zbývá {0} z {1} životů", remaining, maxLives));
  }

  function replaceExpiredOrders() {
    const expired = state.orders.filter(order => order && order.deadline <= state.elapsed);
    if (!expired.length) return false;
    const lost = Math.min(expired.length, maxLives - state.missed);
    state.missed += lost;
    renderLives();
    for (let index = 0; index < lost; index++) restaurantAudio.lostLife(index * .24);
    if (state.missed === maxLives) {
      state.failed = true;
      stopInput();
      pourGame.close();
      carry(null);
      say(balikT("Směna skončila. Hosté se pětkrát nedočkali."));
      failureDialog.showModal();
      return true;
    }
    for (const order of expired) {
      state.orders[order.table] = orderFor(order.table, order.step, 5);
      if (pourGame.isPreparing(order)) pourGame.close();
      if (state.held === order) carry(null);
    }
    const tableNumber = expired[0].table + 1;
    say(expired.length === 1 ? balikT("Stůl {0} má po termínu. Za chvíli si objedná znovu.", tableNumber)
      : balikT("Několik stolů má po termínu. Objednávky se za chvíli obnoví."));
    return true;
  }

  function carry(order) {
    state.held = order;
    itemInHand.replaceChildren();
    itemInHand.hidden = !order;
    if (order) itemInHand.append(itemIcon(order.item));
    waiter.setAttribute('aria-label', order ? balikT("Kurýr nese {0} ke stolu {1}", order.item.name, order.table + 1) : balikT("Kurýr"));
    renderSelection();
    refreshAction();
  }

  function serve(tableIndex) {
    const order = state.held;
    if (!order || order.table !== tableIndex) {
      say(order ? balikT("Tohle patří ke stolu {0}.", order.table + 1) : balikT("Vyzvedni objednávku pro stůl {0}.", tableIndex + 1));
      return;
    }
    state.served++;
    state.orders[tableIndex] = orderFor(tableIndex, order.step + 1, 6);
    state.selected = state.orders.reduce((first, ticket) => isActive(ticket) && (!first || ticket.deadline < first.deadline) ? ticket : first, undefined)?.table;
    carry(null);
    renderTickets();
    restaurantAudio.cue('serve');
    if (state.served === total) {
      // Reloading during the handoff should resume at the elevator.
      balikProgress.collect('2');
      const result = state.missed ? balikT("Termín jsem prošvihl celkem {0}×.", state.missed) : balikT("Všechno včas!");
      runFinale(result);
    } else {
      say(balikT("{0} doručeno. Host děkuje!", order.item.name));
    }
  }

  function revealLift() {
    liftFacade.hidden = liftDoors.hidden = false;
    liftSign.hidden = false;
    requestAnimationFrame(() => { if (!liftDoors.hidden) liftDoors.classList.add('is-open'); });
  }

  function meetingPath() {
    const start = [state.x, state.y];
    const queue = [meeting];
    const towardsMeeting = new Map([[meeting.join(), null]]);
    for (let i = 0; i < queue.length; i++) {
      const point = queue[i];
      const [x, y] = point;
      if (Math.hypot(x - start[0], y - start[1]) <= 3 &&
          [.25, .5, .75].every(step => walkable(start[0] + (x - start[0]) * step, start[1] + (y - start[1]) * step))) {
        const path = [];
        for (let node = point; node; node = towardsMeeting.get(node.join())) path.push(node);
        return path;
      }
      for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
        const next = [x + dx, y + dy];
        if (!walkable(...next) || towardsMeeting.has(next.join())) continue;
        towardsMeeting.set(next.join(), point);
        queue.push(next);
      }
    }
    return [meeting];
  }

  async function animateAlong(actor, path, fixedDuration) {
    const scene = state;
    const destination = path.at(-1);
    const points = [[parseFloat(actor.style.left), parseFloat(actor.style.top)], ...path];
    const distances = [0];
    for (let i = 1; i < points.length; i++) {
      distances.push(distances.at(-1) + Math.hypot((points[i][0] - points[i - 1][0]) * 1.5, points[i][1] - points[i - 1][1]));
    }
    const distance = distances.at(-1);
    if (reducedMotion.matches || !distance) {
      place(actor, ...destination);
      return;
    }
    const animation = actor.animate(points.map(([x, y], i) => ({
      left: x + '%', top: y + '%', offset: distances[i] / distance
    })), {duration: fixedDuration ?? Math.min(1650, 220 + distance * 15), fill: 'forwards'});
    sceneAnimations.add(animation);
    try { await animation.finished; } catch { return; }
    finally { sceneAnimations.delete(animation); }
    if (state === scene) place(actor, ...destination);
    animation.cancel();
  }

  async function runFinale(result) {
    const scene = state;
    state.done = state.scene = true;
    menu.disabled = true;
    stopInput();
    refreshAction();
    say(balikT("Hotovo. Vedoucí na mě čeká. {0}", result));
    waiter.classList.add('is-walking');
    await animateAlong(waiter, meetingPath());
    if (state !== scene) return;
    waiter.classList.remove('is-walking');
    say(balikT("Vedoucí mi za záskok podává tlačítko 3."));
    place(reward, managerHome[0], managerHome[1] - 10);
    reward.hidden = false;
    await animateAlong(reward, [[meeting[0], meeting[1] - 10]], 510);
    await new Promise(resolve => setTimeout(resolve, 320));
    if (state !== scene) return;
    reward.hidden = true;
    restaurantAudio.cue('click');
    revealLift();
    say(balikT("Mám tlačítko do hotelových pokojů. Jdu do výtahu."));
    await new Promise(resolve => setTimeout(resolve, reducedMotion.matches ? 0 : 360));
    if (state !== scene) return;
    restaurantAudio.cue('ding');
    [state.x, state.y] = meeting;
    drawCourier(0, 4);
    waiter.classList.add('is-walking');
    await animateAlong(waiter, [[49, 94]], 1100);
    if (state !== scene) return;
    waiter.classList.remove('is-walking');
    waiter.hidden = true;
    state.x = lift.x;
    state.y = lift.y;
    state.scene = false;
    state.boarded = true;
    menu.disabled = false;
    renderSelection();
    refreshAction();
    elevator.open();
  }

  function interact() {
    if (blocked() || action.disabled || !nearby) return;
    if (nearby === lift) {
      elevator.open();
      return;
    }
    state.started = true;
    const station = nearby === pass ? 'pass' : nearby === bar ? 'bar' : undefined;
    if (!station) {
      serve(tables.indexOf(nearby));
      return;
    }
    if (state.held) {
      carry(null);
      say(balikT("Objednávku můžeš vyzvednout znovu."));
      return;
    }
    const order = nextOrder(station);
    if (!order) return;
    state.selected = order.table;
    renderSelection();
    if (station === 'bar') {
      stopInput();
      pourGame.open(order);
      pourGame.updateTime(secondsUntil(order));
      return;
    }
    carry(order);
    restaurantAudio.cue('click');
    say(balikT("{0} patří ke stolu {1}.", order.item.name, order.table + 1));
  }

  function refreshAction() {
    if (state.failed) {
      action.disabled = true;
      return;
    }
    if (state.scene) {
      action.disabled = true;
      actionName.textContent = balikT("Chvilku");
      actionSpot.textContent = balikT("Vedoucí restaurace");
      return;
    }
    const choices = state.done ? [lift] : [pass, bar, ...tables];
    let closest;
    let limit = Infinity;
    for (const spot of choices) {
      let x = spot.x;
      let y = spot.y;
      if (spot.bounds) {
        const [left, right, top, bottom] = spot.bounds;
        x = Math.min(right, Math.max(left, state.x));
        y = Math.min(bottom, Math.max(top, state.y));
      }
      const distance = Math.hypot((x - state.x) * 1.5, y - state.y);
      if (distance >= (spot.bounds ? tableReach : 8.4)) continue;
      if (spot === tables[state.held?.table]) {
        closest = spot;
        break;
      }
      if (distance < limit) {
        closest = spot;
        limit = distance;
      }
    }
    nearby = closest;
    let caption = balikT("Akce");
    if (nearby === lift) caption = balikT("Nastoupit");
    else if (nearby === pass) caption = state.held ? balikT("Odložit") : nextOrder('pass') ? balikT("Vzít jídlo") : balikT("Bez jídel");
    else if (nearby === bar) caption = state.held ? balikT("Odložit") : nextOrder('bar') ? balikT("Připravit drink") : balikT("Bez drinků");
    else if (nearby) caption = balikT("Obsloužit");
    const name = nearby?.name ?? (state.done ? balikT("Přistup k výtahu") : balikT("Přistup ke stanovišti"));
    if (actionName.textContent !== caption) actionName.textContent = caption;
    actionName.classList.toggle('balik-forward', nearby === lift);
    if (actionSpot.textContent !== name) actionSpot.textContent = name;
    action.disabled = !nearby || caption === balikT("Bez jídel") || caption === balikT("Bez drinků");
  }

  function blocked() {
    return state.scene || state.failed || document.hidden || pourGame.isOpen() || Boolean(find('dialog[open]'));
  }

  function nearestAngle(dx, dy) { return (Math.round(Math.atan2(dx, -dy) / turn) + 8) % 8; }

  function showStick(direction, dx = 0, dy = 0) {
    stick.style.setProperty('--stick-x', `${dx}px`);
    stick.style.setProperty('--stick-y', `${dy}px`);
    marks.forEach((mark, index) => mark.classList.toggle('is-active', index === direction));
  }

  function slide(event) {
    if (event.pointerId !== pointer) return;
    const rect = stick.getBoundingClientRect();
    const dx = event.clientX - rect.left - rect.width / 2;
    const dy = event.clientY - rect.top - rect.height / 2;
    const distance = Math.hypot(dx, dy);
    touchDirection = distance < 7 ? -1 : nearestAngle(dx, dy);
    const reach = Math.min(1, rect.width * .25 / Math.max(distance, 1));
    showStick(touchDirection, touchDirection < 0 ? 0 : dx * reach, touchDirection < 0 ? 0 : dy * reach);
  }

  function stopInput() {
    const id = pointer;
    pointer = null;
    touchDirection = -1;
    keys.clear();
    showStick(-1);
    if (id !== null && stick.hasPointerCapture(id)) stick.releasePointerCapture(id);
  }

  stick.addEventListener('pointerdown', event => {
    if (blocked() || pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    stick.setPointerCapture(pointer);
    slide(event);
  });
  stick.addEventListener('pointermove', slide);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stick.addEventListener(type, event => { if (event.pointerId === pointer) stopInput(); });
  }
  for (const element of [stick, board]) {
    element.addEventListener('contextmenu', event => event.preventDefault());
  }

  function key(event) { return event.key.length === 1 ? event.key.toLowerCase() : event.key; }

  document.addEventListener('keydown', event => {
    if (blocked() || event.ctrlKey || event.metaKey || event.altKey) return;
    const name = key(event);
    if (walkKeys.includes(name)) {
      event.preventDefault();
      keys.add(name);
    } else if (name === 'e' && !event.repeat) {
      event.preventDefault();
      interact();
    }
  });
  document.addEventListener('keyup', event => keys.delete(key(event)));
  document.addEventListener('visibilitychange', () => {
    time = undefined;
    if (document.hidden) stopInput();
  });
  window.addEventListener('blur', stopInput);
  window.addEventListener('pagehide', stopInput);
  menu.addEventListener('click', stopInput);
  action.addEventListener('click', interact);

  function direction() {
    if (touchDirection >= 0) return touchDirection;
    const [north, east, south, west] = walkKeys.slice(0, 4).map((name, index) => keys.has(name) || keys.has(walkKeys[index + 4]));
    const dx = Number(east) - Number(west);
    const dy = Number(south) - Number(north);
    return dx || dy ? nearestAngle(dx, dy) : -1;
  }

  function furnitureAt(x, y) {
    return furniture.find(spot =>
      ((x - spot.x) / spot.radiusX) ** 2 + ((y - spot.y) / spot.radiusY) ** 2 < 1);
  }

  function walkable(x, y) {
    return x >= aisle.left && x <= aisle.right && y >= aisle.top && y <= aisle.bottom && !furnitureAt(x, y);
  }

  function moveCourier(dx, dy) {
    const x = Math.max(aisle.left, Math.min(aisle.right, state.x + dx));
    const y = Math.max(aisle.top, Math.min(aisle.bottom, state.y + dy));
    const obstacle = furnitureAt(x, y);
    if (!obstacle) {
      state.x = x;
      state.y = y;
      return;
    }

    // Remove only the movement into the table, leaving the tangent free.
    const normalX = (state.x - obstacle.x) / (1.5 * obstacle.radiusX ** 2);
    const normalY = (state.y - obstacle.y) / obstacle.radiusY ** 2;
    const into = ((x - state.x) * 1.5 * normalX + (y - state.y) * normalY) /
      (normalX ** 2 + normalY ** 2);
    if (into < 0) {
      const slideX = x - normalX * into / 1.5;
      const slideY = y - normalY * into;
      if (walkable(slideX, slideY)) {
        state.x = slideX;
        state.y = slideY;
        return;
      }
    }
    if (walkable(x, state.y)) state.x = x;
    if (walkable(state.x, y)) state.y = y;
  }

  function drawCourier(delta, moving) {
    if (moving >= 0) {
      const angle = moving * turn;
      const oldX = state.x;
      const oldY = state.y;
      moveCourier(Math.sin(angle) * 30 * delta, -Math.cos(angle) * 45 * delta);
      const travelledX = (state.x - oldX) * 1.5;
      const travelledY = state.y - oldY;
      const distance = Math.hypot(travelledX, travelledY);
      if (distance > .01) {
        state.step += distance * 12 / 45;
        state.facing = nearestAngle(travelledX, travelledY);
      } else {
        state.step = 0;
        state.facing = moving;
      }
    } else state.step = 0;
    waiter.toggleAttribute('data-west', state.facing >= 5);
    sprite.style.backgroundPosition = `${Math.floor(state.step) % 8 * 100 / 7}% ${directionRows[state.facing] * 100 / 7}%`;
    place(waiter, state.x, state.y);
  }

  function update(timestamp) {
    const elapsed = time === undefined ? 0 : (timestamp - time) / 1000;
    time = timestamp;
    const canMove = !blocked();
    if (canMove) {
      const moving = state.boarded ? -1 : direction();
      if (moving >= 0 && !state.done) state.started = true;
      drawCourier(Math.min(.047, elapsed), moving);
      refreshAction();
    }
    if (state.started && !state.done && (canMove || (pourGame.isOpen() && !document.hidden))) {
      state.elapsed += elapsed;
      const expired = replaceExpiredOrders();
      const opened = !state.failed && openOrder();
      if (expired || opened) renderTickets();
      else updateTimers();
    }
    requestAnimationFrame(update);
  }

  function reset(resume = false) {
    for (const animation of sceneAnimations) animation.cancel();
    sceneAnimations.clear();
    stopInput();
    pourGame.close();
    if (failureDialog.open) failureDialog.close();
    elevator.reset();
    liftFacade.hidden = liftDoors.hidden = liftSign.hidden = reward.hidden = true;
    liftDoors.classList.remove('is-open');
    waiter.classList.remove('is-walking');
    waiter.hidden = managerActor.hidden = menu.disabled = false;
    place(managerActor, ...managerHome);
    state = {x: 38, y: 57.6, facing: 0, step: 0, elapsed: 0, held: null, orders: [], selected: 0,
      served: 0, missed: 0, nextOpen: 0, started: false, done: false, scene: false, boarded: false, failed: false};
    const checkpoint = resume ? balikProgress.checkpoint('2') : 'playing';
    if (checkpoint === 'carrying' || checkpoint === 'installed') {
      state.x = lift.x;
      state.y = lift.y;
      state.served = total;
      state.orders = tables.map(() => null);
      state.done = true;
      revealLift();
      say(checkpoint === 'carrying' ? balikT("Mám od vedoucího tlačítko 3. Zacvaknu ho ve výtahu.") : balikT("Hosté jsou obsloužení. Můžu zpátky do výtahu."));
    } else {
      state.orders = tables.map((_, index) => orderFor(index, 0, index * 5.5));
      openOrder();
      say(balikT("Číšník chybí. Vedoucí mi za obsluhu pěti stolů slíbil tlačítko 3. Čas běží od prvního pohybu."));
    }
    renderLives();
    renderTickets();
    carry(null);
    drawCourier(0, -1);
  }

  find('#reset').addEventListener('click', () => reset());
  failureDialog.addEventListener('cancel', event => event.preventDefault());
  find('#retry-shift').addEventListener('click', () => reset());
  reset(true);
  requestAnimationFrame(update);
})();
