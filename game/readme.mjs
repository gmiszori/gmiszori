import { LETTERS, SIZE, cellName } from "./bot.mjs";
import { PREFIX, boardOf } from "./game.mjs";

/** Image sizes in pixels: squares are w × h, row numbers side × h, column letters w × top. */
export const LARGE = { w: 23, h: 23, side: 18, top: 21 };
// 21 px is a line of text; lower rows would leave gaps between them.
export const SMALL = { w: 18, h: 21, side: 13, top: 21 };

/** Replaces the two marked parts of the README; everything else is left as it is. */
export function updateReadme(readme, state, repo) {
  return replacePart(replacePart(readme, "board", boardPart(state, repo)), "text", textPart(state, repo));
}

function replacePart(readme, name, content) {
  const [start, end] = [`<!-- amoba:${name} -->`, `<!-- /amoba:${name} -->`];
  const from = readme.indexOf(start);
  const to = readme.indexOf(end);
  if (from < 0 || to < from) throw new Error(`README.md needs ${start} followed by ${end}`);
  return `${readme.slice(0, from + start.length)}\n${content}\n${readme.slice(to)}`;
}

/** Opens a new issue with the title filled in; the text comes from .github/ISSUE_TEMPLATE/amoba.md. */
const issueUrl = (repo, command) =>
  `https://github.com/${repo}/issues/new?template=amoba.md&amp;title=${encodeURIComponent(`${PREFIX} ${command}`)}`;

// The full address: GitHub sends relative ones through a slow redirect.
const images = (repo) => `https://raw.githubusercontent.com/${repo}/main/assets/board`;

// Phones get narrower squares. Keep them small: a row that does not fit breaks apart.
// The sizes keep every square in its place while the images are still loading.
const picture = (repo, file, alt, width = "w", height = "h") =>
  `<picture><source media="(max-width: 480px)" width="${SMALL[width]}" height="${SMALL[height]}" srcset="${images(repo)}/small/${file}.svg">` +
  `<img align="top" alt="${alt}" width="${LARGE[width]}" height="${LARGE[height]}" src="${images(repo)}/${file}.svg"></picture>`;

// On narrow screens this invisible image is as wide as the page. It stretches
// the frame, which centres the board and keeps text from squeezing in beside it.
const filler = (repo) =>
  `<picture><source media="(min-width: 1012px)" srcset="${images(repo)}/none.svg">` +
  `<img alt="" src="${images(repo)}/wide.svg"></picture>`;

function boardPart(state, repo) {
  const { board, last, line } = boardOf(state);
  // Spaces between the images would show as gaps, so a row is one long line.
  const rows = [picture(repo, "corner", "", "side", "top") + [...LETTERS].map((l) => picture(repo, l, "", "w", "top")).join("")];
  for (let y = 0; y < SIZE; y++) {
    let row = picture(repo, y + 1, "", "side");
    for (let x = 0; x < SIZE; x++) {
      const cell = y * SIZE + x;
      const mark = board[cell];
      const look = !mark ? "empty" : mark.toLowerCase() + (line?.includes(cell) ? "-win" : cell === last ? "-last" : "");
      const edge = (x === SIZE - 1 ? "-right" : "") + (y === SIZE - 1 ? "-bottom" : "");
      const image = picture(repo, look + edge, `${cellName(cell)}${mark ? ` ${mark}` : ""}`);
      row += mark || state.result ? image : `<a href="${issueUrl(repo, cellName(cell))}">${image}</a>`;
    }
    rows.push(row);
  }
  return `<table align="right"><tr><td align="center">${filler(repo)}<wbr>${rows.join("<br>\n")}<wbr>${filler(repo)}</td></tr></table>`;
}

function textPart(state, repo) {
  const lastMove = state.moves.at(-1);
  const again = `[Start a new game](${issueUrl(repo, "new game").replace("&amp;", "&")}).`;
  const status = {
    visitors: () => `**Visitors won!** ${player(lastMove.by)} finished it with ${lastMove.x}. ${again}`,
    amobot: () => `**Amőbot won** with ${lastMove.o}. ${again}`,
    draws: () => `A draw: the board is full. ${again}`,
  }[state.result]?.() ??
    (lastMove
      ? `Your turn. You are **✕**. Amőbot answered ${lastMove.x} with ${lastMove.o}.`
      : "Your turn. You are **✕**, Amőbot is **○**. You start.");

  const { visitors, amobot, draws } = state.score;
  const parts = [
    status,
    "Five in a row wins. Click a square and submit the issue that opens.<br>\n" +
      "All visitors play this one game together.<br>\n" +
      "To play on your own, go to [amoeba.miszori.dev](https://amoeba.miszori.dev).",
    `Visitors **${visitors}** · Amőbot **${amobot}** · draws **${draws}**`,
  ];
  if (lastMove) parts.push(`This game: ${history(state.moves)}`);
  return `\n${parts.join("\n\n")}\n`;
}

const player = (login) => `[@${login}](https://github.com/${login})`;

/** All visitor moves in order; several in a row by the same player are grouped. */
function history(moves) {
  const groups = [];
  for (const { by, x } of moves) {
    if (groups.at(-1)?.by === by) groups.at(-1).cells.push(x);
    else groups.push({ by, cells: [x] });
  }
  return groups.map((g) => `${player(g.by)} ${g.cells.join(", ")}`).join(" · ");
}
