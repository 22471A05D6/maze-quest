/* ======= UI Elements ======= */
const canvas = document.getElementById("mazeCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const winEl = document.getElementById("win");
const finalScoreEl = document.getElementById("finalScore");
const btnRestart = document.getElementById("btnRestart");
const btnPlayAgain = document.getElementById("btnPlayAgain");
const btnClose = document.getElementById("btnClose");
const sizeSelect = document.getElementById("sizeSelect");

/* ======= Config (responsive presets) ======= */
const PRESETS = {
  small:  { COLS: 16, ROWS: 10, CELL: 32, WALL: 5, COINS: 8,  DANGERS: 4 },
  medium: { COLS: 22, ROWS: 14, CELL: 30, WALL: 5, COINS: 12, DANGERS: 6 },
  large:  { COLS: 28, ROWS: 18, CELL: 28, WALL: 5, COINS: 16, DANGERS: 8 }
};

let COLS, ROWS, CELL, WALL, COIN_COUNT, DANGER_COUNT;
let width, height;

/* ======= Assets with fallback ======= */
function makeSvgDataUri(svg) {
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

const COIN_SVG = makeSvgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128">
  <defs>
    <radialGradient id="g" cx="50%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#fff59d"/>
      <stop offset="50%" stop-color="#FFD54F"/>
      <stop offset="100%" stop-color="#F6B600"/>
    </radialGradient>
  </defs>
  <circle cx="64" cy="64" r="54" fill="url(#g)"/>
  <circle cx="64" cy="64" r="44" fill="none" stroke="#b17900" stroke-width="8"/>
  <text x="64" y="82" text-anchor="middle" font-size="64" font-family="Arial" fill="#b17900">₵</text>
</svg>
`);

const BIRD_SVG = makeSvgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128">
  <circle cx="64" cy="64" r="56" fill="#e63946"/>
  <circle cx="44" cy="54" r="10" fill="#fff"/>
  <circle cx="84" cy="54" r="10" fill="#fff"/>
  <circle cx="44" cy="54" r="5" fill="#000"/>
  <circle cx="84" cy="54" r="5" fill="#000"/>
  <path d="M50 84 L64 70 L78 84" stroke="#000" stroke-width="6" fill="none" stroke-linecap="round"/>
  <polygon points="64,64 88,72 64,80" fill="#f1c40f" />
</svg>
`);

function loadImageWithFallback(primarySrc, fallbackDataUri) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      const fallback = new Image();
      fallback.onload = () => resolve(fallback);
      fallback.src = fallbackDataUri;
    };
    img.src = primarySrc;
  });
}

let coinImg, birdImg;

/* ======= Maze Structures ======= */
function makeCell(x, y) {
  return { x, y, walls: { top: true, right: true, bottom: true, left: true }, visited: false };
}
function inBounds(x, y) { return x >= 0 && x < COLS && y >= 0 && y < ROWS; }
let grid;

function neighbors(x, y) {
  return [
    { x, y: y - 1, dir: "top", opposite: "bottom" },
    { x: x + 1, y, dir: "right", opposite: "left" },
    { x, y: y + 1, dir: "bottom", opposite: "top" },
    { x: x - 1, y, dir: "left", opposite: "right" }
  ].filter(n => inBounds(n.x, n.y));
}

function carveMaze() {
  grid = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => makeCell(x, y)));
  const stack = [];
  let current = grid[0][0];
  current.visited = true;

  while (true) {
    const unvisited = neighbors(current.x, current.y)
      .map(n => ({ ...n, cell: grid[n.y][n.x] }))
      .filter(n => !n.cell.visited);
    if (unvisited.length) {
      const next = unvisited[Math.floor(Math.random() * unvisited.length)];
      current.walls[next.dir] = false;
      next.cell.walls[next.opposite] = false;
      stack.push(current);
      current = next.cell;
      current.visited = true;
    } else if (stack.length) {
      current = stack.pop();
    } else break;
  }

  // Ensure a clean OUTER FRAME + ENTRANCE/EXIT GAPS
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const c = grid[y][x];
      // lock outer walls
      if (y === 0)           c.walls.top = true;
      if (x === 0)           c.walls.left = true;
      if (y === ROWS - 1)    c.walls.bottom = true;
      if (x === COLS - 1)    c.walls.right = true;
    }
  }
  // Entrance gap at (0,0) top wall; Exit gap at (COLS-1, ROWS-1) bottom wall
  grid[0][0].walls.top = false;
  grid[ROWS - 1][COLS - 1].walls.bottom = false;
}

