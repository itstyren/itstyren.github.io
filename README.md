# tyren.page

Personal academic homepage of Tianyu Ren, built with [Astro](https://astro.build) and deployed to GitHub Pages.

## Updating content

Everything you normally edit lives in `src/data/`:

| What | File |
|---|---|
| Name, links, education, visits, awards, service | `src/data/profile.yaml` |
| About text | `src/data/about.md` |
| News (newest first, `date: YYYY-MM`) | `src/data/news.yaml` |
| Publications | `src/data/papers.bib` |
| Paper thumbnails | `src/assets/papers/` |
| Citation counts (written by a workflow) | `src/data/citations.json` |

### Adding a paper

Paste the BibTeX entry into `papers.bib` (Google Scholar, the publisher or `curl -LH "Accept: application/x-bibtex" https://doi.org/<DOI>` all work), then add the site-only fields you want:

```bibtex
  abbr          = {AAMAS},            % short venue name, shown as a badge
  topic         = {marl},             % marl | egt | decision (filters on /publications/)
  selected      = {true},             % show on the home page
  tldr          = {One sentence.},    % shown under selected papers
  preview       = {ren2025bottom.png},% image in src/assets/papers/
  corresponding = {true},             % adds * to your name
  arxiv         = {2502.01971},
  pdf           = {https://...},
  code          = {https://github.com/...},
  website       = {/lerc/},           % project page, shown as a "Project page" button
```

These fields are left out of the BibTeX that visitors copy with **Cite**. A typo in a field or a missing file stops the build with a message saying which entry is wrong.

## Local preview

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # production build into dist/
```

## Deployment

- `.github/workflows/deploy.yml` builds and publishes on every push to `master`.
  One-time setting: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

### Citation counts

Google Scholar answers `403` to GitHub's servers, so the counts are refreshed from a personal machine instead:

- `scripts/update_citations.py` reads the public Scholar profile (standard library only) and rewrites `src/data/citations.json` if the numbers changed.
- `scripts/update_citations_local.sh` pulls, runs it, and commits and pushes when something changed; the push triggers a deploy.
- On `tyren-mif` a systemd user timer runs that script every Monday from a separate clone in `~/.local/share/tyren-page-citations/`, so it never touches a working copy:

```bash
systemctl --user list-timers tyren-page-citations.timer   # next run
systemctl --user start tyren-page-citations.service       # run now
journalctl --user -u tyren-page-citations.service -n 20   # last output
```

Because the timer pushes commits, run `git pull` before editing in another clone.
