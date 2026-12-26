# Tools

Scripts used to build the structure library and to test the engine. The app does not need them.

They are working scripts with fixed paths: they expect a workspace at `/tmp/app` with the app in `/tmp/app/src`, these scripts in `/tmp/app/tools`, the downloaded structure files beside them, and the Dara dataset in `/home/user/cedergrouphub/dara`. That data is not in this repository.

- `build.js`, `pack.js`: build the library and write the files in `data/`.
- `minerals.py`, `minerals.js`, `minerals_extra.json`: find named minerals that the library lacks in the Crystallography Open Database, download them, and check each one before `build.js` adds it.
- `bench.js`, `unk.js`, `blind.js`: weighed mixtures with elements given, the same with elements unknown, and heated reaction products.
- `texture.js`: simulated mixtures in which one phase has strong preferred orientation.
- `io.js`, `gsas/neg.js`: files that must be read, and files that must be refused.
- `cpd.js`, `amorphous.js`: weighed round-robin mixtures of the International Union of Crystallography, and amorphous content on the same scans. They need the sample files (`cpd-1a.prn` and so on).
- `rruff.py`, `rruff.js`, `rruff_sum.py`: single minerals from the RRUFF project. The first lists which library structures count as right for each scan, the second runs the search, the third tallies the results.
- `ui*.js`: browser tests. `ui4.js` covers several patterns at once, amorphous content and the PDF reports.
- `gsas/`: comparison with GSAS-II (`g.py` simulates and fits, `simtest.js`, `dump.js` and `cmp.py` compare), library audit and error-bar coverage.

## Linting

GitHub checks the code on every pull request and on every push to `main`. The Python scripts are checked with [ruff](https://docs.astral.sh/ruff/) (rules in `ruff.toml`), and the JavaScript, both the app and these tools, with [Biome](https://biomejs.dev) (rules in `biome.json`). To run them yourself, from the top of the repository:

    uvx ruff@0.17.8 check
    npx @biomejs/biome@2.6.12 lint --error-on-warnings

Add `--fix` to the first or `--write` to the second to fix what can be fixed safely. Neither one changes the layout of the code.
