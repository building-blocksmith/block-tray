/* The mat is an unmarked grid. A lifted piece follows the pointer until it is dropped. */
const canvas = document.querySelector('#board');
const ctx = canvas.getContext('2d');
const status = document.querySelector('#status');
const soundButton = document.querySelector('#sound');
const blockTap = document.querySelector('#block-tap');
const table = document.querySelector('.play-table');
const modeSwitch = document.querySelector('#play-mode');
const levelSwitch = document.querySelector('#level');
const controls = document.querySelector('.play-controls');
const equation = document.querySelector('#goal-equation');
const goalButton = document.querySelector('#goal-action');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const cubeDepth = 0.19;
// The mat's room above its top row, as a share of a block: the cube's top face and a frame's rail.
const matRoom = cubeDepth + 0.12;
const frameClearance = 0.04;
const fiveRoom = 0.26;
const rowGapShare = 0.24;
// The frame is a slightly darker wood than the maple blocks, so it reads as its own piece.
const frameWood = { edge: '#6c4a31', body: '#a37551', face: '#b3855b', shine: '#d2a77c' };
// The tray is a dark walnut, so it reads apart from the medium-wood frames and the maple blocks.
const trayWood = {
  outer: ['#7a5239', '#5c3b27', '#432a1b'], grain: ['#d9b58a2e', '#1f120a40'],
  well: ['#3b2518', '#4f3322', '#573927'], wellEdge: '#24150d99',
  slot: '#1a0f0830', slotEdge: '#c99c6f26', shadow: '#3a271b70',
};

// Goal Play problems, in order: [first number, second number, first number starts on the mat].
// The + side of the switch runs the addition list and the − side the subtraction list; each keeps its own place.
// A first number on the mat is a joined row of up to five, with any extra blocks in a row beneath.
const additions = [
  // Add one to groups of one to four.
  [1, 1, true], [2, 1, true], [3, 1, true], [4, 1, true],
  // Add two. Empty-mat problems begin here.
  [1, 2, true], [2, 2, true], [2, 1, false], [3, 2, true], [4, 2, true], [3, 2, false],
  // Other totals, six through ten.
  [5, 1, true], [3, 3, true], [2, 4, false],
  [5, 2, true], [4, 3, false], [3, 4, true],
  [5, 3, true], [4, 4, false], [6, 2, true],
  [5, 4, true], [6, 3, false], [7, 2, true],
  [5, 5, true], [6, 4, false], [7, 3, true], [8, 2, false],
  // Zero.
  [3, 0, true], [4, 0, false], [0, 2, false], [0, 5, false], [0, 0, false],
].map(([start, other, onMat]) => ({ op: 'add', start, other, onMat }));

// Subtraction follows the same steps: the child takes blocks back to the tray until the answer is left.
// Empty-mat problems ask the child to build the first number, then take some away.
const subtractions = [
  // Take one away from two to five.
  [2, 1, true], [3, 1, true], [4, 1, true], [5, 1, true],
  // Take two away. Empty-mat problems begin here.
  [3, 2, true], [4, 2, true], [3, 1, false], [5, 2, true], [6, 2, true], [4, 2, false],
  // Other numbers, six through ten.
  [6, 1, true], [6, 3, true], [5, 3, false],
  [7, 2, true], [7, 3, false], [8, 3, true],
  [8, 5, true], [9, 4, false], [10, 5, true],
  [9, 3, true], [10, 4, false], [7, 5, true],
  [10, 2, true], [8, 6, false], [9, 5, true], [10, 7, false],
  // Zero.
  [4, 0, true], [6, 0, false], [3, 3, true], [5, 5, false], [0, 0, false],
].map(([start, other, onMat]) => ({ op: 'sub', start, other, onMat }));

// Mixed practice, for after both are familiar: small numbers first, then pairs that add an amount
// and take the same amount back, then mixed problems through ten, then zero.
const mixed = [
  // Small numbers, one and two.
  [2, 1, '+', true], [3, 1, '-', true], [3, 2, '+', true], [5, 2, '-', true], [4, 1, '+', false], [5, 1, '-', true],
  // Pairs: add an amount, then take the same amount back from the total.
  [4, 2, '+', true], [6, 2, '-', true], [5, 3, '+', true], [8, 3, '-', true], [6, 4, '+', false], [10, 4, '-', true],
  // Mixed, six through ten.
  [7, 2, '+', false], [9, 4, '-', true], [5, 5, '+', true], [8, 5, '-', false], [6, 3, '+', true], [7, 4, '-', false],
  [3, 4, '+', true], [10, 3, '-', true], [8, 2, '+', false], [9, 6, '-', true], [4, 5, '+', false], [10, 6, '-', false],
  // Zero.
  [6, 0, '-', true], [0, 3, '+', false], [7, 7, '-', true], [5, 0, '+', false], [9, 9, '-', false], [0, 0, '+', false],
].map(([start, other, op, onMat]) => ({ op: op === '+' ? 'add' : 'sub', start, other, onMat }));

// Numbers to 20, behind the 10 | 20 switch. A first number over ten starts on the mat as a full
// ten (two joined rows of five) with the rest beside it, or beneath it on narrow screens.
const additionsTo20 = [
  // Ten and some more.
  [10, 2, true], [10, 5, true], [10, 8, true], [4, 10, true], [10, 6, false], [7, 10, false],
  // A teen number and a few more.
  [11, 2, true], [13, 3, true], [12, 5, true], [14, 4, false], [15, 3, true], [16, 2, false],
  // Doubles.
  [6, 6, true], [7, 7, true], [8, 8, false], [9, 9, true],
  // Past ten: fill the ten first, then the rest.
  [9, 2, true], [9, 5, true], [8, 3, true], [8, 6, false], [7, 4, true], [7, 6, false],
  [6, 5, true], [9, 8, false], [5, 8, true], [6, 7, false],
  // Up to twenty.
  [11, 9, true], [15, 5, false], [13, 7, true],
  // Zero.
  [14, 0, true], [0, 17, false],
].map(([start, other, onMat]) => ({ op: 'add', start, other, onMat }));

const subtractionsTo20 = [
  // Take away the extra ones, back to ten.
  [12, 2, true], [15, 5, true], [18, 8, true], [13, 3, false], [17, 7, true], [19, 9, false],
  // Take away the ten.
  [14, 10, true], [16, 10, true], [11, 10, false], [20, 10, true],
  // A few from a teen number.
  [15, 2, true], [17, 4, true], [19, 6, false], [14, 3, true], [18, 5, false], [20, 5, true],
  // Halves of the doubles.
  [12, 6, true], [14, 7, true], [16, 8, false], [18, 9, true],
  // Past ten: the ones first, then some of the ten.
  [11, 2, true], [12, 3, true], [13, 5, false], [14, 6, true], [15, 7, false], [16, 9, true],
  [13, 8, false], [20, 13, false],
  // Zero.
  [16, 0, true], [17, 17, false], [20, 20, true],
].map(([start, other, onMat]) => ({ op: 'sub', start, other, onMat }));

const mixedTo20 = [
  // Ten and some more, then back.
  [10, 3, '+', true], [13, 3, '-', true], [10, 6, '+', true], [16, 10, '-', true], [4, 10, '+', false], [14, 4, '-', true],
  // Doubles and halves.
  [7, 7, '+', true], [14, 7, '-', true], [8, 8, '+', false], [16, 8, '-', true],
  // Past ten and back.
  [9, 3, '+', true], [12, 3, '-', true], [8, 5, '+', false], [13, 5, '-', true], [7, 6, '+', true], [13, 6, '-', false],
  // Mixed, up to twenty.
  [12, 6, '+', true], [18, 4, '-', false], [11, 7, '+', false], [17, 9, '-', true], [6, 9, '+', true],
  [15, 8, '-', false], [13, 7, '+', true], [20, 6, '-', true], [5, 9, '+', false], [19, 11, '-', false],
  // Zero.
  [18, 0, '-', true], [0, 12, '+', false], [15, 15, '-', true], [20, 0, '+', false],
].map(([start, other, op, onMat]) => ({ op: op === '+' ? 'add' : 'sub', start, other, onMat }));

