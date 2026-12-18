// One identity per named business, shared by map search, signs and the
// handset. Coordinates are deliberately absent. Branches often have
// different register IDs, punctuation and incidental spacing.
import {branchSigns} from './borough-signs.js';

const key = text => text.toUpperCase().replace(/[’‘]/g,"'").replace(/\s*&\s*/g,' & ').trim().replace(/\s+/g,' ');

export const signKey=text=>text.toUpperCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu,'');

// Read the sign as a whole where the joke crosses word boundaries or
// a distinctive name deserves its own spelling.
const signs = new Map([
  ...branchSigns,
  ['Ora La Casa de las Flores','Flora La Casa de las Flores'], ['Ora La Casa de la Flores','Flora La Casa de las Flores'],
  ['Chez Ma Tante','Chez Ma Tarte'],
  ['La Petite Joie','La Pépite Joie'], ['La Petite Chambre','La Pépite Chambre'],
  ['Le Petit Garage','Le Petit Virage'],
  ['Le Petit Chandelier','Le Petit Champ’d’Air'], ['La Belle Tasse','La Belle Terrasse'],
  ['La Boulangerie','La Boule en Joie'], ['Jacques Brasserie','Jacques Brasse-Rit'],
  ['Empanada Papa','Empanada Papá Noel'],
  ['La Espiga Real Panaderia Deli','La Espiga Ideal Panadería Deli'],
  ['La Casa de Frida','La Casa de Frita'], ['La Casa del Pollo','La Brasa del Pollo'],
  ['La Casa del Pollo Peruano','La Brasa del Pollo Peruano'],
  ['La Casa del Pollo Peruano II','La Brasa del Pollo Peruano II'],
  ['La Casa del Pollo and Juice Bar','La Brasa del Pollo & Juice Bar'],
  ['El Sabor de la Vida','El Saber de la Vida'], ['El Sabor de mi Tierra Restaurant','El Saber de Mi Tierra'],
  ['El Rincón','El Rico Rincón'], ['La Fonda','La Onda'], ['La Casa Bella','La Masa Bella'],
  ['Santo Taco','Santo Antojo'], ['La Casa del Taco','La Masa del Taco'],
  ['Taco Mahal','Taco Majalapeño'], ['La Casa del Mofongo & Piano Bar','La Casa del MofonGroove'],
  ['El Comedor Restaurante','El Come-Dos Restaurante'],['Taqueria El Buchon','Taquería El Muchón'],
  ['Il Porto Ristorante','Il Piatto Ristorante'], ['Trattoria Toscana','Trattoria Tostana'],
  ['Piccola Cucina','Piccola Cucinema'], ['Piccola Cucina Osteria','Piccola Cucinema Osteria'],
  ['Pasticceria Rocco','Pasticceria Ciocco'],
  ['Osteria del Porto','Osteria del Porro'], ['Osteria Nonnino','Osteria NonnoVino'],
  ["L’Osteria","L’Osteria Allegra"], ['Osteria Carlina','Osteria Caramellina'],
  ['Osteria Carlina Tribeca','Osteria Caramellina Tribeca'], ['Caffè Bene','Caffè Benone'],
  ['Public Records','Public Re-Chords'], ['Jupiter Disco','Juniper Disco'], ['Petite Disco','Petit Disc’Oh'],
  ['House of Yes','Haus of Yes'], ['Elsewhere','Elsewear'], ['Good Room','Groove Room'],
  ['Avant Gardner','Avant Gardener'], ['Marquee','Mar-Key'],
  ['Le Bain / Boom / The Rooftop','Le Bass / Boom / The Roof Drop'],
  ['J.Crew','J.Sew'], ['DSW','D.S.Shoe'], ['COS','Cost'],
  ['Skechers','Stretchers'], ['HERM S','Hemès'], ['TREK','Treadk'],
  ['Mount Sinai Doctors','Mount Sign-Eye Doctors'], ['TEND','Tend-er'],
  ['WE BUY','We Bye'], ['V.I.M','V.I.Hem'], ['Nordstrom Rack','Nordstorm Rack'],
  ['Nordstrom','Nordstorm'], ['ARC\'TERYX','Arc’Terra'], ['Soft Swerve','Soft Serve & Swerve'],
  ["Auntie Anne's Pretzels","Auntie Knot’s Pretzels"], ['Oddfellows Ice Cream','Oddswallows Ice Cream'],
  ['Mala Project','Mala Prospect'], ['Bonchon','Bun Chon'], ['The Gyro Project','The Gyroject'],
  ["Wetzel's Pretzels","Wetzel’s Twists"], ['Bed Bath & Beyond','Bed Bath & Yawn'],
  ['Stretch Lab','Stretch Fab'], ['Allen Edmonds','Allen Hemmonds'], ['Free People','Fleece People'],
  ['Ray-Ban','Ray-Bend'], ['Moscot','Mosquint'], ['Specs for Less','Specs for Guess'],
  ['Shell','Shell Out'], ['Helms Bros','Helmets Bros'], ['Mango Mango Dessert','Mango Tango Dessert'],
  ['Rendr','RenDrip'], ['BP To Go','Beep To Go'], ['MEZEH','Mezeh More'],
  ['Greek Xpress','Greek Xpress-o'], ['Botte','Bottéga'], ['Fu Lai','Fu Lai Fry'],
  ['Mr. Bao','Mr. Baow'], ['The Ten Bells','The Ten Beers'], ['NOWON','Now Wonton'],
  ['Antique Garage','Antique Garbanzo'],
  ['RL Mercer Street','RL Merger Street'],
  ['Odd Sister','Odd Sizzter'],
  ['Ademi Coffee and Tea','A Demi Coffee & Tea'],
  ['Ms. Wu Savory Crepes','Ms. Wu Savory Capers'],
  ['Taste Point Dim Sum House','Taste Point Dim Sum More'],
  ['Kawa Ramen','Kawa Ramen Encore'],
  ['NY Soho Coffee','NY SoHo Coffee & Co.'],
  ['Bleecker Street Pizza','Bleecker Street Piezza'],
  ["Joe's Pizza","Joe’s Piece-a"],
  ['Best Pizza','Blessed Pizza'],
  ['Prince Street Pizza','Prince Slice Pizza'],
  ['Lombardi’s','Loafbardis'],
  ['Rubirosa','Rubirosauce'],
  ['Katz’s Delicatessen','Cats’ Delicatessen'],
  ['Russ & Daughters','Rye & Daughters'],
  ['Magnolia Bakery','Magnolia Bakelery'],
  ['Shake Shack','Shake Shanty'],
  ['Egg Shop','Egg Chop'],
  ['Eataly','Eatally'],
  ['The Dutch','The Brunch'],
  ['Soho Thai','So Thai'],
  ['Jing Fong','Jing Tongs'],
  ['Peking Duck House','Peeking Duck House'],
  ['Wo Hop','Wok Hop'],
  ['Vanessa’s Dumpling House','Vanessa’s Dumpling Haus'],
  ['Great NY Noodletown','Great NY Noodle Crown'],
  ['Nom Wah Tea Parlor','Nom Nom Wah Tea Parlor'],
  ['Nom Wah','Nom Nom Wah'], ['Nom Wah Restaurant','Nom Nom Wah'],
  ['Chinatown Tai Pan Bakery','Chinatown Pie Pan Bakery'],
  ['Noodle Village','Noodle Voyage'], ['Wonton Noodle','Won Ton of Noodles'],
  ['Tasty Dumpling','Tasty Yumpling'], ['Tasty Hand-Pulled Noodles','Tasty Handful of Noodles'],
  ['Grandma’s Dumpling House','Grandma’s Yumpling House'], ['Bao Noodle House','Take a Bao Noodle House'],
  ['North Dumpling','North Yumpling'], ['Shan Dong Dumpling','Shan Dong Yumpling'],
  ['Golden Manna Bakery','Golden Manna from the Oven'], ['White Swan Bakery','White Scone Bakery'],
  ['Dim Sum Go Go','Dim Sum Go Slow'], ['Maxi’s Noodle 3','Maxi’s Oodles 3'],
  ['Nan Xiang Xiao Long Bao','Nan Xiang Xiao Long Wow'],
  ['Los Tacos No. 1','Los Tacos No. Juan'],
  ['La Esquina','La Esquinoa'],
  ['Dos Toros','Dos Tostoros'],
  ['Taco Mix','Taco Remix'],
  ['Fay Da Bakery','Fay Dough Bakery'],
  ['Tous Les Jours','Tous Les Fours'],
  ['Le Botaniste','Le Bowl-taniste'],
  ['La Mercerie','La Merci-Rye'],
  ['BIBLIOTHEQUE','Bibliothèque & Cork'],
  ['BIBLIOTHEQUE CAFE & WINEBAR','Bibliothèque & Cork'],
  ['Coffee Project New York','Coffee Project Brew York'],
  ['Coffee Project NYC','Coffee Project Brew York'],
  ['Gregory’s Coffee','Gregrounds'],
  ['Think Coffee','Blink Coffee'],
  ['Joe Coffee','Joe To Go'],
  ['Birch Coffee','Perch Coffee'],
  ['Matto Espresso','Matto Expresso'],
  ['Le Cafe Coffee','Le Café Copy'],
  ['Black Fox Coffee','Black Froth Coffee'],
  ['Bluestone Lane','Brewstone Lane'],
  ['Cozy Tea','Coz-Tea'],
  ['Harney & Sons','Honey & Sons'],
  ['HEYTEA','Hi Tea'],
  ['Vivi Bubble Tea','Bibi Bubble Tea'],
  ['Kung Fu Tea','Kung Brew Tea'],
  ['Gong Cha','Gong Chai'], ['Cha Kee','Cha Key'], ['Bo Ky','Bowl Ky'],
  ['Hop Kee','Hop Tea'], ['Mei Lai Wah','Mei Lai Wow'],
  ['Mei Lai Wah Wonton Noodle','Mei Lai Wow Wonton Noodle'],
  ['Mission Chinese Food / Basement','Mission Chinese Mood'],
  ['Wo Hop 17','Wok Hop 17'], ['Wo Hop Kitchen','Wok Hop Kitchen'],
  ['Wo Hop Next Door','Wok Hop Next Door'], ['Da Gennaro','Da Gennaroll'],
  ['Da Nico Ristorante','Da Gnocchi Ristorante'], ['Osteria Barocca','Osteria Baroccoli'],
  ["Paesano's","Piesano’s"], ["Paesano's Pizza","Piesano’s Pizza"],
  ["Umberto's Clam House","Umberto’s Clam Chowse"], ['Il Cortile','Il Tortile'],
  ['Il Piccolo Bufalo','Il Pickle Bufalo'], ['Zia Maria','Zia Marinara'],
  ['Zia Maria Little Italy','Zia Marinara Little Italy'], ['Puglia','Pugliese'],
  ['La Nonna','La Nonna Stop'], ["Sofia's of Little Italy","Sofia’s of Little Eataly"],
  ['Casa Bella','Casa Mozzabella'], ["Aunt Jake's","Aunt Bake’s"],
  ['Bella Dental','Bella Gentle'], ['Chinatown Optical','Chinatown Optickle'],
  ['Gai Kitchen','Gai Kitch-In'], ['Tai Pan Bakery','Pie Pan Bakery'],
  ['Maman','Mamange'],
  ['Naya','Nayum'],
  ['Wonder','Wander'],
  ['Baya Bar','Baya Bowl'],
  ['Earthbar','Earth Jar'],
  ['Zesty NYC','Zestie NYC'],
  ['Seven Grams Caffe','Seventh Gram Caffè'],
  ['QKO','Q-Knockout'],
  ['Poke Bowl','Poké Roll'],
  ['Poke Sushi','Poké Swooshie'],
  ['Cava','Crava'],
  ['Sarku Japan','Searku Japan'],
  ['Chip City','Chip Citi'],
  ['SoBol','So Bowl'],
  ['COZY','Cosy'],
  ['Dig Inn','Dug Inn'],
  ['Dig','Dug'],
  ['Live Axe','Live Axes'],
  ['Bogota Latin Bistro','Bogotá Latin Bristro'],
  ['Commissary','Commissa-Rye'],
  ['Chop’t','Chop Stop'],
  ['By Chloe','By Chloaf'],
  ['7th Street Burger','7th Street Burgher'],
  ['Burger Joint','Burger Point'],
  ['Raising Cane’s','Raising Grains'],
  ['Cold Stone Creamery','Cold Cone Creamery'],
  ['Smashburger','Smooshburger'],
  ['Lenwich','Len Which?'],
  ['Jersey Mike’s','Jersey Bites'],
  ['Burger Village','Burger Pillage'],
  ['Buffalo Wild Wings Go','Buffalo Mild Wings Go'],
  ['Shah’s Halal Food','Shah’s Halal Mood'],
  ['Springbone Kitchen','Springroll Kitchen'],
  ['Teriyaki One','Teriyaki Won'],
  ['Edible Arrangements','Incredible Arrangements'],
  ['Happy Garden','Happy Wok Garden'],
  ['Luckin Coffee','Lucky Sip'],
  ['Guac Time','Guac O’Clock'],
  ['Russ & Daughters Cafe','Rye & Daughters Cafe'],
  ['Extra Space Management','Extra Space Mismanagement'],
  ['Trustorage Property Management','Trust Your Storage Management'],
  ['Local Locker','Local Lockup'],
  ['Stuf New York','Stuffed New York'],
  ['SP PLUS','SP Plush'],
  ['ECOATM','Echo ATM'],
  ['IMPARK','Impound Park'],
  ['LAZ PARKING NY/NJ','Lazy Parking NY/NJ'],
  ['LAZ PARKING NEW YORK/NEW JERSEY','Lazy Parking NY/NJ'],
  ['Propark America New York','Proparallel NY'],
  ['GGMC','GG Meter Co.'],
  ['BP','Beep'],
  ['Mavis Discount Tire','Mavis Discount Tired'],
  ['SPDI NYC','Speedy NYC'],
  ['Lidl','Littl'],
  ['Aldi','All Dee'],
  ['Stop & Shop','Stop & Chop'],
  ['Shop Fair','Shop Fare'],
  ['Shop Fair Supermarket','Shop Fare Supermarket'],
  ['Food Bazaar','Food Bizarre'],
  ['Food Universe','Food Multiverse'],
  ['Food Universe Marketplace','Food Multiverse Marketplace'],
  ['Foodtown','Moodtown'],
  ['Ideal Food Basket','Ideal Food Banquet'],
  ['City Fresh Market','City Fresher Market'],
  ['Morton Williams Supermarket','Moreton Williams Supermarket'],
  ['Associated','As-Sorted'],
  ['Purple Apple','Purple Appley'],
  ['Burlington','Purlington'],
  ['J.Crew Men’s Shop','J. Sew Men’s Shop'],
  ['Billionaire Boys Club','Billionaire Buys Club'],
  ['Live by the Sword Tattoo','Ink by the Sword Tattoo'],
  ['Stadium Goods','Stadium Hoods'],
  ['L Train Vintage','Elle Train Vintage'],
  ['2nd Street USA','Secondhand Street USA'],
  ['Grace Loves Lace','Lace Loves Grace'],
  ['Saturdays','Satin Days'],
  ['Suitsupply','Suit & Demand'],
  ['Herschel','Hershell'],
  ['UGG','Hugg'],
  ['Vans','Cans'],
  ['BAGGU Soho','Baggage SoHo'],
  ['Wolf & Badger','Woof & Badger'],
  ['Kate Spade New York','Kate Shade New York'],
  ['Alexander Wang','Alexander Woven'],
  ['Acne Studios','Acme Studios'],
  ['CB2','CB Too'],
  ['Muji','Moojii'],
  ['Aldo','All Toe'],
  ['Miniso','Mini Sew'],
  ['PacSun','Pack Sun'],
  ['Lululemon','Lululime'],
  ['Snipes','Stripes'],
  ['Naked & Famous Denim','Faded & Famous Denim'],
  ['Rainbow','Rain Bowtie'],
  ['Ulta Beauty','Ultra Beauty'],
  ['QB House USA','Queue B House USA'],
  ['QQ Nails & Spa','Cue Cue Nails & Spa'],
  ['SoHi Fellow Barber','SoHi Fellow Bobber'],
  ['Kinhouse Soho','Skinhouse SoHo'],
  ['Prince and Broad Salon','Rinse & Broad Salon'],
  ['Greene Street Dental','Gleam Street Dental'],
  ['OK Hardware','OK Hardwear'],
  ['Pearl River Mart','Purl River Mart'],
  ['Mystique Boutique','Mystitch Boutique'],
  ['Rudy’s Music Soho','Rudy’s Muse-ic SoHo'],
  ['Rough Trade','Rough Track'],
  ['Book Culture','Book Vulture'],
  ['The Strand','The Stand'],
  ['Strand Book Store','Stand Book Store'],
  ['Housing Works Bookstore Cafe','Housing Words Bookstore Cafe'],
  ['Retro Fitness','Metro Fitness'],
  ['Club Pilates','Club Pie Lattes'],
  ['Bond Vet','Beyond Vet'],
  ['Diamond Braces','Diamond Graces'],
  ['Warby Parker','Warby Peeker'],
  ['Lenscrafters','Lens Grafters'],
  ['Cohen’s Fashion Optical','Cohen’s Fashion Optickle'],
  ['E Z Pawn','Easy Pawns'],
  ['GEM Pawnbrokers','Gem Pawn Broke'],
  ['Clean Rite Center','Clean Bright Center'],
  ['M&T Bank','M & Fees Bank'],
  ['Flushing Bank','Flushing Balance'],
  ['Valley National Bank','Valley Rational Bank'],
  ['Northfield Bank','Northyield Bank'],
  ['Ridgewood Savings Bank','Ridgewood Shavings Bank'],
  ['Wireless Vision','Wireless Division'],
  ['Total Wireless','Total Wire Bliss'],
  ['Municipal Credit Union','Municipal Credit Reunion'],
  ['Apollo Bagels','Apollo Bagels 11'],
  ['Liberty Bagels','Liberty Belles Bagels'],
  ['Adobo Mexican Grill','A Doughbo Mexican Grill'],
  ['Guac Time Mexican Grill','Guac Around the Clock Mexican Grill'],
  ['Guacado Mexican Grill','Guac & Roll Mexican Grill'],
  ['Dragon King','Dragon Wing'],
  ['Pita Yeero','Pita Hero'],
  ['Panda Garden','Panda Guard Inn'],
  ['Ashley Stewart','Ashley Stitchart'],
  ['Dominique Ansel Bakery','Dominique Answirl Bakery'],
  ['Greca','Greeka'],
  ['Hirohisa','Hero Hisa'],
  ['Max Brenner','Max Blender'],
  ['One Medical','Won Medical'],
  ['Balthazar Bakery','Balthazar Bakelite'],
  ['Balthazar','Balthazart'],
  ['GameStop Store','GamePause'],
  ['NY Beauty Spa','NY Beauty Spot'],
  ['Maxwell Tribeca','Maxwell TriBeaker'],
  ['Keetsa','Keet Zzz'],
  ['Kartell','Cartell'],
  ['Store','The Storeroom'],
  ['Laundromat','Laundry Mat'],
  ['Grocery','Grossery'],
  ['Pizza','Piezza'],
  ['Smoke Shop','Smoke Stop'],
  ['Wine & Liquor','Wine & Liqueur'],
].map(([source,sign])=>[signKey(source),sign]));
export const wholeSign=name=>signs.get(signKey(name));

