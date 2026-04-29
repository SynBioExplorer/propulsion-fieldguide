/* =============================================================
   engines.js
   ------------------------------------------------------------
   Inline SVG cross-sections for three propulsion classes plus
   GSAP timeline builders that the main scene wiring scrubs on
   scroll.  Patent-figure aesthetic: cool-grey strokes, one
   accent colour per class, numbered leader-lines, no fill
   except for the active "process" graphics that animate.
   ============================================================= */

(function (global) {
  'use strict';

  /* -----------------------------------------------------------
     SVG helpers
     ----------------------------------------------------------- */
  const NS = 'http://www.w3.org/2000/svg';

  // A reusable arrow-head marker, tucked into <defs>
  const SHARED_DEFS = `
    <defs>
      <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5"
              markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M0,0 L10,5 L0,10 Z" fill="currentColor"/>
      </marker>

      <radialGradient id="glow-chem" cx="50%" cy="55%" r="60%">
        <stop offset="0%"  stop-color="#fff5cc" stop-opacity="1"/>
        <stop offset="35%" stop-color="#ffb347" stop-opacity="0.95"/>
        <stop offset="75%" stop-color="#ff6b1f" stop-opacity="0.55"/>
        <stop offset="100%" stop-color="#ff3a00" stop-opacity="0"/>
      </radialGradient>

      <radialGradient id="glow-ntp" cx="50%" cy="50%" r="60%">
        <stop offset="0%"  stop-color="#ffffff" stop-opacity="1"/>
        <stop offset="30%" stop-color="#ffd6e2" stop-opacity="0.9"/>
        <stop offset="65%" stop-color="#ff3366" stop-opacity="0.7"/>
        <stop offset="100%" stop-color="#7a0024" stop-opacity="0"/>
      </radialGradient>

      <linearGradient id="plasma-nep" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%"  stop-color="#00d4ff" stop-opacity="0"/>
        <stop offset="35%" stop-color="#00d4ff" stop-opacity="0.95"/>
        <stop offset="70%" stop-color="#7af0ff" stop-opacity="0.85"/>
        <stop offset="100%" stop-color="#00d4ff" stop-opacity="0"/>
      </linearGradient>

      <linearGradient id="plume-chem" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%"  stop-color="#fff5cc" stop-opacity="0.95"/>
        <stop offset="40%" stop-color="#ffb347" stop-opacity="0.7"/>
        <stop offset="100%" stop-color="#ff6b1f" stop-opacity="0"/>
      </linearGradient>

      <linearGradient id="plume-ntp" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%"  stop-color="#fff" stop-opacity="0.95"/>
        <stop offset="40%" stop-color="#ff8aae" stop-opacity="0.75"/>
        <stop offset="100%" stop-color="#ff3366" stop-opacity="0"/>
      </linearGradient>

      <filter id="soft-glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="6" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>

      <pattern id="lattice-ntp" width="22" height="22" patternUnits="userSpaceOnUse">
        <circle cx="11" cy="11" r="2.4" fill="rgba(255,255,255,0.18)"/>
        <rect x="0" y="0" width="22" height="22" fill="none" stroke="rgba(255,255,255,0.06)"/>
      </pattern>
    </defs>
  `;

  /* baseline stroke styles applied to most line-work */
  const STROKE = {
    thin:    'stroke="#9aa6bb" stroke-width="1" fill="none" vector-effect="non-scaling-stroke"',
    med:     'stroke="#c4cee0" stroke-width="1.4" fill="none" vector-effect="non-scaling-stroke"',
    bold:    'stroke="#e8eef8" stroke-width="2" fill="none" vector-effect="non-scaling-stroke"',
    accent:  (c) => `stroke="${c}" stroke-width="1.6" fill="none" vector-effect="non-scaling-stroke"`,
    dashed:  'stroke="#5b6577" stroke-width="0.8" fill="none" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"',
  };

  /* -----------------------------------------------------------
     CHEMICAL — LH2/LOX upper-stage (RL10 / RS-25 inspired)
     ----------------------------------------------------------- */
  const SVG_CHEMICAL = `
  <svg viewBox="0 0 1200 800" xmlns="${NS}" preserveAspectRatio="xMidYMid meet" role="img"
       aria-label="LH2/LOX bell-nozzle engine cross section">
    ${SHARED_DEFS}

    <!-- centerline -->
    <line x1="600" y1="40" x2="600" y2="780" ${STROKE.dashed}/>

    <!-- ============ propellant tanks ============ -->
    <g id="chem-tanks">
      <!-- LOX tank (left) -->
      <g>
        <path d="M340,120 Q340,85 380,80 L520,80 Q560,85 560,120 L560,200 L340,200 Z" ${STROKE.med}/>
        <ellipse cx="450" cy="120" rx="110" ry="22" ${STROKE.thin}/>
        <text x="450" y="148" text-anchor="middle" font-family="JetBrains Mono" font-size="11"
              fill="#8a96ad" letter-spacing="0.16em">LOX</text>
      </g>
      <!-- LH2 tank (right) -->
      <g>
        <path d="M640,120 Q640,85 680,80 L820,80 Q860,85 860,120 L860,200 L640,200 Z" ${STROKE.med}/>
        <ellipse cx="750" cy="120" rx="110" ry="22" ${STROKE.thin}/>
        <text x="750" y="148" text-anchor="middle" font-family="JetBrains Mono" font-size="11"
              fill="#8a96ad" letter-spacing="0.16em">LH2</text>
      </g>
    </g>

    <!-- ============ feed lines (animate via stroke-dashoffset) ============ -->
    <g id="chem-flow" stroke="#ffb347" stroke-width="2.2" fill="none" opacity="0.95"
       stroke-linecap="round" stroke-dasharray="900" stroke-dashoffset="900"
       vector-effect="non-scaling-stroke">
      <path d="M450,200 L450,250 L500,290 L520,330"/>
      <path d="M750,200 L750,250 L700,290 L680,330"/>
    </g>

    <!-- ============ turbopumps ============ -->
    <g id="chem-pumps">
      <!-- LOX pump -->
      <g>
        <circle cx="450" cy="240" r="42" ${STROKE.med}/>
        <circle cx="450" cy="240" r="28" ${STROKE.thin}/>
        <g id="chem-rotor-lox" transform-origin="450 240">
          <path d="M450,212 L450,268 M422,240 L478,240
                   M430,220 L470,260 M430,260 L470,220" ${STROKE.thin}/>
        </g>
      </g>
      <!-- LH2 pump -->
      <g>
        <circle cx="750" cy="240" r="42" ${STROKE.med}/>
        <circle cx="750" cy="240" r="28" ${STROKE.thin}/>
        <g id="chem-rotor-lh2" transform-origin="750 240">
          <path d="M750,212 L750,268 M722,240 L778,240
                   M730,220 L770,260 M730,260 L770,220" ${STROKE.thin}/>
        </g>
      </g>
    </g>

    <!-- ============ injector / preburner manifold ============ -->
    <g id="chem-injector">
      <path d="M520,330 L680,330 L660,360 L540,360 Z" ${STROKE.med}/>
      <line x1="540" y1="345" x2="660" y2="345" ${STROKE.thin}/>
      <g stroke="#9aa6bb" stroke-width="0.8" fill="none">
        <line x1="555" y1="350" x2="555" y2="380"/>
        <line x1="575" y1="350" x2="575" y2="380"/>
        <line x1="595" y1="350" x2="595" y2="380"/>
        <line x1="615" y1="350" x2="615" y2="380"/>
        <line x1="635" y1="350" x2="635" y2="380"/>
      </g>
    </g>

    <!-- ============ combustion chamber ============ -->
    <g id="chem-chamber">
      <path d="M520,360 L520,500 L540,520 L660,520 L680,500 L680,360 Z" ${STROKE.bold}/>
      <!-- glow fill (animated) -->
      <path id="chem-glow" d="M520,360 L520,500 L540,520 L660,520 L680,500 L680,360 Z"
            fill="url(#glow-chem)" opacity="0" filter="url(#soft-glow)"/>
      <!-- regenerative cooling channels -->
      <g stroke="#5b6577" stroke-width="0.6" fill="none">
        <line x1="525" y1="370" x2="525" y2="495"/>
        <line x1="535" y1="370" x2="535" y2="500"/>
        <line x1="665" y1="370" x2="665" y2="500"/>
        <line x1="675" y1="370" x2="675" y2="495"/>
      </g>
    </g>

    <!-- ============ throat ============ -->
    <g id="chem-throat">
      <path d="M540,520 L520,560 L520,580 L680,580 L680,560 L660,520" ${STROKE.bold}/>
    </g>

    <!-- ============ bell nozzle ============ -->
    <g id="chem-nozzle">
      <path d="M520,580 Q450,640 400,720 L800,720 Q750,640 680,580 Z"
            stroke="#e8eef8" stroke-width="2.2" fill="none"
            vector-effect="non-scaling-stroke"/>
      <path d="M540,580 Q480,640 440,720 M660,580 Q720,640 760,720"
            ${STROKE.thin}/>
      <!-- contour rings -->
      <path d="M508,600 Q520,604 532,600 M468,650 Q480,654 492,650 M428,700 Q440,704 452,700"
            ${STROKE.thin}/>
      <path d="M668,600 Q680,604 692,600 M708,650 Q720,654 732,650 M748,700 Q760,704 772,700"
            ${STROKE.thin}/>
    </g>

    <!-- ============ exhaust plume (animated) ============ -->
    <g id="chem-plume" opacity="0">
      <path d="M420,720 Q480,760 540,800 L660,800 Q720,760 780,720 Z"
            fill="url(#plume-chem)" filter="url(#soft-glow)"/>
      <!-- shock diamonds -->
      <g stroke="#fff5cc" stroke-width="0.8" fill="none" opacity="0.9">
        <path d="M540,750 L600,770 L660,750"/>
        <path d="M555,790 L600,800 L645,790"/>
      </g>
    </g>

    <!-- ============ leader lines + numbered callouts ============ -->
    <g id="chem-callouts" font-family="JetBrains Mono" font-size="10" fill="#c4cee0"
       letter-spacing="0.1em">
      <g stroke="#5b6577" stroke-width="0.7" fill="none">
        <line x1="340" y1="120" x2="220" y2="120"/>
        <line x1="492" y1="240" x2="240" y2="240"/>
        <line x1="600" y1="345" x2="240" y2="370"/>
        <line x1="600" y1="440" x2="220" y2="440"/>
        <line x1="600" y1="640" x2="220" y2="640"/>
        <line x1="600" y1="780" x2="220" y2="760"/>
      </g>
      <g fill="#c4cee0">
        <text x="210" y="124" text-anchor="end">1 · cryogenic propellant tanks</text>
        <text x="210" y="244" text-anchor="end">2 · turbopumps  (LOX · LH2)</text>
        <text x="210" y="374" text-anchor="end">3 · injector manifold</text>
        <text x="210" y="444" text-anchor="end">4 · combustion chamber  (≈ 30 MPa)</text>
        <text x="210" y="644" text-anchor="end">5 · de Laval bell nozzle</text>
        <text x="210" y="764" text-anchor="end">6 · supersonic exhaust  (≈ 4.4 km/s)</text>
      </g>
    </g>

    <!-- ============ corner spec block ============ -->
    <g id="chem-spec" font-family="JetBrains Mono" font-size="10" fill="#8a96ad">
      <text x="1180" y="62"  text-anchor="end" letter-spacing="0.16em">FIG. A — CHEMICAL</text>
      <text x="1180" y="80"  text-anchor="end" letter-spacing="0.06em">LH2 / LOX  ·  bipropellant</text>
      <text x="1180" y="98"  text-anchor="end" letter-spacing="0.06em">closed-cycle staged combustion</text>
    </g>
  </svg>`;

  /* -----------------------------------------------------------
     NUCLEAR THERMAL — solid-core fission reactor
     ----------------------------------------------------------- */
  const SVG_NTP = `
  <svg viewBox="0 0 1200 800" xmlns="${NS}" preserveAspectRatio="xMidYMid meet" role="img"
       aria-label="Solid-core nuclear thermal rocket cross section">
    ${SHARED_DEFS}

    <!-- centerline -->
    <line x1="600" y1="40" x2="600" y2="780" ${STROKE.dashed}/>

    <!-- ============ LH2 tank ============ -->
    <g id="ntp-tank">
      <path d="M460,120 Q460,75 510,70 L690,70 Q740,75 740,120 L740,210 L460,210 Z" ${STROKE.med}/>
      <ellipse cx="600" cy="120" rx="140" ry="28" ${STROKE.thin}/>
      <text x="600" y="148" text-anchor="middle" font-family="JetBrains Mono" font-size="12"
            fill="#8a96ad" letter-spacing="0.18em">LH2 · 20 K</text>
    </g>

    <!-- ============ feed line (animated) ============ -->
    <g id="ntp-flow" stroke="#ff3366" stroke-width="2.4" fill="none"
       stroke-linecap="round" stroke-dasharray="600" stroke-dashoffset="600"
       opacity="0.95" vector-effect="non-scaling-stroke">
      <path d="M600,210 L600,260"/>
      <path d="M600,260 L500,300 L500,360"/>
      <path d="M600,260 L700,300 L700,360"/>
    </g>

    <!-- ============ turbopump ============ -->
    <g id="ntp-pump">
      <circle cx="600" cy="240" r="34" ${STROKE.med}/>
      <circle cx="600" cy="240" r="22" ${STROKE.thin}/>
      <g id="ntp-rotor" transform-origin="600 240">
        <path d="M600,218 L600,262 M578,240 L622,240
                 M584,224 L616,256 M584,256 L616,224" ${STROKE.thin}/>
      </g>
    </g>

    <!-- ============ reactor pressure vessel ============ -->
    <g id="ntp-vessel">
      <path d="M450,360 Q450,340 470,340 L730,340 Q750,340 750,360 L750,540
               Q750,560 730,560 L470,560 Q450,560 450,540 Z" ${STROKE.bold}/>
      <!-- reflector ring -->
      <path d="M460,360 L460,540 M740,360 L740,540" ${STROKE.thin}/>
      <!-- fuel-rod lattice -->
      <g id="ntp-core">
        <rect x="488" y="365" width="224" height="170" fill="url(#lattice-ntp)" stroke="#5b6577"
              stroke-width="0.6"/>
        <!-- core glow (animated) -->
        <rect id="ntp-glow" x="485" y="362" width="230" height="178"
              fill="url(#glow-ntp)" opacity="0" filter="url(#soft-glow)"/>
      </g>
      <!-- control drums -->
      <g id="ntp-drums" stroke="#9aa6bb" stroke-width="1" fill="none"
         vector-effect="non-scaling-stroke">
        <circle cx="475" cy="380" r="8"/>
        <circle cx="475" cy="450" r="8"/>
        <circle cx="475" cy="520" r="8"/>
        <circle cx="725" cy="380" r="8"/>
        <circle cx="725" cy="450" r="8"/>
        <circle cx="725" cy="520" r="8"/>
      </g>
    </g>

    <!-- ============ throat + bell nozzle ============ -->
    <g id="ntp-nozzle">
      <path d="M488,540 L470,580 L470,600 L730,600 L730,580 L712,540" ${STROKE.bold}/>
      <path d="M470,600 Q420,660 380,720 L820,720 Q780,660 730,600 Z"
            stroke="#e8eef8" stroke-width="2.2" fill="none"
            vector-effect="non-scaling-stroke"/>
      <path d="M490,600 Q450,660 425,720 M710,600 Q750,660 775,720" ${STROKE.thin}/>
      <path d="M462,624 Q474,628 486,624 M428,672 Q440,676 452,672 M398,712 Q410,716 422,712"
            ${STROKE.thin}/>
      <path d="M714,624 Q726,628 738,624 M748,672 Q760,676 772,672 M778,712 Q790,716 802,712"
            ${STROKE.thin}/>
    </g>

    <!-- ============ hot exhaust plume (animated) ============ -->
    <g id="ntp-plume" opacity="0">
      <path d="M395,720 Q470,770 540,800 L660,800 Q730,770 805,720 Z"
            fill="url(#plume-ntp)" filter="url(#soft-glow)"/>
      <g stroke="#ffd6e2" stroke-width="0.9" fill="none" opacity="0.9">
        <path d="M530,755 L600,775 L670,755"/>
        <path d="M555,795 L600,800 L645,795"/>
      </g>
    </g>

    <!-- ============ callouts ============ -->
    <g id="ntp-callouts" font-family="JetBrains Mono" font-size="10" fill="#c4cee0"
       letter-spacing="0.1em">
      <g stroke="#5b6577" stroke-width="0.7" fill="none">
        <line x1="460" y1="120" x2="240" y2="120"/>
        <line x1="566" y1="240" x2="240" y2="220"/>
        <line x1="450" y1="380" x2="220" y2="380"/>
        <line x1="490" y1="450" x2="220" y2="450"/>
        <line x1="467" y1="520" x2="220" y2="520"/>
        <line x1="600" y1="780" x2="220" y2="760"/>
      </g>
      <g fill="#c4cee0">
        <text x="230" y="124" text-anchor="end">1 · LH2 propellant tank</text>
        <text x="230" y="224" text-anchor="end">2 · turbopump</text>
        <text x="210" y="384" text-anchor="end">3 · pressure vessel + reflector</text>
        <text x="210" y="454" text-anchor="end">4 · UO2 / UN fuel-rod core  ≈ 2 700 K</text>
        <text x="210" y="524" text-anchor="end">5 · neutron-control drums</text>
        <text x="210" y="764" text-anchor="end">6 · hot-H2 exhaust  ≈ 9 km/s</text>
      </g>
    </g>

    <g id="ntp-spec" font-family="JetBrains Mono" font-size="10" fill="#8a96ad">
      <text x="1180" y="62"  text-anchor="end" letter-spacing="0.16em">FIG. B — NUCLEAR THERMAL</text>
      <text x="1180" y="80"  text-anchor="end" letter-spacing="0.06em">solid-core fission · NERVA / DRACO</text>
      <text x="1180" y="98"  text-anchor="end" letter-spacing="0.06em">monopropellant H2 working fluid</text>
    </g>
  </svg>`;

  /* -----------------------------------------------------------
     NUCLEAR ELECTRIC — VASIMR-style plasma rocket
     ----------------------------------------------------------- */
  const SVG_NEP = `
  <svg viewBox="0 0 1200 800" xmlns="${NS}" preserveAspectRatio="xMidYMid meet" role="img"
       aria-label="Plasma rocket cross section, VASIMR-class">
    ${SHARED_DEFS}

    <!-- centerline -->
    <line x1="80" y1="400" x2="1100" y2="400" ${STROKE.dashed}/>

    <!-- ============ reactor / power module (left) ============ -->
    <g id="nep-reactor">
      <rect x="80" y="290" width="180" height="220" rx="12" ${STROKE.bold}/>
      <rect x="98" y="310" width="144" height="60" rx="6" ${STROKE.thin}/>
      <text x="170" y="346" text-anchor="middle" font-family="JetBrains Mono" font-size="11"
            fill="#8a96ad" letter-spacing="0.16em">REACTOR</text>
      <!-- radiator fins -->
      <g stroke="#5b6577" stroke-width="0.8" fill="none">
        <line x1="98"  y1="395" x2="242" y2="395"/>
        <line x1="98"  y1="415" x2="242" y2="415"/>
        <line x1="98"  y1="435" x2="242" y2="435"/>
        <line x1="98"  y1="455" x2="242" y2="455"/>
        <line x1="98"  y1="475" x2="242" y2="475"/>
        <line x1="98"  y1="495" x2="242" y2="495"/>
      </g>
      <text x="170" y="500" text-anchor="middle" font-family="JetBrains Mono" font-size="10"
            fill="#5b6577" letter-spacing="0.2em">1 MWe</text>
    </g>

    <!-- ============ power bus (animated) ============ -->
    <g id="nep-bus" stroke="#00d4ff" stroke-width="2.2" fill="none"
       stroke-linecap="round" stroke-dasharray="160" stroke-dashoffset="160"
       opacity="0.95" vector-effect="non-scaling-stroke">
      <path d="M260,400 L320,400"/>
    </g>

    <!-- ============ propellant feed (Argon / Xe) ============ -->
    <g id="nep-prop" stroke="#9aa6bb" stroke-width="1" fill="none"
       vector-effect="non-scaling-stroke">
      <circle cx="200" cy="240" r="30"/>
      <text x="200" y="244" text-anchor="middle" font-family="JetBrains Mono" font-size="10"
            fill="#8a96ad" letter-spacing="0.12em">Ar / Xe</text>
      <path d="M200,270 L200,300 L320,300 L320,360"/>
    </g>

    <!-- ============ helicon plasma source ============ -->
    <g id="nep-helicon">
      <rect x="320" y="350" width="140" height="100" rx="8" ${STROKE.bold}/>
      <!-- helicon antenna coil -->
      <g stroke="#c4cee0" stroke-width="1.4" fill="none" stroke-linecap="round">
        <path d="M340,360 Q360,400 340,440"/>
        <path d="M380,360 Q400,400 380,440"/>
        <path d="M420,360 Q440,400 420,440"/>
      </g>
      <text x="390" y="478" text-anchor="middle" font-family="JetBrains Mono" font-size="9"
            fill="#5b6577" letter-spacing="0.2em">RF helicon · plasma source</text>
    </g>

    <!-- ============ ion-cyclotron resonance heating section ============ -->
    <g id="nep-icrh">
      <rect x="460" y="350" width="160" height="100" rx="8" ${STROKE.bold}/>
      <!-- ICRH coils -->
      <g stroke="#c4cee0" stroke-width="1.4" fill="none">
        <ellipse cx="500" cy="400" rx="14" ry="44"/>
        <ellipse cx="540" cy="400" rx="14" ry="44"/>
        <ellipse cx="580" cy="400" rx="14" ry="44"/>
      </g>
      <text x="540" y="478" text-anchor="middle" font-family="JetBrains Mono" font-size="9"
            fill="#5b6577" letter-spacing="0.2em">ICRH · ion-cyclotron heating</text>
    </g>

    <!-- ============ magnetic nozzle ============ -->
    <g id="nep-nozzle">
      <path d="M620,350 L780,300 L820,290 L860,290" ${STROKE.bold}/>
      <path d="M620,450 L780,500 L820,510 L860,510" ${STROKE.bold}/>
      <!-- magnetic field lines (animate stroke-dashoffset) -->
      <g id="nep-bfield" stroke="#00d4ff" stroke-width="1.1" fill="none"
         stroke-dasharray="200" stroke-dashoffset="200" stroke-linecap="round"
         opacity="0.9" vector-effect="non-scaling-stroke">
        <path d="M620,360 Q740,330 870,330"/>
        <path d="M620,380 Q740,370 870,360"/>
        <path d="M620,400 Q740,400 870,400"/>
        <path d="M620,420 Q740,430 870,440"/>
        <path d="M620,440 Q740,470 870,470"/>
      </g>
    </g>

    <!-- ============ plasma plume (animated) ============ -->
    <g id="nep-plasma" opacity="0">
      <path d="M620,350 L860,290 L1080,310 L1080,490 L860,510 L620,450 Z"
            fill="url(#plasma-nep)" filter="url(#soft-glow)" opacity="0.8"/>
    </g>

    <!-- ============ ion particles (small dots that move out) ============ -->
    <g id="nep-ions" opacity="0">
      <circle cx="700"  cy="395" r="2.4" fill="#7af0ff"/>
      <circle cx="780"  cy="402" r="2"   fill="#7af0ff"/>
      <circle cx="850"  cy="392" r="2.6" fill="#7af0ff"/>
      <circle cx="920"  cy="408" r="2"   fill="#7af0ff"/>
      <circle cx="990"  cy="400" r="2.4" fill="#7af0ff"/>
      <circle cx="1050" cy="396" r="2"   fill="#7af0ff"/>
      <circle cx="730"  cy="385" r="1.6" fill="#aef5ff"/>
      <circle cx="810"  cy="412" r="1.6" fill="#aef5ff"/>
      <circle cx="880"  cy="380" r="1.6" fill="#aef5ff"/>
      <circle cx="960"  cy="416" r="1.6" fill="#aef5ff"/>
    </g>

    <!-- ============ callouts ============ -->
    <g id="nep-callouts" font-family="JetBrains Mono" font-size="10" fill="#c4cee0"
       letter-spacing="0.1em">
      <g stroke="#5b6577" stroke-width="0.7" fill="none">
        <line x1="170" y1="290" x2="170" y2="200"/>
        <line x1="200" y1="240" x2="200" y2="180"/>
        <line x1="390" y1="350" x2="390" y2="280"/>
        <line x1="540" y1="350" x2="540" y2="280"/>
        <line x1="780" y1="300" x2="800" y2="220"/>
        <line x1="950" y1="400" x2="950" y2="700"/>
      </g>
      <g fill="#c4cee0">
        <text x="170" y="194" text-anchor="middle">1 · space reactor + radiator</text>
        <text x="200" y="172" text-anchor="middle">2 · noble-gas propellant</text>
        <text x="390" y="272" text-anchor="middle">3 · helicon plasma source</text>
        <text x="540" y="272" text-anchor="middle">4 · ICRH ion heating</text>
        <text x="800" y="212" text-anchor="middle">5 · magnetic nozzle  (B-field)</text>
        <text x="950" y="720" text-anchor="middle">6 · ion exhaust  ≈ 50 km/s</text>
      </g>
    </g>

    <g id="nep-spec" font-family="JetBrains Mono" font-size="10" fill="#8a96ad">
      <text x="1180" y="62"  text-anchor="end" letter-spacing="0.16em">FIG. C — NUCLEAR ELECTRIC</text>
      <text x="1180" y="80"  text-anchor="end" letter-spacing="0.06em">VASIMR-class plasma rocket</text>
      <text x="1180" y="98"  text-anchor="end" letter-spacing="0.06em">variable-Isp electromagnetic acceleration</text>
    </g>
  </svg>`;

  /* -----------------------------------------------------------
     PUBLIC API
     ----------------------------------------------------------- */
  const SVG_BY_TYPE = {
    chemical: SVG_CHEMICAL,
    ntp:      SVG_NTP,
    nep:      SVG_NEP,
  };

  function mount(elementId, type) {
    const el = document.getElementById(elementId);
    if (!el) {
      console.warn('[engines] mount target not found:', elementId);
      return;
    }
    const svg = SVG_BY_TYPE[type];
    if (!svg) {
      console.warn('[engines] unknown engine type:', type);
      return;
    }
    el.innerHTML = svg;
  }

  /* -----------------------------------------------------------
     TIMELINES — each takes a gsap.timeline() and appends tweens.
     They expect the engine SVG to be mounted already.
     ----------------------------------------------------------- */
  function chemicalTimeline(tl) {
    if (!tl) return;
    // 0–25%: turbopumps spin, callouts fade in
    tl.fromTo('#chem-callouts text',
        { autoAlpha: 0, x: -8 },
        { autoAlpha: 1, x: 0, stagger: 0.04, duration: 0.5, ease: 'sine.out' },
        0)
      .to('#chem-rotor-lox', { rotation: 720, transformOrigin: '50% 50%', duration: 1, ease: 'none' }, 0)
      .to('#chem-rotor-lh2', { rotation: -720, transformOrigin: '50% 50%', duration: 1, ease: 'none' }, 0)
      // 25–50%: propellant fills the lines
      .to('#chem-flow', { strokeDashoffset: 0, duration: 1, ease: 'none' }, 0.25)
      // 50–75%: combustion glows
      .to('#chem-glow', { opacity: 1, duration: 0.6, ease: 'sine.out' }, 0.55)
      // 75–100%: plume extends and shock diamonds appear
      .to('#chem-plume', { opacity: 1, duration: 0.7, ease: 'sine.out' }, 0.7)
      .to('#chem-plume', { y: 8, scaleY: 1.05, transformOrigin: '50% 0%', duration: 0.6, ease: 'none' }, 0.75);
    return tl;
  }

  function ntpTimeline(tl) {
    if (!tl) return;
    tl.fromTo('#ntp-callouts text',
        { autoAlpha: 0, x: -8 },
        { autoAlpha: 1, x: 0, stagger: 0.04, duration: 0.5, ease: 'sine.out' },
        0)
      // 0–25%: pump spins, H2 flows down into the core
      .to('#ntp-rotor', { rotation: 720, transformOrigin: '50% 50%', duration: 1, ease: 'none' }, 0)
      .to('#ntp-flow', { strokeDashoffset: 0, duration: 1, ease: 'none' }, 0.05)
      // 25–55%: core warms up — opacity ramps and a slight scale
      .to('#ntp-glow', { opacity: 1, duration: 0.7, ease: 'sine.out' }, 0.30)
      // 30–55%: control drums rotate
      .to('#ntp-drums circle', { rotation: 90, transformOrigin: '50% 50%', stagger: 0.05, duration: 0.6 }, 0.30)
      // 55–100%: exhaust appears
      .to('#ntp-plume', { opacity: 1, duration: 0.7, ease: 'sine.out' }, 0.6)
      .to('#ntp-plume', { y: 6, scaleY: 1.04, transformOrigin: '50% 0%', duration: 0.6, ease: 'none' }, 0.65);
    return tl;
  }

  function nepTimeline(tl) {
    if (!tl) return;
    tl.fromTo('#nep-callouts text',
        { autoAlpha: 0, x: -8 },
        { autoAlpha: 1, x: 0, stagger: 0.04, duration: 0.5, ease: 'sine.out' },
        0)
      // 0–20%: power bus lights up
      .to('#nep-bus', { strokeDashoffset: 0, duration: 0.8, ease: 'none' }, 0)
      // 20–45%: helicon antenna shimmer
      .fromTo('#nep-helicon', { filter: 'brightness(1)' }, { filter: 'brightness(1.6)', duration: 0.8, yoyo: true, repeat: 1 }, 0.2)
      // 30–60%: plasma forms in the chamber, B-field appears
      .to('#nep-plasma', { opacity: 1, duration: 0.7, ease: 'sine.out' }, 0.35)
      .to('#nep-bfield', { strokeDashoffset: 0, duration: 0.8, ease: 'none' }, 0.40)
      // 60–100%: ions accelerate
      .to('#nep-ions', { opacity: 1, duration: 0.4 }, 0.6)
      .to('#nep-ions circle', {
        x: '+=160', stagger: { each: 0.02, from: 'start' },
        duration: 1.2, ease: 'none', repeat: -1, repeatRefresh: false,
      }, 0.6);
    return tl;
  }

  const TIMELINES = {
    chemical: chemicalTimeline,
    ntp:      ntpTimeline,
    nep:      nepTimeline,
  };

  global.PropulsionEngines = {
    mount,
    buildTimeline(tl, type) {
      const fn = TIMELINES[type];
      if (!fn) {
        console.warn('[engines] no timeline for type:', type);
        return tl;
      }
      return fn(tl);
    },
  };

})(window);
