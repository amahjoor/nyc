// The HDR scene's alpha is unused by the final image. During the main pass,
// negative values identify wet paving; transparent geometry composited over
// the road naturally reduces its coverage. Offscreen cameras stay untouched.
export const WET_STREET_GLSL=/* glsl */`
uniform float uStreetWet;
uniform float uFalling;
uniform float uWeatherTime;
uniform mat3 uToWorld;
uniform vec3 uEye;
uniform sampler2D tRoughness;

float ripple(vec2 xz){
    vec2 id=floor(xz);
    float t=fract(uWeatherTime*1.72+hash(id));
    vec2 center=vec2(hash(id+.7),hash(id+3.1))*.54+.23;
    float d=length(fract(xz)-center);
    float rim=(d-.21*t)*110.;
    return sin(rim)*exp(-abs(rim)*.32)*(1.-t);
}

vec3 wetReflection(vec3 base, float pool) {
    vec3 p=viewPosition(vUv);
    if(p.z < -70.)return base;
    vec3 world=uToWorld*p+uEye;
    vec3 incident=normalize(p);
    vec2 xz=world.xz;
    float lod=clamp(log2(max(1.,-.15*p.z)),0.,5.);
    vec4 grit=textureLod(tRoughness,xz*.32,lod);
    vec2 slope=(grit.gb-.5)*mix(.078,.012,pool);
    slope+=(grit.aa-.5)*.018*(1.-pool);
    if(uFalling>0. && p.z>-25.) {
        float rings=ripple(xz*1.6)+ripple(xz*1.85+vec2(.1,.7));
        slope+=rings*vec2(.019,-.043);
    }
    vec3 up=normalize(vec3(slope.x,1.,slope.y)*uToWorld);
    float ndv=-dot(up,incident);
    if(ndv<=.018)return base;
    vec3 r=reflect(incident,up);
    vec3 end=p+r*(r.z>.0 ? min(90.,(-.12-p.z)/r.z) : 90.);
    vec2 dir=.5-end.xy*uProjection.xy*(.5/end.z)-vUv;
    float extent=min(1.,min((dir.x>0.?1.-vUv.x:vUv.x)/max(abs(dir.x),.0001),
                             (dir.y>0.?1.-vUv.y:vUv.y)/max(abs(dir.y),.0001)));
    // Projected steps travel farther in metres toward the horizon. Interpolate
    // reciprocal depth, and refine the first crossing with a short bisection.
    float prev=0., hit=0., before=p.z;
    for(int i=1;i<=16;i++){
        float t=float(i)*.0625*extent;
        float z=1./mix(1./p.z,1./end.z,t);
        float gap=viewZ(vUv+dir*t)-z;
        if(gap>0. && gap<.32+1.5*abs(z-before)) {hit=t;break;}
        prev=t;
        before=z;
    }
    if(hit==0.)return base;
    for(int i=0;i<4;i++) {
        float m=.5*(prev+hit);
        float z=1./mix(1./p.z,1./end.z,m);
        if(viewZ(vUv+dir*m)>z)hit=m;
        else prev=m;
    }
    vec2 uv=vUv+dir*hit;
    vec3 at=viewPosition(uv);
    float travel=length(at-p);
    float rise=(uToWorld*(at-p)).y;
    float valid=smoothstep(.025,.16,rise)*(1.-smoothstep(45.,78.,travel));
    valid*=1.-smoothstep(.11,.5,abs(at.z-1./mix(1./p.z,1./end.z,hit))/max(1.,travel*.18));
    vec2 edge=min(uv,1.-uv);
    valid*=smoothstep(.0,.055,min(edge.x,edge.y))*(1.-smoothstep(38.,70.,-p.z));
    if(valid<.002)return base;
    vec2 b=uPixel*min(1.,travel*.24)*mix(4.2,.6,pool);
    vec3 image=texture2D(tScene,uv).rgb*.36;
    image+=.16*(texture2D(tScene,uv+vec2(b.x,b.y)).rgb+texture2D(tScene,uv-vec2(b.x,b.y)).rgb
              + texture2D(tScene,uv+vec2(-b.x,b.y)).rgb+texture2D(tScene,uv-vec2(-b.x,b.y)).rgb);
    float fresnel=.068+.84*pow(1.-min(1.,ndv),4.);
    return mix(base,min(image,vec3(7.)),valid*pool*fresnel);
}`;