// Keep the distinctive stem. These are replacements for a word on a
// sign, never a replacement for the entire business around it.
// A whole trade word often has a better local double meaning than
// respelling a proprietor’s name. Match its accented spelling as well
// as the capital-only, unaccented version in a city license.
const wordplay = {
  TAQUERIA:'Taco Quería|Te Quería|Taquerisa', TORTILLERIA:'TortillArte', TORTILLA:'Tortillita',
  PANADERIA:'Panalegría|Pan y Poesía', PASTELERIA:'Pastel y Ría', DULCERIA:'Dulcerisa',
  CARNICERIA:'Carne Sería', PESCADERIA:'Pescado del Día', HELADERIA:'Heladería Mía',
  EMPANADA:'Empanadicta', EMPANADAS:'Empanadictas', AREPAS:'Arepasión', CERVECERIA:'CerveCerca',
  SALSAS:'Salsabores', COCINA:'Cocina con Alma|Cocinarte', CANTINA:'Canta y Cena|Cantinela',
  SABOR:'Saber|Saborazo', SABORES:'Saberes', SAZON:'Sa-Son|Corazón', RINCON:'Rincón con Sazón',
  FONDA:'Onda', MERCADO:'MercaTodo', RESTAURANTE:'RestaurArte',
  PELUQUERIA:'Pelo Quería', BARBERIA:'BarbArte', ZAPATERIA:'Zapatéate', FLORERIA:'Flor y Ría',
  RISTORANTE:'RistorArte|RisoRante', TRATTORIA:'Attrattoria', OSTERIA:'Tosteria|Past’eria',
  PASTICCERIA:'Pasticc’è', GELATERIA:'Gelat’Arte', CUCINA:'Cucinema', PANETTERIA:'Panetteria Mia',
  NONNA:'Nonna Stop', FORNO:'BuonForno', TAVOLA:'Favola', ENOTECA:'Vinoteca', CAFFE:'Caffè Amore',
  BOULANGERIE:'Boulangénie', PATISSERIE:'Pâtiss’Rire', BRASSERIE:'Brasse-Rires',
  BISTROT:'Bistr’Oh', CHEZ:'Chai', FROMAGERIE:'Fromagie', CREPERIE:'Crêpe et Ris',
};
const kitchenGroups=new Set(['food','cafe','dining','bar']);
const kitchenPhrases=/\b(?:LE PETIT|LA CASA DEL?|LA PETITE)\b/;
const kitchenNames={
  'LE PETIT':'L’Appétit', 'LA PETITE':'L’Appétite', 'LA CASA DEL':'La Masa del', 'LA CASA DE':'La Masa de',
};