// Each operation and level keeps its own place, as in "add-10" or "sub-20".
const problemSets = {
  'add-10': additions, 'sub-10': subtractions, 'mix-10': mixed,
  'add-20': additionsTo20, 'sub-20': subtractionsTo20, 'mix-20': mixedTo20,
};
const problemPlaces = Object.fromEntries(Object.keys(problemSets).map(name => [name, 0]));
let level = 10;
const listName = () => `${operation}-${level}`;
let operation = 'add';
let problems = additions;
let problemIndex = 0;
let goal = problems[0];
const sign = op => (op === 'add' ? '+' : '\u2212');
const answerOf = ({ op, start, other }) => (op === 'add' ? start + other : start - other);
const spoken = ({ op, start, other }) => `${start} ${op === 'add' ? 'plus' : 'minus'} ${other}`;
let state = BlockBoard.create();
let mode = 'free';
let freeState = null;
let solved = false;
let layout;
let backdrop;
let tiles;
let mapleCube;
let stackTiles;
const joinTextures = {};
let drag = null;
let keyboardBlock = null;
let keyboardDrag = null;
let requestedFrame = 0;
let soundEnabled = true;
let audio;
let audioResume;
let soundRevision = 0;
let contactRequest = 0;
let mediaReady = false;
const soundBuffers = new Map();
const frameBirth = new Map();
const fadingFrames = [];
const clickTimers = new Map();

// --- Saved place ---
// The device remembers the open side and level, where each problem list is up to, and the
// Free Play board, so the app reopens where the child left off. A problem reopens from its start.
// Safari and the Home Screen app keep separate copies.
const STORE = 'block-tray-progress';
let startSaved = false;

function validBoard(board) {
  if (!board || !Array.isArray(board.blocks) || board.blocks.length !== 20 || !Number.isInteger(board.nextFrame)) return false;
  const ids = new Set();
  const slots = new Set();
  const cells = new Set();
  for (const block of board.blocks) {
    const { id, x, y, frame, slot } = block;
    if (!Number.isInteger(id) || id < 0 || id > 19 || ids.has(id)) return false;
    ids.add(id);
    if (frame !== null && (!Number.isInteger(frame) || frame < 1 || frame >= board.nextFrame)) return false;
    if (x === null) {
      if (y !== null || frame !== null || !Number.isInteger(slot) || slot < 0 || slot > 19 || slots.has(slot)) return false;
      slots.add(slot);
    } else {
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || slot !== null || cells.has(x + ',' + y)) return false;
      cells.add(x + ',' + y);
    }
  }
  return true;
}

function saveProgress() {
  try {
    const free = mode === 'free' ? state : freeState;
    localStorage.setItem(STORE, JSON.stringify({ version: 1, mode, operation, level, places: problemPlaces, free }));
  } catch {
    // Private browsing can refuse storage. The app still works for this visit.
  }
}

function loadProgress() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(STORE) || 'null');
  } catch {
    return;
  }
  if (!saved || saved.version !== 1) return;
  for (const name of Object.keys(problemPlaces)) {
    const place = saved.places?.[name];
    if (Number.isInteger(place) && place >= 0 && place < problemSets[name].length) problemPlaces[name] = place;
  }
  if (['add', 'sub', 'mix'].includes(saved.operation)) operation = saved.operation;
  if (saved.level === 10 || saved.level === 20) level = saved.level;
  const free = validBoard(saved.free) ? saved.free : null;
  if (saved.mode === 'goal') {
    mode = 'goal';
    freeState = free || BlockBoard.create();
    problems = problemSets[listName()];
    problemIndex = problemPlaces[listName()];
    goal = problems[problemIndex];
    // The problem is set out once the first layout knows the mat's size.
    startSaved = true;
  } else if (free) {
    state = free;
  }
}
loadProgress();

