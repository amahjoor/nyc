# Business and wardrobe names

The two place catalogs list individual locations, including branches and unnamed trade records. Coordinates use the game’s world metres. Rows with empty registered names have no trade name in the source. Civic facilities such as public libraries retain their mapped identities.

| Catalog | Coverage |
| --- | --- |
| [City and state registers](places.csv) | 70,953 commercial locations |
| [Additional OpenStreetMap shops](shops.csv) | 12,056 commercial locations |
| [Recurring names](branches.csv) | 911 names recorded at four or more mapped sites |
| [Archive wardrobe](wardrobe.csv) | 505 catalog entries, including matching suit pieces |

Chains share a fictional identity across locations. Independent names keep the wording of their source sign and change a familiar sound, phrase or trade word. When no source name exists, a business gets a short name based on its trade and position. Original tenants in vacant units have separate fictional names. Directions use the same mapped coordinates in either edition. Repeated names and overlapping records can appear in both source datasets.

The branch review ranks names from the two in-game registers. It groups accents, punctuation and spacing, counts points within 15 metres of a previously counted point once, and excludes blank names and `N/A`. These figures estimate repeated signs in the game. Two unrelated shops can have the same name and a store with multiple concessions can have many records. The [Center for an Urban Future chain survey](https://www.nycfuture.org/research/state-of-the-chains-2025) provided a separate check on major NYC retailers. The game keeps its own mapped locations.

The catalog build flags a new frequent name that needs a written sign, an inconsistent spelling across branches or a sign identical to its source. Add whole names to `dist/borough-signs.js`. Recurring brands can also have original lettering and two-color emblems in `dist/chain-signs.js`.

Run `node game/scripts/build-business-puns.mjs` to refresh the tables or add `--check` to detect drift. For an in-game comparison, run `npm --prefix game run dev`, enter the city and open **Pause → Settings → City → Business and fashion names**. Switching reloads the city on the same origin. Public desktop and web packages select fictional names automatically.

The OpenStreetMap-derived shop table is © OpenStreetMap contributors and distributed under ODbL 1.0. The game adds its local coordinates, classifications and fictional display names. The repository includes the distributed city data and transformation scripts. [OpenStreetMap copyright](https://www.openstreetmap.org/copyright) · [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/) · [Source catalogs and credits](../../README.md)

For questions about a particular sign, garment or logo, see the [brand and release research](../brand-parody-and-steam-release.md).
