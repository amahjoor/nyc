import { openCabin } from './car-seats.js';
import { designWheels } from './vehicle-generator.js';

// Which car is which.
//
// Each row is one generation of one model: the model years it was sold in the
// US and its length, width, height and wheelbase in millimetres, rounded from
// the makers' published figures. A make's face of the period (FACES) and the
// body style supply the rest; a row's last entry changes what is particular to
// that car. A registration whose model has no row still gets a body of its
// own: its make's face on a car of typical size for its style.

const BOXY = { screen: .4, cowlAft: .5, rearHeader: .12, glassRun: .07, rearDrop: .02, tumble: .87, noseW: .9, noseR: .22, tailW: .95, tailR: .12, faceRun: .04, bow: .03, sternBow: .01, peak: .55, tuck: .03 };
const FAST = { rearHeader: .8, glassRun: .62, rearDrop: .13 }, FASTBACK = { rearHeader: 1.3, deck: .3, deckK: .76, rearDrop: .08 };
const ROUND = { lamp: 'round' }, TALL = { lamp: 'tall' }, BAR = { lamp: 'bar' }, BLOCK = { lamp: 'block' }, WRAP = { lamp: 'wrap' };

// The shape changes that distinguish common generations in traffic.
// Angles of lamps and grilles are measured from the nose/tail axis.
// Keeping these with their size rows preserves alternate bodies for the
// same registration and the taxi and patrol versions of the same model.
const CRV17={
  face:{grille:'hex',grilleHalf:29,grilleLow:.47,hexWide:[.62,1,.96],bars:2,lampIn:29,lamp:'projector',lampH:.092},
  rear:{lamp:'tall',lampUp:.43,lampDrop:.048,strip:'chrome',exhaust:2},
  lip:.159,rearHeader:.45,glassRun:.27,railKind:'silver',tumble:.76
};
const CRV23={
  lip:.166,nose:.69,noseR:.28,noseW:.86,cowlAft:.56,faceRun:.053,bow:.048,tailR:.22,
  face:{grille:'hex',grilleHalf:30,grilleLow:.3,hexWide:[.71,1,.94],hexMid:.78,bars:0,chrome:false,
    lamp:'projector',lampIn:31,lampOut:60,lampH:.075,lampRise:.016,intakeTop:.18,intakeHalf:30},
  rear:{lamp:'tall',lampUp:.45,lampH:.205,lampDrop:.045,strip:'gloss',exhaust:2}
};
const RAV4={
  lip:.196,rearHeader:.445,glassRun:.279,noseR:.25,noseW:.86,archTrim:true,tailW:.92,tailR:.23,bow:.105,flare:.039,tumble:.76,
  face:{grille:'hex',grilleHalf:32,grilleTop:.86,grilleLow:.31,hexWide:[.64,1,.9],hexMid:.75,
    bars:2,chrome:false,skid:true,lamp:'blade',lampRise:.054,lampIn:25,lampH:.093},
  rear:{lamp:'blade',lampIn:18,lampH:.107,lampDrop:.082,rise:.06,grow:1.62,strip:'chrome',exhaust:2}
};
const ROGUE={
  lip:.205,rearHeader:.545,glassRun:.365,noseR:.29,noseW:.85,tailR:.26,faceRun:.06,tumble:.79,railKind:'silver',
  face:{lamp:'split',grilleHalf:28,grilleLow:.16,grilleWide:[.56,1],frame:.034,bars:2,
    lampIn:32,lampOut:65,lampH:.041,intake:false},
  rear:{lamp:'hook',lampIn:22,lampOut:64,lampH:.14,lampDrop:.105,rise:.069,grow:1.57,exhaust:0}
};
const SIENNA={
  lip:.168,rearHeader:.361,glassRun:.194,noseR:.43,noseW:.75,cowlAft:.22,bow:.105,screen:.88,beltRise:.103,
  face:{grille:'mouth',grilleHalf:21,chrome:false,mouthHalf:41,mouthTop:.73,mouthLow:.032,
    lamp:'blade',lampIn:22,lampH:.08,lampRise:.057,bars:7},
  rear:{lamp:'fin',lampIn:18,lampH:.096,lampDrop:.093,grow:1.98,rise:.035,strip:'gloss',exhaust:0}
};
const CIVIC16={
  ...FASTBACK,beltRise:.085,noseW:.73,bow:.114,
  face:{lamp:'projector',lampIn:23,lampOut:65,lampH:.13,chrome:false,intakeHalf:28,intakeTop:.46},
  rear:{lamp:'hook',lampIn:20,lampOut:60,lampH:.197,grow:1.34,rise:.046,lampDrop:.065}
};
const ACCORD18={
  ...FASTBACK,noseR:.35,noseW:.83,cowlAft:.57,
  face:{grille:'trap',grilleLow:.14,grilleHalf:29,grilleWide:[.83,1],bars:5,
    barKind:'trim',lamp:'projector',lampIn:29,lampH:.089,lampGrow:.61,intake:false,fog:false},
  rear:{lamp:'hook',lampIn:14,lampH:.152,lampDrop:.047,rise:.016,strip:'chrome',exhaust:2}
};
const CAMRY18={
  noseR:.44,noseW:.76,cowlAft:.47,bow:.114,tailR:.37,beltRise:.083,
  face:{grille:'mouth',mouthHalf:43,mouthLow:.04,mouthTop:.695,grilleHalf:17,chrome:false,
    lamp:'blade',lampIn:20,lampH:.115,lampRise:.079,bars:6},
  rear:{lamp:'blade',lampIn:16,lampOut:67,lampDrop:.084,lampH:.126,rise:.069,grow:1.51,exhaust:2}
};
const MUSTANG15={
  noseW:.86,noseR:.28,cowlAft:.8,hoodK:.586,bow:.046,tumble:.66,flare:.043,tailR:.23,
  face:{lamp:'triple',lampIn:31,lampOut:59,lampH:.133,chrome:false,grille:'hex',
    grilleHalf:29,grilleLow:.445,hexMid:.28,hexWide:[.8,1,.84],bars:0,fog:false,intakeTop:.29},
  rear:{lamp:'triple',lampIn:19,lampOut:46,lampH:.186,exhaust:2,emblem:false}
};
const STINGRAY={
  cowlAft:.31,screen:.91,hoodK:.49,faceRun:.135,nose:.44,noseLow:.215,clear:.133,
  rearHeader:1.38,rearDrop:.059,deck:.52,deckK:.83,peak:.478,noseR:.61,noseW:.62,
  bow:.149,tailR:.23,tailW:.91,flare:.052,tumble:.665,cladding:false,
  face:{lamp:'blade',lampIn:31,lampOut:65,lampH:.089,lampRise:.112,
    grille:'none',emblem:false,intake:true,intakeHalf:43,intakeTop:.457,chrome:false},
  rear:{lamp:'pair',lampIn:16,lampOut:48,lampDrop:.084,lampH:.13,exhaust:2,strip:'gloss'}
};

