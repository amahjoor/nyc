import {strawAxis,tumblerProfile,glassWall,glassFloor,milkStraw} from './drink-profile.js';

// Compute the lines through the tapered wall and tilted straw once.
// The shader gets distances in metres, measured from the base of the glass.
const [, [heel,foot],[radius,top]]=tumblerProfile;
const [[x,y],[tip,h]]=strawAxis({top,floor:glassFloor},milkStraw.lean);
const taper=(radius-heel)/(top-foot),slope=(tip-x)/(h-y);
const metres=cm=>(cm*.01).toFixed(8);

// Lighting comes from the same shop windows and pendants as the food.
// A bead is drawn in the cylindrical frame of the glass, so it stays
// put through a sip. Fade small beads away before they cover a pixel.
export const coldFinish=/* glsl */`
if(vMeal.w>6.5){
  vec3 p=vMeal.xyz,V=normalize(vViewPosition);
  float face=clamp(dot(normal,V),0.,1.);
  vec3 reflected=reflect(-V,normal)*mat3(viewMatrix);
  float edge=pow(1.-face,3.);
  float pixel=max(length(dFdx(p)),length(dFdy(p)));
  float horizon=smoothstep(-.46,.27,reflected.y);
  float lit=dot(gl_FragColor.rgb,vec3(.26,.67,.07));
  if(vMeal.w<7.5) {
    // Worn ice has a clearer centre, trapped air and thin bright planes
    // where the face meets the bevels. Preserve the drink underneath.
    vec2 uv=p.xz+p.y*vec2(.67,-.41);
    vec4 air=texture2D(crumbNoise,uv*12.);
    vec4 cloudy=texture2D(crumbNoise,uv*4.7);
    float bubbles=smoothstep(.79,.988,air.a)*smoothstep(.36,.7,cloudy.g);
    float hairline=(1.-smoothstep(.001,.027,abs(cloudy.g-.51)))*(1.-smoothstep(.0002,.001,pixel));
    float fracture=smoothstep(.53,.79,air.g)*.14+hairline*.23+bubbles*.58;
    float facet=smoothstep(.66,.92,abs(reflected.x+.19*reflected.y));
    float bright=edge+.38*facet+.29*horizon+fracture;
    gl_FragColor.a=clamp(.117+.175*cloudy.b+bright*.47,.12,.82);
    gl_FragColor.rgb=gl_FragColor.rgb*vec3(.42,.59,.67)*(.35+cloudy.r)+
      vec3(.72,.92,1.)*bright*(.12+lit*.94);
  }else if(vMeal.w<8.5) {
    // Face-on glass is mostly clear. The rim picks up the brighter
    // window side of the room as it turns away from the eye.
    float streak=smoothstep(.951,.998,abs(reflected.z))*(.32+.68*horizon);
    float light=lit*.6+.092;
    gl_FragColor.a=.049+edge*.31+streak*.28;
    gl_FragColor.rgb+=vec3(.88,.968,1.)*(edge+.61*streak)*light;
    float close=1.-smoothstep(.00071,.0021,pixel);
    if(close>.0 && gl_FrontFacing && dot(p.xz,p.xz)>.00077){
      vec2 q=vec2(atan(p.z,p.x)*.15915494*64.+p.y*71.,p.y*242.);
      q.y+=q.x*.203125; // A 13-row offset around one turn keeps the seam closed.
      vec2 cell=floor(q);cell.x=mod(cell.x,64.);
      vec4 noise=textureLod(crumbNoise,(cell*vec2(39.,73.)+.5)/256.,0.);
      float r=.06+.19*noise.a*noise.a;
      vec2 offset=fract(q)-.5-(fract(noise.gb*9.)-.5)*(.95-2.4*r);
      offset.y-=offset.x*.203125;
      offset.x-=offset.y*.2934;
      vec2 f=offset*vec2(1.,.94)/r;
      float d=length(f);
      float fuzz=clamp(pixel*118./r,.09,.85);
      float cover=close*smoothstep(.4,.61,noise.r)*(1.-smoothstep(.0009,.004,pixel/r));
      cover*=1.-smoothstep(1.-fuzz,1.+fuzz,d);
      float glint=1.-smoothstep(.04,.37+fuzz,length(f-vec2(-.29,.37)));
      float rim=smoothstep(.51,1.,d);
      float bead=glint*1.46+.39*max(0.,-f.y);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.067,.051,.043)*(1.-rim)+
        vec3(.78,.92,1.)*bead*(.21+lit*1.6),cover);
      gl_FragColor.a+=cover*(.21+.23*glint);
    }
  }else{
    // Milk settling into a tapered glass. Stretch the same swirls down
    // the wall, so the veil on top continues around the exposed edge.
    float width=${metres(heel-glassWall-foot*taper)}+${taper.toFixed(8)}*p.y;
    float axis=${metres(x-y*slope)}+${slope.toFixed(8)}*p.y;
    float straw=length(vec2((p.x-axis)*${(1/Math.hypot(1,slope)).toFixed(8)},p.z))-${metres(milkStraw.r)};
    float gap=min(width-length(p.xz),straw);
    vec2 q=(p.xz+vec2(.007,.003))*32.;
    vec4 flow=texture2D(crumbNoise,q*.187+p.y*1.56);
    float twist=dot(q,q)*1.36+1.3*(flow.g-.5);
    float a=sin(twist),b=cos(twist);
    vec2 stream=mat2(b,-a,a,b)*q+.196*(flow.gb-.5);
    vec4 cloud=texture2D(crumbNoise,stream*.28+vec2(.335,.26));
    float fine=1.-smoothstep(.00024,.0012,pixel);
    float plume=smoothstep(.42,.66,cloud.r+.086*(cloud.g-.5));
    float ribbon=1.-smoothstep(.001,.03+62.*pixel,abs(cloud.r-.534));
    float surface=smoothstep(.48,.974,abs(normalize(cross(dFdx(p),dFdy(p))).y));
    float milk=(plume+.55*ribbon*fine)*(.36+.64*surface)*smoothstep(.019,.097,p.y);
    vec3 coffee=gl_FragColor.rgb;
    vec3 white=vec3(1.,.797,.542)*(.149+lit*2.4);
    gl_FragColor.rgb=mix(coffee*(.832+.18*flow.r),white,.452*milk);
    // A dark contact line, a thin wet highlight and loose islands of foam.
    vec4 froth=texture2D(crumbNoise,p.xz*10.);
    if(surface>0. && gap<.007){
      float rim=1.-smoothstep(.0004,.001+flow.g*.0045,gap);
      float foam=smoothstep(.421,.76,froth.b)*rim;
      float line=1.-smoothstep(.00012,.00041+pixel,gap);
      float shine=1.-smoothstep(.00004,.00025+pixel,abs(gap-.00047));
      float air=1.-smoothstep(.012,.111,abs(froth.b-.68));
      gl_FragColor.rgb*=1.-surface*(.58*line+.32*foam);
      gl_FragColor.rgb+=surface*white*(.071*rim+.35*shine+foam*(.26+fine*(froth.a+.64*air)));
    }
  }
}
`;
