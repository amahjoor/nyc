# Floors above the lobby

Run `node scripts/build-hotel-floors.mjs` with network access to refresh `dist/hotel-floors.js`. It downloads two sets of public data.

- [DCWP Issued Licenses](https://data.cityofnewyork.us/d/w7w3-xahh) supplies the building identification number (BIN) and borough, block and lot (BBL) for hotel licences. The script ignores placeholders and ambiguous BIN-to-lot matches.
- [DCP PLUTO](https://data.cityofnewyork.us/d/64uk-42ks) supplies the floor and building counts for those lots. [DCP's field definitions](https://s-media.nyc.gov/agencies/dcp/assets/files/pdf/data-tools/bytes/pluto_datadictionary.pdf#page=28) describe NumFloors as a count that can include a partial floor and can refer to the tallest structure. The game uses only the whole floors on single-building lots.

The December 2026 extract resolves 699 distinct BINs. Of 948 bundled place records classified as hotels, 632 have one of those numbers. Several records can describe the same premises. Some buildings have no available frontage or a different measured height in the game's [older city survey](https://data.cityofnewyork.us/d/u5j4-zxpn). These counts describe data coverage. They do not measure playable entrances, current availability or current prices.

Room numbers, rates, interiors and which storeys receive guests belong to the game. No guest list, security details or private floor plans are used.
