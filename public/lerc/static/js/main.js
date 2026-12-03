// LERC project page: sticky header, section highlighting, figure lightbox,
// scroll-to-top and BibTeX copy.
(() => {
  const header = document.querySelector('.site-header');
  const toTop = document.querySelector('.scroll-to-top');
  const onScroll = () => {
    header?.classList.toggle('is-scrolled', window.scrollY > 8);
    toTop?.classList.toggle('visible', window.scrollY > 300);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  window.scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  // Highlight the nav link of the section in view.
  const links = new Map(
    [...document.querySelectorAll('.lerc-nav a[href^="#"]')].map((a) => [a.getAttribute('href').slice(1), a]),
  );
  if ('IntersectionObserver' in window && links.size) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          links.forEach((a) => a.classList.remove('is-active'));
          links.get(e.target.id)?.classList.add('is-active');
        });
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    links.forEach((_, id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }

  // Click a figure to see it full size.
  const box = document.querySelector('dialog.lightbox');
  const boxImg = box?.querySelector('img');
  if (box && boxImg && typeof box.showModal === 'function') {
    document.querySelectorAll('img.zoomable').forEach((img) => {
      img.addEventListener('click', () => {
        boxImg.src = img.currentSrc || img.src;
        boxImg.alt = img.alt;
        box.showModal();
      });
    });
    box.addEventListener('click', () => box.close());
  }

  // Copy BibTeX (button styles come from the template's index.css).
  window.copyBibTeX = async () => {
    const code = document.getElementById('bibtex-code');
    const btn = document.querySelector('.copy-bibtex-btn');
    const label = btn?.querySelector('.copy-text');
    if (!code || !btn || !label) return;
    try {
      await navigator.clipboard.writeText(code.textContent);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = code.textContent;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    btn.classList.add('copied');
    label.textContent = 'Cop';
    setTimeout(() => {
      btn.classList.remove('copied');
      label.textContent = 'Copy';
    }, 2000);
  };
})();
