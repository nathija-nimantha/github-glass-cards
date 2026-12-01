import { project } from "./_cards.js";
import { fetchGitHub, sendErrorSvg, sendSvg, themeFrom } from "./_shared.js";

const QUERY = `
  query($login: String!, $repo: String!) {
    repository(owner: $login, name: $repo) {
      name
      description
      isPrivate
      isArchived
      stargazerCount
      forkCount
      primaryLanguage { name color }
    }
  }
`;

// A single repository as a small window card, for "featured projects" grids.
//   ?username=  repository owner (required)
//   ?repo=      repository name (required)
export default async function handler(req, res) {
  const username = (req.query.username || "").trim();
  const repo = (req.query.repo || "").trim();
  const themeName = (req.query.theme || "dark").trim();
  const token = process.env.GITHUB_TOKEN;

  if (!username) return sendErrorSvg(res, "?username= is required", themeName);
  if (!repo)     return sendErrorSvg(res, "?repo= is required", themeName);
  if (!token)    return sendErrorSvg(res, "GITHUB_TOKEN is not set", themeName);

  const { data, error } = await fetchGitHub(QUERY, { login: username, repo }, token);
  // The token may be able to see private repositories; never draw those.
  const found = data?.repository && !data.repository.isPrivate ? data.repository : null;
  if (!found) return sendErrorSvg(res, error && !/resolve to a Repository/i.test(error) ? error : `Repository "${username}/${repo}" not found`, themeName);

  sendSvg(res, project(found, themeFrom(req.query)));
}
