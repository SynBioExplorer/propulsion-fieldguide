/* =============================================================
   main.js
   ------------------------------------------------------------
   Constants + math (Kepler, Hohmann, fast-transfer ellipses,
   NEP spiral) + Canvas2D scene rendering + ScrollTrigger wiring
   + Plotly trade-space + stat-readout updates.
   ============================================================= */

(function () {
  'use strict';

  /* -----------------------------------------------------------
     CONSTANTS
     ----------------------------------------------------------- */

  const MU = 4 * Math.PI * Math.PI;          // μ_sun in AU^3 / yr^2
  const DAYS_PER_YEAR = 365.25;

  const EARTH = {
    a: 1.0,           e: 0.0167,
    n: 2 * Math.PI,                          // mean motion in rad/yr
    M0: 0,            omega: 0,
    color: '#4ea1ff', glow: 'rgba(78,161,255,0.45)',
    label: 'Earth',
  };
  const MARS = {
    a: 1.524,         e: 0.0934,
    n: 2 * Math.PI / 1.881,
    M0: -Math.PI / 2, omega: 0.873,          // 50° argument of periapsis (visual)
    color: '#ff6b3d', glow: 'rgba(255,107,61,0.40)',
    label: 'Mars',
  };

  // closed-form transfer ellipses with periapsis at r=1, apoapsis-side hits r=1.524
  const TRANSFERS = {
    hohmann:  { e: 0.207, color: '#9aa6bb', tofDays: 259, label: 'Hohmann' },
    chemical: { e: 0.245, color: '#ffb347', tofDays: 180, label: 'Chemical' },
    ntp:      { e: 0.400, color: '#ff3366', tofDays: 121, label: 'NTP' },
  };

  // engine spec readouts
  const SPECS = {
    hohmann:  { tof: 259, dvDep: 3.6, dvArr: 2.1, dvTot: 5.7 },
    chemical: { isp: 450, ve: 4.41, tw: 80,    tof: 180 },
    ntp:      { isp: 900, ve: 8.83, tw: 0.20,  tof: 120 },
    nep:      { isp: 5000, ve: 49,  tw: 0.001, tof: 200 },
  };

  // speculative tier
  const SPEC = {
    vasimr: { tof: 39 },
    dfd:    { tof: 90 },
    // brachistochrone t = 2 sqrt(d/a) for accel-then-decel; d ≈ 0.7 AU
    // (representative average Earth–Mars transit distance)
    brach: (gFrac) => {
      const d = 0.7 * 1.496e11;               // 0.7 AU in m
      const a = gFrac * 9.81;
      return 2 * Math.sqrt(d / a) / 86400;    // days
    },
  };

  // trade-space data (TOF days, Δv km/s, technology class label)
  const TRADE = [
    { name: 'Hohmann (chem)',       tof: 259, dv: 5.7,  cls: 'chem' },
    { name: 'Chem fast 180 d',      tof: 180, dv: 8.5,  cls: 'chem' },
    { name: 'Chem fast 120 d',      tof: 120, dv: 13.0, cls: 'chem' },
    { name: 'NTP solid 120 d',      tof: 120, dv: 9.0,  cls: 'ntp'  },
    { name: 'NTP solid 100 d',      tof: 100, dv: 11.0, cls: 'ntp'  },
    { name: 'NEP 1 MWe',            tof: 280, dv: 18,   cls: 'nep'  },
    { name: 'NEP 10 MWe',           tof: 160, dv: 28,   cls: 'nep'  },
    { name: 'VASIMR + 200 MWe',     tof: 39,  dv: 55,   cls: 'spec' },
    { name: 'Direct Fusion Drive',  tof: 90,  dv: 75,   cls: 'spec' },
    { name: 'Brachistochrone 0.01g', tof: 24, dv: 120,  cls: 'spec' },
  ];

  const TRADE_COLOR = {
    chem: '#ffb347',
    ntp:  '#ff3366',
    nep:  '#00d4ff',
    spec: '#b388ff',
  };

  /* -----------------------------------------------------------
     MATH
     ----------------------------------------------------------- */

  function keplerE(M, e, tol = 1e-9) {
    let E = e < 0.8 ? M : Math.PI;
    for (let i = 0; i < 10; i++) {
      const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= dE;
      if (Math.abs(dE) < tol) break;
    }
    return E;
  }

  function planetPos(tYears, p) {
    const M = p.M0 + p.n * tYears;
    const E = keplerE(M, p.e);
    const xo = p.a * (Math.cos(E) - p.e);
    const yo = p.a * Math.sqrt(1 - p.e * p.e) * Math.sin(E);
    const cw = Math.cos(p.omega), sw = Math.sin(p.omega);
    return { x: xo * cw - yo * sw, y: xo * sw + yo * cw };
  }

  /**
   * Position along a transfer ellipse with periapsis at r=1, apoapsis-side
   * touching r=1.524, parameterized by progress in [0,1] mapped onto mean anomaly.
   */
  function transferPos(progress, e) {
    const a = 1 / (1 - e);
    let cosThetaMax = ((1 + e) / 1.524 - 1) / e;
    cosThetaMax = Math.max(-1, Math.min(1, cosThetaMax));
    const thetaMax = Math.acos(cosThetaMax);
    const Emax = 2 * Math.atan2(
      Math.sqrt(1 - e) * Math.sin(thetaMax / 2),
      Math.sqrt(1 + e) * Math.cos(thetaMax / 2),
    );
    const Mmax = Emax - e * Math.sin(Emax);
    const M = progress * Mmax;
    const E = keplerE(M, e);
    const theta = 2 * Math.atan2(
      Math.sqrt(1 + e) * Math.sin(E / 2),
      Math.sqrt(1 - e) * Math.cos(E / 2),
    );
    const r = a * (1 - e * Math.cos(E));
    return { x: r * Math.cos(theta), y: r * Math.sin(theta), r, theta };
  }

  function buildTransferTrace(e, samples = 220) {
    const arr = new Array(samples + 1);
    for (let i = 0; i <= samples; i++) {
      arr[i] = transferPos(i / samples, e);
    }
    return arr;
  }

  /**
   * NEP-style continuous-thrust spiral from r=rStart to r=rEnd over `revs` revolutions.
   * (Schematic — heliocentric phase of a real NEP transfer is less dramatic;
   * we exaggerate revolutions for legibility.)
   */
  function buildSpiral(revs = 3.5, rStart = 1, rEnd = 1.524, samples = 1100) {
    const pts = new Array(samples + 1);
    for (let i = 0; i <= samples; i++) {
      const f = i / samples;
      const r = rStart + (rEnd - rStart) * f;
      const theta = revs * 2 * Math.PI * f;
      pts[i] = { x: r * Math.cos(theta), y: r * Math.sin(theta) };
    }
    return pts;
  }

  /* -----------------------------------------------------------
     STARFIELD (deterministic)
     ----------------------------------------------------------- */
  function lcg(seed) {
    let s = seed;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return (s & 0xffffff) / 0x1000000;
    };
  }
  function makeStars(count, seed) {
    const r = lcg(seed);
    const stars = new Array(count);
    for (let i = 0; i < count; i++) {
      stars[i] = {
        fx: r(), fy: r(),
        size: r() * 1.3 + 0.3,
        alpha: r() * 0.55 + 0.18,
      };
    }
    return stars;
  }
  const STARS_HERO = makeStars(260, 42);
  const STARS_SECTION = makeStars(120, 81);

  /* -----------------------------------------------------------
     CANVAS — setup + drawing primitives
     ----------------------------------------------------------- */

  function attachCanvas(canvas) {
    const ctx = canvas.getContext('2d');
    let dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    function resize() {
      dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(2, Math.round(rect.width));
      const h = Math.max(2, Math.round(rect.height));
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    return {
      canvas, ctx, resize,
      get w() { return canvas.clientWidth; },
      get h() { return canvas.clientHeight; },
    };
  }

  function clear(ctx, w, h) {
    ctx.clearRect(0, 0, w, h);
  }

  function drawStars(ctx, w, h, stars) {
    ctx.save();
    for (const s of stars) {
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = '#e8eef8';
      ctx.fillRect(s.fx * w, s.fy * h, s.size, s.size);
    }
    ctx.restore();
  }

  function drawSun(ctx, cx, cy) {
    const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, 28);
    grd.addColorStop(0, 'rgba(255,240,200,1)');
    grd.addColorStop(0.4, 'rgba(255,200,120,0.55)');
    grd.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, 2 * Math.PI);
    ctx.fill();

    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(cx, cy, 4.2, 0, 2 * Math.PI);
    ctx.fill();
  }

  function drawOrbitCircle(ctx, cx, cy, rPx, color, dashed = false) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    if (dashed) ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, rPx, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlanet(ctx, x, y, p, scalePx, opts = {}) {
    const radius = opts.radius || 5;
    const haloRadius = radius * 4;
    // halo
    const grd = ctx.createRadialGradient(x, y, 0, x, y, haloRadius);
    grd.addColorStop(0, p.glow);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(x, y, haloRadius, 0, 2 * Math.PI);
    ctx.fill();
    // body
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
    // label
    if (opts.label) {
      ctx.fillStyle = '#c4cee0';
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(p.label, x + radius + 8, y + 4);
    }
  }

  /**
   * Draw a partial transfer ellipse trace from progress 0 to drawTo (0..1).
   * The ellipse is in the "transfer frame" with periapsis at +x (Earth side).
   * `frame` rotates that frame and `scalePx` scales AU to pixels.
   */
  function drawTransferTrace(ctx, cx, cy, e, drawTo, scalePx, color, frameAngle = 0, opts = {}) {
    if (drawTo <= 0) return;
    const samples = opts.samples || 220;
    const last = Math.max(1, Math.floor(samples * drawTo));
    const cw = Math.cos(frameAngle), sw = Math.sin(frameAngle);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = opts.lineWidth || 1.6;
    ctx.lineCap = 'round';
    ctx.shadowColor = color;
    ctx.shadowBlur = opts.shadow || 6;
    ctx.beginPath();
    for (let i = 0; i <= last; i++) {
      const f = i / samples;
      const p = transferPos(f, e);
      const x = cx + (p.x * cw - p.y * sw) * scalePx;
      const y = cy - (p.x * sw + p.y * cw) * scalePx;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawShipOnTransfer(ctx, cx, cy, e, progress, scalePx, color, frameAngle = 0) {
    const cw = Math.cos(frameAngle), sw = Math.sin(frameAngle);
    const p = transferPos(progress, e);
    const x = cx + (p.x * cw - p.y * sw) * scalePx;
    const y = cy - (p.x * sw + p.y * cw) * scalePx;
    // small halo
    const grd = ctx.createRadialGradient(x, y, 0, x, y, 14);
    grd.addColorStop(0, color);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }

  function drawSpiralTrace(ctx, cx, cy, points, drawTo, scalePx, color) {
    if (drawTo <= 0) return;
    const last = Math.max(1, Math.floor(points.length * drawTo));
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < last; i++) {
      const p = points[i];
      const x = cx + p.x * scalePx;
      const y = cy - p.y * scalePx;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // ship at the head
    if (last < points.length) {
      const head = points[last - 1];
      const hx = cx + head.x * scalePx;
      const hy = cy - head.y * scalePx;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(hx, hy, 3, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDvArrow(ctx, x, y, dx, dy, color, label, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    const ex = x + dx, ey = y + dy;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    // arrowhead
    const ang = Math.atan2(dy, dx);
    const ah = 6;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - ah * Math.cos(ang - Math.PI / 7), ey - ah * Math.sin(ang - Math.PI / 7));
    ctx.lineTo(ex - ah * Math.cos(ang + Math.PI / 7), ey - ah * Math.sin(ang + Math.PI / 7));
    ctx.closePath();
    ctx.fill();
    if (label) {
      ctx.fillStyle = color;
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, ex + Math.cos(ang) * 14, ey + Math.sin(ang) * 14);
    }
    ctx.restore();
  }

  /* -----------------------------------------------------------
     SCALE — pick AU→px scale based on canvas size
     ----------------------------------------------------------- */
  function pickScale(w, h, headroom = 0.42) {
    // Mars orbit radius is 1.524 AU; reserve `headroom` of min(w,h)/2 for it.
    return Math.min(w, h) * headroom / 1.524;
  }

  /* -----------------------------------------------------------
     SCENE RENDERERS
     ----------------------------------------------------------- */

  // §0 HERO — heliocentric system with synodic motion
  function renderHero(env, progress) {
    const { ctx, w, h } = env;
    const cx = w / 2, cy = h / 2;
    const scale = pickScale(w, h, 0.42);
    clear(ctx, w, h);
    drawStars(ctx, w, h, STARS_HERO);

    const t = progress * 2.135;          // years; one synodic period
    const eP = planetPos(t, EARTH);
    const mP = planetPos(t, MARS);

    // orbits
    drawOrbitCircle(ctx, cx, cy, EARTH.a * scale, 'rgba(78,161,255,0.30)');
    drawOrbitCircle(ctx, cx, cy, MARS.a * scale,  'rgba(255,107,61,0.30)');

    // sight-line connecting Earth ↔ Mars
    ctx.save();
    ctx.strokeStyle = 'rgba(232,238,248,0.18)';
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(cx + eP.x * scale, cy - eP.y * scale);
    ctx.lineTo(cx + mP.x * scale, cy - mP.y * scale);
    ctx.stroke();
    ctx.restore();

    drawSun(ctx, cx, cy);

    // earth + mars
    drawPlanet(ctx, cx + eP.x * scale, cy - eP.y * scale, EARTH, scale, { radius: 5, label: 'Earth' });
    drawPlanet(ctx, cx + mP.x * scale, cy - mP.y * scale, MARS,  scale, { radius: 4, label: 'Mars' });
  }

  // §1 HOHMANN — Hohmann transfer ellipse + ship + Δv arrows
  function renderHohmann(env, progress) {
    const { ctx, w, h } = env;
    const cx = w / 2, cy = h / 2;
    const scale = pickScale(w, h, 0.42);
    clear(ctx, w, h);
    drawStars(ctx, w, h, STARS_SECTION);

    drawOrbitCircle(ctx, cx, cy, EARTH.a * scale, 'rgba(78,161,255,0.28)');
    drawOrbitCircle(ctx, cx, cy, MARS.a * scale,  'rgba(255,107,61,0.28)');
    drawSun(ctx, cx, cy);

    // Phase 1: trace ellipse  (0 -> 0.5)
    // Phase 2: ship moves     (0.0 -> 1.0)
    // Phase 3: Δv arrows      (0.66 -> 1.0)

    const traceTo = Math.min(1, progress / 0.55);
    const shipP   = Math.min(1, Math.max(0, (progress - 0.10)) / 0.85);
    const arrowAlpha = Math.max(0, Math.min(1, (progress - 0.66) / 0.20));

    const e = TRANSFERS.hohmann.e;

    drawTransferTrace(ctx, cx, cy, e, traceTo, scale, 'rgba(232,238,248,0.55)', 0, { lineWidth: 1.5, shadow: 4 });

    // Earth fixed at (1, 0)
    drawPlanet(ctx, cx + scale, cy, EARTH, scale, { radius: 5, label: 'Earth' });
    // Mars at the apoapsis (-1.524, 0)
    drawPlanet(ctx, cx - 1.524 * scale, cy, MARS, scale, { radius: 4, label: 'Mars' });

    if (shipP > 0.001 && progress > 0.10) {
      drawShipOnTransfer(ctx, cx, cy, e, shipP, scale, '#e8eef8');
    }

    if (arrowAlpha > 0) {
      // Departure Δv at Earth (+x), pointing prograde (+y)
      drawDvArrow(ctx, cx + scale + 8, cy, 0, -38, '#4ea1ff', '+3.6 km/s', arrowAlpha);
      // Arrival Δv at Mars (-x), pointing prograde at apoapsis (-y for clockwise→retrograde from sun frame)
      drawDvArrow(ctx, cx - 1.524 * scale - 8, cy, 0, +38, '#ff6b3d', '+2.1 km/s', arrowAlpha);
    }
  }

  // §2/§3 fast ballistic transfer
  function renderFastTransfer(env, progress, transferKey) {
    const { ctx, w, h } = env;
    const cx = w / 2, cy = h / 2;
    const scale = pickScale(w, h, 0.42);
    clear(ctx, w, h);
    drawStars(ctx, w, h, STARS_SECTION);

    drawOrbitCircle(ctx, cx, cy, EARTH.a * scale, 'rgba(78,161,255,0.22)');
    drawOrbitCircle(ctx, cx, cy, MARS.a * scale,  'rgba(255,107,61,0.22)');

    // also draw Hohmann reference faintly for comparison
    drawTransferTrace(ctx, cx, cy, TRANSFERS.hohmann.e, 1, scale, 'rgba(232,238,248,0.10)', 0, { lineWidth: 1, shadow: 0 });

    drawSun(ctx, cx, cy);

    const T = TRANSFERS[transferKey];
    const traceTo = Math.min(1, progress / 0.55);
    const shipP   = Math.min(1, Math.max(0, (progress - 0.05)) / 0.92);

    drawTransferTrace(ctx, cx, cy, T.e, traceTo, scale, T.color, 0, { lineWidth: 1.8, shadow: 8 });

    // Earth at perihelion (+x)
    drawPlanet(ctx, cx + scale, cy, EARTH, scale, { radius: 5, label: 'Earth' });
    // Mars at the actual end of the transfer (so the ship lands "on" Mars)
    const endP = transferPos(1, T.e);
    drawPlanet(ctx, cx + endP.x * scale, cy - endP.y * scale, MARS, scale, { radius: 4, label: 'Mars' });

    if (shipP > 0.001 && progress > 0.05) {
      drawShipOnTransfer(ctx, cx, cy, T.e, shipP, scale, T.color);
    }
  }

  // §4 NEP spiral
  const SPIRAL_PTS = buildSpiral(3.5, 1, 1.524, 1100);
  function renderNEP(env, progress) {
    const { ctx, w, h } = env;
    const cx = w / 2, cy = h / 2;
    const scale = pickScale(w, h, 0.40);
    clear(ctx, w, h);
    drawStars(ctx, w, h, STARS_SECTION);

    drawOrbitCircle(ctx, cx, cy, EARTH.a * scale, 'rgba(78,161,255,0.22)');
    drawOrbitCircle(ctx, cx, cy, MARS.a * scale,  'rgba(255,107,61,0.22)');
    drawSun(ctx, cx, cy);

    const traceTo = Math.min(1, Math.max(0, progress));
    drawSpiralTrace(ctx, cx, cy, SPIRAL_PTS, traceTo, scale, '#00d4ff');

    drawPlanet(ctx, cx + scale, cy, EARTH, scale, { radius: 5, label: 'Earth' });
    const endPt = SPIRAL_PTS[SPIRAL_PTS.length - 1];
    drawPlanet(ctx, cx + endPt.x * scale, cy - endPt.y * scale, MARS, scale, { radius: 4, label: 'Mars' });
  }

  // §5 SPECULATIVE — three near-direct trajectories
  function renderSpeculative(env, progress) {
    const { ctx, w, h } = env;
    const cx = w / 2, cy = h / 2;
    const scale = pickScale(w, h, 0.36);
    clear(ctx, w, h);
    drawStars(ctx, w, h, STARS_HERO);

    drawOrbitCircle(ctx, cx, cy, EARTH.a * scale, 'rgba(78,161,255,0.18)');
    drawOrbitCircle(ctx, cx, cy, MARS.a * scale,  'rgba(255,107,61,0.18)');
    drawSun(ctx, cx, cy);

    // Three near-direct lines from Earth (+x) curving toward different Mars angles,
    // each appearing at staggered scroll fractions.
    const targets = [
      { angle:  0.55, color: '#b388ff', start: 0.00, end: 0.35, label: 'VASIMR · 39 d' }, // shortest, gentlest curve
      { angle:  0.95, color: '#ff7af0', start: 0.30, end: 0.65, label: 'DFD · 90 d' },
      { angle:  1.45, color: '#7af0ff', start: 0.55, end: 0.92, label: 'Brachistochrone · 24 d' },
    ];

    drawPlanet(ctx, cx + scale, cy, EARTH, scale, { radius: 5, label: 'Earth' });

    for (const t of targets) {
      const seg = clamp((progress - t.start) / Math.max(0.0001, t.end - t.start), 0, 1);
      if (seg <= 0) continue;
      const xEnd = cx + Math.cos(t.angle) * 1.524 * scale;
      const yEnd = cy - Math.sin(t.angle) * 1.524 * scale;
      const xStart = cx + scale, yStart = cy;
      // gentle quadratic curve via control point biased outward
      const cxBez = (xStart + xEnd) / 2 + Math.cos(t.angle / 2) * 60;
      const cyBez = (yStart + yEnd) / 2 - Math.sin(t.angle / 2) * 60;

      // bezier interpolation for partial curve
      const samples = 80;
      const last = Math.max(1, Math.floor(samples * seg));
      ctx.save();
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.shadowColor = t.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      for (let i = 0; i <= last; i++) {
        const u = i / samples;
        const x = (1 - u) * (1 - u) * xStart + 2 * (1 - u) * u * cxBez + u * u * xEnd;
        const y = (1 - u) * (1 - u) * yStart + 2 * (1 - u) * u * cyBez + u * u * yEnd;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // mars marker at the destination of this trajectory once it completes
      if (seg >= 1) {
        drawPlanet(ctx, xEnd, yEnd, MARS, scale, { radius: 4 });
      }

      // ship at head
      if (seg < 1) {
        const u = seg;
        const x = (1 - u) * (1 - u) * xStart + 2 * (1 - u) * u * cxBez + u * u * xEnd;
        const y = (1 - u) * (1 - u) * yStart + 2 * (1 - u) * u * cyBez + u * u * yEnd;
        ctx.save();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, 2 * Math.PI);
        ctx.fill();
        ctx.restore();
      }

      // label near the line midpoint
      ctx.save();
      ctx.fillStyle = t.color;
      ctx.globalAlpha = Math.min(1, seg * 1.5);
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      const lblU = 0.6;
      const lx = (1 - lblU) * (1 - lblU) * xStart + 2 * (1 - lblU) * lblU * cxBez + lblU * lblU * xEnd;
      const ly = (1 - lblU) * (1 - lblU) * yStart + 2 * (1 - lblU) * lblU * cyBez + lblU * lblU * yEnd;
      ctx.fillText(t.label, lx + 8, ly - 6);
      ctx.restore();
    }
  }

  /* -----------------------------------------------------------
     READOUT helpers
     ----------------------------------------------------------- */
  const READOUTS = new Map();

  function getReadout(key) {
    if (!READOUTS.has(key)) {
      const el = document.querySelector(`[data-readout="${key}"]`);
      READOUTS.set(key, el || null);
    }
    return READOUTS.get(key);
  }

  function setReadout(key, value, decimals = 0) {
    const el = getReadout(key);
    if (!el) return;
    let str;
    if (!isFinite(value)) {
      str = '∞';
    } else if (decimals === 0) {
      str = Math.round(value).toLocaleString();
    } else {
      str = value.toFixed(decimals);
    }
    if (el.textContent !== str) el.textContent = str;
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function snap(v, step) { return Math.round(v / step) * step; }

  /* -----------------------------------------------------------
     PLOTLY trade-space
     ----------------------------------------------------------- */
  let tradespaceMounted = false;

  function buildTradespace() {
    if (tradespaceMounted || typeof Plotly === 'undefined') return;
    const el = document.getElementById('tradespace-figure');
    if (!el) return;

    // group by class
    const classes = ['chem', 'ntp', 'nep', 'spec'];
    const labels = { chem: 'Chemical', ntp: 'Nuclear Thermal', nep: 'Nuclear Electric', spec: 'Speculative' };
    const traces = classes.map(cls => {
      const subset = TRADE.filter(d => d.cls === cls);
      return {
        type: 'scatter',
        mode: 'markers+text',
        name: labels[cls],
        x: subset.map(d => d.tof),
        y: subset.map(d => d.dv),
        text: subset.map(d => d.name),
        textposition: 'top center',
        textfont: {
          family: 'JetBrains Mono, monospace',
          size: 10,
          color: '#c4cee0',
        },
        marker: {
          size: 14,
          color: TRADE_COLOR[cls],
          opacity: 0.85,
          line: { color: '#0c111c', width: 1.5 },
        },
        hovertemplate: '<b>%{text}</b><br>TOF&nbsp;&nbsp; %{x} d<br>Δv&nbsp;&nbsp;&nbsp;&nbsp; %{y} km/s<extra></extra>',
      };
    });

    // Pareto front: sort by TOF ascending, keep points whose Δv is the new minimum.
    // (A point dominates if it has both lower TOF AND lower Δv.)
    const sortedByTof = TRADE.slice().sort((a, b) => a.tof - b.tof);
    const pareto = [];
    let bestDv = Infinity;
    for (let i = sortedByTof.length - 1; i >= 0; i--) {
      if (sortedByTof[i].dv < bestDv) {
        pareto.unshift(sortedByTof[i]);
        bestDv = sortedByTof[i].dv;
      }
    }
    traces.push({
      type: 'scatter',
      mode: 'lines',
      name: 'Pareto front',
      x: pareto.map(d => d.tof),
      y: pareto.map(d => d.dv),
      line: {
        color: 'rgba(232, 238, 248, 0.55)',
        width: 1.6,
        dash: 'dot',
        shape: 'spline',
        smoothing: 1.0,
      },
      hoverinfo: 'skip',
      showlegend: false,
      visible: false,
    });

    // Initial visibility: class traces hidden from the plot but present in the legend
    // so users can see the lattice before scroll reveals each class.
    for (let i = 0; i < traces.length - 1; i++) {
      traces[i].visible = 'legendonly';
    }

    const layout = {
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor:  'rgba(0,0,0,0)',
      margin: { l: 72, r: 30, t: 50, b: 60 },
      font: { family: 'Inter, sans-serif', color: '#c4cee0', size: 12 },
      xaxis: {
        title: { text: 'Time of flight  ·  days (log)', font: { size: 12 } },
        type: 'log',
        autorange: false,
        range: [Math.log10(15), Math.log10(400)],
        gridcolor: 'rgba(232,238,248,0.07)',
        zerolinecolor: 'rgba(232,238,248,0.10)',
        linecolor:    'rgba(232,238,248,0.22)',
        tickcolor:    'rgba(232,238,248,0.28)',
        tickfont: { family: 'JetBrains Mono, monospace', size: 10 },
      },
      yaxis: {
        title: { text: 'Total Δv  ·  km/s (log)', font: { size: 12 } },
        type: 'log',
        autorange: false,
        range: [Math.log10(4), Math.log10(180)],
        gridcolor: 'rgba(232,238,248,0.07)',
        zerolinecolor: 'rgba(232,238,248,0.10)',
        linecolor:    'rgba(232,238,248,0.22)',
        tickcolor:    'rgba(232,238,248,0.28)',
        tickfont: { family: 'JetBrains Mono, monospace', size: 10 },
      },
      showlegend: true,
      legend: {
        orientation: 'h',
        x: 0,  xanchor: 'left',
        y: 1.08, yanchor: 'bottom',
        bgcolor: 'rgba(0,0,0,0)',
        font: { family: 'JetBrains Mono, monospace', size: 11, color: '#c4cee0' },
      },
      hoverlabel: {
        bgcolor: '#0c111c',
        bordercolor: 'rgba(232,238,248,0.25)',
        font: { family: 'JetBrains Mono, monospace', color: '#e8eef8', size: 11 },
      },
    };

    const config = { displayModeBar: false, responsive: true };
    Plotly.newPlot(el, traces, layout, config);
    tradespaceMounted = true;
  }

  /* -----------------------------------------------------------
     SCROLLTRIGGER WIRING
     ----------------------------------------------------------- */
  function init() {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasGsap = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';

    /* mount engines */
    if (window.PropulsionEngines) {
      window.PropulsionEngines.mount('engine-chemical', 'chemical');
      window.PropulsionEngines.mount('engine-ntp',      'ntp');
      window.PropulsionEngines.mount('engine-nep',      'nep');
    }

    /* attach canvases */
    const canvases = {};
    document.querySelectorAll('[data-scene-canvas]').forEach(c => {
      canvases[c.dataset.sceneCanvas] = attachCanvas(c);
    });

    /* fixed initial readouts (so reduced-motion path shows real values) */
    if (reduced) {
      // bake all readouts to their final values
      setReadout('hero-time', 779.94, 2);
      setReadout('hohmann-tof', 259);
      setReadout('hohmann-dv-dep', 3.6, 1);
      setReadout('hohmann-dv-arr', 2.1, 1);
      setReadout('hohmann-dv-tot', 5.7, 1);
      setReadout('chem-isp', 450);
      setReadout('chem-ve', 4.41, 2);
      setReadout('chem-tw', 80);
      setReadout('chem-tof', 180);
      setReadout('ntp-isp', 900);
      setReadout('ntp-ve', 8.83, 2);
      setReadout('ntp-tw', 0.20, 2);
      setReadout('ntp-tof', 120);
      setReadout('nep-isp', 5000);
      setReadout('nep-ve', 49);
      setReadout('nep-tw', 0.001, 3);
      setReadout('nep-tof', 200);
      setReadout('spec-vasimr', 39);
      setReadout('spec-dfd', 90);
      setReadout('brach-low', 76);
      setReadout('brach-mid', 24);
      setReadout('brach-high', 8);
      // render every canvas at progress=1 (full state)
      const renderOnce = () => {
        if (canvases.hero)         renderHero(canvases.hero, 1);
        if (canvases.hohmann)      renderHohmann(canvases.hohmann, 1);
        if (canvases.chemical)     renderFastTransfer(canvases.chemical, 1, 'chemical');
        if (canvases.ntp)          renderFastTransfer(canvases.ntp, 1, 'ntp');
        if (canvases.nep)          renderNEP(canvases.nep, 1);
        if (canvases.speculative)  renderSpeculative(canvases.speculative, 1);
      };
      renderOnce();
      window.addEventListener('resize', () => {
        Object.values(canvases).forEach(env => env.resize());
        renderOnce();
      });
      buildTradespace();
      return;
    }

    if (!hasGsap) {
      console.warn('[main] GSAP/ScrollTrigger not available; falling back to static render.');
      // fallback: render everything fully
      Object.entries({
        hero: () => renderHero(canvases.hero, 1),
        hohmann: () => renderHohmann(canvases.hohmann, 1),
        chemical: () => renderFastTransfer(canvases.chemical, 1, 'chemical'),
        ntp: () => renderFastTransfer(canvases.ntp, 1, 'ntp'),
        nep: () => renderNEP(canvases.nep, 1),
        speculative: () => renderSpeculative(canvases.speculative, 1),
      }).forEach(([k, fn]) => { if (canvases[k]) fn(); });
      return;
    }

    /* register plugin and tune */
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ limitCallbacks: true, syncInterval: 40 });

    /* ---------- §0  HERO ---------- */
    if (canvases.hero) {
      ScrollTrigger.create({
        trigger: '#hero',
        start: 'top top',
        end: 'bottom top',
        pin: '#hero .pin-stage',
        scrub: 0.6,
        invalidateOnRefresh: true,
        anticipatePin: 1,
        onUpdate(self) {
          const p = self.progress;
          renderHero(canvases.hero, p);
          setReadout('hero-time', p * 779.94, 1);
        },
        onRefresh: () => {
          canvases.hero.resize();
          renderHero(canvases.hero, 0);
        },
      });
    }

    /* ---------- §1  HOHMANN ---------- */
    if (canvases.hohmann) {
      ScrollTrigger.create({
        trigger: '#hohmann',
        start: 'top top',
        end: 'bottom bottom',
        pin: '#hohmann .pin-stage',
        scrub: 0.6,
        invalidateOnRefresh: true,
        anticipatePin: 1,
        onUpdate(self) {
          const p = self.progress;
          renderHohmann(canvases.hohmann, p);
          // TOF ticks during the ship-glide phase (10% → 95%)
          const tofProg = clamp((p - 0.10) / 0.85, 0, 1);
          setReadout('hohmann-tof', tofProg * 259);
          // Δv arrows revealed late
          const dvProg = clamp((p - 0.66) / 0.30, 0, 1);
          setReadout('hohmann-dv-dep', dvProg * 3.6, 1);
          setReadout('hohmann-dv-arr', dvProg * 2.1, 1);
          setReadout('hohmann-dv-tot', dvProg * 5.7, 1);
        },
        onRefresh: () => {
          canvases.hohmann.resize();
          renderHohmann(canvases.hohmann, 0);
        },
      });
    }

    /* ---------- §2  CHEMICAL ---------- */
    if (canvases.chemical) {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: '#chemical',
          start: 'top top',
          end: 'bottom bottom',
          pin: '#chemical .pin-stage',
          scrub: 0.8,
          invalidateOnRefresh: true,
          anticipatePin: 1,
          onUpdate(self) {
            const p = self.progress;
            renderFastTransfer(canvases.chemical, p, 'chemical');
            setReadout('chem-isp', p * 450);
            setReadout('chem-ve',  p * 4.41, 2);
            setReadout('chem-tw',  p * 80);
            setReadout('chem-tof', p * 180);
          },
          onRefresh: () => {
            canvases.chemical.resize();
            renderFastTransfer(canvases.chemical, 0, 'chemical');
          },
        },
      });
      window.PropulsionEngines.buildTimeline(tl, 'chemical');
    }

    /* ---------- §3  NTP ---------- */
    if (canvases.ntp) {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: '#ntp',
          start: 'top top',
          end: 'bottom bottom',
          pin: '#ntp .pin-stage',
          scrub: 0.8,
          invalidateOnRefresh: true,
          anticipatePin: 1,
          onUpdate(self) {
            const p = self.progress;
            renderFastTransfer(canvases.ntp, p, 'ntp');
            setReadout('ntp-isp', p * 900);
            setReadout('ntp-ve',  p * 8.83, 2);
            setReadout('ntp-tw',  p * 0.20, 2);
            setReadout('ntp-tof', p * 120);
          },
          onRefresh: () => {
            canvases.ntp.resize();
            renderFastTransfer(canvases.ntp, 0, 'ntp');
          },
        },
      });
      window.PropulsionEngines.buildTimeline(tl, 'ntp');
    }

    /* ---------- §4  NEP ---------- */
    if (canvases.nep) {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: '#nep',
          start: 'top top',
          end: 'bottom bottom',
          pin: '#nep .pin-stage',
          scrub: 0.8,
          invalidateOnRefresh: true,
          anticipatePin: 1,
          onUpdate(self) {
            const p = self.progress;
            renderNEP(canvases.nep, p);
            setReadout('nep-isp', p * 5000);
            setReadout('nep-ve',  p * 49);
            setReadout('nep-tw',  p * 0.001, 3);
            setReadout('nep-tof', p * 200);
          },
          onRefresh: () => {
            canvases.nep.resize();
            renderNEP(canvases.nep, 0);
          },
        },
      });
      window.PropulsionEngines.buildTimeline(tl, 'nep');
    }

    /* ---------- §5  SPECULATIVE ---------- */
    if (canvases.speculative) {
      ScrollTrigger.create({
        trigger: '#speculative',
        start: 'top top',
        end: 'bottom bottom',
        pin: '#speculative .pin-stage',
        scrub: 0.8,
        invalidateOnRefresh: true,
        anticipatePin: 1,
        onUpdate(self) {
          const p = self.progress;
          renderSpeculative(canvases.speculative, p);
          // sequence VASIMR (0–.35), DFD (.30–.65), Brach (.55–.92)
          setReadout('spec-vasimr', clamp((p - 0.00) / 0.35, 0, 1) * 39);
          setReadout('spec-dfd',    clamp((p - 0.30) / 0.35, 0, 1) * 90);
          // brachistochrone three values appear together at the end
          const bp = clamp((p - 0.55) / 0.40, 0, 1);
          setReadout('brach-low',  bp * SPEC.brach(0.001));
          setReadout('brach-mid',  bp * SPEC.brach(0.010));
          setReadout('brach-high', bp * SPEC.brach(0.100));
        },
        onRefresh: () => {
          canvases.speculative.resize();
          renderSpeculative(canvases.speculative, 0);
        },
      });
    }

    /* ---------- §6  TRADE-SPACE ---------- */
    ScrollTrigger.create({
      trigger: '#tradespace',
      start: 'top 80%',
      onEnter: buildTradespace,
      onRefresh: () => { /* no-op */ },
    });

    ScrollTrigger.create({
      trigger: '#tradespace',
      start: 'top top',
      end: 'bottom bottom',
      pin: '#tradespace .pin-stage',
      scrub: 0.8,
      invalidateOnRefresh: true,
      anticipatePin: 1,
      onUpdate(self) {
        // sequentially reveal points
        if (!tradespaceMounted) return;
        const el = document.getElementById('tradespace-figure');
        if (!el || !el.data) return;
        const totalGroups = el.data.length - 1;     // exclude the pareto line trace
        const visibleGroups = Math.ceil(self.progress * totalGroups);
        const visible = el.data.map((_, i) =>
          i === el.data.length - 1
            ? self.progress > 0.95   // pareto envelope appears at the end
            : i < visibleGroups,
        );
        // Plotly.restyle expects array-of-arrays for per-trace
        try {
          Plotly.restyle(el, { visible: visible.map(v => v ? true : 'legendonly') });
        } catch (err) { /* ignore restyle races during init */ }
      },
    });

    /* ---------- progress bar ---------- */
    const bar = document.querySelector('.topnav-progress-bar');
    if (bar) {
      ScrollTrigger.create({
        trigger: 'body',
        start: 'top top',
        end: 'bottom bottom',
        onUpdate(self) {
          bar.style.width = (self.progress * 100).toFixed(1) + '%';
        },
      });
    }

    /* ---------- resize debounce ---------- */
    let raf = 0;
    window.addEventListener('resize', () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        Object.values(canvases).forEach(env => env.resize());
        ScrollTrigger.refresh();
      });
    });

    /* ---------- prime initial render ---------- */
    requestAnimationFrame(() => {
      Object.values(canvases).forEach(env => env.resize());
      if (canvases.hero)        renderHero(canvases.hero, 0);
      if (canvases.hohmann)     renderHohmann(canvases.hohmann, 0);
      if (canvases.chemical)    renderFastTransfer(canvases.chemical, 0, 'chemical');
      if (canvases.ntp)         renderFastTransfer(canvases.ntp, 0, 'ntp');
      if (canvases.nep)         renderNEP(canvases.nep, 0);
      if (canvases.speculative) renderSpeculative(canvases.speculative, 0);
      ScrollTrigger.refresh();
    });
  }

  /* -----------------------------------------------------------
     BOOT
     ----------------------------------------------------------- */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

})();
