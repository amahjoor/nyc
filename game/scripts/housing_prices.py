"""Local rent and sale benchmarks for the residential catalog."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import csv
import gzip
from io import StringIO
import re
from statistics import median
from subprocess import run
from urllib.parse import urlencode
from urllib.request import urlopen

# A public copy of HUD's FY 2026 national schedule, published by Clark County.
RENT_PDF = "https://www.clarkcountynv.gov/assets/documents/residents/assistance_programs/fy2026-small-area-fmr-schedule.pdf"
SALES = "https://data.cityofnewyork.us/resource/w2pb-icbu.csv"


def cached_bytes(url, path):
    if path.exists():
        return path.read_bytes()
    with urlopen(url, timeout=90) as response:
        content = response.read()
    if content.startswith(b"\x1f\x8b"):
        content = gzip.decompress(content)
    if not content:
        raise ValueError("Empty housing price source: " + url)
    path.write_bytes(content)
    return content


def rent_schedule(cache):
    pdf = cached_bytes(RENT_PDF, cache / "fy2026-rents.pdf")
    text = run(["pdftotext", "-layout", "-", "-"], input=pdf, capture_output=True, check=True).stdout.decode()
    rents, in_nyc = {}, False
    for line in text.splitlines():
        if "-- ZIP Codes" in line:
            in_nyc = "New York, NY HUD Metro FMR Area" in line
        if in_nyc:
            for zipcode, *beds in re.findall(r"(\d{5})\.+\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)", line):
                rents[zipcode] = list(map(int, beds))
    return rents


def sale_samples(borough, cache):
    query = {"$select": "zip_code,building_class_category,gross_square_feet,sale_price",
             "$where": f"borough='{borough}' AND sale_date>='2025-01-01T00:00:00' AND sale_date<'2026-01-01T00:00:00' AND tax_class_at_time_of_sale in ('1','2')",
             "$limit": 50000}
    body = cached_bytes(SALES + "?" + urlencode(query), cache / f"2025-sales-{borough}.csv")
    samples = defaultdict(lambda: [[], [], []])
    for row in csv.DictReader(StringIO(body.decode("utf-8-sig"))):
        code = row["building_class_category"][:2]
        try:
            price = float(row["sale_price"].replace(",", ""))
        except ValueError:
            continue
        if price < 75000:
            continue
        if code in {"01", "02"}:
            try:
                sqft = float(row["gross_square_feet"].replace(",", ""))
            except ValueError:
                continue
            if sqft < 350 or not 35 <= price / sqft <= 10000:
                continue
            group, value = 0, price / sqft
        elif code in {"09", "10", "17"}:
            group, value = 1, price
        elif code in {"04", "12", "13", "15", "16"}:
            group, value = 2, price
        else:
            continue
        samples[borough][group].append(value)
        samples[row["zip_code"]][group].append(value)
    if any(not group for group in samples[borough]):
        raise ValueError("Incomplete residential sale benchmarks for borough " + borough)
    return samples


def compile_pricing(codes, cache):
    rents = rent_schedule(cache)
    samples = defaultdict(lambda: [[], [], []])
    with ThreadPoolExecutor(max_workers=4) as pool:
        for result in pool.map(lambda b: sale_samples(b, cache), "12345"):
            for key, categories in result.items():
                for target, values in zip(samples[key], categories):
                    target.extend(values)
    sales = {key: [round(median(group)) if len(group) >= 6 else 0 for group in groups] for key, groups in samples.items()}
    return {"rentYear": 2026, "saleYear": 2025,
            "rents": {z: rents[z] for z in sorted(codes) if z in rents},
            "sales": {z: sales[z] for z in sorted(set(codes) | set("12345")) if z in sales}}
