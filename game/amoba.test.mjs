// Run with `node --test game/amoba.test.mjs`. Needs nothing installed.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

import { CELLS, botMove, cellIndex, cellName, lineThrough } from "./bot.mjs";
import { boardOf, playIssue } from "./game.mjs";
import { updateReadme } from "./readme.mjs";

const fresh = () => ({ moves: [], result: null, score: { visitors: 0, amobot: 0, draws: 0 }, answered: [] });
let number = 0;
const play = (state, command, login = "ada", random) =>
  playIssue(state, { number: ++number, title: `amőba: ${command}`, login }, random);
const template = "a\n<!-- amoba:board -->\n<!-- /amoba:board -->\nb\n<!-- amoba:text -->\n<!-- /amoba:text -->\nc\n";

/** A board with the named cells filled. */
function boardWith(xs, os) {
  const board = Array(CELLS).fill(null);
  for (const c of xs) board[cellIndex(c)] = "X";
  for (const c of os) board[cellIndex(c)] = "O";
  return board;
}

test("cell names and numbers match", () => {
  for (let c = 0; c < CELLS; c++) assert.equal(cellIndex(cellName(c)), c);
  for (const bad of ["", "A0", "A14", "N1", "a1", "A01", "A1 ", "1A"]) assert.equal(cellIndex(bad), -1, bad);
});

test("Amőbot blocks a four at the edge and takes its own win first", () => {
  for (let i = 0; i < 20; i++) {
    const random = () => i / 20;
    assert.equal(cellName(botMove(boardWith(["A1", "B1", "C1", "D1"], ["G7"]), "O", random)), "E1");
    assert.equal(cellName(botMove(boardWith(["A1", "B1", "C1", "D1"], ["A3", "B3", "C3", "D3"]), "O", random)), "E3");
  }
});

test("rows don't wrap around the edge", () => {
  assert.equal(lineThrough(boardWith(["K1", "L1", "M1", "A2", "B2"], []), cellIndex("M1")), null);
  assert.equal(lineThrough(boardWith(["A9", "B8", "C7", "D6", "E5"], []), cellIndex("C7")).length, 5);
});

test("a move gets an answer", () => {
  const state = fresh();
  assert.match(play(state, "G7"), /^You played G7 and Amőbot answered with [A-M]\d+\.$/);
  assert.equal(state.moves[0].by, "ada");
  assert.equal(boardOf(state).board.filter(Boolean).length, 2);
});

test("bad titles and taken squares change nothing", () => {
  const state = fresh();
  play(state, "G7");
  const before = JSON.stringify(state);
  for (const t of ["G7", state.moves[0].o, "Z99", "", "$(rm -rf /)", "`id`", "new game", "<script>"]) play(state, t);
  assert.equal(JSON.stringify(state), before);
});

test("the same issue is never played twice", () => {
  const state = fresh();
  const issue = { number: 1, title: "amőba: G7", login: "ada" };
  const reply = playIssue(state, issue);
  assert.equal(playIssue(state, issue), reply);
  assert.equal(state.moves.length, 1);
});

test("winning ends the game, counts once and allows a new one", () => {
  const state = fresh();
  state.moves = ["A1", "B1", "C1", "D1"].map((x, i) => ({ x, o: `${"ABCD"[i]}13`, by: "ada" }));
  assert.match(play(state, "E1"), /you beat Amőbot/);
  assert.deepEqual(state.score, { visitors: 1, amobot: 0, draws: 0 });
  assert.match(play(state, "G7"), /already over/);
  const readme = updateReadme(template, state, "o/r");
  assert.equal(readme.match(/x-win/g).length, 10); // five squares, two sizes
  assert.ok(!readme.includes("%3A%20G7"));
  assert.match(readme, /\*\*Visitors won!\*\*.*new%20game/);
  play(state, "new game");
  assert.deepEqual([state.moves.length, state.result, state.score.visitors], [0, null, 1]);
});

test("random games always end properly", () => {
  for (let g = 0; g < 200; g++) {
    const state = fresh();
    while (!state.result) {
      const free = boardOf(state).board.flatMap((m, i) => (m ? [] : [i]));
      play(state, cellName(free[Math.floor(Math.random() * free.length)]));
    }
    assert.equal(state.score[state.result], 1);
  }
});

test("the README keeps the rest and only uses images that exist", () => {
  const state = fresh();
  for (const c of ["G7", "M13", "M1", "A13", "A1"]) play(state, c, "ada-l");
  const once = updateReadme(template, state, "o/r");
  assert.equal(updateReadme(once, state, "o/r"), once);
  assert.match(once, /^a\n[^]*\nb\n[^]*\nc\n$/);
  assert.match(once, /This game: \[@ada-l\]\(https:\/\/github\.com\/ada-l\) G7/);
  const files = new Set(readdirSync("assets/board", { recursive: true }));
  for (const [, f] of once.matchAll(/assets\/board\/([\w/-]+\.svg)/g)) assert.ok(files.has(f), f);
  // A size that differs from the image would stretch it.
  for (const [, w, h, f] of once.matchAll(/width="(\d+)" height="(\d+)" (?:src|srcset)="[^"]*(assets[^"]+)"/g)) {
    assert.ok(readFileSync(f, "utf8").includes(`width="${w}" height="${h}"`), f);
  }
  assert.throws(() => updateReadme("nothing here", state, "o/r"), /README\.md needs/);
});

test("the published README matches the saved game", () => {
  const readme = readFileSync("README.md", "utf8");
  assert.equal(updateReadme(readme, JSON.parse(readFileSync("game/state.json", "utf8")), "gmiszori/gmiszori"), readme);
});
