/**
 * The rules and Amőbot, taken from github.com/gmiszori/amoeba
 * (client/src/scripts/bot.ts). One difference: this board has edges, so
 * five-cell windows that leave the board don't count.
 */

export const SIZE = 13;
export const CELLS = SIZE * SIZE;
export const LETTERS = "ABCDEFGHIJKLM";
const WIN_LENGTH = 5;

// Scores for a window by how many marks it would hold: ATTACK counts the bot's
// marks including the one being placed, DEFEND the visitors' marks.
const ATTACK = [0, 1, 20, 300, 6_000, 1_000_000];
const DEFEND = [0, 2, 40, 2_500, 200_000];
// Below this best score nothing is urgent, so any move close to the best will do.
const CASUAL = 2_000;

const DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]];

const inside = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
const at = (board, x, y) => (inside(x, y) ? board[y * SIZE + x] : null);

/** "C9" for column C, row 9. */
export const cellName = (cell) => LETTERS[cell % SIZE] + (Math.floor(cell / SIZE) + 1);

/** The cell for a name such as "C9", or -1 if there is no such cell. */
export function cellIndex(name) {
  const m = /^([A-M])(1[0-3]|[1-9])$/.exec(name);
  return m ? (Number(m[2]) - 1) * SIZE + LETTERS.indexOf(m[1]) : -1;
}

/** Picks the cell where `me` plays next. The board must not be empty or full. */
export function botMove(board, me, random = Math.random) {
  const options = new Map();
  let best = 0;
  board.forEach((mark, i) => {
    if (!mark) return;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const x = (i % SIZE) + dx;
        const y = Math.floor(i / SIZE) + dy;
        const cell = y * SIZE + x;
        if (!inside(x, y) || board[cell] || options.has(cell)) continue;
        const s = score(board, x, y, me);
        options.set(cell, s);
        best = Math.max(best, s);
      }
    }
  });
  const threshold = best < CASUAL ? best * 0.75 : best;
  const picks = [...options].filter(([, s]) => s >= threshold);
  return picks[Math.floor(random() * picks.length)][0];
}

function score(board, x, y, me) {
  let total = 0;
  for (const [dx, dy] of DIRECTIONS) {
    for (let k = 0; k < WIN_LENGTH; k++) {
      let mine = 0;
      let theirs = 0;
      // Windows are straight, so both ends inside means all of it is.
      if (!inside(x - k * dx, y - k * dy) || !inside(x + (4 - k) * dx, y + (4 - k) * dy)) continue;
      for (let i = 0; i < WIN_LENGTH; i++) {
        const mark = at(board, x + (i - k) * dx, y + (i - k) * dy);
        if (mark === me) mine++;
        else if (mark) theirs++;
      }
      if (theirs === 0) total += ATTACK[mine + 1];
      else if (mine === 0) total += DEFEND[theirs];
    }
  }
  return total;
}

/** The five or more cells in a row through `cell`, or null. */
export function lineThrough(board, cell) {
  const x = cell % SIZE;
  const y = Math.floor(cell / SIZE);
  const mark = board[cell];
  for (const [dx, dy] of DIRECTIONS) {
    let [sx, sy] = [x, y];
    while (at(board, sx - dx, sy - dy) === mark) [sx, sy] = [sx - dx, sy - dy];
    const line = [];
    for (; at(board, sx, sy) === mark; sx += dx, sy += dy) line.push(sy * SIZE + sx);
    if (line.length >= WIN_LENGTH) return line;
  }
  return null;
}
