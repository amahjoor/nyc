import {WINDOW_WIDTH_BITS} from './window-display.js';
// Trace furniture only for the visible pixels of an unoccupied pane.
// A near, walk-in shop cuts through this surface in all render passes.
export const WINDOW_GLSL=/* glsl */`
uniform highp sampler2D uWindowSolids;

vec3 nycModelColor(float rgb){
    ivec3 bytes=(ivec3(int(rgb))>>ivec3(16,8,0)) & ivec3(255);
    vec3 c=vec3(bytes)/255.;
    return c*c;
}

ivec2 nycWindowAddress(int at){
    return ivec2(at & ${(1<<WINDOW_WIDTH_BITS)-1},at >> ${WINDOW_WIDTH_BITS});
}

float nycDisplayShade(int first,vec2 at){
    vec2 q=clamp(at*48.,vec2(0.),vec2(47.999));
    ivec2 tile=ivec2(q)/3, cell=ivec2(q)-3*tile;
    vec4 heights=texelFetch(uWindowSolids,nycWindowAddress(first+tile.x+16*tile.y),0);
    ivec2 rows=ivec2(heights[cell.y],heights[cell.y+1])>>(6*cell.x);
    vec4 corner=vec4((rows.xxyy>>ivec4(0,6,0,6))&ivec4(63))/63.;
    vec2 d=fract(q);
    vec2 ends=mix(corner.xz,corner.yw,d.x);
    return mix(ends.x,ends.y,d.y);
}

vec3 nycWindowInterior(int row,vec2 uv,vec2 slope,float px,float variation){
    vec3 o=vec3(uv,0.), ray=vec3(slope,1.);
    // Flip the layout and its ray together. This also keeps its floor
    // shadows attached at either orientation along the block.
    if(variation>.536){o.x=1.-o.x;ray.x=-ray.x;}
    vec3 s=step(vec3(0.),ray)*2.-1.;
    vec3 inv=s/max(abs(ray),vec3(.00001));
    vec3 span=(step(vec3(0.),ray)-o)*inv;
    float t=min(span.z,min(span.x,span.y));
    vec3 normal=-s*step(span,vec3(t));
    vec4 header=texelFetch(uWindowSolids,ivec2(row,0),0);
    vec3 a=vec3(0.), b=vec3(1.);
    int kind=-1;
    float rgb=header.x;
    // Each internal box carries a jump over all its descendants. A leaf
    // stores its finish, colour and actual solid bounds. Near surfaces
    // progressively shorten the ray, including the room's own side walls.
    int node=0, first=int(header.w);
    for(int count=0;count<104;count++){
        if(node>=int(header.z))break;
        vec4 lo=texelFetch(uWindowSolids,nycWindowAddress(first+node),0);
        vec4 hi;
        bool branch=lo.w<0.;
        if(branch){
            ivec3 bound=ivec3(lo.xyz);
            lo.xyz=vec3(bound&ivec3(4095))/4095.;
            hi=vec4(vec3(bound>>12)/4095.,0.);
        }else{
            // Surface texels may straddle the end of a texture row.
            hi=texelFetch(uWindowSolids,nycWindowAddress(first+node+1),0);
        }
        vec3 p0=(lo.xyz-o)*inv, p1=(hi.xyz-o)*inv;
        vec3 enter=min(p0,p1),leave=max(p0,p1);
        float nearT=max(enter.x,max(enter.y,enter.z));
        float farT=min(leave.x,min(leave.y,leave.z));
        if(nearT>=t || farT<max(0.,nearT)){
            node=branch?int(-lo.w):node+2;
            continue;
        }
        if(branch){node++;continue;}
        node+=2;
        int surface=int(hi.w);
        vec3 n=-s*step(vec3(nearT),enter);
        if(surface>=8){
            // Work relative to the bounding box entry to retain precision
            // for the small fasteners and thin metal stems.
            vec3 k=2./max(hi.xyz-lo.xyz,vec3(.0001));
            vec3 at=(o+nearT*ray-lo.xyz)*k-1.;
            vec3 d=ray*k;
            bool turned=surface>=16;
            float ratio=float(surface/16)/64.;
            float bias=turned?.5*(1.+ratio)/max(1.,ratio):0.;
            float taper=turned?.5*(ratio-1.)/max(1.,ratio):0.;
            float radius=bias+at.y*taper;
            float u=turned?dot(d.xz,d.xz)-pow(abs(d.y*taper),2.):dot(d,d);
            float v=turned?dot(at.xz,d.xz)-radius*d.y*taper:dot(at,d);
            float c=turned?dot(at.xz,at.xz)-radius*radius:dot(at,at)-1.;
            // In a tapered solid the flat cap may be the first hit.
            if(c>.000001){
                float disc=v*v-u*c;
                if(disc<=0.)continue;
                float den=sqrt(disc)-v;
                if(den<=0.)continue;
                float delta=c/den;
                nearT+=delta;
                if(nearT>=t || nearT>farT)continue;
                at+=delta*d;
                if(turned)at.y=-(bias+taper*at.y)*taper;
                n=normalize(k*at);
            }
            surface=surface&7;
        }
        t=nearT;
        normal=n;
        a=lo.xyz;b=hi.xyz;
        kind=surface;
        rgb=lo.w;
    }
    vec3 p=clamp(o+ray*t,0.,1.);
    vec3 wall=nycModelColor(header.x);
    float warm=clamp(.335+.84*(wall.r-wall.b)+.36*(variation-.5),0.,1.);
    vec3 bulb=mix(vec3(.91,.969,1.04),vec3(1.,.69,.381),warm);
    vec2 lamps=vec2(2.+floor(variation*2.996),2.);
    vec3 local=(p-a)/max(b-a,vec3(.0001));
    float side=step(.5,abs(normal.x));
    vec2 face=vec2(mix(local.x,local.z,side),local.y);
    vec3 base=nycModelColor(rgb);
    vec3 emission=vec3(0.);
    float blocked=0.;
    if(kind<0){
        if(normal.y>.5){
            // Seams and staggered ends of the floor boards.
            vec2 run=vec2(p.x*18.,p.z*3.+floor(p.x*18.)*.39);
            float strip=nycHash13(vec3(floor(run),variation));
            float joinery=nycPulse(run.x,.015,.97,px*18.)*nycPulse(run.y,.005,.99,px*3.);
            base=nycModelColor(abs(header.y))*(.73+strip*.38)*(.49+.51*joinery);
            // A negative floor code selects checked tile in place of timber.
            if(header.y<0.){
                vec2 tiles=p.xz*vec2(18.,16.);
                float x=nycPulse(tiles.x*.5,0.,.5,px*9.);
                float y=nycPulse(tiles.y*.5,0.,.5,px*8.);
                float grout=nycPulse(tiles.x,.026,.948,px*18.)*nycPulse(tiles.y,.026,.948,px*16.);
                base=mix(vec3(.219),nycModelColor(-header.y)*mix(.19,1.,x+y-2.*x*y),grout);
            }
            blocked=nycDisplayShade(first+int(header.z),p.xz);
            // Soft highlights below the ceiling spots, occluded by stock.
            vec2 pools=fract(p.xz*lamps)-.5;
            emission+=bulb*.078*pow(max(0.,1.-dot(pools,pools)*2.5),3.);
        }else if(normal.y<-.5){
            vec2 grid=p.xz*lamps;
            float lens=1.-smoothstep(.057,.09+px*4.,length(fract(grid)-.5));
            base=(row==0||row==3||row==7)?vec3(.091,.065,.046):vec3(.36,.289,.215);
            base*=.73+.27*nycPulse(grid.x,.012,.976,px*lamps.x)*nycPulse(grid.y,.008,.985,px*2.);
            emission=bulb*3.1*lens;
        }else{
            float stripe=nycPulse(face.x*5.,.017,.966,px*5.);
            base*=mix(.61,1.,stripe)*(.14+.86*smoothstep(.043,.055,p.y));
            base*=.48+.52*smoothstep(.0,.114,min(p.y,1.-p.y));
            // Sconces and warm light grazing the fluted side panels.
            float cove=nycLine(p.y,.887,.006,px*1.44);
            vec2 glowAt=vec2(fract(face.x*3.)-.5,(p.y-.73)*2.1);
            float pool=1./(1.+dot(glowAt,glowAt)*9.);
            base*=.43+pool*1.3+.11*nycPulse(face.x*79.,.14,.86,px*79.);
            emission+=bulb*(cove*.407+pool*pool*.215)*side;
            if(row==3||row==7||row==2||row==4){
                vec2 brick=p.yy*vec2(0.,23.)+vec2(face.x*13.,0.);
                brick.x+=mod(floor(brick.y),2.)*.5;
                float clay=nycPulse(brick.x,.024,.95,px*13.)*nycPulse(brick.y,.046,.91,px*23.);
                base*=mix(1.52,.72+.39*nycHash13(vec3(floor(brick),variation)),clay);
            }
        }
    }else if(kind==3){
        emission=base*(1.75+1.8*max(-normal.y,0.));
    }else if(kind==4 || kind==5){
        // Spines and label bands on a solid run of stock. Use a world
        // width and explicit pixel footprint, even across a branch.
        float units=max(3.,floor(mix(b.x-a.x,b.z-a.z,side)*(kind==4?87.:33.)));
        float index=face.x*units;
        float group=nycHash13(vec3(floor(index),a.y+variation,a.z));
        float seam=nycPulse(index,.06,.88,px*units);
        float horizontal=nycPulse(face.y,kind==4?.72:.21,kind==4?.088:.43,px*6.);
        vec3 dye=vec3(.455,.381,.296)+vec3(.337,.207,.187)*cos(group*16.1+vec3(.0,1.67,3.2));
        base=mix(base,dye*dye,.72);
        base=mix(base,vec3(.91,.774,.51),horizontal*(.43+.32*group))*(.41+.59*seam);
    }else if(kind==6){
        // A small run of prints. Pick the composition from the actual
        // frame position, so two sleeves in a bin can be different.
        float printId=nycHash13(a*31.+vec3(variation,0.,float(row)));
        float unit=max(.006,px/max(.044,min(b.y-a.y,mix(b.x-a.x,b.z-a.z,side))));
        vec2 motif=face-.5;
        if(printId<.32){
            float sun=1.-smoothstep(.145,.156+unit,length(motif-vec2(.17,.094)));
            base=mix(base,vec3(.89,.483,.178),sun);
            base*=.39+.61*smoothstep(.0,.03+unit,motif.y+.14+.137*cos(face.x*7.));
        }else if(printId<.67){
            float disc=length(motif+vec2(.11,.033));
            float ink=1.-smoothstep(.295,.31+unit,disc);
            float grooves=nycPulse(disc*14.,.1,.72,unit*14.);
            base=mix(base,vec3(.035,.025,.03)+.053*grooves,ink);
            base=mix(base,vec3(.846,.451,.178),1.-smoothstep(.068,.084+unit,disc));
            base=mix(base,vec3(.76,.62,.398),nycBox(face.x,.829,.877,unit));
        }else{
            float skyline=nycHash13(vec3(floor(face.x*9.),printId,variation));
            float tower=1.-smoothstep(.15,.17+unit,abs(face.x-.32));
            float height=.26+.3*skyline+.19*tower;
            float rays=nycPulse((face.y+face.x*.36)*11.,.12,.66,unit*11.);
            vec3 paper=mix(vec3(.84,.632,.347),vec3(.94,.85,.651),rays);
            base=mix(base*.42,paper,smoothstep(height,height+unit,face.y));
        }
    }else if(kind==7){
        vec2 tiles=vec2((side>.5?p.z:p.x)*23.,p.y*19.);
        tiles.x+=.5*mod(floor(tiles.y),2.);
        float grout=nycPulse(tiles.x,.016,.968,px*23.)*nycPulse(tiles.y,.036,.928,px*19.);
        base=mix(vec3(.34,.29,.258),base*(.938+.117*nycHash13(vec3(floor(tiles),variation))),grout);
    }else if(kind==2){
        base*=.81+.19*nycPulse((p.x+p.z)*35.,.078,.84,px*35.);
    }
    float edge=1.-abs(2.*p.x-1.);
    float shade=.55+.45*smoothstep(0.,.125,min(edge,1.-p.z)+abs(normal.x)*.35+abs(normal.z)*.178);
    shade*=.67+.33*smoothstep(.0,.116,p.y+abs(normal.y));
    vec3 toLamp=vec3(.48,.88,.41)-p;
    float key=max(0.,dot(normal,normalize(toLamp+vec3(.0001))));
    float front=max(0.,dot(normal,vec3(-.29,.59,-.748)));
    float falloff=1./(.65+3.2*dot(toLamp,toLamp));
    vec3 glow=bulb*(key*.91+.33)*falloff;
    vec3 sky=vec3(.84,.917,1.)*(.14+front*.874)*(1.-.86*p.z);
    vec2 wash=fract(p.xz*lamps)-.5;
    float spot=1./(1.+dot(wash,wash)*6.);
    vec3 light=vec3(.092,.083,.079)+glow*(.43+spot*1.07)+sky*.572;
    if(kind>=0){
        float edgeLight=1.-smoothstep(.005,.056,min(local.y,1.-local.y));
        light+=vec3(.33,.219,.11)*front*edgeLight;
        light*=.64+.36*smoothstep(.0,.053,p.y);
    }
    if(kind==1)emission+=vec3(.54,.367,.129)*pow(max(dot(normal,normalize(normalize(toLamp+vec3(.0001))-normalize(ray))),0.),15.);
    return (emission+base*light*shade)*(1.-blocked);
}
`;
