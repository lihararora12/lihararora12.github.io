# vuln.management

An independent static publication about vulnerability management, AI agents, remediation systems, security advisories, and the absurdity encountered along the way.

The site is built with [Astro](https://astro.build/) and deployed to GitHub Pages. It has no server, database, analytics, or runtime content dependency. The `/scanner/` tool runs entirely inside the visitor's browser.

## Local development

```sh
npm install
npm run dev
```

Open the local URL printed by Astro. To run type checks and generate the production site:

```sh
npm run build
npm run preview
```

The production build first verifies the secret-scanner catalog, exercises representative patterns from every detector category, and scans public source files for credential-like values.

## Secret scanner

The scanner contains 112 detectors covering common cloud, developer-tool, communication, AI, payment, database, monitoring, identity, storage, and certificate formats. It adds local context such as source location, likely environment, exposure type, risk reasons, and remediation guidance.

It never validates credentials against provider APIs. Source text remains in browser memory, and exported reports contain masked values with redacted context.

## Publishing content

Posts live in `src/content/posts/`. Advisories live in `src/content/advisories/`. Copy the corresponding file in `templates/`, edit the frontmatter and body, then change `draft` to `false` when it is ready to publish.

Advisories are editorial summaries. Link the vendor bulletin and a canonical CVE or GHSA source, distinguish source facts from interpretation, and never guess affected or fixed versions. Each advisory includes a concise ELI5 explanation, a three-to-five-step visual attack flow, and controlled taxonomy fields for technology, weakness, impact, evidence, and action. Those fields power the static Advisory Explorer and its shareable URL filters. The vendor remains authoritative.

## How the pages are put together

- `src/lib/brief.ts` turns an advisory into the compact record behind every list, and draws the row. The same function runs at build time and in the browser.
- `src/lib/taxonomy.ts` sorts the free-text technology and weakness tags into a dozen broad groups for the explorer, and reads the CVSS score out of `evidence`. A new tag needs no change unless it fits none of the groups.
- `src/lib/map.ts` draws the attack map at `/map/`. `journeyOf` in `taxonomy.ts` gives each advisory one route from its first matching technology, weakness and impact, so list the main one first. Shared links use `from`, `by`, `to` and `x=1`.
- The due list on the home page is every advisory with a `dueDate` still ahead of the reader's own date, so set `dueDate` whenever CISA lists a flaw.
- In dark mode the home page becomes the night scene: `src/components/Night.astro` puts the black hole from About behind the headline, and `src/scripts/orbits.ts` reads the due list on the page and sets each flaw orbiting at a distance set by its days left. Nothing in it needs editing when advisories change.
- `src/styles/site.css` holds the whole design. Yellow marks what is due, white what is new, and red is kept for known exploitation.
- Explorer links accept `q`, `x=1`, `due=ahead|past`, `score`, `area`, `weakness-type`, `saved=1`, `watch=1` and `sort=score|due`. Links from the earlier explorer (`technology`, `weakness`, `impact`, `evidence`, `action`, `priority`) still work.

The existing meme images are served from `public/images/photos/`. Additions should follow the current `memes-N.jpg` naming convention and the count in `src/pages/memes/index.astro` should be updated.

## GitHub Pages

Pushes to `master` run `.github/workflows/deploy.yml`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**. The custom domain is retained through `public/CNAME`.

## Public-content boundary

This is a public, independent project. Do not add confidential employer information, internal URLs, proprietary code, private incident details, credentials, or non-public vulnerability data.
