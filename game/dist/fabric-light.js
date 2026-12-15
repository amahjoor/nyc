// Signed cloth response in rest space. The sign separates shirts and
// trousers where both overlap at the waist. Loose skirts have their own
// moving panels. Leave their vertical pleats and all rigid trim alone.
export function fabricFor(piece){
  if(piece.kind!=='garment' || piece.sheer || piece.clear)return 0;
  const {id,slot}=piece;
  if(slot==='bottom' && /skirt|crini|sarong|kilt/.test(id))return 0;
  const response=/leather|waxed|tailor|blazer/.test(id)?.54:
    /hoodie|knit|fleece|sweat/.test(id)?1.12:piece.normalMap?.77:1;
  return slot==='top'?response:slot==='bottom'?-response:0;
}

// A shallow trough beside a broader roll. Taper folds where they meet
// a seam or cross from the compressed side of a joint to the taut side.
const folds=/* glsl */`
float pleat(float d,float extent){
  float u=d/extent;
  float v=max(0.,1.-u*u);
  float hollow=max(0.,1.-abs(u+.82)*1.23);
  return v*v-.76*hollow*hollow*(3.-2.*hollow);
}
float taper(float d,float radius){
  return 1.-smoothstep(.16*radius,radius,abs(d));
}
float shirting(vec3 p,float bend){
  float x=abs(p.x), side=smoothstep(.08,.182,x);
  float front=smoothstep(-.09,.11,p.z);
  float s=p.y-.053*p.x-.059*p.z+.011*sin(18.*p.x+8.*p.z);
  // Drag lines from the underarm and a broken fold across the shoulder blade.
  float yoke=pleat(s-1.39+.49*x,.023)*.53+.39*pleat(s-1.436+.63*x,.014);
  yoke*=smoothstep(.038,.18,x)*(1.-.48*front);
  float roll=s-1.019-.06*side;
  float waist=pleat(roll,.031)*(.17+.89*side)+.47*pleat(roll+.063-.036*side,.019)*taper(p.x+.123,.18)
    +.46*pleat(roll-.052+.34*p.x,.014)*side*taper(p.z,.118);
  waist+=.42*pleat(s-1.123+.41*p.x,.019)*taper(p.x-.076,.132)*front;
  float body=yoke+waist*(.83+.71*bend);
  // The model's arms are lowered about 45 degrees in bind. Crease the
  // inside of the elbow first, then bunch the cloth up toward the cuff.
  float sleeve=smoothstep(.185,.261,x);
  float u=dot(vec3(x-.347,p.y-1.217,p.z-.031),vec3(.734,-.677,.14));
  float rim=x+p.y-1.57;
  float z=p.z-.033;
  float elbow=pleat(u+.22*z+.32*rim,.017)*taper(z-.029,.087)
    +.67*pleat(u-.042+.19*z-.27*rim,.023)*taper(z+.026,.103)
    +.52*pleat(u+.066-.44*z-.19*rim,.013)*taper(z-.059,.084);
  float wrist=.64*pleat(u-.144+.36*z,.015)*taper(rim-.028,.083)
    +.42*pleat(u-.127-.41*z,.018)*taper(rim+.032,.086);
  float cap=.41*pleat(u+.173+.41*z,.021)*taper(rim-.019,.101)
    +.43*pleat(u+.212-.34*z,.017)*taper(z+.034,.093);
  return mix(body,cap+wrist+elbow*(.46+1.15*bend)*(.62+.53*front),sleeve);
}
float trousers(vec3 p,float bend){
  float across=abs(p.x)-.153;
  float s=p.y+.047*p.x+.008*sin(p.x*34.+p.z*19.);
  float back=1.-smoothstep(-.08,.085,p.z);
  float hip=s-.768-.44*across;
  float lap=pleat(hip,.026)*taper(across+.014,.123)
    +.56*pleat(hip-.045+.51*across,.02)*taper(across-.034,.102);
  float knee=s-.51+.31*across-.098*p.z;
  float joint=pleat(knee,.024)*taper(across+.032,.127)
    +.65*pleat(knee+.062-.57*across,.017)*taper(across-.032,.084)
    +.65*pleat(knee-.061+.18*across,.026)*taper(p.z+.028,.087);
  float cuff=s-.172+.255*across;
  float stack=pleat(cuff,.024)*taper(across+.012,.09)
    +.68*pleat(cuff-.059-.64*across,.017)*taper(p.z-.036,.088)
    +.47*pleat(cuff+.047-.49*p.z,.019)*taper(across-.08,.097);
  return (.5+.85*bend)*(joint*(.33+.91*back)+lap*(.79-.41*back))+.76*stack;
}
`;

