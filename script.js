/* Static-site enhancements: floating + hover polish.
   Safe with native scroll — no wheel listeners, no body-level mousemove,
   no smooth-scroll hijacking. Each effect is scoped to specific elements. */

(function () {
  'use strict';

  document.documentElement.classList.add('js');

  const PREFERS_REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TOUCH = window.matchMedia('(hover: none)').matches;

  /* ── Reveal-on-scroll
        IntersectionObserver fires when an element crosses the viewport
        boundary; it does not intercept wheel events. */
  if ('IntersectionObserver' in window) {
    const revealObs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('reveal-in');
          revealObs.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    document.querySelectorAll(
      '.wc, .wy, .pc, .how-step, .pb-item, .event-card, ' +
      '.feat-event-card, .feat-video-box, .stat-item, .ai, ' +
      '.sec-intro, .intro-bridge-q, .intro-bridge-p, .intro-bridge-r, ' +
      '.words-t, .cta-t, .prob-img, .fbar, .tabs-right, .ft-in'
    ).forEach((el) => revealObs.observe(el));
  }

  /* ── Count-up numbers
        Any element with .count-up eases its number from 0 to its final
        value the first time it's half in view. Preserves trailing
        suffixes like "+" or "%" so "16+" and "20%" both animate cleanly.
        Slow ease-out for a deliberate, satisfying finish. */
  if (!PREFERS_REDUCED && 'IntersectionObserver' in window) {
    const counted = new WeakSet();
    const countObs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        if (counted.has(el)) return;
        counted.add(el);

        const raw = el.textContent.trim();
        const match = raw.match(/^(\d+)(.*)$/);
        if (!match) { countObs.unobserve(el); return; }
        const target = parseInt(match[1], 10);
        const suffix = match[2];
        if (!target) { countObs.unobserve(el); return; }

        const dur = 2800;
        const t0 = performance.now();
        const tick = (now) => {
          const t = Math.min((now - t0) / dur, 1);
          const eased = 1 - Math.pow(1 - t, 3);
          el.textContent = Math.round(target * eased) + suffix;
          if (t < 1) requestAnimationFrame(tick);
          else el.textContent = target + suffix;
        };
        el.textContent = '0' + suffix;
        requestAnimationFrame(tick);
        countObs.unobserve(el);
      });
    }, { threshold: 0.5 });
    document.querySelectorAll('.count-up').forEach((el) => countObs.observe(el));
  }

  /* ── Funnel separator bars — scroll-driven, bidirectional
        Each bar's scaleX is recomputed every frame from the .sep-lines
        position inside the viewport. Scroll up and the bars shrink
        back. Scroll past and they stay at full scale. */
  function updateSeparators() {
    const groups = document.querySelectorAll('.sep-lines');
    if (!groups.length) return;
    const vh = window.innerHeight;
    groups.forEach((el) => {
      const rect = el.getBoundingClientRect();
      const elH = Math.max(rect.height, 50);
      const progress = Math.max(0, Math.min(1, (vh - rect.top) / (vh + elH)));
      const isBtm = el.closest('.sep') && el.closest('.sep').classList.contains('btm');
      const bars = el.querySelectorAll('.sep-bar');
      const N = bars.length;
      const span = Math.max(N - 1, 1);
      bars.forEach((bar, i) => {
        // Order so the widest bar (closest to the section boundary) grows first
        const order = isBtm ? i : (N - 1 - i);
        const startP = 0.30 + (order / span) * 0.30;
        const endP = startP + 0.18;
        const p = Math.max(0, Math.min(1, (progress - startP) / (endP - startP)));
        bar.style.transform = 'scaleX(' + p.toFixed(3) + ')';
      });
    });
  }
  if (PREFERS_REDUCED) {
    document.querySelectorAll('.sep-bar').forEach((b) => {
      b.style.transform = 'scaleX(1)';
    });
  }

  /* ── Scroll-driven separator update via the native scroll event
        Native wheel scroll is smooth on modern browsers/OSes; we just
        listen passively and update the bars each frame. No event
        hijacking, no preventDefault, nothing competing with the
        browser's own scroll. */
  let sepRAF = null;
  function onScrollSep() {
    if (sepRAF) return;
    sepRAF = requestAnimationFrame(() => {
      updateSeparators();
      sepRAF = null;
    });
  }
  window.addEventListener('scroll', onScrollSep, { passive: true });
  window.addEventListener('resize', onScrollSep);
  updateSeparators();

  /* ── Eyebrow hex scramble
        Each .ey-t label decodes from random 0-9/A-F characters to its
        real text the first time it enters view. Mono font keeps the
        width steady so nothing reflows during the scramble. */
  if ('IntersectionObserver' in window && !PREFERS_REDUCED) {
    const HEX = '0123456789ABCDEF';
    const scrambled = new WeakSet();
    const scrambleObs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        if (scrambled.has(el)) return;
        scrambled.add(el);

        const finalText = el.textContent;
        const len = finalText.length;
        const dur = 1500;
        const t0 = performance.now();
        const tick = (now) => {
          const t = Math.min((now - t0) / dur, 1);
          const eased = 1 - Math.pow(1 - t, 2);
          const revealed = Math.floor(eased * len);
          let out = '';
          for (let i = 0; i < len; i++) {
            const ch = finalText[i];
            if (ch === ' ' || i < revealed) out += ch;
            else out += HEX[(Math.random() * 16) | 0];
          }
          el.textContent = out;
          if (t < 1) requestAnimationFrame(tick);
          else el.textContent = finalText;
        };
        requestAnimationFrame(tick);
        scrambleObs.unobserve(el);
      });
    }, { threshold: 0.4 });
    document.querySelectorAll('.ey-t').forEach((el) => scrambleObs.observe(el));
  }

  /* ── Hero floating particles
        Pure CSS animation; JS just spawns the elements. */
  if (!TOUCH && !PREFERS_REDUCED) {
    const heroBox = document.querySelector('.hero-box');
    if (heroBox) {
      const frag = document.createDocumentFragment();
      for (let i = 0; i < 16; i++) {
        const p = document.createElement('span');
        p.className = 'hero-pt';
        const size = (Math.random() * 3 + 1.5).toFixed(2);
        p.style.cssText =
          'width:' + size + 'px;height:' + size + 'px;' +
          'left:' + (Math.random() * 60 + 2) + '%;' +
          'top:' + (Math.random() * 80 + 10) + '%;' +
          'animation-duration:' + (Math.random() * 6 + 9) + 's;' +
          'animation-delay:' + (Math.random() * 8) + 's;';
        frag.appendChild(p);
      }
      heroBox.appendChild(frag);
    }
  }

  /* ── Hero image bob + gradient pulse
        Added after the entrance animation completes so the transform
        property hand-off is seamless. */
  if (!PREFERS_REDUCED) {
    setTimeout(() => {
      const img = document.querySelector('.hero-img');
      const grad = document.querySelector('.hero-grad');
      if (img) img.classList.add('bob');
      if (grad) grad.classList.add('pulse');
    }, 1800);
  }

  /* ── Marquee speed reacts to scroll velocity
        Passive scroll listener — does not block scrolling. */
  if (!PREFERS_REDUCED) {
    const scroller = document.querySelector('.mq-scroller');
    if (scroller) {
      let lastY = window.scrollY;
      let lastT = performance.now();
      let resetTimer;
      const BASE = 35;
      window.addEventListener('scroll', () => {
        const now = performance.now();
        const dt = Math.max(1, now - lastT);
        const dy = Math.abs(window.scrollY - lastY);
        const v = dy / dt;
        const accel = Math.min(v * 0.2, 1.4);
        scroller.style.animationDuration = (BASE / (1 + accel)).toFixed(2) + 's';
        lastY = window.scrollY;
        lastT = now;
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          scroller.style.animationDuration = BASE + 's';
        }, 320);
      }, { passive: true });
    }
  }

  /* ── 3D tilt on image cards
        Per-card mousemove with rAF throttling. The transition is removed
        during tilt for instant response, then restored on mouseleave so
        the card eases back smoothly. */
  if (!TOUCH && !PREFERS_REDUCED) {
    document.querySelectorAll('.wc, .feat-event-card, .event-card').forEach((card) => {
      let raf = null;
      card.addEventListener('mousemove', (e) => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          const r = card.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - 0.5;
          const y = (e.clientY - r.top) / r.height - 0.5;
          card.style.transition = 'none';
          card.style.transform =
            'perspective(900px) rotateY(' + (x * 3).toFixed(2) + 'deg) ' +
            'rotateX(' + (y * -3).toFixed(2) + 'deg) translateY(-4px)';
          raf = null;
        });
      });
      card.addEventListener('mouseleave', () => {
        card.style.transition = 'transform 0.5s cubic-bezier(.16,1,.3,1)';
        card.style.transform = '';
      });
    });
  }

})();
