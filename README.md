# Phase fit

Fits powder X-ray diffraction patterns in the browser: finds the phases, their weight percent, the quality of the fit, and which peak belongs to which phase.

**Open the app: https://prathampatil.github.io/Rietveld-Refinement/**

![A fitted pattern of magnetite, hematite and wüstite, with the weight percent of each](preview.png)

There is no server and no build step. GitHub Pages serves the `main` branch as it is, so a change merged there goes live within a few minutes. To run it offline, download this folder and double-click `index.html`. Patterns never leave the browser.

| File | What it does |
|---|---|
| `index.html`, `style.css` | The page. Colours and fonts are set at the top of `style.css`. |
| `app.js` | The four steps, the plots, the tables and the exports. |
| `pdf.js` | Writes the PDF reports. |
| `engine.js` | The calculations: reading files, calculated patterns, phase search and refinement. Runs in a background worker. |
| `icon.svg`, `preview.png` | The browser tab icon and the picture shown when the link is shared. |
| `data/library.js` | The structures, one per line. |
| `data/elements.js` | Mass, X-ray form factor and dispersion of each element. |
| `data/examples.js` | The example patterns. |

## How the fit works

Each phase's pattern is calculated from its crystal structure. The program refines scale, unit cell, peak width, the lean of low-angle peaks, preferred orientation, sample displacement and a smooth background by weighted least squares. Weight percent follows from scale, cell mass and cell volume. Atom positions and thermal motion stay fixed.

In a mixture, a phase is accepted only if enough of the lines that no other phase hides are really in the data. A phase that rests on one or two lines is marked as uncertain, and the same answer without it is offered too. When a phase's lines are there but at the wrong heights, preferred orientation is fitted before the phase is judged, so plate-like and needle-like grains are not mistaken for an absent phase.

If the instrument has a graphite or germanium monochromator, choose it in step 1. It changes how the intensity falls with angle.

## Several patterns at once

Choose or drop up to 100 files. They are fitted with the same settings, several at a time, and the results page adds a table and a chart of every phase across the patterns. Choose a row to see that fit. A file that cannot be read or fitted is named with the reason, and the others carry on.

The PDF report holds the composition, the fitted plot, the warnings, the phase details, the peak matching and the settings. For several patterns there is also one report on all of them, and one CSV table.

## Amorphous content

Glass and other amorphous matter has no peaks, so a scan alone does not show how much there is. To measure it, weigh in a crystalline powder that is not in the sample (corundum, zinc oxide and silicon are common), mix well, scan the mixture, and enter the powder and its weight percent in step 2 or on the results page. If the powder comes out higher than what went in, the difference is amorphous. The weights are then given for the sample without that powder.

About 20 to 50% of added powder works best. With little of it, a small error in its weight percent becomes a large one in the amorphous content, and the ± on the page grows to show that.

## How well it finds the phase

- Single minerals, elements given: on 603 measured scans of 268 minerals from the RRUFF project, the right structure comes first in 585 (97%), usually out of about 50 candidates. "Right" means the same crystal lattice and no element that the mineral lacks. Five of the 18 misses are the same compound listed with another cell.
- Minerals the library lacks: on 448 of 462 such scans (97%) the page warns that its answer explains fewer than half of the peaks. The same warning appears on 7% of the right answers. The library holds the structure for only 57% of the 1,065 RRUFF scans tested. Minerals that contain water or hydroxide are the main gap. Add the CIF file of a mineral that is missing.
- Weighed mixtures of two or three phases (Dara): the right phases come first in 19 of 20 with the elements given, and in 18 of 20 without them.

## How accurate the weight percent is

- Six simulated mixtures made with GSAS-II, an independent refinement program, come back within 0.7 percentage points (0.2 on average) when both use the same structures and neutral-atom scattering factors.
- On 20 weighed oxide, hydroxide and carbonate mixtures (Dara, 8-minute scans) the average miss is 3.3 points and the worst is 13.7. GSAS-II misses by 3.4 on the same scans, so most of this comes from the samples and the shared assumptions, not from the arithmetic.
- The ± on the page is set from those same 20 mixtures. It covers about three quarters of them, also when each mixture is left out in turn while setting it. It has not been tested on other samples, and does not cover a wrong phase.
- On ten mixtures weighed for a round robin of the International Union of Crystallography (corundum, zinc oxide, fluorite, brucite, magnetite and zircon, from another laboratory and not used to build the app), nine come back within 3 points. One of the nine misses a phase present at 1.2%. The tenth holds coarse magnetite, which absorbs X-rays far more than the rest, and is up to 23 points off. The page warns about that case.
- Amorphous content was tested on five of those mixtures, as measured and with 20% or 50% of simulated glass added, taking each phase in turn as the weighed-in powder. The average miss is 7 points without glass, 4 at 20% and 2 at 50%, and the worst is 12. All 45 results lie within the ± shown. No sample with a known amount of real glass has been tested.
- Hydrogen that a structure file leaves out is added back to the mass, using the formula.

## Limits

- Weight percents cover the crystalline part only, unless a powder is weighed in to measure the amorphous content.
- Preferred orientation is described with one axis per phase. In simulated mixtures with strong orientation (March-Dollase factor 0.4 to 0.5), 15 of 16 came back with the right phases.
- Phases that absorb X-rays very differently can be off by 10 weight percent or more. The page warns about this, and corrects for it (Brindley's method, spherical particles) if you enter a particle size.
- Crystallite size is a lower limit unless you load a LaB6 or silicon scan from the same instrument.
- The search without elements is experimental.

## Sources

- Crystallography Open Database, public domain (CC0)
- Materials Project, CC BY 4.0, https://materialsproject.org
- Measured example patterns: Dara, https://github.com/CederGroupHub/dara, MIT licence
- Test scans, not included here: the RRUFF project (https://rruff.info) and the quantitative phase analysis round robin of the IUCr Commission on Powder Diffraction
