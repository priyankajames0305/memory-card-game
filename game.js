/*
 * ═══════════════════════════════════════════════════════════
 *  MEMORY MATCH — game.js
 *  Full game logic: shuffle, flip, match-check, timer, reset.
 * ═══════════════════════════════════════════════════════════
 */

// ── Symbol Sets ──────────────────────────────────────────────
// Two pools: 4×4 needs 8 unique symbols, 6×6 needs 18.
const SYMBOLS_SMALL = ['🦊','🐬','🦋','🌸','🍄','⚡','🎸','🔮'];
const SYMBOLS_LARGE = [
  '🦊','🐬','🦋','🌸','🍄','⚡','🎸','🔮',
  '🐲','🍀','🎯','💎','🚀','🌊','🎪','🦁','🍉','🌙'
];

// ── Game State Variables ──────────────────────────────────────
let cards       = [];     // Array of card objects: { id, symbol, element }
let flipped     = [];     // Holds up to 2 currently-flipped (unmatched) cards
let matched     = 0;      // Number of matched pairs found so far
let moves       = 0;      // Number of pair-checks (each 2-card flip = 1 move)
let locked      = false;  // Prevents clicks while a mismatch is being resolved
let timerID     = null;   // Reference to the setInterval handle
let seconds     = 0;      // Elapsed seconds since first card was flipped
let gameStarted = false;  // Tracks whether the timer has been started yet
let gridSize    = 4;      // Current grid dimension: 4 → 4×4, 6 → 6×6
let totalPairs  = 8;      // Derived from the selected symbol set length

// ── DOM References ────────────────────────────────────────────
const grid         = document.getElementById('game-grid');
const movesDisplay = document.getElementById('moves-display');
const timerDisplay = document.getElementById('timer-display');
const pairsDisplay = document.getElementById('pairs-display');
const winOverlay   = document.getElementById('win-overlay');

// ═══════════════════════════════════════════════════════════════
//  shuffleCards(symbols)
//
//  1. Duplicates every symbol to create pairs.
//  2. Randomises order with the Fisher-Yates algorithm:
//     walk backwards; swap each element with a random earlier one.
//  Returns a new shuffled array.
// ═══════════════════════════════════════════════════════════════
function shuffleCards(symbols) {
  const deck = [...symbols, ...symbols]; // Create pairs

  // Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]]; // Swap
  }
  return deck;
}

// ═══════════════════════════════════════════════════════════════
//  buildGrid()
//
//  Clears the existing grid, picks the correct symbol set,
//  shuffles the deck, then creates and appends card DOM elements.
//  Each card is:
//    .card
//      └── .card-inner        (rotates 180° on flip via CSS)
//            ├── .card-back   (the "?" face, visible by default)
//            └── .card-front  (the emoji face, pre-rotated 180°)
// ═══════════════════════════════════════════════════════════════
function buildGrid() {
  grid.innerHTML = ''; // Remove all previous card elements

  // Choose symbol set based on current grid size
  const symbols = gridSize === 4 ? SYMBOLS_SMALL : SYMBOLS_LARGE;
  totalPairs = symbols.length;

  // Update CSS grid layout to match chosen size
  grid.style.gridTemplateColumns = `repeat(${gridSize}, 1fr)`;
  grid.style.width = gridSize === 4 ? 'min(480px, 95vw)' : 'min(640px, 95vw)';

  // Shuffle and build card objects array
  const shuffled = shuffleCards(symbols);
  cards = shuffled.map((symbol, index) => ({ id: index, symbol }));

  // Create a DOM element for every card
  cards.forEach(card => {
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = `
      <div class="card-inner">
        <div class="card-back"></div>
        <div class="card-front">${card.symbol}</div>
      </div>`;

    card.element = el; // Store the DOM reference on the card object

    // Bind click event — arrow function captures the card object
    el.addEventListener('click', () => flipCard(card));

    grid.appendChild(el);
  });

  // Sync the pairs counter label with the new total
  pairsDisplay.textContent = `0/${totalPairs}`;
}

