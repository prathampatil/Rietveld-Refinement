# Tools

Scripts used to build the structure library and to test the engine. The app does not need them.

They are working scripts with fixed paths: they expect a workspace at `/tmp/app` with the app in `/tmp/app/src`, these scripts in `/tmp/app/tools`, the downloaded structure files beside them, and the Dara dataset in `/home/user/cedergrouphub/dara`. That data is not in this repository.

- `build.js`, `pack.js`: build the library and write the files in `data/`.
- `bench.js`, `unk.js`, `blind.js`: weighed mixtures with elements given, the same with elements unknown, and heated reaction products.
- `texture.js`: simulated mixtures in which one phase has strong preferred orientation.
- `io.js`, `gsas/neg.js`: files that must be read, and files that must be refused.
- `ui*.js`: browser tests.
- `gsas/`: comparison with GSAS-II (`g.py` simulates and fits, `simtest.js`, `dump.js` and `cmp.py` compare), library audit and error-bar coverage.
