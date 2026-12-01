"""Build the playable housing sample from NYC Planning lots, OTI footprints and the game's street centerlines."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
import hashlib
import json
import math
from pathlib import Path
import re
from time import sleep
from urllib.parse import urlencode
from urllib.error import HTTPError
from urllib.request import urlopen
from housing_prices import compile_pricing

DIST = Path(__file__).resolve().parents[1] / "dist"
PLUTO = "https://data.cityofnewyork.us/resource/64uk-42ks.json"
FOOTPRINTS = "https://data.cityofnewyork.us/resource/5zhs-2jue.json"
AREAS = [
    ("SoHo", 40.7235, -74.0015), ("Tribeca", 40.7181, -74.0086), ("Lower East Side", 40.7186, -73.9892),
    ("East Village", 40.7284, -73.9826), ("West Village", 40.7338, -74.0041), ("Chelsea", 40.7464, -74.0001),
    ("Hell's Kitchen", 40.7625, -73.9938), ("Upper West Side", 40.7845, -73.9783),
    ("Upper East Side", 40.774, -73.9554), ("Harlem", 40.8105, -73.9458), ("Inwood", 40.867, -73.922),
    ("Battery Park City", 40.7112, -74.0167), ("Brooklyn Heights", 40.696, -73.996),
    ("Park Slope", 40.6724, -73.9771), ("Bedford-Stuyvesant", 40.6843, -73.9412),
    ("Williamsburg", 40.7183, -73.958), ("DUMBO", 40.7031, -73.9893), ("Sunset Park", 40.645, -74.003),
    ("Bay Ridge", 40.6247, -74.0297), ("Flatbush", 40.6474, -73.9567), ("Coney Island", 40.5767, -73.988),
    ("Long Island City", 40.7465, -73.956), ("Astoria", 40.764, -73.921), ("Jackson Heights", 40.752, -73.885),
    ("Forest Hills", 40.7197, -73.8445), ("Flushing", 40.7587, -73.8245), ("Jamaica", 40.7047, -73.7884),
    ("Far Rockaway", 40.6016, -73.754), ("Bayside", 40.7635, -73.772), ("Mott Haven", 40.8099, -73.9227),
    ("Fordham", 40.858, -73.899), ("Riverdale", 40.894, -73.910), ("Parkchester", 40.8375, -73.8607),
    ("Pelham Bay", 40.8505, -73.8317), ("St. George", 40.643, -74.0794), ("Stapleton", 40.627, -74.078),
    ("West Brighton", 40.6314, -74.116), ("New Dorp", 40.5716, -74.1166), ("Tottenville", 40.5085, -74.241),
]
ORIGIN = json.loads((DIST / "city-index.json").read_text())["origin"]
RAD = math.pi / 180 * 6371008.8


def project(lon, lat):
    return ((lon - ORIGIN["lon"]) * RAD * math.cos(math.radians(ORIGIN["lat"])), (ORIGIN["lat"] - lat) * RAD)


def query(endpoint, params, cache):
    url = endpoint + "?" + urlencode(params)
    path = cache / (hashlib.sha256(url.encode()).hexdigest() + ".json")
    if path.exists():
        return json.loads(path.read_text())
    for attempt in range(4):
        try:
            with urlopen(url, timeout=90) as response:
                result = json.load(response)
            path.write_text(json.dumps(result))
            return result
        except OSError:
            if attempt == 3:
                raise
            sleep(1 + attempt)


def candidates(area, cache):
    name, lat, lon = area
    rows = query(PLUTO, {
        "$select": "bbl,address,latitude,longitude,borough,bldgclass,yearbuilt,numfloors,unitsres,garagearea,zipcode",
        "$where": f"latitude between {lat-.004} and {lat+.004} AND longitude between {lon-.005} and {lon+.005}"
                  " AND unitsres >= 1 AND numfloors >= 1 AND numbldgs = 1 AND yearbuilt between 1750 and 2013"
                  " AND address IS NOT NULL",
        "$order": "bbl", "$limit": 3500,
    }, cache)
    center = project(lon, lat)
    groups = {}
    for r in rows:
        if r["bldgclass"][0] not in "ABCDRLS":
            continue
        pos = project(float(r["longitude"]), float(r["latitude"]))
        group = (r["bldgclass"][0], int(float(r["numfloors"])) // 10)
        groups.setdefault(group, []).append((math.dist(center, pos), r))
    for group in groups.values():
        group.sort(key=lambda pair: pair[0])
    selected = []
    # Sample different building forms in the neighborhood before taking another of the same kind.
    for level in range(18):
        for group in groups.values():
            if level < len(group):
                selected.append((name, group[level][1]))
        if len(selected) >= 23:
            break
    return selected[:25]


@lru_cache(maxsize=160)
def roads_in(i, j):
    path = DIST / "roads" / f"{i}_{j}.json"
    return json.loads(path.read_text())["roads"] if path.exists() else []


def street_name(name):
    return re.sub(r"\b(\d+)(ST|ND|RD|TH)\b", r"\1", name.upper()).replace(" AVE.", " AVENUE").strip()


def nearest_street(x, z, address):
    best = None
    for i in range(math.floor((x-95)/1000), math.floor((x+95)/1000)+1):
        for j in range(math.floor((z-95)/1000), math.floor((z+95)/1000)+1):
            for road in roads_in(i, j):
                if road.get("kind") in ("motorway", "motorway_link", "trunk", "trunk_link"):
                    continue
                matches = street_name(address).endswith(" " + street_name(road["name"]))
                for (ax, az), (bx, bz) in zip(road["points"], road["points"][1:]):
                    dx, dz = bx-ax, bz-az
                    t = max(0, min(1, ((x-ax)*dx+(z-az)*dz)/max(.001, dx*dx+dz*dz)))
                    rx, rz = ax+t*dx, az+t*dz
                    gap = math.hypot(rx-x, rz-z)
                    score = gap + (0 if matches else 25)
                    if gap <= 95 and (best is None or score < best[0]):
                        best = (score, rx, rz)
    return best


def frontage(lot, footprints):
    x, z = project(float(lot["longitude"]), float(lot["latitude"]))
    road = nearest_street(x, z, lot["address"])
    if not road:
        return None
    options = []
    for fp in footprints:
        height = float(fp.get("height_roof") or 0) * .3048
        for polygon in fp["the_geom"]["coordinates"]:
            ring = [project(*p[:2]) for p in polygon[0]]
            signed = sum(a*bz-b*az for (a, az), (b, bz) in zip(ring, ring[1:]))
            for (ax, az), (bx, bz) in zip(ring, ring[1:]):
                length = math.hypot(bx-ax, bz-az)
                if length < 3.8:
                    continue
                tx, tz = (bx-ax)/length, (bz-az)/length
                nx, nz = (tz, -tx) if signed > 0 else (-tz, tx)
                mx, mz = (ax+bx)/2, (az+bz)/2
                dx, dz = road[1]-mx, road[2]-mz
                gap = math.hypot(dx, dz)
                facing = (dx*nx+dz*nz)/max(1, gap)
                if facing < .45 or gap > 90:
                    continue
                score = gap + (1-facing)*20 + math.hypot(mx-x, mz-z)*.25 - min(length, 16)*.22
                options.append((score, [round(v, 3) for v in [mx, mz, nx, nz, length, height]]))
    return min(options, key=lambda item: item[0])[1] if options else None


def parking_clearance(keys, cache, pool):
    def fetch(batch):
        where = f"bbl in ({', '.join(batch)})"
        try:
            return query(PLUTO, {"$select": "bbl,lotfront,bldgfront", "$where": where}, cache)
        except HTTPError as error:
            if error.code not in (502, 503, 504) or len(batch) < 2:
                raise
            mid = len(batch) // 2
            return fetch(batch[:mid]) + fetch(batch[mid:])
    clearance = {}
    for page in pool.map(fetch, [keys[i:i+20] for i in range(0, len(keys), 20)]):
        for row in page:
            lot, building = float(row.get("lotfront") or 0), float(row.get("bldgfront") or 0)
            if lot >= building > 0:
                clearance[str(int(float(row["bbl"])))] = round((lot - building) * .3048, 2)
    return clearance


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True, help="Directory for public API responses")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=4) as pool:
        lots = dict((str(int(float(r["bbl"]))), (name, r)) for area in pool.map(lambda a: candidates(a, args.cache), AREAS) for name, r in area)
        keys = sorted(lots)
        def fetch_shapes(ids):
            values = ",".join("'" + key + "'" for key in ids)
            return query(FOOTPRINTS, {"$select": "bin,mappluto_bbl,base_bbl,height_roof,the_geom",
                         "$where": f"mappluto_bbl in ({values}) OR base_bbl in ({values})", "$order": "bin", "$limit": 4500}, args.cache)
        shapes = {}
        for page in pool.map(fetch_shapes, [keys[i:i+35] for i in range(0, len(keys), 35)]):
            for fp in page:
                for key in {fp.get("mappluto_bbl"), fp.get("base_bbl")}:
                    shapes.setdefault(key, []).append(fp)
        houses = [key for key in keys if lots[key][1]["bldgclass"][0] in "AB"]
        clearance = parking_clearance(houses, args.cache, pool)
    rows = []
    for key, (area, lot) in lots.items():
        door = frontage(lot, shapes.get(key, []))
        if door:
            rows.append([key, area, lot["address"].title(), lot["bldgclass"], int(lot["yearbuilt"]),
                         int(float(lot["numfloors"])), int(lot["unitsres"]), int(float(lot.get("garagearea") or 0)), *door, clearance.get(key, 0), lot.get("zipcode") or ""])
    if len(rows) < 200 or len({r[0][0] for r in rows}) != 5:
        raise ValueError(f"Incomplete city coverage ({len(rows)} buildings)")
    data = {"fields": ["bbl","neighborhood","address","class","year","floors","units","garageSqFt","frontX","frontZ","normalX","normalZ","frontWidthM","roofHeightM","lotFrontMinusBuildingFrontM","zip"],
            "pricing": compile_pricing({r[-1] for r in rows}, args.cache), "lots": sorted(rows)}
    (DIST / "residential-lots.json").write_text(json.dumps(data, separators=(",", ":"))+"\n")
    print(f"{len(rows)} street-facing buildings in {len(set(r[1] for r in rows))} neighborhoods")


if __name__ == "__main__":
    main()
