import { getTheme, escapeXml, fetchGitHub, sendErrorSvg, sendSvg, svgIcon } from "./_shared.js";

const QUERY = `
  query($login: String!) {
    user(login: $login) {
      name
      login
      followers { totalCount }
      following { totalCount }
      repositories(ownerAffiliations: OWNER, isFork: false, first: 100) {
        totalCount
        nodes { stargazerCount forkCount }
      }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalRepositoryContributions
      }
    }
  }
`;

function calcRank(stats) {
  const { commits, prs, issues, repos, stars, followers } = stats;
  const score =
    commits * 1.5 +
    prs * 3 +
    issues * 1 +
    repos * 0.5 +
    stars * 4 +
    followers * 1;
  if (score >= 5000) return { rank: "S+", color: "#ff9e64" };
  if (score >= 2500) return { rank: "S", color: "#9ece6a" };
  if (score >= 1000) return { rank: "A+", color: "#7aa2f7" };
  if (score >= 500)  return { rank: "A",  color: "#bb9af7" };
  if (score >= 200)  return { rank: "B+", color: "#a9b1d6" };
  if (score >= 100)  return { rank: "B",  color: "#a9b1d6" };
  return { rank: "C", color: "#565f89" };
}

export default async function handler(req, res) {
  const username = (req.query.username || "").trim();
  const themeName = (req.query.theme || "dark").trim();
  const token = process.env.GITHUB_TOKEN;
  const p = getTheme(themeName);

  if (!username) return sendErrorSvg(res, "?username= is required", themeName);
  if (!token)    return sendErrorSvg(res, "GITHUB_TOKEN is not set", themeName);

  const { data, error } = await fetchGitHub(QUERY, { login: username }, token);
  if (error) return sendErrorSvg(res, error, themeName);
  const user = data?.user;
  if (!user) return sendErrorSvg(res, `User "${username}" not found`, themeName);

  const repos  = user.repositories;
  const cc     = user.contributionsCollection;
  const stars  = repos.nodes.reduce((s, r) => s + r.stargazerCount, 0);
  const forks  = repos.nodes.reduce((s, r) => s + r.forkCount, 0);
  const { rank, color: rankColor } = calcRank({
    commits:   cc.totalCommitContributions,
    prs:       cc.totalPullRequestContributions,
    issues:    cc.totalIssueContributions,
    repos:     repos.totalCount,
    stars,
    followers: user.followers.totalCount,
  });

  const displayName = escapeXml(user.name || user.login);
  const login       = escapeXml(user.login);

  const rows = [
    { label: "Total Stars",    value: stars,                           icon: "star",   color: p.orange },
    { label: "Total Forks",    value: forks,                           icon: "fork",   color: p.purple },
    { label: "Commits (year)", value: cc.totalCommitContributions,     icon: "commit", color: p.accent },
    { label: "Pull Requests",  value: cc.totalPullRequestContributions, icon: "pr",     color: p.green },
    { label: "Issues",         value: cc.totalIssueContributions,      icon: "issue",  color: p.red },
    { label: "Repositories",   value: repos.totalCount,                icon: "repo",   color: p.accent },
    { label: "Followers",      value: user.followers.totalCount,       icon: "people", color: p.purple },
  ];

  // Layout: header (with rank on right) → rows
  const W = 520;
  const pad       = 24;
  const labelX    = pad + 22;
  const iconX     = pad + 4;
  const valueX    = W - pad - 4;
  const dividerY  = 82;                // taller header band for more top/bottom padding
  const rankR     = 24;
  const rankCX    = W - pad - rankR - 4; // right aligned with padding
  const rankCY    = dividerY / 2;        // vertically centered in top bar
  const rowStartY = dividerY + 30;
  const rowGap    = 34;
  const H = 340;

  const rowsSvg = rows
    .map((row, i) => {
      const y   = rowStartY + i * rowGap;
      const sepY = y + Math.round(rowGap / 2) - 1;
      const iconMarkup = svgIcon(row.icon, iconX, y - 11, row.color, 13);
      const sep = i < rows.length - 1
        ? `<line x1="${labelX}" y1="${sepY}" x2="${valueX}" y2="${sepY}" stroke="${row.color}" stroke-width="0.75" stroke-dasharray="4 4" opacity="0.35"/>`
        : "";
      return `
  ${iconMarkup}
  <text x="${labelX}" y="${y}" fill="${p.sub}" font-size="12.5" font-family="Segoe UI,Arial,sans-serif">${escapeXml(row.label)}</text>
  <text x="${valueX}" y="${y}" fill="${row.color}" font-size="12.5" font-family="Segoe UI,Arial,sans-serif" font-weight="700" text-anchor="end">${row.value.toLocaleString()}</text>
  ${sep}`;
    })
    .join("");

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
    <radialGradient id="rankGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${rankColor}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="${rankColor}" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="cardClip">
      <rect width="${W}" height="${H}" rx="16"/>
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

  <!-- Name & username -->
  <text x="${labelX}" y="34" fill="${p.text}" font-size="17" font-family="Segoe UI,Arial,sans-serif" font-weight="700">${displayName}</text>
  <text x="${labelX}" y="58" fill="${p.sub}" font-size="12" font-family="Segoe UI,Arial,sans-serif">@${login} · GitHub Stats</text>

  <!-- Rank badge (right-aligned inside top bar, vertically centered) -->
  <circle cx="${rankCX}" cy="${rankCY}" r="${rankR + 10}" fill="url(#rankGlow)"/>
  <circle cx="${rankCX}" cy="${rankCY}" r="${rankR + 4}" fill="${p.bg}" opacity="0.42"/>
  <circle cx="${rankCX}" cy="${rankCY}" r="${rankR}" fill="${p.card}"/>
  <circle cx="${rankCX}" cy="${rankCY}" r="${rankR}" fill="none" stroke="${rankColor}" stroke-width="2.5"/>
  <text x="${rankCX}" y="${rankCY - 4}" fill="${p.sub}" font-size="7" font-family="Segoe UI,Arial,sans-serif" font-weight="700" text-anchor="middle" letter-spacing="1.5">RANK</text>
  <text x="${rankCX}" y="${rankCY + 12}" fill="${rankColor}" font-size="20" font-family="Segoe UI,Arial,sans-serif" font-weight="900" text-anchor="middle">${rank}</text>

  <!-- Header divider -->
  <line x1="${pad}" y1="${dividerY}" x2="${W - pad}" y2="${dividerY}" stroke="${p.border}" stroke-width="1"/>

  <!-- Stats rows -->
  ${rowsSvg}

</svg>`.trim();

  sendSvg(res, svg);
}
