// Only for trade records with no distinctive name. Never infer a licensee from an address.
const trades = {
  pizza:'Slice of the Action|Pie Another Day', chinese:'Wok This Way|Wok Around the Block',
  coffee:'Grounds for Appeal|Bean There', bakery:'Upper Crust|Flour Power',
  donuts:'Hole in One|Glazed and Confused', juice:'Squeeze Play|Pulp Fictional',
  mexican:'Wrap Sheet|Taco the Town', seafood:'Off the Hook|Catch Phrase', sushi:'Roll Call|Roll Models',
  japanese:'Roll Call|Roll Models', italian:'Pasta Bedtime|Penne for Your Thoughts',
  chicken:'Fowl Play|Pecking Order', burgers:'Patty Pending|Bun Voyage',
  sandwiches:'Bread Letter Day|Sub Plot', bagels:'Hole Story|On a Roll', icecream:'Scoop of the Day|Cone Artist',
  steakhouse:'High Steaks|Grill Seeker', bbq:'Joint Custody BBQ|Smoke Signals',
  bodega:'Deli Dalliance|Deli Departed', grocery:'Aisle Be There|Checkout Line Dancing',
  pharmacy:'Pharm & See|Vital Signs', gas:'Pump Fiction|Tank You',
  butcher:'Meat Cute|Prime Suspect', fishmarket:'Cod Squad|Reel Deal', liquor:'Pour Decisions|Bottle Service',
  electronics:'Current Affairs|Ohm Sweet Ohm', pawn:'Pawn Arrival|Loan Ranger', storage:'Space Station|Box Office',
  nails:'Nailed It|Polished Argument', salon:'Fringe Benefits|Shear Luck|Headquarters|The Mane Event|Shear Genius|Curl Up|Bangs & Co.|Cut Above|Top Knot', barber:'Close Shave|Cut to the Chase|The Fade Away|The Short Cut|Razor’s Edge|Barber of the Block|High & Tight',
  repair:'Brake Time|Spare Me|Good as New|Open Hood|Prime Mover|All Torque|Sparks Fly|Right on Time', bodyshop:'Dent Intent|Fender Bender Mender', carwash:'Suds Appeal|Wax Poetic',
  parking:'Meter Made|Park Here|Space Bar|In Neutral', hotel:'Suite Dreams|Rest Easy',
  clothes:'Seams Legit|Hem and Haw', shoes:'Sole Searching|Lace Case', bank:'Common Cents|Vault of Confidence',
  laundromat:'Spin Cycle|Loads of Fun|A Clean Break|The Daily Fold|In a Spin|Easy Breezy|Lost Sock|The Press Room', cleaners:'Press Release|Wrinkle in Time', books:'Shelf Awareness|Spine Time',
  hardware:'Screw Loose|Nailed the Brief', florist:'Petal Pusher|Stem Cellar', optician:'Frame of Mind|Specs Appeal',
  phones:'Call Waiting Room|Ring Leader', jewelry:'Karats and Sticks|Setting Example', gym:'Weight for It|Reps Pending',
  bikes:'Spoke Too Soon|Chain Reaction', pets:'Paws for Thought|Fur Closure', furniture:'Sofa So Good|Chair Apparent',
  tattoo:'Ink Twice|Needle to Say', smoke:'Puff Piece|Up in Smoke', dispensary:'Joint Venture|Higher Education',
  cosmetics:'Makeup Exam|Blush Hour', toys:'Play on Words|Game Face', department:'Floor It|Up the Escalator',
  sports:'Sporting Chance|Court Order', stationery:'Write Angle|Paper Trail', music:'Sound Investment|Beat the Rush',
  art:'Brush Hour|Draw a Crowd', bags:'Case Study|Handle With Flair', copyshop:'Fine Print|Copy That',
  tailor:'Sew It Goes|Alter Ego', travel:'Fare Enough|Depart Mental', massage:'Knead a Minute|Pressing Matters',
  housewares:'Pot Luck|Pan Handling', cinema:'Reel Time|Plot Thickens', vet:'Pet Project|Paws and Effect',
  dentist:'Tooth Works|Crown Care', clinic:'Health Works|Care Partners',
  theatre:'Stage Fright|Play It Again', dealer:'Wheel Deal|Shift Happens', tow:'Tow the Line|Hooked on Arrival',
  fruitstand:'Pear Pressure|Ripe Timing|Daily Rind|The Fruit Loop|Apricot Stop|The Grape Escape|Fresh Pick|Peel Good|The Main Squeeze|Mango Tango|Juicy Gossip|Top Banana|Berry Local|Just Peachy|The Apple Cart|Plum Deal', newsstand:'Extra Credit|Print Condition|Late Edition|Fine Print|The Daily Grind|Morning Edition|Press Pass|Page Turner|Corner Copy|Ink Spot', produce:'Lettuce Begin|Pear Pressure',
  gift:'Present Company|Wrap Session', gifts:'Present Company|Wrap Session', secondhand:'Buygones|Twice as Nice',
};
const groupNames = {
  food:'Take Five|Second Helping|Night Shift|Order Up', dining:'The Last Course|Side Plate|The Long Table|Silver Spoon', cafe:'Steep Learning Curve|Mug Shot',
  market:'Aisle Be Back|Till We Meet Again', bar:'Bar None|Raising the Bar', shop:'Shopportunity|Counter Argument',
  stand:'Stand and Deliver|Outstanding', auto:'Wheel Intentions|Gear Here',
};

