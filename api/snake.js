import { snake } from "./_cards.js";
import { sendErrorSvg, sendSvg, themeFrom } from "./_shared.js";

const MAX_BYTES = 1_000_000;

// Wraps the snake animation that the Platane/snk GitHub Action publishes to a
// repo's `output` branch. By default that is the profile repo, <user>/<user>.
//   ?username=  GitHub login (required)
//   ?repo=      repository holding the output branch (default: username)
//   ?file=      file on that branch (default: github-snake-dark.svg)
export default async function handler(req, res) {
  const username = (req.query.username || "").trim();
  const themeName = (req.query.theme || "dark").trim();
  const repo = (req.query.repo || username).trim();
  const file = (req.query.file || "github-snake-dark.svg").trim();

  if (!username) return sendErrorSvg(res, "?username= is required", themeName);
  // Strict names keep the fetch pinned to one file on raw.githubusercontent.com.
  if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(username) || !/^[\w.-]{1,100}$/.test(repo) || !/^[\w-][\w.-]{0,99}\.svg$/.test(file)) {
    return sendErrorSvg(res, "Invalid username, repo or file", themeName);
  }

  let raw;
  try {
    const upstream = await fetch(`https://raw.githubusercontent.com/${username}/${repo}/output/${file}`);
    if (!upstream.ok) return sendErrorSvg(res, `Snake SVG not found on ${username}/${repo}@output`, themeName);
    raw = await upstream.text();
  } catch {
    return sendErrorSvg(res, "Could not fetch the snake SVG", themeName);
  }

  const svg = raw.length <= MAX_BYTES ? snake(username, raw, themeFrom(req.query)) : null;
  if (!svg) return sendErrorSvg(res, "That file is not a snk snake SVG", themeName);

  // The artwork comes from a third-party repo, so make sure it can only ever
  // style itself — no scripts or external loads if the URL is opened directly.
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'");
  sendSvg(res, svg);
}