// ═══════════════════════════════════════════════════════════════
//  flipCard(card)
//
//  Called every time the user clicks a card.
//  Guard clauses prevent illegal flips:
//    - Board is locked (mismatch delay is active)
//    - Card is already permanently matched
//    - Card is already in the flipped buffer
//    - Two cards are already flipped (waiting for lock to clear)
// ═══════════════════════════════════════════════════════════════
function flipCard(card) {
  // ── Guard clauses ──────────────────────────────────────────
  if (locked)                                      return; // Board locked
  if (card.element.classList.contains('matched'))  return; // Already matched
  if (card.element.classList.contains('flipped'))  return; // Already flipped
  if (flipped.length === 2)                        return; // Two cards pending

  // Start the timer the very first time a card is clicked
  if (!gameStarted) startTimer();

  // Visually flip the card (CSS transition handles the animation)
  card.element.classList.add('flipped');
  flipped.push(card);

  // Once two cards are face-up, evaluate the pair
  if (flipped.length === 2) checkMatch();
}

// ═══════════════════════════════════════════════════════════════
//  checkMatch()
//
//  Compares the symbols of the two flipped cards.
//
//  Match  → add 'matched' class to both, increment counter,
//            check win condition, clear flipped buffer.
//  No match → add 'wrong' class for visual feedback, lock board,
//              flip both cards back after 900 ms, unlock board.
// ═══════════════════════════════════════════════════════════════
function checkMatch() {
  const [a, b] = flipped;
  moves++;
  movesDisplay.textContent = moves;

  if (a.symbol === b.symbol) {
    // ✅ Pair matched!
    a.element.classList.add('matched');
    b.element.classList.add('matched');
    matched++;
    pairsDisplay.textContent = `${matched}/${totalPairs}`;
    flipped = []; // Clear buffer immediately — no delay needed

    // All pairs found → trigger win screen
    if (matched === totalPairs) showWin();

  } else {
    // ❌ No match — show red feedback then flip back
    locked = true;
    a.element.classList.add('wrong');
    b.element.classList.add('wrong');

    setTimeout(() => {
      a.element.classList.remove('flipped', 'wrong');
      b.element.classList.remove('flipped', 'wrong');
      flipped = [];
      locked  = false;
    }, 900); // 900 ms: long enough to register, short enough to stay fun
  }
}

// ═══════════════════════════════════════════════════════════════
//  startTimer()
//
//  Begins a 1-second interval that increments 'seconds' and
//  updates the timer display in M:SS format.
// ═══════════════════════════════════════════════════════════════
function startTimer() {
  gameStarted = true;
  timerID = setInterval(() => {
    seconds++;
    const m = Math.floor(seconds / 60);
    const s = String(seconds % 60).padStart(2, '0'); // Zero-pad seconds
    timerDisplay.textContent = `${m}:${s}`;
  }, 1000);
}

// ═══════════════════════════════════════════════════════════════
//  stopTimer()
//
//  Clears the running interval to freeze the clock display.
// ═══════════════════════════════════════════════════════════════
function stopTimer() {
  clearInterval(timerID);
  timerID = null;
}

// ═══════════════════════════════════════════════════════════════
//  showWin()
//
//  Freezes the timer, populates win-screen stats with final
//  move count and elapsed time, then fades the overlay in.
// ═══════════════════════════════════════════════════════════════
function showWin() {
  stopTimer();
  document.getElementById('win-moves').textContent = moves;
  document.getElementById('win-time').textContent  = timerDisplay.textContent;
  winOverlay.classList.add('visible');
}

// ═══════════════════════════════════════════════════════════════
//  resetGame()
//
//  Resets every piece of game state back to its initial value,
//  hides the win overlay, stops the timer, and rebuilds the grid.
//  Attached to both the Restart button and the Play Again button.
// ═══════════════════════════════════════════════════════════════
function resetGame() {
  // Reset all state
  flipped     = [];
  matched     = 0;
  moves       = 0;
  locked      = false;
  seconds     = 0;
  gameStarted = false;

  // Reset all stat displays
  movesDisplay.textContent = '0';
  timerDisplay.textContent = '0:00';
  pairsDisplay.textContent = `0/${totalPairs}`;

  stopTimer();                           // Kill any running interval
  winOverlay.classList.remove('visible'); // Hide win screen
  buildGrid();                           // Rebuild with freshly shuffled cards
}

// ═══════════════════════════════════════════════════════════════
//  toggleGridSize()
//
//  Switches between 4×4 (8 pairs) and 6×6 (18 pairs),
//  then calls resetGame() to apply the change immediately.
// ═══════════════════════════════════════════════════════════════
function toggleGridSize() {
  gridSize = gridSize === 4 ? 6 : 4;
  resetGame();
}

// ── Initialise on page load ────────────────────────────────────
buildGrid();
