import { pill } from "./_cards.js";
import { hasIcon, sendErrorSvg, sendSvg, themeFrom } from "./_shared.js";

// A glass capsule for links such as LinkedIn or Email.
//   ?label=  text to show (required)
//   ?icon=   linkedin, instagram, github, twitter, youtube, facebook, mail, globe, link, eye
export default function handler(req, res) {
  const label = (req.query.label || "").trim();
  const icon = (req.query.icon || "").trim().toLowerCase();
  const themeName = (req.query.theme || "dark").trim();

  if (!label) return sendErrorSvg(res, "?label= is required", themeName);
  if (icon && !hasIcon(icon)) return sendErrorSvg(res, `Unknown icon "${icon}"`, themeName);

  sendSvg(res, pill(icon, label, themeFrom(req.query)), 86400);
}
