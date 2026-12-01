import "dotenv/config";
import LucideCjs from "lucide-static/dist/cjs/lucide-static.js";

// Shared utilities used by all card endpoints

const Lucide = LucideCjs?.default || LucideCjs;

const LUCIDE_ICONS = {
  star: Lucide.Star,
  fork: Lucide.GitFork,
  commit: Lucide.GitCommitHorizontal,
  pr: Lucide.GitPullRequest,
  issue: Lucide.Bug,
  repo: Lucide.FolderGit2,
  people: Lucide.Users,
  graph: Lucide.ChartLine,
  flame: Lucide.Flame,
  trophy: Lucide.Trophy,
  zap: Lucide.Zap,
  code: Lucide.CodeXml,
  lang: Lucide.CircleDot,
  snake: Lucide.Worm,
  linkedin: Lucide.Linkedin,
  instagram: Lucide.Instagram,
  github: Lucide.Github,
  twitter: Lucide.Twitter,
  youtube: Lucide.Youtube,
  facebook: Lucide.Facebook,
  mail: Lucide.Mail,
  globe: Lucide.Globe,
  link: Lucide.Link,
  eye: Lucide.Eye,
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
/** Whether `name` is an icon `svgIcon` can draw. */
export function hasIcon(name) {
  return Boolean(LUCIDE_INNER[name]);
}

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
    glass: { base: "#0d1117", baseOp: 0.88, fill: 0.06, sheen: 0.12, rim: 0.55, edgeOp: 0.55, glow: 0.38 },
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
    glass: { base: "#e9edf2", baseOp: 0.92, fill: 0.5, sheen: 0.55, rim: 1, edgeOp: 0.14, glow: 0.3 },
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
    glass: { base: "#1a1b27", baseOp: 0.88, fill: 0.06, sheen: 0.12, rim: 0.55, edgeOp: 0.55, glow: 0.38 },
  },
};

// System font stack: SF Pro on Apple devices, sensible fallbacks elsewhere.
export const FONT = "-apple-system,BlinkMacSystemFont,'SF Pro Text','Segoe UI',Helvetica,Arial,sans-serif";

export function getTheme(name = "dark") {
  return THEMES[name] || THEMES.dark;
}

// Query parameters that override one colour of the chosen theme, e.g. ?accent=ff6b6b
const COLOR_PARAMS = ["text", "accent", "green", "orange", "red", "purple"];

/** "fa0" / "#ffaa00" → "#ffaa00"; anything else → null. Always six digits, since alpha is appended later. */
function parseHex(value) {
  const hex = String(value || "").trim().replace(/^#/, "");
  if (/^[0-9a-f]{6}$/i.test(hex)) return `#${hex.toLowerCase()}`;
  if (/^[0-9a-f]{3}$/i.test(hex)) return `#${[...hex].map((c) => c + c).join("").toLowerCase()}`;
  return null;
}

/**
 * Theme for a request: ?theme= picks the palette, and ?text, ?accent, ?green,
 * ?orange, ?red, ?purple and ?bg (the window tint) each replace one colour.
 */
export function themeFrom(query = {}) {
  const base = getTheme((query.theme || "dark").trim());
  const theme = { ...base, glass: { ...base.glass } };
  for (const key of COLOR_PARAMS) {
    const color = parseHex(query[key]);
    if (color) theme[key] = color;
  }
  const bg = parseHex(query.bg);
  if (bg) theme.glass.base = bg;
  return theme;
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
  <text x="20" y="30" fill="${p.red}" font-size="13" font-family="${FONT}" font-weight="600">Error</text>
  <text x="20" y="54" fill="${p.sub}" font-size="12" font-family="${FONT}">${escapeXml(message)}</text>
</svg>`;
}

export function sendErrorSvg(res, message, theme = "dark", maxAge = 0) {
  sendSvg(res, errorSvg(message, theme), maxAge);
}

/**
 * Query the GitHub GraphQL API and normalise failures into a readable error.
 *
 * Returns `{ data, error }`:
 *   - `error` is a human-readable string when the request failed (bad token,
 *     rate limit, GraphQL error, network error) and `data` is null.
 *   - `data` is the GraphQL `data` object on success and `error` is null.
 *
 * Without this, an invalid token (HTTP 401 "Bad credentials") leaves
 * `data.user` undefined, which callers used to report as "User not found" —
 * a misleading message that masks a token/config problem.
 */
export async function fetchGitHub(query, variables, token) {
  let res;
  try {
    res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, variables }),
    });
  } catch {
    return { data: null, error: "Could not reach the GitHub API" };
  }

  let json = {};
  try {
    json = await res.json();
  } catch {
    json = {};
  }

  // HTTP-level failures return a REST-style { message } body, not GraphQL data.
  if (!res.ok) {
    if (res.status === 401) return { data: null, error: "Invalid GITHUB_TOKEN (bad credentials)" };
    if (res.status === 403) return { data: null, error: "GitHub token lacks scope or rate limit hit" };
    return { data: null, error: json?.message || `GitHub API error (${res.status})` };
  }

  // GraphQL-level errors (e.g. NOT_FOUND for a missing user) come back HTTP 200.
  if (Array.isArray(json?.errors) && json.errors.length) {
    return { data: null, error: json.errors[0]?.message || "GitHub GraphQL error" };
  }

  return { data: json?.data || null, error: null };
}

export function sendSvg(res, svg, maxAge = 3600) {
  res.setHeader("Content-Type", "image/svg+xml");
  res.setHeader("Cache-Control", `public, s-maxage=${maxAge}, stale-while-revalidate=86400`);
  res.status(200).send(svg);
}
