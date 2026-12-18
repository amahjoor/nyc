import {placeSeed,tenantName} from './places.js';

// A tenant keeps its line in both name modes, in the street model and
// through the door. Let the address choose details inside that line.
const lines=[
  ['trail',/\b(?:the north face|north face|arc ?teryx|patagonia|columbia sportswear|fj[aä]llr[aä]ven|r ?e ?i|canada goose|outdoors?|alpine|mountain|trekking|camping|hiking)\b/],
  ['resale',/\b(?:vintage|thrift|buffalo exchange|2nd street|second hand|depop|resale|crossroads trading|beacon s closet|james veloria|procell|what goes around|tokio 7|consignment)\b/],
  ['workroom',/\b(?:levi ?s|lee jeans|madewell|carhartt|wrangler|denim|jeans|workwear|western|rag (?:and )?bone|g star|dickies|diesel|american eagle|true religion)\b/],
  ['track',/\b(?:nike|adidas|puma|alo yoga|lulu ?lemon|new balance|under armour|athleta|champion|gymshark|run|running|yoga|sport(?:s|ing)?|athletic|fitness|active|marathon|jerseys)\b/],
  ['basics',/\b(?:uniqlo|muji|gu|gap|old navy|h m|carter s|primark|rainbow|burlington|t ?j ?maxx|marshalls|target|children s place|basics|factory outlet)\b/],
  ['gallery',/\b(?:zara|aritzia|prada|herm[eè ]?s|chanel|louis vuitton|gucci|burberry|christian dior|dior|bottega veneta|hugo boss|cos|men s wearhouse|brooks brothers|kate spade|saks fifth avenue|bergdorf goodman|celine|cartier|saint laurent|rick owens|givenchy|balenciaga|real ?real|bridal|couture|atelier|formal|tailored|suits|evening wear)\b/],
  ['loft',/\b(?:supreme|kith|urban outfitters|stussy|bape|j crew|loft|banana republic|anthropologie|ralph lauren|lacoste|eileen fisher|marine layer|express|other stories|reformation|maje|club monaco|allsaints|everlane)\b/],
];
const cuts=['workroom','loft','basics','gallery'];
export function apparelLine(place,seed=placeSeed(place)){
  if(place.id==='mercer-clothes')return 'loft';
  const name=tenantName(place).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  for(const [line,test] of lines)if(test.test(name))return line;
  if(place.kind==='sports')return 'track';
  if(place.kind==='bags')return 'loft';
  return cuts[seed%cuts.length];
}
