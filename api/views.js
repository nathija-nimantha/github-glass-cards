import { pill } from "./_cards.js";
import { sendErrorSvg, themeFrom } from "./_shared.js";

// Profile view counter as a glass capsule. The count itself is kept by
// komarev.com/ghpvc (the usual README view counter): every request here is
// forwarded there, which both increments and returns the running total.
//   ?username=  counter key, normally the GitHub login (required)
//   ?label=     text before the number (default: "Profile views")
export default async function handler(req, res) {
  const username = (req.query.username || "").trim();
  const label = (req.query.label || "Profile views").trim();
  const themeName = (req.query.theme || "dark").trim();

  if (!username) return sendErrorSvg(res, "?username= is required", themeName);
  if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(username)) return sendErrorSvg(res, "Invalid username", themeName);

  let count = "–";
  try {
    const upstream = await fetch(`https://komarev.com/ghpvc/?username=${username}`);
    // The badge's last text node is the formatted total, e.g. "1,561".
    const numbers = upstream.ok ? [...(await upstream.text()).matchAll(/<text[^>]*>\s*([\d][\d,.\skKmM]*)\s*<\/text>/g)] : [];
    if (numbers.length) count = numbers[numbers.length - 1][1].trim();
  } catch {
    // Leave the dash: a missing number is better than a broken image.
  }

  // Never cache, so each profile visit reaches the counter.
  res.setHeader("Content-Type", "image/svg+xml");
  res.setHeader("Cache-Control", "max-age=0, no-cache, no-store, must-revalidate");
  res.status(200).send(pill("eye", label, themeFrom(req.query), count));
}
