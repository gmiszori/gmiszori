import { CELLS, botMove, cellIndex, cellName, lineThrough } from "./bot.mjs";

/** Every title the game reacts to starts with this; all other issues are left alone. */
export const PREFIX = "amőba:";

// How many played issues to remember, so that a run that failed halfway
// can finish replying without playing the same move twice.
const REMEMBER = 50;

/** The board as an array of "X", "O" and null, with the winning line and the last cell played. */
export function boardOf(state) {
  const board = Array(CELLS).fill(null);
  let last = null;
  for (const { x, o } of state.moves) {
    board[(last = cellIndex(x))] = "X";
    if (o) board[(last = cellIndex(o))] = "O";
  }
  return { board, last, line: last === null ? null : lineThrough(board, last) };
}

/**
 * Plays one issue. Changes `state` and returns the reply for the player.
 * Titles come from strangers: only "amőba: C9" and "amőba: new game" do anything.
 */
export function playIssue(state, { number, title, login }, random = Math.random) {
  const done = state.answered.find((a) => a.issue === number);
  if (done) return done.reply;
  const before = state.moves.length;
  const reply = act(state, title.normalize("NFC").slice(PREFIX.length).trim(), login, random);
  // Rejected moves are not saved, so they don't cause a commit.
  if (state.moves.length !== before) state.answered = [...state.answered, { issue: number, reply }].slice(-REMEMBER);
  return reply;
}

function act(state, command, login, random) {
  if (command === "new game") {
    if (!state.result) return "This game isn't over yet, so the board stays as it is.";
    state.moves = [];
    state.result = null;
    return "New game! The board is empty and it's your turn.";
  }
  const cell = cellIndex(command);
  if (cell < 0) return "I don't know that move. Please click a square on the board instead of typing a title.";
  if (state.result) return "This game is already over. Start a new one from the board.";

  const { board } = boardOf(state);
  if (board[cell]) return `${command} is already taken. Someone may have been faster: reload the page to see the current board.`;

  const move = { x: command, o: null, by: login };
  board[cell] = "X";
  state.moves.push(move);
  if (lineThrough(board, cell)) return finish(state, "visitors", `You played ${command}. **Five in a row, you beat Amőbot!**`);
  if (board.every(Boolean)) return finish(state, "draws", `You played ${command}. The board is full: a draw.`);

  const answer = botMove(board, "O", random);
  board[answer] = "O";
  move.o = cellName(answer);
  const played = `You played ${command} and Amőbot answered with ${move.o}.`;
  if (lineThrough(board, answer)) return finish(state, "amobot", `${played} That's five in a row for Amőbot.`);
  if (board.every(Boolean)) return finish(state, "draws", `${played} The board is full: a draw.`);
  return played;
}

function finish(state, winner, reply) {
  state.result = winner;
  state.score[winner]++;
  return reply;
}
