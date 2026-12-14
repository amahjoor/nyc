// Both linear scans fit in one texture unit, including on a 16-slot GPU
// with a full shadow cascade. See scripts/build-city-materials.py for packing.
export const MASONRY_SAMPLE = /* glsl */`
uniform sampler2D uMasonry;
uniform bool uMasonryReady;

vec4 nycMasonrySample( vec2 uv, vec2 footprint, float tile ) {
	// Explicit gradients keep the mip level continuous across blocks, even
	// though adjoining faces draw different parts of the scan.
	vec2 scale = vec2( 992.0 / 2048.0, 1.0 );
	vec2 p = vec2( fract( uv.x ), uv.y ) * scale + vec2( 16.0 / 2048.0 + tile * 0.5, 0.0 );
	return textureGrad( uMasonry, p, vec2( footprint.x * scale.x, 0.0 ), vec2( 0.0, footprint.y ) );
}
`;

export const MASONRY_GLSL = /* glsl */`
${MASONRY_SAMPLE}

// Horizontal courses with staggered joints. The normal rolls over each
// bevel, leaving a dark strip in the recessed bed. Units are metres.
vec3 nycAshlar( vec3 base, vec2 at, vec2 pixel, vec2 block, float seed, float age, inout float matte, out vec2 slope ) {
	float size = max( pixel.x, pixel.y );
	float close = 1.0 - smoothstep( 0.019, 0.092, size );
	slope = vec2( 0.0 );
	if ( close <= 0.0 ) return base;
	vec2 q = at / block;
	q.x += 0.5 * mod( floor( q.y ), 2.0 );
	float cut = nycHash12( floor( q ) + seed * 37.0 );
	vec2 face = fract( q );
	vec4 scan = vec4( 0.5, 0.5, 0.5, 0.8 );
	vec2 flip = vec2( 1.0 );
	if ( uMasonryReady ) {
		// The source slab has three rows. Exclude its own form joints.
		vec2 slip = fract( cut * vec2( 17.27, 39.71 ) );
		flip = 2.0 * step( vec2( 0.5 ), slip ) - 1.0;
		vec2 crop = vec2( 0.72, 0.67 ) + 0.15 * fract( 2.0 * slip );
		vec2 p = 0.5 + flip * ( face - 0.5 ) * crop + ( 0.9 - crop ) * ( slip - 0.5 );
		p.y = ( floor( cut * 3.0 ) + p.y ) / 3.0;
		scan = nycMasonrySample( p, pixel * crop / ( block * vec2( 1.0, 3.0 ) ), 0.0 );
	}
	vec2 edge = min( face, 1.0 - face ) * block;
	float chip = clamp( 0.5 - scan.r, 0.0, 0.22 );
	float aa = max( size * 0.63, 0.002 );
	float seam = 0.005 + chip * 0.047;
	vec2 bevel = 1.0 - smoothstep( vec2( 0.019 - aa ), vec2( 0.023 + aa ), edge - chip * 0.062 );
	float rim = max( bevel.x, bevel.y );
	float bed = 1.0 - smoothstep( seam - aa, seam + aa, min( edge.x, edge.y ) );
	vec3 stone = base * mix( vec3( 0.91, 0.89, 0.84 ), vec3( 1.12, 1.13, 1.12 ), cut );
	stone *= exp2( clamp( ( scan.r - 0.5 ) * 9.8, -2.8, 0.82 ) );
	float damp = 1.0 - smoothstep( 0.04, 0.58, at.y + age * 0.27 - chip * 1.4 );
	stone *= mix( vec3( 1.0 ), vec3( 0.56, 0.49, 0.42 ), damp );
	stone *= 1.0 - 0.14 * rim - 0.51 * bed;
	stone *= 1.0 - 0.25 * ( 1.0 - smoothstep( 0.0, 0.072, edge.y ) ) * step( 0.5, face.y );
	matte = mix( matte, clamp( scan.a + 0.2 * bed - 0.14 * damp, 0.6, 1.0 ), close );
	slope = ( ( scan.gb * 2.0 - 1.0 ) * flip * 2.25 + sign( face - 0.5 ) * bevel * ( 0.8 - 0.58 * bed ) ) * close;
	return mix( base, stone, close );
}

vec3 nycEnamel( vec3 base, vec2 at, vec2 pixel, float seed, float streak, inout float matte, out vec2 slope ) {
	float close = 1.0 - smoothstep( 0.024, 0.11, max( pixel.x, pixel.y ) );
	slope = vec2( 0.0 );
	if ( close <= 0.0 || !uMasonryReady ) return base;
	vec2 period = vec2( 2.96, 3.68 );
	vec4 scan = nycMasonrySample( at / period + vec2( seed * 9.4, seed * 3.1 ), pixel / period, 1.0 );
	float exposure = clamp( 0.98 - 0.7 * streak, 0.24, 0.94 ) * close;
	float rust = ( 1.0 - smoothstep( 0.19, 0.41, scan.r ) ) * exposure;
	matte = mix( matte, 0.12 + 0.55 * scan.a + 0.35 * rust, exposure );
	slope = ( scan.gb * 2.0 - 1.0 ) * vec2( 0.48, 1.5 ) * exposure;
	return mix( base * exp2( ( scan.r - 0.5 ) * 3.3 * exposure ), vec3( 0.128, 0.054, 0.024 ), rust );
}
`;
