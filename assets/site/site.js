(function () {
  // Static star field inside each dark band (drawn once per resize, never animated).
  const palette = [[170,191,255],[202,215,255],[248,247,255],[255,244,234],[255,232,205],[255,214,170]];
  const weights = [2, 4, 9, 10, 7, 4];
  const wsum = weights.reduce((a, b) => a + b, 0);
  const pick = (r) => { let t = r * wsum; for (let i = 0; i < weights.length; i++) if ((t -= weights[i]) <= 0) return palette[i]; return palette[0]; };
  const prng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = (rand) => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());

  function drawSky(canvas) {
    const host = canvas.parentElement;
    const w = host.clientWidth, h = host.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const rand = prng(20261115);
    // A faint band of unresolved starlight crossing the frame
    const ang = -0.22, cx = w * 0.62, cy = h * 0.55;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
    const g = ctx.createLinearGradient(0, -h * 0.35, 0, h * 0.35);
    g.addColorStop(0, 'rgba(140,160,215,0)'); g.addColorStop(0.5, 'rgba(160,175,220,0.06)'); g.addColorStop(1, 'rgba(140,160,215,0)');
    ctx.fillStyle = g; ctx.fillRect(-w * 2, -h * 0.35, w * 4, h * 0.7);
    ctx.restore();
    const n = Math.round((w * h) / 1100);
    for (let i = 0; i < n; i++) {
      let x, y;
      if (rand() < 0.45) {
        const along = (rand() - 0.5) * w * 2.2, across = gauss(rand) * h * 0.13;
        x = cx + along * Math.cos(ang) - across * Math.sin(ang);
        y = cy + along * Math.sin(ang) + across * Math.cos(ang);
      } else { x = rand() * w; y = rand() * h; }
      if (x < 0 || x > w || y < 0 || y > h) continue;
      const m = Math.pow(rand(), 2.8), c = pick(rand());
      const r = 0.3 + m * 1.3, a = 0.25 + m * 0.6;
      ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      if (m > 0.6) {
        const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 6);
        halo.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${0.18 * m})`); halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, r * 6, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  const skies = document.querySelectorAll('canvas.sky');
  const redraw = () => skies.forEach(drawSky);
  redraw();
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(redraw, 150); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw);

  // Border under the nav once the page scrolls
  const nav = document.querySelector('.nav');
  const onScroll = () => nav && nav.classList.toggle('scrolled', window.scrollY > 4);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Highlight the nav link for the section in view
  const links = [...document.querySelectorAll('.nav-links a[href^="#"]')];
  const targets = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  if (targets.length) {
    let ticking = false;
    const setActive = () => {
      ticking = false;
      const line = window.innerHeight * 0.35;
      let current = null;
      targets.forEach((t) => { if (t.getBoundingClientRect().top <= line) current = t; });
      if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) current = targets[targets.length - 1];
      links.forEach((a) => a.classList.toggle('active', !!current && a.getAttribute('href') === '#' + current.id));
    };
    setActive();
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(setActive); } }, { passive: true });
  }

  // News: show / hide earlier items
  const btn = document.querySelector('.toggle-more');
  if (btn) btn.addEventListener('click', () => {
    const open = document.querySelector('.timeline').classList.toggle('open');
    btn.textContent = open ? 'Less' : 'Earlier';
  });

  const y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
})();