const trades = {
  CAFETERIA:'Caffeinteria|Café Area', DELI:'Belly|Deli-ish|Deli-cious', DELICATESSEN:'Delicatesting', BODEGA:'Bodego', GROCERY:'Grossery|Grocer-Ease', GROCERIES:'Grosseries',
  GOURMET:'Gourmay|Gourmate', SUPERMARKET:'Soupermarket|Supermartian', MINI:'Minnie', MARKET:'Mark It|Marquet', MART:'Smart|Cart',
  PRODUCE:'Pro Juice', FRUIT:'Froot', MEAT:'Meet', MEATS:'Meets', BUTCHER:'Butcherly', FISH:'Fins', PANTRY:'Pan Tree',
  FOOD:'Mood|Good', FOODS:'Moods', ORGANIC:'Organik', FRESH:'Freshly|Fresher', BAGEL:'Beigel|Baggle', BAGELS:'Bae-gulls|Beigels',
  BAKERY:'Bakerye|Cakery|Bakeree', BAKESHOP:'Bakeshoppe', BREAD:'Bred', BUN:'Fun', BUNS:'Puns', BAKING:'Making',
  CAKE:'Bake', CAKES:'Bakes', PASTRY:'Pastry & Rye', DONUTS:'Dough-Nots', CREAMERY:'Dreamery', GELATO:'Gelat-Oh',
  RESTAURANT:'Resto|Rest & Rant|Restorant', CATERING:'Platering', CUISINE:'Cruisine', KITCHEN:'Kitsch-en|Kitchenette',
  GRILL:'Thrill|Griddle|Grillz', GRILLE:'Grill’d', DINER:'Finer|Dine-In', DINING:'Dine-In', BISTRO:'Brisk-o|Bistroh', STEAK:'Stake',
  STEAKHOUSE:'Stakehouse', SANDWICH:'Sandwichcraft', SANDWICHES:'Sandwitches', BBQ:'Bar-B-Cue', BARBECUE:'Bar-B-Cue',
  CHICKEN:'Chick-In|Kickin’', BURGER:'Burgher|Burger-ish', BURGERS:'Burghers', HOT:'Haute', WINGS:'Swings',
  SEAFOOD:'Seefood|Sea Mood', OYSTER:'Hoister', SHRIMP:'Shrimply', KABAB:'Kababble', KEBAB:'Kebabble',
  NOODLE:'Oodle', NOODLES:'Oodles', DUMPLING:'Dumplin’', DUMPLINGS:'Dumplins', RAMEN:'Ramen-dous|Ra-Menu',
  MOCHI:'Muchi', SUSHI:'Swooshi|Sushi Rollers', POKE:'Pokey', TERIYAKI:'Teriyummy', SAKURA:'Snakura', IZAKAYA:'Izakaya-ya',
  WOK:'Walk|Wok On', CHINA:'Chow-na', CHINESE:'Chineats', GARDEN:'Garden Wok|Gardenia', WOKS:'Walks',
  CHOW:'Show', RICE:'Nice', DUCK:'Luck', HONG:'Hon', FONG:'Tongs', PALACE:'Palate', DRAGON:'Drag Inn', PANDA:'Pan-Dough',
  SHANGHAI:'Shang-High', BEIJING:'Bei-Jingle', PEKING:'Peeking', LUCKY:'Plucky', GOLDEN:'Folden', PEARL:'Purl',
  THAI:'Tie|Thai Me', PHO:'Faux', INDIA:'Indi-Ah', SPICE:'Nice|Slice', CURRY:'Hurry', DOSA:'Dosa More',
  TACOS:'Taco Two|Taco-So', TACO:'Taco ’Bout', POLLO:'Polloco', PARRILLA:'Parrillita', DULCE:'Dulcecito',
  CASA:'Casita', PUEBLA:'Pueblita', MEXICO:'Mixico', MEXICAN:'Mexcellent',
  BELLA:'Mozzabella|Bell’Idea', BELLO:'Bellissimo', PASTA:'Pasta La', VINO:'Vino Vidi',
  PIZZA:'Piezza|Pisa|Pizza Pie', PIZZERIA:'Piezzeria|Pie-zzeria', SLICE:'Splice', PIE:'Pi', PIES:'Pieswise', OVEN:'Lovin’',
  ROAST:'Toast', ROASTERS:'Toasters', COFFEE:'Cawfee|Coffree|Coffee Break', CAFE:'Caffèine|Café Au Late', CAFÉ:'Caffèine',
  TEA:'Tee|Tease', JUICE:'Joose', JUICES:'Juicy', SMOOTHIE:'Smoothly', BEAN:'Been', ESPRESSO:'Expresso', LATTE:'Late', BUBBLE:'Double',
  BAR:'Barre|Jar|Bar None', TAP:'Tap Tap', PUB:'Hub', SPIRITS:'High Spirits', CELLARS:'Sellers', CELLAR:'Seller',
  BREWERY:'Brewstory', LIQUOR:'Quicker|Liqueur', LIQUORS:'Liqueurs|Liquids', BEER:'Bier', WINE:'Whine|Vine', WINES:'Vines|Whines',
  TAVERN:'Tavernacle|Cavern', LOUNGE:'Lounger|Lunge', CLUB:'Klub|Clubhouse', COCKTAIL:'Mocktail', CIGAR:'Seegar', SMOKE:'Smoulder',
  HAIR:'Hare|Hairloom|Hair Today', CUTS:'Cutz|Shortcuts', CUT:'Kut', CLIP:'Snip', CLIPPERS:'Snippers', FADE:'Shade', FADES:'Blades',
  BARBER:'Bobber|Barb-Hair', BARBERS:'Bobbers|Barburrs', BARBERSHOP:'Barber Chop|Barber Shoppe', BARBERIA:'Barbería Ya', SALON:'Saloon|Shear Salon',
  BEAUTY:'Beauté|Beauty Sleep', STYLE:'Styled', STYLES:'Stylz', UNISEX:'Uni-Snips', BRAID:'Braid-Off', BRAIDING:'Braid-In',
  LASH:'Flash', BROWS:'Browse', NAILS:'Nailz|Nailed It|Nail Art', NAIL:'Nailed|Nail It', POLISH:'Polished', THREADING:'Thread Inn',
  SPA:'Spot|Spaaah', SKIN:'Skin Deep', MASSAGE:'Message', WELLNESS:'Well Rested', CARE:'Cares', STUDIO:'Studioh|Studios', STUDIOS:'Studioh',
  DENTAL:'Gentle|Dent-All', DENTIST:'Dent Artist', DENTISTRY:'Dent Artistry', MEDICAL:'Medi-Call', PHARMACY:'Pharm & See', DRUGS:'Rx',
  PHYSICAL:'Fizzycal', HEALTH:'Healthier', CLINIC:'Cliniq', DOCTOR:'Doc', HOSPITAL:'Hospitality', OPTICAL:'Optickle', VISION:'Revision',
  FITNESS:'Fittish|Fit Nest', GYM:'Jim', PILATES:'Pie Lattes', YOGA:'Yo-Go', DANCE:'Dance-Off', TATTOO:'Tattoo You', INK:'Think',
  DIAMOND:'Shine-mond', JEWELRY:'Jewelree|Jewelry Box', JEWELERS:'Jewel Yours', JEWELS:'Joules', GOLD:'Bold', SILVER:'Sliver',
  FASHION:'Passion|Fashionably', FASHIONS:'Passions', DESIGN:'Re-Design', SHOE:'Shoo', SHOES:'Shooz|Shrews', SNEAKERS:'Sneakier',
  BOUTIQUE:'Bow-Tique|Bootique', WEAR:'Where', SPORTS:'Shorts', SPORT:'Short', VINTAGE:'Mint Age', TAILOR:'Taylor', TAILORS:'Taylors',
  FLOWER:'Flour', FLOWERS:'Flours', FLORIST:'Flor-ish', FLORAL:'Flor-All', PET:'Pet-Set', PETS:'Pet Set', PAWS:'Pause',
  FURNITURE:'Furnishings', DESIGNER:'Re-Designer', INTERIORS:'Inneriors', HOME:'Homey', GOODS:'Goodies', VARIETY:'Varieté',
  BOOKS:'Bookmarks', BOOK:'Booked', BOOKSTORE:'Book Story', MUSIC:'Muse-ic', RECORDS:'Re-Chords', RECORD:'Re-Chord', ART:'Heart', GALLERY:'Galley',
  HARDWARE:'Hardwear', TECH:'Tek', TECHNOLOGY:'Teknology', ELECTRONICS:'Electricks', WIRELESS:'Wire Bliss|Wire Mess', MOBILE:'Mo’ Bills',
  PHONE:'Fone', PHONES:'Fones', COMPUTER:'Compu-Tour', COMMUNICATIONS:'Common-ications', PRINT:'Imprint', COPY:'Carbon Copy',
  PARKING:'Sparking|Park-Inn|Park It', GARAGE:'Carage|Garage Mahal', TRANSPORT:'Transporter', TIRE:'Tired|Tyre', TIRES:'Tyres',
  AUTO:'Otto|Autoh!|Auto-Matic', AUTOS:'Ottos', AUTOMOTIVE:'Otto Motive', AUTOMOBILE:'Otto Mobile', MOTOR:'Motive', MOTORS:'Motives',
  CAR:'Kar', CARS:'Stars', COLLISION:'Collision Course|Precision', BODY:'Buddy', REPAIR:'Re-Pear|Re-Purr', REPAIRS:'Re-Pears', TOWING:'Toe-In',
  TOURS:'Detours', CAB:'Cabby', GAS:'Gasp', STOP:'Pit Stop', BIKES:'Spikes', BIKE:'Bikeable', WASH:'Splash|Suds', CLEAN:'Gleam',
  CLEANERS:'Gleamers|Squeaky Cleaners', LAUNDROMAT:'Laundry Mat|Laundro-Matic', LAUNDRY:'Lawn Dry|Laundry Day', DRY:'Try',
  STORAGE:'Store Age|Storehouse', LOCKER:'Lockup', LOCKSMITH:'Lock Myth', PAWN:'Yawn', PAWNBROKERS:'Pawn Broke', BANK:'Bankroll',
  SAVINGS:'Shavings', CREDIT:'Credible', FINANCIAL:'Fine-ancial', HOTEL:'Suite Hotel|Hotell', SUITES:'Sweets', INN:'Innside|In',
  HOUSE:'Haus|House Rules', ROOM:'Bloom', COURT:'Sport', LOFT:'Lofty', STATION:'Stationery', SHOP:'Chop|Shoppe', STORE:'Storefront|More',
};