const relief=/* glsl */`
{
  float distance2=dot(vViewPosition,vViewPosition);
  if(vDrape.x!=0. && distance2<81.){
    vec3 p=vBind*(1.64/max(1.,figureEye.y));
    // Give different cuts a slightly different break at the cuff.
    p.y+=.012*sin(p.x*14.+figureEye.x*1751.);
    float height=vDrape.x>0.?shirting(p,vDrape.y):trousers(p,vDrape.y);
    float strength=abs(vDrape.x)*(1.-smoothstep(16.,81.,distance2));
    // The fitted distance field follows the moving edge, even across
    // UV splits. Rib knit around the neck, twin rows of stitching at
    // the sleeve and hem. Fade the yarn before the whole band recedes.
    if(vDrape.z>.5){
      vec3 q=vBind*(1.64/max(1.,figureEye.y));
      float d=96.*(1.-vDrape.z);
      bool neck=q.y>1.23 && abs(q.x)<.17;
      bool sleeve=q.y>1.15 && abs(q.x)>.17;
      float width=neck?15.:(sleeve?12.:19.);
      float aa=clamp(fwidth(d),.45,6.);
      float cuff=1.-smoothstep(width-aa,width+aa,d);
      vec2 radial=sleeve?vec2(q.z-.02,abs(q.x)+q.y-1.61):vec2(q.x,q.z-.012);
      float turn=atan(radial.x,radial.y);
      float woven=turn*(neck?161.:(sleeve?79.:242.));
      float grain=cos(woven)*(1.-smoothstep(.78,3.,fwidth(woven)));
      float edge=d-width;
      float ridge=1.-smoothstep(0.,1.6+aa,abs(edge));
      float gap=min(abs(edge+2.2),abs(edge+5.6));
      float stitch=(1.-smoothstep(.08,.57+aa*.58,gap))*(1.-smoothstep(.58,2.2,aa));
      float thread=stitch*(.64+.36*grain);
      float band=(neck?.43:.085)*cuff;
      height+=(neck?.31:.08)*cuff-.24*ridge+.078*thread+(neck?.068:0.)*grain*cuff;
      diffuseColor.rgb*=1.+strength*(-band-.26*ridge+thread*.47+(neck?.109:.024)*grain*cuff);
    }
    // Fine thread and the diagonal twill only resolve at conversation
    // distance. Filter each frequency in screen space as it recedes.
    vec2 thread=vec2(p.x+.71*p.z,p.y-.36*p.z);
    vec2 yarn=vec2(dot(thread,vec2(1283.,-798.)),thread.y*2134.);
    vec2 du=dFdx(yarn),dv=dFdy(yarn);
    vec2 fade=1.-smoothstep(vec2(.53),vec2(2.31),abs(du)+abs(dv));
    vec2 fibre=.006*fade*cos(yarn);
    diffuseColor.rgb*=1.+.027*strength*dot(fade,sin(yarn));
    // Lift the visible surface in metres, using the deformed triangle to
    // translate the slope to view space. Preserve existing normal maps.
    vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
    vec3 ax=cross(dy,normal),ay=cross(normal,dx);
    float area=dot(dx,ax);
    vec3 slope=ax*(dFdx(height)+dot(du,fibre))+ay*(dFdy(height)+dot(dv,fibre));
    slope*=.0034*sign(area)/max(1e-9,abs(area));
    normal=normalize(normal-strength*slope*inversesqrt(1.+dot(slope,slope)));
    diffuseColor.rgb*=1.+strength*(.067*min(height,0.)+.026*max(height,0.));
  }
}
`;

// Both renderers have the blended skinning matrix at projection time.
// The length lost when two differently oriented bones blend is a smooth,
// local measure of joint flexion. A rigid transform gives zero compression.
export function shadeFabric(shader,fabric){
  const crowd=Array.isArray(fabric);
  if(crowd ? !fabric.length : !fabric)return;
  const skin=crowd?'nycSkin':'skinMatrix';
  const pick=crowd?'uFabric[max(0,vLayer)]':'uFabric';
  const edge=crowd?'(vLayer>0?aSurface.y/255.:0.)':'aBinding';
  const varying='varying vec3 vDrape;\n';
  shader.uniforms.uFabric={value:crowd?new Float32Array([0,...fabric]):fabric};
  shader.vertexShader=varying+(crowd?'':'attribute float aBinding;\n')+`uniform float uFabric${crowd?'['+(fabric.length+1)+']':''};\n`+
    shader.vertexShader.replace('#include <project_vertex>',`
      mat3 clothBones=mat3(${skin});
      float loss=3.-dot(clothBones[0],clothBones[0])-dot(clothBones[1],clothBones[1])-dot(clothBones[2],clothBones[2]);
      vDrape=vec3(${pick},smoothstep(.01,.72,loss),${edge});
      #include <project_vertex>`);
  shader.fragmentShader=varying+folds+shader.fragmentShader.replace('#include <emissivemap_fragment>',relief+'\n#include <emissivemap_fragment>');
}
