/* ============================================================
   HORNET landing — interaction layer
   Vanilla JS. No dependencies. Respects reduced motion.
   ============================================================ */
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------------------------------------------------------- toast */
  const toastEl = document.getElementById('toast');
  let toastTimer = 0;
  function toast(message, ms = 5200) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  /* ---------------------------------------------------------- boot sequence */
  const boot = document.getElementById('boot');
  const bootBar = document.getElementById('bootBar');
  const bootText = document.getElementById('bootText');
  if (boot) {
    let booted = false;
    const forceBoot = new URLSearchParams(window.location.search).has('boot');
    try { booted = sessionStorage.getItem('hornetBoot') === '1'; } catch (e) { /* private mode */ }

    const finishBoot = () => {
      if (boot.classList.contains('done')) return;
      boot.classList.add('done');
      document.body.style.overflow = '';
      try { sessionStorage.setItem('hornetBoot', '1'); } catch (e) { /* ignore */ }
      window.setTimeout(() => boot.remove(), 700);
    };

    if ((booted && !forceBoot) || reduceMotion) {
      finishBoot();
      boot.style.display = 'none';
    } else {
      document.body.style.overflow = 'hidden';
      const phrases = ['INITIALISING CORE', 'MOUNTING 278 TOOLS', 'LINKING LOCAL MODEL', 'HORNET ONLINE'];
      let step = 0;
      if (bootBar) bootBar.style.width = '10%';

      const bootTimer = window.setInterval(() => {
        step += 1;
        if (bootBar) bootBar.style.width = `${Math.min(100, 10 + step * 24)}%`;
        if (bootText) bootText.textContent = phrases[Math.min(step, phrases.length - 1)];
        if (step >= 4) {
          window.clearInterval(bootTimer);
          window.setTimeout(finishBoot, 340);
        }
      }, 150);
      // Failsafe: never trap the page behind the overlay.
      window.setTimeout(finishBoot, 1900);
    }
  }

  /* ---------------------------------------------------------- kinetic headline */
  document.querySelectorAll('.hero-title .line').forEach((line) => {
    const text = line.textContent || '';
    line.textContent = '';
    let index = 0;

    const addChar = (ch, parent) => {
      const span = document.createElement('span');
      span.className = ch === ' ' ? 'char space' : 'char';
      span.style.setProperty('--ci', String(index));
      span.textContent = ch === ' ' ? '\u00a0' : ch;
      parent.appendChild(span);
      index += 1;
    };

    // Group characters into words so the headline can never break mid-word.
    text.split(' ').forEach((word, wordIndex, words) => {
      const wordEl = document.createElement('span');
      wordEl.className = 'word';
      Array.from(word).forEach((ch) => addChar(ch, wordEl));
      line.appendChild(wordEl);
      if (wordIndex < words.length - 1) addChar(' ', line);
    });
  });

  /* ---------------------------------------------------------- nav */
  const nav = document.getElementById('nav');
  const navLinks = document.getElementById('navLinks');
  const navToggle = document.getElementById('navToggle');

  const onScroll = () => {
    if (nav) nav.classList.toggle('scrolled', window.scrollY > 24);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
      const open = navLinks.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---------------------------------------------------------- scroll progress + parallax */
  const progressBar = document.getElementById('scrollProgress');
  const heroEl = document.querySelector('.hero');
  const heroCopy = document.querySelector('.hero-copy');
  const orbFrameEl = document.getElementById('orbFrame');
  const tickerTrack = document.querySelector('.ticker-track');
  const parallaxOn = finePointer && !reduceMotion;
  let scrollQueued = false;
  let tickerTimer = 0;

  function renderScroll() {
    scrollQueued = false;
    const y = window.scrollY || window.pageYOffset || 0;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

    if (progressBar) {
      progressBar.style.width = `${Math.min(100, (y / max) * 100).toFixed(2)}%`;
    }

    if (parallaxOn && heroEl && heroCopy && orbFrameEl) {
      const height = heroEl.offsetHeight || 1;
      const p = Math.min(1, y / height);
      heroCopy.style.transform = `translate3d(0, ${(-38 * p).toFixed(1)}px, 0)`;
      heroCopy.style.opacity = String(1 - p * 0.42);
      orbFrameEl.style.transform = `translate3d(0, ${(68 * p).toFixed(1)}px, 0) scale(${(1 - p * 0.05).toFixed(3)})`;
      heroEl.style.setProperty('--grid-y', `${(y * 0.14).toFixed(1)}px`);
    }
  }

  function queueScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(renderScroll);
  }

  window.addEventListener('scroll', () => {
    queueScroll();
    // The marquee picks up speed while the page is moving.
    if (tickerTrack) {
      if (!tickerTimer) tickerTrack.style.animationDuration = '18s';
      window.clearTimeout(tickerTimer);
      tickerTimer = window.setTimeout(() => {
        tickerTrack.style.animationDuration = '46s';
        tickerTimer = 0;
      }, 320);
    }
  }, { passive: true });
  renderScroll();

  /* ---------------------------------------------------------- cursor glow */
  const glow = document.getElementById('cursorGlow');
  if (glow && finePointer && !reduceMotion) {
    let gx = window.innerWidth / 2;
    let gy = window.innerHeight / 2;
    let tx = gx;
    let ty = gy;
    glow.classList.add('on');

    window.addEventListener('pointermove', (e) => {
      tx = e.clientX;
      ty = e.clientY;
    }, { passive: true });

    const loop = () => {
      gx += (tx - gx) * 0.12;
      gy += (ty - gy) * 0.12;
      glow.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* ---------------------------------------------------------- reveal */
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const siblings = el.parentElement
          ? Array.from(el.parentElement.children).filter((c) => c.hasAttribute('data-reveal'))
          : [];
        const index = Math.max(0, siblings.indexOf(el));
        el.style.transitionDelay = `${Math.min(index * 60, 360)}ms`;
        el.classList.add('is-visible');
        io.unobserve(el);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach((el) => io.observe(el));
  }

  /* ---------------------------------------------------------- counters */
  const counters = Array.from(document.querySelectorAll('[data-count]'));
  function animateCounter(el) {
    const target = Number(el.dataset.count || 0);
    const suffix = el.dataset.suffix || '';
    const duration = reduceMotion ? 0 : 1300;
    const start = performance.now();
    const fmt = new Intl.NumberFormat('en-US');
    const step = (now) => {
      const t = duration === 0 ? 1 : Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = fmt.format(Math.round(target * eased)) + suffix;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window) {
    const cio = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        animateCounter(entry.target);
        cio.unobserve(entry.target);
      });
    }, { threshold: 0.6 });
    counters.forEach((el) => cio.observe(el));
  } else {
    counters.forEach(animateCounter);
  }

  /* ---------------------------------------------------------- orb */
  const canvas = document.getElementById('orb');
  const frame = document.getElementById('orbFrame');
  const hudTicker = document.getElementById('hudTicker');
  const hudMessages = [
    'AWAKENING CORE…',
    'WORK MODE · READY',
    'LOCAL INFERENCE · STABLE',
    '278 TOOLS MOUNTED',
    'AWAITING YOUR COMMAND',
  ];

  if (hudTicker && !reduceMotion) {
    let mi = 0;
    window.setInterval(() => {
      mi = (mi + 1) % hudMessages.length;
      hudTicker.textContent = hudMessages[mi];
    }, 3000);
  }

  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const ramp = ' .:-=+*#%@';
    const chars = ramp.split('');
    let W = 0;
    let H = 0;
    let dpr = 1;
    let running = true;
    let visible = true;
    let rafId = 0;
    let lastDraw = 0;
    let mouseX = 0;
    let mouseY = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      H = rect.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    window.addEventListener('pointermove', (e) => {
      mouseX = (e.clientX / window.innerWidth) * 2 - 1;
      mouseY = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });

    const light = (() => {
      const v = [-0.45, -0.55, 0.72];
      const len = Math.hypot(v[0], v[1], v[2]);
      return v.map((n) => n / len);
    })();

    function draw(now) {
      if (!running) return;
      rafId = requestAnimationFrame(draw);
      if (!visible) return;
      if (now - lastDraw < 33) return;
      lastDraw = now;

      if (!W || !H) resize();
      if (!W || !H) return;

      ctx.clearRect(0, 0, W, H);

      const cx = W / 2;
      const cy = H / 2;
      const R = Math.min(W, H) * 0.37;
      const cell = W < 400 ? 6 : 7.4;
      const scrollSpin = (window.scrollY || window.pageYOffset || 0) * 0.0018;
      const t = now * 0.001 + scrollSpin;
      const ry = t * 0.34 + mouseX * 0.45;
      const rx = -0.38 + Math.sin(t * 0.3) * 0.06 + mouseY * 0.28;
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);

      ctx.font = `700 ${Math.max(7, cell + 2)}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let sy = cy - R; sy <= cy + R; sy += cell) {
        for (let sx = cx - R; sx <= cx + R; sx += cell) {
          const u = (sx - cx) / R;
          const v = (sy - cy) / R;
          const r2 = u * u + v * v;
          if (r2 > 1) continue;

          const w = Math.sqrt(1 - r2);
          // yaw
          const x1 = u * cosY + w * sinY;
          const z1 = -u * sinY + w * cosY;
          // pitch
          const y2 = v * cosX - z1 * sinX;
          const z2 = v * sinX + z1 * cosX;

          const diffuse = Math.max(0, x1 * light[0] + y2 * light[1] + z2 * light[2]);
          const rim = Math.pow(1 - Math.max(0, z2), 2) * 0.45;
          const intensity = Math.min(1, diffuse * 0.92 + rim + 0.05);
          if (intensity < 0.12) continue;

          const idx = Math.min(chars.length - 1, Math.floor(intensity * (chars.length - 1)));
          const ch = chars[idx];
          if (ch === ' ') continue;

          const hot = intensity > 0.78;
          ctx.fillStyle = hot
            ? `rgba(255, 233, 168, ${0.45 + intensity * 0.5})`
            : `rgba(255, 184, 0, ${0.22 + intensity * 0.62})`;
          ctx.fillText(ch, sx, sy);
        }
      }

      // orbit rings
      for (let ring = 0; ring < 2; ring += 1) {
        const radius = R * (1.02 + ring * 0.09);
        const tilt = t * (ring ? -0.26 : 0.4) + ring * 1.1;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ring ? -0.42 : 0.24);
        ctx.beginPath();
        ctx.ellipse(0, 0, radius, radius * (ring ? 0.22 : 0.34), tilt * 0.1, 0, Math.PI * 2);
        ctx.strokeStyle = ring ? 'rgba(255,184,0,.14)' : 'rgba(255,184,0,.22)';
        ctx.lineWidth = 1;
        ctx.setLineDash(ring ? [2, 7] : [1, 5]);
        ctx.stroke();
        ctx.restore();
      }

      // satellites
      ctx.fillStyle = 'rgba(255, 211, 77, .9)';
      for (let p = 0; p < 5; p += 1) {
        const angle = t * (0.5 + p * 0.13) + p * 1.7;
        const rad = R * (1.08 + (p % 2) * 0.12);
        const px = cx + Math.cos(angle) * rad;
        const py = cy + Math.sin(angle) * rad * 0.36;
        ctx.beginPath();
        ctx.arc(px, py, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // edge ticks
      ctx.strokeStyle = 'rgba(255,184,0,.22)';
      ctx.lineWidth = 1;
      for (let tick = 0; tick < 24; tick += 1) {
        const a = (tick / 24) * Math.PI * 2;
        const inner = R * 1.16;
        const outer = R * (tick % 3 === 0 ? 1.2 : 1.18);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
        ctx.stroke();
      }
    }

    if (reduceMotion) {
      // One static frame.
      visible = true;
      draw(performance.now());
      running = false;
      cancelAnimationFrame(rafId);
    } else {
      if ('IntersectionObserver' in window && frame) {
        new IntersectionObserver((entries) => {
          visible = entries[0].isIntersecting;
        }, { threshold: 0.05 }).observe(frame);
      }
      document.addEventListener('visibilitychange', () => {
        visible = !document.hidden;
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  /* ---------------------------------------------------------- terminal */
  const tw = {
    cmd: document.getElementById('twCmd'),
    out1: document.getElementById('twOut1'),
    out2: document.getElementById('twOut2'),
    out3: document.getElementById('twOut3'),
  };

  const scenes = [
    {
      cmd: 'what am I looking at',
      out1: 'WORK MODE · Microsoft Word',
      out2: '"Client Proposal - Draft.docx" · 1,842 chars',
      out3: '✓ read in 0.2s · focus untouched',
    },
    {
      cmd: 'type this here: Add a 30-day delivery clause.',
      out1: 'target: Client Proposal - Draft.docx',
      out2: 'appending paragraph to document…',
      out3: '✓ verified in document · Word kept focus',
    },
    {
      cmd: 'save this',
      out1: 'attached through the Word object model',
      out2: 'document has a path - safe to save',
      out3: '✓ saved · written to the action trail',
    },
    {
      cmd: 'open blender and add a torus',
      out1: 'launching Blender in the background…',
      out2: 'scene: default · objects: 1',
      out3: '✓ torus created · 0 windows fronted',
    },
  ];

  if (tw.cmd && tw.out1) {
    let scene = 0;
    let timers = [];

    const clearTimers = () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers = [];
    };
    const later = (fn, ms) => {
      timers.push(window.setTimeout(fn, ms));
    };

    const renderStatic = () => {
      const s = scenes[0];
      tw.cmd.textContent = s.cmd;
      tw.out1.textContent = s.out1;
      tw.out2.textContent = s.out2;
      tw.out3.textContent = s.out3;
    };

    const play = () => {
      clearTimers();
      const s = scenes[scene % scenes.length];
      scene += 1;

      tw.cmd.textContent = '';
      tw.out1.textContent = '';
      tw.out2.textContent = '';
      tw.out3.textContent = '';

      let i = 0;
      const type = () => {
        if (i <= s.cmd.length) {
          tw.cmd.textContent = s.cmd.slice(0, i);
          i += 1;
          later(type, 20 + (Math.random() * 16));
          return;
        }
        later(() => { tw.out1.textContent = s.out1; }, 260);
        later(() => { tw.out2.textContent = s.out2; }, 680);
        later(() => { tw.out3.textContent = s.out3; }, 1060);
        later(play, 5000);
      };
      type();
    };

    if (reduceMotion) {
      renderStatic();
    } else {
      let started = false;
      const term = document.getElementById('terminal');
      if ('IntersectionObserver' in window && term) {
        new IntersectionObserver((entries, obs) => {
          if (entries[0].isIntersecting && !started) {
            started = true;
            play();
            obs.disconnect();
          }
        }, { threshold: 0.3 }).observe(term);
      } else {
        play();
      }
    }
  }

  /* ---------------------------------------------------------- tilt + spot */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll('[data-tilt]').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        card.style.setProperty('--mx', `${px * 100}%`);
        card.style.setProperty('--my', `${py * 100}%`);
        const rx = (0.5 - py) * 4;
        const ry = (px - 0.5) * 4;
        card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-3px)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });

    document.querySelectorAll('[data-magnetic]').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const rect = btn.getBoundingClientRect();
        const dx = e.clientX - (rect.left + rect.width / 2);
        const dy = e.clientY - (rect.top + rect.height / 2);
        btn.style.transform = `translate(${dx * 0.06}px, ${dy * 0.12}px)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }

  /* ---------------------------------------------------------- downloads */
  const dlInstaller = document.getElementById('dlInstaller');
  const dlPortable = document.getElementById('dlPortable');
  const dcStatus = document.getElementById('dcStatus');
  const dcOsNote = document.getElementById('dcOsNote');
  const dlSize = document.getElementById('dlSize');
  const dcSums = document.getElementById('dcSums');

  const isWindows = /Windows/i.test(navigator.userAgent);
  if (dcOsNote) {
    dcOsNote.textContent = isWindows
      ? 'Windows detected · installer is the recommended option.'
      : 'Windows build shown · macOS and Linux are coming.';
  }

  function formatBytes(bytes) {
    if (!bytes || Number.isNaN(bytes)) return '';
    const mb = bytes / (1024 * 1024);
    if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
    return `${Math.round(mb)} MB`;
  }

  async function checkDownload(anchor, onMissing) {
    if (!anchor) return;
    try {
      const res = await fetch(anchor.getAttribute('href'), { method: 'HEAD', cache: 'no-store' });
      if (res.status === 404 || res.status === 410) throw new Error(String(res.status));
      const size = Number(res.headers.get('content-length') || 0);
      if (anchor === dlInstaller && dlSize && size) dlSize.textContent = formatBytes(size);
      const sizeEl = anchor.querySelector('.dl-size');
      if (sizeEl && size) sizeEl.textContent = formatBytes(size);
      anchor.classList.remove('building');
      anchor.dataset.ready = 'true';
      return res;
    } catch (error) {
      const code = Number(error && error.message);
      if (code === 404 || code === 410) {
        anchor.dataset.ready = 'false';
        onMissing();
      } else {
        // GitHub Releases and other cross-origin hosts may block HEAD/CORS.
        // Keep the link usable instead of falsely labeling the build missing.
        anchor.classList.remove('building');
        anchor.dataset.ready = 'unknown';
      }
      return null;
    }
  }

  if (dlInstaller) {
    checkDownload(dlInstaller, () => {
      dlInstaller.classList.add('building');
      if (dcStatus) {
        dcStatus.textContent = 'BUILD NOT FOUND';
        dcStatus.className = 'dc-status build';
      }
      if (dcSums) dcSums.style.opacity = '.4';
    }).then((res) => {
      if (dcStatus && dlInstaller.dataset.ready !== 'false') {
        dcStatus.textContent = 'READY · FILE AVAILABLE';
        dcStatus.className = 'dc-status ready';
      }
    });
  }
  checkDownload(dlPortable, () => {
    dlPortable.classList.add('building');
  });

  document.querySelectorAll('.download-file').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      if (anchor.dataset.ready === 'false') {
        e.preventDefault();
        toast('The installer has not been built on this machine yet. Run  hornet-site\\build-downloads.ps1  to produce it, then reload.');
      }
    });
  });

  /* ---------------------------------------------------------- year */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------------------------------------------------------- misc */
  // Close the mobile menu when resizing back to desktop.
  window.addEventListener('resize', () => {
    if (window.innerWidth > 900 && navLinks && navToggle) {
      navLinks.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
    }
  });
})();
