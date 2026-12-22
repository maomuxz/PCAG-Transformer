/* The published diagram uses the analytic heavy-ball solution documented in
   reproducibility.html#cover. Interpolation between integer iterations is
   illustrative and follows the same continuous extension as the original SVG. */
(() => {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const figure = document.querySelector('.hero-figure');
  const plot = figure?.querySelector('.figure-plot');
  const canvas = plot?.querySelector('canvas');
  const controls = figure?.querySelector('.trajectory-controls');
  const playButton = controls?.querySelector('.trajectory-play');
  const slider = controls?.querySelector('input');
  const value = controls?.querySelector('output');
  const context = canvas?.getContext('2d');

  if (context && controls && playButton && slider && value) {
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
    let shownIteration = -1;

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
      if (complete) return;

      context.setTransform(canvas.width / viewWidth, 0, 0, canvas.height / viewHeight, 0, 0);
      const endSample = Math.floor(iteration / lastIteration * (sampleCount - 1));
      context.strokeStyle = 'rgba(164, 200, 250, .9)';
      context.lineWidth = 1.15;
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

      // A sample of the current analytic coordinates makes the direction of
      // motion legible without obscuring all 45 lines in the dense bundle.
      context.beginPath();
      for (let mode = 0; mode < modeCount; mode += 3) {
        const [x, y] = coordinate(mode, iteration);
        context.moveTo(x + 1.65, y);
        context.arc(x, y, 1.65, 0, Math.PI * 2);
      }
      context.fillStyle = '#edf4ff';
      context.fill();
    }

    function updateControls() {
      const integerIteration = Math.round(iteration);
      if (shownIteration !== integerIteration) {
        shownIteration = integerIteration;
        slider.value = String(integerIteration);
        value.firstChild.nodeValue = String(integerIteration);
      }
      const label = playing ? playButton.dataset.pause :
        (iteration >= lastIteration ? playButton.dataset.replay : playButton.dataset.play);
      if (playButton.textContent !== label) playButton.textContent = label;
    }

    function stopFrame() {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      timestamp = null;
    }

    function advance(now) {
      frame = 0;
      if (!playing || !visible || document.hidden) return;
      if (timestamp !== null) {
        const elapsed = Math.min(now - timestamp, 100);
        iteration = Math.min(lastIteration, iteration + elapsed * lastIteration / duration);
      }
      timestamp = now;
      draw();
      if (iteration >= lastIteration) {
        playing = false;
        timestamp = null;
      }
      updateControls();
      reconcilePlayback();
    }

    function reconcilePlayback() {
      if (!playing || !visible || document.hidden) {
        stopFrame();
        return;
      }
      if (!frame) frame = window.requestAnimationFrame(advance);
    }

    function resize() {
      const bounds = plot.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(bounds.width * ratio));
      canvas.height = Math.max(1, Math.round(bounds.height * ratio));
      draw();
    }

    playButton.addEventListener('click', () => {
      if (playing) {
        playing = false;
      } else {
        if (iteration >= lastIteration) iteration = 0;
        playing = true;
      }
      draw();
      updateControls();
      reconcilePlayback();
    });

    slider.addEventListener('input', () => {
      playing = false;
      iteration = Number(slider.value);
      draw();
      updateControls();
      reconcilePlayback();
    });

    canvas.hidden = false;
    controls.hidden = false;
    resize();
    updateControls();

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
      observer.observe(figure);
    } else {
      visible = true;
      reconcilePlayback();
    }

    document.addEventListener('visibilitychange', reconcilePlayback);
    motion.addEventListener('change', () => {
      if (motion.matches) {
        playing = false;
        iteration = lastIteration;
        draw();
        updateControls();
        reconcilePlayback();
      }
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
    document.querySelectorAll('.section-heading, .research-row, .study-figure, .editorial-grid').forEach(element => entrances.observe(element));
    document.documentElement.classList.add('motion-enabled');
  }

  // The active item follows the section in the reading area, including after
  // scrolling directly instead of following a navigation link.
  if ('IntersectionObserver' in window) {
    const links = Array.from(document.querySelectorAll('.main-nav a'));
    const inReadingArea = new Set();
    const activeSection = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) inReadingArea.add(entry.target.id);
        else inReadingArea.delete(entry.target.id);
      });
      const current = inReadingArea.values().next().value;
      links.forEach(link => {
        if (current && new URL(link.href).hash === `#${current}`) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      });
    }, { rootMargin: '-16% 0px -66% 0px' });
    links.forEach(link => {
      const section = document.getElementById(new URL(link.href).hash.slice(1));
      if (section) activeSection.observe(section);
    });
  }
})();
