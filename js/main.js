// Ichiban Catering — shared: island nav, smooth scroll (Lenis), parallax (GSAP), reveal
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Island nav
  const island = document.getElementById('island');
  const burger = island && island.querySelector('.burger');
  if (burger) {
    const setOpen = open => {
      island.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', open);
      burger.setAttribute('aria-label', open ? 'Цэс хаах' : 'Цэс нээх');
      island.style.height = open ? island.scrollHeight + 'px' : '';
      if (window.__lenis) open ? window.__lenis.stop() : window.__lenis.start();
    };
    burger.addEventListener('click', () => setOpen(!island.classList.contains('open')));
    island.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('click', e => { if (island.classList.contains('open') && !island.contains(e.target)) setOpen(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
    addEventListener('resize', () => { if (innerWidth > 960) setOpen(false); });
  }
  const onScroll = y => island && island.classList.toggle('compact', y > 40);

  // Smooth scroll
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ duration: 1.15, easing: t => 1 - Math.pow(1 - t, 3.2), smoothWheel: true });
    lenis.on('scroll', e => onScroll(e.scroll));
    window.__lenis = lenis;
    document.querySelectorAll('a[href*="#"]').forEach(a => {
      const url = new URL(a.href, location.href);
      if (url.pathname !== location.pathname || !url.hash) return;
      a.addEventListener('click', e => {
        const el = document.querySelector(url.hash);
        if (!el) return;
        e.preventDefault();
        lenis.scrollTo(el, { offset: -90 });
        history.replaceState(null, '', url.hash);
      });
    });
  }
  addEventListener('scroll', () => onScroll(scrollY), { passive: true });
  onScroll(scrollY);

  const els = document.querySelectorAll('.rv');
  const hasGsap = window.gsap && window.ScrollTrigger && !reduce;

  if (!hasGsap) {
    if (!('IntersectionObserver' in window) || reduce) { els.forEach(e => e.classList.add('in')); return; }
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { threshold: 0.12 });
    els.forEach(e => io.observe(e));
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  if (lenis) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // Reveal (GSAP handles it; drop CSS transition)
  const groups = [['.sets', '.set'], ['.feats', '.feat'], ['.info-grid', '.info-card'], ['.chips', 'span'], ['.opts', '.opt']];
  const inGroup = el => groups.some(([w, i]) => el.matches(i) && el.closest(w));
  els.forEach(el => {
    el.classList.add('in');
    if (inGroup(el)) return;
    gsap.fromTo(el, { y: 48, opacity: 0 }, {
      y: 0, opacity: 1, duration: 1.1, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    });
  });
  els.forEach(e => (e.style.transition = 'none'));

  // Section junctions: content softly fades/blur-in when entering, eases back as it leaves
  document.querySelectorAll('main > section:not(.hero)').forEach(sec => {
    const head = sec.querySelector('.center, .exp-head, .about .wrap > div:last-child');
    if (head) gsap.fromTo(head, { filter: 'blur(6px)' }, { filter: 'blur(0px)', ease: 'none', scrollTrigger: { trigger: sec, start: 'top 100%', end: 'top 70%', scrub: true } });
    gsap.fromTo(sec, { opacity: .35 }, { opacity: 1, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top 70%', scrub: true } });
  });

  // Staggered groups
  groups.forEach(([wrap, item]) => {
    document.querySelectorAll(wrap).forEach(w => {
      const items = [...w.querySelectorAll(item)];
      items.forEach(i => (i.style.transition = 'none'));
      gsap.from(items, {
        y: 40, opacity: 0, duration: .9, ease: 'power3.out', stagger: .08, clearProps: 'transform,opacity',
        scrollTrigger: { trigger: w, start: 'top 85%', once: true },
        onComplete: () => items.forEach(i => (i.style.transition = '')),
      });
    });
  });

  // Hero: background drifts slower, copy lifts & fades
  const heroBg = document.querySelector('.hero-bg');
  if (heroBg) {
    gsap.fromTo(heroBg, { scale: 1.12 }, { scale: 1, duration: 2.2, ease: 'power2.out' });
    gsap.to(heroBg, { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero-copy', { yPercent: -18, opacity: 0, filter: 'blur(6px)', ease: 'none', scrollTrigger: { trigger: '.hero', start: '20% top', end: 'bottom top', scrub: true } });
    gsap.to('.hero-shade', { opacity: .55, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.from('.hero-copy > *', { y: 40, opacity: 0, duration: 1.1, ease: 'power3.out', stagger: .1, delay: .15 });
  }

  // Image parallax inside frames
  document.querySelectorAll('[data-par]').forEach(img => {
    const frame = img.parentElement;
    gsap.fromTo(img, { yPercent: -7 }, {
      yPercent: 7, ease: 'none',
      scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });

  // Floating leaves
  document.querySelectorAll('.leaf').forEach((leaf, i) => {
    gsap.to(leaf, { yPercent: i % 2 ? -40 : 40, rotate: i % 2 ? 8 : -8, ease: 'none',
      scrollTrigger: { trigger: leaf.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // About badge floats
  const badge = document.querySelector('.badge');
  if (badge) gsap.to(badge, { yPercent: -60, ease: 'none', scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: true } });

  addEventListener('load', () => ScrollTrigger.refresh());
})();

// ---- Living hover: spotlight + subtle 3D tilt, and custom circle cursor ----
(() => {
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine) return;

  // spotlight + tilt
  const tiltSel = '.feat, .info-card, .bento figure, .set, .opt';
  document.querySelectorAll(tiltSel).forEach(el => {
    const max = el.matches('.bento figure') ? 4 : 6;
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', x * 100 + '%');
      el.style.setProperty('--my', y * 100 + '%');
      if (!reduce) el.style.transform = `perspective(900px) rotateX(${(.5 - y) * max}deg) rotateY(${(x - .5) * max}deg) translateY(-6px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });

  // cursor
  const dot = document.createElement('div'); dot.className = 'cur-dot';
  const ring = document.createElement('div'); ring.className = 'cur-ring'; ring.innerHTML = '<b></b>';
  document.body.append(dot, ring);
  const label = ring.querySelector('b');
  let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, shown = false;
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY;
    if (!shown) { shown = true; rx = mx; ry = my; document.documentElement.classList.add('has-cursor'); }
    dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
  }, { passive: true });
  document.addEventListener('mouseleave', () => document.documentElement.classList.remove('has-cursor'));
  document.addEventListener('mouseenter', () => shown && document.documentElement.classList.add('has-cursor'));
  addEventListener('pointerdown', () => ring.classList.add('down'));
  addEventListener('pointerup', () => ring.classList.remove('down'));
  (function loop() {
    rx += (mx - rx) * .18; ry += (my - ry) * .18;
    ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    requestAnimationFrame(loop);
  })();

  const state = t => {
    ring.classList.remove('link', 'view', 'light');
    if (!t) return;
    if (t.closest('a, button, label, .opt, input, select, textarea, .chips span')) ring.classList.add('link');
    if (t.closest('.hero')) ring.classList.add('light');
  };
  document.addEventListener('pointerover', e => state(e.target));
})();
