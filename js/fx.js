/* Motion layer: scroll progress, reveal-on-scroll with stagger, card tilt, parallax hero.
   Everything is progressive: without this file the page is fully visible and usable. */
(function () {
    const root = document.documentElement;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    root.classList.add('js-fx');

    // ---- scroll progress + hero parallax ----
    const bar = document.getElementById('scroll-progress');
    const art = document.querySelector('.hero-art');
    let ticking = false;
    function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            const y = window.scrollY, max = document.documentElement.scrollHeight - innerHeight;
            if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? y / max : 0) + ')';
            if (art && y < 900) art.style.setProperty('--py', (y * 0.18).toFixed(1) + 'px'), art.style.setProperty('--rot', (y * 0.05).toFixed(1) + 'deg');
            root.style.setProperty('--scroll', y.toFixed(0));
            ticking = false;
        });
    }
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // ---- reveal on scroll ----
    const SEL = '.featured-card, .category-card, .product-card, .testimonials-section, .contact-section, .my-about-card, #gift-banner, #featured-section h2, #categories-home-section h2';
    const io = new IntersectionObserver(entries => {
        entries.forEach(en => {
            if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
        });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    function track(el) {
        if (el.dataset.fx) return;
        el.dataset.fx = '1';
        el.classList.add('reveal');
        const sibs = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
        el.style.setProperty('--d', Math.min(sibs, 6) * 55 + 'ms');
        io.observe(el);
    }
    function scan(node) {
        if (node.nodeType !== 1) return;
        if (node.matches && node.matches(SEL)) track(node);
        node.querySelectorAll && node.querySelectorAll(SEL).forEach(track);
    }
    // Safety net: anything already above the fold line is shown even if the observer was skipped (fast jumps, zoom, etc.)
    function sweep() {
        document.querySelectorAll('.reveal:not(.in)').forEach(el => {
            const r = el.getBoundingClientRect();
            if (r.top < innerHeight * 1.05 && r.bottom > -50) { el.classList.add('in'); io.unobserve(el); }
        });
    }
    addEventListener('scroll', sweep, { passive: true });
    addEventListener('resize', sweep);
    setInterval(sweep, 800);
    scan(document.body);
    new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(scan))).observe(document.body, { childList: true, subtree: true });

    // ---- 3D tilt on product-ish cards (fine pointers only) ----
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        document.addEventListener('pointermove', e => {
            const card = e.target.closest && e.target.closest('.product-card, .featured-card, .category-card');
            if (!card) return;
            const r = card.getBoundingClientRect();
            const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
            card.style.setProperty('--tx', (x * 7).toFixed(2) + 'deg');
            card.style.setProperty('--ty', (-y * 7).toFixed(2) + 'deg');
        }, { passive: true });
        document.addEventListener('pointerout', e => {
            const card = e.target.closest && e.target.closest('.product-card, .featured-card, .category-card');
            if (card && !card.contains(e.relatedTarget)) { card.style.setProperty('--tx', '0deg'); card.style.setProperty('--ty', '0deg'); }
        }, { passive: true });
    }
})();
