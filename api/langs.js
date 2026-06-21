import { getTheme, escapeXml, fetchGitHub, sendErrorSvg, sendSvg, svgIcon } from "./_shared.js";

// Extended color palette for language badges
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
      repositories(ownerAffiliations: OWNER, isFork: false, first: 100) {
        nodes {
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges { size node { name color } }
          }
        }
      }
    }
  }
`;

export default async function handler(req, res) {
  const username   = (req.query.username || "").trim();
  const themeName  = (req.query.theme    || "dark").trim();
  const parsedCount = parseInt(req.query.count || "6", 10);
  const langCount  = Math.min(Math.max(Number.isNaN(parsedCount) ? 6 : parsedCount, 1), 10);
  const token      = process.env.GITHUB_TOKEN;
  const p          = getTheme(themeName);

  if (!username) return sendErrorSvg(res, "?username= is required", themeName);
  if (!token)    return sendErrorSvg(res, "GITHUB_TOKEN is not set", themeName);

  const { data, error } = await fetchGitHub(QUERY, { login: username }, token);
  if (error)     return sendErrorSvg(res, error, themeName);
  const repos = data?.user?.repositories?.nodes;
  if (!repos)    return sendErrorSvg(res, `User "${username}" not found`, themeName);

  // Aggregate sizes per language
  const totals = {};
  for (const repo of repos) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node.name;
      totals[name] = (totals[name] || 0) + edge.size;
    }
  }

  const sorted = Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, langCount);
  const total = sorted.reduce((s, [, v]) => s + v, 0);
  const langs = sorted.map(([name, size]) => ({
    name,
    pct:   total > 0 ? (size / total) * 100 : 0,
    color: LANG_COLORS[name] || "#858585",
  }));

  const W = 520;
  const H = 340;
  const pad       = 24;
  const dividerY  = 82;
  const barY      = 102;
  const BAR_W     = W - pad * 2;
  const BAR_H     = 12;
  const barRadius = BAR_H / 2;
  const barGap    = 1.5;
  const legendY   = 142;          // first legend row baseline
  const itemH     = 34;           // compact row pitch to fit up to 10 languages cleanly
  const colW      = BAR_W / 2;

  // Build segmented bar with stable widths and subtle spacing between segments.
  // Keep the final segment as the remainder so the bar always fills perfectly.
  const drawableW = Math.max(0, BAR_W - Math.max(0, langs.length - 1) * barGap);
  let cursorX = pad;
  const segments = langs.map((l, i) => {
    const proportionalW = (l.pct / 100) * drawableW;
    const w = i === langs.length - 1
      ? Math.max(0, pad + BAR_W - cursorX)
      : Math.max(0, proportionalW);
    const seg = w > 0.3
      ? `<rect x="${cursorX.toFixed(2)}" y="${barY}" width="${w.toFixed(2)}" height="${BAR_H}" fill="${l.color}"/>`
      : "";
    cursorX += w + (i < langs.length - 1 ? barGap : 0);
    return seg;
  });

  // Legend: 2-column grid with colored pill + name + % on same row
  const legendItems = langs.length > 0
    ? langs.map((l, i) => {
        const col  = i % 2;
        const row  = Math.floor(i / 2);
        const lx   = pad + col * colW;
        const ly   = legendY + row * itemH;
        const shortName = l.name.length > 18 ? `${l.name.slice(0, 15)}…` : l.name;
        const pctX = lx + colW - pad;   // keep percentage away from edge
        return `
  ${svgIcon("lang", lx, ly - 10, l.color, 12)}
  <text x="${lx + 20}" y="${ly}" fill="${p.text}" font-size="12.5" font-family="Segoe UI,Arial,sans-serif">${escapeXml(shortName)}</text>
  <text x="${pctX}" y="${ly}" fill="${p.sub}" font-size="12" font-family="Segoe UI,Arial,sans-serif" font-weight="600" text-anchor="end">${l.pct.toFixed(1)}%</text>`;
      }).join("")
    : `<text x="${pad}" y="${legendY}" fill="${p.sub}" font-size="13" font-family="Segoe UI,Arial,sans-serif">No language data available</text>`;

  const headerIcon = svgIcon("code", pad + 8, 19, p.purple, 14);

  const svg = `
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="hdrGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${p.card}"/>
      <stop offset="55%" stop-color="${p.bg}"/>
      <stop offset="100%" stop-color="${p.card}"/>
    </linearGradient>
    <linearGradient id="hdrColorBand" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${p.accent}" stop-opacity="0.18"/>
      <stop offset="50%" stop-color="${p.purple}" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="${p.green}" stop-opacity="0.16"/>
    </linearGradient>
    <linearGradient id="barShine" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${p.text}" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="${p.text}" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="cardClip">
      <rect width="${W}" height="${H}" rx="16"/>
    </clipPath>
    <clipPath id="langBarClip">
      <rect x="${pad}" y="${barY}" width="${BAR_W}" height="${BAR_H}" rx="${barRadius}"/>
    </clipPath>
  </defs>

  <!-- Card base -->
  <rect width="${W}" height="${H}" fill="${p.bg}" rx="16"/>

  <!-- Header gradient band -->
  <rect width="${W}" height="${dividerY}" fill="url(#hdrGrad)" clip-path="url(#cardClip)"/>
  <rect width="${W}" height="${dividerY}" fill="url(#hdrColorBand)" clip-path="url(#cardClip)"/>

  <!-- Accent left strip -->
  <rect x="0" y="0" width="4" height="${H}" fill="${p.accent}" clip-path="url(#cardClip)"/>

  <!-- Card border -->
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="none" stroke="${p.border}" stroke-width="1" rx="15"/>

  <!-- Header -->
  ${headerIcon}
  <text x="${pad + 30}" y="35" fill="${p.text}" font-size="18" font-family="Segoe UI,Arial,sans-serif" font-weight="700">Top Languages</text>
  <text x="${pad + 30}" y="59" fill="${p.sub}" font-size="12" font-family="Segoe UI,Arial,sans-serif">@${escapeXml(username)} · by repository bytes</text>

  <!-- Header divider -->
  <line x1="${pad}" y1="${dividerY}" x2="${W - pad}" y2="${dividerY}" stroke="${p.border}" stroke-width="1"/>

  <!-- Bar track -->
  <rect x="${pad}" y="${barY}" width="${BAR_W}" height="${BAR_H}" fill="${p.border}" fill-opacity="0.35" rx="${barRadius}"/>
  <!-- Bar fill segments -->
  <g clip-path="url(#langBarClip)">
  ${segments.join("\n  ")}
  <rect x="${pad}" y="${barY}" width="${BAR_W}" height="${BAR_H}" fill="url(#barShine)"/>
  </g>
  <rect x="${pad}" y="${barY}" width="${BAR_W}" height="${BAR_H}" fill="none" stroke="${p.border}" stroke-width="0.9" stroke-opacity="0.65" rx="${barRadius}"/>

  <!-- Legend -->
  ${legendItems}

</svg>`.trim();

  sendSvg(res, svg);
}
