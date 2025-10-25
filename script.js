const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;
const LEVEL_SPEED = 80;

const canvas = document.getElementById('board');
const context = canvas.getContext('2d');
context.scale(BLOCK_SIZE, BLOCK_SIZE);
context.imageSmoothingEnabled = false;

const previewCanvas = document.getElementById('preview');
const previewContext = previewCanvas.getContext('2d');
const PREVIEW_SCALE = 24;
previewCanvas.width = PREVIEW_SCALE * 5;
previewCanvas.height = PREVIEW_SCALE * 5;
previewContext.scale(PREVIEW_SCALE, PREVIEW_SCALE);

const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const messageEl = document.getElementById('message');
const startButton = document.getElementById('start');
const pauseButton = document.getElementById('pause');

const colors = [
  null,
  '#a000f0', // T
  '#f0f000', // O
  '#f0a000', // L
  '#0000f0', // J
  '#00f0f0', // I
  '#00f000', // S
  '#f00000', // Z
];

const tetrominoes = {
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  O: [
    [2, 2],
    [2, 2],
  ],
  L: [
    [0, 0, 3],
    [3, 3, 3],
    [0, 0, 0],
  ],
  J: [
    [4, 0, 0],
    [4, 4, 4],
    [0, 0, 0],
  ],
  I: [
    [0, 0, 0, 0],
    [5, 5, 5, 5],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  S: [
    [0, 6, 6],
    [6, 6, 0],
    [0, 0, 0],
  ],
  Z: [
    [7, 7, 0],
    [0, 7, 7],
    [0, 0, 0],
  ],
};

function createMatrix(width, height) {
  return Array.from({ length: height }, () => Array(width).fill(0));
}

function rotate(matrix, dir) {
  const transposed = matrix[0].map((_, x) => matrix.map((row) => row[x]));
  if (dir > 0) {
    return transposed.map((row) => row.reverse());
  }
  return transposed.reverse();
}

function collide(board, player) {
  const { matrix, pos } = player;
  for (let y = 0; y < matrix.length; y += 1) {
    for (let x = 0; x < matrix[y].length; x += 1) {
      if (matrix[y][x] !== 0 && (board[y + pos.y]?.[x + pos.x] ?? 0) !== 0) {
        return true;
      }
    }
  }
  return false;
}

function merge(board, player) {
  player.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0) {
        board[y + player.pos.y][x + player.pos.x] = value;
      }
    });
  });
}

function arenaSweep() {
  let cleared = 0;
  outer: for (let y = board.length - 1; y >= 0; y -= 1) {
    for (let x = 0; x < board[y].length; x += 1) {
      if (board[y][x] === 0) {
        continue outer;
      }
    }

    const row = board.splice(y, 1)[0].fill(0);
    board.unshift(row);
    cleared += 1;
    y += 1;
  }
  if (cleared > 0) {
    player.lines += cleared;
    player.score += [0, 100, 300, 500, 800][cleared];
    player.level = Math.min(15, 1 + Math.floor(player.lines / 10));
    dropInterval = Math.max(120, 1000 - (player.level - 1) * LEVEL_SPEED);
    updateScore();
  }
}

function drawMatrix(matrix, offset, ctx = context) {
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0) {
        ctx.fillStyle = colors[value];
        ctx.fillRect(x + offset.x, y + offset.y, 1, 1);
        ctx.strokeStyle = 'rgba(12, 16, 32, 0.45)';
        ctx.lineWidth = 0.05;
        ctx.strokeRect(x + offset.x, y + offset.y, 1, 1);
      }
    });
  });
}

function draw() {
  context.fillStyle = 'rgba(8, 10, 18, 0.9)';
  context.fillRect(0, 0, canvas.width / BLOCK_SIZE, canvas.height / BLOCK_SIZE);

  drawMatrix(board, { x: 0, y: 0 });
  drawMatrix(player.matrix, player.pos);
}

function drawPreview() {
  previewContext.clearRect(0, 0, previewCanvas.width / PREVIEW_SCALE, previewCanvas.height / PREVIEW_SCALE);
  previewContext.fillStyle = 'rgba(8, 10, 18, 0.9)';
  previewContext.fillRect(0, 0, previewCanvas.width / PREVIEW_SCALE, previewCanvas.height / PREVIEW_SCALE);
  if (!player.next) {
    return;
  }
  const matrix = player.next;
  const offset = {
    x: Math.floor((5 - matrix[0].length) / 2),
    y: Math.floor((5 - matrix.length) / 2),
  };
  drawMatrix(matrix, offset, previewContext);
}

