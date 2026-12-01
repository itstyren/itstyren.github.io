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
- `.github/workflows/citations.yml` reads Google Scholar every Monday and redeploys if the numbers changed. Scholar sometimes blocks GitHub's servers; then the old numbers are kept. To refresh by hand, run `python3 scripts/update_citations.py` locally and commit the result.

One-time setting: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
