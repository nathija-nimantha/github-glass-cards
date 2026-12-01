import {
  FONT,
  escapeXml,
  fetchGitHub,
  getTheme,
  sendErrorSvg,
  sendSvg,
  svgIcon,
} from "./_shared.js";

// Card renderers shared by every endpoint. Each card is drawn as a "liquid
// glass" panel in local coordinates (0,0 → CARD_W,CARD_H) so it can be served
// on its own or composed three-across inside the macOS-style window.

export const CARD_W = 296;
export const CARD_H = 292;
const CARD_R = 16;
const PAD = 18;
const HEADER_H = 64;

const LANG_COLORS = {
  JavaScript: "#f7df1e",
  TypeScript: "#3178c6",
  Python:     "#3572a5",
  Java:       "#b07219",
  Dart:       "#00b4ab",
  Kotlin:     "#a97bff",
  "C++":      "#f34b7d",
  C:          "#555555",
  "C#":       "#178600",
  PHP:        "#4f5d95",
  Go:         "#00add8",
  Rust:       "#dea584",
  Ruby:       "#701516",
  Swift:      "#f05138",
  HTML:       "#e34c26",
  CSS:        "#563d7c",
  SCSS:       "#c6538c",
  Shell:      "#89e051",
  Vue:        "#41b883",
  Svelte:     "#ff3e00",
  Lua:        "#000080",
  R:          "#198ce7",
  MATLAB:     "#e16737",
};

const QUERY = `
  query($login: String!) {
    user(login: $login) {
      name
      login
      createdAt
      followers { totalCount }
      repositories(ownerAffiliations: OWNER, isFork: false, first: 100) {
        totalCount
        nodes {
          stargazerCount
          forkCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges { size node { name } }
          }
        }
      }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
      }
    }
  }
`;

// ── Small helpers ───────────────────────────────────────────────────────────

const fmt = (n) => Number(n).toLocaleString("en-US");