const ROWS = [
  // Honda
  ['Honda', 'CR-V', 'suv', [[1997, 2001, 4510, 1750, 1675, 2620, { ...BOXY, screen: .5, rear: TALL }], [2002, 2006, 4535, 1785, 1680, 2620, { rear: TALL }], [2007, 2011, 4520, 1820, 1680, 2620, { rear: TALL }], [2012, 2016, 4530, 1820, 1650, 2620, { rear: TALL }], [2017, 2022, 4590, 1855, 1680, 2660, CRV17], [2023, 2030, 4695, 1865, 1680, 2700, CRV23]]],
  ['Honda', 'Accord', 'sedan', [[1994, 1997, 4675, 1780, 1400, 2715], [1998, 2002, 4795, 1785, 1445, 2715], [2003, 2007, 4815, 1815, 1450, 2740], [2008, 2012, 4930, 1845, 1475, 2800], [2013, 2017, 4860, 1850, 1465, 2775], [2018, 2022, 4880, 1860, 1450, 2830, ACCORD18], [2023, 2030, 4970, 1860, 1450, 2830, { ...FASTBACK, rear: BAR }]]],
  ['Honda', 'Civic', 'sedan', [[1996, 2000, 4450, 1705, 1390, 2620], [2001, 2005, 4440, 1715, 1440, 2620], [2006, 2011, 4490, 1750, 1435, 2700, { screen: .95, cowlAft: .36 }], [2012, 2015, 4525, 1750, 1435, 2670, { screen: .9, cowlAft: .4 }], [2016, 2021, 4630, 1800, 1415, 2700, CIVIC16], [2022, 2030, 4675, 1800, 1415, 2735]]],
  ['Honda', 'Pilot', 'suv', [[2003, 2008, 4775, 1965, 1790, 2700], [2009, 2015, 4850, 1995, 1845, 2775, BOXY], [2016, 2022, 4940, 1995, 1775, 2820], [2023, 2030, 5085, 1995, 1800, 2890, { screen: .55 }]]],
  ['Honda', 'Odyssey', 'minivan', [[1999, 2004, 5110, 1920, 1740, 3000], [2005, 2010, 5105, 1960, 1750, 3000], [2011, 2017, 5155, 2010, 1735, 3000], [2018, 2030, 5210, 1995, 1735, 3000]]],
  ['Honda', 'HR-V', 'suv', [[2016, 2022, 4295, 1770, 1605, 2610, { ...FAST, glassRun: .4, rearHeader: .55 }], [2023, 2030, 4570, 1840, 1620, 2655]]],
  ['Honda', 'Fit', 'hatch', [[2007, 2008, 4000, 1680, 1525, 2450], [2009, 2014, 4105, 1695, 1525, 2500], [2015, 2020, 4065, 1700, 1525, 2530]], { cowlAft: .22, screen: .95, rearHeader: .3, glassRun: .2, rear: TALL }],
  ['Honda', 'Passport', 'suv', [[2019, 2025, 4840, 1995, 1820, 2820], [2026, 2030, 4865, 2020, 1855, 2890, BOXY]]],
  ['Honda', 'Element', 'suv', [[2003, 2011, 4300, 1815, 1790, 2575, { ...BOXY, cladding: true, archTrim: true }]]],
  ['Honda', 'Ridgeline', 'pickup', [[2006, 2014, 5255, 1975, 1785, 3100], [2017, 2030, 5335, 1995, 1800, 3180]]],
  ['Honda', 'Insight', 'sedan', [[2010, 2014, 4390, 1695, 1425, 2550, { shape: 'hatch', cowlAft: .25, screen: 1.0, rearHeader: .95, glassRun: .8, rearDrop: .18 }], [2019, 2022, 4665, 1820, 1410, 2700, FASTBACK]]],
  ['Honda', 'Prologue', 'suv', [[2024, 2030, 4875, 1990, 1645, 3095, { face: { grille: 'bar', chrome: false }, rear: WRAP }]]],
  // Toyota
  ['Toyota', 'RAV4', 'suv', [[1996, 2000, 4115, 1695, 1650, 2410], [2001, 2005, 4195, 1735, 1680, 2490], [2006, 2012, 4600, 1815, 1685, 2660, { rear: BLOCK }], [2013, 2018, 4570, 1845, 1660, 2660], [2019, 2030, 4595, 1855, 1700, 2690, RAV4]]],
  ['Toyota', 'RAV4 Prime (PHEV)', 'suv', [[2021, 2030, 4595, 1855, 1700, 2690, { noseR: .32, noseW: .84 }]]],
  ['Toyota', 'Camry', 'sedan', [[1992, 1996, 4770, 1770, 1400, 2620], [1997, 2001, 4785, 1780, 1415, 2670], [2002, 2006, 4805, 1795, 1490, 2720], [2007, 2011, 4805, 1820, 1470, 2775], [2012, 2017, 4850, 1820, 1470, 2775], [2018, 2024, 4880, 1840, 1445, 2825, CAMRY18], [2025, 2030, 4915, 1840, 1445, 2825]]],
  ['Toyota', 'Sienna', 'minivan', [[1998, 2003, 4930, 1865, 1710, 2900], [2004, 2010, 5080, 1965, 1750, 3030], [2011, 2020, 5085, 1985, 1750, 3030], [2021, 2030, 5175, 1995, 1740, 3060, SIENNA]]],
  ['Toyota', 'Highlander', 'suv', [[2001, 2007, 4690, 1825, 1735, 2715], [2008, 2013, 4785, 1910, 1760, 2790], [2014, 2019, 4855, 1925, 1730, 2790], [2020, 2030, 4950, 1930, 1730, 2850]]],
  ['Toyota', 'Grand Highlander', 'suv', [[2024, 2030, 5115, 1990, 1780, 2950]]],
  ['Toyota', 'Corolla', 'sedan', [[1993, 1997, 4380, 1685, 1385, 2465], [1998, 2002, 4420, 1695, 1385, 2465], [2003, 2008, 4530, 1700, 1480, 2600], [2009, 2013, 4540, 1760, 1465, 2600], [2014, 2019, 4650, 1775, 1455, 2700], [2020, 2030, 4630, 1780, 1435, 2700]]],
  ['Toyota', 'COROLLA CROSS', 'suv', [[2022, 2030, 4460, 1825, 1645, 2640]]],
  ['Toyota', '4Runner', 'suv', [[1996, 2002, 4540, 1730, 1715, 2675, BOXY], [2003, 2009, 4800, 1875, 1740, 2790], [2010, 2024, 4830, 1925, 1780, 2790, { ...BOXY, screen: .5 }], [2025, 2030, 4950, 1975, 1800, 2850, BOXY]], { rear: BLOCK }],
  ['Toyota', 'PRIUS', 'hatch', [[2004, 2009, 4450, 1725, 1490, 2700], [2010, 2015, 4480, 1745, 1490, 2700], [2016, 2022, 4540, 1760, 1470, 2700], [2023, 2030, 4600, 1780, 1430, 2750, { rear: BAR }]], { cowlAft: .22, screen: 1.05, peak: .47, rearHeader: 1.0, glassRun: .82, rearDrop: .2, tailY: null, hoodK: .5, rear: TALL }],
  ['Toyota', 'Prius V', 'wagon', [[2012, 2017, 4615, 1775, 1575, 2780, { cowlAft: .22, screen: 1.0, rear: TALL }]]],
  ['Toyota', 'Tacoma', 'pickup', [[1995, 2004, 5130, 1790, 1700, 3100], [2005, 2015, 5285, 1895, 1780, 3245], [2016, 2023, 5390, 1890, 1795, 3235], [2024, 2030, 5410, 1955, 1890, 3350]], { bed: 1.55 }],
  ['Toyota', 'Tundra', 'pickup', [[2000, 2006, 5525, 1910, 1800, 3260], [2007, 2021, 5810, 2030, 1930, 3700], [2022, 2030, 5930, 2035, 1980, 3700]]],
  ['Toyota', 'Avalon', 'sedan', [[1995, 1999, 4875, 1790, 1440, 2720], [2000, 2004, 4875, 1820, 1465, 2720], [2005, 2012, 5010, 1850, 1485, 2820], [2013, 2018, 4960, 1835, 1460, 2820], [2019, 2022, 4975, 1850, 1435, 2870]]],
  ['Toyota', 'Venza', 'suv', [[2009, 2015, 4800, 1905, 1610, 2775], [2021, 2024, 4740, 1855, 1675, 2690, { rear: BAR, ...FAST, glassRun: .4, rearHeader: .55 }]]],
  ['Toyota', 'C-HR', 'suv', [[2018, 2030, 4350, 1795, 1565, 2640, { ...FAST, glassRun: .45, rearHeader: .6 }]]],
  ['Toyota', 'Sequoia', 'suv', [[2001, 2007, 5180, 1935, 1870, 3000], [2008, 2022, 5210, 2030, 1955, 3100], [2023, 2030, 5285, 2020, 1885, 3100]]],
  ['Toyota', 'Land Cruiser', 'suv', [[1998, 2007, 4890, 1940, 1860, 2850], [2008, 2021, 4950, 1970, 1880, 2850], [2024, 2030, 4925, 1980, 1935, 2850, BOXY]]],
  ['Toyota', 'SCION xB', 'suv', [[2004, 2015, 4250, 1760, 1590, 2600, { ...BOXY, screen: .45, cowlAft: .35, clear: .16, cladding: false, rails: false, archTrim: false }]]],
  ['Toyota', 'SCION tC', 'hatch', [[2005, 2016, 4420, 1755, 1415, 2700, { doors: 2, rearHeader: .95, glassRun: .75, rearDrop: .14 }]]],
  ['Toyota', 'Scion iQ', 'hatch', [[2012, 2015, 3050, 1680, 1500, 2000, { doors: 2, cowlAft: .12, screen: .6, rearHeader: .12, glassRun: .08, FO: .5 }]]],
  ['Toyota', 'FJ Cruiser', 'suv', [[2007, 2014, 4670, 1905, 1830, 2690, { ...BOXY, screen: .25, blackRoof: false, face: { ...ROUND, grille: 'bar', lampAt: 30, chrome: false }, rear: BLOCK }]]],
  ['Toyota', 'Crown Signia', 'wagon', [[2025, 2030, 4930, 1880, 1625, 2850, { rear: BAR }]]],
  ['Toyota', 'Yaris', 'hatch', [[2007, 2020, 3950, 1695, 1510, 2510]]],
  ['Toyota', 'Matrix', 'hatch', [[2003, 2013, 4365, 1765, 1550, 2600]]],
  ['Toyota', 'bZ4X', 'suv', [[2023, 2030, 4690, 1860, 1650, 2850, { face: { grille: 'none' }, archTrim: true }]]],
  ['Toyota', 'Crown', 'sedan', [[2023, 2030, 4980, 1840, 1540, 2850, FASTBACK]]],
  // Nissan
  ['Nissan', 'Rogue', 'suv', [[2008, 2013, 4645, 1800, 1660, 2690], [2014, 2020, 4630, 1840, 1715, 2705], [2021, 2030, 4650, 1840, 1700, 2705, ROGUE]]],
  ['Nissan', 'Rogue Sport', 'hatch', [[2017, 2022, 4365, 1805, 1590, 2645, { shape: 'suv' }]]],
  ['Nissan', 'Altima', 'sedan', [[1998, 2001, 4660, 1755, 1420, 2620], [2002, 2006, 4860, 1790, 1470, 2800], [2007, 2012, 4820, 1795, 1470, 2775], [2013, 2018, 4865, 1830, 1470, 2775], [2019, 2030, 4900, 1850, 1445, 2825]]],
  ['Nissan', 'Pathfinder', 'suv', [[1996, 2004, 4530, 1770, 1725, 2700, BOXY], [2005, 2012, 4740, 1850, 1845, 2850, BOXY], [2013, 2020, 5010, 1960, 1770, 2900], [2022, 2030, 5005, 1980, 1765, 2900, { screen: .55, noseR: .28, noseW: .88 }]]],
  ['Nissan', 'Sentra', 'sedan', [[2000, 2006, 4510, 1710, 1410, 2535], [2007, 2012, 4565, 1790, 1510, 2685], [2013, 2019, 4625, 1760, 1495, 2700], [2020, 2030, 4645, 1815, 1445, 2710]]],
  ['Nissan', 'Murano', 'suv', [[2003, 2007, 4770, 1880, 1690, 2825], [2009, 2014, 4825, 1885, 1700, 2825], [2015, 2024, 4890, 1915, 1690, 2825], [2025, 2030, 4900, 1980, 1725, 2825, { rear: BAR }]], { ...FAST, glassRun: .36, rearHeader: .5 }],
  ['Nissan', 'Maxima', 'sedan', [[1995, 1999, 4770, 1770, 1415, 2700], [2000, 2003, 4840, 1785, 1435, 2750], [2004, 2008, 4915, 1820, 1480, 2825], [2009, 2014, 4840, 1860, 1470, 2775], [2016, 2023, 4900, 1860, 1435, 2775]]],
  ['Nissan', 'Versa', 'sedan', [[2007, 2011, 4470, 1695, 1535, 2600], [2012, 2019, 4455, 1695, 1510, 2600], [2020, 2030, 4495, 1740, 1455, 2620]]],
  ['Nissan', 'Versa Note', 'hatch', [[2014, 2019, 4140, 1695, 1535, 2600]]],
  ['Nissan', 'NV', 'van', [[2012, 2021, 6110, 2030, 2130, 3710, { cowlAft: .5, hoodK: .55 }]]],
  ['Nissan', 'Kicks MPV', 'suv', [[2018, 2030, 4365, 1800, 1630, 2655]]],
  ['Nissan', 'Kicks', 'suv', [[2018, 2030, 4300, 1760, 1585, 2620]]],
  ['Nissan', 'Armada', 'suv', [[2004, 2015, 5275, 2000, 1960, 3130], [2017, 2030, 5305, 2030, 1925, 3075]]],
  ['Nissan', 'Frontier', 'pickup', [[2005, 2021, 5220, 1850, 1780, 3200], [2022, 2030, 5340, 1900, 1840, 3200]], { bed: 1.5 }],
  ['Nissan', 'Juke', 'suv', [[2011, 2017, 4125, 1765, 1570, 2530, { face: { lamp: 'split' }, ...FAST, glassRun: .4, rearHeader: .55 }]]],
  ['Nissan', 'LEAF', 'hatch', [[2011, 2017, 4445, 1770, 1550, 2700], [2018, 2030, 4480, 1790, 1560, 2700]]],
  ['Nissan', 'Quest', 'minivan', [[2004, 2016, 5100, 1970, 1815, 3000]]],
  ['Nissan', 'Xterra', 'suv', [[2000, 2015, 4540, 1850, 1900, 2700, BOXY]]],
  ['Nissan', 'NV200', 'van', [[2013, 2021, 4735, 1730, 1870, 2925]]],
  // Hyundai, Kia, Genesis
  ['Hyundai', 'Tucson', 'suv', [[2005, 2009, 4325, 1795, 1680, 2630], [2010, 2015, 4400, 1820, 1655, 2640], [2016, 2021, 4475, 1850, 1645, 2670], [2022, 2030, 4630, 1865, 1665, 2755]]],
  ['Hyundai', 'Elantra', 'sedan', [[2001, 2006, 4495, 1720, 1425, 2610], [2007, 2010, 4505, 1775, 1480, 2650], [2011, 2016, 4530, 1775, 1435, 2700], [2017, 2020, 4570, 1800, 1435, 2700], [2021, 2030, 4675, 1825, 1415, 2720, FASTBACK]]],
  ['Hyundai', 'Sonata', 'sedan', [[1999, 2005, 4745, 1820, 1420, 2700], [2006, 2010, 4800, 1830, 1475, 2730], [2011, 2014, 4820, 1835, 1470, 2795, FASTBACK], [2015, 2019, 4855, 1865, 1475, 2805], [2020, 2030, 4900, 1860, 1445, 2840, FASTBACK]]],
  ['Hyundai', 'Santa Fe', 'suv', [[2001, 2006, 4500, 1845, 1675, 2620], [2007, 2012, 4675, 1890, 1725, 2700], [2013, 2018, 4905, 1885, 1690, 2800], [2019, 2023, 4770, 1890, 1680, 2765, { face: { lamp: 'split' } }], [2024, 2030, 4830, 1900, 1720, 2815, { ...BOXY, face: { lamp: 'block', lampH: .1, grille: 'bar' }, rear: { lamp: 'wrap', lampDrop: .45 } }]]],
  ['Hyundai', 'Santa Fe Sport', 'suv', [[2013, 2018, 4690, 1880, 1680, 2700]]],
  ['Hyundai', 'Kona', 'suv', [[2018, 2023, 4165, 1800, 1550, 2600, { face: { lamp: 'split' }, archTrim: true }], [2024, 2030, 4350, 1825, 1580, 2660, { face: { lamp: 'split', grille: 'none' }, archTrim: true, rear: BAR }]]],
  ['Hyundai', 'Palisade', 'suv', [[2020, 2025, 4980, 1975, 1750, 2900, { face: { lamp: 'stack' }, screen: .55 }], [2026, 2030, 5060, 1980, 1765, 2970, { ...BOXY, screen: .5, face: { lamp: 'stack' } }]]],
  ['Hyundai', 'SANTA CRUZ', 'pickup', [[2022, 2030, 4970, 1905, 1695, 3005, { bed: 1.3, clear: .21, face: { lamp: 'split', grille: 'hex', grilleLow: .22, grilleHalf: 22, lampIn: 26 } }]]],
  ['Hyundai', 'Accent', 'sedan', [[2000, 2011, 4280, 1695, 1470, 2500], [2012, 2022, 4385, 1730, 1450, 2580]]],
  ['Hyundai', 'Venue', 'suv', [[2020, 2030, 4040, 1770, 1590, 2520, { face: { lamp: 'split' } }]]],
  ['Hyundai', 'IONIQ 5', 'suv', [[2022, 2030, 4635, 1890, 1605, 3000, { face: { grille: 'none', lamp: 'block', lampH: .08 }, rear: BAR, ...FAST, glassRun: .4, rearHeader: .5, tuck: .03 }]]],
  ['Hyundai', 'Genesis', 'sedan', [[2009, 2016, 4990, 1890, 1480, 3010]]],
  ['Hyundai', 'Veloster', 'hatch', [[2012, 2021, 4240, 1800, 1400, 2650]]],
  ['Kia', 'Sportage', 'suv', [[2005, 2010, 4350, 1800, 1695, 2630], [2011, 2016, 4440, 1855, 1635, 2640], [2017, 2022, 4480, 1855, 1645, 2670], [2023, 2030, 4660, 1865, 1660, 2755]]],
  ['Kia', 'Sorento', 'suv', [[2003, 2009, 4570, 1865, 1730, 2710], [2011, 2015, 4685, 1885, 1710, 2700], [2016, 2020, 4760, 1890, 1685, 2780], [2021, 2030, 4810, 1900, 1695, 2815, { rear: BLOCK }]]],
  ['Kia', 'Telluride', 'suv', [[2020, 2030, 5000, 1990, 1750, 2900, { ...BOXY, screen: .52, face: { lamp: 'stack' }, rear: TALL }]]],
  ['Kia', 'Soul', 'suv', [[2010, 2013, 4105, 1785, 1610, 2550], [2014, 2019, 4140, 1800, 1600, 2570], [2020, 2030, 4195, 1800, 1600, 2600]], { ...BOXY, screen: .5, cowlAft: .4, rear: TALL, cladding: false }],
  ['Kia', 'Forte', 'sedan', [[2010, 2013, 4530, 1775, 1460, 2650], [2014, 2018, 4560, 1780, 1435, 2700], [2019, 2024, 4640, 1800, 1435, 2700]]],
  ['Kia', 'Optima', 'sedan', [[2001, 2010, 4735, 1805, 1480, 2720], [2011, 2015, 4845, 1830, 1455, 2795], [2016, 2020, 4855, 1860, 1465, 2805]]],
  ['Kia', 'K4', 'sedan', [[2025, 2030, 4710, 1850, 1420, 2720, FASTBACK]]],
  ['Kia', 'K5', 'sedan', [[2021, 2030, 4905, 1860, 1445, 2850, FASTBACK]]],
  ['Kia', 'Seltos', 'suv', [[2021, 2030, 4370, 1800, 1630, 2630]]],
  ['Kia', 'Carnival', 'minivan', [[2022, 2030, 5155, 1995, 1740, 3090, { cowlAft: .4, screen: .75, hoodK: .56 }]]],
  ['Kia', 'Sedona', 'minivan', [[2002, 2021, 5115, 1985, 1740, 3060]]],
  ['Kia', 'Niro', 'suv', [[2017, 2030, 4390, 1815, 1545, 2710]]],
  ['Kia', 'Rio', 'sedan', [[2001, 2023, 4385, 1725, 1450, 2580]]],
  ['Kia', 'EV6', 'suv', [[2022, 2030, 4680, 1880, 1550, 2900, { face: { grille: 'none' }, rear: BAR, ...FAST }]]],
  ['Kia', 'EV9', 'suv', [[2024, 2030, 5010, 1980, 1755, 3100, { ...BOXY, face: { grille: 'none', lamp: 'stack' }, rear: TALL }]]],
  ['Genesis', 'GV70', 'suv', [[2022, 2030, 4715, 1910, 1630, 2875, { ...FAST, glassRun: .4, rearHeader: .55 }]]],
  ['Genesis', 'GV80', 'suv', [[2021, 2030, 4945, 1975, 1715, 2955]]],
  ['Genesis', 'G70', 'sedan', [[2019, 2030, 4685, 1850, 1400, 2835]]],
  ['Genesis', 'G80', 'sedan', [[2017, 2030, 4995, 1925, 1465, 3010]]],
  // Jeep, Dodge, Chrysler, RAM
  ['Jeep', 'Grand Cherokee', 'suv', [[1993, 1998, 4500, 1760, 1650, 2690, BOXY], [1999, 2004, 4610, 1835, 1760, 2690], [2005, 2010, 4740, 1860, 1720, 2780, BOXY], [2011, 2021, 4820, 1940, 1760, 2915], [2022, 2030, 4915, 1980, 1795, 2965]]],
  ['Jeep', 'Grand Cherokee L', 'suv', [[2021, 2030, 5205, 1980, 1815, 3090]]],
  ['Jeep', 'Wrangler', 'suv', [[1997, 2006, 3880, 1695, 1780, 2375, { doors: 2 }], [2007, 2017, 4750, 1875, 1800, 2945], [2018, 2030, 4785, 1875, 1870, 3010]], { ...BOXY, screen: .28, cowlAft: .62, hoodK: .62, cowlK: .68, tumble: .84, noseW: .7, noseR: .5, flare: .07, archTrim: true, tuck: .02, face: { ...ROUND, grille: 'slots', grilleLow: .52, grilleHalf: 15, lampAt: 26, lampY: .78, intake: false, emblem: false, chrome: false }, rear: { lamp: 'block', lampH: .16, lampIn: 50, lampOut: 60, lampDrop: .2, emblem: false }, rails: false }],
  ['Jeep', 'Gladiator', 'pickup', [[2020, 2030, 5540, 1875, 1860, 3490, { bed: 1.5, face: { ...ROUND, grille: 'slots', grilleLow: .52, grilleHalf: 15, lampAt: 26, intake: false, emblem: false, chrome: false }, flare: .07 }]]],
  ['Jeep', 'Compass', 'suv', [[2007, 2016, 4405, 1760, 1630, 2635], [2017, 2030, 4395, 1820, 1640, 2635]]],
  ['Jeep', 'Cherokee', 'suv', [[1984, 2001, 4240, 1790, 1625, 2575, { ...BOXY, face: { lamp: 'block', grille: 'slots', grilleLow: .7, grilleHalf: 22 } }], [2014, 2023, 4625, 1860, 1670, 2700, { face: { lamp: 'split', grille: 'slots', grilleLow: .66, grilleHalf: 20 } }], [2026, 2030, 4780, 1900, 1715, 2870, { ...BOXY, screen: .5 }]]],
  ['Jeep', 'Liberty', 'suv', [[2002, 2007, 4430, 1820, 1795, 2650, { ...BOXY, face: { ...ROUND, grille: 'slots', grilleHalf: 14 } }], [2008, 2012, 4495, 1840, 1795, 2695, BOXY]]],
  ['Jeep', 'Renegade', 'suv', [[2015, 2023, 4235, 1805, 1690, 2570, { ...BOXY, screen: .45, face: { ...ROUND, grille: 'slots', grilleLow: .7, grilleHalf: 15, lampAt: 30 }, rear: { lamp: 'block', lampH: .18, lampDrop: .12 } }]]],
  ['Jeep', 'Patriot', 'suv', [[2007, 2017, 4410, 1755, 1665, 2635, { ...BOXY, face: { ...ROUND, grille: 'slots', grilleHalf: 15 } }]]],
  ['Jeep', 'Commander', 'suv', [[2006, 2010, 4785, 1900, 1825, 2780, BOXY]]],
  ['Jeep', 'Wagoneer', 'suv', [[2022, 2030, 5455, 2125, 1920, 3125, BOXY]]],
  ['Dodge', 'Durango', 'suv', [[1998, 2003, 4910, 1815, 1830, 2945], [2004, 2009, 5100, 1930, 1900, 3025], [2011, 2030, 5110, 1925, 1800, 3045, { rear: BAR }]]],
  ['Dodge', 'Grand Caravan', 'minivan', [[2001, 2007, 5095, 1995, 1750, 3030], [2008, 2020, 5150, 1955, 1750, 3080, { ...BOXY, screen: .6, cowlAft: .3, rear: TALL }]]],
  ['Dodge', 'Caravan', 'minivan', [[1996, 2007, 4805, 1995, 1750, 2880]]],
  ['Dodge', 'Charger', 'sedan', [[2006, 2010, 5080, 1890, 1480, 3050], [2011, 2023, 5040, 1905, 1480, 3050, { rear: BAR }]], { cowlAft: .62, tumble: .7 }],
  ['Dodge', 'Challenger', 'coupe', [[2008, 2023, 5020, 1925, 1450, 2945, { face: { lamp: 'round', lampR: .06, lampAt: 30, grille: 'bar' }, rear: BAR, noseW: .9, noseR: .2, faceRun: .04 }]]],
  ['Dodge', 'Journey', 'suv', [[2009, 2020, 4890, 1835, 1690, 2890]]],
  ['Dodge', 'Dart', 'sedan', [[2013, 2016, 4670, 1830, 1465, 2705, { rear: BAR }]]],
  ['Dodge', 'Hornet', 'suv', [[2023, 2030, 4520, 1840, 1600, 2635]]],
  ['Chrysler', 'Pacifica', 'minivan', [[2004, 2008, 5050, 2015, 1690, 2955, { shape: 'suv' }], [2017, 2030, 5170, 2020, 1775, 3090]]],
  ['Chrysler', 'Voyager', 'minivan', [[1996, 2003, 4805, 1950, 1740, 2880], [2020, 2030, 5170, 2020, 1775, 3090]]],
  ['Chrysler', 'Town and Country', 'minivan', [[2001, 2007, 5095, 1995, 1750, 3030], [2008, 2016, 5150, 1955, 1750, 3080, { ...BOXY, screen: .6, cowlAft: .3, rear: TALL }]]],
  ['Chrysler', '300', 'sedan', [[2005, 2023, 5045, 1905, 1485, 3050, { cowlAft: .62, tumble: .7, cowlK: .72, noseW: .9, noseR: .22, faceRun: .04 }]]],
  ['Chrysler', '200', 'sedan', [[2011, 2017, 4885, 1870, 1490, 2740]]],
  ['Chrysler', 'PT Cruiser', 'hatch', [[2001, 2010, 4290, 1705, 1600, 2615]]],
  ['RAM', '1500', 'pickup', [[1994, 2001, 5650, 2015, 1830, 3520], [2002, 2008, 5795, 2020, 1890, 3570], [2009, 2018, 5815, 2015, 1900, 3570], [2019, 2030, 5915, 2085, 1970, 3670]]],
  ['RAM', '2500', 'pickup', [[2010, 2030, 6030, 2010, 1975, 3785]]],
  ['RAM', 'ProMaster', 'van', [[2014, 2030, 5415, 2050, 2300, 3455]]],
  ['RAM', 'ProMaster City', 'van', [[2015, 2022, 4740, 1830, 1880, 3110]]],
  // Ford, Lincoln, Mercury
  ['Ford', 'Explorer', 'suv', [[1995, 2001, 4790, 1780, 1700, 2835, BOXY], [2002, 2005, 4810, 1830, 1830, 2890, BOXY], [2006, 2010, 4910, 1870, 1850, 2890, BOXY], [2011, 2019, 5005, 2005, 1805, 2865], [2020, 2030, 5050, 2005, 1775, 3025]]],
  ['Ford', 'Escape', 'suv', [[2001, 2007, 4395, 1780, 1755, 2620, BOXY], [2008, 2012, 4435, 1805, 1725, 2620, BOXY], [2013, 2019, 4525, 1840, 1685, 2690, { screen: .78, cowlAft: .36 }], [2020, 2030, 4585, 1880, 1680, 2710]]],
  ['Ford', 'Transit', 'van', [[2015, 2030, 5580, 2065, 2100, 3300]]],
  ['Ford', 'Transit Connect', 'van', [[2010, 2013, 4525, 1795, 2015, 2910], [2014, 2023, 4420, 1835, 1845, 2660]]],
  ['Ford', 'F-150', 'pickup', [[1997, 2003, 5270, 2000, 1850, 3525], [2004, 2008, 5820, 2005, 1920, 3670], [2009, 2014, 5890, 2010, 1930, 3680], [2015, 2020, 5890, 2030, 1960, 3685], [2021, 2030, 5885, 2030, 1960, 3695]]],
  ['Ford', 'F-250', 'pickup', [[1999, 2030, 6350, 2030, 2035, 4040]]],
  ['Ford', 'Ranger', 'pickup', [[1993, 2011, 4760, 1765, 1650, 2830, { doors: 2, bed: 1.8 }], [2019, 2030, 5355, 1860, 1815, 3220, { bed: 1.55 }]]],
  ['Ford', 'Maverick', 'pickup', [[2022, 2030, 5070, 1845, 1745, 3075, { bed: 1.38 }]]],
  ['Ford', 'Fusion', 'sedan', [[2006, 2012, 4830, 1835, 1455, 2730], [2013, 2020, 4870, 1850, 1480, 2850, FASTBACK]]],
  ['Ford', 'Edge', 'suv', [[2007, 2014, 4720, 1925, 1700, 2825], [2015, 2024, 4780, 1930, 1740, 2850, { rear: BAR }]]],
  ['Ford', 'Mustang', 'coupe', [[1994, 2004, 4655, 1855, 1350, 2575], [2005, 2014, 4780, 1880, 1410, 2720, { face: { lamp: 'round', lampR: .075, lampAt: 36, grille: 'trap', grilleLow: .55 }, noseW: .9, noseR: .24 }], [2015, 2030, 4790, 1915, 1385, 2720, MUSTANG15]], { cowlAft: .75, rearHeader: 1.0, deck: .3, deckK: .78, rear: { lamp: 'block', lampH: .14, lampIn: 28, lampOut: 60 } }],
  ['Ford', 'Mustang Mach-E', 'suv', [[2021, 2030, 4715, 1880, 1625, 2985, { face: { grille: 'none' }, ...FAST, rear: { lamp: 'block', lampH: .16, lampIn: 34, lampOut: 60 } }]]],
  ['Ford', 'Bronco', 'suv', [[2021, 2030, 4810, 1930, 1855, 2950, { ...BOXY, screen: .3, cowlAft: .6, hoodK: .63, flare: .06, archTrim: true, face: { ...ROUND, grille: 'bar', lampAt: 36, chrome: false, intake: false }, rear: { lamp: 'block', lampH: .3, lampDrop: .1 }, rails: false }]]],
  ['Ford', 'Bronco Sport', 'suv', [[2021, 2030, 4385, 1890, 1785, 2670, { ...BOXY, screen: .45, face: { ...ROUND, grille: 'bar', lampAt: 38, chrome: false }, rear: { lamp: 'block', lampH: .22, lampDrop: .1 } }]]],
  ['Ford', 'Expedition', 'suv', [[1997, 2002, 5195, 2000, 1945, 3025, BOXY], [2003, 2017, 5245, 2000, 1960, 3025, BOXY], [2018, 2030, 5335, 2030, 1940, 3110, BOXY]]],
  ['Ford', 'Focus', 'sedan', [[2000, 2007, 4440, 1700, 1440, 2615], [2008, 2011, 4455, 1725, 1490, 2615], [2012, 2018, 4535, 1825, 1465, 2650]]],
  ['Ford', 'Taurus', 'sedan', [[1996, 2007, 5020, 1855, 1420, 2755], [2008, 2019, 5155, 1935, 1540, 2865]]],
  ['Ford', 'Fiesta', 'hatch', [[2011, 2019, 4065, 1720, 1475, 2490]]],
  ['Ford', 'Flex', 'suv', [[2009, 2019, 5125, 1930, 1725, 2995, { ...BOXY, clear: .17, cladding: false }]]],
  ['Ford', 'EcoSport', 'suv', [[2018, 2022, 4095, 1765, 1650, 2520]]],
  ['Ford', 'Crown Victoria', 'sedan', [[1998, 2011, 5385, 1985, 1445, 2915, { cowlAft: .65, noseW: .9, noseR: .25 }]]],
  ['Ford', 'E-350', 'van', [[1992, 2014, 5385, 2015, 2090, 3505]], { cowlAft: .3, hoodK: .52, screen: .5, face: { lamp: 'block', grille: 'trap', grilleLow: .62, grilleHalf: 22 } }],
  ['Ford', 'E-250', 'van', [[1992, 2014, 5385, 2015, 2090, 3505]], { cowlAft: .3, hoodK: .52, screen: .5, face: { lamp: 'block', grille: 'trap', grilleLow: .62, grilleHalf: 22 } }],
  ['Ford', 'E-150', 'van', [[1992, 2014, 5385, 2015, 2050, 3505]], { cowlAft: .3, hoodK: .52, screen: .5, face: { lamp: 'block', grille: 'trap', grilleLow: .62, grilleHalf: 22 } }],
  ['Lincoln', 'Corsair', 'suv', [[2020, 2030, 4585, 1885, 1630, 2710]]],
  ['Lincoln', 'Nautilus', 'suv', [[2019, 2030, 4825, 1935, 1680, 2850]]],
  ['Lincoln', 'Aviator', 'suv', [[2020, 2030, 5065, 2020, 1760, 3025]]],
  ['Lincoln', 'Navigator', 'suv', [[1998, 2017, 5295, 2000, 1985, 3025, BOXY], [2018, 2030, 5335, 2030, 1940, 3110, BOXY]]],
  ['Lincoln', 'MKZ', 'sedan', [[2007, 2020, 4930, 1865, 1475, 2850]]],
  ['Lincoln', 'MKX', 'suv', [[2007, 2018, 4740, 1925, 1710, 2825]]],
  ['Lincoln', 'MKC', 'suv', [[2015, 2019, 4550, 1865, 1640, 2690]]],
  ['Lincoln', 'Town Car', 'sedan', [[1998, 2011, 5470, 1985, 1500, 2990, { cowlAft: .65, noseW: .9, noseR: .25 }]]],
  ['Mercury', 'Grand Marquis', 'sedan', [[1998, 2011, 5360, 1985, 1445, 2915, { cowlAft: .65, noseW: .9, noseR: .25 }]]],
  // Chevrolet, GMC, Cadillac, Buick
  ['Chevrolet', 'Equinox', 'suv', [[2005, 2009, 4795, 1815, 1705, 2860], [2010, 2017, 4770, 1840, 1685, 2855], [2018, 2024, 4650, 1845, 1660, 2725], [2025, 2030, 4655, 1900, 1665, 2730, { ...BOXY, screen: .55 }]]],
  ['Chevrolet', 'Traverse', 'suv', [[2009, 2017, 5175, 1990, 1790, 3020], [2018, 2023, 5190, 1995, 1795, 3070], [2024, 2030, 5195, 2010, 1775, 3070, { ...BOXY, screen: .55 }]]],
  ['Chevrolet', 'Trax', 'suv', [[2015, 2022, 4255, 1775, 1650, 2555], [2024, 2030, 4540, 1825, 1560, 2700, { face: { lamp: 'split' } }]]],
  ['Chevrolet', 'Trailblazer', 'suv', [[2002, 2009, 4870, 1895, 1825, 2870, BOXY], [2021, 2030, 4410, 1810, 1660, 2640, { face: { lamp: 'split' } }]]],
  ['Chevrolet', 'Blazer', 'suv', [[1995, 2005, 4650, 1725, 1640, 2720, BOXY], [2019, 2030, 4860, 1950, 1705, 2865, { face: { lamp: 'split' } }]]],
  ['Chevrolet', 'Express', 'van', [[1996, 2030, 5690, 2010, 2130, 3430, { cowlAft: .32, hoodK: .5, screen: .5, face: { lamp: 'block', lampH: .22, lampIn: 30, grille: 'split', grilleHalf: 26 } }]]],
  ['Chevrolet', 'Astro Van', 'van', [[1985, 2005, 4820, 1960, 1930, 2825]]],
  ['Chevrolet', 'Tahoe', 'suv', [[1995, 1999, 5055, 1955, 1830, 2985], [2000, 2006, 5050, 2005, 1950, 2945], [2007, 2014, 5130, 2010, 1955, 2945], [2015, 2020, 5180, 2045, 1890, 2945], [2021, 2030, 5350, 2060, 1925, 3070]], BOXY],
  ['Chevrolet', 'Suburban', 'suv', [[1992, 1999, 5575, 1950, 1820, 3340], [2000, 2006, 5570, 2005, 1905, 3300], [2007, 2014, 5650, 2010, 1950, 3300], [2015, 2020, 5700, 2045, 1890, 3300], [2021, 2030, 5730, 2060, 1925, 3405]], BOXY],
  ['Chevrolet', 'Silverado', 'pickup', [[1999, 2006, 5645, 1995, 1870, 3645], [2007, 2013, 5845, 2030, 1875, 3645], [2014, 2018, 5845, 2030, 1880, 3645], [2019, 2030, 5885, 2065, 1920, 3745]]],
  ['Chevrolet', 'Colorado', 'pickup', [[2004, 2012, 5260, 1740, 1650, 3200], [2015, 2030, 5400, 1885, 1790, 3260]], { bed: 1.55 }],
  ['Chevrolet', 'Malibu', 'sedan', [[1997, 2003, 4835, 1765, 1435, 2720], [2004, 2007, 4785, 1775, 1460, 2700], [2008, 2012, 4870, 1785, 1450, 2850], [2013, 2015, 4860, 1855, 1460, 2735], [2016, 2030, 4925, 1855, 1465, 2830, FASTBACK]]],
  ['Chevrolet', 'Impala', 'sedan', [[2000, 2005, 5080, 1855, 1455, 2805], [2006, 2013, 5090, 1850, 1490, 2805], [2014, 2020, 5115, 1855, 1495, 2835]]],
  ['Chevrolet', 'Cruze', 'sedan', [[2011, 2015, 4600, 1795, 1475, 2685], [2016, 2019, 4665, 1795, 1460, 2700]]],
  ['Chevrolet', 'Camaro', 'coupe', [[2010, 2015, 4835, 1920, 1375, 2850], [2016, 2024, 4785, 1895, 1350, 2810]], { cowlAft: .7, cowlK: .72, tumble: .68, face: { lamp: 'block', lampH: .07, grille: 'bar' } }],
  ['Chevrolet', 'Corvette', 'coupe', [[1997, 2019, 4495, 1875, 1240, 2710, { cowlAft: .85, hoodK: .5 }], [2020, 2030, 4630, 1935, 1235, 2720, STINGRAY]]],
  ['Chevrolet', 'Bolt EV', 'hatch', [[2017, 2023, 4165, 1765, 1595, 2600, { face: { grille: 'none' } }]]],
  ['Chevrolet', 'Bolt EUV', 'suv', [[2022, 2023, 4305, 1770, 1615, 2675, { face: { grille: 'none', lamp: 'split' } }]]],
  ['Chevrolet', 'Sonic', 'hatch', [[2012, 2020, 4040, 1735, 1515, 2525]]],
  ['Chevrolet', 'Spark', 'hatch', [[2013, 2022, 3635, 1595, 1485, 2385]]],
  ['Chevrolet', 'Avalanche', 'pickup', [[2002, 2013, 5620, 2010, 1945, 3300]]],
  ['GMC', 'Envoy', 'suv', [[1998, 2009, 4870, 1895, 1825, 2870, BOXY]]],
  ['GMC', 'Terrain', 'suv', [[2010, 2017, 4705, 1850, 1685, 2855, BOXY], [2018, 2030, 4630, 1840, 1660, 2725]]],
  ['GMC', 'Acadia', 'suv', [[2007, 2016, 5100, 2000, 1775, 3020], [2017, 2023, 4915, 1915, 1675, 2855], [2024, 2030, 5180, 2020, 1820, 3070, BOXY]]],
  ['GMC', 'Sierra', 'pickup', [[1999, 2006, 5645, 1995, 1870, 3645], [2007, 2013, 5845, 2030, 1875, 3645], [2014, 2018, 5845, 2030, 1880, 3645], [2019, 2030, 5885, 2065, 1920, 3745]]],
  ['GMC', 'Yukon', 'suv', [[2000, 2006, 5050, 2005, 1950, 2945], [2007, 2014, 5130, 2010, 1955, 2945], [2015, 2020, 5180, 2045, 1890, 2945], [2021, 2030, 5335, 2060, 1945, 3070]], BOXY],
  ['GMC', 'Yukon XL', 'suv', [[2000, 2014, 5650, 2010, 1950, 3300], [2015, 2030, 5720, 2060, 1940, 3405]], BOXY],
  ['GMC', 'Savana', 'van', [[1996, 2030, 5690, 2010, 2130, 3430, { cowlAft: .32, hoodK: .5, screen: .5, face: { lamp: 'block', lampH: .22, lampIn: 30 } }]]],
  ['GMC', 'Canyon', 'pickup', [[2015, 2030, 5395, 1885, 1790, 3260, { bed: 1.55 }]]],
  ['Cadillac', 'Escalade', 'suv', [[1999, 2006, 5050, 2005, 1895, 2945], [2007, 2014, 5145, 2010, 1885, 2945], [2015, 2020, 5180, 2045, 1890, 2945], [2021, 2030, 5380, 2060, 1950, 3070]], { ...BOXY, rear: { lamp: 'tall', lampUp: .5, lampIn: 54, lampOut: 63 } }],
  ['Cadillac', 'Escalade ESV', 'suv', [[2003, 2030, 5700, 2045, 1890, 3300, { ...BOXY, rear: { lamp: 'tall', lampUp: .5, lampIn: 54, lampOut: 63 } }]]],
  ['Cadillac', 'XT5', 'suv', [[2017, 2030, 4815, 1905, 1675, 2855]]],
  ['Cadillac', 'XT4', 'suv', [[2019, 2030, 4600, 1880, 1630, 2780]]],
  ['Cadillac', 'XT6', 'suv', [[2020, 2030, 5050, 1965, 1750, 2865]]],
  ['Cadillac', 'SRX', 'suv', [[2004, 2009, 4950, 1845, 1720, 2955], [2010, 2016, 4835, 1910, 1670, 2805]]],
  ['Cadillac', 'CTS', 'sedan', [[2003, 2007, 4830, 1795, 1440, 2880], [2008, 2013, 4865, 1840, 1470, 2880], [2014, 2019, 4965, 1835, 1455, 2910]]],
  ['Cadillac', 'ATS', 'sedan', [[2013, 2019, 4645, 1805, 1420, 2775]]],
  ['Cadillac', 'XTS', 'sedan', [[2013, 2019, 5130, 1850, 1510, 2835]]],
  ['Cadillac', 'Lyriq', 'suv', [[2023, 2030, 4995, 1975, 1625, 3095, { ...FAST, face: { grilleKind: 'gloss', bars: 0 } }]]],
  ['Cadillac', 'CT5', 'sedan', [[2020, 2030, 4925, 1885, 1450, 2945, FASTBACK]]],
  ['Buick', 'Encore', 'suv', [[2013, 2022, 4280, 1775, 1660, 2555]]],
  ['Buick', 'Encore GX', 'suv', [[2020, 2030, 4355, 1815, 1630, 2595]]],
  ['Buick', 'Enclave', 'suv', [[2008, 2017, 5125, 2005, 1820, 3020], [2018, 2030, 5190, 2000, 1775, 3070]]],
  ['Buick', 'Envista', 'suv', [[2024, 2030, 4640, 1815, 1555, 2700, { ...FAST, face: { lamp: 'split' } }]]],
  ['Buick', 'Envision', 'suv', [[2016, 2030, 4665, 1840, 1695, 2750]]],
  ['Buick', 'LaCrosse', 'sedan', [[2005, 2019, 5000, 1860, 1500, 2835]]],
  // Subaru, Mazda, Mitsubishi
  ['Subaru', 'Forester', 'suv', [[1998, 2002, 4450, 1735, 1595, 2525], [2003, 2008, 4485, 1735, 1590, 2525], [2009, 2013, 4560, 1780, 1700, 2615], [2014, 2018, 4595, 1795, 1735, 2640], [2019, 2024, 4625, 1815, 1730, 2670], [2025, 2030, 4655, 1830, 1730, 2670]], { screen: .56, rearHeader: .2, glassRun: .1, tumble: .82, archTrim: true }],
  ['Subaru', 'Outback', 'suv', [[2000, 2004, 4760, 1745, 1580, 2650], [2005, 2009, 4795, 1770, 1605, 2670], [2010, 2014, 4780, 1820, 1670, 2740], [2015, 2019, 4815, 1840, 1680, 2745], [2020, 2030, 4860, 1855, 1680, 2745]], { shape: 'wagon', clear: .21, cladding: true, archTrim: true, hoodK: .56, cowlK: .68 }],
  ['Subaru', 'Crosstrek', 'suv', [[2013, 2017, 4450, 1780, 1615, 2635], [2018, 2023, 4465, 1805, 1615, 2665], [2024, 2030, 4480, 1800, 1620, 2670]], { archTrim: true, ...FAST, glassRun: .42, rearHeader: .55, rearDrop: .08 }],
  ['Subaru', 'Impreza', 'hatch', [[2002, 2007, 4415, 1740, 1440, 2525], [2008, 2011, 4415, 1740, 1475, 2620], [2012, 2016, 4415, 1740, 1465, 2645], [2017, 2023, 4475, 1775, 1455, 2670], [2024, 2030, 4475, 1780, 1480, 2670]]],
  ['Subaru', 'Legacy', 'sedan', [[2000, 2004, 4680, 1745, 1415, 2650], [2005, 2009, 4730, 1730, 1425, 2670], [2010, 2014, 4735, 1820, 1505, 2750], [2015, 2019, 4795, 1840, 1500, 2750], [2020, 2030, 4840, 1840, 1500, 2750]]],
  ['Subaru', 'Ascent', 'suv', [[2019, 2030, 5000, 1930, 1820, 2890, { archTrim: true }]]],
  ['Subaru', 'WRX', 'sedan', [[2015, 2030, 4595, 1795, 1475, 2650]]],
  ['Subaru', 'Solterra', 'suv', [[2023, 2030, 4690, 1860, 1650, 2850, { face: { grille: 'none' }, archTrim: true }]]],
  ['Mazda', 'CX-5', 'suv', [[2013, 2016, 4555, 1840, 1670, 2700], [2017, 2030, 4550, 1840, 1680, 2700]], { cowlAft: .58, archTrim: true }],
  ['Mazda', 'CX-30', 'suv', [[2020, 2030, 4395, 1795, 1565, 2655, { cowlAft: .58, archTrim: true, flare: .03, ...FAST, glassRun: .42, rearHeader: .55 }]]],
  ['Mazda', 'CX-50', 'suv', [[2023, 2030, 4720, 1920, 1620, 2815, { cowlAft: .6, archTrim: true, flare: .035 }]]],
  ['Mazda', 'CX-90', 'suv', [[2024, 2030, 5120, 1995, 1735, 3120, { cowlAft: .72 }]]],
  ['Mazda', 'CX-70', 'suv', [[2025, 2030, 5120, 1995, 1735, 3120, { cowlAft: .72 }]]],
  ['Mazda', 'CX-9', 'suv', [[2007, 2015, 5075, 1935, 1730, 2875], [2016, 2023, 5065, 1970, 1745, 2930, { cowlAft: .62 }]]],
  ['Mazda', 'CX-3', 'suv', [[2016, 2021, 4275, 1765, 1540, 2570, { cowlAft: .56, archTrim: true }]]],
  ['Mazda', 'CX-7', 'suv', [[2007, 2012, 4680, 1870, 1645, 2750, FAST]]],
  ['Mazda', 'Mazda3', 'sedan', [[2004, 2009, 4540, 1755, 1465, 2640], [2010, 2013, 4590, 1755, 1470, 2640], [2014, 2018, 4580, 1795, 1455, 2700, { cowlAft: .6 }], [2019, 2030, 4660, 1795, 1445, 2725, { cowlAft: .62 }]]],
  ['Mazda', 'Mazda6', 'sedan', [[2003, 2008, 4745, 1780, 1440, 2675], [2009, 2013, 4920, 1840, 1470, 2790], [2014, 2021, 4865, 1840, 1450, 2830, { cowlAft: .62 }]]],
  ['Mazda', 'MX-5 Miata', 'coupe', [[1990, 1997, 3948, 1676, 1224, 2266, { cowlAft: .61, screen: .55, hoodK: .48, noseR: .49, face: { lamp:'round', lampR:.062, grille:'none' }, rear: { lamp:'round' } }], [1999, 2030, 3915, 1735, 1235, 2310, { cowlAft: .65, rearHeader: .85, deck: .45 }]]],
  ['Mazda', 'Mazda5', 'minivan', [[2006, 2015, 4585, 1750, 1615, 2750]]],
  ['Mitsubishi', 'Outlander', 'suv', [[2003, 2006, 4550, 1750, 1685, 2625], [2007, 2013, 4640, 1800, 1680, 2670], [2014, 2021, 4695, 1810, 1710, 2670], [2022, 2030, 4710, 1860, 1745, 2705, { face: { lamp: 'split' } }]]],
  ['Mitsubishi', 'Outlander Sport', 'suv', [[2011, 2024, 4295, 1770, 1630, 2670]]],
  ['Mitsubishi', 'Eclipse Cross', 'suv', [[2018, 2030, 4405, 1805, 1685, 2670, FAST]]],
  ['Mitsubishi', 'Mirage', 'hatch', [[2014, 2024, 3795, 1665, 1510, 2450]]],
  ['Mitsubishi', 'Lancer', 'sedan', [[2002, 2017, 4570, 1760, 1490, 2635]]],
  ['Mitsubishi', 'Galant', 'sedan', [[1999, 2012, 4850, 1840, 1470, 2750]]],
  // Lexus, Acura, Infiniti
  ['Lexus', 'RX', 'suv', [[1999, 2003, 4575, 1815, 1670, 2615], [2004, 2009, 4730, 1845, 1680, 2715], [2010, 2015, 4770, 1885, 1685, 2740], [2016, 2022, 4890, 1895, 1690, 2790], [2023, 2030, 4890, 1920, 1695, 2850, { rear: BAR }]], { ...FAST, glassRun: .42, rearHeader: .55, rearDrop: .08 }],
  ['Lexus', 'NX', 'suv', [[2015, 2021, 4630, 1845, 1645, 2660], [2022, 2030, 4660, 1865, 1660, 2690, { rear: BAR }]], { ...FAST, glassRun: .4, rearHeader: .52 }],
  ['Lexus', 'ES', 'sedan', [[1997, 2001, 4830, 1790, 1395, 2670], [2002, 2006, 4855, 1810, 1455, 2720], [2007, 2012, 4855, 1820, 1450, 2775], [2013, 2018, 4895, 1820, 1450, 2820], [2019, 2030, 4975, 1865, 1445, 2870, FASTBACK]]],
  ['Lexus', 'GX', 'suv', [[2003, 2009, 4780, 1880, 1895, 2790], [2010, 2023, 4880, 1885, 1885, 2790], [2024, 2030, 5005, 1980, 1920, 2850, { screen: .34 }]], { ...BOXY, screen: .5, rear: BLOCK }],
  ['Lexus', 'IS', 'sedan', [[2001, 2005, 4485, 1720, 1410, 2670], [2006, 2013, 4575, 1800, 1425, 2730], [2014, 2020, 4665, 1810, 1430, 2800], [2021, 2030, 4710, 1840, 1435, 2800, { rear: BAR }]], { cowlAft: .62 }],
  ['Lexus', 'GS', 'sedan', [[1998, 2005, 4805, 1800, 1440, 2800], [2006, 2011, 4825, 1820, 1425, 2850], [2013, 2020, 4850, 1840, 1455, 2850]], { cowlAft: .62 }],
  ['Lexus', 'LS', 'sedan', [[1995, 2006, 5005, 1830, 1490, 2925], [2007, 2017, 5060, 1875, 1475, 2970], [2018, 2030, 5235, 1900, 1450, 3125]], { cowlAft: .65 }],
  ['Lexus', 'TX', 'suv', [[2024, 2030, 5160, 1990, 1780, 2950]]],
  ['Lexus', 'UX', 'suv', [[2019, 2030, 4495, 1840, 1540, 2640, { rear: BAR }]]],
  ['Lexus', 'LX', 'suv', [[1998, 2007, 4890, 1940, 1850, 2850], [2008, 2021, 5065, 1980, 1865, 2850], [2022, 2030, 5100, 1990, 1885, 2850]], BOXY],
  ['Lexus', 'CT', 'hatch', [[2011, 2017, 4320, 1765, 1440, 2600]]],
  ['Lexus', 'RC', 'coupe', [[2015, 2030, 4695, 1840, 1395, 2730]]],
  ['Acura', 'MDX', 'suv', [[2001, 2006, 4790, 1955, 1745, 2700], [2007, 2013, 4850, 1995, 1735, 2750], [2014, 2020, 4935, 1960, 1715, 2820], [2022, 2030, 5040, 2000, 1705, 2890, { cowlAft: .62 }]]],
  ['Acura', 'RDX', 'suv', [[2007, 2012, 4590, 1870, 1655, 2650], [2013, 2018, 4685, 1870, 1650, 2685], [2019, 2030, 4745, 1900, 1670, 2750]]],
  ['Acura', 'TLX', 'sedan', [[2015, 2020, 4830, 1855, 1445, 2775], [2021, 2030, 4940, 1910, 1430, 2870, { cowlAft: .66 }]]],
  ['Acura', 'TL', 'sedan', [[1999, 2003, 4900, 1785, 1395, 2745], [2004, 2008, 4810, 1835, 1440, 2740], [2009, 2014, 4960, 1880, 1450, 2775]]],
  ['Acura', 'TSX', 'sedan', [[2004, 2008, 4660, 1765, 1455, 2670], [2009, 2014, 4725, 1840, 1440, 2705]]],
  ['Acura', 'ILX', 'sedan', [[2013, 2022, 4620, 1795, 1410, 2670]]],
  ['Acura', 'Integra', 'hatch', [[2023, 2030, 4720, 1830, 1410, 2735, { rearHeader: 1.15, glassRun: .85, rearDrop: .12 }]]],
  ['Acura', 'RL', 'sedan', [[1996, 2012, 4975, 1845, 1455, 2800]]],
  ['Acura', 'ADX', 'suv', [[2025, 2030, 4720, 1840, 1620, 2655]]],
  ['Acura', 'ZDX', 'suv', [[2010, 2013, 4885, 1995, 1595, 2750, FAST], [2024, 2030, 5020, 1955, 1635, 3095]]],
  ['Infiniti', 'QX60', 'suv', [[2013, 2020, 4990, 1960, 1740, 2900], [2022, 2030, 5035, 1980, 1770, 2900]]],
  ['Infiniti', 'JX35', 'suv', [[2013, 2013, 4990, 1960, 1720, 2900]]],
  ['Infiniti', 'Q50', 'sedan', [[2014, 2024, 4800, 1820, 1445, 2850, { cowlAft: .62 }]]],
  ['Infiniti', 'QX50', 'suv', [[2008, 2017, 4630, 1800, 1590, 2800, { cowlAft: .66, ...FAST, glassRun: .4, rearHeader: .55 }], [2019, 2025, 4690, 1900, 1680, 2800]]],
  ['Infiniti', 'QX80', 'suv', [[2011, 2030, 5340, 2030, 1925, 3075, BOXY]]],
  ['Infiniti', 'QX56', 'suv', [[2004, 2013, 5255, 2000, 1955, 3130, BOXY]]],
  ['Infiniti', 'M35', 'sedan', [[2003, 2010, 4930, 1845, 1500, 2900]]],
  ['Infiniti', 'M37', 'sedan', [[2011, 2013, 4945, 1845, 1500, 2900]]],
  ['Infiniti', 'QX65', 'suv', [[2026, 2030, 5035, 1980, 1700, 2900, FAST]]],
  ['Infiniti', 'EX35', 'wagon', [[2008, 2012, 4630, 1800, 1590, 2800, { cowlAft: .66 }]]],
  ['Infiniti', 'G37', 'sedan', [[2008, 2013, 4750, 1770, 1450, 2850, { cowlAft: .64 }]]],
  ['Infiniti', 'G35', 'sedan', [[2003, 2008, 4735, 1750, 1465, 2850, { cowlAft: .64 }]]],
  ['Infiniti', 'FX35', 'suv', [[2003, 2013, 4865, 1925, 1650, 2885, { cowlAft: .75, ...FAST }]]],
  ['Infiniti', 'QX70', 'suv', [[2014, 2017, 4865, 1925, 1680, 2885, { cowlAft: .75, ...FAST }]]],
  ['Infiniti', 'QX55', 'suv', [[2022, 2025, 4730, 1900, 1620, 2800, FAST]]],
  ['Infiniti', 'QX4', 'suv', [[1997, 2003, 4670, 1840, 1795, 2700, BOXY]]],
  // BMW, MINI
  ['BMW', 'X5', 'suv', [[2000, 2006, 4665, 1870, 1705, 2820], [2007, 2013, 4855, 1935, 1765, 2935], [2014, 2018, 4885, 1940, 1760, 2935], [2019, 2030, 4920, 2005, 1745, 2975]], { cowlAft: .62 }],
  ['BMW', 'X3', 'suv', [[2004, 2010, 4565, 1855, 1675, 2795], [2011, 2017, 4650, 1880, 1660, 2810], [2018, 2024, 4710, 1890, 1675, 2865], [2025, 2030, 4755, 1920, 1660, 2865]], { cowlAft: .62 }],
  ['BMW', 'X1', 'suv', [[2013, 2015, 4455, 1800, 1545, 2760, { cowlAft: .68 }], [2016, 2022, 4440, 1820, 1600, 2670], [2023, 2030, 4500, 1845, 1630, 2690]]],
  ['BMW', 'X7', 'suv', [[2019, 2030, 5150, 2000, 1805, 3105, { cowlAft: .66, screen: .56, face: { grilleLow: .5, grilleHalf: 16 } }]]],
  ['BMW', 'X6', 'suv', [[2008, 2014, 4875, 1985, 1690, 2935], [2015, 2019, 4910, 1990, 1700, 2935], [2020, 2030, 4935, 2005, 1695, 2975]], { cowlAft: .64, ...FAST, rearHeader: 1.1, glassRun: .85, rearDrop: .12 }],
  ['BMW', 'X4', 'suv', [[2015, 2025, 4750, 1920, 1620, 2865, { cowlAft: .64, ...FAST, rearHeader: 1.05, glassRun: .8, rearDrop: .12 }]]],
  ['BMW', 'X2', 'suv', [[2018, 2030, 4375, 1825, 1525, 2670, FAST]]],
  ['BMW', '2 Series', 'coupe', [[2014, 2030, 4470, 1775, 1420, 2690, { cowlAft: .66 }]]],
  ['BMW', '3 Series', 'sedan', [[1992, 1998, 4435, 1700, 1395, 2700], [1999, 2005, 4470, 1740, 1415, 2725], [2006, 2011, 4520, 1815, 1420, 2760], [2012, 2018, 4625, 1810, 1430, 2810], [2019, 2030, 4710, 1825, 1440, 2850]], { cowlAft: .66 }],
  ['BMW', '4 Series', 'coupe', [[2014, 2020, 4640, 1825, 1375, 2810], [2021, 2030, 4770, 1850, 1385, 2850, { face: { grilleLow: .2, grilleHalf: 11 } }]], { cowlAft: .68 }],
  ['BMW', '5 Series', 'sedan', [[1997, 2003, 4775, 1800, 1435, 2830], [2004, 2010, 4855, 1845, 1470, 2890], [2011, 2016, 4900, 1860, 1465, 2970], [2017, 2023, 4935, 1870, 1480, 2975], [2024, 2030, 5060, 1900, 1515, 2995]], { cowlAft: .68 }],
  ['BMW', '7 Series', 'sedan', [[1995, 2008, 5030, 1900, 1490, 2990], [2009, 2022, 5100, 1900, 1480, 3070], [2023, 2030, 5390, 1950, 1545, 3215, { face: { lamp: 'split', grilleLow: .45, grilleHalf: 15 } }]], { cowlAft: .7 }],
  ['BMW', 'i4', 'sedan', [[2022, 2030, 4785, 1850, 1450, 2855, { ...FASTBACK, cowlAft: .66, face: { grilleLow: .2, grilleHalf: 11 } }]]],
  ['BMW', 'iX', 'suv', [[2022, 2030, 4955, 1965, 1695, 3000, { face: { grilleLow: .4, grilleHalf: 12 } }]]],
  ['BMW', 'Z4', 'coupe', [[2003, 2030, 4325, 1865, 1305, 2470, { cowlAft: .85 }]]],
  ['MINI', 'Hardtop', 'hatch', [[2002, 2013, 3700, 1685, 1410, 2465], [2014, 2030, 3850, 1725, 1415, 2495]], { doors: 2, cowlAft: .3, screen: .45, rearHeader: .22, glassRun: .12, rearDrop: .03, tumble: .8, blackRoof: true, face: { lamp: 'round', lampR: .095, lampAt: 36, lampY: .92, grille: 'hex', grilleLow: .25, grilleHalf: 17, intake: false }, rear: { lamp: 'block', lampH: .2, lampDrop: .12 } }],
  ['MINI', 'Countryman', 'suv', [[2011, 2016, 4110, 1790, 1560, 2595], [2017, 2030, 4300, 1820, 1560, 2670]], { cowlAft: .36, screen: .5, tumble: .82, blackRoof: true, face: { lamp: 'round', lampR: .1, lampAt: 36, lampY: .9, grille: 'hex', grilleLow: .25, grilleHalf: 17, intake: false }, rear: { lamp: 'block', lampH: .22, lampDrop: .12 } }],
  ['MINI', 'Clubman', 'wagon', [[2008, 2024, 4255, 1800, 1440, 2670, { blackRoof: true, face: { lamp: 'round', lampR: .095, lampAt: 36, lampY: .92, grille: 'hex', grilleLow: .25, grilleHalf: 17, intake: false } }]]],
  // Mercedes-Benz, smart
  ['Mercedes-Benz', 'GLE-Class', 'suv', [[2016, 2019, 4820, 1935, 1795, 2915], [2020, 2030, 4925, 1945, 1795, 2995]]],
  ['Mercedes-Benz', 'ML-Class', 'suv', [[2012, 2015, 4805, 1925, 1795, 2915]]],
  ['Mercedes-Benz', 'M-Class', 'suv', [[1998, 2005, 4640, 1840, 1820, 2820], [2006, 2011, 4780, 1910, 1815, 2915]]],
  ['Mercedes-Benz', 'GLC-Class', 'suv', [[2016, 2022, 4655, 1890, 1645, 2875], [2023, 2030, 4715, 1890, 1640, 2890]], { cowlAft: .62 }],
  ['Mercedes-Benz', 'GLK-Class', 'suv', [[2010, 2015, 4525, 1840, 1690, 2755, BOXY]]],
  ['Mercedes-Benz', 'GLS-Class', 'suv', [[2017, 2019, 5130, 1935, 1850, 3075], [2020, 2030, 5210, 1955, 1825, 3135]]],
  ['Mercedes-Benz', 'GL-Class', 'suv', [[2007, 2016, 5100, 1935, 1850, 3075]]],
  ['Mercedes-Benz', 'GLA-Class', 'suv', [[2015, 2020, 4420, 1805, 1495, 2700], [2021, 2030, 4410, 1835, 1610, 2730]]],
  ['Mercedes-Benz', 'GLB-Class', 'suv', [[2020, 2030, 4635, 1835, 1660, 2830, { ...BOXY, screen: .52 }]]],
  ['Mercedes-Benz', 'G-Class', 'suv', [[1990, 2030, 4765, 1930, 1970, 2890, { ...BOXY, screen: .2, cowlAft: .62, hoodK: .6, cowlK: .64, tumble: .92, flare: .05, face: { ...ROUND, lampAt: 36, lampR: .1, grille: 'trap', grilleWide: [1, 1], grilleLow: .55 }, rear: { lamp: 'block', lampH: .1, lampDrop: .5 }, rails: false }]]],
  ['Mercedes-Benz', 'C-Class', 'sedan', [[1994, 2000, 4505, 1720, 1415, 2690], [2001, 2007, 4525, 1730, 1425, 2715], [2008, 2014, 4580, 1770, 1445, 2760], [2015, 2021, 4685, 1810, 1440, 2840], [2022, 2030, 4750, 1820, 1440, 2865]], { cowlAft: .64 }],
  ['Mercedes-Benz', 'E-Class', 'sedan', [[1996, 2002, 4795, 1800, 1440, 2835, { face: ROUND }], [2003, 2009, 4820, 1820, 1450, 2855, { face: ROUND }], [2010, 2016, 4870, 1855, 1470, 2875], [2017, 2023, 4925, 1850, 1470, 2940], [2024, 2030, 4950, 1880, 1470, 2960]], { cowlAft: .66 }],
  ['Mercedes-Benz', 'S-Class', 'sedan', [[2000, 2006, 5045, 1855, 1445, 2965], [2007, 2013, 5225, 1870, 1475, 3165], [2014, 2020, 5255, 1900, 1495, 3165], [2021, 2030, 5290, 1955, 1505, 3215]], { cowlAft: .7 }],
  ['Mercedes-Benz', 'CLA-Class', 'sedan', [[2014, 2030, 4690, 1830, 1440, 2730, FASTBACK]]],
  ['Mercedes-Benz', 'A-Class', 'sedan', [[2019, 2022, 4550, 1795, 1445, 2730]]],
  ['Mercedes-Benz', 'CLE', 'coupe', [[2024, 2030, 4850, 1860, 1420, 2865]]],
  ['Mercedes-Benz', 'SL-Class', 'coupe', [[2003, 2012, 4535, 1815, 1295, 2560, { cowlAft: .73, screen: .67, face: ROUND, tailR:.34 }]]],
  ['Mercedes-Benz', 'CLK-Class', 'coupe', [[1998, 2009, 4650, 1740, 1410, 2715, { face: ROUND }]]],
  ['Mercedes-Benz', 'CLS-Class', 'sedan', [[2006, 2023, 4990, 1890, 1435, 2940, FASTBACK]]],
  ['Mercedes-Benz', 'Sprinter', 'van', [[2007, 2030, 5930, 2020, 2440, 3665, { hoodK: .46, cowlK: .52, screen: .7 }]]],
  ['Mercedes-Benz', 'Metris', 'van', [[2016, 2023, 5140, 1930, 1910, 3200]]],
  ['Mercedes-Benz', 'R-Class', 'minivan', [[2006, 2012, 5160, 1920, 1660, 3215]]],
  ['Mercedes-Benz', 'EQB', 'suv', [[2022, 2030, 4685, 1835, 1665, 2830, { ...BOXY, screen: .52, face: { grilleKind: 'gloss', bars: 0 }, rear: BAR }]]],
  ['smart', 'fortwo', 'hatch', [[2008, 2019, 2695, 1660, 1555, 1870, { shape: 'hatch', doors: 2, cowlAft: .1, screen: .55, rearHeader: .12, glassRun: .08, tumble: .85, FO: .42 }]]],
  // Audi, Volkswagen, Porsche
  ['Audi', 'Q5', 'suv', [[2009, 2017, 4630, 1880, 1655, 2810], [2018, 2024, 4665, 1895, 1660, 2820], [2025, 2030, 4715, 1900, 1650, 2820, { rear: BAR }]]],
  ['Audi', 'Q7', 'suv', [[2007, 2015, 5090, 1985, 1740, 3000], [2017, 2030, 5065, 1970, 1740, 2995]]],
  ['Audi', 'Q3', 'suv', [[2015, 2018, 4390, 1830, 1590, 2605], [2019, 2030, 4485, 1850, 1615, 2680]]],
  ['Audi', 'Q8', 'suv', [[2019, 2030, 4990, 1995, 1705, 2995, { ...FAST, glassRun: .45, rearHeader: .6, rear: BAR }]]],
  ['Audi', 'A4', 'sedan', [[1996, 2001, 4480, 1735, 1415, 2615], [2002, 2008, 4585, 1770, 1430, 2650], [2009, 2016, 4700, 1825, 1425, 2810], [2017, 2030, 4740, 1845, 1430, 2820]]],
  ['Audi', 'A3', 'sedan', [[2015, 2030, 4460, 1795, 1415, 2635]]],
  ['Audi', 'A5', 'coupe', [[2008, 2030, 4700, 1845, 1370, 2765]]],
  ['Audi', 'A6', 'sedan', [[1998, 2004, 4795, 1810, 1450, 2760], [2005, 2011, 4915, 1855, 1460, 2845], [2012, 2018, 4930, 1875, 1455, 2910], [2019, 2030, 4940, 1885, 1455, 2925]]],
  ['Audi', 'A7', 'sedan', [[2012, 2030, 4970, 1910, 1420, 2915, { ...FASTBACK, rear: BAR }]]],
  ['Audi', 'A8', 'sedan', [[1997, 2030, 5170, 1945, 1470, 3000]]],
  ['Audi', 'e-tron', 'suv', [[2019, 2030, 4900, 1935, 1630, 2930, { rear: BAR }]]],
  ['Audi', 'Q4 e-tron', 'suv', [[2022, 2030, 4590, 1865, 1640, 2765, { rear: BAR }]]],
  ['Volkswagen', 'Tiguan', 'suv', [[2009, 2017, 4425, 1810, 1685, 2605], [2018, 2030, 4705, 1840, 1675, 2790, { noseR: .3, noseW: .86 }]]],
  ['Volkswagen', 'Jetta', 'sedan', [[1999, 2005, 4375, 1735, 1440, 2515], [2006, 2010, 4555, 1780, 1460, 2580], [2011, 2018, 4630, 1780, 1455, 2650], [2019, 2030, 4700, 1800, 1460, 2685]]],
  ['Volkswagen', 'Atlas', 'suv', [[2018, 2030, 5035, 1990, 1780, 2980, { ...BOXY, screen: .55 }]]],
  ['Volkswagen', 'Atlas Cross Sport', 'suv', [[2020, 2030, 4965, 1990, 1725, 2980, FAST]]],
  ['Volkswagen', 'Passat', 'sedan', [[1998, 2005, 4705, 1745, 1460, 2705], [2006, 2010, 4780, 1820, 1470, 2710], [2012, 2022, 4870, 1835, 1485, 2805]]],
  ['Volkswagen', 'Taos', 'suv', [[2022, 2030, 4465, 1840, 1635, 2690, { noseR: .3, noseW: .86 }]]],
  ['Volkswagen', 'Golf', 'hatch', [[1999, 2006, 4150, 1735, 1440, 2510], [2007, 2014, 4200, 1780, 1480, 2580], [2015, 2021, 4255, 1800, 1450, 2635]], { rearHeader: .3, glassRun: .18, rearDrop: .04 }],
  ['Volkswagen', 'GTI', 'hatch', [[2006, 2030, 4270, 1800, 1445, 2630, { rearHeader: .3, glassRun: .18, rearDrop: .04 }]]],
  ['Volkswagen', 'Beetle', 'coupe', [[1998, 2010, 4090, 1725, 1500, 2510], [2012, 2019, 4280, 1810, 1485, 2540]], { shape: 'hatch', doors: 2, face: { lamp: 'round', lampR: .09, lampAt: 40, lampY: .95, grille: 'none' }, noseR: .6, noseW: .6, cowlAft: .35, screen: .7, peak: .5, rearHeader: 1.3, glassRun: .9, rearDrop: .35, flare: .05, rear: { lamp: 'block', lampH: .16, lampDrop: .0 } }],
  ['Volkswagen', 'ID.4', 'suv', [[2021, 2030, 4585, 1850, 1635, 2765, { face: { grille: 'none' }, rear: BAR }]]],
  ['Volkswagen', 'CC', 'sedan', [[2009, 2017, 4800, 1855, 1415, 2710, FASTBACK]]],
  ['Volkswagen', 'Touareg', 'suv', [[2004, 2017, 4755, 1930, 1725, 2855]]],
  ['Volkswagen', 'Routan', 'minivan', [[2009, 2014, 5145, 1955, 1750, 3080]]],
  ['Porsche', 'Cayenne', 'suv', [[2003, 2010, 4780, 1930, 1700, 2855], [2011, 2018, 4845, 1940, 1705, 2895], [2019, 2030, 4920, 1985, 1695, 2895, { rear: BAR }]]],
  ['Porsche', 'Macan', 'suv', [[2015, 2030, 4695, 1925, 1625, 2805, { ...FAST, glassRun: .45, rearHeader: .6, rear: BAR }]]],
  ['Porsche', '911', 'coupe', [[1999, 2030, 4520, 1850, 1300, 2450, { cowlAft: .35, hoodK: .5, screen: .7, rearHeader: 1.5, deck: .18, deckK: .68, noseR: .55, noseW: .62, rear: BAR }]]],
  ['Porsche', 'Panamera', 'sedan', [[2010, 2030, 5050, 1935, 1420, 2950, { ...FASTBACK, rear: BAR }]]],
  ['Porsche', 'Taycan', 'sedan', [[2020, 2030, 4965, 1965, 1380, 2900, { ...FASTBACK, rear: BAR }]]],
  // Volvo, Land Rover, Jaguar and others
  ['Volvo', 'XC90', 'suv', [[2003, 2014, 4800, 1900, 1785, 2855], [2016, 2030, 4950, 1925, 1775, 2985]], { rear: { lamp: 'tall', lampUp: .5 } }],
  ['Volvo', 'XC60', 'suv', [[2010, 2017, 4630, 1890, 1715, 2775], [2018, 2030, 4690, 1900, 1660, 2865]], { rear: { lamp: 'tall', lampUp: .45 } }],
  ['Volvo', 'XC40', 'suv', [[2019, 2030, 4425, 1865, 1650, 2700, { rear: { lamp: 'tall', lampUp: .45 }, noseR: .28, noseW: .88, archTrim: true }]]],
  ['Volvo', 'S60', 'sedan', [[2001, 2009, 4605, 1805, 1430, 2715], [2011, 2018, 4630, 1865, 1485, 2775], [2019, 2030, 4760, 1850, 1430, 2870]]],
  ['Volvo', 'S90', 'sedan', [[2017, 2030, 5090, 1880, 1445, 3060]]],
  ['Volvo', 'XC70', 'wagon', [[2001, 2016, 4840, 1860, 1605, 2815, { clear: .2, cladding: true, archTrim: true, rear: { lamp: 'tall', lampUp: .4 } }]]],
  ['Volvo', 'V60', 'wagon', [[2015, 2030, 4760, 1850, 1430, 2870, { rear: { lamp: 'tall', lampUp: .35 } }]]],
  ['Land Rover', 'Range Rover Sport', 'suv', [[2006, 2013, 4790, 1930, 1785, 2745, BOXY], [2014, 2022, 4850, 1985, 1780, 2925], [2023, 2030, 4945, 2045, 1820, 2995, { rear: BAR }]], { blackRoof: true, screen: .55 }],
  ['Land Rover', 'Range Rover', 'suv', [[1995, 2002, 4715, 1890, 1820, 2745], [2003, 2012, 4970, 1955, 1865, 2880], [2013, 2021, 5000, 1985, 1835, 2920], [2022, 2030, 5050, 2045, 1870, 2995, { rear: { lamp: 'tall', lampUp: .3, lampIn: 55, lampOut: 61 } }]], { ...BOXY, screen: .5, tumble: .82, blackRoof: true }],
  ['Land Rover', 'Range Rover Evoque', 'suv', [[2012, 2030, 4370, 1900, 1650, 2680, { blackRoof: true, rearDrop: .12, screen: .6 }]]],
  ['Land Rover', 'Range Rover Velar', 'suv', [[2018, 2030, 4800, 1930, 1665, 2875, { blackRoof: true, rearDrop: .1, rear: BAR }]]],
  ['Land Rover', 'Discovery', 'suv', [[1999, 2004, 4705, 1885, 1940, 2540, BOXY], [2017, 2030, 4970, 2000, 1890, 2925]]],
  ['Land Rover', 'Discovery Sport', 'suv', [[2015, 2030, 4600, 1895, 1725, 2740]]],
  ['Land Rover', 'LR4', 'suv', [[2010, 2016, 4830, 1915, 1890, 2885, BOXY]]],
  ['Land Rover', 'LR3', 'suv', [[2005, 2009, 4850, 1915, 1890, 2885, BOXY]]],
  ['Land Rover', 'LR2', 'suv', [[2008, 2015, 4500, 1910, 1740, 2660, BOXY]]],
  ['Land Rover', 'Defender', 'suv', [[1990, 1997, 4440, 1790, 1970, 2795, { ...BOXY, screen: .2, tumble: .92, face: { ...ROUND, grille: 'bar', lampAt: 34, chrome: false }, rear: { lamp: 'block', lampH: .12, lampDrop: .4 }, blackRoof: false }], [2020, 2030, 5020, 2010, 1970, 3020, { ...BOXY, screen: .32, tumble: .9, flare: .05, archTrim: true, face: { lamp: 'round', lampR: .085, lampAt: 40, grille: 'bar', chrome: false }, rear: { lamp: 'block', lampH: .34, lampIn: 55, lampOut: 61, lampDrop: -.2 }, blackRoof: false }]]],
  ['Jaguar', 'F-PACE', 'suv', [[2017, 2030, 4745, 1935, 1665, 2875, FAST]]],
  ['Jaguar', 'XF', 'sedan', [[2009, 2024, 4960, 1880, 1460, 2960]]],
  ['Jaguar', 'XJ', 'sedan', [[1998, 2019, 5130, 1900, 1455, 3030]]],
  ['Tesla', 'Model Y', 'suv', [[2020, 2030, 4750, 1920, 1625, 2890, { cowlAft: .32, screen: .95, hoodK: .55, rearHeader: 1.0, glassRun: .8, rearDrop: .14, clear: .17, cladding: false, rails: false, sunroof: 1.3, noseR: .5, noseW: .7, rear: { lamp: 'wrap', lampIn: 34, lampDrop: .12 } }]]],
  ['Tesla', 'Model 3', 'sedan', [[2017, 2030, 4695, 1850, 1445, 2875, { cowlAft: .3, screen: .95, rearHeader: 1.25, deck: .28, deckK: .76, sunroof: 1.2, noseR: .5, noseW: .7, face: {lamp:'blade',lampRise:.096,lampIn:31,lampH:.113,intakeHalf:32}, rear:{lamp:'blade',lampIn:17,lampH:.108,strip:'gloss'} }]]],
  ['Tesla', 'Model S', 'sedan', [[2012, 2030, 4980, 1965, 1445, 2960, { ...FASTBACK, sunroof: 1.2, face: { grille: 'none', intakeHalf: 34 } }]]],
  ['Tesla', 'Model X', 'suv', [[2016, 2030, 5035, 2000, 1680, 2965, { cowlAft: .3, screen: 1.0, rearHeader: 1.0, glassRun: .75, rearDrop: .14, clear: .18, cladding: false, rails: false, sunroof: 1.2 }]]],
  ['Tesla', 'Cybertruck', 'pickup', [[2024, 2030, 5685, 2030, 1790, 3635]]],
  ['Rivian', 'R1S', 'suv', [[2022, 2030, 5100, 2015, 1965, 3075, { ...BOXY, screen: .5, face: { lamp: 'stack', lampH: .2, grille: 'none' }, rear: BAR }]]],
  ['Rivian', 'R1T', 'pickup', [[2022, 2030, 5515, 2015, 1985, 3450, { bed: 1.4, face: { lamp: 'stack', lampH: .2, grille: 'none' } }]]],
  ['Polestar', '2', 'sedan', [[2021, 2030, 4605, 1860, 1480, 2735, { ...FASTBACK, face: { grille: 'trap', chrome: false }, rear: BAR }]]],
  ['Lucid', 'Air', 'sedan', [[2022, 2030, 4975, 1940, 1410, 2960, { ...FASTBACK, face: { grille: 'none' }, rear: BAR, sunroof: 1.3 }]]],
  ['Alfa Romeo', 'Stelvio', 'suv', [[2018, 2030, 4690, 1905, 1650, 2820, { cowlAft: .66, ...FAST, glassRun: .42, rearHeader: .55 }]]],
  ['Alfa Romeo', 'Giulia', 'sedan', [[2017, 2030, 4640, 1860, 1435, 2820, { cowlAft: .68 }]]],
  ['Maserati', 'Ghibli', 'sedan', [[2014, 2024, 4970, 1945, 1460, 3000, { cowlAft: .7 }]]],
  ['Maserati', 'Levante', 'suv', [[2017, 2024, 5005, 1980, 1680, 3005, { cowlAft: .72, ...FAST }]]],
  ['FIAT', '500', 'hatch', [[2012, 2019, 3545, 1625, 1520, 2300, { doors: 2, cowlAft: .2, screen: .5, rearHeader: .25, glassRun: .15, tumble: .82, face: { lamp: 'round', lampR: .085, lampAt: 38, lampY: .95, grille: 'none' } }]]],
  ['FIAT', '500X', 'suv', [[2016, 2023, 4250, 1795, 1600, 2570, { face: { lamp: 'round', lampR: .09, lampAt: 38, lampY: .92, grille: 'bar' } }]]],
  ['FIAT', '500L', 'hatch', [[2014, 2020, 4250, 1780, 1670, 2610]]],
  ['Hummer', 'H2', 'suv', [[2003, 2009, 5170, 2065, 2010, 3120, { ...BOXY, screen: .2, face: { ...ROUND, grille: 'slots', grilleHalf: 20 } }]]],
  ['Hummer', 'H3', 'suv', [[2006, 2010, 4780, 1900, 1895, 2840, { ...BOXY, screen: .2, face: { ...ROUND, grille: 'slots', grilleHalf: 20 } }]]],
  ['Saturn', 'Vue', 'suv', [[2002, 2010, 4575, 1850, 1705, 2705]]],
  ['Pontiac', 'Vibe', 'hatch', [[2003, 2010, 4365, 1765, 1550, 2600]]],
  ['Suzuki', 'SX4', 'hatch', [[2007, 2013, 4135, 1730, 1585, 2500]]],
];