/* ======= Geometry / Drawing ======= */
function setCanvasSize() {
  width = COLS * CELL + WALL;
  height = ROWS * CELL + WALL;
  canvas.width = width;
  canvas.height = height;
}

function line(x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function cellCenter(cx, cy) {
  return [cx * CELL + CELL / 2 + WALL / 2, cy * CELL + CELL / 2 + WALL / 2];
}

function drawWalls() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#000";
  ctx.lineWidth = WALL;
  ctx.lineCap = "square";

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const c = grid[y][x];
      const x0 = x * CELL + WALL / 2;
      const y0 = y * CELL + WALL / 2;
      const x1 = (x + 1) * CELL + WALL / 2;
      const y1 = (y + 1) * CELL + WALL / 2;

      if (c.walls.top)    line(x0, y0, x1, y0);
      if (c.walls.left)   line(x0, y0, x0, y1);
      if (y === ROWS - 1 && c.walls.bottom) line(x0, y1, x1, y1);
      if (x === COLS - 1 && c.walls.right)  line(x1, y0, x1, y1);
    }
  }
}

/* ======= Items, Player, Exit ======= */
let start, exit, player, px, py, animating, won, score;
let coins = [], dangers = [];

function placeStartExit() {
  start = { x: 0, y: 0 };
  exit = { x: COLS - 1, y: ROWS - 1 };
}

function placeItems() {
  coins = []; dangers = [];
  const isReserved = (x, y) =>
    (x === start.x && y === start.y) || (x === exit.x && y === exit.y);

  while (coins.length < COIN_COUNT) {
    const x = Math.floor(Math.random() * COLS);
    const y = Math.floor(Math.random() * ROWS);
    if (!isReserved(x, y) && !coins.some(c => c.x === x && c.y === y)) {
      coins.push({ x, y, collected: false });
    }
  }
  while (dangers.length < DANGER_COUNT) {
    const x = Math.floor(Math.random() * COLS);
    const y = Math.floor(Math.random() * ROWS);
    if (!isReserved(x, y) &&
        !coins.some(c => c.x === x && c.y === y) &&
        !dangers.some(d => d.x === x && d.y === y)) {
      dangers.push({ x, y });
    }
  }
}

function drawExit(t) {
  const [gx, gy] = cellCenter(exit.x, exit.y);
  const pulse = 0.15 * Math.sin((t || 0) / 250) + 0.9;
  ctx.beginPath();
  ctx.arc(gx, gy, (CELL * 0.35) * pulse, 0, Math.PI * 2);
  ctx.fillStyle = "#2ecc71";
  ctx.fill();
}

function drawCoins() {
  coins.forEach(c => {
    if (c.collected) return;
    const [cx, cy] = cellCenter(c.x, c.y);
    const pad = Math.floor(CELL * 0.22);
    ctx.drawImage(coinImg, cx - (CELL/2 - pad), cy - (CELL/2 - pad), CELL - 2*pad, CELL - 2*pad);
  });
}

function drawDangers() {
  dangers.forEach(d => {
    const [cx, cy] = cellCenter(d.x, d.y);
    const pad = Math.floor(CELL * 0.18);
    ctx.drawImage(birdImg, cx - (CELL/2 - pad), cy - (CELL/2 - pad), CELL - 2*pad, CELL - 2*pad);
  });
}

function drawPlayer() {
  const grad = ctx.createRadialGradient(px, py, 2, px, py, CELL * 0.7);
  grad.addColorStop(0, "rgba(241,196,15,1)");
  grad.addColorStop(1, "rgba(241,196,15,0)");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(px, py, CELL * 0.35, 0, Math.PI * 2); ctx.fill();
}

