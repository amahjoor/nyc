// A bar's service path, bar rail, booths, stage and back wall share one
// plan. The same plan is used for interaction, collision and lighting.
import {placeName} from './places.js';
import {guestVenue} from './guest-cast.js';

const rooms={
  // Walls, wood, upholstery, counter, metalwork, ceiling, key, printed matter
  alehouse:['#8e6745','#63351e','#235044','#a65f31','#d8a45b','#5a4130',0xffd39f,[1,0,2,3]],
  league:['#635444','#4a3226','#823628','#965735','#d5b481','#3e322d',0xffd2a1,[3,2,1,0]],
  corner:['#77554a','#382a24','#792722','#553835','#b5a58f','#312523',0xffc589,[7,3,4,1]],
  cellar:['#d3ae86','#713d32','#972e33','#d6af89','#ca914a','#715247',0xffd9b7,[9,10,4,1]],
  listening:['#b38355','#834d31','#204a41','#d9b890','#e3ac65','#513423',0xffd497,[8,4,6,5]],
  cabaret:['#712631','#41241f','#9b3146','#613335','#cf9953','#381c26',0xffc199,[5,6,4,7]],
  social:['#28514d','#52302a','#995238','#224e44','#d3a264','#28312f',0xffce9c,[6,9,1,5]],
  dance:['#262135','#32273f','#893251','#3f2848','#ad9aaa','#181422',0xd899ee,[11,8,7,4]],
  loft:['#62423a','#432a29','#1e4e57','#352d33','#e78d4d','#262129',0xffb585,[7,8,4,11]],
};

export function nightRoom(place,seed){
  const name=placeName(place),roll=(seed>>>13)%12;
  // The room the guests play (guest-cast.js) has a dance floor and decks, whatever its lot would have drawn.
  if(guestVenue(name))return 'dance';
  if(place.kind==='club'){
    const booking=place.registeredName || name;
    if(/^public records$/i.test(booking))return 'listening';
    if(/^(?:elsewhere|avant gardner|good room)$/i.test(booking))return 'loft';
    if(/house of yes|disco|^marquee$|^le bain |night ?club/i.test(booking))return 'dance';
  }
  if(/house of yes|disco|rave|night ?club/i.test(name))return 'dance';
  if(/record|music|listening|hi[ -]?fi|vinyl|clover|sound/i.test(name))return 'listening';
  if(/jazz|cabaret|slipper room|ballroom|burlesque|piano/i.test(name))return 'cabaret';
  if(/wine|vino|champagne|grotto|vintner/i.test(name))return 'cellar';
  if(/sports?|soccer|stadium|ball ?park|league|playoff|yankee/i.test(name))return 'league';
  if(/society|social|cultural|sal[óo]n|collective|soho house/i.test(name))return 'social';
  if(/mcsorley|hibernian|old town|irish|ale ?house|public house/i.test(name))return 'alehouse';
  if(place.kind==='club')return ['dance','cabaret','loft','social'][roll%4];
  if(place.kind==='pub')return ['alehouse','league','corner','alehouse'][roll%4];
  return ['alehouse','corner','cellar','league','cabaret','listening','social','cellar','corner','alehouse','loft','listening'][roll];
}

const split=(lo,hi,size,fn)=>{
  const n=Math.max(0,Math.floor((hi-lo)/size));
  for(let i=0;i<n;i++)fn(lo+(i+.5)*(hi-lo)/n,(hi-lo)/n,i,n);
};

