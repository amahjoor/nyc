# Chinatown and Little Italy

The streets use the game's existing NYC centre lines, building footprints and commercial addresses. The decorations are original interpretations of local examples. The business register supplies a trade and a location. It does not say which sign a shop currently has or what is in a particular room.

## Street check

In the city map, follow Mott south from Canal to Bayard and turn east on Pell. Return to Canal and walk up Mulberry toward Grand. Look along the block, then walk right up to a sign. Compare the same route at dusk.

| Stop | What to look for | Source |
| --- | --- | --- |
| Mott and Bayard | Cables with red lanterns spanning the street between actual walls | [Send Chinatown Love, 2021 annual report, p. 16](https://storage.googleapis.com/sendchinatownlove-assets/public/annual-report-2021/SCL_Annual_Report_2021_R3.pdf#page=16) |
| Pell and Doyers | Shop lettering visible both from across the street and along the pavement. Chinese descriptions refer to the trade, with business names alongside | [Chinatown Connections, p. 46](https://edc.nyc/sites/default/files/2025-07/NYCEDC-Chinatown-Connections-CCWG7-Presentation.pdf#page=46) |
| Canal, Mott and nearby intersections | Bilingual street names, including 勿街, 披露街 and 宰也街 | [Chinatown visitor map](https://www.explorechinatown.com/PDF/explorechinatownmap.pdf) and [NYC Small Business Services, p. 2](https://www.nyc.gov/assets/sbs/downloads/pdf/neighborhoods/avenyc-cdna-chinatown-tc.pdf#page=2) |
| Mulberry between Canal and Broome | Restaurant awnings, projecting signs, planters by outdoor seating, bulbs and pennants | [132 Mulberry, area photos, p. 6](https://gaviosrealty.com/wp-content/uploads/2020/11/11-20-20-132-MULBERRY-STREET-FLYER.pdf#page=6) and [Mulberry street view, p. 8](https://awp-architecture.com/content/7-labs/12-adjunct-visiting-professorship-the-cooper-union-new-york/the-cooper-union_design-iv_cianchetta.pdf#page=8) |

## Extending the signs

The coordinates in `dist/district-signs.js` and `dist/district-lights.js` are in game metres. The highlighted stretches follow roads in cells `0_0` and `0_1`. These are styling choices around specific streets. They do not define official neighborhood boundaries. Leave mixed streets mixed. A restaurant, a pharmacy and a watch shop need different signs.

In the fictional edition, look for two names belonging to one address. Try searching the handset for **鑊合** or **Wok Hop 17**. Both point to the same room. These are original jokes written for the game. The reference lettering includes [和合 on Mott Street](https://stkate.elsevierpure.com/ws/portalfiles/portal/39860095/nwav51_amp-omp_Cantonese_tse_h.pdf#page=13), [大班](https://www.taipanbakery.com/chinese-locations.html), [美麗華](https://mlwbakery.com/) and [貢茶](https://www.gongchatea.com/). For example, 鑊 is a wok, and the character 包 in 大包餅店 suggests a bun. The local edition keeps its original business names and descriptive subtitles.

The near model and distant sign atlas share the same lettering and colors. A second strip on the near lettering sheet supplies both sides of the projecting sign. The bundled [Noto Sans CJK TC Bold subset](../dist/assets/fonts/canal-tc-OFL.txt) contains the Chinese characters in `district-signs.js` and `places.js`. Update the subset when adding a character. Check the result on a browser without system CJK fonts.

Run `node --test tests/district-signs.test.js tests/street-signs.test.js tests/storefronts.test.js tests/stands.test.js` from the game directory.