// A trade alone on a permit ("STORE", "DENTAL OFFICE") is not evidence
// of a chain. Treat those signs just like a stall with an empty register.
const generic=/^(?:N\s*\/\s*A|STORE|GROCERY|DENTAL(?: OFFICE)?|LAUNDR[OY]MAT|LAUNDRY|SALON|BARBER ?SHOP|BAR|CAFE|PIZZA|WINES?\s*&\s*LIQUORS?|LIQUORS|SMOKE SHOP|SUSHI|NEWSSTAND)$/i;
export const needsNickname=name=>!name.trim()||generic.test(name.trim());

const booths={
  fruitstand:'Apple of My Eye|The Grape Escape|Grapes of Worth|Berries & Cream|Fast Fruit|Small Potatoes|Fruit & Route|Pears to Go|The Peach Pit|Just in Lime|One in a Melon|Lemon Aid|Thanks a Bunch|A Plum Deal|The Ripe Stuff|Peach Please|Fruit Loose|Berry Good Fruit|Fig Deal|Pulp & Circumstance|Apple Turnover|Sure Bet Berries|All the Rind|Easy Peasy Peaches|The Daily Peel|Ready Set Mango|Ripe on Time|Citrus City|High Five Fruit|Melon Wheels|Borough Berries|Fineapple|Big Apple Basket|Take Your Pick|Squeeze of the Day|Stand by Me|All Good Things|The Cherry Pick|Ripe of Way|Crop Stop|The Fruit Aisle|Orange You Glad|Guava Great Day|Juice in Time|Twice as Ripe|Apple & Eve|Just My Type of Ripe|Pit Stop Produce|Big Fig|A Pear to Spare|Fresh Perspective',
  salon:'Curl Theory|The Long & Short|Shear Bliss|Hairloom|Style Cycle|Cut Loose|Part & Parcel|Fresh Set|A Brush with Fame|Fringe Studio|Wave Machine|Crown & Curl|Mane Line|The Hair Port|Good Hair Day|True Hue|Split Decisions|Bang for Your Buck|Cut & Color|On the Frizz|Roll Call|Blowout Studio|Curl Club|Head Lines',
  newsstand:'News to Go|News & Chews|The Morning Read|Stands to Reason|By the Book|Fine Print|The Headliner|Front Page|Good News|In Other News|News You Can Use|The Daily Spread|Byline|Read All About It|The Evening Press|Ink & Snacks|Above the Fold|Hot Off the Press|Breaking News|Extra Extra|The Daily Crossword|Paper Route',
  laundromat:'Soap Opera|Clean Getaway|Wash & Roll|Lather Day|Loads Better|Lost & Fold|Spin Doctor|Wishy Washy|Bright Whites|The Rinse Cycle|Spin City Laundry|Wash Day|The Other Sock|Clean Start|Washful Thinking|Ready to Fold',
  barber:'Clip Joint|The Final Cut|Fade In|A Cut Above|Next in Line|Barber Chop|One Clean Cut|Razor Sharp|Trim & Proper|Off the Top|Short Order|Head Office|By a Hair|A Close Call|Fades & Blades|Sharp Looks|Line Up',
  repair:'Stop & Go|Auto Correct|Under the Hood|Big Deal Wheels|Quick Shift|Take a Brake|Turn for the Better|Daily Driver|Turn Key|Good to Go|Wheel Help|Smooth Moves|Roll On|Car Talk|Revolutions Auto|Shift Shop',
  dealer:'Ready to Roll|Trade Secrets Auto|Wheel Estate|The Right Ride|Next Gear Motors|Turn Signal|Steer Here|Drive Time|Auto Pilot|Four Wheel Deals|Keys Please|Car Lots of Choice',
  secondhand:'Better Again|Second Look|Re:Collect|Good as Old|Double Take|Pre-Loved|Once More|Déjà Vu|New to You|Back in Style|The Next Life|Turn Back Time',
  pharmacy:'Refill Station|Remedies|Family Rx|Wellness Rx|Med Stop|Prescription Center|Apothecary|Pill Box|Well & Good|Health Express|First Aid|WellSpring|Script Shop',
  dentist:'Family Dental|Smile Studio|Bright Bite|Smile Line|Tooth Booth|Smile Club|Crown & Bridge|Mint Dental|Dent-All|Gentle Dental|Bright Smiles',
  hotel:'Dreamcatcher|Rest Assured|Moonrise|Blue Hour|Daybreak|Forty Winks|Siesta|Nightcap|Pillow Talk|Daydream|Cloud Nine|Golden Hour|Night Owl|Twilight|Slumber|Goodnight|Nightlight|Sundown|Night Shift',
  storage:'Lockers|Space Savers|Self Storage|Box Stop|Safe Storage|Store & Go|Keep Safe|Storage Works',
  bodyshop:'Body Work of Art|Panel Beaters|Dent Free|Touch Up|Auto Makeover|Bumper to Bumper',
  florist:'In Bloom|Bouquet Today|Bloom Service|Budding Romance|Flower Hour|Late Bloomer|Stem & Story',
  clinic:'Care Circle|Family Health|Wellness|Health Center|Wellcare|Medical Arts|Med & Mend|Family Medicine',
  clothes:'Dress Rehearsal|Well Suited|Dress Code|Knit Happens|Common Thread|Cut & Sew',
  cleaners:'Best Pressed|No Stains Attached|Off the Cuff|The Press Box|Fresh Start|Clean Slate',
  phones:'Ring Again|On Call|Open Line|Cell Mates|Small Talk|Call Back',
  liquor:'Grape Expectations|Glass Half Full|High Spirits|Pour Favor|Sip & Tell|Cork & Bottle|Wine Down',
  smoke:'Vapor Trail|Cloud Nine|Smoke Signals|Smooth Draw|Slow Burn',
  american:'Double Order|Sunny Side Up|Easy Over|The Breakfast Club|Counter Offer|Daily Bread',
  hardware:'Nuts & Bolts|Level Best|Hammer Time|All Set|Drill Bit of Everything|Good Measure',
};
// Fictional trade names only. Short personal names can introduce a pun
// without fabricating a street, a neighborhood or the original owner.
const names=('Abe Ada Alma Ana Angie Ari Ava Aya Bao Bea Ben Bo Cal Cam Carmen Cass Cora Dalia Dan Dani Dee Diana Dom Ed Eddie Eli Ella Em Emmy Eva Felix Flo Fran Gabe Gia Gina Gus Hana Harry Hugo Iris Isa Ivy Izzy Jae Jack Jade Jake Jan Jax Jay Jo Joey John Jon Juan Jude Jules Kai Kay Ken Kim Kit Leo Lia Lina Liz Lou Luca Luis Mari Max Maya Mel Mia Mina Mo Mona Nancy Nia Nick Nico Nina Nora Omar Pat Paz Pete Ray Remy Ren Rio Rosa Rose Roy Ruby Rui Sam Sasha Sid Sol Stella Sue Sunny Tasha Tess Theo Tia Tim Tina Tito Tom Tony Val Van Vera Vic Viv Will Yuna Zee Zoe').split(' ');
const companies='Park Union City Metro Gold Grand River Horizon Crown Liberty Village Empire Green Sky Pearl First Meridian Oasis Silver Keystone Alpine Equator Sunset Summit Sunrise Acorn Arrow Beacon Cedar Atlas Central Capital Harbor'.split(' ');
const lodgings=['Inn','Suites','Hotel','Lodge','House','Lofts','Hotel & Suites','Residences','Guesthouse'];
const menus=new Map();
function options(kind,group){
  let menu=menus.get(kind);
  if(!menu){
    const first=trades[kind]||groupNames[group]||groupNames.shop;
    menu=(booths[kind]?first+'|'+booths[kind]:first).split('|');
    menus.set(kind,menu);
  }
  return menu;
}
export function nickname(kind,group,seed){
  const menu=options(kind,group);
  const title=menu[seed%menu.length];
  const roll=seed>>>10;
  if(roll%11===0)return title;
  const name=names[(seed>>>16)%names.length];
  const line=title.replace(/^(?:The|A) /,'');
  if(kind==='salon' && roll%3===1)return line+' by '+name;
  if(kind==='hotel')return line+' '+lodgings[(seed>>>16)%lodgings.length];
  if(kind==='clinic'||kind==='dentist'||kind==='storage'||kind==='pharmacy'){
    const prefix=companies[(seed>>>16)%companies.length];
    return line.startsWith(prefix+' ')?line:prefix+' '+line;
  }
  return name+(name.endsWith('s')?'’ ':'’s ')+line;
}