export function nightlife(r,prop){
  const type=r.venue?.types[r.venue.level]??nightRoom(r.place,r.seed);
  const [wall,wood,seat,top,accent,ceiling,color,tiles]=rooms[type];
  const club=r.place.kind==='club',dance=type==='dance'||type==='loft';
  const tall=type==='alehouse'||type==='league',vinyl=type==='listening';
  const stage=club||dance||type==='cabaret';
  const variant=(r.seed>>>8)%3;
  const {half,depth:d,width:w}=r;
  const compact=w<5.4||d<5.3;
  const galley=!club&&w>=5.4&&d>=7;
  const first=compact?.729:1.154+variant*.227+(vinyl?.61:0);
  const end=d-(stage?(compact?1.496:2.504):type==='cellar'?1.68:1.185);
  const rail=-half+(compact?1.034:1.229);
  const offset=Math.max(0,r.skew*1.55);
  const clear=rail+.3065+offset>-.65?1.567:0;
  const start=Math.max(clear,Math.min(first,end-1.526));
  const mid=(start+end)/2, span=end-start;
  const counter={a:rail,lo:start,hi:end};
  r.light={color,power:dance?32:vinyl?54:43,ceiling,recessed:true,height:dance?2.794:2.478};
  r.wall=wall;
  r.floor=tall?'#925831':vinyl?'#78513a':dance?'#36313d':'#673e2c';
  r.finish={night:type,sheet:11,feature:wood,wood,top,accent,seat,ink:'#f6d596',variant,lower:wood,
    floor:tall?'tile':'wood',brick:type==='loft'||type==='corner',dance,stage,vinyl,tall,compact,galley,tiles,prints:[],rail:counter};
  const f=r.finish;
  if(galley)r.boardA=-Math.min(.83,half-1.923);
  prop('serviceDesk',rail,mid,.613,span,1.04,wood,{face:[1,0],trim:accent,top,rail:true});
  r.staff(rail-(compact?.6:.69),mid,1,0);
  r.people.at(-1).role='cashier';
  const taps=mid-(span>4?.62:span>.95?.264:0);
  prop('draftTaps',rail,taps,.295,.621,.469,accent,{face:[-1,0],y:1.04,solid:false});
  const glassOn=s=>r.returns.find(t=>t.side===s)?.length||0;
  split(Math.max(start,glassOn(-1)+.108),end,.981,(b,length,i)=>{
    prop('bottleShelf',-half+.127,b,.24,length-.011,1.702,wood,
      {y:.878,face:[1,0],solid:false,bay:i});
  });
  const stools=!dance || !compact;
  const pitch=dance?1.713:vinyl?1.32:type==='cellar'?.98:1.114;
  if(stools && w>=4.46 && span>1.042){
    split(start+.109,end-.109,Math.min(pitch,span-.238),(b,span,i,n)=>{
      if(n>3 && Math.abs(b-mid)<.49)return;
      if(dance && i%2)return;
      // One place per stool. Keep the counter itself as one collider.
      // Shift the plate and glass away from the tap tower and end lamps.
      const edge=b<mid?1:-1;
      const direction=Math.abs(b-taps)<.78?Math.sign(b-taps)||-1:edge;
      const shift=direction*Math.max(0,.435-Math.abs(b-taps));
      const at=Math.max(start+.39,Math.min(end-.39,b+shift));
      const drinkSide=at+direction*.3>end-.32||at+direction*.3<start+.32?-direction:direction;
      const inFront=Math.abs(at+drinkSide*.278-taps)<.37;
      r.seat(rail+.757,b,-1,0,.3,seat,.436,.436,.756);
      r.seats.at(-1).counterPlace={a:rail+.097,b:at,w:.435,d:Math.min(.83,span),h:1.04,face:[1,0],
        shape:'table',bar:true,plateOffset:0,drinkSide,drinkOffset:inFront?.143:0};
    });
  }

  counter.seated=r.seats.some(s=>s.counterPlace);

  // Keep a clear path to the pass at the back. Full booths, freestanding
  // cafe tables and wall seats load from different directions.
  // A clear cross-aisle at the end of the booth row leads to the flight.
  const last=d-(r.venue?2.51:galley?2.432:stage?2.083:.457);
  const near=compact?.894:1.025+(type==='corner'?.738:.217*variant);
  if(w>=5.34){
    if(dance || type==='cabaret'||type==='social'){
      const long=type==='social', size=long?1.913:dance?2.39:1.69;
      split(near,last,size,(b,pitch,i)=>{
        const across=w>=6.493 && !dance;
        const length=Math.min(pitch-.226,long?1.712:1.401);
        r.seat(half-.43,b,-1,0,0,seat,.663,length,.445,'lounge');
        const top=r.add(half-1.233,b,.671,.671,.685,wood,0,true,'table');
        top.round=true;
        if(across)r.seat(half-1.906,b,1,0,0,seat,.436,.436,.456);
      });
    }else if(vinyl || type==='cellar'){
      const count=vinyl?2.434:2.18;
      split(near,last,count,(b,pitch,i)=>{
        const a=half-(vinyl?1.191:.942);
        const table=r.add(a,b,.845,vinyl?.785:.68,.744,top,0,true,'table');
        table.round=!vinyl || i%2===0;
        for(const side of [-1,1])r.seat(a,b+.684*side,0,-side,0,seat,.453,.465,.46);
      });
    }else{
      split(near,last,type==='league'?2.29:2.627,(b,pitch,i)=>{
        if(type==='corner' && i===0){
          const a=half-1.089;
          r.add(a,b,.724,.724,.74,top,0,true,'table').round=true;
          for(const s of [-1,1])r.seat(a+s*.664,b,-s,0,0,seat,.422,.445);
        }else r.booth(half-.753,b,seat);
      });
    }
  }
  // Low two-tops occupy the space between the outer booths and the
  // aisle in wide listening lounges. Keep both ends of the bar open.
  if(club && !dance && w>=8.42 && d>=8.4){
    for(const sign of [-1,1]){
      const a=sign*1.257,b=sign<0?d*.36:d*.51;
      const table=r.add(a,b,.683,.651,.657,top,0,true,'table');
      table.round=true;
      for(const face of [-1,1]){
        r.seat(a,b-face*.67,0,face,0,seat,.521,.511,.441,'lounge');
        r.seats.at(-1).pair=table;
      }
    }
  }
  // A narrow tavern has a drink shelf along the wall for standing guests.
  // It also leaves the till side clear on the smallest angled lots.
  if(!stage&&!r.seats.some(s=>s.b>1.79||s.a+.218+offset<-.65)){
    const b=Math.min(d-.79,2.135);
    const ledge=r.add(half-.196,b,.347,1.202,1.027,wood);
    ledge.ledge=true;
    r.seat(half-.763,b,1,0,.3,seat,.397,.397,.756);
  }
  if(stage){
    const a=r.venue?-.596:galley?-1.087:compact?half-1.196:variant===1?.422:-.161;
    const b=d-1.106;
    const deck=r.add(a,b,1.826,.673,.99,wood);
    deck.stage=true;
    prop('djDeck',a,b,1.44,.532,.14,'#272431',{y:.99,solid:false,face:[0,1]});
    // Stand perpendicular to the record players even when the shop
    // frontage skews the floor grid. Account for the lateral offset.
    r.staff(a-(r.skew||0)*.58,b+.58,0,-1);
    r.people.at(-1).role='dj';
    for(const s of [-1,1]){
      const x=s<0?-half+.331:r.venue?half-2.15:galley?half-2.333:half-.331;
      prop('clubSpeaker',x,d-.242,.496,.408,.859,wood,{y:1.09,solid:false,face:[0,-1]});
    }
    f.console={a,b};
    if(!r.venue?.level && guestVenue(placeName(r.place)))f.guests=true;
    if(w>5.962 && d>7.1 && dance)prop('queueRail',half-.44,.69,.237,.891,.89,seat);
  }else if((vinyl || type==='corner') && w>5.433 && d>6.2){
    const a=galley?-1.019:.216;
    const unit=r.add(a,d-.459,vinyl?2.287:.927,.649,vinyl?.88:1.273,wood);
    unit.music=vinyl?'hifi':'jukebox';
  }
  const firstPrint=Math.max(glassOn(1)+.23,.65);
  const high=type==='corner'?.601:type==='social'?.813:.723;
  split(firstPrint,last+Math.min(.514,d-last-.072),type==='corner'?1.239:1.827,(b,pitch,i)=>{
    if(type==='league' && i%2===0){
      const tv=r.add(half-.084,b,.119,1.28,.762,'#25232b',1.553,false,null,[-1,0]);
      tv.tv=true;
    }else{
      f.prints.push({a:half,side:1,b,up:1.351+(type==='corner'?(i%2)*.262:.066),h:high,
        tile:tiles[(i+(r.seed>>>16))%4],offset:.041});
    }
  });
}
