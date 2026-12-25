# Phase fit

Fits powder X-ray diffraction patterns in the browser: finds the phases, their weight percent, the quality of the fit, and which peak belongs to which phase.

**Open the app: https://prathampatil.github.io/Rietveld-Refinement/**

![A fitted pattern of magnetite, hematite and wüstite, with the weight percent of each](preview.png)

There is no server and no build step. GitHub Pages serves the `main` branch as it is, so a change merged there goes live within a few minutes. To run it offline, download this folder and double-click `index.html`. Patterns never leave the browser.

| File | What it does |
|---|---|
| `index.html`, `style.css` | The page. Colours and fonts are set at the top of `style.css`. |
| `app.js` | The four steps, the plot, the tables and the exports. |
| `engine.js` | The calculations: reading files, calculated patterns, phase search and refinement. Runs in a background worker. |
| `icon.svg`, `preview.png` | The browser tab icon and the picture shown when the link is shared. |
| `data/library.js` | The structures, one per line. |
| `data/elements.js` | Mass, X-ray form factor and dispersion of each element. |
| `data/examples.js` | The example patterns. |

## How the fit works

Each phase's pattern is calculated from its crystal structure. The program refines scale, unit cell, peak width, the lean of low-angle peaks, preferred orientation, sample displacement and a smooth background by weighted least squares. Weight percent follows from scale, cell mass and cell volume. Atom positions and thermal motion stay fixed.

In a mixture, a phase is accepted only if enough of the lines that no other phase hides are really in the data. A phase that rests on one or two lines is marked as uncertain, and the same answer without it is offered too. When a phase's lines are there but at the wrong heights, preferred orientation is fitted before the phase is judged, so plate-like and needle-like grains are not mistaken for an absent phase.

If the instrument has a graphite or germanium monochromator, choose it in step 1. It changes how the intensity falls with angle.

## How accurate the weight percent is

- Six simulated mixtures made with GSAS-II, an independent refinement program, come back within 0.7 percentage points (0.2 on average) when both use the same structures and neutral-atom scattering factors.
- On 20 weighed oxide, hydroxide and carbonate mixtures (Dara, 8-minute scans) the average miss is 3.3 points and the worst is 13.7. GSAS-II misses by 3.4 on the same scans, so most of this comes from the samples and the shared assumptions, not from the arithmetic.
- The ± on the page is set from those same 20 mixtures. It covers about three quarters of them, also when each mixture is left out in turn while setting it. It has not been tested on other samples, and does not cover a wrong phase.
- Hydrogen that a structure file leaves out is added back to the mass, using the formula.

## Limits

- Crystalline phases only: amorphous content is not measured.
- Preferred orientation is described with one axis per phase. In simulated mixtures with strong orientation (March-Dollase factor 0.4 to 0.5), 15 of 16 came back with the right phases.
- Phases that absorb X-rays very differently can be off by 10 weight percent or more. The page warns about this, and corrects for it (Brindley's method, spherical particles) if you enter a particle size.
- Crystallite size is a lower limit unless you load a LaB6 or silicon scan from the same instrument.
- A glass hump is fitted as part of the background and reported, but its amount is not measured.
- The search without elements is experimental.

## Sources

- Crystallography Open Database, public domain (CC0)
- Materials Project, CC BY 4.0, https://materialsproject.org
- Measured example patterns: Dara, https://github.com/CederGroupHub/dara, MIT licence