function clip(str, max) {
  const s = String(str);
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

// Secondary text is the primary colour at reduced opacity, so it stays legible
// over whatever light happens to sit behind the glass.
const DIM = 0.62;

function text(x, y, str, { fill, size = 12, weight = 400, anchor = "start", dim = false } = {}) {
  const op = dim ? ` fill-opacity="${DIM}"` : "";
  return `<text x="${x}" y="${y}" fill="${fill}"${op} font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${escapeXml(str)}</text>`;
}

// ── Glass primitives ────────────────────────────────────────────────────────

function glassDefs(p) {
  const g = p.glass;
  return `
    <linearGradient id="gSheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="${g.sheen}"/>
      <stop offset="0.45" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="gRim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="${g.rim}"/>
      <stop offset="0.3" stop-color="#fff" stop-opacity="${g.rim * 0.2}"/>
      <stop offset="0.7" stop-color="#fff" stop-opacity="${g.rim * 0.1}"/>
      <stop offset="1" stop-color="#fff" stop-opacity="${g.rim * 0.6}"/>
    </linearGradient>
    <filter id="gBlur" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="50"/>
    </filter>`;
}

/** A translucent pane: faint tint, top sheen, and a specular rim. */
function glass(x, y, w, h, r, p, strength = 1) {
  const g = p.glass;
  return `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#fff" fill-opacity="${(g.fill * strength).toFixed(3)}"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#gSheen)"/>
  <rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="${r - 0.5}" fill="none" stroke="url(#gRim)"/>`;
}

/** Tinted base with soft blurred light behind it, so the glass has something to refract. */
function backdrop(x, y, w, h, r, p, id) {
  const g = p.glass;
  return `
  <clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath>
  <g clip-path="url(#${id})">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${g.base}" fill-opacity="${g.baseOp}"/>
    <g filter="url(#gBlur)">
      <ellipse cx="${x + w * 0.14}" cy="${y + h * 0.08}" rx="${w * 0.3}" ry="${h * 0.5}" fill="${p.accent}" fill-opacity="${g.glow}"/>
      <ellipse cx="${x + w * 0.88}" cy="${y + h * 0.98}" rx="${w * 0.3}" ry="${h * 0.5}" fill="${p.green}" fill-opacity="${g.glow * 0.65}"/>
    </g>
  </g>`;
}

function cardHeader(title, sub, p, badge, w = CARD_W) {
  return `
  ${text(PAD, 31, title, { fill: p.text, size: 15, weight: 700 })}
  ${text(PAD, 49, sub, { fill: p.text, dim: true, size: 11 })}
  ${badge}
  <line x1="${PAD}" y1="${HEADER_H}" x2="${w - PAD}" y2="${HEADER_H}" stroke="${p.text}" stroke-opacity="0.1"/>`;
}

function iconBadge(icon, color, p, w = CARD_W) {
  const cx = w - PAD - 17;
  const cy = 34;
  return `${glass(cx - 17, cy - 17, 34, 34, 17, p, 1.4)}
  ${svgIcon(icon, cx - 8, cy - 8, color, 16)}`;
}

// ── Stats card ──────────────────────────────────────────────────────────────

function calcRank({ commits, prs, issues, repos, stars, followers }) {
  const score = commits * 1.5 + prs * 3 + issues + repos * 0.5 + stars * 4 + followers;
  if (score >= 5000) return { rank: "S+", color: "#ff9e64" };
  if (score >= 2500) return { rank: "S", color: "#9ece6a" };
  if (score >= 1000) return { rank: "A+", color: "#7aa2f7" };
  if (score >= 500)  return { rank: "A",  color: "#bb9af7" };
  if (score >= 200)  return { rank: "B+", color: "#a9b1d6" };
  if (score >= 100)  return { rank: "B",  color: "#a9b1d6" };
  return { rank: "C", color: "#565f89" };
}

export function statsCard(user, p) {
  const repos = user.repositories;
  const cc = user.contributionsCollection;
  const stars = repos.nodes.reduce((s, r) => s + r.stargazerCount, 0);
  const forks = repos.nodes.reduce((s, r) => s + r.forkCount, 0);
  const { rank, color: rankColor } = calcRank({
    commits: cc.totalCommitContributions,
    prs: cc.totalPullRequestContributions,
    issues: cc.totalIssueContributions,
    repos: repos.totalCount,
    stars,
    followers: user.followers.totalCount,
  });

  const rows = [
    { label: "Total Stars",    value: stars,                            icon: "star",   color: p.orange },
    { label: "Total Forks",    value: forks,                            icon: "fork",   color: p.purple },
    { label: "Commits (year)", value: cc.totalCommitContributions,      icon: "commit", color: p.accent },
    { label: "Pull Requests",  value: cc.totalPullRequestContributions, icon: "pr",     color: p.green },
    { label: "Issues",         value: cc.totalIssueContributions,       icon: "issue",  color: p.red },
    { label: "Repositories",   value: repos.totalCount,                 icon: "repo",   color: p.accent },
    { label: "Followers",      value: user.followers.totalCount,        icon: "people", color: p.purple },
  ];

  const pitch = 29;
  const firstY = HEADER_H + 27;
  const rowsSvg = rows.map((row, i) => {
    const y = firstY + i * pitch;
    const sep = i < rows.length - 1
      ? `<line x1="${PAD + 22}" y1="${y + 10.5}" x2="${CARD_W - PAD}" y2="${y + 10.5}" stroke="${p.text}" stroke-opacity="0.07"/>`
      : "";
    return `
  ${svgIcon(row.icon, PAD, y - 11, row.color, 14)}
  ${text(PAD + 22, y, row.label, { fill: p.text, dim: true, size: 12 })}
  ${text(CARD_W - PAD, y, fmt(row.value), { fill: row.color, size: 12.5, weight: 700, anchor: "end" })}
  ${sep}`;
  }).join("");

  const cx = CARD_W - PAD - 19;
  const cy = 34;
  const badge = `${glass(cx - 19, cy - 19, 38, 38, 19, p, 1.4)}
  <circle cx="${cx}" cy="${cy}" r="18" fill="none" stroke="${rankColor}" stroke-width="2"/>
  ${text(cx, cy + 5.5, rank, { fill: rankColor, size: 15, weight: 800, anchor: "middle" })}`;

  return `${cardHeader(clip(user.name || user.login, 22), `@${clip(user.login, 30)}`, p, badge)}${rowsSvg}`;
}

// ── Languages card ──────────────────────────────────────────────────────────

export function langsCard(user, p, query = {}) {
  const parsed = parseInt(query.count || "6", 10);
  const count = Math.min(Math.max(Number.isNaN(parsed) ? 6 : parsed, 1), 10);

  const totals = {};
  for (const repo of user.repositories.nodes) {
    for (const edge of repo.languages?.edges || []) {
      totals[edge.node.name] = (totals[edge.node.name] || 0) + edge.size;
    }
  }
  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, count);
  const total = sorted.reduce((s, [, v]) => s + v, 0);
  const langs = sorted.map(([name, size]) => ({
    name,
    pct: total > 0 ? (size / total) * 100 : 0,
    color: LANG_COLORS[name] || "#858585",
  }));

  const barY = HEADER_H + 18;
  const barW = CARD_W - PAD * 2;
  const barH = 10;
  const gap = 1.5;

  // Last segment takes the remainder so the bar always fills exactly.
  const drawable = barW - Math.max(0, langs.length - 1) * gap;
  let cursor = PAD;
  const segments = langs.map((l, i) => {
    const w = i === langs.length - 1 ? PAD + barW - cursor : (l.pct / 100) * drawable;
    const seg = w > 0.3
      ? `<rect x="${cursor.toFixed(2)}" y="${barY}" width="${w.toFixed(2)}" height="${barH}" fill="${l.color}"/>`
      : "";
    cursor += w + gap;
    return seg;
  }).join("");

  // One column reads best in a narrow card; fall back to two when it won't fit.
  const twoCol = langs.length > 7;
  const colW = twoCol ? barW / 2 : barW;
  const perCol = twoCol ? Math.ceil(langs.length / 2) : langs.length;
  const firstY = barY + 42;
  const pitch = Math.min(29, perCol > 1 ? (CARD_H - 24 - firstY) / (perCol - 1) : 29);

  const legend = langs.length
    ? langs.map((l, i) => {
        const col = twoCol ? Math.floor(i / perCol) : 0;
        const x = PAD + col * colW;
        const y = firstY + (i % perCol) * pitch;
        const right = x + colW - (twoCol && col === 0 ? 10 : 0);
        return `
  <circle cx="${x + 5}" cy="${y - 4}" r="4.5" fill="${l.color}"/>
  <circle cx="${x + 5}" cy="${y - 4}" r="4.5" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="0.75"/>
  ${text(x + 18, y, clip(l.name, twoCol ? 10 : 24), { fill: p.text, size: 12 })}
  ${text(right, y, `${l.pct.toFixed(1)}%`, { fill: p.text, dim: true, size: 11.5, weight: 600, anchor: "end" })}`;
      }).join("")
    : text(PAD, firstY, "No language data available", { fill: p.text, dim: true, size: 12 });

  return `${cardHeader("Top Languages", "By repository size", p, iconBadge("code", p.accent, p))}
  <clipPath id="langBar"><rect x="${PAD}" y="${barY}" width="${barW}" height="${barH}" rx="${barH / 2}"/></clipPath>
  <rect x="${PAD}" y="${barY}" width="${barW}" height="${barH}" rx="${barH / 2}" fill="${p.text}" fill-opacity="0.1"/>
  <g clip-path="url(#langBar)">${segments}<rect x="${PAD}" y="${barY}" width="${barW}" height="${barH}" fill="url(#gSheen)"/></g>
  ${legend}`;
}