// What a car of each style measures when nothing says: [length, width, height, wheelbase].
const TYPICAL = { sedan: [4750, 1820, 1455, 2750], coupe: [4600, 1850, 1380, 2700], hatch: [4250, 1770, 1480, 2600], wagon: [4750, 1820, 1500, 2750], suv: [4650, 1870, 1680, 2750], minivan: [5120, 1980, 1750, 3020], pickup: [5650, 2000, 1900, 3550], van: [5450, 2020, 2100, 3350] };
const PREMIUM = new Set(['Lexus', 'Acura', 'Infiniti', 'BMW', 'Mercedes-Benz', 'Audi', 'Volvo', 'Land Rover', 'Cadillac', 'Lincoln', 'Porsche', 'Genesis', 'Jaguar', 'Maserati', 'Alfa Romeo', 'Tesla', 'Lucid', 'Polestar', 'Rivian']);

const AMBER = new Set(['Toyota', 'Lexus', 'Acura', 'Infiniti', 'BMW', 'Mercedes-Benz', 'Audi', 'Volvo', 'Subaru', 'Porsche', 'MINI', 'Tesla', 'Land Rover', 'Jaguar', 'Genesis', 'Alfa Romeo', 'Maserati']);
const ELECTRIC = new Set(['Tesla', 'Lucid', 'Rivian', 'Polestar']);
const hash = text => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/**
 * A make's face in a period: `face` is the nose, `rear` the tail (vehicle-generator.js).
 * Lamps went from upright blocks to swept wedges to slim strips for nearly every make;
 * the grille is what tells them apart.
 */