// Neighborhoods, local expressions, colors and other recurring stems.
// Prefer these to a generic trade ending so two neighboring delis differ.
const roots = {
  MANHATTAN:'Manhat-Ten|Manhattanite', BROOKLYN:'Brookline|Boroughklyn', BKLYN:'BKLine', BRONX:'The Bronks', QUEENS:'Queenside',
  SOHO:'So High|SewHo', HARLEM:'Starlem', EAST:'Feast', WEST:'Best', NORTH:'Worth', SOUTH:'Southpaw', NEW:'Knew|Nu',
  HUDSON:'Sudson', BROADWAY:'Broadweigh|Broad Play', MERCER:'Merger', SPRING:'Swing', UNION:'Reunion', ASTORIA:'A Story-A',
  CENTRAL:'Cent-Roll', FLUSHING:'Blushing', WILLIAMSBURG:'Williamsburger', WASHINGTON:'Wash-In-Ton', TRIBECA:'TryBeCa',
  VILLAGE:'Village-ish', ISLAND:'Aisle Land', BEACH:'Peach', BAY:'Bae', PARK:'Spark', PARKWAY:'Park Weigh',
  AVENUE:'Avenue New', STREET:'Sweet', PLAZA:'Piazza', SQUARE:'Squared', CORNER:'Korner', HILL:'Thrill', HEIGHTS:'Bites',
  FIRST:'Furst', SECOND:'Seconds', THIRD:'Thirds', FIFTH:'Fitth', TOP:'Pop', FINE:'Finer', GOOD:'Goods', BEST:'Better',
  BETTER:'Best', LITTLE:'Littler', BIG:'Bigg', GREAT:'Grate', SUPER:'Souper', SPECIAL:'Extra Special', PERFECT:'Purrfect',
  FACTORY:'Factor E', CROWN:'Crowne', ROYAL:'Royale', KING:'Kingpin', KINGS:'Crowns', QUEEN:'Queen Bee', PRINCE:'Prints',
  PRINCESS:'Printcess', EMPIRE:'Entire', CITY:'Citi|City Limits', METRO:'Retro', MIDTOWN:'Midtone', MAIN:'Mane', HIGH:'Hi',
  SUN:'Son', SUNNY:'Sonny', MOON:'Spoon', DAY:'Dae', NIGHT:'Knight', STAR:'Stir', STARS:'Stirs', LIGHT:'Lite',
  RED:'Read', BLUE:'Bleu', GREEN:'Greene', BLACK:'Black Tie', WHITE:'Whiteout', PINK:'Pinkie', ROSE:'Rosé', JADE:'Jaded',
  FAMILY:'Familee', BROTHERS:'Bros', SONS:'Suns', FRIENDS:'Frends', WORLD:'Whirled', ONE:'Won', TWO:'Too',
  THREE:'Tree', FOUR:'For', FIVE:'High Five', EIGHT:'Ate', SEVEN:'Heaven', NINE:'Fine', DOUBLE:'Double Up',
  ONLY:'One & Only', SPECIALTY:'Special Tea', VALUE:'Val-U', DEAL:'Re-Deal', DISCOUNT:'Dis-Count', DOLLAR:'Dollah',
  FAST:'Faster', QUICK:'Quik', PRIME:'Thyme', SMART:'Smarty', EASY:'E-Z', PLUS:'Plush', CENTER:'Centre Stage',
  STARLIGHT:'Stir Light', SERVICE:'Serve-Us', SERVICES:'Serve-Us', EXPRESS:'Espress', MANAGEMENT:'Managed', GROUP:'Groove',
  INTERNATIONAL:'Inter-Nation', STANDARD:'Standout', MAX:'Maxx', UNIONDALE:'Union Deal', UNITED:'Untied', CHOICE:'Choice Cut',
  SWEET:'Suite', SALT:'Salted', TASTE:'Taste Bud', TASTY:'Tastier', SPOT:'Dot', ROY:'Royale', GRAND:'Grande', PLAINS:'Planes',
  CAFE:'Caffèine', NATURAL:'Naturally', HAPPY:'Snappy', LOVE:'Luv', SOUL:'Sole', BELLE:'Bell', MISS:'Ms.', ANGEL:'Angle',
  PARIS:'Pairee', FRENCH:'Fringe', ITALY:'Eat-aly', ITALIAN:'Eat-alian', MILANO:'Mealano', PARADISE:'Pair O’ Dice',
  VILLA:'Villita', BON:'Bonne', SAN:'Sun', DON:'Dawn', LUNA:'Loona', SOL:'Soul', MAR:'Maré', FLOR:'Florita', BUENA:'Buenísima',
  MAGIC:'Magik', ORIGINAL:'Origins', UNIQUE:'You-Nique', CLASSIC:'Classique', MODERN:'Moderne', FUSION:'Few-Sion',
  FORTUNE:'Four Tune', SUNRISE:'Sun-Ryes', SUNSET:'Sunsit', TIGER:'Tyger', DRAGONFLY:'Dragon Fry', FLY:'Fry', BEAR:'Bare',
  PAPER:'Pay Per', FANTASY:'Fancy', LIFE:'Live', PEACE:'Piece', CITYWIDE:'City Wi-Fi', CAFFEINE:'Caffeend',
};
const local = {
  BROOKLYN:{cafe:'Brewklyn',bar:'Brewklyn',food:'Cooklyn',dining:'Cooklyn',books:'Booklyn',pizza:'Brooklynne'},
  SOHO:{cafe:'SoHo-Hot',bar:'So High',bakery:'DoughHo',clothes:'SewHo',salon:'GlowHo',hotel:'SnoHo'},
  MANHATTAN:{bar:'Manhattan Neat',cafe:'Beanhattan',dining:'Man-Eatin’',bakery:'Bunhattan',barber:'Manehattan'},
  EAST:{bakery:'Yeast',dining:'Feast',food:'Feast',bar:'Yeast',salon:'Ease'},
  NEW:{cafe:'Brew',bar:'Brew',food:'Chew',dining:'Chew',barber:'Crew',clothes:'Sew',shoes:'Shoe',laundromat:'Renew'},
  QUEENS:{salon:'Queens of Curl',cafe:'Beans',laundromat:'Cleans'},
  GREEN:{cafe:'Bean',food:'Greens',dining:'Greens',cleaners:'Clean'},
  FIRST:{bar:'Thirst',cafe:'Thirst',salon:'Frizz',barber:'First Cut'},
  BROADWAY:{bakery:'Breadway',pizza:'Breadway',cafe:'Brewway',bar:'Brewway'},
  PARK:{parking:'Parked',repair:'Spark',bar:'Bark'},
  STREET:{bodega:'Street Eats',bakery:'Sweet',clothes:'Streetwear',parking:'Fleet'},
  CITY:{bar:'Sip City',coffee:'Sip City',barber:'Clip City',salon:'Snip City',books:'Lit City'},
  WEST:{food:'Zest',dining:'Zest',barber:'West Sideburns'},
  GREAT:{dining:'Grate',bakery:'Crêpe',pizza:'Grate'},
  BEST:{barber:'Best Trim',salon:'Tressed',clothes:'Dressed',food:'Zest',dining:'Zest'},
  LITTLE:{food:'Griddle',bar:'Tipple',bakery:'Brittle',books:'Lit-tle'},
  BIG:{pizza:'Big Slice',bakery:'Fig',cafe:'Big Sip',bar:'Big Swig'},
  ROSE:{bakery:'Rolls',salon:'Rose Gold',bar:'Rosé'},
  PERFECT:{salon:'Perm-fect',barber:'Hairfect',nails:'Polish Perfect'},
  CROWN:{dentist:'Crown Up',barber:'Crown Cut',salon:'Crown Curl'},
  ROYAL:{barber:'Royal Flush',salon:'Royal Brush',bakery:'Roll-yal'},
  KING:{barber:'King Clip',market:'King Sized',chicken:'Wing',bakery:'King Cake'},
  HOUSE:{bar:'House Pour',coffee:'House Blend',dining:'Haus',food:'Haus'},
  CAFETERIA:{latin:'Café y Teoría',mexican:'Café y Teoría',caribbean:'Café y Teoría'},
  GOLDEN:{bakery:'Golden Crust',chinese:'Foldin’',pizza:'Golden Crust',salon:'Golden Locks'},
  WORLD:{bar:'Whirled',cafe:'Whirled',salon:'Curled'},
  STAR:{coffee:'Stir',nails:'Star Shine',bar:'Bar Star',pizza:'Star Pie'},
  HAPPY:{bakery:'Batter',coffee:'Cappy',bar:'Hoppy',barber:'Snippy'},
  HAIR:{barber:'Haircut',salon:'Hare|Hairloom|Hair Apparent'},
  PRIME:{steakhouse:'Prime Thyme',barber:'Trim',salon:'Prime Shine'},
  GRAND:{bakery:'Bran',cafe:'Grind',bar:'Grand Pour',hotel:'Grande'},
  FRESH:{barber:'Freshly Cut',salon:'Refresh',bodega:'Fresh Press'},
  RED:{bar:'Red Wine',bakery:'Bread',books:'Read'},
  BAR:{bar:'Barre|Bar Tab|Bar None',juice:'Jar',nails:'Lacquer Bar'},
};

