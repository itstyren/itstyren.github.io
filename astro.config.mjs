// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Old academicpages URLs → where that content lives now.
// Paper anchors are the BibTeX keys in src/data/papers.bib.
const oldPaperPages = {
  '2021-03-01-CHAOS': 'zhou2021low',
  '2021-04-01-AMC': 'zheng2021emergence',
  '2021-10-01-CSF': 'ren2021evolutionary',
  '2022-06-15-PhysicaA': 'zheng2022evolution',
  '2022-12-16-NJP': 'zhuo2022evolution',
  '2023-05-15-AMC': 'huang2023evolution',
  '2023-08-14-TEVC': 'ren2024reputation',
  '2024-05-04-IJCAI': 'ren2024enhancing',
  '2024-06-16-AMC': 'zhang2024promoting',
  '2024-07-15-PRE': 'he2024temporal',
  '2024-12-23-AMMAS': 'ren2025bottom',
  '2025-06-01-ESWA': 'yao2025feature',
  '2026-01-01-IPM': 'yao2026linguistic',
};

const redirects = {
  '/about': '/',
  '/about.html': '/',
  '/resume': '/cv/',
  '/talks': '/',
  '/teaching': '/',
  '/portfolio': '/',
  '/year-archive': '/',
  '/talkmap.html': '/',
  // The LERC project page lives in public/lerc/ (it used to be its own Pages repo, itstyren/lerc).
  '/LERC-project-page': '/lerc/',
  ...Object.fromEntries(
    Object.entries(oldPaperPages).map(([old, key]) => [`/publication/${old}`, `/publications/#${key}`]),
  ),
};

export default defineConfig({
  site: 'https://tyren.page',
  trailingSlash: 'ignore',
  compressHTML: true,
  redirects,
  integrations: [sitemap()],
});