// ── Streak card ─────────────────────────────────────────────────────────────

function computeStreaks(days) {
  const today = new Date().toISOString().slice(0, 10);
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));

  let current = 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (sorted[i].date > today) continue;
    if (sorted[i].contributionCount === 0) break;
    current++;
  }

  let longest = 0;
  let run = 0;
  for (const d of sorted) {
    run = d.contributionCount > 0 ? run + 1 : 0;
    if (run > longest) longest = run;
  }
  return { current, longest };
}

export function streakCard(user, p) {
  const calendar = user.contributionsCollection.contributionCalendar;
  const days = calendar.weeks.flatMap((w) => w.contributionDays);
  const { current, longest } = computeStreaks(days);
  const activeDays = days.filter((d) => d.contributionCount > 0).length;
  const best = days.reduce((m, d) => Math.max(m, d.contributionCount), 0);

  const tiles = [
    { label: "Contributions",  value: fmt(calendar.totalContributions), color: p.accent, icon: "graph" },
    { label: "Current streak", value: fmt(current), unit: "days",       color: p.green,  icon: "flame" },
    { label: "Longest streak", value: fmt(longest), unit: "days",       color: p.orange, icon: "trophy" },
    { label: "Best day",       value: fmt(best),                        color: p.purple, icon: "zap" },
  ];

  const gutter = 10;
  const top = HEADER_H + 14;
  const tileW = (CARD_W - PAD * 2 - gutter) / 2;
  const tileH = (CARD_H - PAD - top - gutter) / 2;

  const tilesSvg = tiles.map((t, i) => {
    const x = PAD + (i % 2) * (tileW + gutter);
    const y = top + Math.floor(i / 2) * (tileH + gutter);
    const unit = t.unit
      ? `<tspan dx="4" font-size="11" font-weight="600" fill="${p.text}" fill-opacity="${DIM}">${t.unit}</tspan>`
      : "";
    return `
  ${glass(x, y, tileW, tileH, 10, p, 0.9)}
  ${svgIcon(t.icon, x + 12, y + 12, t.color, 15)}
  <text x="${x + 12}" y="${y + 56}" fill="${t.color}" font-size="20" font-weight="800">${escapeXml(t.value)}${unit}</text>
  ${text(x + 12, y + 74, t.label, { fill: p.text, dim: true, size: 10.5 })}`;
  }).join("");

  return `${cardHeader("Contribution Streak", `${fmt(activeDays)} active days this year`, p, iconBadge("flame", p.orange, p))}${tilesSvg}`;
}

