/**
 * Draws the board images into assets/board. Only needed after a change here:
 *   node game/draw-images.mjs
 *
 * The background is transparent and the colours read well on both white and
 * dark, so one set of images serves every GitHub theme.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";

import { LETTERS, SIZE } from "./bot.mjs";

const OUT = "assets/board";
const X = "#3f7ff5";
const O = "#e5443f";
const GREY = "#7d8590";

const SETS = [
  { dir: OUT, w: 23, h: 23, side: 18, top: 21, font: 11 },
  // 21 px is a line of text; lower rows would leave gaps between them.
  { dir: `${OUT}/small`, w: 18, h: 21, side: 13, top: 21, font: 10 },
];

const svg = (w, h, body = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>\n`;

function square({ w, h }, look, right, bottom) {
  const [mark, state] = look.split("-");
  const color = mark === "x" ? X : O;
  const back = state === "win" ? color : state === "last" ? GREY : null;
  const ink = state === "win" ? "#fff" : color;
  const [cx, cy, r] = [w / 2 + 0.5, h / 2 + 0.5, w * 0.19];
  const lines = `M0 .5H${w}M.5 0V${h}${right ? `M${w - 0.5} 0V${h}` : ""}${bottom ? `M0 ${h - 0.5}H${w}` : ""}`;
  return svg(
    w,
    h,
    (back ? `<path fill="${back}"${state === "last" ? ' fill-opacity=".22"' : ""} d="M0 0H${w}V${h}H0z"/>` : "") +
      `<path stroke="${GREY}" stroke-opacity=".38" d="${lines}"/>` +
      (mark === "x"
        ? `<path stroke="${ink}" stroke-width="2.5" stroke-linecap="round" d="M${cx - r} ${cy - r}L${cx + r} ${cy + r}M${cx + r} ${cy - r}L${cx - r} ${cy + r}"/>`
        : "") +
      (mark === "o" ? `<circle fill="none" stroke="${ink}" stroke-width="2.5" cx="${cx}" cy="${cy}" r="${r * 1.1}"/>` : ""),
  );
}

function label(w, h, font, x, y, anchor, text) {
  const style = `font-family="-apple-system,'Segoe UI',Helvetica,Arial,sans-serif" font-size="${font}" text-anchor="${anchor}" fill="${GREY}"`;
  return svg(w, h, text && `<text x="${x}" y="${y}" ${style}>${text}</text>`);
}

rmSync(OUT, { recursive: true, force: true });
for (const set of SETS) {
  const { dir, w, h, side, top, font } = set;
  mkdirSync(dir, { recursive: true });
  const save = (name, content) => writeFileSync(`${dir}/${name}.svg`, content);
  for (const look of ["empty", "x", "o", "x-last", "o-last", "x-win", "o-win"]) {
    for (const right of [false, true]) {
      for (const bottom of [false, true]) {
        save(look + (right ? "-right" : "") + (bottom ? "-bottom" : ""), square(set, look, right, bottom));
      }
    }
  }
  save("corner", svg(side, top));
  for (const l of LETTERS) save(l, label(w, top, font, w / 2, 15, "middle", l));
  for (let n = 1; n <= SIZE; n++) save(n, label(side, h, font, side - (side > 15 ? 5 : 3), h / 2 + 4, "end", n));
}
writeFileSync(`${OUT}/none.svg`, svg(0, 1));
writeFileSync(`${OUT}/wide.svg`, svg(2000, 20));
