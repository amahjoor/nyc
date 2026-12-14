// A shelf code is also the slot on the shared book jacket sheet. The
// vertical bars give the typesetter optional line breaks on the cover.
export const jackets=[
  ['Perry|Street','Mina Calle'],['The Last|Anemone','Anna Wirth'],['The|Crossing','J. A. Gill'],['Local|Color','Val Mora'],
  ['After|Midnight','A. L. Klein'],['Raven|House','Jules Mayer'],['False|Exits','Nila Bell'],['Line|Three','Tess Gold'],
  ['Cast Iron','Jo Sayo'],['Downtown|1977','Alma Grey'],['The Citrus|Garden','Rae Ortiz'],['Along the|Hudson','Saul Fein'],
  ['Pip|Pedals','Max Lisle'],['A House|for Moss','R. Tan'],['Whale|Moon','Sana Day'],['Pickles!','Kay Bailey'],

  ['Every|Window','H. Marin'],['One|Summer','Lee River'],['Cold|Harbor','Louis Poole'],['A Life|in Type','Ari Jane'],
  ['The Last|Fare','E. Milton'],['Who Has|the Key?','Ann Wyatt'],['Keeper of|the Maze','Ida Bay'],['No Answer','Lia Lucas'],
  ['SoHo|Columns','P. McFee'],['Blue Fur','Reva Hunt'],['Bitter|Orange','Sam Leon'],['Upriver','N. Rhee'],
  ['Two Wheels|to the Sea','T. Young'],['Woodland|Friends','Lou Finch'],['Lights|at Sea','Enzo Levy'],['Whose|Soup?','Mel Wing'],

  ['Milk and|Honeydew','Ali Lane'],['The Plum|Season','Maya Lenz'],['Port of|Entry','George Pei'],['Night|Classes','Kat Vale'],
  ['The Lucky|Witness','T. L. Ward'],['Borrowed|Names','Paul South'],['The Ninth|Landing','Cora June'],['Elsewhere','D. Adam'],
  ['Sidewalk|Studies','Sky Ellis'],['In Frame','Amara Kim'],['Still Life','John Blau'],['The Narrows','Robbin Rios'],
  ['Fast|Friends','Elio Day'],['The Green|Umbrella','Anne Paz'],['Moonlit|Shoals','Ben Park'],['Tofu|the Cat','Mina Tan']
].map(([lines,author],i)=>({id:i,lines:lines.split('|'),title:lines.replace('|',' '),author}));

export const shelfTags=['Fiction','Poetry','New York','Essays','Mystery','Crime','Rare Books','First Editions',
  'Photography','Design','Natural History','Art','Picture Books','Young Readers','New Arrivals','Staff Picks'];
