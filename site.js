/* The published diagram uses the analytic heavy-ball solution documented in
   reproducibility.html#cover. Interpolation between integer iterations is
   illustrative and follows the same continuous extension as the original SVG. */
(() => {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const figure = document.querySelector('.hero-figure');
  const plot = figure?.querySelector('.figure-plot');
  const canvas = plot?.querySelector('canvas');
  const context = canvas?.getContext('2d');
  let setTrajectoryPointer = null;

  if (context && plot) {
    const lastIteration = 35;
    const modeCount = 45;
    const sampleCount = 126;
    const viewWidth = 600;
    const viewHeight = 336;
    const duration = 4600;
    let iteration = motion.matches ? lastIteration : 0;
    let playing = !motion.matches;
    let visible = false;
    let frame = 0;
    let timestamp = null;
    let pointerSample = null;

    function coordinate(mode, k) {
      const u = mode / (modeCount - 1);
      const t = k / lastIteration;
      const theta = 0.07 + 0.8 * u;
      const x = Math.exp(-0.026 * k) * Math.cos(k * theta);
      // Subtract the crop's original viewBox x-coordinate (400).
      return [15 + 655 * t + 140 * u, 93 + 244 * u - 143 * x - 107 * t];
    }

    const samples = Array.from({ length: modeCount }, (_, mode) =>
      Array.from({ length: sampleCount }, (_, index) =>
        coordinate(mode, lastIteration * index / (sampleCount - 1))));

    function draw() {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      const complete = iteration >= lastIteration;
      plot.classList.toggle('trajectory-running', !complete);
      if (complete && !pointerSample) return;

      context.setTransform(canvas.width / viewWidth, 0, 0, canvas.height / viewHeight, 0, 0);
      const endSample = Math.floor(iteration / lastIteration * (sampleCount - 1));
      if (!complete) {
        context.strokeStyle = 'rgba(164, 200, 250, .9)';
        context.lineWidth = 0.8;
        context.lineJoin = 'round';
        context.beginPath();
        samples.forEach((points, mode) => {
          context.moveTo(points[0][0], points[0][1]);
          for (let index = 1; index <= endSample; index += 1) {
            context.lineTo(points[index][0], points[index][1]);
          }
          const [x, y] = coordinate(mode, iteration);
          context.lineTo(x, y);
        });
        context.stroke();

        // A sample of the current analytic coordinates makes the direction
        // of motion legible without obscuring all 45 lines in the bundle.
        context.beginPath();
        for (let mode = 0; mode < modeCount; mode += 3) {
          const [x, y] = coordinate(mode, iteration);
          context.moveTo(x + 1.65, y);
          context.arc(x, y, 1.65, 0, Math.PI * 2);
        }
        context.fillStyle = '#edf4ff';
        context.fill();
      }

      // The mouse illuminates a sparse set of points on the existing analytic
      // curves. The geometry itself is never distorted or replaced.
      if (pointerSample && !motion.matches) {
        const radius = 52;
        for (let mode = 0; mode < modeCount; mode += 3) {
          for (let index = 0; index <= endSample; index += 4) {
            const [x, y] = samples[mode][index];
            const distance = Math.hypot(x - pointerSample.x, y - pointerSample.y);
            if (distance < radius) {
              const weight = 1 - distance / radius;
              context.fillStyle = `rgba(225, 240, 255, ${0.82 * weight})`;
              context.beginPath();
              context.arc(x, y, 1.35 + weight * 0.85, 0, Math.PI * 2);
              context.fill();
            }
          }
        }
      }
    }

    setTrajectoryPointer = position => {
      const next = position && { x: position.x * viewWidth, y: position.y * viewHeight };
      if ((!next && !pointerSample) || (next && pointerSample && Math.hypot(next.x - pointerSample.x, next.y - pointerSample.y) < 0.25)) return;
      pointerSample = next;
      if (!playing || !visible) draw();
    };

    function stopFrame() {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      timestamp = null;
    }

    function advance(now) {
      frame = 0;
      if (!playing || !visible || document.hidden) return;
      if (motion.matches) {
        finishForReducedMotion();
        return;
      }
      if (timestamp !== null) {
        const elapsed = now - timestamp;
        iteration = Math.min(lastIteration, iteration + elapsed * lastIteration / duration);
      }
      timestamp = now;
      draw();
      if (iteration >= lastIteration) {
        playing = false;
        timestamp = null;
      }
      reconcilePlayback();
    }

    function reconcilePlayback() {
      if (!playing || !visible || document.hidden) {
        stopFrame();
        return;
      }
      if (!frame) frame = window.requestAnimationFrame(advance);
    }

    function finishForReducedMotion() {
      playing = false;
      iteration = lastIteration;
      pointerSample = null;
      stopFrame();
      draw();
    }

    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(plot.clientWidth * ratio));
      canvas.height = Math.max(1, Math.round(plot.clientHeight * ratio));
      draw();
    }

    canvas.hidden = false;
    resize();

    if ('ResizeObserver' in window) {
      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(plot);
    } else {
      window.addEventListener('resize', resize, { passive: true });
    }

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        reconcilePlayback();
      }, { threshold: 0.12 });
      observer.observe(plot);
    } else {
      visible = true;
      reconcilePlayback();
    }

    document.addEventListener('visibilitychange', reconcilePlayback);
    motion.addEventListener('change', () => {
      if (motion.matches) finishForReducedMotion();
    });
  }

  // One-time scroll entrances leave the semantic document fully visible before
  // the script runs and when reduced motion is requested.
  if ('IntersectionObserver' in window && !motion.matches) {
    const entrances = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('entered');
          entrances.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -5% 0px' });
    document.querySelectorAll('.section-heading, .study-figure, .editorial-grid').forEach(element => entrances.observe(element));
    document.documentElement.classList.add('motion-enabled');
  }

  // The active item follows the section in the reading area, including after
  // scrolling directly instead of following a navigation link.
  if ('IntersectionObserver' in window) {
    function trackNavigation(selector, rootMargin) {
      const links = Array.from(document.querySelectorAll(selector));
      if (!links.length) return;
      const inReadingArea = new Set();
      function highlight() {
        const hash = window.location.hash.slice(1);
        const current = inReadingArea.has(hash) ? hash : inReadingArea.values().next().value;
        links.forEach(link => {
          if (current && new URL(link.href).hash === `#${current}`) {
            link.setAttribute('aria-current', 'location');
          } else {
            link.removeAttribute('aria-current');
          }
        });
      }
      const activeSection = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) inReadingArea.add(entry.target.id);
          else inReadingArea.delete(entry.target.id);
        });
        highlight();
      }, { rootMargin });
      links.forEach(link => {
        const section = document.getElementById(new URL(link.href).hash.slice(1));
        if (section) activeSection.observe(section);
      });
      window.addEventListener('hashchange', highlight);
    }
    trackNavigation('.main-nav a', '-16% 0px -66% 0px');
    trackNavigation('.direction-nav a', '-28% 0px -68% 0px');
    trackNavigation('.note-aside a', '-20% 0px -64% 0px');

    // Match the sticky header to the surface directly below it.
    const header = document.querySelector('.site-header');
    const paperSections = Array.from(document.querySelectorAll('.paper'));
    let headerObserver = null;
    function observeReadingSurface() {
      headerObserver?.disconnect();
      if (!header) return;
      document.documentElement.classList.toggle('paper-context', Boolean(document.querySelector('main.paper')));
      if (window.innerWidth <= 1000) return;
      const visible = new Set();
      const top = Math.round(header.getBoundingClientRect().height);
      const bottom = Math.max(0, window.innerHeight - top - 3);
      headerObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        });
        document.documentElement.classList.toggle('paper-context', visible.size > 0);
      }, { rootMargin: `-${top}px 0px -${bottom}px 0px` });
      paperSections.forEach(section => headerObserver.observe(section));
    }
    observeReadingSurface();
    window.addEventListener('resize', observeReadingSurface, { passive: true });
  }

  // Each plate is an analytic illustration with the same ink and scroll clock.
  // The seam at a chapter boundary is decorative, not a plotted observation.
  const tau = 2 * Math.PI;
  const clamp = value => Math.min(1, Math.max(0, value));
  const scenes = [
    // Orbits (c a, b / c) on the positive quadrant, viewed obliquely.
    function equivalence({ trace, dot }, progress) {
      for (let i = 0; i <= 26; i++) {
        const radius = 0.34 + i / 31;
        const orbit = t => {
          const u = (t - 0.5) * 3.28;
          const a = radius * Math.exp(u);
          const b = radius * Math.exp(-u);
          return [300 + 49 * (a - b), 299 - 37 * (a + b) - 38 * radius];
        };
        trace(orbit, i === 16 ? 1 : 0.44, 72);
        if (i % 2 === 0) dot(orbit(0.16 + progress * 0.68), i === 16 ? 4 : 2.2);
      }
    },

    // Opposite hidden signs at a shared observation. The histories are schematic.
    function observations({ trace, dot }, progress) {
      for (const sign of [-1, 1]) {
        for (let i = 0; i <= 14; i++) {
          const branch = t => {
            const x = t * 2 - 1;
            const spread = Math.sin(x * 2.44) * (42 + i * 5.5);
            return [4 + 592 * t, 140 + sign * spread * (1 + 0.12 * Math.cos(6 * x + progress * tau))];
          };
          trace(branch, i === 14 ? 0.96 : 0.4, 96);
          if (i % 4 === 2) dot(branch(progress), i === 14 ? 3.6 : 1.8);
        }
      }
      dot([300, 140], 4);
    },

    // A rotating two-coordinate Jacobian J(t) = [cos t, sin t], P = I.
    // Each row is a cross-time inner product with exponential memory.
    function history({ trace, dot }, progress) {
      for (let i = 0; i <= 30; i++) {
        const t = i / 30;
        const kernel = s => {
          const lag = s * 8.8;
          const angle = u => u + 0.55 * Math.sin(u + progress * tau);
          const value = Math.exp(-0.18 * lag) * Math.cos(angle(t * 6) - angle(t * 6 - lag));
          return [35 + 388 * s + 148 * t, 108 + 101 * t - 53 * s - 87 * value];
        };
        trace(kernel, i % 10 === 0 ? 0.9 : 0.4, 96);
        if (i % 3 === 0) dot(kernel(progress), 2.1);
      }
    },

    // A unit vector in C² with fixed component magnitudes, drawn in projection.
    // The circular sections all keep the same radius as the phases advance.
    function phase({ trace, dot }, progress) {
      for (let i = 0; i < 26; i++) {
        const u = i / 25;
        const twist = u * Math.PI + progress * 1.45;
        const orbit = t => {
          const angle = tau * t;
          const x = Math.cos(angle) * Math.SQRT1_2;
          const y = Math.sin(angle) * Math.SQRT1_2;
          return [130 + u * 340 + 149 * x, 140 + 142 * (y * Math.cos(twist) + 0.35 * x * Math.sin(twist))];
        };
        trace(orbit, i % 5 === 0 ? 0.72 : 0.34, 96);
        dot(orbit(progress + u * 0.67), i % 5 === 0 ? 3 : 1.55);
      }
    },

    // Continuous visual interpolation of z_k = z_0 (r exp(i omega))^k.
    function spectrum({ trace, dot }, progress) {
      for (let i = 0; i < 18; i++) {
        const spiral = t => {
          const k = 28 * t;
          const angle = 0.56 * k + i * tau / 18 + progress * 1.8;
          const radius = Math.exp(-0.093 * k);
          return [300 + 273 * radius * Math.cos(angle), 140 + 133 * radius * Math.sin(angle)];
        };
        trace(spiral, i % 3 === 0 ? 0.82 : 0.4, 144);
        dot(spiral(0.06 + progress * 0.54), 2.55);
      }
    },

    // Phase differences are vertex potential differences on a weighted graph.
    function feedback({ trace, dot }, progress) {
      const n = 22;
      const vertices = Array.from({ length: n }, (_, i) => {
        const a = tau * i / n;
        const phase = a + 0.215 * Math.sin(3 * a + tau * progress) + 0.6 * progress;
        return [300 + 246 * Math.cos(phase), 140 + 119 * Math.sin(phase)];
      });
      vertices.forEach(([x, y], i) => {
        for (const step of [1, 4, 8, 9]) {
          const [x2, y2] = vertices[(i + step) % n];
          trace(t => [x + (x2 - x) * t, y + (y2 - y) * t], step === 1 ? 0.9 : 0.32, 20);
        }
        dot([x, y], i % 3 === 0 ? 4 : 2.4);
      });
    },
  ];

  function makePlate(canvas) {
    const context = canvas.getContext('2d');
    if (!context) return null;
    const scene = scenes[Number(canvas.dataset.scene) - 1];
    const dark = canvas.closest('.night') !== null;
    const blue = dark ? '#a4c8fa' : '#245585';
    const accent = dark ? '#edf2f3' : '#245585';
    const seam = !scene;
    const height = seam ? 100 : 280;
    let previous = null;
    let gather = 0;
    let stroke = 0;

    function trace(point, opacity, count) {
      context.beginPath();
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        let [x, y] = point(t);
        // Outside the central reading band the lines gather into a common
        // ribbon. Only the fully unfolded plate depicts the analytic example.
        if (gather > 0) {
          const ribbon = 140 + 53 * Math.sin(t * tau + stroke * 0.042);
          x += (22 + 556 * t - x) * gather;
          y += (ribbon - y) * gather;
        }
        if (i === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      stroke++;
      context.globalAlpha = opacity * (1 - 0.68 * gather);
      context.lineWidth = opacity > 0.7 ? 1.65 : 1.05;
      context.stroke();
    }

    function dot([x, y], r) {
      context.globalAlpha = Math.max(0, 1 - 4 * gather);
      context.beginPath();
      context.arc(x, y, r, 0, tau);
      context.fill();
    }

    function bridge(progress) {
      // A single stroke spans both surfaces. Its crest passes the seam at
      // precisely the same scroll position in either direction.
      const ink = context.createLinearGradient(0, 0, 0, 100);
      ink.addColorStop(0, 'transparent');
      ink.addColorStop(0.49, blue);
      ink.addColorStop(0.51, dark ? '#245585' : '#a4c8fa');
      ink.addColorStop(1, 'transparent');
      context.strokeStyle = ink;
      if (dark) {
        context.translate(600, 0);
        context.scale(-1, 1);
      }
      for (let i = -7; i <= 7; i++) {
        const curve = t => [
          300 + 268 * Math.sin((t - 0.5) * Math.PI) + i * (4 + 7 * Math.cos(tau * (t - progress))),
          100 * t,
        ];
        trace(curve, i === 0 ? 0.95 : 0.36, 48);
        if (i === 0 && progress > 0.06 && progress < 0.94) {
          context.fillStyle = (progress < 0.5) === dark ? '#a4c8fa' : '#245585';
          dot(curve(progress), 3.1);
        }
      }
    }

    return (bounds, viewport, still) => {
      const center = bounds.top + bounds.height / 2;
      const time = still ? 0.42 : clamp(0.5 + (viewport * 0.48 - center) / (viewport * (seam ? 0.43 : 1.04)));
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(bounds.width * ratio);
      const h = Math.round(bounds.height * ratio);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      } else if (previous === time) return;
      previous = time;
      context.setTransform(w / 600, 0, 0, h / height, 0, 0);
      context.clearRect(0, 0, 600, height);
      context.strokeStyle = blue;
      context.fillStyle = accent;
      if (scene) {
        const edge = clamp((Math.abs(time - 0.5) - 0.32) / 0.18);
        gather = edge * edge * (3 - 2 * edge);
        stroke = 0;
        scene({ trace, dot }, time);
      } else {
        bridge(time);
      }
    };
  }

  const plates = Array.from(document.querySelectorAll('.chapter-art, .seam'), canvas => ({
    canvas, paint: makePlate(canvas),
  })).filter(plate => plate.paint);

  if (plates.length) document.documentElement.classList.add('has-plates');

  function paintPlates() {
    const viewport = window.innerHeight;
    const boxes = plates.map(({ canvas }) => canvas.getBoundingClientRect());
    plates.forEach(({ paint }, i) => {
      const bounds = boxes[i];
      if (motion.matches || (bounds.bottom >= -100 && bounds.top <= viewport + 100)) {
        paint(bounds, viewport, motion.matches);
      }
    });
  }

  // Preserve the section when switching between the two home pages.
  const language = document.querySelector('.home .language');
  if (language) {
    const destination = language.getAttribute('href');
    function matchSection() {
      const hash = location.hash;
      language.href = destination + (document.getElementById(hash.slice(1)) ? hash : '');
    }
    window.addEventListener('hashchange', matchSection);
    matchSection();
  }

  // Scroll-linked depth lives on decorative layers. Chapter titles settle
  // into their reading position before the center of the viewport.
  const depthZones = Array.from(document.querySelectorAll('[data-parallax-zone]'), zone => ({
    zone,
    heading: zone.querySelector('.direction-heading'),
    headingSide: Number(zone.id.slice(-2)) % 2 === 1 ? 1 : -1,
    hero: zone.classList.contains('hero'),
    layers: Array.from(zone.querySelectorAll('[data-parallax]'), layer => ({
      element: layer,
      distance: Number(layer.dataset.parallax),
      horizontal: Number(layer.dataset.parallaxX || 0),
      zoom: Number(layer.dataset.parallaxZoom || 0),
    })),
  }));
  const progress = document.querySelector('.reading-progress');
  const driftingCurves = document.querySelector('.trajectory-plane');
  const finePointer = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
  let surface = null;
  let cursorX = 0;
  let cursorY = 0;
  let effectFrame = 0;
  let previousFrameTime = null;
  let scrollDirty = true;

  function scheduleEffects() {
    if (!motion.matches && !document.hidden && !effectFrame) {
      effectFrame = window.requestAnimationFrame(renderEffects);
    }
  }

  function clearSurface() {
    if (surface) {
      surface.element.classList.remove('pointer-active');
      if (driftingCurves && surface.element.closest('.hero')) {
        driftingCurves.style.transform = '';
        setTrajectoryPointer?.(null);
      }
    }
    surface = null;
    previousFrameTime = null;
  }

  function renderEffects(now) {
    effectFrame = 0;
    if (document.hidden) return;
    if (motion.matches) {
      applyMotionPreference();
      return;
    }
    const viewportHeight = window.innerHeight;
    const mobileLayout = window.innerWidth <= 860;
    const depthScale = mobileLayout ? 0.45 : 1;
    const headingShift = window.innerWidth <= 1000 ? 18 : 34;
    const scrolling = scrollDirty;
    let readingProgress = 0;
    let depths = [];
    if (scrolling) {
      scrollDirty = false;
      const scrollable = document.documentElement.scrollHeight - viewportHeight;
      readingProgress = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      depths = depthZones.map(({ zone, layers, heading, headingSide, hero }) => {
        const bounds = zone.getBoundingClientRect();
        const visible = bounds.bottom > 0 && bounds.top < viewportHeight;
        const centerOffset = viewportHeight / 2 - bounds.top - Math.min(bounds.height, viewportHeight) / 2;
        const fraction = Math.min(1, Math.max(-1, centerOffset / viewportHeight));
        const departure = clamp(-bounds.top / bounds.height);
        const headingTop = heading && visible && !mobileLayout
          ? bounds.top + heading.parentElement.offsetTop + heading.offsetTop
          : 0;
        const headingOffset = clamp((headingTop / viewportHeight - 0.68) / 0.32);
        return { zone, layers, heading, headingSide, hero, visible, fraction, departure, headingOffset };
      });
    }

    let target = null;
    let drift = null;
    let analyticPointer = null;
    if (surface) {
      const bounds = surface.element.getBoundingClientRect();
      if (cursorX < bounds.left || cursorX > bounds.right || cursorY < bounds.top || cursorY > bounds.bottom) {
        clearSurface();
      } else {
        target = {
          x: cursorX - bounds.left - surface.light.offsetWidth / 2,
          y: cursorY - bounds.top - surface.light.offsetHeight / 2,
        };
        const hero = surface.element.closest('.hero');
        if (hero && driftingCurves) {
          const heroBounds = hero === surface.element ? bounds : hero.getBoundingClientRect();
          drift = {
            x: (0.5 - (cursorX - heroBounds.left) / heroBounds.width) * 44,
            y: (0.5 - (cursorY - heroBounds.top) / heroBounds.height) * 24,
          };
          const planeBounds = driftingCurves.getBoundingClientRect();
          const x = (cursorX - planeBounds.left) / planeBounds.width;
          const y = (cursorY - planeBounds.top) / planeBounds.height;
          if (x >= 0 && x <= 1 && y >= 0 && y <= 1) analyticPointer = { x, y };
        }
      }
    }

    // Layout reads above are batched before transform writes. Only the layers
    // intersecting the viewport receive scroll updates or compositor hints.
    if (scrolling) {
      paintPlates();
      if (progress) progress.style.transform = `scaleX(${readingProgress})`;
      depths.forEach(({ zone, layers, heading, headingSide, hero, visible, fraction, departure, headingOffset }) => {
        zone.classList.toggle('depth-visible', visible);
        if (visible) {
          if (heading) {
            const shift = headingOffset * headingOffset;
            heading.style.transform = shift > 0 ?
              `translate3d(${(headingSide * headingShift * shift).toFixed(2)}px, ${(62 * shift).toFixed(2)}px, 0)` : '';
          }
          layers.forEach(({ element, distance, horizontal, zoom }) => {
            const x = fraction * horizontal * depthScale;
            const y = fraction * distance * depthScale;
            const scale = 1 + (hero ? departure : fraction) * zoom * depthScale;
            element.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
          });
        } else if (heading) {
          heading.style.transform = '';
        }
      });
    }

    if (surface && target) {
      const elapsed = previousFrameTime === null ? 16.67 : Math.min(now - previousFrameTime, 50);
      const ease = 1 - Math.exp(-elapsed / 72);
      previousFrameTime = now;
      surface.x = surface.x === null ? target.x : surface.x + (target.x - surface.x) * ease;
      surface.y = surface.y === null ? target.y : surface.y + (target.y - surface.y) * ease;
      const moving = Math.abs(target.x - surface.x) > 0.35 || Math.abs(target.y - surface.y) > 0.35;
      if (!moving) {
        surface.x = target.x;
        surface.y = target.y;
        previousFrameTime = null;
      }
      surface.light.style.transform = `translate3d(${surface.x.toFixed(2)}px, ${surface.y.toFixed(2)}px, 0)`;
      if (drift) {
        driftingCurves.style.transform = `translate3d(${drift.x.toFixed(2)}px, ${drift.y.toFixed(2)}px, 0)`;
        setTrajectoryPointer?.(analyticPointer);
      }
      surface.element.classList.add('pointer-active');
      if (moving) scheduleEffects();
    }
  }

  function onScroll() {
    scrollDirty = true;
    if (motion.matches) {
      if (document.documentElement.classList.contains('parallax-ready')) applyMotionPreference();
      return;
    }
    document.documentElement.classList.add('parallax-ready');
    scheduleEffects();
  }

  function onPointerMove(event) {
    if (motion.matches) {
      if (document.documentElement.classList.contains('parallax-ready')) applyMotionPreference();
      return;
    }
    if (!finePointer.matches || event.pointerType !== 'mouse') return;
    if (!document.documentElement.classList.contains('parallax-ready')) onScroll();
    const element = event.target instanceof Element ? event.target.closest('[data-pointer-surface]') : null;
    if (!element) {
      clearSurface();
      return;
    }
    if (surface?.element !== element) {
      clearSurface();
      // Select the owner's glow, not a nested card's glow.
      const light = element.querySelector(':scope > .pointer-glow, :scope > .motion-decor > .pointer-glow');
      if (!light) return;
      surface = { element, light, x: null, y: null };
    }
    cursorX = event.clientX;
    cursorY = event.clientY;
    scheduleEffects();
  }

  function clearEffects() {
    if (effectFrame) window.cancelAnimationFrame(effectFrame);
    effectFrame = 0;
    clearSurface();
  }

  function applyMotionPreference() {
    document.documentElement.classList.toggle('parallax-ready', !motion.matches);
    if (motion.matches) {
      clearEffects();
      paintPlates();
      depthZones.forEach(({ zone, layers, heading }) => {
        zone.classList.remove('depth-visible');
        if (heading) heading.style.transform = '';
        layers.forEach(({ element }) => { element.style.transform = ''; });
      });
    } else {
      onScroll();
    }
  }

  if (plates.length && 'ResizeObserver' in window) {
    const resizePlates = new ResizeObserver(() => motion.matches ? paintPlates() : onScroll());
    plates.forEach(({ canvas }) => resizePlates.observe(canvas));
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', clearSurface);
  window.addEventListener('blur', clearSurface);
  finePointer.addEventListener('change', () => { if (!finePointer.matches) clearSurface(); });
  motion.addEventListener('change', applyMotionPreference);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearEffects();
    else onScroll();
  });
  applyMotionPreference();
})();
