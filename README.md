# maadhav-site

Personal portfolio for Maadhav V H, live at [vhmaadhav.com](https://vhmaadhav.com). It is a buildless static page in black and white, laid out as a lab-notebook spec sheet: the headline result of each project, how it was measured and the verdict come first, then the detail. GitHub and LeetCode contribution heatmaps are drawn in greyscale, and a prerendered HTML copy of the content serves search engines and LLM crawlers. `index.html` loads `dist/content.json`, which `dist/render.js` renders with `dist/style.css`. A small Cloudflare Worker (`worker/index.js`) serves the LeetCode snapshot and the static files in `dist/`.

## Build

```
node build.mjs
```

No dependencies. The build prerenders `dist/index.html` from `dist/content.json` and `src/index.template.html`, with static content, the SEO head and JSON-LD. It also regenerates `dist/robots.txt`, `dist/sitemap.xml` and `dist/llms.txt`, and fetches the LeetCode snapshot into `dist/leetcode.json` (see `lib/leetcode.mjs`). If the fetch fails, the last file is kept. Run the build after every content change.

## Run locally

From the repo root:

```
python3 -m http.server 4173 --directory dist
```

Then open http://localhost:4173. (Plain `http.server` has no `/api/leetcode`; the page falls back to `dist/leetcode.json`.)

## Deploy (Cloudflare Workers)

The site is a Cloudflare Worker with static assets. `wrangler.jsonc` serves `dist/` as assets and runs `worker/index.js` first. The Worker serves `/api/leetcode` with the same normalisation as the build, cached for six hours, and redirects `www.vhmaadhav.com` to `vhmaadhav.com`. Every other path is served from `dist/`. The page falls back to `dist/leetcode.json`, then to a plain link.

Create the Worker from this GitHub repo with Workers Builds:

- Build command: `node build.mjs`
- Deploy command: `npx wrangler deploy`
- Root directory: `/`

Custom domains: add `vhmaadhav.com` and `www.vhmaadhav.com` under the Worker's Settings → Domains & Routes. The canonical URL, og:url, sitemap, llms.txt and JSON-LD all derive from `site.url` in `dist/content.json`, which is already `https://vhmaadhav.com`.

Local preview, including `/api/leetcode`: `npx wrangler dev` (optional).

## Edit

All content lives in `dist/content.json`:

- `profile`: name, role, tagline, status, header links (`github`, `leetcode`, `linkedin`, `email`, `resume`). `handle` is the GitHub username used for the contribution heatmap.
- `projects`: `key` ({value, label}) is the headline figure in the Results ledger, `proof` is how it was measured, `tag` is the verdict. Add `url` only for public repos. A project without `key` shows n/a in the ledger.
- `experience`: `start` and `end` as `YYYY-MM`. Omit `end` for a current role. Durations are computed automatically.
- `wins`: recognition, newest first. `highlight: true` marks a result, `source` adds a link.
- `building`, `education`, `credentials`, `skills`: plain entries.

Markup lives in `dist/render.js`, which both `build.mjs` and the browser use, so the static page and any client refresh always match. Case studies are `content/work/*.json`, rendered by `lib/work.mjs` with `src/work.template.html`. Templates are in `src/`. `dist/app.js` fills the two heatmaps (greyscale levels) and refreshes durations; the page is complete without it. Nothing uses inline styles (the Worker's CSP forbids them). Fonts are self-hosted latin subsets in `dist/fonts/` (IBM Plex Mono for figures and metadata, Hanken Grotesk for prose), and the Worker caches them for a year, so rename a file to change it. `src/og.html` is the source of `dist/og.png` (render it at 1200×630); the share image is still the older painted one. The resume is `dist/Maadhav_VH_Resume.pdf`.

## License

Code is MIT, see [LICENSE](LICENSE).

Content (text, resume) © Maadhav V H — not covered by the MIT license.
