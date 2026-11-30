'use strict';

const officeBubbles = (() => {
  const width = 432;
  const radius = 20;
  const spacing = 44;
  const rowHeight = spacing * Math.sqrt(3) / 2;
  const left = 40;
  const right = width - left;
  const ceiling = 40;
  const layouts = [
    ['AABCBCDDG', 'AABBCCDD', 'EFAABBGDF', 'EFFCGGFF', 'EE.CG.FFA', '.G.CB.BA', '.GGCB.BAA'],
    ['DDAACBBGG', 'DAEFFBGG', 'D.EEFFBBG', 'CEE.DFB.', 'CCE.D.FFA', 'C...DDFA', 'GG..ADFAA'],
    ['CCBBAAFDD', 'CBBEAGFD', 'CCDEEGGFF', '.DDGGFFB', 'A.DD.EEBB', 'A..CA.EB', 'AA.CAA...']
  ];
  const colors = 'ABCDEFG';
  const id = (row, col) => row + ':' + col;
  const offset = (row, phase) => (row + phase) & 1;
  const columnCount = (row, phase) => 9 - offset(row, phase);
  const point = ({row, col}, phase) => ({
    x: left + spacing * (col + offset(row, phase) / 2),
    y: ceiling + rowHeight * row
  });

  function neighbors({row, col}, phase) {
    const shift = offset(row, phase);
    return [[row, col - 1], [row, col + 1],
      [row - 1, col + shift - 1], [row - 1, col + shift],
      [row + 1, col + shift - 1], [row + 1, col + shift]]
      .filter(([r, c]) => r >= 0 && c >= 0 && c < columnCount(r, phase))
      .map(([r, c]) => ({row: r, col: c}));
  }

  function start(random = Math.random) {
    const layout = layouts[Math.floor(random() * layouts.length)];
    const shift = Math.floor(random() * colors.length);
    const board = new Map();
    for (const [row, line] of layout.entries()) {
      for (const [col, mark] of Array.from(line).entries()) {
        if (mark !== '.') board.set(id(row, col), {row, col, color: colors[(colors.indexOf(mark) + shift) % colors.length]});
      }
    }
    return board;
  }

  function trace(board, phase, angle, launcherY) {
    const obstacles = Array.from(board.values(), cell => ({cell, ...point(cell, phase)}));
    let x = width / 2;
    let y = launcherY;
    let dx = Math.sin(angle) * 3;
    const dy = -Math.cos(angle) * 3;
    const path = [{x, y}];
    let hits = [];
    while (y > ceiling && !hits.length) {
      x += dx;
      y += dy;
      if (x < left || x > right) {
        x = x < left ? 2 * left - x : 2 * right - x;
        dx = -dx;
      }
      path.push({x, y});
      hits = obstacles.filter(spot => (spot.x - x) ** 2 + (spot.y - y) ** 2 <= (radius * 2) ** 2);
    }
    const slots = hits.length ? hits.flatMap(hit => neighbors(hit.cell, phase))
      : Array.from({length: columnCount(0, phase)}, (_, col) => ({row: 0, col}));
    let slot;
    let nearest = Infinity;
    for (const candidate of slots) {
      if (board.has(id(candidate.row, candidate.col))) continue;
      const spot = point(candidate, phase);
      const distance = (spot.x - x) ** 2 + (spot.y - y) ** 2;
      if (distance < nearest) {
        nearest = distance;
        slot = candidate;
      }
    }
    return {path, slot};
  }

  function connected(board, phase, initial, accept) {
    const found = new Set();
    const pending = [...initial];
    while (pending.length) {
      const cell = pending.pop();
      const key = id(cell.row, cell.col);
      if (found.has(key)) continue;
      found.add(key);
      for (const neighbor of neighbors(cell, phase)) {
        const next = board.get(id(neighbor.row, neighbor.col));
        if (next && accept(next)) pending.push(next);
      }
    }
    return found;
  }

  function settle(board, phase, slot, color) {
    const cell = {...slot, color};
    board.set(id(cell.row, cell.col), cell);
    const matching = connected(board, phase, [cell], other => other.color === color);
    if (matching.size < 3) return {popped: [], dropped: []};
    const popped = Array.from(matching, key => board.get(key));
    for (const key of matching) board.delete(key);
    const anchored = connected(board, phase, [...board.values()].filter(other => other.row === 0), () => true);
    const dropped = [];
    for (const [key, other] of board) {
      if (anchored.has(key)) continue;
      dropped.push(other);
      board.delete(key);
    }
    return {popped, dropped};
  }

  function lower(board, phase, random = Math.random) {
    const available = [...new Set(Array.from(board.values(), cell => cell.color))];
    const cells = [...board.values()];
    board.clear();
    for (const cell of cells) {
      const shifted = {...cell, row: cell.row + 1};
      board.set(id(shifted.row, shifted.col), shifted);
    }
    const next = 1 - phase;
    const start = Math.floor(random() * available.length);
    for (let col = 0; col < columnCount(0, next); col++) {
      board.set(id(0, col), {row: 0, col, color: available[(start + Math.floor(col / 3)) % available.length]});
    }
    return next;
  }

  return {width, radius, left, right, ceiling, point, start, trace, settle, lower};
})();
