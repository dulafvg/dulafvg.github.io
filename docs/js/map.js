/* Dulà: mappa del FVG disegnata in SVG, senza servizi esterni. Trascina, pizzica, rotellina. */
(function () {
  const D = window.D;
  const K = 416.04, P = (la, lo) => [(lo - 12.25) * K, (46.7 - la) * 600];
  const path = (pts, close) => pts.map((p, i) => { const [x, y] = P(p[0], p[1]); return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }).join('') + (close ? 'Z' : '');

  /* zone della regione, scritte sulla mappa */
  const AREAS = [['Carnia', 46.47, 12.93, 0], ['Alpi Giulie', 46.42, 13.42, 0], ['Prealpi', 46.24, 12.7, 0], ['Collio', 45.99, 13.52, 0], ['Carso', 45.76, 13.67, 1], ['Laguna', 45.712, 13.2, 0], ['Magredi', 46.08, 12.8, 0], ['Bassa', 45.86, 13.05, 0]];
  let uid = 0;

  D.Map = function (el, opt) {
    const geo = opt.geo, mini = !!opt.mini, id = 'm' + (++uid);
    const PB = geo.border.map(p => P(p[0], p[1]));
    const xs = PB.map(p => p[0]), ys = PB.map(p => p[1]);
    const WB = { x: Math.min(...xs), y: Math.min(...ys) }; WB.w = Math.max(...xs) - WB.x; WB.h = Math.max(...ys) - WB.y;
    const yN = P(46.62, 0)[1], yS = P(45.62, 0)[1], yM0 = P(46.4, 0)[1], yM1 = P(46.1, 0)[1];
    const bd = path(geo.border, 1);
    el.classList.add('map'); el.classList.toggle('mini', mini);
    el.innerHTML = `<svg role="img" aria-label="Mappa delle serate in Friuli Venezia Giulia"><defs>
      <linearGradient id="${id}l" gradientUnits="userSpaceOnUse" x1="0" y1="${yN}" x2="0" y2="${yS}"><stop offset="0" stop-color="#3d1533"/><stop offset=".45" stop-color="#301029"/><stop offset="1" stop-color="#290c20"/></linearGradient>
      <linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="${yM0}" x2="0" y2="${yM1}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
      <mask id="${id}k"><rect x="${WB.x - 50}" y="${WB.y - 50}" width="${WB.w + 100}" height="${WB.h + 100}" fill="url(#${id}g)"/></mask>
      <pattern id="${id}p" width="16" height="11" patternUnits="userSpaceOnUse"><path d="M2 8.5 5.5 3 9 8.5M10 10 12.5 6 15 10" fill="none" stroke="#6a2a55" stroke-width=".9" stroke-linejoin="round"/></pattern>
      <clipPath id="${id}c"><path d="${bd}"/></clipPath></defs>
      <g class="w"><path class="sea" d="${path(geo.sea, 1)}"/><path class="land" d="${bd}" style="fill:url(#${id}l)" vector-effect="non-scaling-stroke"/>
      <g clip-path="url(#${id}c)"><rect class="mt" x="${WB.x}" y="${WB.y}" width="${WB.w}" height="${WB.h}" fill="url(#${id}p)" mask="url(#${id}k)"/></g>
      ${geo.rivers.map(r => `<path class="riv" d="${path(r)}" vector-effect="non-scaling-stroke"/>`).join('')}${geo.roads.map(r => `<path class="road" d="${path(r[1])}" vector-effect="non-scaling-stroke"/>`).join('')}</g><g class="lab"></g><g class="pins"></g></svg>` +
      (mini ? '' : `<div class="map-ui"><button type="button" data-z="1" aria-label="Avvicina">+</button><button type="button" data-z="-1" aria-label="Allontana">−</button><button type="button" data-z="0" aria-label="Tutta la regione"><svg viewBox="0 0 24 24" width="20" height="20" style="margin:auto" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div>`) +
      `<div class="map-legend">${Object.values(D.KIND).map(([l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')}</div><div class="osm">Confini © OpenStreetMap</div>`;
    const svg = el.querySelector('svg'), gw = el.querySelector('.w'), gl = el.querySelector('.lab'), gp = el.querySelector('.pins');
    let W = 0, H = 0, fit = 1, v = { k: 1, tx: 0, ty: 0 }, pins = [], home = null, sel = null, raf = 0;
    const towns = Object.entries(opt.towns || {});

    function size() {
      const r = el.getBoundingClientRect(); W = r.width || 300; H = r.height || 300;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      fit = Math.min((W - 24) / WB.w, (H - 24) / WB.h);
    }
    function clamp() {
      v.k = Math.max(fit * 0.9, Math.min(fit * 14, v.k));
      const mx = W * 0.5, my = H * 0.5;
      v.tx = Math.min(mx - WB.x * v.k, Math.max(W - mx - (WB.x + WB.w) * v.k, v.tx));
      v.ty = Math.min(my - WB.y * v.k, Math.max(H - my - (WB.y + WB.h) * v.k, v.ty));
    }
    function reset() { v.k = fit; v.tx = (W - WB.w * fit) / 2 - WB.x * fit; v.ty = (H - WB.h * fit) / 2 - WB.y * fit; }
    const scr = (la, lo) => { const [x, y] = P(la, lo); return [x * v.k + v.tx, y * v.k + v.ty]; };

    function draw() {
      raf = 0;
      gw.setAttribute('transform', `translate(${v.tx.toFixed(1)} ${v.ty.toFixed(1)}) scale(${v.k.toFixed(4)})`);
      const z = v.k / fit;
      let lab = geo.nb.map(([n, la, lo]) => { const [x, y] = scr(la, lo); return `<text class="nb" x="${x}" y="${y}" text-anchor="middle">${D.esc(n)}</text>`; }).join('');
      for (const [n, la, lo, main] of AREAS) {
        if (mini && !main) continue;
        if (!mini && z > 5) continue;
        const [x, y] = scr(la, lo); lab += `<text class="area" x="${x}" y="${y}">${D.esc(n)}</text>`;
      }
      if (!mini) for (const [name, pts] of geo.roads) {
        const p = pts[Math.floor(pts.length / 2)], [x, y] = scr(p[0], p[1]), w = name.length * 6.6 + 10;
        if (x < 0 || y < 0 || x > W || y > H) continue;
        lab += `<g class="shield"><rect x="${x - w / 2}" y="${y - 8}" width="${w}" height="16" rx="5"/><text x="${x}" y="${y + .5}">${D.esc(name)}</text></g>`;
      }
      let dots = '';
      for (const [name, c] of towns) {
        const big = geo.big.includes(name), mid = geo.mid.includes(name);
        const [x, y] = scr(c[0], c[1]);
        if (x < -40 || y < -20 || x > W + 40 || y > H + 20) continue;
        if (!mini || big || mid) dots += `<circle class="tdot${big ? ' b' : ''}" cx="${x}" cy="${y}" r="${big ? 2.6 : mini ? 1.3 : 1.7}"/>`;
        if (!big && !(mid && z > 1.3) && !(z > 2.4)) continue;
        if (mini && !big) continue;
        lab += `<text class="tw${big ? ' b' : ''}" x="${x + 7}" y="${y - 7}">${D.esc(name)}</text>`;
      }
      lab = dots + lab;
      gl.innerHTML = lab;
      // raggruppa i punti vicini sullo schermo
      const cl = [];
      for (const p of [...pins].sort((a, b) => b.n - a.n)) {
        const [x, y] = scr(p.lat, p.lon);
        const near = cl.find(c => Math.hypot(c.x - x, c.y - y) < (mini ? 10 : 26));
        if (near) { near.items.push(p); near.n += p.n; } else cl.push({ x, y, n: p.n, items: [p] });
      }
      let h = '', ri = 0;
      if (home) { const [x, y] = scr(home[0], home[1]); h += `<g class="home"><circle cx="${x}" cy="${y}" r="11"/><circle cx="${x}" cy="${y}" r="3" style="fill:#fff0f5"/><title>Il tuo punto di partenza</title></g>`; }
      for (const c of cl) {
        if (c.x < -30 || c.y < -30 || c.x > W + 30 || c.y > H + 30) continue;
        const one = c.items.length === 1, p = c.items[0];
        if (c.items.every(i => i.dot)) { h += `<circle class="dot" cx="${c.x}" cy="${c.y}" r="${mini ? 1.6 : 2.4}"/>`; continue; }
        const real = c.items.filter(i => !i.dot), col = (real[0] || p).color;
        const r = mini ? 4 + Math.min(4, c.n) : one ? 10 : 12 + Math.min(10, c.n * 0.8);
        const s = one && sel === p.id ? ' sel' : '';
        h += `<g class="pin${s}" data-ids="${c.items.map(i => i.id).join(',')}" tabindex="${mini ? -1 : 0}" role="button" aria-label="${one ? D.esc(p.label) : c.n + ' serate in questa zona'}">${mini ? `<circle class="ring" cx="${c.x}" cy="${c.y}" r="${r}" stroke="${col}" style="animation-delay:${(ri++ % 7) * .37}s"/>` : ''}<circle class="c${mini ? ' glow' : ''}" cx="${c.x}" cy="${c.y}" r="${r}" fill="${col}"/>${!mini && (c.n > 1) ? `<text x="${c.x}" y="${c.y}">${c.n}</text>` : ''}</g>`;
      }
      gp.innerHTML = h;
    }
    const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
    function zoomAt(f, cx, cy, anim) {
      const k0 = v.k, k1 = Math.max(fit * 0.9, Math.min(fit * 14, k0 * f));
      const tx1 = cx - (cx - v.tx) * (k1 / k0), ty1 = cy - (cy - v.ty) * (k1 / k0);
      if (!anim || D.RM) { v.k = k1; v.tx = tx1; v.ty = ty1; clamp(); redraw(); return; }
      const a = { ...v }, b = { k: k1, tx: tx1, ty: ty1 }, t0 = performance.now();
      const step = t => { const u = Math.min(1, (t - t0) / 260), e = 1 - (1 - u) ** 3; v.k = a.k + (b.k - a.k) * e; v.tx = a.tx + (b.tx - a.tx) * e; v.ty = a.ty + (b.ty - a.ty) * e; clamp(); draw(); if (u < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }

    if (!mini) {
      const pts = new Map(); let moved = 0, last = null, pinch = 0;
      el.addEventListener('pointerdown', e => { if (e.target.closest('.map-ui')) return; el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; last = [e.clientX, e.clientY]; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
      el.addEventListener('pointermove', e => {
        if (!pts.has(e.pointerId)) return;
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = el.getBoundingClientRect(); if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch = d; moved = 99; return; }
        const dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY]; moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 6) { v.tx += dx; v.ty += dy; clamp(); redraw(); }
      });
      const up = e => {
        const wasTap = pts.size === 1 && moved <= 6; pts.delete(e.pointerId); if (pts.size < 2) pinch = 0;
        if (!wasTap) return;
        const g = document.elementFromPoint(e.clientX, e.clientY); const pin = g && g.closest && g.closest('.pin');
        if (pin) tap(pin);
      };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = 0; });
      el.addEventListener('wheel', e => { e.preventDefault(); const r = el.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
      el.addEventListener('dblclick', e => { const r = el.getBoundingClientRect(); zoomAt(2, e.clientX - r.left, e.clientY - r.top, 1); });
      el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('pin')) tap(e.target); });
      el.querySelector('.map-ui').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const z = +b.dataset.z; if (!z) { reset(); clamp(); redraw(); } else zoomAt(z > 0 ? 1.8 : 1 / 1.8, W / 2, H / 2, 1); });
    }
    function tap(pin) {
      const ids = pin.dataset.ids.split(','), items = pins.filter(p => ids.includes(p.id) && !p.dot);
      if (items.length === 1) { sel = items[0].id; draw(); opt.onPin && opt.onPin(items[0].id); }
      else if (items.length > 1) {
        const r = el.getBoundingClientRect(), c = pin.querySelector('circle'), cx = +c.getAttribute('cx'), cy = +c.getAttribute('cy');
        if (v.k / fit > 9) { opt.onPin && opt.onPin(items[0].id); return; }
        zoomAt(2.6, cx, cy, 1); void r;
      }
    }
    const ro = new ResizeObserver(() => { const k = v.k / fit; size(); if (!v._init || mini) { reset(); v._init = 1; } else { v.k = fit * k; clamp(); } redraw(); });
    ro.observe(el);
    size(); reset(); v._init = 1; draw();
    return {
      setPins(p, h) { pins = p; home = h || null; svg.classList.add('intro'); clearTimeout(this._t); this._t = setTimeout(() => svg.classList.remove('intro'), 1400); redraw(); },
      select(id) { sel = id; redraw(); },
      focus(lat, lon, z = 4) { const [x, y] = P(lat, lon); v.k = fit * z; v.tx = W / 2 - x * v.k; v.ty = H / 2 - y * v.k; clamp(); redraw(); },
      destroy() { ro.disconnect(); },
    };
  };
})();