function brandLook(make, year, shape) {
  const truck = shape === 'pickup' || shape === 'van', tall = shape === 'suv' || shape === 'minivan' || truck;
  const lamp = truck ? (year >= 2019 ? 'stack' : 'block') : year < 2004 ? 'block' : year < 2015 ? 'wedge' : 'slim';
  const rear = { lamp: truck ? 'block' : shape === 'sedan' || shape === 'coupe' ? 'wrap' : year < 2009 ? 'block' : shape === 'minivan' ? 'tall' : 'wrap' };
  if (rear.lamp === 'wrap' && tall) Object.assign(rear, { lampIn: 22, lampDrop: .1, lampH: .16 });
  if (rear.lamp === 'block' && !truck) Object.assign(rear, { lampH: .3, lampDrop: .02 });
  const face = { lamp, fog: year >= 2003 && year < 2019 && !truck };
  const grille = (g, more = {}) => Object.assign(face, { grille: g }, more);
  if (truck) grille('trap', { grilleLow: .42, grilleHalf: 27, lampIn: 31, grilleWide: [.9, 1], bars: 3, intake: shape === 'van', lampH: .2 });
  switch (make) {
    case 'Honda': case 'Acura':
      if (make === 'Acura') { year < 2009 ? grille('trap', { grilleLow: .66 }) : year < 2017 ? grille('trap', { grilleKind: 'chrome', bars: 0, grilleLow: .66, grilleWide: [.5, 1] }) : grille('hex', { grilleLow: .3, hexWide: [.55, 1, .9], hexMid: .72, bars: 0, chrome: false, intake: false }); break; }
      if (!truck) year < 2006 ? grille('trap', { grilleLow: .7, bars: 1 }) : year < 2016 ? grille('trap', { grilleLow: .64, bars: 2 }) : grille('bar', {});
      break;
    case 'Toyota': if (!truck) year < 2007 ? grille('trap', { grilleLow: .72, bars: 1 }) : year < 2014 ? grille('bar', {}) : tall ? grille('hex', { grilleLow: .22, hexWide: [.8, 1, .7], chrome: false, intake: false, bars: 4 }) : grille('mouth', { chrome: false }); break;
    case 'Lexus': year < 2013 ? grille('trap', { grilleLow: .62, bars: 3 }) : grille('spindle', { grilleLow: .08, grilleHalf: 20, intake: false, lampIn: 26 }); break;
    case 'Nissan': case 'Infiniti': if (!truck) year < 2013 ? grille('trap', { grilleLow: .62, bars: 2 }) : grille('trap', { grilleLow: .34, grilleWide: [.45, 1], bars: 0, frame: .022, intake: year < 2019 }); break;
    case 'Hyundai': year < 2011 ? grille('trap', { grilleLow: .66, bars: 2 }) : grille('hex', { grilleLow: .22, hexWide: [.7, 1, .86], intake: false, chrome: year < 2020 }); break;
    case 'Genesis': grille('hex', { grilleLow: .2, hexWide: [.3, 1, .9], hexMid: .7, intake: false, lamp: 'split', bars: 0 }); break;
    case 'Kia': year < 2011 ? grille('trap', { grilleLow: .66, bars: 2 }) : grille('bar', { chrome: year < 2021, wing: false }); break;
    case 'BMW': grille('kidney', { grilleLow: year >= 2019 ? .5 : .6, grilleTop: .98, grilleHalf: year >= 2019 ? 15 : 12, fog: false }); break;
    case 'MINI': grille('hex', { grilleLow: .25, grilleHalf: 17, lamp: 'round', intake: false }); break;
    case 'Mercedes-Benz': if (!truck) grille('trap', { grilleLow: .52, grilleWide: [.8, 1], bars: year >= 2012 ? 1 : 3, emblemR: year >= 2012 ? .075 : .036, grilleHalf: 18 }); else face.emblemR = .07; break;
    case 'Audi': year < 2005 ? grille('trap', { grilleLow: .68 }) : grille('hex', { grilleLow: .12, hexWide: [.8, 1, .92], hexMid: .2, bars: 5, intake: false, grilleHalf: 17, emblemY: .8 }); break;
    case 'Volkswagen': grille('bar', { wing: true, lampH: year >= 2015 ? .09 : undefined }); break;
    case 'Porsche': grille('none', { lamp: 'round', lampR: .1, lampAt: 40, lampY: 1.02, intakeHalf: 42, intakeTop: .42, lampTurn: false, fog: false }); break;
    case 'Subaru': grille('hex', { grilleLow: .55, hexWide: [.8, 1, .9], bars: 1, grilleHalf: 17, fog: true }); break;
    case 'Mazda': year < 2013 ? grille('trap', { grilleLow: .3, grilleWide: [.6, 1], bars: 2, intake: false }) : grille('trap', { grilleLow: .34, grilleWide: [.5, 1], bars: 4, frame: .02, intake: false, grilleHalf: 22, lampIn: 23 }); break;
    case 'Ford': case 'Mercury': if (!truck) year < 2012 ? grille('trap', { grilleLow: .62, bars: 2, grilleWide: [.9, 1] }) : grille('hex', { grilleLow: .34, hexWide: [.7, 1, .8], hexMid: .4, bars: 4 }); break;
    case 'Lincoln': grille('trap', { grilleLow: .42, grilleWide: [.85, 1], bars: 5, grilleHalf: 20 }); break;
    case 'Chevrolet': if (truck) grille('split', { grilleLow: .42, grilleHalf: 28, lampIn: 32, splitAt: .55 }); else grille('split', { grilleLow: year < 2014 ? .5 : .2, intake: year < 2014, splitAt: year < 2014 ? .55 : .72 }); break;
    case 'GMC': grille('trap', { grilleLow: tall ? .4 : .5, grilleWide: [.95, 1], grilleHalf: truck ? 28 : 22, bars: 3, frame: .03, lampIn: truck ? 32 : 26 }); break;
    case 'Cadillac': grille('trap', { grilleLow: .34, grilleWide: [.7, 1], bars: 4, lamp: year >= 2008 ? 'stack' : lamp, grilleHalf: 22, intake: false }); rear.lamp = 'tall'; break;
    case 'Buick': grille('trap', { grilleLow: .5, grilleWide: [.7, 1], bars: 0, grilleKind: 'gloss' }); break;
    case 'Jeep': grille('slots', { grilleLow: .62, grilleHalf: 20, fog: true }); break;
    case 'Dodge': if (!truck) grille('split', { grilleLow: .52, chrome: year < 2011 }); break;
    case 'RAM': grille('trap', { grilleLow: .36, grilleHalf: 26, grilleWide: [.8, 1], bars: 2, frame: .035, lampIn: 31 }); break;
    case 'Chrysler': grille('trap', { grilleLow: .55, grilleWide: [.9, 1], bars: 4 }); break;
    case 'Tesla': case 'Lucid': case 'Rivian': grille('none', { fog: false, intakeTop: .22 }); rear.strip = false; break;
    case 'Volvo': grille('trap', { grilleLow: .5, grilleWide: [.9, 1], bars: 0, grilleHalf: 17, frame: .02 }); rear.lamp = tall || shape === 'wagon' ? 'tall' : 'wrap'; break;
    case 'Land Rover': grille('bar', { chrome: false, wing: false, lamp: year < 2010 ? 'block' : 'slim' }); break;
    case 'Mitsubishi': year < 2016 ? grille('trap', { grilleLow: .3, intake: false, chrome: false }) : grille('hex', { grilleLow: .2, hexWide: [1, .6, .9], intake: false }); break;
    case 'Alfa Romeo': grille('trap', { grilleLow: .45, grilleWide: [.15, 1], grilleHalf: 10, bars: 0, frame: .018 }); break;
    case 'Jaguar': case 'Maserati': grille('trap', { grilleLow: .45, grilleWide: [.85, 1], bars: 0, grilleHalf: 18, frame: .02 }); break;
    default: if (!face.grille) grille('trap', { grilleLow: .6 });
  }
  if (!face.grille) grille('trap', { grilleLow: .62, bars: 2 });
  // Indicators behind an amber lens where the maker fits them; one tailpipe, two on a fast car, none on a battery.
  if (AMBER.has(make)) rear.amber = true;
  rear.exhaust = ELECTRIC.has(make) ? 0 : shape === 'coupe' || (PREMIUM.has(make) && !tall) ? 2 : 1;
  return { face, rear };
}

