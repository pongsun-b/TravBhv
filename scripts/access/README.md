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
