// Off-map shops are scenery. Each wordmark has a second colourway and
// shares the corresponding display in the first two rows of window-rooms.
// Surveyed tenants still own their entire frontage and the first 153 cells.
export const DISPLAYS = [
  ['M A R L O W',      '#171819', '#e5d2ae', '500 44px Georgia, serif'],
  ['FEATHER & RYE',   '#eadac0', '#552a20', 'bold 43px Georgia, serif'],
  ['CHAPTER   BOOKS', '#173533', '#f6d9a2', 'bold 42px Georgia, serif'],
  ['e a s t   coffee', '#293134', '#f0e9d8', 'bold 50px Arial, sans-serif'],
  ['Petal  &  Stem',  '#e3d7ca', '#253932', 'italic 52px Georgia, serif'],
  ['WEST / SIX',       '#15191b', '#ececeb', 'italic 900 50px Arial, sans-serif'],
  ['CITY  FRESH  DELI','#4c231d', '#ffd893', '900 44px Arial, sans-serif'],
  ['THE   LARK',       '#142629', '#d3ac6d', '500 48px Georgia, serif'],
  ['D E C A T U R',    '#d0c7b6', '#242423', '500 42px Arial, sans-serif'],
  ['Brioche',          '#552a2b', '#ffe5c1', 'italic bold 52px Georgia, serif'],
  ['PAPER  HOUSE',    '#212933', '#e8dfce', '500 46px Georgia, serif'],
  ['ROASTER   No. 9',  '#60362a', '#ffdfb6', 'bold 43px Georgia, serif'],
  ['ORCHARD  FLORAL', '#26382b', '#e5dabb', '500 38px Georgia, serif'],
  ['STRIDE',           '#c84c2e', '#f8f0eb', 'italic 900 52px Arial, sans-serif'],
  ['CORNER  MARKET',  '#26352b', '#f4e2b6', 'bold 41px Arial, sans-serif'],
  ['C L O V E R',      '#281f21', '#f0cc8a', '500 42px Georgia, serif'],
];

// The 128 px strip at the right edge of the existing atlas holds two
// columns of eight 512 × 64 signs, rotated clockwise to fit the gutter.
export function drawDisplayMarks(context) {
  if (!context?.rotate || !context.save || !context.translate) return;
  DISPLAYS.forEach(([name,,, font], i) => {
    context.save();
    context.translate(1952 + 64 * Math.floor(i / 8), 256 + 512 * (i % 8));
    context.rotate(Math.PI / 2);
    context.textAlign = 'center'; context.textBaseline = 'middle';
    context.fillStyle = '#ffffff'; context.font = font;
    context.fillText(name, 0, 2, 468);
    context.restore();
  });
}

export const DISPLAY_GLSL = /* glsl */`
uniform sampler2D uWindowRooms;
uniform bool uWindowRoomsReady;

// The interior atlas is a perspective projection of 16 furnished rooms.
// Trace to the back, side or ceiling of a shallow box and reproject the
// intersection from the original centred view. The window frame stays
// fixed at the facade while the side walls slide into view as we pass.
vec3 nycDisplay( float tile, vec2 at, vec2 slope, vec2 footprint, float depth ) {
    vec2 extent = mix( at, 1.0 - at, step( vec2(0.), slope ) );
    vec2 toWall = max( extent, 0.0 ) / max( abs( slope ), vec2(0.0001) );
    float travel = min( depth, min( toWall.x, toWall.y ) );
    vec2 hit = at + travel * slope;
    vec2 uv = 0.5 + ( hit - 0.5 ) / ( 1.0 + travel * 0.48 );
    // Avoid bleeding between atlas cells under high anisotropy.
    vec2 pad = min( vec2(0.13), vec2(0.009) + footprint * 0.7 );
    vec2 corner = vec2( mod( tile, 4.0 ), 3.0 - floor( tile * 0.25 ) );
    vec2 sampleAt = ( corner + clamp( uv, pad, 1.0 - pad ) ) * 0.25;
    vec2 spread = min( footprint * 0.25, vec2(0.033) );
    vec3 interior = textureGrad( uWindowRooms, sampleAt, vec2(spread.x,0.), vec2(0.,spread.y) ).rgb;
    // The few pixels of a lamp shade must read as a light source in HDR.
    float peak = max( interior.r, max( interior.g, interior.b ) );
    return interior * ( 0.83 + 2.15 * smoothstep( 0.76, 1.0, peak ) );
}

float nycDisplayMark( float mark, vec2 at, vec2 footprint ) {
    vec2 local = ( at - 0.5 ) * vec2(512.,64.);
    vec2 center = vec2( 1952. + 64. * floor(mark/8.), 3840. - mod(mark,8.) * 512. );
    vec2 dim = vec2(2048.,4096.);
    vec2 uv = ( center + vec2(local.y,-local.x) ) / dim;
    vec2 spread = min( vec2( 64., 512. ) * footprint.yx / dim, vec2(0.003) );
    return textureGrad( uNycPlaceAtlas, uv, vec2(0.,-spread.y), vec2(spread.x,0.) ).r;
}
`;