/** How the body of its period sits, before the row or the make say otherwise. */
function period(year, shape, make) {
  const look = {};
  if (year < 2004) Object.assign(look, { tumble: shape === 'suv' ? .82 : .76, crown: .03 });
  if (year < 2000 && (shape === 'sedan' || shape === 'coupe')) Object.assign(look, { hoodK: .5, cowlK: .665, deckK: .7, screen: .7 });
  if (year >= 2012 && (shape === 'sedan' || shape === 'hatch' || shape === 'coupe')) Object.assign(look, { screen: .86, noseR: .38, noseW: .8 });
  if (year >= 2012 && shape === 'suv') Object.assign(look, { noseR: .36, noseW: .82, hoodK: .61 });
  if (year >= 2016 && PREMIUM.has(make) && shape !== 'pickup') look.sunroof = .75;
  if (shape === 'suv' && year >= 2008 && !PREMIUM.has(make)) look.archTrim = true;
  if (PREMIUM.has(make)) Object.assign(look, { cladding: false, railKind: 'silver', handles: 'chrome' });
  return look;
}

// The register spells a model as its maker's paperwork did: "COROLLA CROSS", "Fortwo", "Golf GTI".
const plain = text => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const ALIAS = { 'mazda/mx 5':'mazda/mx 5 miata', 'dodge/ram': 'ram/1500', 'subaru/xv crosstrek': 'subaru/crosstrek', 'volkswagen/golf gti': 'volkswagen/gti', 'mini/cooper': 'mini/hardtop', 'mini/cooper convertible': 'mini/hardtop', 'dodge/caravan grand caravan': 'dodge/grand caravan',
  'toyota/corolla matrix': 'toyota/matrix', 'ford/police interceptor utility': 'ford/explorer', 'dodge/sprinter': 'mercedes benz/sprinter', 'freightliner/sprinter': 'mercedes benz/sprinter', 'chevrolet/city express': 'nissan/nv200', 'ford/f 350': 'ford/f 250', 'ford/f 450': 'ford/f 250', 'ram/3500': 'ram/2500', 'chevrolet/silverado 2500': 'chevrolet/silverado', 'gmc/sierra 2500': 'gmc/sierra', 'ram/promaster 2500': 'ram/promaster', 'ram/promaster 1500': 'ram/promaster', 'ram/promaster 3500': 'ram/promaster', 'mercury/mountaineer': 'ford/explorer', 'toyota/prius': 'toyota/prius',
  'chevrolet/silverado 1500': 'chevrolet/silverado', 'gmc/sierra 1500': 'gmc/sierra', 'mercury/mariner': 'ford/escape', 'mercury/milan': 'ford/fusion', 'mercury/sable': 'ford/taurus', 'saturn/outlook': 'gmc/acadia', 'pontiac/g6': 'chevrolet/malibu' };
