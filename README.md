# Vantage starter site (zero-cost)

A static website. No database, no server, no paid service. Articles are small `.json` files in `content/articles/`. A script (`build.js`) turns them into web pages.

## One-time setup (about 30 minutes; easiest on a computer)
1. Create a free GitHub account and a **public** repository (for example `vantage-site`).
2. Add these files to it: `build.js`, `site.json`, `README.md` and the folder `content/articles/`.
3. Create a free Cloudflare account (no card needed), then Workers & Pages > Create > Pages > Connect to Git. Pick your repository.
4. Build settings: **Build command** `node build.js`, **Build output directory** `dist`. Save and deploy.
5. Cloudflare gives you a free address like `your-name.pages.dev`. Put it in `site.json` as `"siteUrl": "https://your-name.pages.dev"` and commit.
6. Open `site.json` and replace the "Owner input needed" note on the About page with an honest description of who is behind the team.
7. Contact: there is no email yet, so the Contact page shows a temporary notice. When you have a contact form link or a public email, put it in `site.json` under `contact` (`"formUrl"` and/or `"email"`). Never invent an address.

## Author name
Every story shows "Vantage Editorial Team" (set in `site.json` as `author`) unless an article names someone else.

## Publish an article (from a phone)
1. Ask Claude to write the article as JSON in the same format as `content/articles/_example.json`, using only sources you give it.
2. Check every fact against the original source yourself. Then set `"status": "published"`.
3. On github.com in your phone browser: your repo > `content/articles` > Add file > Create new file. Name it `my-story.json`, paste, Commit.
4. Cloudflare rebuilds in about a minute. The article appears on the site.
5. Not ready? Leave `"status": "draft"`: drafts are never built.

## Correct or unpublish
- Correct: edit the file, add `{"date": "2026-12-01", "text": "What was fixed."}` to `corrections`, update `updatedAt`, commit.
- Unpublish: change `status` to `draft`, commit.

## Backups
GitHub keeps every version of every file. Once a month also use Code > Download ZIP and keep it somewhere safe.

## Rules of this starter
- A "news" story is skipped by the builder unless it has at least one source link.
- Cover images go in an `images/` folder; set `coverImage.src` to `/images/name.jpg`. Keep each under 300 KB.
- Search, RSS (`/feed.xml`), sitemap and robots.txt are generated automatically.
- Do not add ads, analytics, a custom domain or any paid service without deciding it deliberately. See the roadmap.
