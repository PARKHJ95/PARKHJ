// ===== 설정 =====
const GRID = 20;              // 격자 칸 수 (20 x 20)
const START_SPEED = 150;      // 시작 속도 (ms / 칸)
const MIN_SPEED = 60;         // 최고 속도
const SPEED_STEP = 4;         // 먹이 하나당 빨라지는 정도
const BEST_KEY = 'snake_best_score';
const WALL_LIVES = 3;         // 벽에 부딪혀도 버티는 횟수

// ===== DOM =====
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayText = document.getElementById('overlay-text');
const startBtn = document.getElementById('start-btn');
const livesEl = document.getElementById('lives');

const CELL = canvas.width / GRID;

const DIRS = {
  up:    { x: 0,  y: -1 },
  down:  { x: 0,  y: 1 },
  left:  { x: -1, y: 0 },
  right: { x: 1,  y: 0 },
};

// ===== 상태 =====
let snake, dir, dirQueue, food, score, speed, timer, wallLives, hitTimer;
let state = 'ready'; // ready | playing | paused | over
let best = Number(localStorage.getItem(BEST_KEY)) || 0;
bestEl.textContent = best;

function reset() {
  const mid = Math.floor(GRID / 2);
  snake = [
    { x: mid, y: mid },
    { x: mid - 1, y: mid },
    { x: mid - 2, y: mid },
  ];
  dir = DIRS.right;
  dirQueue = [];
  score = 0;
  speed = START_SPEED;
  wallLives = WALL_LIVES;
  scoreEl.textContent = score;
  livesEl.textContent = wallLives;
  placeFood();
}

function placeFood() {
  const free = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (!snake.some(s => s.x === x && s.y === y)) free.push({ x, y });
    }
  }
  food = free.length ? free[Math.floor(Math.random() * free.length)] : null;
}

// ===== 게임 흐름 =====
function start() {
  reset();
  state = 'playing';
  hideOverlay();
  draw();
  schedule();
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(tick, speed);
}

function togglePause() {
  if (state === 'playing') {
    state = 'paused';
    clearTimeout(timer);
    showOverlay('일시정지', '스페이스바를 누르면 계속합니다', '계속');
  } else if (state === 'paused') {
    state = 'playing';
    hideOverlay();
    schedule();
  }
}

function gameOver() {
  state = 'over';
  clearTimeout(timer);
  if (score > best) {
    best = score;
    localStorage.setItem(BEST_KEY, best);
    bestEl.textContent = best;
  }
  showOverlay('게임 오버', `점수: ${score}`, '다시 시작');
}

function tick() {
  // 대기 중인 방향 입력을 한 번에 하나씩 적용 (빠른 연타 시 역주행 방지)
  if (dirQueue.length) dir = dirQueue.shift();

  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

  // 벽 충돌: 찬스가 남아 있으면 반대편으로 통과, 다 쓰면 게임 오버
  if (head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID) {
    if (wallLives <= 0) return gameOver();
    wallLives--;
    livesEl.textContent = wallLives;
    flashHit();
    head.x = (head.x + GRID) % GRID;
    head.y = (head.y + GRID) % GRID;
  }

  const eating = food && head.x === food.x && head.y === food.y;
  // 몸 충돌 (먹지 않을 때는 꼬리가 빠지므로 꼬리 칸은 제외)
  const body = eating ? snake : snake.slice(0, -1);
  if (body.some(s => s.x === head.x && s.y === head.y)) {
    return gameOver();
  }

  snake.unshift(head);
  if (eating) {
    score++;
    scoreEl.textContent = score;
    speed = Math.max(MIN_SPEED, speed - SPEED_STEP);
    placeFood();
    if (!food) { // 판을 가득 채움
      draw();
      state = 'over';
      if (score > best) {
        best = score;
        localStorage.setItem(BEST_KEY, best);
        bestEl.textContent = best;
      }
      return showOverlay('클리어!', `점수: ${score}`, '다시 시작');
    }
  } else {
    snake.pop();
  }

  draw();
  schedule();
}

// ===== 그리기 =====
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 격자
  ctx.strokeStyle = '#1c2228';
  ctx.lineWidth = 1;
  for (let i = 1; i < GRID; i++) {
    ctx.beginPath();
    ctx.moveTo(i * CELL, 0);
    ctx.lineTo(i * CELL, canvas.height);
    ctx.moveTo(0, i * CELL);
    ctx.lineTo(canvas.width, i * CELL);
    ctx.stroke();
  }

  // 먹이
  if (food) {
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }

  // 지렁이
  snake.forEach((s, i) => {
    ctx.fillStyle = i === 0 ? '#9be88f' : '#5cb85c';
    roundRect(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2, 5);
  });

  // 눈
  const h = snake[0];
  const cx = h.x * CELL + CELL / 2;
  const cy = h.y * CELL + CELL / 2;
  const off = CELL * 0.2;
  const ex = dir.y !== 0 ? off : 0;
  const ey = dir.x !== 0 ? off : 0;
  ctx.fillStyle = '#12161a';
  [[cx - ex + dir.x * off, cy - ey + dir.y * off],
   [cx + ex + dir.x * off, cy + ey + dir.y * off]].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, CELL * 0.09, 0, Math.PI * 2);
    ctx.fill();
  });
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

// 벽에 부딪혔을 때 판 테두리를 잠깐 빨갛게 표시
function flashHit() {
  canvas.classList.add('hit');
  clearTimeout(hitTimer);
  hitTimer = setTimeout(() => canvas.classList.remove('hit'), 300);
}

// ===== 오버레이 =====
function showOverlay(title, text, btnLabel) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  startBtn.textContent = btnLabel;
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

// ===== 입력 =====
function turn(name) {
  if (state !== 'playing') return;
  const next = DIRS[name];
  const last = dirQueue.length ? dirQueue[dirQueue.length - 1] : dir;
  // 같은 방향이거나 정반대 방향이면 무시
  if (next.x === last.x && next.y === last.y) return;
  if (next.x === -last.x && next.y === -last.y) return;
  if (dirQueue.length < 3) dirQueue.push(next);
}

const KEYMAP = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  W: 'up', S: 'down', A: 'left', D: 'right',
};

document.addEventListener('keydown', e => {
  if (KEYMAP[e.key]) {
    e.preventDefault();
    turn(KEYMAP[e.key]);
  } else if (e.code === 'Space') {
    e.preventDefault();
    if (state === 'ready' || state === 'over') start();
    else togglePause();
  }
});

startBtn.addEventListener('click', () => {
  if (state === 'paused') togglePause();
  else start();
});

document.querySelectorAll('.controls button').forEach(btn => {
  btn.addEventListener('click', () => turn(btn.dataset.dir));
});

// 터치 스와이프
let touchStart = null;
canvas.addEventListener('touchstart', e => {
  const t = e.touches[0];
  touchStart = { x: t.clientX, y: t.clientY };
}, { passive: true });

canvas.addEventListener('touchend', e => {
  if (!touchStart) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  touchStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
  if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? 'right' : 'left');
  else turn(dy > 0 ? 'down' : 'up');
});

// ===== 초기 화면 =====
reset();
draw();