const models = new Map();
for (const [make, model, shape, generations, shared = {}] of ROWS) models.set(plain(make) + '/' + plain(model), { shape, shared, generations });
function rowsFor(make, model) {
  const m = plain(make), name = plain(model), key = m + '/' + name;
  const exact = models.get(ALIAS[key] || key);
  if (exact) return exact;
  // A BMW is registered by its engine badge: a 328i and a 330i are both a 3 Series, and an M3 is one too.
  if (m === 'bmw') { const n = /^m?([2-8])(\d\d|$)/.exec(name); if (n) return models.get('bmw/' + n[1] + ' series'); }
  if (m === 'mercedes benz') { const n = /^(?:amg )?([a-z]{1,3})(?: class| ?\d)/.exec(name); if (n && models.has(m + '/' + n[1] + ' class')) return models.get(m + '/' + n[1] + ' class'); }
  if (m === 'audi') { const n = /^r?s ?([q]?\d)/.exec(name); if (n) return models.get('audi/' + (n[1].length === 1 ? 'a' + n[1] : n[1])); }
  // A trim or a body spelled into the name: a "Golf Alltrack" is a Golf, a "Wrangler JK" a Wrangler.
  const words = name.split(' ');
  for (let k = words.length - 1; k > 0; k--) { const base = models.get(m + '/' + words.slice(0, k).join(' ')); if (base) return base; }
  return null;
}