// A distinctive name with no English trade word should still be easy
// to recognize. Change one sound or spelling, keeping the original
// script, word order and most of its syllables intact.
const spelling = [
  [/ight$/i,'ite'],[/flow$/i,'Flo'],[/line$/i,'Lyne'],[/nique$/i,'Neek'],[/well$/i,'Whale'],
  [/time$/i,'Thyme'],[/side$/i,'Syde'],[/more$/i,'Moor'],[/way$/i,'Weigh'],
  [/star$/i,'Stir'],[/mile$/i,'Smile'],[/gold$/i,'Gould'],[/fire$/i,'Fyre'],
  [/hair$/i,'Hare'],[/light$/i,'Lite'],[/town$/i,'Towne'],[/man$/i,'Mann'],
  [/berry$/i,'Bury'],[/fish$/i,'Fins'],[/fresh$/i,'Fresher'],[/son$/i,'Sun'],
  [/wood$/i,'Would'],[/point$/i,'Pointe'],[/land$/i,'Lend'],
  [/sha$/i,'Shah'],[/chi$/i,'Chee'],[/chu$/i,'Chew'],[/ko$/i,'Co'],[/co$/i,'Ko'],
  [/aya$/i,'Aiya'],[/ino$/i,'Eeno'],[/ina$/i,'Eena'],[/ito$/i,'Eato'],[/ela$/i,'Ella'],[/ero$/i,'Arrow'],
  [/ique$/i,'Eek'],[/ette$/i,'Ettie'],[/ee$/i,'ie'],[/ie$/i,'ee'],[/oo$/i,'ou'],[/ai$/i,'ay'],[/ay$/i,'ai'],
  [/ey$/i,'ie'],[/er$/i,'r'],[/ou$/i,'oo'],[/ton$/i,'Tun'],[/en$/i,'Inn'],[/ing$/i,'In’'],
  [/([bcdfghjklmnprstvwxz])y$/i,'$1ie'],[/ee/i,'ea'],[/ph/i,'f'],[/ck/i,'k'],[/qu/i,'kw'],
  [/^f/i,'Ph'],[/^k(?=[aeiou])/i,'C'],[/^c(?=[aou])/i,'K'],[/^z/i,'S'],[/^w/i,'Wh'],
  [/([aeiou])s$/i,'$1z'],[/u$/i,'oo'],[/o$/i,'eau'],[/i$/i,'ee'],[/a$/i,'ah'],
  [/([aeiou])([bdgklmnprt])(?=[aeiou])/, '$1$2$2'],[/i/i,'ee'],[/oo/i,'u'],[/a/i,'ay'],[/u/i,'oo'],[/e$/i,'ee'],[/e/i,'eh'],[/o/i,'oh'],[/y/i,'ie'],
];
const caps=new Set('NYC NY BK USA NJ BBQ JFK NYU UWS LES UES LIC II III IV VIP TV LGA ATM LAZ LLC RL MP RS 24H LED'.split(' '));
const title=word=>word.length===1 || caps.has(word) || /\d/.test(word)?word:word[0]+word.slice(1).toLowerCase();
const small=new Set(['OF','BY','AND','THE','AT','IN','FOR','ON','TO','DE','DI','DA','E','Y','VAN']);
const words=/[\p{L}\p{N}\p{M}]+/gu;
function soundAlike(word,kind,group){
  const source=title(word);
  if(word.length>=4){
    // Small trade-specific changes to the end of a name.
    if((kind==='pizza'||kind==='bakery') && /do$/i.test(word))return source.slice(0,-2)+'Dough';
    if(group==='cafe' && /t[iey]$/i.test(word))return source.slice(0,-2)+'Tea';
    if(group==='bar' && /brew|bru/i.test(word))return source.replace(/brew|bru/i,'Broo');
    if(group==='dining' && /[ae]t$/i.test(word))return source.slice(0,-2)+'Eat';
    if(kind==='barber' && /^sh/i.test(word))return 'Shear'+source.slice(2);
    if(kind==='salon' && /^ha/i.test(word))return 'Hair'+source.slice(2);
    for(const [match,sub] of spelling){
      const next=source.replace(match,sub.toLowerCase());
      if(next.length>=3 && signKey(next)!==signKey(word))return next[0].toUpperCase()+next.slice(1);
    }
  }
  if(/^\d+$/.test(word))return source+'½';
  if(word.length<=3 && !caps.has(word)){
    if(/A$/.test(word))return source+'h';
    if(/Y$/.test(word))return source.slice(0,-1)+'ie';
    if(/I$/.test(word))return source.slice(0,-1)+'ee';
    if(/O$/.test(word))return source+'h';
    if(/EE$/.test(word))return source.slice(0,-2)+'ey';
    if(/U$/.test(word))return source.slice(0,-1)+'oo';
  }
  if(/^[A-Z]{2,4}$/.test(word) && (caps.has(word) || !/[AEIOU]/.test(word))){
    const last=word.at(-1);
    const spoken={A:'Ay',B:'Bee',C:'Sea',D:'Dee',E:'Eee',F:'Eff',G:'Gee',H:'Aitch',I:'Eye',J:'Jay',K:'Kay',L:'El',M:'Em',N:'En',O:'Oh',P:'Pea',Q:'Cue',R:'Are',S:'Ess',T:'Tea',U:'You',V:'Vee',W:'Double-U',X:'Ex',Y:'Why',Z:'Zee'};
    return word.slice(0,-1)+'-'+spoken[last];
  }
  const suffix={carwash:'ish',pizza:'zza',barber:' Cuts',salon:' Curl',japanese:' Go',coffee:' Brew',nails:' Tips',parking:' Park'};
  return source+(suffix[kind] || (group==='food'||group==='dining'?' To Go':group==='bar'?' on Ice':' & Co.'));
}

