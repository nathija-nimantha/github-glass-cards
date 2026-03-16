import "dotenv/config";
import Star from "lucide-static/dist/esm/icons/star.js";
import GitFork from "lucide-static/dist/esm/icons/git-fork.js";
import GitCommitHorizontal from "lucide-static/dist/esm/icons/git-commit-horizontal.js";
import GitPullRequest from "lucide-static/dist/esm/icons/git-pull-request.js";
import Bug from "lucide-static/dist/esm/icons/bug.js";
import FolderGit2 from "lucide-static/dist/esm/icons/folder-git-2.js";
import Users from "lucide-static/dist/esm/icons/users.js";
import ChartLine from "lucide-static/dist/esm/icons/chart-line.js";
import Flame from "lucide-static/dist/esm/icons/flame.js";
import Trophy from "lucide-static/dist/esm/icons/trophy.js";
import Zap from "lucide-static/dist/esm/icons/zap.js";
import Code2 from "lucide-static/dist/esm/icons/code-xml.js";
import CircleDot from "lucide-static/dist/esm/icons/circle-dot.js";

// Shared utilities used by all card endpoints

const LUCIDE_ICONS = {
  star: Star,
  fork: GitFork,
  commit: GitCommitHorizontal,
  pr: GitPullRequest,
  issue: Bug,
  repo: FolderGit2,
  people: Users,
  graph: ChartLine,
  flame: Flame,
  trophy: Trophy,
  zap: Zap,
  code: Code2,
  lang: CircleDot,
};

function getSvgInner(svg = "") {
  const match = svg.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
  return match ? match[1].trim() : "";
}

const LUCIDE_INNER = Object.fromEntries(
  Object.entries(LUCIDE_ICONS).map(([name, svg]) => [name, getSvgInner(svg)])
);

/**
 * Render a Lucide icon from the third-party `lucide-static` package.
 * @param {string} name  - icon key from LUCIDE_ICONS
 * @param {number} x     - left edge of icon box (SVG units)
 * @param {number} y     - top edge of icon box (SVG units)
 * @param {string} color - stroke color
 * @param {number} size  - rendered icon size in px (Lucide source uses 24 viewBox)
 */
export function svgIcon(name, x, y, color, size = 14) {
  const inner = LUCIDE_INNER[name];
  if (!inner) return "";
  const s = (size / 24).toFixed(4);
  return `<g transform="translate(${(+x).toFixed(2)},${(+y).toFixed(2)}) scale(${s})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
}

export const THEMES = {
  dark: {
    bg: "#0d1117",
    card: "#161b22",
    border: "#30363d",
    text: "#c9d1d9",
    sub: "#8b949e",
    accent: "#58a6ff",
    green: "#3fb950",
    orange: "#ffa657",
    red: "#ff7b72",
    purple: "#d2a8ff",
  },
  light: {
    bg: "#ffffff",
    card: "#f6f8fa",
    border: "#d0d7de",
    text: "#24292f",
    sub: "#57606a",
    accent: "#0969da",
    green: "#1a7f37",
    orange: "#bc4c00",
    red: "#cf222e",
    purple: "#8250df",
  },
  tokyonight: {
    bg: "#1a1b27",
    card: "#24283b",
    border: "#414868",
    text: "#a9b1d6",
    sub: "#565f89",
    accent: "#7aa2f7",
    green: "#9ece6a",
    orange: "#ff9e64",
    red: "#f7768e",
    purple: "#bb9af7",
  },
};

export function getTheme(name = "dark") {
  return THEMES[name] || THEMES.dark;
}

export function escapeXml(str = "") {
  return String(str).replace(/[<>&'"]/g, (c) =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c])
  );
}

export function errorSvg(message, theme = "dark") {
  const p = getTheme(theme);
  return `<svg width="420" height="80" viewBox="0 0 420 80" xmlns="http://www.w3.org/2000/svg">
  <rect width="420" height="80" fill="${p.bg}" rx="12"/>
  <text x="20" y="30" fill="${p.red}" font-size="13" font-family="Segoe UI,Arial,sans-serif" font-weight="600">Error</text>
  <text x="20" y="54" fill="${p.sub}" font-size="12" font-family="Segoe UI,Arial,sans-serif">${escapeXml(message)}</text>
</svg>`;
}

export function sendErrorSvg(res, message, theme = "dark", maxAge = 0) {
  sendSvg(res, errorSvg(message, theme), maxAge);
}

export async function fetchGitHub(query, variables, token) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });
  return res.json();
}

export function sendSvg(res, svg, maxAge = 3600) {
  res.setHeader("Content-Type", "image/svg+xml");
  res.setHeader("Cache-Control", `public, s-maxage=${maxAge}, stale-while-revalidate=86400`);
  res.status(200).send(svg);
}
