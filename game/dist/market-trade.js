import {blanketStock,cartMenu,pugPins,pugTee,sauces} from './street-goods.js';
import {marketPoint} from './street-market.js';
import {paymentMethod} from './money.js';

const price=item=>'$'+item.price;
const dishCode=(item,sauce)=>'meal-cart-'+item.id+(sauce?'-'+sauce:'');
const dressings={
  white:['prepWhiteSauce'],both:['prepWhiteSauce','prepHotSauce'],
  hot:['prepHotSauce'],green:['prepWhiteSauce','prepGreenSauce']
};
const ticketNumber=value=>'№ '+String(value).padStart(2,'0');
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const row=(name,note,run,extra)=>({name,note,run,...extra});

// A visitor can leave a counter while lunch is on the grill. Nothing is
// charged until they come back for it. A petting pass lasts for this visit.
export function marketTrade({sim,interaction,standing,save,wear,say,photo}){
  let order=null,ticket=null,pet=null,serial=0;
  const deals=new Map();
  const here=stand=>standing()?.place.id===stand.place.id && sim.player.mode==='walk' &&
    !sim.room && !sim.player.armed && !sim.seat && !sim.ending && !sim.player.reaction;
  function speech(stand,text,player){
    if(say)say(stand,{text,player,name:stand.place.name});
    else sim._say(text);
  }
  function menu(s,title,message,rows,valid=()=>true){
    const available=()=>here(s) && valid();
    interaction.openList(title,rows,choice=>{if(available())choice.run();},
      {cash:sim.cash,message,available});
  }
  function charge(s,item){
    if(!here(s))return false;
    return sim.buy(item,{street:true,place:s.place});
  }
  function buy(s,item){
    if(!charge(s,item))return false;
    save(s.place.name);
    return true;
  }
  const owns=item=>sim.purchases?.[item.sku]>0;
  function garment(s,item,amount=item.price){
    if(!here(s))return;
    if(!owns(item)){
      if(!charge(s,{...item,price:amount,effect:'gift'}))return;
      sim.purchases??={};
      sim.purchases[item.sku]=1;
      save(s.place.name);
    }
    wear(item);
    sim._say(item.name+' · Wearing now. Find it in your wardrobe.');
  }
  const number=()=>((Math.floor(sim.elapsed/23)+serial++*7)%99)+1;
  const cooking=place=>order?.stand.place.id===place.id && sim.elapsed<order.ready;
  function startOrder(s,item,sauce){
    if(order || !here(s))return;
    const meal={name:item.name+(sauce?' · '+sauce[1].toLowerCase():''),
      price:item.price,product:dishCode(item,sauce?.[0]),effect:item.effect||'meal'};
    if(!paymentMethod(sim,item.price)){
      sim._say('You need '+price(item)+' for that.');return;
    }
    if(item.effect==='pep'){buy(s,meal);return;}
    const no=number(),toppings=dressings[sauce?.[0]]||[];
    const ready=sim.elapsed+(item.rice?4.45:3.25)+(toppings.length===2?1:0);
    const plain=toppings.length?item.name+' · no sauce':meal.name;
    order={stand:s,item:meal,no,ready,start:sim.elapsed,toppings,plain};
    const replies=['You got it. Stay close, I’ll call your number.','Coming right up. Pay when you pick it up.',
      'Give me a second to get this nice and crispy.','You’re all set. I’ll call you when it’s hot.'];
    speech(s,ticketNumber(no)+' · '+replies[no%4],sauce?.[2]);
  }
  function cart(s){
    const {place}=s;
    if(order){
      if(order.stand.place.id!==place.id){
        menu(s,place.name,'You ordered at '+order.stand.place.name+'. Nothing paid yet.',[
          row('Keep my order',order.stand.place.name,()=>{}),
          row('Cancel the other order','Order here instead',()=>{order=null;cart(s);})]);
        return;
      }
      const current=order,{no,item}=current,picks=[],waiting=cooking(place);
      if(waiting)picks.push(row('Wait at the window','I’ll call your number',()=>{}));
      else picks.push(row('Pay and pick up',price(item),()=>{
        if(order===current && buy(s,item))order=null;
      }));
      picks.push(row('Cancel order','No charge',()=>{if(order===current)order=null;}));
      menu(s,ticketNumber(no)+' · '+place.name,item.name+' · '+(waiting?'Still cooking':'Ready at the window'),
        picks,()=>current===order && cooking(place)===waiting);
      return;
    }
    const dishes=cartMenu(place).map(item=>row(item.name,price(item),()=>{
      if(!item.rice)return startOrder(s,item);
      menu(s,item.name,'White sauce? Hot sauce?',sauces.map(option=>
        row(option[1],option[2],()=>startOrder(s,item,option))));
    }));
    menu(s,place.name,'Open 24 hours · Pay at pickup',dishes);
  }
  function haggle(s,item){
    const key=s.place.id+'/'+item.sku;
    if(owns(item))return garment(s,item);
    let deal=deals.get(key);
    if(!deal){
      // A price floor per seller and SKU. Reopening the menu remembers
      // their counteroffer instead of rolling another random deal.
      const n=Number(s.place.id.split('-').pop())*5+Number(item.sku.slice(6))*3;
      deal={floor:Math.round(item.price*(.66+(n%7)*.032)),quote:item.price};
      deals.set(key,deal);
    }
    const offer=Math.round(item.price*.77),low=Math.round(item.price*.55);
    const accept=()=>garment(s,item,deal.quote);
    const finalBid=Math.min(offer,deal.quote-1);
    const bid=amount=>{
      const accepted=amount>=deal.floor;
      deal.last=amount;
      deal.quote=Math.min(deal.quote,accepted?amount:deal.floor+(amount<offer?2:0));
      deal.answer=accepted?'Deal. You’ve got a good eye.':
        (amount<offer?'For that? Maybe for the zipper. ':'Meet me halfway. ')+'I could do $'+deal.quote+'.';
      speech(s,deal.answer,'How about $'+amount+'?');
      haggle(s,item);
    };
    const choices=[row('Buy and wear','$'+deal.quote,accept,{color:item.color})];
    if(!deal.answer){
      choices.push(row('Make an offer','$'+offer,()=>bid(offer)),row('Start low','$'+low,()=>bid(low)));
    }else if(deal.last===low && finalBid>low && deal.quote>deal.floor){
      choices.push(row('One more offer','$'+finalBid,()=>bid(finalBid)));
    }
    choices.push(row('Keep looking','',()=>blanket(s)));
    menu(s,item.name,deal.answer||'It’s a copy. You’re paying for the look.',choices);
  }
  function blanket(s){
    const {place}=s;
    const pitches=['Monogram? Quilted? I’ve got both right here.','You like this colour? Look at it in the sun.',
      'Try the shades. You can keep the case.','Weekend bag? Fits under the seat.'];
    menu(s,place.name,pitches[place.style],blanketStock(place.style).map(item=>
      row(item.name,owns(item)?'Wear':price(item),()=>haggle(s,item),{color:item.color})));
  }

  function booth(s){
    if(pet)return;
    if(!ticket){
      menu(s,s.place.name,'Take a number. One ticket covers the whole visit.',[
        row('Pull a ticket','Free',()=>{
          const no=number();
          ticket={stand:s,no,ready:sim.elapsed+1.5};
          sim._say('Your ticket · '+ticketNumber(no));
        })]);
      return;
    }
    const {no,pass,ready}=ticket;
    if(sim.elapsed<ready){sim._say(ticketNumber(no)+' · Listen for your number.');return;}
    const label=ticketNumber(no)+' · '+s.place.name;
    const merch=item=>row(item.name,owns(item)?'Wear':price(item),()=>garment(s,item),{color:item.design.trimColour});
    menu(s,label,'He takes payment in scratches. I take dollars.',[
      row(pass?'Pet him again':'All you can pet',pass?'On the house':'$1',()=>visit(s,false)),
      row('Whole loaf of rye','$20',()=>buy(s,{name:'Loaf of rye',product:'meal-cart-rye',price:20,effect:'meal'})),
      row('Instant photo together','$10',()=>visit(s,true)),
      row('Pick a button','$20',()=>menu(s,'Buttons','Choose a design.',pugPins.map(merch))),
      merch(pugTee)
    ]);
  }

  function visit(s,snap){
    const p=sim.player;
    if(!ticket || pet || !here(s))return;
    const cost=snap?10:ticket.pass?0:1;
    if(cost && !paymentMethod(sim,cost)){sim._say('You need $'+cost+' for that.');return;}
    if(sim.shopping.held && !sim.shopping.basket && !sim.shopping.eating)sim.shopping.setHand(null);
    if(p.carry){sim._say('Free up a hand first.');return;}
    pet={stand:s,snap,at:sim.elapsed,start:null,cost,weight:0};
  }

  function guide(controls,dt,blocked){
    const p=sim.player,now=sim.elapsed;
    if(order){
      const {stand,ready,no}=order;
      if(now>ready+85 || distance(p,stand)>40 || sim.ending)order=null;
      else if(now>=ready && !order.called && here(stand)){
        order.called=true;
        const calls=['Right here, boss.', 'Watch the bottom, it’s hot!', 'Got you some extra napkins.', 'Enjoy it, my friend.'];
        speech(stand,ticketNumber(no)+'! Order up. '+calls[(no+stand.place.style)%4]);
      }
    }
    if(ticket){
      const {stand,no,ready}=ticket;
      if(distance(p,stand)>10 || sim.ending || sim.room || p.mode!=='walk'){ticket=null;pet=null;}
      else if(!ticket.called && now>=ready && here(stand)){
        ticket.called=true;
        const calls=['Come on over. He’s been waiting for you.', 'The little guy in the wagon is ready for you.',
          'Come say hi. He likes a scratch behind the ears.', 'Mind the pencil. There’s a good spot by the wagon.'];
        speech(stand,'Number '+no+'! '+calls[no%calls.length]);
      }
    }
    if(!pet)return;
    const {stand:s,at,snap,cost}=pet;
    if(!here(s) || blocked || p.carry || p.move || p.swing>0 || p.grounded===false ||
      controls.jump || Math.hypot(controls.moveX||0,controls.moveZ||0)>.18){pet=null;return;}
    // Walk around the front of the table using normal collision and braking.
    // A pass is sold only once the guest has actually reached the wagon.
    const side=(p.x-s.x)*s.tx+(p.z-s.z)*s.tz;
    const goal=marketPoint(s,.845,Math.abs(side-.845)>.34?1.15:.845);
    const gap=distance(goal,p);
    if(pet.start===null){
      if(now-at>5){pet=null;sim._say('Make some space by the wagon and try again.');return;}
      if(gap>.075){
        const pace=Math.min(.87/gap,2.65);
        controls.moveX=(goal.x-p.x)*pace;controls.moveZ=(goal.z-p.z)*pace;
        controls.run=controls.jog=false;
        return;
      }
      pet.start=now;
    }
    if(gap>.22){pet=null;return;}
    const face=Math.atan2(s.nx,s.nz)-(snap?.065:.027);
    const turn=face-p.angle;
    p.angle+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*11));
    const t=now-pet.start;
    pet.weight=Math.min(1,Math.max(0,(t-.15)*2.5),Math.max(0,(4.1-t)*2));
    if(t>.55 && !snap && cost && !ticket.pass){
      if(!buy(s,{name:'Pug petting pass',price:cost,effect:'gift'})){pet=null;return;}
      ticket.pass=true;
    }
    if(t>4.1)pet=null;
  }
  // Called after the live skeleton has posed, so the souvenir is a real
  // frame from this visit. A failed capture never consumes money.
  function shutter(){
    if(!pet?.snap || pet.fired || pet.start==null || sim.elapsed-pet.start<1.75)return;
    pet.fired=true;
    const {stand,cost}=pet;
    if(!ticket || !here(stand) || !paymentMethod(sim,cost))return;
    const deliver=photo(stand,ticket.no);
    if(!deliver){sim._say('The photo didn’t come out. No charge.');return;}
    if(buy(stand,{name:'Instant photo',price:cost,effect:'gift'})){
      deliver();
      sim._say('Photo saved to your phone · $10.');
    }
  }
  function hint(s){
    if(order?.stand.place.id===s.place.id)return ticketNumber(order.no)+' · '+
      (cooking(s.place)?'On the grill':'G · Pick up · '+price(order.item));
    if(s.kind==='pugbooth'){
      if(!ticket)return 'G · Take a number · '+s.place.name;
      if(pet)return pet.snap?'Look at the camera!':'Good boy!';
      return ticketNumber(ticket.no)+(ticket.called?' · G · '+s.place.name:' · Waiting');
    }
    return 'G · '+s.place.name;
  }
  function open(s){
    if(!here(s))return;
    if(s.kind==='halalcart')cart(s);
    if(s.kind==='canal')blanket(s);
    if(s.kind==='pugbooth')booth(s);
  }
  // The cook and the dish reference the same work surface and clock.
  // Keep the tray above the insert pans until it slides onto the ledge.
  function tray(place){
    if(order?.stand.place.id!==place.id || sim.elapsed<order.ready-1.68-(order.toppings.length===2?1:0))return;
    const t=Math.max(0,Math.min(1,(sim.elapsed-order.ready+.68)/.68));
    const pass=t*t*(3-2*t);
    const item=sim.elapsed<order.ready-.98?order.plain:order.item;
    return {item,x:-.041,y:1.116-.105*pass+.05*Math.sin(Math.PI*pass),z:.439+.335*pass};
  }
  function prepare(v,focus){
    if(v.stand.kind!=='halalcart')return;
    if(distance(focus,v)>18 || v.reaction || v.escape || v.downUntil>sim.elapsed){v.preparation=null;return;}
    const s=v.stand,now=sim.elapsed,active=cooking(s.place),platter=active && tray(s.place);
    const duration=active?order.ready-order.start:9.4,remain=active?order.ready-now:
      duration-(now+s.place.style*3.41)%duration;
    const w=v.preparation??={task:{clip:'idle'},station:'griddle',heading:v.heading};
    let x=-.436+.107*Math.sin((now+s.x)*1.478),z=.385,y=1.054;
    w.action=active?'scrape':remain<3.06?'tongs':'turn';
    w.dressing=null;
    if(platter){
      x=platter.x;z=platter.z;y=platter.y;
      w.action=remain<.68?'tray':order.toppings.length?'drizzle':'garnish';
      if(w.action==='drizzle'){
        const t=order.toppings.length+.68-remain,i=Math.max(0,Math.min(order.toppings.length-1,Math.floor(t)));
        w.dressing={tool:order.toppings[i],progress:t-i};
      }
    }
    w.duration=duration;w.task.time=remain;
    w.x=s.x+s.tx*x-s.nx*z;w.y=v.y-.247+y;w.z=s.z+s.tz*x-s.nz*z;
  }
  return {open,guide,hint,cooking,shutter,tray,prepare,
    get pet(){return pet;},
    get stroke(){return pet?.weight||0;},
    get ready(){return order && !cooking(order.stand.place)?order:null;}
  };
}