const woodImpacts = {
  contact: {
    length: 0.12, filter: 0.44, burst: 0.48, decay: 0.006, peak: 0.34, seed: 27,
    resonances: [[530, 0.18, 0.021], [940, 0.25, 0.014], [1580, 0.29, 0.008], [2470, 0.16, 0.005]],
  },
  frame: {
    length: 0.14, filter: 0.11, burst: 0.17, decay: 0.0048, peak: 0.14, seed: 61,
    resonances: [[286, 0.28, 0.022], [475, 0.22, 0.015], [861, 0.11, 0.009], [1370, 0.06, 0.004]],
  },
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const boardBlocks = () => state.blocks.filter(BlockBoard.onMat);
const trayBlocks = () => state.blocks.filter(block => !BlockBoard.onMat(block)).sort((a, b) => a.slot - b.slot);
const onMatText = count => count + (count === 1 ? ' block' : ' blocks') + ' on the mat.';

function rectangle(g, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function gradient(g, x, y, endX, endY, colors) {
  const fill = g.createLinearGradient(x, y, endX, endY);
  colors.forEach(([stop, color]) => fill.addColorStop(stop, color));
  return fill;
}

function woodGrain(g, width, height, seed, density, colors = ['#fcf3db65', '#77513724']) {
  let randomState = seed;
  function random() {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 4294967296;
  }
  for (let line = 0; line < density; line += 1) {
    const y = random() * (height + 12) - 6;
    const drift = (random() - 0.5) * 6;
    const start = random() * width * 0.45;
    const end = start + width * (0.12 + random() * 0.86);
    g.strokeStyle = line % 3 === 0 ? colors[0] : colors[1];
    g.lineWidth = 0.35 + random() * 0.52;
    g.beginPath();
    g.moveTo(start, y);
    g.bezierCurveTo(start + (end - start) * 0.29, y + drift, end - (end - start) * 0.3, y - drift, end, y + drift / 2);
    g.stroke();
  }
}

// Older iPads cap the memory all canvases may use, and Safari frees a dropped canvas only when it
// gets around to it. Zeroing a canvas the app no longer needs frees its memory at once.
function release(...layers) {
  for (const layer of layers.flat()) {
    const canvasLayer = layer?.layer || layer;
    if (canvasLayer) canvasLayer.width = canvasLayer.height = 0;
  }
}

function surface(w, h, scale) {
  const layer = document.createElement('canvas');
  layer.width = Math.ceil(w * scale);
  layer.height = Math.ceil(h * scale);
  layer.getContext('2d').scale(scale, scale);
  return layer;
}

function cubeTexture(image) {
  const layer = surface(330, 336, 1);
  const g = layer.getContext('2d');
  g.translate(-14, -13);
  // Clip stray background pixels while retaining the softly rounded silhouette.
  g.beginPath();
  g.moveTo(14, 88);
  g.quadraticCurveTo(14, 70, 32, 53);
  g.lineTo(73, 20);
  g.quadraticCurveTo(81, 12, 94, 13);
  g.lineTo(324, 19);
  g.quadraticCurveTo(341, 19, 342, 38);
  g.lineTo(342, 284);
  g.quadraticCurveTo(342, 291, 335, 298);
  g.lineTo(291, 344);
  g.quadraticCurveTo(286, 350, 274, 349);
  g.lineTo(32, 344);
  g.quadraticCurveTo(14, 344, 14, 329);
  g.closePath();
  g.clip();
  g.drawImage(image, 0, 0, 360, 360);
  return layer;
}

function cubeSeam(pitch) {
  return clamp(pitch * 0.014, 0.6, 1.1);
}

function stackTile(image, showTop, showRight) {
  const { pitch, scale } = layout;
  const depth = pitch * cubeDepth;
  const seam = cubeSeam(pitch);
  const face = pitch - seam;
  const layer = surface(pitch + depth, pitch + depth, scale);
  const g = layer.getContext('2d');
  const x = seam / 2;
  const y = depth + seam / 2;

  // Front faces share one grid. A neighbor hides the face they touch.
  if (showTop) {
    g.save();
    g.transform(face, 0, -depth, depth, x + depth, y - depth);
    g.fillStyle = '#e8c79e';
    g.fillRect(0, 0, 1, 1);
    g.drawImage(image, 112, 24, 158, 35, 0, 0, 1, 1);
    g.restore();
  }
  if (showRight) {
    g.save();
    g.transform(depth, -depth, 0, face, x + face, y);
    g.fillStyle = '#b38b64';
    g.fillRect(0, 0, 1, 1);
    g.drawImage(image, 302, 93, 32, 174, 0, 0, 1, 1);
    g.restore();
  }

  rectangle(g, x, y, face, face, clamp(pitch * 0.038, 1.25, 2.6));
  g.save();
  g.clip();
  // The wood faces are solid even if the source texture contains translucent pixels.
  g.fillStyle = '#d4ad81';
  g.fillRect(x, y, face, face);
  g.drawImage(image, 26, 97, 241, 232, x, y, face, face);
  g.restore();
  g.strokeStyle = gradient(g, x, y, x + face, y + face, [[0, '#fff4dbab'], [0.62, '#b38b6040'], [1, '#78503476']]);
  g.lineWidth = clamp(pitch * 0.014, 0.55, 0.95);
  rectangle(g, x + g.lineWidth / 2, y + g.lineWidth / 2, face - g.lineWidth, face - g.lineWidth, 1.5);
  g.stroke();
  return { layer, size: pitch + depth, depth };
}

function buildStackTiles() {
  if (!layout || !mapleCube) return;
  release(stackTiles || []);
  stackTiles = [
    stackTile(cubeImage, false, false),
    stackTile(cubeImage, true, false),
    stackTile(cubeImage, false, true),
    stackTile(cubeImage, true, true),
  ];
}

function blendJoinTexture(image, vertical) {
  const { naturalWidth: width, naturalHeight: height } = image;
  const layer = surface(width, height, 1);
  const g = layer.getContext('2d');
  g.drawImage(image, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = gradient(g, 0, 0, vertical ? width : 0, vertical ? 0 : height, [
    [0, '#0000'], [0.35, '#000'], [0.65, '#000'], [1, '#0000'],
  ]);
  g.fillRect(0, 0, width, height);
  g.fillStyle = gradient(g, 0, 0, vertical ? 0 : width, vertical ? height : 0, [
    [0, '#0000'], [0.065, '#000'], [0.935, '#000'], [1, '#0000'],
  ]);
  g.fillRect(0, 0, width, height);
  return layer;
}

// The mat is unbleached cotton canvas: a cream ground, a very faint tight weave, a few long
// threads in the weave and a stitched hem. It has no repeating dots, so it stays calm under the blocks.
function paintMat(g, w, h, inset) {
  g.fillStyle = gradient(g, 0, 0, w * 0.7, h, [[0, '#f5eee0'], [1, '#e9e0cd']]);
  g.fillRect(0, 0, w, h);

  const weave = surface(3, 3, 1);
  const thread = weave.getContext('2d');
  thread.fillStyle = '#7b6c4f';
  thread.fillRect(0, 2, 3, 1);
  thread.fillRect(2, 0, 1, 3);
  g.fillStyle = g.createPattern(weave, 'repeat');
  g.globalAlpha = 0.045;
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 1;

  let randomState = 41;
  const random = () => {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 4294967296;
  };
  const count = Math.round(w * h / 1800);
  for (let index = 0; index < count; index += 1) {
    const x = random() * w;
    const y = random() * h;
    const length = 8 + random() * 22;
    g.strokeStyle = index % 2 ? '#ffffff2a' : '#7b6c4f12';
    g.lineWidth = 0.6 + random() * 0.4;
    g.beginPath();
    g.moveTo(x, y);
    if (random() < 0.5) g.lineTo(x + (random() - 0.5) * 1.2, y + length);
    else g.lineTo(x + length, y + (random() - 0.5) * 1.2);
    g.stroke();
  }

  // The hem: a sewn line, with a light fold just inside it.
  rectangle(g, inset, inset, w - 2 * inset, h - 2 * inset, 15);
  g.lineWidth = 1;
  g.strokeStyle = '#8a7a5a4a';
  g.stroke();
  rectangle(g, inset + 4, inset + 4, w - 2 * inset - 8, h - 2 * inset - 8, 12);
  g.strokeStyle = '#ffffff55';
  g.stroke();
}

function paintBackdrop() {
  const { w, h, scale, inset, trayX, trayY, trayW, trayH } = layout;
  const layer = surface(w, h, scale);
  const g = layer.getContext('2d');
  paintMat(g, w, h, inset);

  const rim = Math.max(5, Math.round(layout.pitch * 0.11));
  g.save();
  g.shadowColor = trayWood.shadow;
  g.shadowBlur = 13;
  g.shadowOffsetY = 6;
  rectangle(g, trayX, trayY, trayW, trayH, 14);
  g.fillStyle = gradient(g, trayX, trayY, trayX + trayW * 0.12, trayY + trayH,
    trayWood.outer.map((color, index) => [[0, 0.42, 1][index], color]));
  g.fill();
  g.restore();

  g.save();
  rectangle(g, trayX, trayY, trayW, trayH, 14);
  g.clip();
  g.translate(trayX, trayY);
  woodGrain(g, trayW, trayH, 23, 95, trayWood.grain);
  g.restore();

  rectangle(g, trayX + rim, trayY + rim, trayW - 2 * rim, trayH - 2 * rim, 11);
  g.fillStyle = gradient(g, trayX, trayY + rim, trayX, trayY + trayH - rim,
    trayWood.well.map((color, index) => [[0, 0.15, 1][index], color]));
  g.fill();
  g.strokeStyle = trayWood.wellEdge;
  g.stroke();

  const { pitch } = layout;
  // A shallow hollow under each of the twenty spots, so an empty spot in a frame reads as empty.
  for (let slot = 0; slot < 20; slot += 1) {
    const { x, y } = traySpot(slot);
    rectangle(g, x + 3, y + 3, pitch - 6, pitch - 6, Math.max(4, pitch * 0.09));
    g.fillStyle = trayWood.slot;
    g.fill();
    g.strokeStyle = trayWood.slotEdge;
    g.stroke();
  }
  return layer;
}

function makeTile(index) {
  const side = layout.pitch;
  const layer = surface(side, side, layout.scale);
  const g = layer.getContext('2d');
  const gap = side * 0.027;
  const bevel = side * 0.095;
  const radius = side * 0.14;
  const body = side - gap * 2;
  const face = body - bevel;
  const [light, maple, endGrain, shadow] = [
    ['#f2dbb7', '#dfbd90', '#bd9068', '#936744'],
    ['#edd5b0', '#d6b58a', '#b38862', '#8a6345'],
    ['#f3dfbe', '#dfc19a', '#c49a72', '#9e7352'],
    ['#eed8b5', '#d4af82', '#b68b62', '#936b49'],
    ['#f1d9b2', '#dbb486', '#c1976e', '#956948'],
  ][index % 5];

  // The full grid cell stays square. An offset face gives the toy its visible depth.
  rectangle(g, gap, gap, body, body, radius);
  g.fillStyle = gradient(g, gap, gap + bevel, side * 0.8, side, [
    [0, light], [0.26, maple], [0.66, endGrain], [1, shadow],
  ]);
  g.fill();
  g.save();
  g.clip();
  g.globalAlpha = 0.48;
  woodGrain(g, side, side, 35 + index * 227, 23);
  g.restore();

  const x = gap + bevel * 0.16;
  const y = gap + bevel * 0.16;
  rectangle(g, x, y, face, face, radius * 0.84);
  g.fillStyle = gradient(g, x, y, x + face * 0.68, y + face, [
    [0, light], [0.47, maple], [0.9, maple], [1, endGrain],
  ]);
  g.fill();
  g.save();
  g.clip();
  g.translate(x, y);
  woodGrain(g, face, face, 17 + index * 101, 32);
  const shine = g.createRadialGradient(face * 0.24, face * 0.16, 0, face * 0.24, face * 0.16, face * 0.77);
  shine.addColorStop(0, '#fff1d53c');
  shine.addColorStop(1, '#fff1d500');
  g.fillStyle = shine;
  g.fillRect(0, 0, face, face);
  g.restore();

  // Light catches the top bevel and falls off toward the end grain.
  rectangle(g, x, y, face, face, radius * 0.84);
  g.strokeStyle = gradient(g, x, y, x + face, y + face, [[0, '#fff3dbba'], [0.67, '#fff3db20'], [1, '#8c5b3b62']]);
  g.lineWidth = Math.max(0.85, side * 0.019);
  g.stroke();
  return layer;
}

function measure() {
  const { width: w, height: h } = canvas.getBoundingClientRect();
  if (!w || !h) return;
  const scale = Math.min(devicePixelRatio || 1, 2);
  // The mat's hem line. Short landscape phones keep it close to the edge to save height.
  const inset = Math.round(clamp((h < 500 ? h : w) * 0.018, 7, 18));
  table.style.setProperty('--mat-inset', inset + 'px');
  // Two five-frames to a row on wider screens, one to a row on phones held upright.
  const trayColumns = w >= 630 ? 10 : 5;
  const framesPerRow = trayColumns / 5;
  const trayRows = 4 / framesPerRow;
  const frameGap = 10;
  const occupied = boardBlocks();
  const minX = occupied.length ? Math.min(...occupied.map(block => block.x)) : 0;
  const minY = occupied.length ? Math.min(...occupied.map(block => block.y)) : 0;
  const spanX = occupied.length ? Math.max(...occupied.map(block => block.x)) - minX + 1 : 0;
  const spanY = occupied.length ? Math.max(...occupied.map(block => block.y)) - minY + 1 : 0;
  const padding = inset + 12;
  const trayGap = 5;
  // Leave a clear band for the equation and buttons. The checkmark makes it taller in Goal Play.
  const top = controls.offsetTop + controls.offsetHeight + 8;
  table.style.setProperty('--board-top', top + 'px');
  const pitch = Math.floor(Math.min(
    68,
    (w - padding * 2 - 22 - frameGap * (framesPerRow - 1) - framesPerRow * 6) / (trayColumns + framesPerRow * (0.24 + cubeDepth + 0.02)),
    (w - padding * 2) / Math.max(5, spanX),
    (h - padding - top - 46) / (Math.max(4, spanY) + trayRows * (1 + fiveRoom) + (trayRows - 1) * rowGapShare),
  ));
  const trayStep = pitch + trayGap;
  // Each frame holds five joined cubes with a little room for its rails, and each row of frames
  // has extra room above it for the back rail.
  // The right margin also leaves room for the cubes' side faces.
  const frameMargin = Math.ceil(pitch * 0.12) + 3;
  const frameW = 5 * pitch + 2 * frameMargin + Math.ceil(pitch * cubeDepth);
  const rowGap = Math.max(trayGap, Math.round(pitch * rowGapShare));
  const trayW = framesPerRow * frameW + (framesPerRow - 1) * frameGap + 22;
  const trayTop = Math.round(pitch * fiveRoom);
  const trayH = trayRows * (pitch + trayTop) + (trayRows - 1) * rowGap + 22;
  const trayX = Math.round((w - trayW) / 2);
  const trayY = h - padding - trayH;
  const columns = Math.floor((w - padding * 2) / pitch);
  const room = trayY - top - 13;
  const rows = Math.floor(room / pitch);
  // Spare height goes first above the top row, up to the height of a cube's top face and a frame's
  // back rail, so blocks in the top row stay inside the mat's edge. It never costs a row.
  const lift = Math.min(Math.ceil(pitch * matRoom) + 3, room - rows * pitch);
  const boardX = Math.round((w - columns * pitch) / 2);
  const boardY = Math.round(top + lift + (room - rows * pitch - lift) / 2);

  if (occupied.length) {
    const dx = clamp(0, -minX, columns - minX - spanX);
    const dy = clamp(0, -minY, rows - minY - spanY);
    if (dx || dy) {
      for (const block of occupied) {
        block.x += dx;
        block.y += dy;
      }
    }
  }

  layout = { w, h, scale, inset, pitch, columns, rows, boardX, boardY,
    trayColumns, trayRows, framesPerRow, frameW, frameGap, frameMargin, rowGap, trayX, trayY, trayW, trayH, trayStep, trayTop,
    trayInnerX: trayX + 11, trayInnerY: trayY + 11 };
  table.style.setProperty('--tray-offset', h - trayY + 'px');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drag = null;
  keyboardDrag = null;
  fadingFrames.length = 0;
  release(backdrop, tiles || []);
  backdrop = paintBackdrop();
  tiles = Array.from({ length: 20 }, (_, index) => makeTile(index));
  buildStackTiles();
  placeThumb();
  renderSoon();
  if (startSaved) {
    startSaved = false;
    startGoal();
  }
}

// The tray's four five-frames: frames 0 and 1 share the top row on wider screens, one frame
// per row on phones. Spots 0 to 4 are frame 0, left to right, and so on.
function trayFrameOrigin(frame) {
  const { framesPerRow, frameW, frameGap, frameMargin, trayInnerX, trayInnerY, pitch, trayTop, rowGap } = layout;
  const row = Math.floor(frame / framesPerRow);
  return {
    x: trayInnerX + (frame % framesPerRow) * (frameW + frameGap) + frameMargin,
    y: trayInnerY + trayTop + row * (pitch + rowGap + trayTop),
  };
}

function traySpot(slot) {
  const origin = trayFrameOrigin(Math.floor(slot / 5));
  return { x: origin.x + (slot % 5) * layout.pitch, y: origin.y };
}

function tilePosition(block) {
  const { pitch, boardX, boardY } = layout;
  return BlockBoard.onMat(block)
    ? { x: boardX + pitch * block.x, y: boardY + pitch * block.y }
    : traySpot(block.slot);
}

// Draw a tray frame: the same wooden frame as a five on the mat, around five spots, with
// whichever cubes are in it joined inside.
function drawTrayFrame(frame, blocks) {
  const origin = trayFrameOrigin(frame);
  const cells = Array.from({ length: 5 }, (_, index) => ({ id: -1 - index, x: index, y: 0 }));
  const outline = { blocks: cells, visible: cells, alpha: 1, offX: origin.x - layout.boardX, offY: origin.y - layout.boardY };
  drawFrameBack(outline);
  drawMatTiles(blocks.map(block => ({ block, x: block.slot % 5, y: 0 })), origin);
  drawFrameFront(outline);
}

function frameGroups() {
  const groups = new Map();
  for (const block of boardBlocks()) {
    if (block.frame === null) continue;
    if (!groups.has(block.frame)) groups.set(block.frame, []);
    groups.get(block.frame).push(block);
  }
  return groups;
}

function drawTile(block, position, lifted = false, chosen = false, exposedFaces) {
  const { pitch } = layout;
  ctx.save();
  ctx.shadowColor = lifted ? '#6147306e' : '#53402f43';
  ctx.shadowBlur = lifted ? 11 : Math.max(1.5, pitch * 0.048);
  ctx.shadowOffsetX = lifted ? 2 : pitch * 0.018;
  ctx.shadowOffsetY = lifted ? 6 : pitch * 0.032;
  if (stackTiles && exposedFaces !== undefined) {
    const { layer, size, depth } = stackTiles[exposedFaces];
    if (!lifted) ctx.shadowBlur = Math.max(1, pitch * 0.025);
    ctx.drawImage(layer, position.x, position.y - depth, size, size);
  } else if (mapleCube) {
    const inset = Math.max(1, pitch * 0.018);
    const size = pitch - inset * 2;
    ctx.drawImage(mapleCube, position.x + inset, position.y + inset, size, size);
  } else {
    ctx.drawImage(tiles[block.id], position.x, position.y, pitch, pitch);
  }
  ctx.restore();
  if (chosen) {
    rectangle(ctx, position.x + 1, position.y + 1, pitch - 2, pitch - 2, 5);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#536346';
    ctx.stroke();
  }
}

function drawMatTiles(pieces, origin, lifted = false) {
  const { pitch } = layout;
  const occupied = new Set(pieces.map(({ x, y }) => x + ',' + y));
  pieces.sort((a, b) => b.y - a.y || a.x - b.x);
  for (const { block, x, y } of pieces) {
    const position = { x: origin.x + x * pitch, y: origin.y + y * pitch };
    const topExposed = occupied.has(x + ',' + (y - 1)) ? 0 : 1;
    const rightExposed = occupied.has((x + 1) + ',' + y) ? 0 : 2;
    drawTile(block, position, lifted, keyboardBlock === block.id, topExposed + rightExposed);
  }
  if (!stackTiles) return;

  // Crop strips from the joined reference, with feathered edges over the front faces.
  const width = clamp(pitch * 0.115, 3.6, 7);
  const half = width / 2;
  for (const { x, y } of pieces) {
    const left = origin.x + x * pitch;
    const top = origin.y + y * pitch;
    if (joinTextures.side && occupied.has((x + 1) + ',' + y)) {
      ctx.drawImage(joinTextures.side, left + pitch - half, top + 0.75, width, pitch - 1.5);
    }
    if (joinTextures.stack && occupied.has(x + ',' + (y + 1))) {
      ctx.drawImage(joinTextures.stack, left + 0.75, top + pitch - half, pitch - 1.5, width);
    }
  }
  drawGrooves(pieces, occupied, origin);
}

// Cut a groove at each shared edge so every cube can be counted at a glance.
function drawGrooves(pieces, occupied, origin) {
  const { pitch } = layout;
  const depth = pitch * cubeDepth;
  const has = (x, y) => occupied.has(x + ',' + y);
  const trim = cubeSeam(pitch) / 2 + 0.7;
  const front = [];
  const receding = [];
  for (const { x, y } of pieces) {
    const left = origin.x + x * pitch;
    const top = origin.y + y * pitch;
    const right = left + pitch;
    const bottom = top + pitch;
    if (has(x + 1, y)) {
      const ends = has(x, y + 1) && has(x + 1, y + 1) ? 0 : trim;
      front.push([right, top, right, bottom - ends, 1, 0]);
      if (!has(x, y - 1) && !has(x + 1, y - 1)) receding.push([right, top, right + depth, top - depth, 1, 0]);
    }
    if (has(x, y + 1)) {
      const ends = has(x - 1, y) && has(x - 1, y + 1) ? 0 : trim;
      front.push([left + ends, bottom, right, bottom, 0, 1]);
      if (!has(x + 1, y) && !has(x + 1, y + 1)) receding.push([right, bottom, right + depth, bottom - depth, 0, 1]);
    }
  }

  const groove = clamp(pitch * 0.062, 2.2, 4.4);
  // Ends stay parallel to the cube's edges, so a groove never passes the silhouette.
  function cut(lines, width, color, shift) {
    ctx.fillStyle = color;
    for (const [x1, y1, x2, y2, dx, dy] of lines) {
      ctx.beginPath();
      const near = shift - width / 2;
      const far = shift + width / 2;
      ctx.moveTo(x1 + dx * near, y1 + dy * near);
      ctx.lineTo(x2 + dx * near, y2 + dy * near);
      ctx.lineTo(x2 + dx * far, y2 + dy * far);
      ctx.lineTo(x1 + dx * far, y1 + dy * far);
      ctx.fill();
    }
  }
  ctx.save();
  for (const lines of [receding, front]) {
    // Light catches the far lip, the near lip rolls into shade, and the center is deepest.
    cut(lines, groove * 0.5, '#fbe6c4b8', groove * 0.72);
    cut(lines, groove * 0.6, '#8a5c3a66', -groove * 0.62);
    cut(lines, groove, '#80543a', 0);
    cut(lines, groove * 0.45, '#573621', -groove * 0.1);
  }
  ctx.restore();
}

function frameSegments(blocks) {
  return BlockBoard.frameEdges(blocks, stackTiles ? cubeDepth : 0, frameClearance);
}

function frontFrameSegments(blocks) {
  const cells = new Set(blocks.map(({ x, y }) => x + ',' + y));
  return blocks.flatMap(({ x, y }) => {
    const sides = [];
    if (!cells.has(x + ',' + (y - 1))) sides.push([x, y, x + 1, y]);
    if (!cells.has((x + 1) + ',' + y)) sides.push([x + 1, y, x + 1, y + 1]);
    if (!cells.has(x + ',' + (y + 1))) sides.push([x + 1, y + 1, x, y + 1]);
    if (!cells.has((x - 1) + ',' + y)) sides.push([x, y + 1, x, y]);
    return sides;
  });
}

function frameOccluders(blocks, pieces) {
  const { boardX, boardY, pitch } = layout;
  const members = new Set(blocks.map(block => block.id));
  const occupied = new Set(pieces.map(({ x, y }) => x + ',' + y));
  const depth = stackTiles ? pitch * cubeDepth : 0;
  const inset = cubeSeam(pitch) / 2;
  const covered = [];
  for (const { block, x, y } of pieces) {
    if (members.has(block.id) || !blocks.some(member =>
      Math.abs(member.x - x) <= 1 && Math.abs(member.y - y) <= 1)) continue;
    const left = boardX + x * pitch + inset;
    const top = boardY + y * pitch + inset;
    const right = left + pitch - 2 * inset;
    const bottom = top + pitch - 2 * inset;
    covered.push([[left, top], [right, top], [right, bottom], [left, bottom]]);
    if (depth && !occupied.has(x + ',' + (y - 1))) {
      covered.push([[left, top], [left + depth, top - depth], [right + depth, top - depth], [right, top]]);
    }
    if (depth && !occupied.has((x + 1) + ',' + y)) {
      covered.push([[right, top], [right + depth, top - depth], [right + depth, bottom - depth], [right, bottom]]);
    }
  }
  return covered;
}

function pointOnFace(point, face) {
  return face.every(([x, y], index) => {
    const [nx, ny] = face[(index + 1) % face.length];
    return (nx - x) * (point.y - y) - (ny - y) * (point.x - x) >= 0;
  });
}

function framePath(segments, offX = 0, offY = 0) {
  const { boardX, boardY, pitch } = layout;
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of segments) {
    ctx.moveTo(boardX + x1 * pitch + offX, boardY + y1 * pitch + offY);
    ctx.lineTo(boardX + x2 * pitch + offX, boardY + y2 * pitch + offY);
  }
}

function drawFrameBack({ blocks, alpha, offX, offY }) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  const { pitch } = layout;
  const width = Math.max(4.8, pitch * 0.115);
  const segments = frameSegments(blocks);
  const bevel = Math.max(0.45, pitch * 0.012);
  framePath(segments, offX, offY + bevel);
  ctx.lineWidth = width + 1.2;
  ctx.strokeStyle = frameWood.edge;
  ctx.stroke();
  framePath(segments, offX, offY);
  ctx.lineWidth = width - 1.1;
  ctx.strokeStyle = frameWood.body;
  ctx.stroke();
  framePath(segments, offX, offY - bevel);
  ctx.lineWidth = Math.max(0.8, width * 0.17);
  ctx.strokeStyle = frameWood.shine;
  ctx.stroke();
  ctx.restore();
}

function drawFrameFront({ blocks, visible, alpha, offX, offY }) {
  if (!visible.length) return;
  const { boardX, boardY, pitch } = layout;
  const inset = cubeSeam(pitch) / 2 + 0.5;
  const memberCells = new Set(visible.map(({ x, y }) => x + ',' + y));
  const width = clamp(pitch * 0.105, 3.4, 6.5) * 2;
  const segments = frontFrameSegments(blocks);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';

  // Only the five member cells can receive this lip, even at a shared edge.
  ctx.beginPath();
  for (const { x, y } of visible) {
    const left = memberCells.has((x - 1) + ',' + y) ? 0 : inset;
    const right = memberCells.has((x + 1) + ',' + y) ? 0 : inset;
    const top = memberCells.has(x + ',' + (y - 1)) ? 0 : inset;
    const bottom = memberCells.has(x + ',' + (y + 1)) ? 0 : inset;
    ctx.rect(boardX + x * pitch + offX + left, boardY + y * pitch + offY + top,
      pitch - left - right, pitch - top - bottom);
  }
  ctx.clip();

  framePath(segments, offX, offY);
  ctx.lineWidth = width;
  ctx.strokeStyle = frameWood.edge;
  ctx.stroke();
  ctx.lineWidth = width - 1.6;
  ctx.strokeStyle = frameWood.body;
  ctx.stroke();
  ctx.lineWidth = width - 4;
  ctx.strokeStyle = frameWood.face;
  ctx.stroke();
  ctx.restore();
}

function renderSoon() {
  if (!requestedFrame) requestedFrame = requestAnimationFrame(render);
}

function render(now) {
  requestedFrame = 0;
  if (!layout) return;
  const { w, h, pitch, boardX, boardY } = layout;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(backdrop, 0, 0, w, h);
  const active = drag?.lifted ? drag : keyboardDrag;
  const selected = active?.selected;
  const resting = trayBlocks().filter(block => !selected?.has(block.id));
  for (let frame = 0; frame < 4; frame += 1) {
    drawTrayFrame(frame, resting.filter(block => Math.floor(block.slot / 5) === frame));
  }
  const chosen = resting.find(block => block.id === keyboardBlock);
  if (chosen) {
    const { x, y } = traySpot(chosen.slot);
    rectangle(ctx, x + 1, y + 1, pitch - 2, pitch - 2, 5);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#536346';
    ctx.stroke();
  }

  const pieces = boardBlocks()
    .filter(block => !selected?.has(block.id))
    .map(block => ({ block, x: block.x, y: block.y }));
  if (active?.snap) {
    for (const block of active.blocks) pieces.push({ block, ...active.snap.get(block.id) });
  }
  const snappedAnchor = active?.snap?.get(active.anchor.id);
  // Only a five that is framed on the mat carries its frame. A five from the tray is framed when it lands.
  const liftedFrame = active?.blocks.length === 5
    && active.blocks.every(block => block.frame !== null && block.frame === active.blocks[0].frame);
  const positions = new Map(pieces.map(piece => [piece.block.id, piece]));
  const frames = [];
  function addFrame(blocks, alpha, dx = 0, dy = 0) {
    const visible = blocks.filter(block => {
      const piece = positions.get(block.id);
      return piece?.x === block.x + dx && piece?.y === block.y + dy;
    });
    frames.push({ blocks, visible, alpha, offX: dx * pitch, offY: dy * pitch });
  }

  let animating = false;
  const duration = reduceMotion.matches ? 1 : 580;
  for (const [frame, blocks] of frameGroups()) {
    if (blocks.length === selected?.size && blocks.every(block => selected.has(block.id))) continue;
    const elapsed = now - (frameBirth.get(frame) ?? now - duration);
    const t = clamp(elapsed / duration, 0, 1);
    if (t < 1) animating = true;
    addFrame(blocks, t * t * (3 - 2 * t));
  }
  for (let index = fadingFrames.length - 1; index >= 0; index -= 1) {
    const item = fadingFrames[index];
    const t = clamp((now - item.start) / (reduceMotion.matches ? 1 : 320), 0, 1);
    if (t === 1) {
      fadingFrames.splice(index, 1);
    } else {
      addFrame(item.blocks, item.alpha * (1 - t));
      animating = true;
    }
  }
  if (snappedAnchor && liftedFrame) {
    const cells = active.blocks.map(block => ({ id: block.id, ...active.snap.get(block.id) }));
    frames.push({ blocks: cells, visible: cells, alpha: 1, offX: 0, offY: 0 });
  }
  frames.forEach(drawFrameBack);
  drawMatTiles(pieces, { x: boardX, y: boardY });
  frames.forEach(drawFrameFront);

  if (active) {
    const proposal = targetAt(active.x, active.y, active);
    if (!snappedAnchor && proposal.cells) {
      for (const { x, y } of proposal.cells.values()) {
        rectangle(ctx, boardX + x * pitch + 2, boardY + y * pitch + 2, pitch - 4, pitch - 4, 5);
        ctx.fillStyle = '#6a785a20';
        ctx.fill();
        ctx.strokeStyle = '#646f506c';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    if (!snappedAnchor) {
      const origin = { x: active.x - active.grabX, y: active.y - active.grabY };
      let frame;
      if (liftedFrame) {
        const cells = active.blocks.map(block => ({ id: block.id, ...active.offsets.get(block.id) }));
        frame = { blocks: cells, visible: cells, alpha: 1, offX: origin.x - boardX, offY: origin.y - boardY };
        drawFrameBack(frame);
      }
      const lifted = active.blocks.map(block => ({ block, ...active.offsets.get(block.id) }));
      drawMatTiles(lifted, origin, true);
      if (frame) drawFrameFront(frame);
    }
  }
  if (animating) renderSoon();
}

function targetAt(x, y, active) {
  const { trayX, trayY, trayW, trayH, boardX, boardY, pitch, columns, rows } = layout;
  if (x >= trayX && x <= trayX + trayW && y >= trayY && y <= trayY + trayH) return { tray: true };
  if (x < 0 || x > layout.w || y < 0 || y > trayY) return {};
  const xCell = Math.round((x - active.grabX - boardX) / pitch);
  const yCell = Math.round((y - active.grabY - boardY) / pitch);
  const cells = new Map(active.blocks.map(block => {
    const offset = active.offsets.get(block.id);
    return [block.id, { x: xCell + offset.x, y: yCell + offset.y }];
  }));
  if (!BlockBoard.fits(state, active.selected, [...cells.values()], columns, rows)) return {};
  return { cells };
}

function pointer(event) {
  const bounds = canvas.getBoundingClientRect();
  return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
}

function hitFrame(point) {
  const { boardX, boardY, pitch } = layout;
  const threshold = Math.max(5, pitch * 0.105);
  let nearest = threshold;
  let hit;
  const pieces = boardBlocks().map(block => ({ block, x: block.x, y: block.y }));
  for (const blocks of frameGroups().values()) {
    if (frameOccluders(blocks, pieces).some(face => pointOnFace(point, face))) continue;
    for (const [x1, y1, x2, y2] of [...frameSegments(blocks), ...frontFrameSegments(blocks)]) {
      const ax = boardX + x1 * pitch;
      const ay = boardY + y1 * pitch;
      const bx = boardX + x2 * pitch;
      const by = boardY + y2 * pitch;
      const dx = bx - ax;
      const dy = by - ay;
      const along = clamp(((point.x - ax) * dx + (point.y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
      const distance = Math.hypot(point.x - ax - along * dx, point.y - ay - along * dy);
      if (distance < nearest) {
        nearest = distance;
        hit = blocks;
      }
    }
  }
  return hit;
}

function pick(point) {
  const framed = hitFrame(point);
  if (framed) return framed;
  // In the tray, a cube's face lifts that one block. The frame's rails, or an empty spot,
  // lift every block in that frame together.
  const { pitch, frameMargin } = layout;
  const rail = Math.max(5, pitch * 0.105);
  const depth = pitch * cubeDepth;
  for (let frame = 0; frame < 4; frame += 1) {
    const { x, y } = trayFrameOrigin(frame);
    if (point.x < x - frameMargin || point.x > x + 5 * pitch + frameMargin
      || point.y < y - depth - frameMargin || point.y > y + pitch + frameMargin) continue;
    const members = trayBlocks().filter(block => Math.floor(block.slot / 5) === frame);
    const index = Math.floor((point.x - x) / pitch);
    const cube = members.find(block => block.slot % 5 === index);
    const onFace = cube && point.y > y - depth + rail && point.y < y + pitch - rail
      && (index > 0 || point.x > x + rail) && (index < 4 || point.x < x + 5 * pitch - rail);
    if (onFace) return [cube];
    return members.length ? members : null;
  }
  const block = boardBlocks().find(block => {
    const { x, y } = tilePosition(block);
    return point.x >= x && point.y >= y && point.x < x + layout.pitch && point.y < y + layout.pitch;
  });
  return block ? [block] : null;
}

function makeDrag(blocks, point) {
  const anchor = blocks[0];
  const position = tilePosition(anchor);
  const offset = block => {
    if (BlockBoard.onMat(anchor)) return { x: block.x - anchor.x, y: block.y - anchor.y };
    const at = tilePosition(block);
    return { x: Math.round((at.x - position.x) / layout.pitch), y: Math.round((at.y - position.y) / layout.pitch) };
  };
  return {
    ...point, anchor, blocks, selected: new Set(blocks.map(block => block.id)),
    offsets: new Map(blocks.map(block => [block.id, offset(block)])),
    grabX: point.x - position.x, grabY: point.y - position.y,
    startX: point.x, startY: point.y, lifted: false,
    snap: null,
  };
}

function updateSnap(active) {
  const { cells } = targetAt(active.x, active.y, active);
  const anchor = cells?.get(active.anchor.id);
  const { pitch, boardX, boardY } = layout;
  if (!anchor || Math.hypot(
    active.x - active.grabX - boardX - anchor.x * pitch,
    active.y - active.grabY - boardY - anchor.y * pitch,
  ) > pitch * 0.34 || !BlockBoard.touches(state, active.selected, cells)) {
    active.snap = null;
    return;
  }

  active.snap = cells;
}

function readyAudio() {
  if (!soundEnabled) return;
  const SoundContext = window.AudioContext || window.webkitAudioContext;
  if (!SoundContext) return;
  try {
    if (!audio) {
      audio = new SoundContext();
      audio.addEventListener('statechange', syncSoundButton);
    }
    if (audio.state !== 'running') audioResume = audio.resume().then(syncSoundButton, syncSoundButton);
    else syncSoundButton();
  } catch {
    // A browser may block audio. The visual frame still works.
  }
}

function soundIsReady() {
  return mediaReady || audio?.state === 'running';
}

function syncSoundButton() {
  const on = soundEnabled && soundIsReady();
  soundButton.setAttribute('aria-pressed', String(on));
  soundButton.title = on ? 'Mute wooden sounds' : 'Enable wooden sounds';
}

function makeImpactBuffer(profile) {
  const { sampleRate } = audio;
  const buffer = audio.createBuffer(1, Math.round(profile.length * sampleRate), sampleRate);
  const samples = buffer.getChannelData(0);
  let seed = profile.seed;
  let noise = 0;
  let maximum = 0;
  // A brief textured impact excites several quickly damped resonances.
  for (let i = 0; i < samples.length; i += 1) {
    const time = i / sampleRate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise += profile.filter * (seed / 2147483648 - 1 - noise);
    let signal = noise * profile.burst * Math.exp(-time / profile.decay);
    for (const [frequency, level, decay] of profile.resonances) {
      signal += Math.sin(2 * Math.PI * frequency * time) * level * Math.exp(-time / decay);
    }
    const attack = Math.min(1, time / 0.0012);
    const tail = Math.min(1, (samples.length - i - 1) / (sampleRate * 0.012));
    samples[i] = signal * attack * tail;
    maximum = Math.max(maximum, Math.abs(samples[i]));
  }
  const volume = profile.peak / maximum;
  for (let i = 0; i < samples.length; i += 1) samples[i] *= volume;
  return buffer;
}

function playWoodImpact(kind) {
  if (!soundEnabled || !audio) return;
  const revision = soundRevision;
  const requested = performance.now();
  const play = () => {
    if (!soundEnabled || revision !== soundRevision || audio.state !== 'running'
      || performance.now() - requested > 240) return;
    if (!soundBuffers.has(kind)) soundBuffers.set(kind, makeImpactBuffer(woodImpacts[kind]));
    const tap = audio.createBufferSource();
    tap.buffer = soundBuffers.get(kind);
    tap.connect(audio.destination);
    tap.onended = () => tap.disconnect();
    tap.start();
  };
  if (audio.state === 'running') play();
  else audioResume?.then(play);
}

// A soft, bell-like ding for a right answer, made here rather than recorded.
// It plays through an audio element, like the wooden tap, so iPad Safari plays it from the checkmark press.
const dingPitch = 1046.5; // C6
function dingSamples(sampleRate) {
  const samples = new Float32Array(Math.round(sampleRate * 1.3));
  // [multiple of the pitch, level, decay in seconds]: a clear tone with a few quick, quiet overtones.
  const partials = [[1, 1, 0.42], [2, 0.22, 0.2], [3.01, 0.07, 0.11], [4.2, 0.04, 0.06]];
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const time = i / sampleRate;
    let value = 0;
    for (const [ratio, level, decay] of partials) {
      value += Math.sin(2 * Math.PI * dingPitch * ratio * time) * level * Math.exp(-time / decay);
    }
    const attack = Math.min(1, time / 0.004);
    const tail = Math.min(1, (samples.length - i - 1) / (sampleRate * 0.03));
    samples[i] = value * attack * tail;
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  // Peak about 12 dB below full scale, softer than the wooden tap.
  for (let i = 0; i < samples.length; i += 1) samples[i] *= 0.25 / peak;
  return samples;
}

function wavFile(samples, sampleRate) {
  const data = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (offset, value) => [...value].forEach((c, i) => data.setUint8(offset + i, c.charCodeAt(0)));
  text(0, 'RIFF'); data.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVE');
  text(12, 'fmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 1, true);
  data.setUint32(24, sampleRate, true); data.setUint32(28, sampleRate * 2, true);
  data.setUint16(32, 2, true); data.setUint16(34, 16, true);
  text(36, 'data'); data.setUint32(40, samples.length * 2, true);
  samples.forEach((value, i) => data.setInt16(44 + i * 2, Math.round(clamp(value, -1, 1) * 32767), true));
  return URL.createObjectURL(new Blob([data], { type: 'audio/wav' }));
}

const ding = new Audio(wavFile(dingSamples(44100), 44100));
ding.id = 'ding';
ding.preload = 'auto';

function playDing() {
  if (!soundEnabled) return;
  const revision = soundRevision;
  try {
    ding.currentTime = 0;
    ding.play().then(() => {
      if (revision !== soundRevision) return;
      mediaReady = true;
      syncSoundButton();
    }, () => {});
  } catch {
    // The green outline still shows.
  }
}

function playContact() {
  if (!soundEnabled) return;
  const request = ++contactRequest;
  const revision = soundRevision;
  const fallback = () => {
    if (request === contactRequest && revision === soundRevision) playWoodImpact('contact');
  };
  try {
    blockTap.currentTime = 0;
    // Start the sample in the placement gesture, even if Web Audio is suspended.
    blockTap.play().then(() => {
      if (request !== contactRequest || revision !== soundRevision) return;
      mediaReady = true;
      syncSoundButton();
    }, fallback);
  } catch {
    fallback();
  }
}

function commit(active, target) {
  if (!target.tray && !target.cells) return;
  if (target.cells && active.blocks.every(block => {
    const next = target.cells.get(block.id);
    return next.x === block.x && next.y === block.y;
  })) return;

  const joined = target.cells && BlockBoard.touches(state, active.selected, target.cells);
  const before = frameGroups();
  const result = BlockBoard.move(state, active.selected, target.cells ?? null);
  state = result.state;
  if (mode === 'free') saveProgress();
  if (joined) playContact();
  if (!solved) showFeedback(null);
  const after = frameGroups();
  const now = performance.now();
  for (const [frame, blocks] of before) {
    if (after.has(frame)) continue;
    const duration = reduceMotion.matches ? 1 : 580;
    const elapsed = now - (frameBirth.get(frame) ?? now - duration);
    fadingFrames.push({ frame, blocks, start: now, alpha: clamp(elapsed / duration, 0, 1) });
    frameBirth.delete(frame);
    clearTimeout(clickTimers.get(frame));
    clickTimers.delete(frame);
  }
  for (const frame of result.created) {
    frameBirth.set(frame, now);
    if (!soundEnabled) continue;
    const timer = setTimeout(() => {
      clickTimers.delete(frame);
      playWoodImpact('frame');
    }, reduceMotion.matches ? 180 : 580);
    clickTimers.set(frame, timer);
  }
  if (result.created.length) status.textContent = 'Five blocks are framed together.';
  else if (target.tray) status.textContent = 'Back in the tray. ' + onMatText(boardBlocks().length);
  else if (before.size > after.size) status.textContent = 'A frame has opened.';
  else status.textContent = onMatText(boardBlocks().length);
}

function showFeedback(kind) {
  if (kind) table.dataset.feedback = kind;
  else delete table.dataset.feedback;
}

// Slide the switch's light thumb under the current side.
function placeThumb(control = modeSwitch) {
  const current = control.querySelector('[aria-checked="true"]');
  control.style.setProperty('--thumb-x', current.offsetLeft + 'px');
  control.style.setProperty('--thumb-w', current.offsetWidth + 'px');
}

function showGoal() {
  const active = mode === 'goal';
  table.dataset.mode = mode;
  const choice = active ? operation : 'free';
  for (const option of modeSwitch.querySelectorAll('.mode-option')) {
    option.setAttribute('aria-checked', String(option.dataset.mode === choice));
  }
  placeThumb();
  levelSwitch.hidden = !active;
  for (const option of levelSwitch.querySelectorAll('.mode-option')) {
    option.setAttribute('aria-checked', String(Number(option.dataset.level) === level));
  }
  if (active) placeThumb(levelSwitch);
  equation.hidden = !active;
  equation.textContent = `${goal.start} ${sign(goal.op)} ${goal.other} =` + (solved ? ` ${answerOf(goal)}` : '');
  goalButton.hidden = !active;
  goalButton.dataset.action = solved ? 'next' : 'check';
  goalButton.setAttribute('aria-label', solved ? 'Next problem' : 'Check answer');
}

// Swap the whole board. Frame ids restart with each board, so drop pending frame effects.
function useBoard(next) {
  drag = null;
  keyboardDrag = null;
  keyboardBlock = null;
  fadingFrames.length = 0;
  frameBirth.clear();
  for (const timer of clickTimers.values()) clearTimeout(timer);
  clickTimers.clear();
  state = next;
  measure();
}

// Place the first number as a joined row of up to five, with any extra blocks in a row beneath it.
// Over ten, the first ten fill two rows of five and the rest start a second ten beside them, a
// column apart, or beneath them where the mat is too narrow. The blocks come from the tray's
// first spots, so the first frames empty first.
function placeFirstNumber(count) {
  const tens = count > 10 ? 2 : 1;
  const sideBySide = tens === 1 || layout.columns >= 11;
  const height = Math.min(count, 10) > 5 ? 2 : 1;
  const across = tens === 2 && sideBySide ? 11 : Math.min(count, 5);
  // Stacked tens get a spare row between them only if a row is still left to keep off the top row.
  const spacer = !sideBySide && layout.rows >= 2 + 1 + (count > 15 ? 2 : 1) + 1 ? 1 : 0;
  const down = sideBySide ? height : 2 + spacer + (count > 15 ? 2 : 1);
  const left = Math.floor((layout.columns - across) / 2);
  // Round down the middle, but keep off the top row when there is a row to spare.
  const top = Math.max(Math.floor((layout.rows - down) / 2), layout.rows > down ? 1 : 0);
  const secondTen = sideBySide ? { x: left + 6, y: top } : { x: left, y: top + 2 + spacer };
  const tray = trayBlocks().slice(0, count);
  for (let row = 0; row * 5 < count; row += 1) {
    const ten = row < 2 ? { x: left, y: top } : secondTen;
    const blocks = tray.slice(row * 5, row * 5 + 5);
    const cells = new Map(blocks.map((block, index) => [block.id, { x: ten.x + index, y: ten.y + row % 2 }]));
    state = BlockBoard.move(state, new Set(cells.keys()), cells).state;
  }
}

function startGoal() {
  goal = problems[problemIndex];
  solved = false;
  showFeedback(null);
  showGoal();
  useBoard(BlockBoard.create());
  if (goal.onMat) placeFirstNumber(goal.start);
  status.textContent = spoken(goal) + '. '
    + (goal.onMat ? onMatText(goal.start) : 'The mat is empty.');
  saveProgress();
  renderSoon();
}

function checkGoal() {
  // Every block on the mat counts, joined or loose.
  const count = boardBlocks().length;
  if (count === answerOf(goal)) {
    solved = true;
    showGoal();
    showFeedback('correct');
    playDing();
    status.textContent = `${spoken(goal)} equals ${count}.`;
    return;
  }
  // Clear first so a repeated check visibly draws the outline again.
  showFeedback(null);
  setTimeout(() => {
    if (mode === 'goal' && !solved) showFeedback('retry');
  }, 240);
  status.textContent = onMatText(count) + ' Try again.';
}

// Tapping the other side of the switch changes mode. Tapping the current side does nothing.
modeSwitch.addEventListener('click', event => {
  const option = event.target.closest('.mode-option');
  const choice = option?.dataset.mode;
  if (!option || choice === (mode === 'goal' ? operation : 'free') || !layout || drag) return;
  if (choice !== 'free') {
    if (mode === 'free') freeState = state;
    mode = 'goal';
    operation = choice;
    problems = problemSets[listName()];
    problemIndex = problemPlaces[listName()];
    startGoal();
    return;
  }
  mode = 'free';
  solved = false;
  showFeedback(null);
  showGoal();
  useBoard(freeState);
  status.textContent = onMatText(boardBlocks().length);
  saveProgress();
});

goalButton.addEventListener('click', () => {
  if (!layout || drag) return;
  if (!solved) {
    checkGoal();
    return;
  }
  // After the last problem, the arrow returns to the first.
  problemIndex = (problemIndex + 1) % problems.length;
  problemPlaces[listName()] = problemIndex;
  startGoal();
});

// The 10 | 20 switch picks numbers to ten or to twenty for whichever sign is chosen.
levelSwitch.addEventListener('click', event => {
  const option = event.target.closest('.mode-option');
  const choice = Number(option?.dataset.level);
  if (!option || choice === level || mode !== 'goal' || !layout || drag) return;
  level = choice;
  problems = problemSets[listName()];
  problemIndex = problemPlaces[listName()];
  startGoal();
});

canvas.addEventListener('pointerdown', event => {
  if (drag || !layout || event.button !== 0) return;
  const point = pointer(event);
  const blocks = pick(point);
  if (!blocks) return;
  event.preventDefault();
  keyboardDrag = null;
  keyboardBlock = null;
  readyAudio();
  drag = makeDrag(blocks, point);
  drag.pointerId = event.pointerId;
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener('pointermove', event => {
  if (drag?.pointerId !== event.pointerId) return;
  const { x, y } = pointer(event);
  drag.x = x;
  drag.y = y;
  if (!drag.lifted && Math.hypot(x - drag.startX, y - drag.startY) < 5) return;
  drag.lifted = true;
  updateSnap(drag);
  renderSoon();
});

canvas.addEventListener('pointerup', event => {
  if (drag?.pointerId !== event.pointerId) return;
  const active = drag;
  const { x, y } = pointer(event);
  drag = null;
  // Use the release gesture to unlock audio on touch browsers.
  readyAudio();
  if (active.lifted) commit(active, targetAt(x, y, active));
  renderSoon();
});

function cancelPointer(event) {
  if (drag?.pointerId !== event.pointerId) return;
  drag = null;
  renderSoon();
}
canvas.addEventListener('pointercancel', cancelPointer);
canvas.addEventListener('lostpointercapture', cancelPointer);

soundButton.addEventListener('click', () => {
  soundRevision += 1;
  if (!soundEnabled || !soundIsReady()) {
    soundEnabled = true;
    readyAudio();
    return;
  }
  soundEnabled = false;
  blockTap.pause();
  ding.pause();
  syncSoundButton();
  for (const timer of clickTimers.values()) clearTimeout(timer);
  clickTimers.clear();
});

canvas.addEventListener('click', readyAudio);

const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

canvas.addEventListener('focus', () => {
  keyboardBlock = keyboardBlock ?? trayBlocks()[0]?.id ?? 0;
  renderSoon();
});

canvas.addEventListener('blur', () => {
  keyboardBlock = null;
  keyboardDrag = null;
  renderSoon();
});

canvas.addEventListener('keydown', event => {
  if (!layout || drag || keyboardBlock === null) return;
  const { key } = event;
  const arrow = arrows[key];
  const block = state.blocks[keyboardBlock];
  if (arrow) {
    event.preventDefault();
    if (keyboardDrag) {
      const { boardX, boardY, pitch, columns, rows } = layout;
      keyboardDrag.x = clamp(keyboardDrag.x + arrow[0] * pitch, boardX + pitch / 2, boardX + (columns - 0.5) * pitch);
      keyboardDrag.y = clamp(keyboardDrag.y + arrow[1] * pitch, boardY + pitch / 2, boardY + (rows - 0.5) * pitch);
      updateSnap(keyboardDrag);
    } else {
      const step = arrow[0] || arrow[1];
      keyboardBlock = (keyboardBlock + step + state.blocks.length) % state.blocks.length;
      status.textContent = 'Block ' + (keyboardBlock + 1);
    }
  } else if (key === 'Enter' || key === ' ') {
    event.preventDefault();
    readyAudio();
    if (keyboardDrag) {
      const target = targetAt(keyboardDrag.x, keyboardDrag.y, keyboardDrag);
      if (!target.cells) {
        status.textContent = 'That space is occupied. Use the arrows to try another spot.';
        return;
      }
      commit(keyboardDrag, target);
      keyboardDrag = null;
    } else {
      const position = tilePosition(block);
      const { pitch, boardX, boardY, columns, rows } = layout;
      keyboardDrag = makeDrag([block], { x: position.x + pitch / 2, y: position.y + pitch / 2 });
      if (!BlockBoard.onMat(block)) {
        keyboardDrag.x = boardX + (Math.floor(columns / 2) + 0.5) * pitch;
        keyboardDrag.y = boardY + (Math.floor(rows / 2) + 0.5) * pitch;
      }
    }
  } else if (key === 'Escape') {
    keyboardDrag = null;
  } else if (key === 'Delete' || key === 'Backspace') {
    event.preventDefault();
    if (BlockBoard.onMat(block)) commit({ selected: new Set([block.id]) }, { tray: true });
    keyboardDrag = null;
  }
  renderSoon();
});

const cubeImage = new Image();
cubeImage.onload = () => {
  mapleCube = cubeTexture(cubeImage);
  buildStackTiles();
  renderSoon();
};
cubeImage.src = 'maple-cube.png?v=3';

for (const [kind, vertical] of [['side', true], ['stack', false]]) {
  const image = new Image();
  image.onload = () => {
    joinTextures[kind] = blendJoinTexture(image, vertical);
    renderSoon();
  };
  image.src = { side: 'side-join.png?v=1', stack: 'stack-join.png?v=1' }[kind];
}

// Over HTTPS (or at localhost on the Mac), keep an offline copy so the Home Screen app opens anywhere.
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

new ResizeObserver(measure).observe(canvas);
// Save again when the app goes to the background, where iPadOS may close it.
document.addEventListener('visibilitychange', () => { if (document.hidden) saveProgress(); });
addEventListener('pagehide', saveProgress);
document.fonts?.ready.then(() => { placeThumb(); if (!levelSwitch.hidden) placeThumb(levelSwitch); });
