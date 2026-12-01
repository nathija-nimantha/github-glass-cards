<h1 align="center">GitHub Glass Cards</h1>

<p align="center">
  Profile README cards drawn as macOS-style glass windows.<br>
  Stats, languages, streaks, activity, trophies, a contribution snake, project cards and link pills.
</p>

<p align="center">
  <a href="https://github-cards-steel.vercel.app"><strong>Live demo and card builder</strong></a>
</p>

<p align="center">
  <img src="https://github-cards-steel.vercel.app/api/overview?username=nathija-nimantha&theme=tokyonight&count=6" alt="Performance overview card"/>
</p>

## Quick start

Paste a line into your profile README and swap in your username:

```md
![GitHub Performance](https://github-cards-steel.vercel.app/api/overview?username=YOUR_USERNAME&theme=tokyonight)
```

The [card builder](https://github-cards-steel.vercel.app) previews every card for any username and gives you the Markdown to copy.

The demo deployment is shared and rate limited by GitHub. For anything you rely on, [host your own](#host-your-own); it takes a few minutes and is free on Vercel.

## Cards

Every card is an SVG served from `/api/<name>`. All of them accept [`theme` and colour overrides](#themes-and-colours).

| Card | Endpoint | Parameters |
| --- | --- | --- |
| Performance overview | `/api/overview` | `username`, `count` (languages, 1–10, default 6) |
| Contribution graph | `/api/activity` | `username`, `days` (7–90, default 31) |
| Trophies | `/api/trophies` | `username` |
| Contribution snake | `/api/snake` | `username`, `repo`, `file` — see [setup](#contribution-snake) |
| Stats | `/api/stats` | `username` |
| Top languages | `/api/langs` | `username`, `count` (1–10, default 6) |
| Streak | `/api/streak` | `username` |
| Project | `/api/pin` | `username`, `repo` |
| Link pill | `/api/pill` | `label`, `icon` |
| Profile views | `/api/views` | `username`, `label` |

### Contribution graph

![Contribution graph card](https://github-cards-steel.vercel.app/api/activity?username=nathija-nimantha&theme=tokyonight)

### Trophies

Seven headline numbers, each ranked from C to SSS with progress toward the next rank. Commits, pull requests and issues count the past year.

![Trophies card](https://github-cards-steel.vercel.app/api/trophies?username=nathija-nimantha&theme=tokyonight)

### Contribution snake

A snake eats its way through your contribution graph, starting four cells long and growing a little with every contribution.

![Contribution snake card](https://github-cards-steel.vercel.app/api/snake?username=nathija-nimantha&theme=tokyonight)

This card restyles the animation produced by the [Platane/snk](https://github.com/Platane/snk) GitHub Action, so that action has to be running first. Add this workflow to your profile repository (the one named after your username) as `.github/workflows/snake.yml`:

```yaml
name: Generate snake
on:
  schedule:
    - cron: "0 0 * * *"
  workflow_dispatch:

jobs:
  generate:
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - uses: Platane/snk@v3
        with:
          github_user_name: ${{ github.repository_owner }}
          outputs: dist/github-snake-dark.svg?palette=github-dark
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
      - uses: peaceiris/actions-gh-pages@v3
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
          publish_dir: ./dist
          publish_branch: output
```

By default the card reads `github-snake-dark.svg` from the `output` branch of `USERNAME/USERNAME`. Use `repo` and `file` if yours lives elsewhere.

### Single cards

The three panes of the overview are also available on their own.

<p>
  <img src="https://github-cards-steel.vercel.app/api/stats?username=nathija-nimantha&theme=tokyonight" alt="Stats card" width="32%"/>
  <img src="https://github-cards-steel.vercel.app/api/langs?username=nathija-nimantha&theme=tokyonight" alt="Top languages card" width="32%"/>
  <img src="https://github-cards-steel.vercel.app/api/streak?username=nathija-nimantha&theme=tokyonight" alt="Streak card" width="32%"/>
</p>

### Project card

One repository in its own small window. Wrap it in a link so it opens the repository. Private repositories are never drawn.

```md
[![my-repo](https://github-cards-steel.vercel.app/api/pin?username=YOUR_USERNAME&repo=my-repo&theme=tokyonight)](https://github.com/YOUR_USERNAME/my-repo)
```

<img src="https://github-cards-steel.vercel.app/api/pin?username=nathija-nimantha&repo=generative-ai-for-etsy&theme=tokyonight" alt="Project card" width="420"/>

The card is sized to sit evenly inside a README table cell at `width="420"`, two to a row.

### Link pills and profile views

Glass capsules for contact links, and a matching profile view counter.

<p>
  <img src="https://github-cards-steel.vercel.app/api/pill?label=LinkedIn&icon=linkedin&theme=tokyonight" alt="LinkedIn pill"/>
  <img src="https://github-cards-steel.vercel.app/api/pill?label=Email&icon=mail&theme=tokyonight" alt="Email pill"/>
  <img src="https://github-cards-steel.vercel.app/api/pill?label=Website&icon=globe&theme=tokyonight" alt="Website pill"/>
</p>

```md
[![LinkedIn](https://github-cards-steel.vercel.app/api/pill?label=LinkedIn&icon=linkedin&theme=tokyonight)](https://linkedin.com/in/YOUR_HANDLE)
![Profile views](https://github-cards-steel.vercel.app/api/views?username=YOUR_USERNAME&theme=tokyonight)
```

- `label` is any text up to 40 characters.
- `icon` is one of `linkedin`, `instagram`, `github`, `twitter`, `youtube`, `facebook`, `mail`, `globe`, `link`, `eye`. Leave it out for a text-only pill.
- `/api/views` keeps its total with [komarev.com/ghpvc](https://github.com/antonkomarev/github-profile-views-counter), so an existing counter for the same username carries on. If that service is unreachable the pill shows a dash.

## Themes and colours

`theme` picks a palette: `dark` (default), `tokyonight` or `light`.

Any single colour can then be replaced with a hex value, with or without the `#`:

| Parameter | Changes |
| --- | --- |
| `accent` | Main highlight: chart line, icons, the glow in the top-left |
| `green`, `orange`, `red`, `purple` | The other highlight colours used for values and ranks |
| `text` | Primary and secondary text |
| `bg` | The window's base tint |

```md
![Overview](https://github-cards-steel.vercel.app/api/overview?username=YOUR_USERNAME&theme=dark&accent=ff6b6b&bg=1b1020)
```

## Host your own

1. Fork this repository.
2. Create a GitHub token at <https://github.com/settings/tokens>. A classic token with the `read:user` scope is enough for public data.
3. Import the fork into [Vercel](https://vercel.com/new) and add the token as an environment variable named `GITHUB_TOKEN`. There is no build step.
4. Open your deployment. The card builder on the home page generates snippets that point at your own address.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fnathija-nimantha%2Fgithub-glass-cards&env=GITHUB_TOKEN&envDescription=GitHub%20token%20with%20the%20read%3Auser%20scope)

The token decides what the cards can see. If you give it access to private repositories, private contributions are counted in the totals; private repositories are still never shown by name.

### Run locally

```bash
cp .env.example .env   # then put your token in .env
npm install
npm run preview        # serves the site and the API with vercel dev
```

## How it works

- Each endpoint in `api/` is a small serverless function that queries the GitHub GraphQL API and returns an SVG. `api/_cards.js` holds every renderer; `api/_shared.js` holds themes, icons and the GitHub client.
- The cards are plain SVG with no scripts or external requests, so they work through GitHub's image proxy.
- Responses are cached for an hour at the edge. GitHub adds its own image cache on top, so a README can lag behind by a little longer.

## Credits

- Icons from [Lucide](https://lucide.dev) (ISC).
- Trophy artwork adapted from Microsoft's [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT).
- Snake route and animation from [Platane/snk](https://github.com/Platane/snk).
- View counting by [antonkomarev/github-profile-views-counter](https://github.com/antonkomarev/github-profile-views-counter).

## License

[MIT](LICENSE)