/* ======= Game Loop ======= */
function redraw(t) {
  drawWalls();
  drawExit(t);
  drawCoins();
  drawDangers();
  drawPlayer();
  requestAnimationFrame(redraw);
}

/* ======= Movement ======= */
const MOVE_MS = 120;

function tryMove(dir) {
  if (animating || won) return;
  const c = grid[player.y][player.x];
  let nx = player.x, ny = player.y;

  if (dir === "up"    && (!c.walls.top    || (player.x === start.x && player.y === start.y && !grid[0][0].walls.top))) ny--;
  if (dir === "right" && !c.walls.right)  nx++;
  if (dir === "down"  && (!c.walls.bottom || (player.x === exit.x && player.y === exit.y && !grid[ROWS - 1][COLS - 1].walls.bottom))) ny++;
  if (dir === "left"  && !c.walls.left)   nx--;

  if (nx === player.x && ny === player.y) return;

  const [tx, ty] = cellCenter(nx, ny);
  const sx = px, sy = py;
  const startTime = performance.now();
  animating = true;

  function step(now) {
    const k = Math.min(1, (now - startTime) / MOVE_MS);
    px = sx + (tx - sx) * k;
    py = sy + (ty - sy) * k;
    if (k < 1) requestAnimationFrame(step);
    else {
      player.x = nx; player.y = ny;
      animating = false;

      // Coin collect
      const ci = coins.findIndex(c => !c.collected && c.x === nx && c.y === ny);
      if (ci >= 0) {
        coins[ci].collected = true;
        score += 10; scoreEl.textContent = score;
      }
      // Danger hit
      const di = dangers.findIndex(d => d.x === nx && d.y === ny);
      if (di >= 0) {
        dangers.splice(di, 1);
        score = Math.max(0, score - 5); scoreEl.textContent = score;
      }
      // Exit check (allow leaving through the bottom gap)
      if (player.x === exit.x && player.y === exit.y) {
        won = true;
        finalScoreEl.textContent = score;
        winEl.classList.remove("hidden");
      }
    }
  }
  requestAnimationFrame(step);
}

function keyToDir(k) {
  k = k.toLowerCase();
  if (k === "arrowup" || k === "w") return "up";
  if (k === "arrowright" || k === "d") return "right";
  if (k === "arrowdown" || k === "s") return "down";
  if (k === "arrowleft" || k === "a") return "left";
  return null;
}

/* ======= Init / Reset ======= */
function applyPreset(name){
  const p = PRESETS[name] || PRESETS.medium;
  COLS = p.COLS; ROWS = p.ROWS; CELL = p.CELL; WALL = p.WALL;
  COIN_COUNT = p.COINS; DANGER_COUNT = p.DANGERS;
}

async function setupGame(){
  // Load images with fallback once
  if (!coinImg) coinImg = await loadImageWithFallback("coin.png", COIN_SVG);
  if (!birdImg) birdImg = await loadImageWithFallback("angrybird.png", BIRD_SVG);

  setCanvasSize();
  carveMaze();
  placeStartExit();
  placeItems();

  score = 0; scoreEl.textContent = score;
  player = { x: start.x, y: start.y };
  [px, py] = cellCenter(player.x, player.y);
  won = false; animating = false;

  // Kick render loop (idempotent)
  requestAnimationFrame(redraw);
}

function restart(){
  carveMaze();
  placeStartExit();
  placeItems();
  score = 0; scoreEl.textContent = score;
  player = { x: start.x, y: start.y };
  [px, py] = cellCenter(player.x, player.y);
  won = false; animating = false;
  winEl.classList.add("hidden");
}

/* ======= Events ======= */
document.addEventListener("keydown", (e) => {
  if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key)) e.preventDefault();
  const dir = keyToDir(e.key);
  if (dir) tryMove(dir);
});

btnRestart.addEventListener("click", restart);
btnPlayAgain.addEventListener("click", () => { winEl.classList.add("hidden"); restart(); });
btnClose.addEventListener("click", () => winEl.classList.add("hidden"));

sizeSelect.addEventListener("change", async () => {
  applyPreset(sizeSelect.value);
  await setupGame();
});

/* ======= Start ======= */
(async function start(){
  applyPreset(sizeSelect.value);
  await setupGame();
})();