export function independentName(name,kind,group,seed){
  const source=key(name);
  const phrase=kitchenGroups.has(group)&&source.match(kitchenPhrases);
  if(phrase){
    const rest=source.replace(words,(word,index)=>index&&small.has(word)?word.toLowerCase():title(word));
    return (rest.slice(0,phrase.index)+kitchenNames[phrase[0]]+rest.slice(phrase.index+phrase[0].length)).replace(/'/g,'’');
  }
  let best=null,weight=0,longest=null;
  const parts=Array.from(source.matchAll(words));
  if(!parts.length)return null;
  for(const part of parts){
    const [word]=part;
    if(!longest || word.length>=longest[0].length)longest=part;
    const specific=local[word]?.[kind] || local[word]?.[group];
    const trade=wordplay[/[^\x00-\x7f]/.test(word)?signKey(word):word];
    const variants=trade || specific || trades[word] || roots[word];
    if(!variants)continue;
    const score=trade?5:specific?4:roots[word] && !trades[word]?3:2;
    if(score>weight){
      const choices=variants.split('|');
      for(let i=0;i<choices.length;i++){
        const value=choices[(seed+i)%choices.length];
        if(signKey(value)===signKey(word))continue;
        if(parts.some(p=>p!==part && p[0]===key(value)))continue;
        weight=score;
        best={index:part.index,value,inLanguage:!!trade};
        break;
      }
    }
  }
  const change=best||{index:longest.index,value:soundAlike(longest[0],kind,group)};
  const result=source.replace(words,(word,index)=>{
    if(index===change.index)return change.value;
    if(index && (small.has(word)||(change.inLanguage && word==='DEL')||(source[index-1]==="'"&&word.length<=2)))return word.toLowerCase();
    return title(word);
  });
  return result.replace(/'/g,'’');
}
