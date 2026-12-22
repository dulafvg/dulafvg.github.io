/* Dulà: immagini 1080x1920 da condividere su Instagram, TikTok e WhatsApp. Tutto disegnato sul telefono. */
(function () {
  const D = window.D, W = 1080, H = 1920;
  const S = (D.share = {});
  const INK = '#fff0f5', WINE = '#1f0817', LIME = '#dcff4f', ON = '#1e0716';

  S.site = D.ROOT.replace(/^https?:\/\//, '').replace(/\/$/, '');
  S.ready = async () => { try { await Promise.all(['900', '800', '600'].map(w => document.fonts.load(`${w} 80px Archivo`))); } catch (e) {} };
  function cv() { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.textBaseline = 'alphabetic'; return [c, x]; }
  function font(x, size, weight = 800, wide = true) { x.font = `${weight} ${size}px Archivo, Arial, sans-serif`; try { x.fontStretch = wide ? 'expanded' : 'normal'; } catch (e) {} }
  function lines(x, str, maxW) {
    const out = []; let cur = '';
    for (const w of String(str).split(/\s+/)) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }
    if (cur) out.push(cur); return out;
  }
  function block(x, str, X, Y, size, maxW, color, weight = 800, lh = 0.98, maxLines = 4, wide = true) {
    font(x, size, weight, wide); x.fillStyle = color;
    let ls = lines(x, str, maxW);
    while (ls.length > maxLines && size > 40) { size -= 8; font(x, size, weight, wide); ls = lines(x, str, maxW); }
    ls.slice(0, maxLines).forEach((l, i) => x.fillText(l, X, Y + i * size * lh));
    return Y + Math.min(ls.length, maxLines) * size * lh;
  }
  function logo(x, X, Y, color, dot = LIME, size = 64) {
    font(x, size, 900); x.fillStyle = color; x.fillText('dulà', X, Y);
    const w = x.measureText('dulà').width; x.fillStyle = dot; x.beginPath(); x.arc(X + w + size * 0.18, Y - size * 0.1, size * 0.12, 0, 7); x.fill();
  }
  function img(svg, w, h) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" `)); }); }
  async function avatarAt(x, a, X, Y, R, ring) {
    const i = await img(D.avatar(a || {}), R * 2, R * 2);
    x.save(); x.beginPath(); x.arc(X, Y, R, 0, 7); x.closePath(); x.clip(); if (i) x.drawImage(i, X - R, Y - R, R * 2, R * 2); x.restore();
    if (ring) { x.strokeStyle = ring; x.lineWidth = 10; x.beginPath(); x.arc(X, Y, R + 4, 0, 7); x.stroke(); }
  }
  function stat(x, label, value, X, Y, color, sub) {
    font(x, 96, 900); x.fillStyle = color; x.fillText(String(value), X, Y);
    font(x, 34, 600, false); x.fillStyle = sub; x.fillText(label, X, Y + 50);
  }
  const monthYear = mk => D.monthName(mk) + ' ' + mk.slice(0, 4);
  const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  function big(x, text, X, Y, size, maxW, color) { font(x, size, 900); while (x.measureText(text).width > maxW && size > 120) { size -= 10; font(x, size, 900); } x.fillStyle = color; x.fillText(text, X, Y); }

  /* PR: posizione del mese. Il primo ha la grafica lime. */
  S.prCard = async d => {
    await S.ready(); const [c, x] = cv(); const first = d.rank === 1;
    const bg = first ? LIME : WINE, fg = first ? ON : INK, sub = first ? '#4b2a3b' : '#d2a6bd', acc = first ? ON : LIME;
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    if (!first) { x.strokeStyle = 'rgba(220,255,79,.16)'; x.lineWidth = 3; for (let i = 1; i < 9; i++) { x.beginPath(); x.arc(W, 0, i * 150, 0, 7); x.stroke(); } }
    font(x, 40, 700, false); x.fillStyle = sub; x.fillText(d.closed ? 'Classifica PR di ' + monthYear(d.month) : 'Classifica PR, ' + monthYear(d.month) + ', in corso', 90, 170);
    big(x, 'N.' + d.rank, 70, 560, 420, 940, acc);
    block(x, first ? 'PR del mese in Friuli Venezia Giulia' : `su ${d.total} PR in Friuli Venezia Giulia`, 90, 680, 74, 900, fg, 800, 1, 3);
    await avatarAt(x, d.avatar, 210, 1010, 120, acc);
    font(x, 64, 800); x.fillStyle = fg; x.fillText('@' + d.handle, 370, 1000);
    font(x, 36, 500, false); x.fillStyle = sub; x.fillText(d.name || '', 372, 1052);
    x.fillStyle = first ? 'rgba(30,7,22,.08)' : 'rgba(255,240,245,.06)'; x.fillRect(90, 1200, 900, 300);
    stat(x, 'entrati', d.entrati, 140, 1330, fg, sub); stat(x, 'in lista', d.liste, 440, 1330, fg, sub); stat(x, 'click', d.clicks, 740, 1330, fg, sub);
    font(x, 34, 600, false); x.fillStyle = sub; x.fillText(`${d.points} punti${d.best != null ? ', ingresso da ' + (+d.best === 0 ? 'gratis' : d.best + ' €') : ''}`, 140, 1460);
    if (d.badge) { font(x, 40, 800); x.fillStyle = acc; x.fillText(d.badge, 90, 1620); }
    logo(x, 90, 1790, fg, first ? INK : LIME); font(x, 30, 600, false); x.fillStyle = sub; x.fillText('Entra in lista con me su Dulà', 470, 1778);
    return c;
  };

  /* Utente: posizione nella classifica serate del mese. */
  S.userCard = async d => {
    await S.ready(); const [c, x] = cv();
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3a132e'); g.addColorStop(1, WINE); x.fillStyle = g; x.fillRect(0, 0, W, H);
    font(x, 40, 700, false); x.fillStyle = '#d2a6bd'; x.fillText('Classifica serate di ' + monthYear(d.month), 90, 170);
    big(x, 'N.' + d.rank, 70, 560, 420, 940, LIME);
    block(x, d.rank === 1 ? 'In testa a tutto il FVG' : 'tra chi esce di più in FVG', 90, 690, 76, 900, INK, 800, 1, 3);
    await avatarAt(x, d.avatar, 540, 1080, 170, LIME);
    font(x, 64, 800); x.fillStyle = INK; x.textAlign = 'center'; x.fillText(d.name, 540, 1340);
    font(x, 44, 600, false); x.fillStyle = '#d2a6bd'; x.fillText(`${pl(d.nights, 'serata', 'serate')}, ${pl(d.venues, 'locale', 'locali')}`, 540, 1410); x.textAlign = 'left';
    logo(x, 90, 1790, INK); font(x, 30, 600, false); x.fillStyle = '#d2a6bd'; x.fillText('Mi superi? ' + S.site, 420, 1778);
    return c;
  };

  /* Wrapped: la card riassuntiva dell'anno. */
  S.wrappedCard = async (w, me) => {
    await S.ready(); const [c, x] = cv();
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ff86bb'); g.addColorStop(0.55, '#7a1f5c'); g.addColorStop(1, WINE); x.fillStyle = g; x.fillRect(0, 0, W, H);
    font(x, 46, 700, false); x.fillStyle = INK; x.fillText('Il mio ' + w.year + ' in Dulà', 90, 170);
    let ns = 330; font(x, ns, 900); while (x.measureText(String(w.nights)).width > 560 && ns > 160) { ns -= 20; font(x, ns, 900); }
    x.fillStyle = INK; x.fillText(String(w.nights), 80, 500); const vx = Math.max(620, 80 + x.measureText(String(w.nights)).width + 50);
    font(x, 52, 700); x.fillText(w.nights === 1 ? 'serata' : 'serate', 90, 580);
    font(x, 150, 900); x.fillText(String(w.venues), vx, 470); font(x, 44, 700); x.fillText(w.venues === 1 ? 'locale' : 'locali', vx + 6, 540);
    let y = 760;
    const row = (k, v) => { if (!v) return; font(x, 34, 600, false); x.fillStyle = 'rgba(255,240,245,.75)'; x.fillText(k, 90, y); y = block(x, v, 90, y + 70, 62, 900, INK, 800, 1, 2) + 50; };
    row('Il mio posto', w.top_venue && w.top_venue.name);
    row('La mia musica', w.topGenre);
    row('Chi sono di notte', w.archetype);
    if (w.crew) row('Sempre con', w.crew.name);
    await avatarAt(x, me.avatar, 900, 1740, 80, INK);
    logo(x, 90, 1770, INK, LIME); font(x, 32, 600, false); x.fillStyle = INK; x.fillText(S.site, 92, 1824);
    return c;
  };

  /* Serata: storia con l'invito e l'indirizzo del sito, perché dalla storia si possa arrivare. */
  S.eventCard = async (e, v, me) => {
    await S.ready(); const [c, x] = cv();
    x.fillStyle = '#2c0d22'; x.fillRect(0, 0, W, H);
    const art = await img(D.poster(e, 1080, 1050), 1080, 1050); if (art) x.drawImage(art, 0, 0, 1080, 1050);
    font(x, 40, 700, false); x.fillStyle = (D.KIND[e.kind] || D.KIND.clu)[1];
    x.fillText(D.cap(D.fmtDay(e.night)) + (e.t ? ', ' + e.t : ''), 90, 980);
    const y = block(x, e.title, 90, 1105, 100, 900, INK, 900, 0.98, 3);
    font(x, 44, 600, false); x.fillStyle = '#d2a6bd'; x.fillText(v.name + ', ' + v.town, 90, Math.min(y + 30, 1430));
    x.fillStyle = LIME; rr(x, 90, 1500, 900, 170, 85); x.fill();
    if (me) await avatarAt(x, me.avatar, 178, 1585, 62, ON);
    font(x, 58, 800); x.fillStyle = ON; x.textAlign = me ? 'left' : 'center'; x.fillText(me ? 'Ci vado. Ci vieni?' : 'Ci vieni?', me ? 270 : 540, 1605); x.textAlign = 'left';
    logo(x, 90, 1790, INK);
    font(x, 36, 700, false); x.fillStyle = LIME; x.textAlign = 'right'; x.fillText(S.site, 990, 1782); x.textAlign = 'left';
    return c;
  };

  /* Pre-apertura: la tessera da fondatore, inclinata come una carta appena tirata fuori dal portafoglio. */
  function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
  S.passCard = async (me, d) => {
    await S.ready(); const [c, x] = cv(); const SUB = '#d2a6bd';
    x.fillStyle = WINE; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(220,255,79,.13)'; x.lineWidth = 3; for (let i = 1; i < 10; i++) { x.beginPath(); x.arc(0, H, i * 170, 0, 7); x.stroke(); }
    block(x, 'Ho preso la tessera di Dulà', 90, 250, 92, 900, INK, 900, 1, 2);
    // la carta
    x.save(); x.translate(540, 900); x.rotate(-0.06);
    x.fillStyle = 'rgba(0,0,0,.35)'; rr(x, -440, -290, 900, 600, 54); x.fill();
    x.fillStyle = LIME; rr(x, -460, -320, 900, 600, 54); x.fill();
    logo(x, -390, -205, ON, ON, 70);
    font(x, 32, 700, false); x.fillStyle = ON; x.textAlign = 'right'; x.fillText('Tessera fondatore', 370, -215); x.textAlign = 'left';
    const n = 'N.' + (d.no || ''); let s = 260; font(x, s, 900); while (x.measureText(n).width > 820 && s > 120) { s -= 10; font(x, s, 900); }
    x.fillText(n, -400, 60);
    await avatarAt(x, me.avatar, -320, 170, 62, ON);
    font(x, 46, 800); x.fillStyle = ON; x.fillText(String(me.display_name || me.username).slice(0, 22), -230, 160);
    font(x, 32, 600, false); x.fillText('@' + me.username, -228, 206);
    x.restore();
    let y = 1380;
    if (d.members > 20) { font(x, 44, 700, false); x.fillStyle = INK; x.fillText(`Siamo già ${(+d.members).toLocaleString('it-IT')} in Friuli Venezia Giulia.`, 90, y); y += 70; }
    font(x, 44, 700, false); x.fillStyle = SUB;
    x.fillText(d.at ? 'Apre ' + new Date(d.at).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }) + '.' : 'Apre a breve.', 90, y);
    x.fillText('Prendi la tua prima che apra.', 90, y + 64);
    logo(x, 90, 1790, INK);
    if (d.url) { font(x, 34, 700, false); x.fillStyle = LIME; x.textAlign = 'right'; x.fillText(d.url, 990, 1778); x.textAlign = 'left'; }
    else { font(x, 30, 600, false); x.fillStyle = SUB; x.fillText('Tutte le serate del FVG', 470, 1778); }
    return c;
  };

  S.send = async (canvas, name, text) => {
    const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
    const file = new File([blob], name + '.png', { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return 'shared'; } } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.png'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return 'download';
  };
  S.preview = canvas => { const u = canvas.toDataURL('image/png'); return `<img src="${u}" alt="Anteprima della grafica" style="width:100%;max-width:260px;border-radius:18px;margin:0 auto;display:block;aspect-ratio:9/16">`; };
})();
