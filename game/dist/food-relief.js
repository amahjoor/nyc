// A one-byte finish per vertex follows a meal from its case to the table.
// IDs 1..6 use surface slots 17..22 in the room batch.
export const crust=1,wafer=2,flatbread=3,rice=4,stew=5,crema=6;
// Chilled drinks use the same byte in the moving serving material.
export const iceCrystal=7,chilledGlass=8,milkSwirl=9;

// The same centimetre scale on the counter and on the plate. Orient the
// coordinates obliquely so even the sides of a roll have breakup. At a
// distance mip filtering averages the detail back to the baked colour.
export const foodRelief=/* glsl */`
vec4 crumbRelief(sampler2D layers,vec3 p,float kind) {
  vec2 at=p.xz+p.y*vec2(.523,-.86);
  vec2 grain=vec2(at.x-.32*at.y,at.y+.32*at.x);
  vec2 uv=grain*vec2(4.27,5.3);
  if(kind>3.5 && kind<4.5)uv*=vec2(.52,1.47);
  vec4 fine=texture2D(layers,uv);
  vec4 coarse=texture2D(layers,grain*1.24);
  vec2 bump=vec2(fine.b,fine.a)-.5;
  float pore=smoothstep(.59,.84,fine.b+.37*bump.y);
  float scale=1.,toast=0.;
  if(kind>5.5){
    // Microfoam breaks into sparse bubbles at the surface. The noise is
    // mip mapped so subpixel pores disappear into a smooth highlight.
    float air=smoothstep(.767,.952,fine.a+.19*bump.x);
    scale+=.23*bump.y+.18*bump.x+.28*(coarse.b-.5)-.191*air;
    toast=.42*air;
    bump*=.57;
  }else if(kind<1.5){
    // Flour, bubbles and torn darker edges of a fresh crust.
    scale+=.67*bump.y+.58*bump.x+.69*(coarse.b-.5)-.39*pore;
    toast=smoothstep(.58,.8,coarse.g+.3*bump.x)*.42;
  }else if(kind<2.5){
    float lace=smoothstep(.18,.49,coarse.b+.41*bump.x);
    scale+=.82*bump.y+.35*bump.x+.28*(fine.g-.5)-.37*pore;
    toast=(1.-lace)*.63;
  }else if(kind<3.5){
    scale+=.45*bump.x+.41*bump.y-.59*pore;
    bump*=1.18;
  }else{
    // Separate long rice grains and catch oil along the ridges of a stew.
    scale+=.72*bump.y+1.36*bump.x+.53*(coarse.b-.5);
    bump*=1.67;
  }
  return vec4(clamp(scale,.3,1.76),toast,bump);
}
vec3 crumbColour(vec4 note) {
  return note.x*(vec3(1.)-vec3(.61,.87,.94)*note.y);
}`;
