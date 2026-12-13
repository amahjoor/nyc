// Surveyed street segments inside the SoHo cast-iron district. The city's
// street centreline data supplies the IDs and widths, not the stone type.
// See docs/city-rendering.md for the paving reference and limitations.
const BELGIAN_BLOCK = new Set([
  81415,115511,81414,81413,81412,           // Wooster
  72312,72311,117813,72310,72309,           // Greene
  995,996,997,998,999,1000,                 // Mercer
  1572,114928,1571,1570,1569,1567,          // Crosby
].map(id=>'cscl:'+id));

/** Street tangent and signed kerb-to-kerb width. Negative denotes stone. */
export function roadFinish(line,a,b) {
  const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
  if (length < .25 || !Number.isFinite(line.width) || line.width < 2) return null;
  const tx=dx/length, tz=dz/length;
  const setts = line.surface === 'sett' || line.surface === 'cobblestone' ||
    ((!line.surface || line.surface === 'unknown') && BELGIAN_BLOCK.has(line.id));
  return {tx,tz,length,offset:a[1]*tx-a[0]*tz,width:setts ? -line.width : line.width};
}

export const ROAD_FINISH_GLSL = /* glsl */`
#ifdef NYC_ROADBEDS
varying vec4 vRoad;
uniform sampler2D uNycSetts;
uniform bool uNycSettsReady;

float nycRoadHash( float x ) {
    vec3 p = fract( x * vec3(0.1031,0.1137,0.0973) );
    p += dot( p, p.zyx + 33.33 );
    return fract( (p.x+p.y)*p.z );
}

void nycRoadFinish( vec2 w, float size, float drift, float mottle,
    inout vec3 color, inout vec2 slope, inout float rough, inout float metal ) {
    vec2 axis = vRoad.xy, side = vec2(-axis.y,axis.x);
    float span = abs(vRoad.w);
    float along = dot(w,axis), crosswise = vRoad.z;
    float edge = max(0., 0.5 * span - abs(crosswise));
    float aa = clamp(size,0.0008,0.12);
    float close = 1. - smoothstep(0.045,0.18,size);
    // Derivatives are taken before choosing a finish, including at junctions.
    vec2 stoneUV = vec2(crosswise,along)/vec2(3.85,2.36);
    vec2 dx = dFdx(stoneUV), dy = dFdy(stoneUV);
    if (span < 1.) return;
    float roadID = floor(dot(w,side)-crosswise+0.5);
    float segment = floor(along/24.) + roadID;
    float variation = nycRoadHash(segment);
    float used = span - step(9.,span)*4.6;
    float lanes = max(1.,floor(used/3.3 + 0.5));
    float laneSize = used/lanes;
    float lane = (crosswise + (drift-0.5)*0.43) / laneSize + 0.5*lanes;
    float tread = abs(abs(fract(lane)-0.5)*laneSize - 0.81);
    float wheels = (1.0-smoothstep(0.055,0.68,tread)) * (1.0-smoothstep(used*.5,used*.5+.25,abs(crosswise)));
    float gutter = 1.-smoothstep(0.,.71,edge);
    if (vRoad.w < 0. && uNycSettsReady) {
        // The long axis of a granite block runs across the carriageway.
        // Shift complete runs of courses to break up repetition on long blocks.
        stoneUV.x += 0.31 * floor(stoneUV.y) + 0.09*roadID;
        vec4 stone = textureGrad(uNycSetts, stoneUV, dx, dy);
        vec2 bump = stone.gb * 2.0 - 1.0;
        float warm = smoothstep(.35,.68,stone.r + .11*(drift-.5));
        vec3 granite = mix(vec3(.076,.082,.089),vec3(.147,.128,.111),warm);
        // Joints trap grime. Raised aggregate catches the glancing sun.
        float joint = clamp(dot(bump,bump)*2.45,0.,.72);
        color = granite * exp2((stone.r-.5)*4.7) * (1.-joint*.63) * (.73+.51*mottle);
        slope = (bump.x*side + bump.y*axis)*1.15;
        rough = clamp(.345+.5*stone.a+.22*joint-.145*wheels,.22,.92);
        color *= 1.-.19*wheels;
    } else {
        // Utility trenches, tar at the cut edges and fine polish in wheel paths.
        float repair = step(.51,variation);
        vec2 q = vec2(crosswise + (variation-.77)*span, mod(along,24.)-12.);
        vec2 boxEdge = abs(q) - vec2(.32+.88*variation,2.35+5.8*variation);
        float dist = max(boxEdge.x,boxEdge.y) + .062*(mottle-.5);
        float tar = (1.-smoothstep(.014,.048+aa,abs(dist))) * repair * close;
        float inset = (1.-smoothstep(-aa,aa,dist)) * repair;
        color *= (1.-inset*(.1+.25*variation)-.46*tar) * (.94-.25*wheels);
        rough = clamp(rough-.13*wheels-.28*tar,.27,.99);
    }
    color *= 1.-.42*gutter*(.75+.5*mottle);
    // Flush iron access covers. Their locations are decorative, not utility data.
    vec2 lid = vec2(crosswise - (variation-.5)*min(4.,span*.62),mod(along,24.) - (4.+16.*variation));
    float r = length(lid);
    if (r < .5 && close > 0.) {
        float rim = smoothstep(.294-aa,.304+aa,r);
        float gap = 1.-smoothstep(.005,.012+aa,min(abs(r-.298),abs(r-.334)));
        float band = 1.-smoothstep(.006,.01+aa,abs(r-.226));
        float ring = 1.-smoothstep(.003,.008+aa,abs(r-.154));
        vec2 grid = abs(fract(vec2(lid.x+lid.y,lid.x-lid.y)*19.)-.5);
        float ridge = smoothstep(.32-aa*10.,.46+aa*8.,max(grid.x,grid.y)) * (1.-smoothstep(.018,.046,size));
        float hole = 1.-smoothstep(.009,.015+aa,length(vec2(abs(lid.x)-.258,lid.y)));
        float detail = (.66+.65*ridge+.32*band+.24*ring+.2*rim) * (1.-.84*gap) * (1.-.9*hole);
        float cover = (1.-smoothstep(.342-aa,.351+aa,r))*close;
        color = mix(color,vec3(.075,.065,.055)*detail*(.56+.77*mottle),cover);
        rough = mix(rough,.57-.19*ridge,cover);
        metal = .68*cover;
        slope = mix(slope,(lid.x*side+lid.y*axis)*gap*.95,cover);
    }
}
#endif
`;
