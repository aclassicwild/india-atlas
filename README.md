# India Atlas

A small, portable map explorer for openly reusable Indian government statistics. State and historical district maps, eight datasets, indicator and dimension selectors, colour scales, ranked tables, place comparisons and CSV export.

![State map preview](docs/state-preview.png)

## Run locally

Requires **Node.js 22 or newer**. There are **no runtime or build dependencies to install**.

```sh
node scripts/serve.mjs
```

Open **http://127.0.0.1:4173**. Do not open `index.html` directly: browsers block the local JSON requests. Use `--port 4180` if necessary.

```sh
node --test tests/*.test.mjs
node scripts/build.mjs
node scripts/serve.mjs --dir dist
```

The equivalent npm commands are `npm run dev`, `npm test`, `npm run build` and `npm run preview`. npm installation is not required. A lockfile is unnecessary because the app has no JavaScript package dependencies.

## What works

- State and district dataset selection; all included measures and survey dimensions.
- District focus by state/UT, plus map zoom and drag-to-pan.
- Rates and averages use choropleths; totals use proportional circles. Reported zero and missing values are separate.
- Equal-interval and quantile colour scales, with three sequential palettes.
- Highest/lowest reported place, unweighted median, and a **published** India benchmark where the source supplies one.
- Map or table selection, two-place comparison, table search/sorting/pagination, and CSV export with units, period, source and geography edition.
- Shareable URL hashes, including filters, selections, comparison, theme and zoom. Localhost links are local to your computer; publish the static site before sharing with others.
- Keyboard map navigation: Tab into the map, arrow keys between places, Enter/Space to select. The table provides the same place selection without navigating the map.
- Light/dark themes, mobile layout and source/coverage notes. No analytics, API keys, remote fonts, map tiles or live data calls.

## Included data

| Dataset | Period | Coverage |
|---|---|---|
| HCES consumption | 2023–24 | All 36 states/UTs |
| PLFS labour-force participation | 2025 | All 36; two age groups, sex and residence |
| ASI registered manufacturing | 2023–24 | All 36 |
| Time Use Survey | 2024 | All 36; nine activities, two measures, sex and residence |
| UDISE education | 2023–24 | All 36 |
| NFHS-5 health/nutrition | 2019–21 | 702 historical districts; 13 selected indicators |
| Census rural population/literacy/work | 2011 | Haryana's historical 21 districts plus Kota; rural only |
| Reported crop area | 2014 / 2015 | 285 historical districts in 13 states; 7,513 crop/season records |

The crop year selector keeps 2014 separate from 2015. Only Odisha and Sikkim have selected 2015 records. Missing crop/season combinations are **not** treated as zero. No production or yield data is inferred.

## Read the geography correctly

This is an exploratory visualization, **not an official boundary product**. State identities match the modern 36-unit arrangement, but the source's effective geometry date is unresolved. NFHS and crop district maps use roster-compatible community historical geometry; exact historical territories are not certified. Census uses its 2011 edition.

The display maps are generalized for browser performance. Source feature counts and join keys are retained; valid polygons and per-feature area change were checked during preparation. Some layers have mixed-source geometry and can retain seams. Do not use the SVG paths for spatial allocation or legal/cartographic boundary decisions.

Four NFHS Arunachal extents remain unresolved; a misassigned Mizoram row is excluded and six selected cells are masked. Census is not a complete national or urban dataset. Grey/hatched areas can be outside dataset coverage, outside the selected period, unreported or suppressed. The UI distinguishes these where source records are available.

Current Ladakh reconstruction remains deferred. MGNREGA conflicting snapshots, NFHS-6/UDISE 2024–25 reuse holds, and unavailable ECI exports are intentionally excluded. The app does not distribute state estimates over districts or convert district statistics into parliamentary estimates.

## Interpreting the insights

Ranks and medians are recomputed among reported places in the selected scope. The median weights each place equally. It is **not** an official India estimate or a population-weighted average. Published national values are read separately from the source's national tables. Percentage comparisons use percentage points; counts retain their stated units. Rank is not causal explanation or a judgement of overall performance.

## Project structure

```text
index.html                 Accessible app shell
src/app.js                 Controls, URL state, SVG map and interaction
src/engine.js              Pure selection, scales, summaries and CSV functions
src/style.css              Responsive light/dark design
data/catalog.json          Dataset adapters, measures, dimensions and caveats
data/*.json                Bundled verified data snapshots and manifests
data/maps/*.json           Generalized Mercator SVG paths with stable keys
licenses/                  Data, boundary and transformation notices
scripts/serve.mjs           Local server, localhost only
scripts/build.mjs           Portable static build
scripts/prepare_data.py     Optional source-to-display-map refresh
tests/*.test.mjs            Automated data and analytical regression tests
```

## Refreshing or extending the data

Ordinary development and deployment use the checked-in snapshots. Regenerating them additionally requires Python 3.12+ and `shapely==2.2.0`, plus the verified `india-data-sources` inventory folder from the research bundle:

```sh
python scripts/prepare_data.py --source ../india-data-sources
node --test tests/*.test.mjs
```

The refresh script retains source values, builds display paths and writes hashes and geometry checks. Add new datasets through that script and `data/catalog.json`; use stable join keys and an explicit edition. A name match alone is not proof of territorial equivalence. Do not replace an old boundary layer with current districts without a reviewed crosswalk.

## Git and hosting

The project is self-contained and has no credentials. All files are small enough for ordinary Git; Git LFS is not required. Generated `dist/`, caches and prior builds are ignored. A repeat build stages the previous `dist/` in a **To be deleted** review folder instead of deleting it.

The `Deploy India Atlas` workflow tests and builds the app, then deploys `dist/` to GitHub Pages on pushes to `main`. Enable **Settings → Pages → Source → GitHub Actions** in the destination repository before the first deployment. Pull requests also run the existing check workflow. The deployment job receives only Pages and OIDC write permissions; the build job has read-only repository access.

For another static host, use `node scripts/build.mjs` as the build command and **dist** as the publish directory. Asset paths are relative, including under a GitHub project URL such as `/india-atlas/`. No server backend is needed in production.

The first hosted publication is being prepared; a successful deployment and live URL have not yet been verified. ZIP copies omit `.git`; run `git init -b main` and `git add .` after extracting one if needed.

See [verification results](docs/verification.json) for the executed checks. The optional `tests/browser-qa.cjs` uses Playwright supplied separately: set `PLAYWRIGHT_MODULE` to your installed module path and, if necessary, `CHROME_PATH` to the browser executable. It writes evidence to ignored `work/browser-checks/`. Set `APP_URL` to the running app URL; the same checks cover root and project-subpath hosting.

## Licences

Application code: [MIT](LICENSE). **Data and geometry are not relicensed under MIT.** See [data notices](licenses/NOTICE.txt), [boundary notices](licenses/boundary-NOTICE.txt), and [display-map modifications](licenses/DISPLAY-MAPS.txt). Preserve GODL/MoSPI attribution and the applicable CC BY and ODbL conditions, including share-alike obligations for derived boundary databases. The source/coverage dialog links to every official dataset.
