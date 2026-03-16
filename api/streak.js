import { getTheme, escapeXml, sendErrorSvg, sendSvg, svgIcon } from "./_shared.js";

// GitHub's REST contributions API doesn't expose streak directly.
// We use the contribution calendar GraphQL to compute current streak.
const QUERY = `
  query($login: String!) {
    user(login: $login) {
      name
      login
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
            }
          }
        }
      }
    }
  }
`;

function computeStreaks(weeks) {
  const days = weeks.flatMap((w) => w.contributionDays).sort((a, b) => a.date.localeCompare(b.date));
  let currentStreak = 0;
  let longestStreak = 0;
  let tempStreak = 0;
  const today = new Date().toISOString().slice(0, 10);

  for (let i = days.length - 1; i >= 0; i--) {
    const d = days[i];
    if (d.date > today) continue;
    if (d.contributionCount > 0) {
      if (currentStreak === 0 || d.date === today) currentStreak++;
      else currentStreak++;
    } else {
      break;
    }
  }

  for (const d of days) {
    if (d.contributionCount > 0) {
      tempStreak++;
      if (tempStreak > longestStreak) longestStreak = tempStreak;
    } else {
      tempStreak = 0;
    }
  }

  return { currentStreak, longestStreak };
}

export default async function handler(req, res) {
  const username  = (req.query.username || "").trim();
  const themeName = (req.query.theme || "dark").trim();
  const token     = process.env.GITHUB_TOKEN;
  const p         = getTheme(themeName);

  if (!username) return sendErrorSvg(res, "?username= is required", themeName);
  if (!token)    return sendErrorSvg(res, "GITHUB_TOKEN is not set", themeName);

  const body = JSON.stringify({ query: QUERY, variables: { login: username } });
  const ghRes = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body,
  });
  const data = await ghRes.json();
  const user = data?.data?.user;
  if (!user) return sendErrorSvg(res, `User "${username}" not found`, themeName);

  const calendar = user.contributionsCollection.contributionCalendar;
  const { currentStreak, longestStreak } = computeStreaks(calendar.weeks);
  const total  = calendar.totalContributions;
  const login  = escapeXml(user.login);
  const days = calendar.weeks.flatMap((week) => week.contributionDays);
  const activeDays = days.filter((day) => day.contributionCount > 0).length;
  const maxPerDay = days.reduce((max, day) => Math.max(max, day.contributionCount), 0);

  const W = 520;
  const H = 340;
  const pad    = 24;
  const divY   = 82;
  const cardY  = 112;
  const gutter = 14;              // gap between the two columns and between the two rows
  const cardW  = (W - pad * 2 - gutter) / 2;
  const cardH  = 92;              // balanced height for fixed 340px card

  const sections = [
    { label: "Total Contributions", value: total.toLocaleString(),    color: p.accent,  icon: "graph" },
    { label: "Current Streak",      value: `${currentStreak} days`,   color: p.green,   icon: "flame" },
    { label: "Longest Streak",      value: `${longestStreak} days`,   color: p.orange,  icon: "trophy" },
    { label: "Most in a Day",       value: `${maxPerDay}`,            color: p.purple,  icon: "zap" },
  ];

  const sectionsSvg = sections.map((s, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x   = pad + col * (cardW + gutter);
    const y   = cardY + row * (cardH + gutter);
    const iconMarkup = svgIcon(s.icon, x + 18, y + 26, s.color, 14);
    // top accent line sits inside the card border so it isn't clipped
    return `
  <rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" fill="${p.card}" stroke="${p.border}" stroke-width="1" rx="12"/>
  <line x1="${x + 14}" y1="${y + 3}" x2="${x + cardW - 14}" y2="${y + 3}" stroke="${s.color}" stroke-width="2.5" stroke-linecap="round"/>
  ${iconMarkup}
  <text x="${x + 40}" y="${y + 40}" fill="${s.color}" font-size="20" font-family="Segoe UI,Arial,sans-serif" font-weight="800">${escapeXml(s.value)}</text>
  <text x="${x + 18}" y="${y + 63}" fill="${p.sub}" font-size="11" font-family="Segoe UI,Arial,sans-serif" letter-spacing="0.3">${escapeXml(s.label)}</text>`;
  }).join("");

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
    <clipPath id="cardClip">
      <rect width="${W}" height="${H}" rx="16"/>
    </clipPath>
  </defs>

  <!-- Card base -->
  <rect width="${W}" height="${H}" fill="${p.bg}" rx="16"/>

  <!-- Header gradient band -->
  <rect width="${W}" height="${divY}" fill="url(#hdrGrad)" clip-path="url(#cardClip)"/>
  <rect width="${W}" height="${divY}" fill="url(#hdrColorBand)" clip-path="url(#cardClip)"/>

  <!-- Accent left strip -->
  <rect x="0" y="0" width="4" height="${H}" fill="${p.accent}" clip-path="url(#cardClip)"/>

  <!-- Card border -->
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="none" stroke="${p.border}" stroke-width="1" rx="15"/>

  <!-- Header -->
  <text x="${pad + 8}" y="35" fill="${p.text}" font-size="18" font-family="Segoe UI,Arial,sans-serif" font-weight="700">Contribution Streak</text>
  <text x="${pad + 8}" y="59" fill="${p.sub}" font-size="12" font-family="Segoe UI,Arial,sans-serif">@${login} · ${activeDays} active days this year</text>

  <!-- Header divider -->
  <line x1="${pad}" y1="${divY}" x2="${W - pad}" y2="${divY}" stroke="${p.border}" stroke-width="1"/>

  ${sectionsSvg}

</svg>`.trim();

  sendSvg(res, svg);
}
