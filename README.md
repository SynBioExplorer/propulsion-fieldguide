# Earth → Mars · A field guide to propulsion

A scroll-driven visualisation of chemical, nuclear-thermal, and nuclear-electric
propulsion for Earth–Mars transfer. Real Kepler orbits, animated engine
cross-sections in patent-figure style, and a log-log trade-space scatter of
TOF vs Δv across all known and theoretically-possible propulsion classes.

## Live site

https://synbioexplorer.github.io/propulsion-fieldguide/

## What's in it

Eight scrollable acts:

1. **Hero** — Earth and Mars complete one synodic cycle (779.94 d) as you scroll.
2. **Hohmann floor** — the 259-day reference transfer with Δv arrows totalling 5.7 km/s.
3. **Chemical (LH₂/LOX)** — bell-nozzle cross-section assembling itself; 180 d ballistic ellipse.
4. **Nuclear thermal (NERVA / DRACO)** — solid-core fission reactor, 120 d transfer.
5. **Nuclear electric (Hall / MPD / VASIMR)** — plasma thruster + low-thrust spiral trajectory.
6. **Speculative** — VASIMR + 200 MWe, Direct Fusion Drive, brachistochrone limits.
7. **Trade-space** — Plotly log-log scatter of every technology, Pareto front.
8. **Caveats** — synodic windows, GCR dose, full bibliography.

## Stack

- Vanilla HTML + CSS + JS (no build step)
- GSAP 3.12 + ScrollTrigger for scroll-driven timelines
- Canvas 2D for orbital mechanics (Newton-Raphson Kepler solver, RK4 spiral)
- Inline SVG for engine cross-sections, animated by GSAP
- Plotly basic 2.35 for the trade-space figure

## Running locally

Either open `index-standalone.html` directly in a browser, or serve the
multi-file version with any static server:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Files

- `index.html` — semantic structure, vendor scripts
- `styles.css` — type system, dark-space theme, split layouts
- `js/main.js` — constants, Kepler/Hohmann math, Canvas2D rendering, ScrollTrigger wiring, Plotly
- `js/engines.js` — three engine SVGs (chemical, NTP, NEP) + their GSAP timelines
- `index-standalone.html` — single-file build with all CSS and JS inlined

## References

- Walker et al. *Mars Design Reference Architecture 5.0*. NASA/SP-2009-566.
- Borowski et al. *Nuclear Thermal Propulsion Mars Architecture*. AIAA 2013-3916.
- Chang-Díaz et al. *VASIMR Fast Mars Mission*. AIAA 2009-5365.
- Cohen et al. *Direct Fusion Drive*. *Journal of Fusion Energy* 38 (2019).
- Sutton & Biblarz. *Rocket Propulsion Elements*, 9th ed. Wiley, 2017.
- Edelbaum, T. N. *Propulsion Requirements for Controllable Satellites*. ARS Journal 31 (1961).

## License

MIT