// ── Composition ─────────────────────────────────────────────────────────────

function svgDoc(w, h, body, p, extraDefs = "") {
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" font-family="${FONT}">
  <defs>${glassDefs(p)}${extraDefs}
  </defs>
  ${body}
</svg>`;
}

/** A single glass card on its own backdrop. */
export function standalone(card, p) {
  return svgDoc(CARD_W, CARD_H, `${backdrop(0, 0, CARD_W, CARD_H, CARD_R, p, "bg")}
  ${glass(0, 0, CARD_W, CARD_H, CARD_R, p)}
  ${card}`, p);
}

// Window geometry shared by every windowed card, so they stack flush in a README.
const INSET = 14;                                   // window edge → content
const GAP = 12;                                     // card → card
const INNER_W = CARD_W * 3 + GAP * 2;               // content width inside the window

/** macOS-style window chrome around `body(x, y)`, which draws `bodyH` px of content. */
function windowFrame(title, login, bodyH, body, p) {
  const bar = 46;         // title bar height
  const mx = 14;          // room around the window for its shadow
  const mTop = 10;
  const mBottom = 30;
  const winW = INSET * 2 + INNER_W;
  const winH = bar + bodyH + INSET;
  const winR = 26;
  const W = winW + mx * 2;
  const H = winH + mTop + mBottom;
  const g = p.glass;

  const lightsY = mTop + bar / 2 + 1;
  const lights = [["#ff5f57", "#e0443e"], ["#febc2e", "#d89e24"], ["#28c840", "#1aab29"]]
    .map(([fill, ring], i) =>
      `<circle cx="${mx + 24 + i * 20}" cy="${lightsY}" r="6" fill="${fill}" stroke="${ring}" stroke-width="0.5"/>`)
    .join("");

  // Floating toolbar capsule on the right, sized to the handle.
  const handle = `@${clip(login, 39)}`;
  const pillW = Math.round(handle.length * 6.3 + 26);
  const pillX = mx + winW - INSET - pillW;
  const pillY = lightsY - 14;

  const shadow = `
    <filter id="winShadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="10" stdDeviation="9" flood-color="#000" flood-opacity="0.3"/>
    </filter>`;

  return svgDoc(W, H, `
  <rect x="${mx}" y="${mTop}" width="${winW}" height="${winH}" rx="${winR}" fill="${g.base}" filter="url(#winShadow)"/>
  ${backdrop(mx, mTop, winW, winH, winR, p, "win")}
  <rect x="${mx}" y="${mTop}" width="${winW}" height="${bar + 40}" rx="${winR}" fill="url(#gSheen)" opacity="0.5"/>
  <rect x="${mx + 0.5}" y="${mTop + 0.5}" width="${winW - 1}" height="${winH - 1}" rx="${winR - 0.5}" fill="none" stroke="#000" stroke-opacity="${g.edgeOp}"/>
  <rect x="${mx + 1.5}" y="${mTop + 1.5}" width="${winW - 3}" height="${winH - 3}" rx="${winR - 1.5}" fill="none" stroke="url(#gRim)"/>

  ${lights}
  ${text(mx + winW / 2, lightsY + 4.5, title, { fill: p.text, size: 13, weight: 600, anchor: "middle" })}
  ${glass(pillX, pillY, pillW, 28, 14, p, 1.4)}
  ${text(pillX + pillW / 2, pillY + 18, handle, { fill: p.text, dim: true, size: 11.5, weight: 500, anchor: "middle" })}

  ${body(mx + INSET, mTop + bar)}`, p, shadow);
}

/** All three cards side by side inside a macOS-style window. */
export function overview(user, p, query = {}) {
  const cards = [statsCard(user, p), langsCard(user, p, query), streakCard(user, p)];
  return windowFrame("GitHub Performance", user.login, CARD_H, (x, y) =>
    cards.map((card, i) =>
      `<g transform="translate(${x + i * (CARD_W + GAP)},${y})">${glass(0, 0, CARD_W, CARD_H, CARD_R, p)}${card}</g>`
    ).join("\n  "), p);
}

// ── Contribution graph ──────────────────────────────────────────────────────

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Round a raw axis step up to 1, 2 or 5 × a power of ten. */
function niceStep(raw) {
  const pow = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  return [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) || 10 * pow;
}

/** Daily contributions over the last `days` days as an area chart. */
export function activity(user, p, query = {}) {
  const parsed = parseInt(query.days || "31", 10);
  const span = Math.min(Math.max(Number.isNaN(parsed) ? 31 : parsed, 7), 90);

  const today = new Date().toISOString().slice(0, 10);
  const days = user.contributionsCollection.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .filter((d) => d.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-span);
  const total = days.reduce((s, d) => s + d.contributionCount, 0);
  const peak = days.reduce((m, d) => Math.max(m, d.contributionCount), 0);

  const w = INNER_W;
  const h = 252;
  const left = PAD + 30;
  const right = w - PAD - 6;
  const top = HEADER_H + 24;
  const bottom = h - 38;

  const step = niceStep(Math.max(peak, 1) / 4);
  const yMax = Math.max(step, Math.ceil(peak / step) * step);
  const px = (i) => left + (days.length > 1 ? (i / (days.length - 1)) * (right - left) : 0);
  const py = (v) => bottom - (v / yMax) * (bottom - top);

  let grid = "";
  for (let v = 0; v <= yMax; v += step) {
    grid += `
  <line x1="${left}" y1="${py(v).toFixed(1)}" x2="${right}" y2="${py(v).toFixed(1)}" stroke="${p.text}" stroke-opacity="${v === 0 ? 0.18 : 0.07}"/>
  ${text(left - 10, (py(v) + 3.5).toFixed(1), fmt(v), { fill: p.text, dim: true, size: 10, anchor: "end" })}`;
  }

  // Counting back from the newest day keeps "today" labelled whatever the span.
  const every = Math.ceil(days.length / 8);
  const labels = days.map((d, i) => {
    if ((days.length - 1 - i) % every !== 0) return "";
    const [, m, day] = d.date.split("-").map(Number);
    return text(px(i).toFixed(1), h - 16, `${MONTHS[m - 1]} ${day}`, { fill: p.text, dim: true, size: 10, anchor: "middle" });
  }).join("");

  // Curve with horizontal tangents at every point: smooth, and it can never
  // dip below zero or overshoot a peak the way a spline would.
  const pts = days.map((d, i) => [px(i), py(d.contributionCount)]);
  const line = pts.map(([x, y], i) => {
    if (i === 0) return `M${x.toFixed(1)},${y.toFixed(1)}`;
    const mid = ((pts[i - 1][0] + x) / 2).toFixed(1);
    return `C${mid},${pts[i - 1][1].toFixed(1)} ${mid},${y.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`;
  }).join("");

  const chart = pts.length
    ? `
  <path d="${line}L${right},${bottom}L${left},${bottom}Z" fill="url(#areaFill)"/>
  <path d="${line}" fill="none" stroke="${p.accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  ${pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${days.length > 45 ? 1.8 : 2.6}" fill="${p.text}" stroke="${p.accent}" stroke-width="1.2"/>`).join("")}`
    : text(w / 2, (top + bottom) / 2, "No contribution data available", { fill: p.text, dim: true, size: 12, anchor: "middle" });

  const card = `
  <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${p.accent}" stop-opacity="0.38"/>
    <stop offset="1" stop-color="${p.accent}" stop-opacity="0"/>
  </linearGradient>
  ${cardHeader("Contribution Graph", `Last ${days.length} days · ${fmt(total)} contributions`, p, iconBadge("graph", p.accent, p, w), w)}
  ${grid}
  ${labels}
  ${chart}`;

  return windowFrame("Contribution Graph", user.login, h, (x, y) =>
    `<g transform="translate(${x},${y})">${glass(0, 0, w, h, CARD_R, p)}${card}</g>`, p);
}

// ── Trophies ────────────────────────────────────────────────────────────────

const RANKS = ["C", "B", "A", "AA", "AAA", "S", "SS", "SSS"];

// Cup metal per rank tier: gold, silver, bronze, steel.
const CUP_METALS = {
  S:    { cup: "#ffb02e", shade: "#d3883e", base: "#6d4534" },
  A:    { cup: "#e6e6e6", shade: "#bebebe", base: "#636363" },
  B:    { cup: "#d3883e", shade: "#a56953", base: "#402a32" },
  C:    { cup: "#7a8699", shade: "#5a6577", base: "#353c4a" },
  none: { cup: "#7a8699", shade: "#5a6577", base: "#353c4a" },
};

/**
 * Full-colour trophy cup. Artwork is the "Trophy" glyph from Microsoft's
 * Fluent Emoji (flat style), MIT licensed — https://github.com/microsoft/fluentui-emoji
 * — with its fills swapped per tier. Source viewBox is 32×32.
 */
function trophyCup(x, y, size, tier) {
  const m = CUP_METALS[tier];
  const fade = tier === "none" ? ' opacity="0.35"' : "";
  return `<g transform="translate(${x.toFixed(2)},${y}) scale(${(size / 32).toFixed(4)})"${fade}>
    <path fill="${m.shade}" d="M10.52 7.521a3.435 3.435 0 0 0-4.213-2.369a2 2 0 0 0-.163.046c-2.493.831-2.691 4.214-.455 5.45l4.97 2.75a.866.866 0 1 0 .838-1.516l-4.97-2.75c-.982-.543-.823-1.956.16-2.288l.005-.002l.07-.018c.899-.25 1.834.27 2.093 1.175a.866.866 0 1 0 1.666-.478m11.939.478a1.7 1.7 0 0 1 2.118-1.168l.045.011l.007.002c.981.332 1.14 1.745.158 2.288l-4.97 2.75a.866.866 0 1 0 .84 1.516l4.97-2.75c2.235-1.236 2.037-4.619-.456-5.45a2 2 0 0 0-.164-.046a3.435 3.435 0 0 0-4.213 2.37a.866.866 0 1 0 1.666.477m-5.133 9.511v-4.22h-3.34v4.22c0 .74-.33 1.45-.9 1.92l-1.92 1.6h8.98l-1.92-1.6a2.51 2.51 0 0 1-.9-1.92"/>
    <path fill="${m.cup}" d="M15.658 16.54a6.97 6.97 0 0 1-6.97-6.97V2.71c0-.39.32-.71.71-.71h12.53c.39 0 .71.32.71.71v6.86c0 3.85-3.12 6.97-6.98 6.97"/>
    <path fill="${m.base}" d="M22.792 21.03H8.197c-.77 0-1.423.51-1.571 1.22l-1.614 7.09c-.073.33.19.64.549.64h19.878c.359 0 .622-.31.549-.64l-1.614-7.09c-.158-.71-.812-1.22-1.582-1.22"/>
    <path fill="${m.cup}" d="M18.383 23.96h-5.766a.625.625 0 0 0-.613.64v1.81c0 .35.268.64.613.64h5.766c.335 0 .613-.28.613-.64V24.6c0-.35-.268-.64-.613-.64"/>
  </g>`;
}

/** Rank for `value` against ascending thresholds, plus progress toward the next rank. */
function trophyRank(value, thresholds) {
  let i = -1;
  while (i + 1 < thresholds.length && value >= thresholds[i + 1]) i++;
  if (i < 0) return { rank: "–", tier: "none", progress: thresholds[0] ? value / thresholds[0] : 0 };
  const next = thresholds[i + 1];
  const progress = next === undefined ? 1 : (value - thresholds[i]) / (next - thresholds[i]);
  return { rank: RANKS[i], tier: RANKS[i][0], progress };
}

/** One trophy tile per headline number, ranked C → SSS. */
export function trophies(user, p) {
  const repos = user.repositories;
  const cc = user.contributionsCollection;
  const stars = repos.nodes.reduce((s, r) => s + r.stargazerCount, 0);
  const years = (Date.now() - new Date(user.createdAt).getTime()) / (365.25 * 24 * 3600 * 1000);

  //                                       C   B    A    AA   AAA   S     SS    SSS
  const items = [
    { label: "Commits",       value: cc.totalCommitContributions,      at: [1, 10, 100, 200, 500, 1000, 2000, 4000] },
    { label: "Stars",         value: stars,                            at: [1, 10, 30, 50, 100, 200, 700, 2000] },
    { label: "Pull Requests", value: cc.totalPullRequestContributions, at: [1, 10, 20, 50, 100, 200, 500, 1000] },
    { label: "Issues",        value: cc.totalIssueContributions,       at: [1, 10, 20, 50, 100, 200, 500, 1000] },
    { label: "Repositories",  value: repos.totalCount,                 at: [1, 10, 20, 30, 50, 80, 90, 100] },
    { label: "Followers",     value: user.followers.totalCount,        at: [1, 10, 20, 50, 100, 200, 400, 1000] },
    { label: "Experience",    value: years, show: `${years.toFixed(1)} yrs`, at: [0.5, 1, 2, 3, 5, 7, 10, 15] },
  ];

  const tierColor = { S: p.orange, A: p.accent, B: p.green, C: p.purple, none: p.sub };
  const gap = 10;
  const w = (INNER_W - gap * (items.length - 1)) / items.length;
  const h = 150;

  return windowFrame("GitHub Trophies", user.login, h, (x0, y0) =>
    items.map((item, i) => {
      const { rank, tier, progress } = trophyRank(item.value, item.at);
      const color = tierColor[tier];
      const cx = w / 2;
      const trackW = w - 32;
      const fillW = Math.max(0, Math.min(1, progress)) * trackW;
      return `<g transform="translate(${(x0 + i * (w + gap)).toFixed(2)},${y0})">
  ${glass(0, 0, w, h, CARD_R, p)}
  ${trophyCup(cx - 18, 14, 36, tier)}
  ${text(cx, 76, rank, { fill: color, size: 19, weight: 800, anchor: "middle" })}
  ${text(cx, 98, item.label, { fill: p.text, size: 12, weight: 600, anchor: "middle" })}
  ${text(cx, 115, item.show || fmt(item.value), { fill: p.text, dim: true, size: 11, anchor: "middle" })}
  <rect x="16" y="129" width="${trackW.toFixed(2)}" height="4" rx="2" fill="${p.text}" fill-opacity="0.12"/>
  <rect x="16" y="129" width="${fillW.toFixed(2)}" height="4" rx="2" fill="${color}"/>
</g>`;
    }).join("\n  "), p);
}

// ── Request handling ────────────────────────────────────────────────────────

/** Validate the request, load the profile once, and send whatever `build` draws. */
export async function serve(req, res, build) {
  const username = (req.query.username || "").trim();
  const themeName = (req.query.theme || "dark").trim();
  const token = process.env.GITHUB_TOKEN;

  if (!username) return sendErrorSvg(res, "?username= is required", themeName);
  if (!token)    return sendErrorSvg(res, "GITHUB_TOKEN is not set", themeName);

  const { data, error } = await fetchGitHub(QUERY, { login: username }, token);
  if (error) return sendErrorSvg(res, error, themeName);
  if (!data?.user) return sendErrorSvg(res, `User "${username}" not found`, themeName);

  sendSvg(res, build(data.user, getTheme(themeName), req.query));
}
