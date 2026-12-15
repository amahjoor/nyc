# City storefront survey

Run `node scripts/storefront-survey.mjs` from `game/` to refresh this table or append `--check` to verify it. The inputs are the bundled places 2026-11-17 and shops 2026-11-17 indexes and their cells.

The game loads 87,140 place records across 105 trades. 81,937 in 96 trades can request an interior from 52 base styles. The game still needs enough wall and floor space at the door. These counts include public buildings and multiple records in one building. They do not describe every business currently open in New York.

For each eligible trade the survey plans up to 32 real addresses at even intervals in the source files. Each sits in the same 7 × 12 m rectangular shell. 96 trades produced multiple arrangements. 0 produced one.

- **Source** counts records as imported. **Game** ranks them after the game resolves trades from business names.
- **Plans** counts arrangements of solid fixtures, including seating direction and size. Positions and dimensions are rounded to 25 cm. Identical objects can trade places without affecting the count.
- **Finishes** counts combinations of fixture colors, stock, floor, walls and light. The address, shop name, signs, random seed and people are excluded. A different count alone does not establish that rooms feel different in play.
- A dash marks trades without a shop room. Checks for door placement, navigation and service run separately.

| Rank | Trade | Game | Source | Base style | Sample | Plans | Finishes |
| ---: | --- | ---: | ---: | --- | ---: | ---: | ---: |
| 1 | american | 8,560 | 9,093 | diner | 32 | 12 | 9 |
| 2 | bodega | 7,422 | 7,531 | bodega | 32 | 9 | 12 |
| 3 | salon | 7,201 | 7,201 | salon | 32 | 4 | 4 |
| 4 | repair | 3,320 | 2,674 | workshop | 32 | 15 | 10 |
| 5 | school | 2,918 | 2,918 | lobby | 32 | 8 | 7 |
| 6 | nails | 2,312 | 2,312 | nails | 32 | 8 | 5 |
| 7 | coffee | 2,300 | 2,172 | coffee | 32 | 9 | 9 |
| 8 | chinese | 2,291 | 2,291 | takeout | 32 | 22 | 12 |
| 9 | barber | 2,091 | 2,091 | barber | 32 | 4 | 4 |
| 10 | pizza | 1,850 | 1,575 | pizza | 32 | 20 | 17 |
| 11 | clothes | 1,759 | 1,722 | clothes | 32 | 9 | 32 |
| 12 | latin | 1,746 | 1,757 | steamtable | 32 | 9 | 6 |
| 13 | parking | 1,684 | 1,684 | – | – | – | – |
| 14 | secondhand | 1,653 | 3,894 | cases | 32 | 13 | 9 |
| 15 | liquor | 1,560 | 1,560 | liquor | 32 | 8 | 5 |
| 16 | mexican | 1,401 | 1,409 | takeout | 32 | 9 | 8 |
| 17 | fruitstand | 1,395 | 1,395 | – | – | – | – |
| 18 | bar | 1,345 | 1,358 | bar | 32 | 15 | 11 |
| 19 | phones | 1,310 | 600 | tech | 32 | 9 | 8 |
| 20 | bank | 1,145 | 1,145 | bank | 32 | 2 | 10 |
| 21 | japanese | 1,139 | 1,041 | sushi | 32 | 11 | 9 |
| 22 | bodyshop | 1,103 | 898 | workshop | 32 | 6 | 6 |
| 23 | laundromat | 1,069 | 1,069 | laundromat | 32 | 8 | 8 |
| 24 | bakery | 1,062 | 1,064 | bakery | 32 | 8 | 5 |
| 25 | supermarket | 1,041 | 1,041 | market | 32 | 4 | 6 |
| 26 | hotel | 948 | 948 | hotel | 32 | 11 | 4 |
| 27 | italian | 938 | 987 | fine | 32 | 30 | 10 |
| 28 | grocery | 918 | 923 | market | 32 | 4 | 8 |
| 29 | sandwiches | 913 | 913 | takeout | 32 | 13 | 11 |
| 30 | dealer | 888 | 888 | – | – | – | – |
| 31 | mediterranean | 881 | 882 | halal | 32 | 13 | 14 |
| 32 | jewelry | 859 | 405 | jewelry | 32 | 4 | 8 |
| 33 | chicken | 768 | 726 | takeout | 32 | 8 | 7 |
| 34 | asian | 760 | 761 | takeout | 32 | 13 | 12 |
| 35 | caribbean | 723 | 725 | steamtable | 32 | 8 | 6 |
| 36 | gym | 707 | 674 | gym | 32 | 5 | 5 |
| 37 | clinic | 680 | 680 | waiting | 32 | 18 | 19 |
| 38 | dentist | 662 | 662 | waiting | 32 | 20 | 21 |
| 39 | burgers | 656 | 534 | takeout | 32 | 7 | 6 |
| 40 | electronics | 627 | 592 | electronics | 32 | 11 | 6 |
| 41 | donuts | 612 | 526 | bakery | 32 | 4 | 3 |
| 42 | pharmacy | 568 | 568 | pharmacy | 32 | 2 | 4 |
| 43 | cleaners | 547 | 547 | cleaners | 32 | 6 | 3 |
| 44 | juice | 511 | 531 | coffee | 32 | 2 | 2 |
| 45 | butcher | 435 | 435 | butcher | 32 | 18 | 4 |
| 46 | indian | 432 | 434 | takeout | 32 | 11 | 10 |
| 47 | korean | 419 | 420 | sushi | 32 | 7 | 5 |
| 48 | icecream | 393 | 393 | bakery | 32 | 7 | 5 |
| 49 | optician | 385 | 385 | optician | 32 | 7 | 6 |
| 50 | pawn | 372 | 266 | pawn | 32 | 10 | 6 |
| 51 | smoke | 352 | 352 | smoke | 32 | 6 | 11 |
| 52 | storage | 343 | 343 | – | – | – | – |
| 53 | thai | 339 | 339 | takeout | 32 | 11 | 10 |
| 54 | gifts | 326 | 326 | gifts | 32 | 7 | 5 |
| 55 | french | 317 | 317 | fine | 32 | 29 | 13 |
| 56 | kosher | 303 | 331 | steamtable | 32 | 8 | 8 |
| 57 | variety | 299 | 299 | aisles | 32 | 8 | 7 |
| 58 | dispensary | 281 | 281 | smoke | 32 | 12 | 18 |
| 59 | florist | 280 | 280 | florist | 32 | 24 | 4 |
| 60 | furniture | 278 | 278 | store | 32 | 12 | 8 |
| 61 | produce | 264 | 264 | market | 32 | 4 | 6 |
| 62 | newsstand | 263 | 263 | – | – | – | – |
| 63 | shoes | 253 | 253 | shoes | 32 | 12 | 32 |
| 64 | massage | 244 | 244 | waiting | 32 | 17 | 21 |
| 65 | bagels | 243 | 244 | bakery | 32 | 7 | 5 |
| 66 | postoffice | 240 | 240 | postoffice | 32 | 7 | 4 |
| 67 | european | 237 | 238 | diner | 32 | 12 | 9 |
| 68 | fishmarket | 235 | 235 | fishmarket | 32 | 15 | 4 |
| 69 | seafood | 233 | 233 | fine | 32 | 27 | 9 |
| 70 | hardware | 229 | 229 | hardware | 32 | 11 | 9 |
| 71 | library | 226 | 226 | lobby | 32 | 4 | 6 |
| 72 | tow | 221 | 221 | – | – | – | – |
| 73 | firehouse | 219 | 219 | lobby | 32 | 4 | 4 |
| 74 | club | 205 | 205 | club | 32 | 11 | 6 |
| 75 | pub | 196 | 196 | bar | 32 | 6 | 3 |
| 76 | vet | 192 | 192 | waiting | 32 | 17 | 16 |
| 77 | carwash | 177 | 177 | – | – | – | – |
| 78 | bikes | 173 | 163 | bikes | 32 | 6 | 14 |
| 79 | department | 173 | 173 | clothes | 32 | 8 | 32 |
| 80 | copyshop | 161 | 161 | copyshop | 32 | 7 | 3 |
| 81 | books | 160 | 160 | books | 32 | 11 | 6 |
| 82 | pets | 160 | 160 | pets | 32 | 18 | 9 |
| 83 | cosmetics | 158 | 158 | cosmetics | 32 | 19 | 10 |
| 84 | gas | 153 | 153 | – | – | – | – |
| 85 | bbq | 146 | 146 | takeout | 32 | 9 | 8 |
| 86 | tattoo | 142 | 142 | tattoo | 32 | 6 | 3 |
| 87 | college | 131 | 127 | lobby | 32 | 8 | 4 |
| 88 | museum | 122 | 122 | lobby | 32 | 4 | 4 |
| 89 | steakhouse | 104 | 105 | fine | 32 | 28 | 9 |
| 90 | stationery | 102 | 80 | gifts | 32 | 3 | 2 |
| 91 | african | 101 | 101 | steamtable | 32 | 11 | 10 |
| 92 | police | 96 | 96 | lobby | 32 | 8 | 3 |
| 93 | ferry | 79 | 79 | – | – | – | – |
| 94 | housewares | 78 | 78 | aisles | 32 | 10 | 6 |
| 95 | cinema | 71 | 71 | cinema | 32 | 15 | 3 |
| 96 | music | 69 | 53 | music | 32 | 7 | 9 |
| 97 | sports | 64 | 64 | clothes | 32 | 2 | 29 |
| 98 | hospital | 62 | 62 | lobby | 32 | 4 | 4 |
| 99 | toys | 61 | 61 | aisles | 32 | 9 | 6 |
| 100 | tailor | 60 | 60 | tailor | 32 | 6 | 3 |
| 101 | travel | 59 | 59 | waiting | 32 | 8 | 15 |
| 102 | art | 56 | 56 | gifts | 32 | 6 | 3 |
| 103 | theatre | 54 | 54 | cinema | 32 | 16 | 4 |
| 104 | courthouse | 38 | 38 | lobby | 32 | 4 | 2 |
| 105 | bags | 33 | 33 | clothes | 32 | 2 | 12 |
