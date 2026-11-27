// M67 explorer: real Gaia colour–magnitude diagram of 894 cluster members, coloured by each star's
// independently inferred posterior (standard NPE vs RVNP). Data: assets/site/m67.json, exported from
// sbi_stellarparam talk/results/m67_methods_eval_*.npz (the results behind the talk's four-method comparison).
(function () {
  'use strict';
  const root = document.querySelector('[data-widget=m67]');
  if (!root) return;

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cmd = root.querySelector('canvas.m67-cmd');
  const histC = root.querySelector('canvas.m67-hist');
  const statEl = root.querySelector('.m67-stat');
  const detailEl = root.querySelector('.m67-detail');
  const methodBtns = [...root.querySelectorAll('[data-method]')];
  const paramBtns = [...root.querySelectorAll('[data-param]')];

  const PARAM = {
    loga: { name: 'age', label: 'log age', lit: '9.6 (≈4 Gyr)', span: 1.4, lo: 'younger', hi: 'older', fmt: (v) => v.toFixed(2) },
    feh: { name: 'metallicity', label: '[Fe/H]', lit: '0.0', span: 0.4, lo: 'metal-poor', hi: 'metal-rich', fmt: (v) => (v >= 0 ? '+' : '') + v.toFixed(2) },
    av: { name: 'dust', label: 'A_V', lit: '0.12', span: 0.6, lo: 'less dust', hi: 'more dust', fmt: (v) => v.toFixed(2) },
    bin: { name: 'binarity', label: 'P(binary)', lo: 'single', mid: '50 : 50', hi: 'binary', fmt: (v) => v.toFixed(2) },
  };
  const BIN_NOTE = {
    'NPE': 'most stars sit near 50 : 50, so singles and binaries are hard to tell apart.',
    'RVNP': 'picks out the binary sequence cleanly, just above the single-star main sequence.',
  };
  const METHOD_NOTE = {
    'NPE': 'standard neural posterior estimation',
    'RVNP': 'my method, with a learned error model',
  };

  let D = null, method = 'NPE', param = 'loga', hover = null, sizeC, sizeH;
  let cur = null, tgt = null, raf = null;

  function setup(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  // Diverging colour: blue (below the cluster value) – cream (agrees) – red (above).
  const C_LO = [96, 156, 255], C_MID = [246, 226, 178], C_HI = [255, 102, 72];
  function divColour(t) {
    const a = Math.max(-1, Math.min(1, t));
    const [p, q] = a < 0 ? [C_MID, C_LO] : [C_MID, C_HI];
    const s = Math.abs(a);
    return [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s, p[2] + (q[2] - p[2]) * s];
  }
  function targets() {
    if (param === 'bin') return D.methods[method].pbin.map((v) => v * 2 - 1);
    const m = D.methods[method][param], lit = D.lit[param], span = PARAM[param].span;
    return m.p50.map((v) => (v - lit) / span);
  }

  // ---------- CMD ----------
  let dom, pad = { l: 36, r: 10, t: 10, b: 30 };
  const X = (c) => pad.l + (c - dom.c0) / (dom.c1 - dom.c0) * (sizeC.w - pad.l - pad.r);
  const Y = (g) => pad.t + (g - dom.g0) / (dom.g1 - dom.g0) * (sizeC.h - pad.t - pad.b);

  function drawCMD() {
    const { ctx, w, h } = sizeC;
    ctx.clearRect(0, 0, w, h);
    if (!D) {
      ctx.fillStyle = 'rgba(200,212,235,0.6)'; ctx.font = '13px Inter, system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Loading M67…', w / 2, h / 2); return;
    }
    ctx.strokeStyle = 'rgba(200,212,235,0.18)'; ctx.fillStyle = 'rgba(200,212,235,0.6)'; ctx.lineWidth = 1;
    ctx.font = '11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let c = Math.ceil(dom.c0 * 2) / 2; c <= dom.c1; c += 0.5) {
      const x = X(c); ctx.beginPath(); ctx.moveTo(x, h - pad.b); ctx.lineTo(x, h - pad.b + 4); ctx.stroke();
      ctx.fillText(c.toFixed(1), x, h - pad.b + 6);
    }
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let g = Math.ceil(dom.g0); g <= dom.g1; g += 1) {
      if (g % 2) continue;
      const y = Y(g); ctx.beginPath(); ctx.moveTo(pad.l - 4, y); ctx.lineTo(pad.l, y); ctx.stroke();
      ctx.fillText(String(g), pad.l - 7, y);
    }
    ctx.beginPath(); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, h - pad.b); ctx.lineTo(w - pad.r, h - pad.b); ctx.stroke();
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText('Gaia BP − RP', w - pad.r, h - 1);
    ctx.save(); ctx.translate(11, pad.t); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText('Gaia G', 0, 0); ctx.restore();

    const n = D.G.length;
    for (let i = 0; i < n; i++) {
      const col = divColour(cur[i]);
      ctx.fillStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},0.9)`;
      ctx.beginPath(); ctx.arc(X(D.BPRP[i]), Y(D.G[i]), 2.1, 0, Math.PI * 2); ctx.fill();
    }
    if (hover !== null) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(X(D.BPRP[hover]), Y(D.G[hover]), 6.5, 0, Math.PI * 2); ctx.stroke();
    }
    // colour key
    const kw = Math.max(170, Math.min(190, w * 0.4)), kx = w - pad.r - kw, ky = pad.t + 4;
    for (let i = 0; i < kw; i++) {
      const col = divColour((i / (kw - 1)) * 2 - 1);
      ctx.fillStyle = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`; ctx.fillRect(kx + i, ky, 1, 6);
    }
    ctx.fillStyle = 'rgba(200,212,235,0.75)'; ctx.font = '10.5px Inter, system-ui, sans-serif'; ctx.textBaseline = 'top';
    ctx.textAlign = 'left'; ctx.fillText(PARAM[param].lo, kx, ky + 9);
    ctx.textAlign = 'right'; ctx.fillText(PARAM[param].hi, kx + kw, ky + 9);
    ctx.textAlign = 'center'; ctx.fillText(PARAM[param].mid || '= literature', kx + kw / 2, ky + 9);
  }

  // ---------- histogram ----------
  function drawHist() {
    const { ctx, w, h } = sizeH;
    ctx.clearRect(0, 0, w, h);
    if (!D) return;
    if (param === 'bin') return drawBinHist(ctx, w, h);
    const [lo, hi, nb] = D.bins[param];
    const pl = 8, pr = 8, pt = 18, pb = 18;
    const XH = (v) => pl + (v - lo) / (hi - lo) * (w - pl - pr);
    const series = (meth) => (hover === null ? D.pooled[meth][param] : D.methods[meth][param].hist[hover]);
    const main = series(method);
    const ref = method !== 'NPE' ? series('NPE') : null;
    const norm = (arr) => { const s = arr.reduce((a, b) => a + b, 0) || 1; return arr.map((v) => v / s); };
    const a = norm(main), b = ref ? norm(ref) : null;
    const peak = Math.max(...a, ...(b || [0])) || 1;
    const bw = (w - pl - pr) / nb;
    ctx.fillStyle = 'rgba(241,217,168,0.85)';
    for (let i = 0; i < nb; i++) {
      const hh = (a[i] / peak) * (h - pt - pb);
      ctx.fillRect(pl + i * bw + 0.5, h - pb - hh, Math.max(1, bw - 1), hh);
    }
    if (b) {
      ctx.strokeStyle = 'rgba(200,212,235,0.7)'; ctx.lineWidth = 1.3; ctx.beginPath();
      for (let i = 0; i < nb; i++) {
        const y = h - pb - (b[i] / peak) * (h - pt - pb);
        i ? ctx.lineTo(pl + i * bw, y) : ctx.moveTo(pl, y); ctx.lineTo(pl + (i + 1) * bw, y);
      }
      ctx.stroke();
    }
    // the cluster's literature value, shared by every member
    const xl = XH(D.lit[param]);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(xl, pt); ctx.lineTo(xl, h - pb); ctx.stroke();
    ctx.font = '600 10.5px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle';
    const tag = 'LITERATURE', tw = ctx.measureText(tag).width + 10, tx = Math.min(Math.max(xl - tw / 2, pl), w - pr - tw);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(tx, 0, tw, 14, 7) : ctx.rect(tx, 0, tw, 14); ctx.fill();
    ctx.fillStyle = '#0f1729'; ctx.textAlign = 'left'; ctx.fillText(tag, tx + 5, 7.5);
    ctx.strokeStyle = 'rgba(200,212,235,0.25)'; ctx.beginPath(); ctx.moveTo(pl, h - pb); ctx.lineTo(w - pr, h - pb); ctx.stroke();
    ctx.fillStyle = 'rgba(200,212,235,0.65)'; ctx.font = '10.5px Inter, system-ui, sans-serif'; ctx.textBaseline = 'top';
    ctx.textAlign = 'left'; ctx.fillText(String(lo), pl, h - pb + 4);
    ctx.textAlign = 'right'; ctx.fillText(String(hi), w - pr, h - pb + 4);
    ctx.textAlign = 'center'; ctx.fillText(PARAM[param].label + ' of each star  ·  white line = literature value', w / 2, h - pb + 4);
  }

  // P(binary): histogram over members of each star's P(binary); a hovered star is marked.
  function drawBinHist(ctx, w, h) {
    const pl = 8, pr = 8, pt = 6, pb = 18, nb = 20;
    const XH = (v) => pl + v * (w - pl - pr);
    const counts = (meth) => { const c = new Array(nb).fill(0); D.methods[meth].pbin.forEach((v) => { c[Math.min(nb - 1, Math.floor(v * nb))]++; }); return c; };
    const a = counts(method), b = method !== 'NPE' ? counts('NPE') : null;
    const peak = Math.max(...a, ...(b || [0])) || 1, bw = (w - pl - pr) / nb;
    for (let i = 0; i < nb; i++) {
      const hh = (a[i] / peak) * (h - pt - pb), col = divColour(((i + 0.5) / nb) * 2 - 1);
      ctx.fillStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},0.85)`;
      ctx.fillRect(pl + i * bw + 0.5, h - pb - hh, Math.max(1, bw - 1), hh);
    }
    if (b) {
      ctx.strokeStyle = 'rgba(200,212,235,0.7)'; ctx.lineWidth = 1.3; ctx.beginPath();
      for (let i = 0; i < nb; i++) {
        const y = h - pb - (b[i] / peak) * (h - pt - pb);
        i ? ctx.lineTo(pl + i * bw, y) : ctx.moveTo(pl, y); ctx.lineTo(pl + (i + 1) * bw, y);
      }
      ctx.stroke();
    }
    if (hover !== null) {
      const x = XH(D.methods[method].pbin[hover]);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, pt); ctx.lineTo(x, h - pb); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(200,212,235,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pl, h - pb); ctx.lineTo(w - pr, h - pb); ctx.stroke();
    ctx.fillStyle = 'rgba(200,212,235,0.65)'; ctx.font = '10.5px Inter, system-ui, sans-serif'; ctx.textBaseline = 'top';
    ctx.textAlign = 'left'; ctx.fillText('0', pl, h - pb + 4);
    ctx.textAlign = 'right'; ctx.fillText('1', w - pr, h - pb + 4);
    ctx.textAlign = 'center'; ctx.fillText('P(binary) per member' + (hover !== null ? '  (line: this star)' : ''), w / 2, h - pb + 4);
  }

  function updateText() {
    if (!D) return;
    const legend0 = method !== 'NPE' ? ' <span class="k-npe">outline: NPE</span>' : '';
    if (param === 'bin') {
      const pb = D.methods[method].pbin, frac = Math.round(100 * pb.filter((v) => v > 0.5).length / pb.length);
      statEl.innerHTML = `<b>${frac}%</b> of members are more likely binary than single` +
        ` <span>${method}: ${BIN_NOTE[method]}</span>`;
      detailEl.innerHTML = hover === null
        ? `<span class="k-main">${method}</span>: P(binary) is the share of posterior draws with an unresolved companion.${legend0} <span class="hint">Hover over or tap a star for its own probability.</span>`
        : `<span class="k-main">${method}</span>, one star: G = ${D.G[hover].toFixed(2)}, BP−RP = ${D.BPRP[hover].toFixed(2)}, ` +
          `T<sub>eff</sub> ≈ ${D.methods.RVNP.teff[hover].toLocaleString()} K · P(binary) = ${pb[hover].toFixed(2)}`;
      return;
    }
    if (!D) return;
    const cov = Math.round(D.coverage68[method][param] * 100);
    statEl.innerHTML = `<b>${cov}%</b> of stars' 68% intervals contain the <em class="truth">literature</em> ${PARAM[param].name}` +
      ` <span><em class="truth">Literature value</em>: ${PARAM[param].label} = ${PARAM[param].lit}, the cluster's published value, shared by every member · ${method}: ${METHOD_NOTE[method]}</span>`;
    const legend = method !== 'NPE' ? ' <span class="k-npe">outline: NPE</span>' : '';
    if (hover === null) {
      detailEl.innerHTML = `<span class="k-main">${method}</span>, all 894 members pooled.${legend} <span class="hint">Hover over or tap a star for its own posterior.</span>`;
    } else {
      const m = D.methods[method][param], f = PARAM[param].fmt;
      detailEl.innerHTML = `<span class="k-main">${method}</span>, one star: G = ${D.G[hover].toFixed(2)}, BP−RP = ${D.BPRP[hover].toFixed(2)}, ` +
        `T<sub>eff</sub> ≈ ${D.methods.RVNP.teff[hover].toLocaleString()} K · ${PARAM[param].label} ${f(m.p50[hover])} ` +
        `[${f(m.p16[hover])}, ${f(m.p84[hover])}] vs literature ${f(D.lit[param])}${legend}`;
    }
  }

  function render() { drawCMD(); drawHist(); updateText(); }

  function animate() {
    let done = true;
    for (let i = 0; i < cur.length; i++) {
      const d = tgt[i] - cur[i];
      if (Math.abs(d) > 0.004) { cur[i] += d * 0.16; done = false; } else cur[i] = tgt[i];
    }
    drawCMD();
    raf = done ? null : requestAnimationFrame(animate);
  }
  function retarget() {
    tgt = targets();
    if (reduceMotion) { cur = tgt.slice(); render(); return; }
    drawHist(); updateText();
    if (!raf) raf = requestAnimationFrame(animate);
  }

  function select(btns, attr, value) {
    btns.forEach((b) => { const on = b.dataset[attr] === value; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  }
  methodBtns.forEach((b) => b.addEventListener('click', () => { method = b.dataset.method; select(methodBtns, 'method', method); if (D) retarget(); }));
  paramBtns.forEach((b) => b.addEventListener('click', () => { param = b.dataset.param; select(paramBtns, 'param', param); if (D) retarget(); }));

  function pick(ev) {
    const r = cmd.getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top;
    let best = null, bd = 12 * 12;
    for (let i = 0; i < D.G.length; i++) {
      const dx = X(D.BPRP[i]) - px, dy = Y(D.G[i]) - py, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  cmd.addEventListener('pointermove', (ev) => { if (!D) return; const p = pick(ev); if (p !== hover) { hover = p; drawCMD(); drawHist(); updateText(); } });
  cmd.addEventListener('pointerdown', (ev) => { if (!D) return; hover = pick(ev); drawCMD(); drawHist(); updateText(); });
  cmd.addEventListener('pointerleave', (ev) => { if (D && ev.pointerType === 'mouse') { hover = null; drawCMD(); drawHist(); updateText(); } });

  function resize() { sizeC = setup(cmd); sizeH = setup(histC); render(); }
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
  resize();

  const src = root.dataset.src || 'assets/site/m67.json?v=3';
  fetch(src).then((r) => r.json()).then((json) => {
    D = json;
    let c0 = Infinity, c1 = -Infinity, g0 = Infinity, g1 = -Infinity;
    D.BPRP.forEach((c) => { c0 = Math.min(c0, c); c1 = Math.max(c1, c); });
    D.G.forEach((g) => { g0 = Math.min(g0, g); g1 = Math.max(g1, g); });
    dom = { c0: Math.floor((c0 - 0.1) * 10) / 10, c1: Math.ceil((c1 + 0.1) * 10) / 10, g0: Math.floor(g0 - 0.6), g1: Math.ceil(g1 + 0.3) };
    tgt = targets(); cur = tgt.slice();
    render();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(render);
  }).catch(() => { statEl.textContent = 'Could not load the M67 data.'; });
})();
