import {blindDrop} from './shop-daylight.js';
import {WINDOW_HEAD as head,WINDOW_SILL as sill} from './room.js';

// The opening in the building and the room use the same sill and head.
// Give the interior face of each deep reveal a cap and an inset stop,
// including long panes that turn the corner with the building footprint.
export function windowReveals(m,room,frontTrim){
  const w=room.width, h=head-sill;
  const f=room.finish, dark=0x302c29;
  const wood=f?.diner||f?.portrait||f?.family?f.feature:dark;
  const trim=f?.accent && f?.title?f.accent:0xb99160;
  const light=room.light?.power>=61?0xe8dfc6:0x86634d;
  for(const {side,length} of room.returns||[]){
    if(length<.53)continue;
    const rail=(offset,deep,y,rise,colour,tile=1)=>{
      m.box(side*(w/2-offset),length/2,deep,length-.008,rise,y,colour,tile);
    };
    // Sit just inside the surveyed wall. A coplanar lintel shimmers
    // against the underside of a long fascia at street level.
    rail(.047,.039,head,.793,wood);
    rail(.061,.047,head,.082,dark);
    rail(.074,.021,head+.083,.017,trim,5);
    rail(.072,.023,3.015,.045,trim,5);
    rail(.037,.047,.006,sill-.016,wood);
    rail(.064,.108,sill-.055,.055,dark);
    rail(.084,.073,sill-.016,.018,trim,5);
    const bars=[.211,length-.211,length/2];
    if(length>4.8)bars.push(length*.25+.094,length*.75-.094);
    for(const b of bars){
      m.box(side*(w/2-.048),b,.083,.049,h,sill,dark);
      m.box(side*(w/2-.091),b,.013,.023,h,sill,trim,5);
    }
    if(length>3.2){
      // Pleated roller shade with a narrow bottom rail.
      const drop=blindDrop(room);
      rail(.069,.018,head-drop,drop,light,3);
      rail(.068,.059,head-drop-.019,.026,wood);
      rail(.067,.065,head-drop-.027,.009,trim,5);
    }
  }
  if(!frontTrim)return;
  for(const s of [-1,1]){
    const span=w/2-.69,x=s*(.69+span/2);
    m.box(x,.089,span,.043,.791,head,wood,1);
    m.box(x,.091,span,.048,sill-.02,.01,wood,1);
    m.box(x,.114,span,.127,.049,sill-.051,dark,1);
    m.box(x,.158,span,.037,.019,sill-.026,trim,5);
    for(const z of [head+.068,2.936])m.box(x,.116,span,.016,.022,z,trim,5);
    for(const u of [.683,w/2-.201,...(w>6?[(w/2+.48)*.5]:[])]){
      m.box(s*u,.084,.061,.111,h,sill,wood,1);
      m.box(s*u,.142,.026,.014,h,sill,trim,5);
    }
    m.box(s*.622,.086,.117,.119,head-.04,.02,dark,1);
    m.box(s*.578,.147,.017,.02,head-.04,.02,trim,5);
  }
  m.box(0,.087,1.39,.078,.78,head,wood,1);
  m.box(0,.127,1.39,.03,.044,head-.036,dark,1);
}