const cache = new Map();
/**
 * The design for a registered car, in the form of an exterior: `{ id, make, model, shape, years, design, wheels }`.
 * The same generation of a model in the same body is one design, whoever asks.
 * `livery` dresses it for work: 'taxi' adds the roof light and door band, 'police' the stripes and light bar,
 * and 'cargo' panels in a van behind its cab.
 */
export function designFor(make, model, year, shape, livery = null) {
  if (livery) {
    // The same car in working dress. A van registered to a trade has no windows behind the cab.
    const plain = designFor(make, model, year, shape), id = plain.id + '-' + livery;
    if (!cache.has(id)) cache.set(id, { ...plain, id, livery, design: { ...plain.design, livery, ...((livery === 'cargo' || livery === 'emergency-service') ? { cargo: true, doors: 2 } : {}) } });
    return cache.get(id);
  }
  const entry = rowsFor(make, model);
  let span, size, own = {}, known = false;
  if (entry) {
    // The generation sold that year, or the nearest: a late registration of an old shape is still that shape.
    const g = entry.generations.reduce((best, row) => { const miss = r => Math.max(0, r[0] - year, year - r[1]); return miss(row) < miss(best) ? row : best; });
    span = [g[0], g[1]]; size = g.slice(2, 6); own = { ...entry.shared, ...g[6] }; known = true;
    // A row drawn for the saloon still serves the hatchback or coupe of that generation.
    if (entry.shape !== shape && !own.shape) own = Object.fromEntries(Object.entries(own).filter(([k]) => !['rearHeader', 'glassRun', 'rearDrop', 'deck', 'deckK', 'rear', 'tailY'].includes(k)));
  } else {
    // An unlisted model: typical for its style, nudged so that two of them are not twins.
    const h = hash(make + '/' + model), start = 1990 + (h % 6) + Math.floor((year - 1990 - (h % 6)) / 7) * 7, big = ((h >>> 3) % 100) / 100 - .5;
    span = [start, start + 6];
    const t = TYPICAL[shape] || TYPICAL.sedan;
    size = [t[0] * (1 + big * .08), t[1] * (1 + big * .04), t[2] * (1 + (((h >>> 11) % 100) / 100 - .5) * .05), t[3] * (1 + big * .07)].map(Math.round);
    own = { screen: undefined };
  }
  // Open cars carry the trim in their model badge, so saved cars, shared
  // cars and vehicles drawn before the catalog loads use the same body.
  const open=openCabin(make,model,shape);
  const drawn = open?'coupe':own.shape || shape, id = `${make}-${model}-${span[0]}-${drawn}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  if (cache.has(id)) return cache.get(id);
  const mid = Math.min(Math.max(year, span[0]), span[1]), look = brandLook(make, known ? Math.min(span[0] + 1, span[1]) : mid, drawn), { face: ownFace, rear: ownRear, shape: _, ...body } = own;
  for (const key of Object.keys(body)) if (body[key] === undefined || body[key] === null) delete body[key];
  const design = { ...period(known ? span[0] + 1 : mid, drawn, make), ...body, shape: drawn, L: size[0] / 1000, W: size[1] / 1000, H: size[2] / 1000, WB: size[3] / 1000,
    face: { ...look.face, ...ownFace }, rear: { ...look.rear, ...ownRear } };
  if(open){
    Object.assign(design,{openTop:open,
      doors:2,rails:false,blackRoof:false,sunroof:0,screen:Math.min(.72,design.screen??.68)});
  }
  const spec = { id, make, model, shape, years: span, generated: true, known, design, wheels: designWheels(design) };
  cache.set(id, spec);
  return spec;
}

/** Every model with rows of its own, for the catalog page and the tests. */
export const DESIGNED = ROWS.map(([make, model, shape, generations]) => ({ make, model, shape, generations: generations.map(g => g.slice(0, 2)) }));
