/**
 * Run by .github/workflows/amoba.yml when someone opens an issue, and a few
 * times a day. Plays the open amőba issues, saves the result as one commit,
 * then replies and closes.
 *
 * It takes all open issues, not only the one that started it, so moves that an
 * earlier run could not finish are picked up too.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

import { PREFIX, playIssue } from "./game.mjs";
import { updateReadme } from "./readme.mjs";

// Oldest first; the rest waits for the next run. Must stay below REMEMBER in
// game.mjs, or a failed run could forget moves it has already played.
const MAX_ISSUES = 25;

const { GITHUB_TOKEN, GITHUB_REPOSITORY: repo, GITHUB_EVENT_PATH, GITHUB_API_URL = "https://api.github.com" } = process.env;

async function github(method, path, body) {
  const res = await fetch(`${GITHUB_API_URL}/repos/${repo}${path}`, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${GITHUB_TOKEN}`,
      "x-github-api-version": "2022-11-28",
    },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`, { cause: res.status });
  return res.json();
}

const git = (...args) => execFileSync("git", args, { stdio: "inherit" });

async function openIssues() {
  const issues = await github("GET", "/issues?state=open&sort=created&direction=asc&per_page=100");
  // The list can lag a moment behind, so make sure the new issue is in it.
  // Scheduled and manual runs have no issue.
  const { issue } = JSON.parse(readFileSync(GITHUB_EVENT_PATH, "utf8"));
  if (issue && !issues.some((i) => i.number === issue.number)) {
    try {
      issues.push(await github("GET", `/issues/${issue.number}`));
    } catch (error) {
      // Deleted in the meantime: carry on with the others.
      if (error.cause !== 404 && error.cause !== 410) throw error;
    }
  }
  return issues
    .filter((i) => i.state === "open" && !i.pull_request && i.user?.type === "User" && i.title.normalize("NFC").startsWith(PREFIX))
    .slice(0, MAX_ISSUES);
}

const issues = await openIssues();
const state = JSON.parse(readFileSync("game/state.json", "utf8"));
const replies = issues.map((i) => playIssue(state, { number: i.number, title: i.title, login: i.user.login }));

writeFileSync("game/state.json", `${JSON.stringify(state, null, 2)}\n`);
writeFileSync("README.md", updateReadme(readFileSync("README.md", "utf8"), state, repo));

git("add", "README.md", "game/state.json");
let changed = false;
try {
  git("diff", "--cached", "--quiet");
} catch {
  changed = true;
}
if (changed) {
  git("config", "user.name", "github-actions[bot]");
  git("config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com");
  git("commit", "--quiet", "-m", "chore(amoba): update the board");
  // In case something else was pushed since the checkout.
  git("pull", "--quiet", "--rebase");
  git("push", "--quiet");
}

// Reply only once the move is saved. If a reply fails, the others still go out,
// and the next run finds that issue still open and tries again.
const profile = `https://github.com/${repo.split("/")[0]}`;
for (const [i, issue] of issues.entries()) {
  try {
    await github("POST", `/issues/${issue.number}/comments`, { body: `${replies[i]}\n\n[Back to the board](${profile})` });
    await github("PATCH", `/issues/${issue.number}`, { state: "closed" });
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