function playerDrop() {
  player.pos.y += 1;
  if (collide(board, player)) {
    player.pos.y -= 1;
    merge(board, player);
    arenaSweep();
    playerReset();
  }
  dropCounter = 0;
}

function playerMove(dir) {
  player.pos.x += dir;
  if (collide(board, player)) {
    player.pos.x -= dir;
  }
}

function playerRotate(dir) {
  const original = player.matrix;
  const rotated = rotate(player.matrix, dir);
  player.matrix = rotated;
  const pos = player.pos.x;
  let offset = 1;
  while (collide(board, player)) {
    player.pos.x += offset;
    offset = -(offset + (offset > 0 ? 1 : -1));
    if (offset > player.matrix[0].length) {
      player.matrix = original;
      player.pos.x = pos;
      return;
    }
  }
}

function hardDrop() {
  while (!collide(board, player)) {
    player.pos.y += 1;
  }
  player.pos.y -= 1;
  merge(board, player);
  arenaSweep();
  playerReset();
  dropCounter = 0;
}

function randomPiece() {
  const pieces = Object.keys(tetrominoes);
  const type = pieces[Math.floor(Math.random() * pieces.length)];
  const template = tetrominoes[type];
  return template.map((row) => [...row]);
}

function playerReset() {
  if (!player.next) {
    player.next = randomPiece();
  }
  player.matrix = player.next;
  player.next = randomPiece();
  player.pos.y = 0;
  player.pos.x = Math.floor(COLS / 2 - player.matrix[0].length / 2);

  if (collide(board, player)) {
    gameOver = true;
    isRunning = false;
    cancelAnimationFrame(animationId);
    messageEl.textContent = '게임 오버! 새 게임을 눌러 다시 시작하세요.';
    pauseButton.disabled = true;
    startButton.textContent = '다시 시작';
    draw();
    drawPreview();
    return;
  }
  drawPreview();
}

function updateScore() {
  scoreEl.textContent = player.score.toLocaleString();
  linesEl.textContent = player.lines.toLocaleString();
  levelEl.textContent = player.level.toString();
}

function resetGameState() {
  board.forEach((row) => row.fill(0));
  player.score = 0;
  player.lines = 0;
  player.level = 1;
  player.matrix = createMatrix(0, 0);
  player.next = null;
  updateScore();
  draw();
  drawPreview();
  messageEl.textContent = '';
}

function update(time = 0) {
  if (!isRunning || isPaused) {
    return;
  }
  const deltaTime = time - lastTime;
  lastTime = time;
  dropCounter += deltaTime;
  if (dropCounter > dropInterval) {
    playerDrop();
  }
  draw();
  animationId = requestAnimationFrame(update);
}

function togglePause() {
  if (!isRunning) {
    return;
  }
  isPaused = !isPaused;
  pauseButton.textContent = isPaused ? '재개' : '일시정지';
  messageEl.textContent = isPaused ? '일시정지 중입니다.' : '';
  if (!isPaused) {
    lastTime = performance.now();
    animationId = requestAnimationFrame(update);
  }
}

function startGame() {
  resetGameState();
  gameOver = false;
  isRunning = true;
  isPaused = false;
  startButton.textContent = '새 게임';
  pauseButton.disabled = false;
  pauseButton.textContent = '일시정지';
  dropInterval = 1000;
  dropCounter = 0;
  lastTime = 0;
  playerReset();
  if (!gameOver) {
    animationId = requestAnimationFrame(update);
  }
}

const board = createMatrix(COLS, ROWS);
const player = {
  pos: { x: 0, y: 0 },
  matrix: createMatrix(0, 0),
  next: null,
  score: 0,
  lines: 0,
  level: 1,
};

let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;
let animationId = null;
let isPaused = false;
let isRunning = false;
let gameOver = false;

document.addEventListener('keydown', (event) => {
  if (!isRunning || isPaused) {
    if (event.code === 'KeyP') {
      togglePause();
    }
    return;
  }

  switch (event.code) {
    case 'ArrowLeft':
      event.preventDefault();
      playerMove(-1);
      break;
    case 'ArrowRight':
      event.preventDefault();
      playerMove(1);
      break;
    case 'ArrowDown':
      event.preventDefault();
      playerDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      event.preventDefault();
      playerRotate(1);
      break;
    case 'KeyZ':
      event.preventDefault();
      playerRotate(-1);
      break;
    case 'Space':
      event.preventDefault();
      hardDrop();
      break;
    case 'KeyP':
      togglePause();
      break;
    default:
      break;
  }
});

startButton.addEventListener('click', () => {
  startGame();
});

pauseButton.addEventListener('click', () => {
  togglePause();
});

draw();
drawPreview();
updateScore();
