# Bangkok walk-isochrone builder

Offline pipeline for the public `/access/` map. The site build does not run it.

```bash
python3 -m venv scripts/access/.venv
scripts/access/.venv/bin/pip install -r scripts/access/requirements.txt
scripts/access/.venv/bin/python scripts/access/build.py
```

Walk speed defaults to **4.0 km/h** (typical urban walk in heat). `config.yaml` also precomputes 3.6 (slower) and 4.5 (brisk). The map UI switches those layers; GitHub Pages cannot recompute live.

The comparison layer `primal_15.geojson` (stations reachable in 15 minutes) is built from the existing per-station isochrones, without re-running OSM:

```bash
scripts/access/.venv/bin/python scripts/access/primal.py
```

`--fresh` ignores `scripts/access/cache/` and re-downloads OSM.

Outputs land in `access-data/` (GeoJSON + 16:9 PNG). The site loads simplified copies of the layers from
`site/static/geo/`.

## Package versions

The package versions used for the published layers were not recorded. `requirements.txt` therefore pins
every package to the newest release available on 2 September 2026, the day `build.py` pulled the
OpenStreetMap data for those layers. With these versions `primal.py` gives the same shapes as
`access-data/primal_15.geojson`, which it first built on 12 September 2026. Tested with Python 3.13.

`requirements.in` lists the packages the scripts import directly. To move to newer versions, regenerate the pins with
[uv](https://docs.astral.sh/uv/) without the date limit, then rebuild the layers and compare them with
the published ones before committing:

```bash
uv pip compile scripts/access/requirements.in --universal --python-version 3.12 --annotation-style line -o scripts/access/requirements.txt
```

Dependabot leaves these pins alone on purpose, because every update means rebuilding the layers.
