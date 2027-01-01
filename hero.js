// Die Tinte im Hero. Alles wird Bild für Bild auf ein Canvas gemalt, ohne Bibliothek.
// Grundprinzip: tick() läuft etwa 60 Mal pro Sekunde, zählt die Zeit weiter und ruft draw() auf.
// Wenn nichts mehr in Bewegung ist, hält die Schleife an und spart Akku. wake() weckt sie wieder auf.
//
// Von außen gibt es nur eine Funktion: hero.musik(true) flutet die Bühne, hero.musik(false) macht sie wieder hell.

const INK = '#160507', BONE = '#e9ebe8';
const WEG = 760; // so viele Pixel Scrollen dauert es, bis die Tinte alles bedeckt
// Startpunkte, von denen aus sich die Tinte ins Logo ausbreitet
const SEEDS = [[277,383],[445,400],[155,225],[402,411],[601,167],[442,278],[200,303],[416,350],[242,269],[474,413],[311,313],[590,304],[247,381],[113,149],[321,275],[301,416],[329,358],[172,172],[470,379],[207,339],[133,100],[475,280],[555,365],[226,226],[434,233],[268,326],[533,316],[77,152],[182,275],[207,133],[504,182],[526,352],[587,88],[351,318],[349,490],[395,313],[535,218],[366,272],[414,257],[156,321],[507,279],[458,162],[608,136],[574,187],[322,187],[82,196],[525,139],[106,218],[291,206],[359,212],[421,198],[113,321],[249,427],[331,394],[376,126],[372,363],[184,216],[455,195],[322,450],[200,97],[146,255],[602,61],[529,249],[288,242],[426,438],[354,416],[476,328],[493,97],[590,225],[62,241],[440,329],[252,191],[578,340],[500,240],[149,142],[480,135],[548,118],[372,173],[130,346],[467,226],[607,260],[123,179],[104,64],[291,348],[98,295],[463,443],[612,203],[373,462],[289,289],[413,288],[237,299],[315,228],[205,403],[232,156],[538,185],[257,229],[390,235],[176,374],[644,245],[212,267],[496,364],[565,155],[239,350],[80,268],[271,449],[498,67],[133,293],[630,159],[404,379],[355,244],[559,240],[209,180],[143,381],[212,372],[551,271],[440,370],[321,127],[376,393],[560,300],[493,210],[381,433],[502,310],[150,195],[499,396],[219,430],[190,246],[177,344]];
const AX = 349, AY = 287; // Spiegelachse und Mitte des Logos
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const soft = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
const out = (v) => 1 - Math.pow(1 - clamp(v, 0, 1), 3);
const rnd = (s) => { const x = Math.sin(s * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

class Hero {
  constructor() {
    const el = (id) => document.getElementById(id);
    this.root = el('buehne'); this.start = el('hero-start'); this.cv = el('tinte'); this.btn = el('hero-play');
    this.ctl = el('steuerung'); this.hint = el('hinweis'); this.sec = el('ueber-uns-bereich'); this.area = el('hero');
    this.head = el('kopf'); this.burger = el('burger'); this.links = [...el('menue').children];
    this.bl = el('balken-links'); this.br = el('balken-rechts');
    this.playing = false;
    this.t = 0;      // Zeit seit dem Laden
    this.f = 0;      // wie weit die Bühne geflutet ist, 0 bis 1
    this.beat = 0; this.amp = 0; this.drops = []; this.px = null; this.last = 0; this.raf = 0; this.p = 0;
    this.mq = matchMedia('(prefers-reduced-motion: reduce)');
    this.inkImg = new Image(); this.wordImg = new Image();
    [[this.inkImg, 'bilder/klecks.svg'], [this.wordImg, 'bilder/klecks-schriftzug.svg']].forEach(([i, src]) => { i.onload = () => this.wake(); i.src = src; });

    window.addEventListener('scroll', () => this.wake(), { passive: true });
    this.mq.addEventListener('change', () => this.wake());
    new ResizeObserver(() => { this.sprites = null; this.map = null; this.full = false; this.wake(); }).observe(this.root);
    this.cv.addEventListener('pointerdown', this.paint);
    this.cv.addEventListener('pointermove', this.paint);
  }

  musik(an) { this.playing = an; this.wake(); }
  wake() { if (!this.raf) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }

  // Ein Bild nach dem anderen: Zeit weiterzählen, dann neu malen
  tick = (now) => {
    this.raf = 0;
    if (!this.inkImg.naturalWidth || !this.wordImg.naturalWidth) return;
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0; this.last = now;
    const on = this.playing, still = this.mq.matches;
    if (still) { this.t = 9; this.f = on ? 1 : 0; this.amp = 0; this.drops = []; }
    else {
      this.t += dt;
      this.f = clamp(this.f + (on ? dt / 1.5 : -dt / 1.1), 0, 1);
      this.amp = clamp(this.amp + (on ? dt : -dt * 2), 0, 1);
      if (on) this.beat += dt;
      this.drops.forEach((d) => { d.age += dt; });
      this.drops = this.drops.filter((d) => d.age < d.life);
    }
    const wet = this.flow(dt), covered = this.p >= 0.999;
    if (!covered || !this.full) this.draw();
    this.full = covered; // alles schwarz: erst wieder malen, wenn hochgescrollt wird
    const busy = !still && (wet || (!covered && (this.t < 4.2 || on || this.f > 0 || this.amp > 0 || this.drops.length)));
    if (busy) this.raf = requestAnimationFrame(this.tick);
  };

  // Berühren malt Kleckse, draw() spiegelt sie auf die andere Seite
  paint = (e) => {
    if (this.mq.matches || !this.g) return;
    const r = this.root.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const tap = e.type === 'pointerdown', d = this.px ? Math.hypot(x - this.px[0], y - this.px[1]) : 99;
    if (y > this.start.clientHeight - (this.g.w < 700 ? 270 : 150) || (!tap && d < 38)) return;
    this.px = [x, y];
    this.drops.push({ x, y, age: 0, life: tap ? 5 : 2.6, seed: Math.random() * 999, R: tap ? 34 + Math.random() * 20 : 7 + Math.random() * 12 });
    if (this.drops.length > 36) this.drops.shift();
    this.wake();
  };

  // Tintenform: ein unruhiger Kreis mit Fingern und Spritzern. m = -1 spiegelt.
  blot(c, x, y, R, seed, m, fingers, len = 1) {
    if (R < 0.4) return;
    const N = Math.round(clamp(R * 0.9, 40, 220)), F = [];
    for (let i = 0; i < fingers; i++) F.push([rnd(seed + i) * 6.283, (0.25 + rnd(seed + i + 40) * 0.6) * len, (0.05 + rnd(seed + i + 80) * 0.09) / Math.sqrt(len)]);
    const p = rnd(seed) * 6.28;
    for (let i = 0; i <= N; i++) {
      const a = m * (i / N) * 6.2832 + (m < 0 ? 6.2832 : 0);
      let r = 0.86 + 0.07 * Math.sin(a * 3 + p) + 0.05 * Math.sin(a * 7 + p * 2.3) + 0.025 * Math.sin(a * 13 + p * 5);
      for (const g of F) { let d = Math.abs(a - g[0]); d = Math.min(d, 6.2832 - d); r += g[1] * Math.exp(-(d * d) / (g[2] * g[2])); }
      const X = x + m * Math.cos(a) * r * R, Y = y + Math.sin(a) * r * R;
      i ? c.lineTo(X, Y) : c.moveTo(X, Y);
    }
    c.closePath();
    F.forEach((g, i) => {
      const k = R * (0.9 + g[1]), q = R * (0.05 + 0.07 * rnd(seed + i + 7)), X = x + m * Math.cos(g[0]) * k, Y = y + Math.sin(g[0]) * k;
      c.moveTo(X + q, Y); c.arc(X, Y, q, 0, 7);
      const k2 = k + R * (0.16 + 0.3 * rnd(seed + i + 9)), q2 = q * 0.55, X2 = x + m * Math.cos(g[0] + 0.05) * k2, Y2 = y + Math.sin(g[0] + 0.05) * k2;
      c.moveTo(X2 + q2, Y2); c.arc(X2, Y2, q2, 0, 7);
    });
  }

  // Weiches Zufallsrelief: benachbarte Punkte haben ähnliche Werte
  relief(x, y, seed) {
    const i = Math.floor(x), j = Math.floor(y), u = soft(x - i), v = soft(y - j), g = (a, b) => rnd(a * 1.7 + b * 57.3 + seed * 13.1);
    return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
  }

  // Tropfen auswürfeln: viele kleine, wenige schwere. Manche Bahnen laufen in eine schwerere hinein
  makeMap() {
    const { w, h } = this.g, s = w < 700 ? 4 : 7, W = Math.ceil(w / s) + 7, H = Math.ceil(h / s) + 7, Z = w < 700 ? 1 : 1.4, runs = [];
    let x = -14 * Z, i = 1;
    while (x < w + 20) {
      const big = Math.pow(rnd(i * 7.3 + 1), 2.4), R = (4.2 + big * 10.5) * Z;
      runs.push({ x, R, big, len: (0.1 + big * 0.95 + rnd(i * 5.9) * 0.22) * h, p0: rnd(i * 3.7) * 0.16 * (1 - big), k: 0.7 + big * 1.5, sd: i * 3.1, y: 0, v: 0, ph: rnd(i * 9.1) });
      x += (15 + R * 1.1 / Z + Math.pow(rnd(i * 4.3 + 5), 1.5) * 58) * Z; i++;
    }
    runs.forEach((o, n) => {
      const near = [runs[n - 1], runs[n + 1]].filter((q) => q && q.R > o.R * 1.35 && Math.abs(q.x - o.x) < 62 * Z)[0];
      if (near && rnd(o.sd + 2) < 0.7) { o.to = near; o.at = (70 + rnd(o.sd + 4) * 190) * Z; }
    });
    this.map = { s, W, H, Z, runs, val: new Float32Array(W * H), wet: new Float32Array(W * H), next: new Int32Array(W * H * 2) };
  }

  // Bahn eines Tropfens: leichtes Schlängeln, nie eine gerade Linie
  lane(o, y) {
    const Z = this.map.Z, a = o.x + (this.relief(y / (105 * Z), o.x / (110 * Z), 40) - 0.5) * 44 * Z + (this.relief(y / (34 * Z), 0, o.sd + 1) - 0.5) * 5 * Z;
    return o.to ? a + (this.lane(o.to, y) - a) * soft((y - o.at) / (130 * Z)) : a;
  }

  // Vorderkante des Tintenfilms oben: beult sich langsam und ungleich aus
  film(x, p) {
    const { Z } = this.map, h = this.g.h, g = Math.min(1, p * 5);
    return -34 * Z + Math.pow(p, 2.1) * (h + 190 * Z) + g * Z * ((26 + 95 * p) * this.relief(x / (105 * Z), this.ink * 0.1, 31) + 15 * this.relief(x / (43 * Z), this.ink * 0.2, 32));
  }

  // Bewegung: Schwerkraft zieht, Zähigkeit bremst. Schwere Tropfen sind schneller, Nachschub von oben gibt Schübe
  flow(dt) {
    const goal = clamp(window.scrollY / WEG, 0, 1), snap = this.mq.matches, before = this.p || 0;
    if (!this.map) { if (!this.sprites) this.prepare(); this.makeMap(); }
    this.p = snap ? goal : before + (goal - before) * (1 - Math.exp(-dt * 3.6));
    let busy = Math.abs(goal - this.p) > 0.0006;
    this.ink = snap ? 2.3 : (this.ink || 0) + dt * (0.35 + Math.min(1.2, Math.abs(goal - this.p) * 6));
    for (const o of this.map.runs) {
      const q = clamp((this.p - o.p0) / 0.62, 0, 1), to = o.len * (0.35 * q + 0.95 * q * q);
      if (snap) { o.y = to; o.v = 0; continue; }
      const push = (this.ink * (0.35 + o.big * 0.3) + o.ph) % 1, surge = 0.35 + 1.5 * Math.exp(-Math.pow((push - 0.93) / 0.1, 2)), grip = 0.45 + 1.1 * this.relief(o.y / 26, 0, o.sd + 7);
      const want = to < o.y ? (to - o.y) * 4.5 : Math.min((to - o.y) * o.k * surge * grip, 900 * this.map.Z);
      o.v += (want - o.v) * (1 - Math.exp(-dt * (to < o.y ? 9 : 4.5)));
      o.y = Math.max(0, o.y + o.v * dt);
      if (Math.abs(to - o.y) > 1.5) busy = true;
    }
    return busy;
  }

  // Alles zusammen als "Nässe" pro Punkt. Nahe Formen verschmelzen von selbst, wie durch Oberflächenspannung
  soak(p) {
    const { s, W, H, Z, runs, wet, val } = this.map, K = 5.2 * Z, h = this.g.h;
    wet.fill(0);
    for (let i = 0; i < W; i++) {
      const E = this.film((i - 3) * s, p);
      for (let j = 0; j < H; j++) { const d = (j - 3) * s - E; if (d > K * 7) break; wet[j * W + i] = Math.exp(Math.min(6, -d / K)); }
    }
    const fat = 1 + 1.5 * p * p;
    for (const o of runs) {
      if (o.y < 2) continue;
      const root = this.film(this.lane(o, 0), p), head = root + o.y, grown = soft(o.y / (46 * Z)), fast = clamp(o.v / (420 * Z), 0, 1);
      const R = o.R * (0.55 + 0.45 * grown) * (1 - 0.12 * fast) * (1 + 0.5 * p * p), thin = o.R * (0.5 - 0.1 * fast) * fat;
      const push = (this.ink * (0.35 + o.big * 0.3) + o.ph) % 1, py = root + push * o.y;
      const j1 = Math.min(H - 1, Math.ceil((head + R + K * 6) / s) + 3), hx = this.lane(o, head);
      for (let j = Math.max(0, Math.floor((root - 20 * Z) / s) + 3); j <= j1; j++) {
        const y = (j - 3) * s, up = head - y, c = up > 0 ? this.lane(o, y) : hx;
        let q = 0;
        if (up > 0) {
          q = thin * (0.72 + 0.56 * this.relief(y / (40 * Z), 0, o.sd + 3)) + (9 + 9 * o.big) * Z * Math.exp(-Math.max(0, y - root) / ((15 + 26 * o.big) * Z)) * (0.6 + o.big);
          q += o.R * 0.42 * Math.sin(Math.PI * push) * Math.exp(-Math.pow((y - py) / (15 * Z + o.R), 2));
          const t = Math.exp(-Math.pow(up / (R * (2.1 + 1.6 * fast)), 1.5)); q += (R - q) * t;
        }
        const reach = (up > 0 ? q : R) + K * 6, i0 = Math.max(0, Math.floor((c - reach) / s) + 3), i1 = Math.min(W - 1, Math.ceil((c + reach) / s) + 3);
        for (let i = i0; i <= i1; i++) {
          const dx = (i - 3) * s - c, d = up > 0 ? Math.abs(dx) - q : Math.hypot(dx, up) - R;
          wet[j * W + i] += Math.exp(Math.min(6, -d / K));
        }
      }
    }
    for (let n = 0; n < W * H; n++) { const i = n % W; val[n] = i === 0 || i === W - 1 || n < W || n >= W * H - W ? 1 : -Math.log(wet[n] + 1e-6); }
  }

  // Umriss der nassen Fläche: Höhenlinie der Nässe, als weiche Kurve gezeichnet
  curtain(p, w, h) {
    const P = new Path2D();
    if (p >= 0.999) { P.rect(0, 0, w, h); return P; }
    this.soak(p);
    const { s, W, H, val, next } = this.map, N = W * H;
    next.fill(-1);
    const LINES = [[], [3, 0], [0, 1], [3, 1], [1, 2], [3, 0, 1, 2], [0, 2], [3, 2], [2, 3], [2, 0], [0, 1, 2, 3], [2, 1], [1, 3], [1, 0], [0, 3], []];
    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
      const n = j * W + i, t = LINES[(val[n] < 0) | (val[n + 1] < 0) << 1 | (val[n + W + 1] < 0) << 2 | (val[n + W] < 0) << 3], e = [n, N + n + 1, n + W, N + n];
      for (let q = 0; q < t.length; q += 2) next[e[t[q]]] = e[t[q + 1]];
    }
    const pt = (e) => { const down = e >= N, n = down ? e - N : e, m = down ? n + W : n + 1, f = clamp(val[n] / (val[n] - val[m]), 0, 1); return [((n % W) - 3 + (down ? 0 : f)) * s, (((n / W) | 0) - 3 + (down ? f : 0)) * s]; };
    for (let e = 0; e < N * 2; e++) {
      if (next[e] < 0) continue;
      const loop = []; let q = e;
      while (q >= 0 && next[q] >= 0) { loop.push(pt(q)); const m = next[q]; next[q] = -1; q = m; }
      const l = loop.length; if (l < 5) continue;
      for (let a = 0; a <= l; a++) { const u = loop[a % l], v = loop[(a + 1) % l], x = (u[0] + v[0]) / 2, y = (u[1] + v[1]) / 2; a ? P.quadraticCurveTo(u[0], u[1], x, y) : P.moveTo(x, y); }
      P.closePath();
    }
    return P;
  }

  prepare() {
    const w = this.root.clientWidth, h = this.root.clientHeight, start = this.start.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1, 2880 / w); // Obergrenze spart Speicher auf großen Monitoren
    const mob = w < 700;
    // Größe des Logos: so groß wie möglich, ohne die Knöpfe unten zu berühren
    const k = Math.max(0.2, mob ? Math.min((w / 390) * 0.84, (start - 339) / 536) : Math.min(w / 1000, (start - 236) / 470));
    const top = mob ? 92 : Math.max(78, (start - 136 - 470 * k) / 2);
    this.g = { w, h, dpr, k, ox: w / 2 - AX * k, oy: top - 41 * k };
    this.cv.width = w * dpr; this.cv.height = h * dpr;
    const mk = () => { const c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr); return { c, x }; };
    const tint = (img, col) => {
      const s = mk(); s.x.drawImage(img, this.g.ox, this.g.oy, 687 * k, 577 * k);
      s.x.globalCompositeOperation = 'source-in'; s.x.fillStyle = col; s.x.fillRect(0, 0, w, h); return s.c;
    };
    this.sprites = { ink: tint(this.inkImg, INK), word: tint(this.wordImg, BONE), inkN: tint(this.inkImg, BONE), wordN: tint(this.wordImg, BONE), wordI: tint(this.wordImg, INK) };
    this.tmp = mk();
  }

  draw() {
    if (!this.sprites) this.prepare();
    const { w, h, dpr, k, ox, oy } = this.g, S = this.sprites, c = this.cv.getContext('2d'), T = this.tmp, t = this.t;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const cx = w / 2, cy = oy + AY * k;
    const kick = this.amp * Math.pow(1 - ((this.beat * 1.9) % 1), 3), z = 1 + 0.035 * kick;
    const stamp = (x, img) => { x.save(); x.translate(cx, cy); x.scale(z, z); x.translate(-cx, -cy); x.drawImage(img, 0, 0, w, h); x.restore(); };

    const u = t - 0.5;
    if (this.f < 1) {
    // 1. Der Tropfen hängt, schnürt sich ab, fällt und schlägt auf
    c.fillStyle = INK;
    const q = 17 * k, hang = 74 * k;
    if (t < 0.55) {
      const s = soft(t / 0.55), y = hang * s * s - q * (1 - s), n = q * (1.1 * (1 - s) + 0.07), b = q * (2.2 - s);
      c.beginPath(); c.moveTo(cx + b, -1); c.bezierCurveTo(cx + n * 1.3, 0, cx + n, y * 0.3, cx + n, y * 0.45);
      c.bezierCurveTo(cx + n, y - q * 1.5, cx + q * 0.4, y - q * 1.03, cx + q * 0.72, y - q * 0.7);
      c.arc(cx, y, q, -0.77, Math.PI + 0.77);
      c.bezierCurveTo(cx - q * 0.4, y - q * 1.03, cx - n, y - q * 1.5, cx - n, y * 0.45);
      c.bezierCurveTo(cx - n, y * 0.3, cx - n * 1.3, 0, cx - b, -1); c.fill();
    } else if (t < 0.95) {
      const v = (t - 0.55) / 0.4, y = hang + (cy - hang) * v * v, e = Math.pow(1 - v, 1.6), tail = q * (1.06 + 2.3 * e), wob = 1 + 0.07 * Math.sin(v * 16) * (1 - e);
      c.save(); c.translate(cx, y); c.scale(wob, 1 / wob);
      c.beginPath(); if (tail < q * 1.35) c.arc(0, 0, q, 0, 7); else {
      c.moveTo(0, -tail);
      c.bezierCurveTo(q * 0.1, -tail * 0.72, q * 0.4, -q * 1.03, q * 0.72, -q * 0.7);
      c.arc(0, 0, q, -0.77, Math.PI + 0.77);
      c.bezierCurveTo(-q * 0.4, -q * 1.03, -q * 0.1, -tail * 0.72, 0, -tail); }
      c.fill();
      c.restore();
      [[0.62, 0.2], [0.4, 0.11]].forEach(([d, z]) => { c.beginPath(); c.arc(cx, hang * 0.5 + (y - hang * 0.5) * d - q * 1.2, q * z, 0, 7); c.fill(); });
      const back = hang * 0.35 * (1 - out(v * 2));
      c.beginPath(); c.moveTo(cx - q * 1.2, -1); c.quadraticCurveTo(cx, back * 1.6, cx + q * 1.2, -1); c.fill();
    } else if (u < 2.2) {
      const g = out((u - 0.45) / 0.3), a = 1 - clamp((u - 1.2) / 0.9, 0, 1);
      c.globalAlpha = a; c.beginPath(); this.blot(c, cx, cy, 34 * k * g, 3, 1, 7); this.blot(c, cx, cy, 34 * k * g, 3, -1, 7); c.fill(); c.globalAlpha = 1;
    }

    // 2. Tinte breitet sich aus, das Logo ist die Schablone
    if (u < 3.4) {
      const p = new Path2D();
      SEEDS.forEach((s, i) => {
        const d = Math.hypot(s[0] - AX, (s[1] - AY) * 1.1), g = out((u - 0.55 - d / 210) / 1.1);
        this.blot(p, ox + s[0] * k, oy + s[1] * k, 50 * k * g, i, s[0] < AX ? -1 : 1, 3);
      });
      [[S.ink], [S.word]].forEach(([img]) => {
        T.x.clearRect(0, 0, w, h); T.x.fillStyle = INK; T.x.fill(p);
        T.x.globalCompositeOperation = 'source-in'; T.x.drawImage(img, 0, 0, w, h); T.x.globalCompositeOperation = 'source-over';
        c.drawImage(T.c, 0, 0, w, h);
      });
    } else { stamp(c, S.ink); stamp(c, S.word); }
    }

    // 3. Eigene Kleckse, immer gespiegelt
    const user = new Path2D();
    this.drops.forEach((d) => {
      const R = d.R * out(d.age / 0.35) * (1 - Math.pow(clamp((d.age - d.life + 1.2) / 1.2, 0, 1), 2));
      this.blot(user, d.x, d.y, R, d.seed, 1, 5); this.blot(user, w - d.x, d.y, R, d.seed, -1, 5);
    });
    c.fillStyle = INK; if (this.f < 1) c.fill(user);

    // 4. Play: die Tinte flutet die Bühne, das Logo kippt ins Negativ
    const b = this.btn.getBoundingClientRect(), r = this.root.getBoundingClientRect(), s = w / r.width;
      const bx = (b.left + b.width / 2 - r.left) * s, by = (b.top + b.height / 2 - r.top) * s;
    if (this.f > 0) {
      const e = this.f * this.f * (3 - 2 * this.f), R = 30 + e * Math.hypot(w / 2, h) * 1.3, p = new Path2D();
      if (this.f >= 1) p.rect(0, 0, w, h); else { this.blot(p, bx, by, R, 21, 1, 11, 0.3); this.blot(p, bx, by, R, 21, -1, 11, 0.3); }
      c.fillStyle = INK; c.fill(p);
      T.x.clearRect(0, 0, w, h);
      stamp(T.x, S.inkN);
      T.x.globalCompositeOperation = 'xor'; stamp(T.x, S.wordN); T.x.globalCompositeOperation = 'source-over';
      T.x.fillStyle = BONE; T.x.fill(user);
      T.x.globalCompositeOperation = 'destination-in'; T.x.fill(p); T.x.globalCompositeOperation = 'source-over';
      c.drawImage(T.c, 0, 0, w, h);
    }

    // Scrollen: Tinte läuft herunter, der Schriftzug wandert in die Kopfzeile
    {
      const p = this.p, now = clamp(window.scrollY / WEG, 0, 1);
      if (p > 0.001) {
        const P = this.curtain(p, w, h), m = soft((p - 0.74) / 0.24), small = w < 700, z = 1 + ((small ? 0.4 : 0.3) - 1) * m, tx = small ? 84 : 128, ty = small ? 36 : 38;
        // Schriftzug: auf Papier dunkel, auf Tinte hell, damit er überall lesbar bleibt
        const word = (img) => { c.save(); c.translate(cx + (tx - cx) * m, cy + (ty - cy) * m); c.scale(z, z); c.translate(-cx, -cy); c.drawImage(img, 0, 0, w, h); c.restore(); };
        if (m > 0 && this.f < 0.5) word(S.wordI);
        c.fillStyle = INK; c.fill(P, 'evenodd'); c.save(); c.clip(P, 'evenodd'); word(S.word); c.restore();
      }
      this.ctl.style.opacity = 1 - clamp(now * 4.5, 0, 1); this.ctl.style.visibility = now > 0.25 ? 'hidden' : 'visible'; this.hint.style.opacity = 1 - clamp(p * 6, 0, 1);
      this.sec.style.opacity = soft((p - 0.8) / 0.18);
      // Kopfzeile wird schwarz, sobald der Schriftzug oben links angekommen ist
      this.head.classList.toggle('fest', p > 0.985);
      // Jeder Menüpunkt schaut nach, ob er gerade auf Tinte oder Papier liegt
      const M = this.map;
      (w < 700 ? [this.burger] : this.links).forEach((el) => {
        const e = el.getBoundingClientRect(), i = Math.round(((e.left + e.width / 2 - r.left) * s) / M.s) + 3, j = Math.round(((e.top + e.height / 2 - r.top) * s) / M.s) + 3;
        el.style.color = p >= 0.999 || (p > 0.001 && M.val[j * M.W + i] < 0) || this.f > 0.6 ? BONE : INK;
      });
    }

    // 5. Deine Balken als Equalizer
    [this.bl, this.br].forEach((box, side) => {
      const n = w < 700 ? 4 : 5, skip = side ? 0 : box.children.length - n; // am Handy fehlt der äußerste Balken
      for (let i = 0; i < n; i++) {
        const o = side ? i : n - 1 - i, rest = 52 - (o * 36) / n;
        const wave = 0.5 + 0.5 * Math.sin(this.beat * (7 + o * 1.7) + o * 2.1);
        box.children[i + skip].style.height = (rest + this.amp * ((wave * 34 + kick * 26) * (1 - o * 0.1) - 14)).toFixed(1) + 'px';
      }
    });
  }
}

const hero = new Hero();
