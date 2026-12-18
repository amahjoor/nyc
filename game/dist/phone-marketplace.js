import { formatMoney } from './money.js';
import { homePlan, finishesFor } from './home-plans.js';
import { dateLabel, leaseSummary } from './ownership.js';
import { openCabin } from './car-seats.js';
import { DESIGNS } from './property-market.js';

const perPage=5, money=formatMoney;
const miles=n=>Math.max(.01,n/1609.344).toFixed(1)+' mi';
const parking=h=>h.spaces?h.spaces+(h.spaces===1?' garage space':' garage spaces'):'Street parking';
const beds=h=>h.beds===0?'Studio':h.beds+' bed';
const squareFeet=h=>h.areaFt.toLocaleString('en-US')+' sq ft';
const mileage=c=>c.miles.toLocaleString('en-US')+' mi';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function floorDrawing(canvas,h,level){
  const ctx=canvas.getContext?.('2d');if(!ctx)return;
  const plan=homePlan(h,level),W=canvas.width,H=canvas.height;
  ctx.fillStyle='#e7e5d9';ctx.fillRect(0,0,W,H);
  const scale=Math.min((W-68)/plan.width,(H-36)/(plan.stairs?.end??plan.depth));
  ctx.save();ctx.translate(W/2,18);ctx.scale(scale,scale);
  const colors={living:'#c7cbb8',studio:'#c7cbb8',bed:'#d6c3ab',bath:'#bacbc6',kitchen:'#d5cdad',dining:'#d9cda9',study:'#cbd1c3',entry:'#e1dacc'};
  for(const r of plan.rooms){ctx.fillStyle=colors[r.kind]||'#ddd6c0';ctx.fillRect(r.left,r.front,r.right-r.left,r.back-r.front);}
  ctx.fillStyle='#b3ab94';for(const t of plan.things)if(t.kind==='model' && !t.y)ctx.fillRect(t.a-t.w/2,t.b-t.d/2,t.w,t.d);
  ctx.fillStyle='#414c47';for(const t of plan.walls)ctx.fillRect(t.a-t.w/2,t.b-t.d/2,Math.max(t.w,.12),Math.max(t.d,.12));
  ctx.lineWidth=.13;ctx.strokeStyle='#414c47';ctx.strokeRect(-plan.width/2,0,plan.width,plan.depth);
  if(plan.stairs){
    const {mid,lane,portal,gap,start,run,end,count}=plan.stairs;
    ctx.fillStyle='#cebea3';ctx.fillRect(mid-lane,plan.depth,lane*2,end-plan.depth);
    ctx.strokeRect(mid-lane,plan.depth,lane*2,end-plan.depth);
    ctx.fillStyle=colors.entry;ctx.fillRect(portal-gap/2,plan.depth-.11,gap,.22);
    ctx.fillStyle='#61513c';
    for(let i=0;i<=count;i++)ctx.fillRect(mid-lane,start+i*run/count,lane*2,.065);
    ctx.fillRect(mid-.06,start,.12,run);
  }
  ctx.fillStyle='#458083';ctx.fillRect(-plan.width/2+.22,-.09,plan.width-.44,.18);ctx.restore();
  ctx.fillStyle='#394843';ctx.font='600 14px sans-serif';ctx.textAlign='left';ctx.fillText('STREET',8,16);
  ctx.textAlign='right';ctx.fillText('FLOOR '+(h.floor+level),W-8,H-7);
}
export function createPhoneMarketplace({$,service,show,activate,close}) {
  let app='homes',tab='Rent',page=0,sort='Nearest',history=[],message='',cached='',level=0,destination=null,scope=null,loading=false,loadError='';
  let garageOnly=false,design='',designOptionsReady=false;
  const node=id=>$('phone-estate-'+id),current=()=>history.at(-1);
  function refresh(){cached='';show('estate');}
  function data(){return service?.catalog();}
  function open(next,id=null) {
    app=next;tab=app==='homes'?'Rent':'For sale';sort='Nearest';page=0;scope=null;level=0;destination=null;history=[];
    garageOnly=false;design='';node('design').value='';
    if(id)history.push({type:app==='homes'?(id.includes('-')?'home':'building'):'dealer',id});
    message='';node('search').value='';cached='';show('estate');
    if(!data() && !loading && service){
      loading=true;loadError='';
      service.load().then(()=>{loading=false;cached='';},()=>{loading=false;loadError='Listings could not load.';cached='';});
    }
  }
  function go(type,id){history.push({type,id});level=0;destination=null;message='';refresh();}
  function back(){
    if(!history.length){show('home',true);return;}
    history.pop();message='';destination=null;level=0;cached='';show('estate',true);
  }
  function button(label,act,options={}) {
    const b=document.createElement('button');b.type='button';b.className=options.className||'estate-action';
    if(options.aria)b.setAttribute('aria-label',options.aria);
    if(options.selected!=null)b.setAttribute('aria-pressed',String(options.selected));
    const name=document.createElement('b');name.textContent=label;b.append(name);
    if(options.price){const price=document.createElement('strong');price.textContent=options.price;b.append(price);}
    if(options.note){const n=document.createElement('small');n.textContent=options.note;b.append(n);}
    b.addEventListener('click',e=>activate(b,e,act));
    return b;
  }
  function add(where,label,act,opts){node(where).append(button(label,act,opts));}
  function fact(label,value){
    const line=document.createElement('div'),k=document.createElement('dt'),v=document.createElement('dd');
    k.textContent=label;v.textContent=value;line.append(k,v);node('facts').append(line);
  }
  function headline(kicker,title,price=''){
    node('kicker').textContent=kicker;node('heading').textContent=title;node('price').textContent=price;
  }
  function result(err,done){
    if(err){message=err;cached='';render();return;}
    history.pop();message=done;refresh();
  }
  function locate(item){close();service.directions(item);}
  function gallery(h,c){
    const el=node('preview');el.hidden=false;el.setAttribute('aria-label',h?'Floor plan for '+h.name:c.name+' in the offered paint color');
    if(h)floorDrawing(el,h,level);else service.portrait(c,el);
  }
  function list(catalog,keys,now){
    const housing=app==='homes',mine=tab==='My homes'||tab==='My cars',isDealers=tab==='Dealers';
    const tabs=housing?['Rent','Buy','My homes']:['For sale','Dealers','My cars'];
    const query=node('search').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches=text=>query.every(term=>text.toLowerCase().includes(term));
    const ranged=item=>dist(item,now);
    let rows=[];
    if(housing){
      rows=catalog.housing.homes.filter(h=>(mine?keys.homes.has(h.id):h.offer===tab.toLowerCase()&&!keys.homes.has(h.id)) &&
        (!garageOnly || h.spaces>0) && (!design || (design==='houses'?h.whole:design==='multi'?h.stories>1:h.design===design)) &&
        matches([h.name,h.area,h.borough,h.zip,h.label,h.whole?'house '+h.stories+'-story':'apartment',beds(h),parking(h),'floor '+h.floor].join(' ')))
        .map(h=>{
          const value=h.offer==='rent'?(keys.homes.get(h.id)?.rent??h.rent):h.price;
          return {type:'home',id:h.id,name:h.name,note:[h.area,h.label,h.stories>1?h.stories+' floors':'',beds(h),h.spaces?'Garage':''].filter(Boolean).join(' · '),
            price:money(value)+(h.offer==='rent'?'/mo':''),value,distance:ranged(h)};
        });
    }else if(isDealers){
      rows=catalog.auto.dealers.filter(d=>matches(d.name+' '+d.address+' '+d.borough)).map(d=>({type:'dealer',id:d.id,name:d.name,
        note:d.address||d.borough,price:miles(ranged(d)),distance:ranged(d),value:0}));
    }else{
      // Sort dealers once by position, then reuse the distance for all of their stock.
      const ranges=new Map(catalog.auto.dealers.map(d=>[d.id,ranged(d)]));
      const cars=mine?keys.cars.values():scope?(catalog.auto.inventory.get(scope)||[]):catalog.auto.offers.values();
      for(const c of cars){
        const dealer=catalog.auto.byId.get(c.dealer);
        const roof=openCabin(c.make,c.model,c.shape);
        const style=roof?(roof==='roadster'?'convertible roadster':'convertible cabriolet'):'';
        if(!mine && keys.cars.has(c.id) || !matches([c.name,c.shape,style,c.factoryNew?'new':'used pre-owned',dealer?.name,dealer?.borough].join(' ')))continue;
        rows.push({type:'car',id:c.id,name:c.name,note:(mine?carLocation(c,catalog):mileage(c)+' · '+(dealer?.name||'Dealer')),
          price:mine?'':money(c.price),value:c.price,distance:ranges.get(c.dealer)??Infinity});
      }
    }
    rows.sort((a,b)=>(sort==='Price ↑'?a.value-b.value:sort==='Price ↓'?b.value-a.value:a.distance-b.distance)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
    const pages=Math.max(1,Math.ceil(rows.length/perPage));page=Math.min(page,pages-1);
    headline(housing?'RESIDENTIAL':'VEHICLE MARKET',scope?catalog.auto.byId.get(scope)?.name:mine?(housing?'Your homes':'Your cars'):housing?'Find a home':isDealers?'Dealerships':'Find a car');
    node('filters').hidden=false;node('search').placeholder=housing?'Address, area, design, garage…':isDealers?'Dealer or borough…':'Make, model, year, dealer…';
    node('home-options').hidden=!housing;
    if(housing){
      if(!designOptionsReady){
        const choices=[['','All designs'],['houses','All houses'],['multi','Multiple floors'],...Object.entries(DESIGNS).map(([id,[name]])=>[id,name]).sort((a,b)=>a[1].localeCompare(b[1]))];
        for(const [value,name] of choices){const option=document.createElement('option');option.value=value;option.textContent=name;node('design').append(option);}
        designOptionsReady=true;
      }
      node('design').value=design;node('garage').setAttribute('aria-pressed',String(garageOnly));
    }
    for(const t of tabs)add('tabs',t,()=>{tab=t;page=0;scope=null;message='';refresh();},{className:'estate-tab',selected:tab===t});
    node('count').textContent=rows.length.toLocaleString('en-US')+(housing?' homes':isDealers?' dealerships':' cars');
    node('sort').hidden=isDealers;node('sort').textContent=sort;
    for(const row of rows.slice(page*perPage,page*perPage+perPage))add('items',row.name,()=>go(row.type,row.id),{className:'estate-row',note:row.note,price:row.price});
    if(!rows.length)node('status').textContent=mine && !(query.length||garageOnly||design)?(housing?'Homes you buy or rent appear here.':'Cars you purchase appear here.'):'No matching listings.';
    node('pager').hidden=pages<=1;node('prev').disabled=page===0;node('next').disabled=page===pages-1;
    node('page').textContent=(page+1)+' / '+pages;
  }
  function carLocation(car,catalog){
    const t=car.parkingTicket;
    if(car.location==='street' && t)return (t.name||'Public parking')+(t.bay?' · Bay '+t.bay:t.level?' · P'+(t.level+1):'');
    if(car.location==='street')return 'Parked or driving in the city';
    if(car.location==='dealer')return 'Pickup · '+(catalog.auto.byId.get(car.dealer)?.name||'Dealership');
    return 'Garage · '+(catalog.housing.byId.get(car.location)?.name||'Residence');
  }
  function homeDetails(h,keys,step) {
    const lease=keys.statement(h.id),mine=keys.homes.has(h.id),rent=h.offer==='rent';
    headline(h.area+' · '+h.borough,h.name,rent?money(lease?.rent??h.rent)+' / month':money(h.price));
    if(step==='sign'){
      fact(rent?'First month':'Purchase price',money(rent?h.rent:h.price));if(rent)fact('Refundable deposit',money(h.rent));
      fact('Due today',money(rent?h.rent*2:h.price));
      if(rent)fact('Monthly billing','Same date each game month');
      // The open house is staged. The home itself comes with a bed, a lamp and room for the player's own things.
      fact('Furniture','Unfurnished · furnish it from G at home');
      add('actions',rent?'Sign lease · '+money(h.rent*2):'Buy home · '+money(h.price),()=>result(keys.acquire(h,h.offer),rent?'Lease signed. Your keys are ready.':'Purchase complete. Your keys are ready.'),{className:'estate-primary'});
      return;
    }
    if(step==='end'){
      const net=lease.deposit-lease.owed;
      fact('Deposit held',money(lease.deposit));fact('Unpaid rent',money(lease.owed));fact(net>=0?'Refund to checking':'Balance due',money(Math.abs(net)));
      fact('Garage','Stored cars return to their dealers for pickup.');
      fact('Furniture','Goes to your storage for the next home.');
      add('actions','End lease and return keys',()=>result(service.endLease(h),'Lease ended.'),{className:'estate-primary'});return;
    }
    gallery(h);fact('Design',h.label+' · '+finishesFor(h)[0]);fact('Space',beds(h)+' · '+squareFeet(h));
    fact('Building','Built '+h.year+' · '+(h.stories>1?h.stories+'-story home':'Floor '+h.floor+' of '+h.floors));fact('Parking',parking(h));
    if(level+1<h.stories)add('actions','Floor plan ↑ · '+(h.floor+level+1),()=>{level++;refresh();});
    if(level>0)add('actions','Floor plan ↓ · '+(h.floor+level-1),()=>{level--;refresh();});
    if(!mine && rent){fact('At signing',money(h.rent*2)+' incl. deposit');}
    if(!mine)add('actions',rent?'Review lease':'Review purchase',()=>go('sign',h.id),{className:'estate-primary'});
    if(lease){
      fact('Lease',leaseSummary(lease));fact('Monthly due',dateLabel(lease.next));fact('Deposit held',money(lease.deposit));
      if(lease.months)add('actions','Pay rent · '+money(lease.owed),()=>{const err=keys.payRent(h.id);message=err||'Rent paid.';refresh();});
      add('actions','Autopay '+(lease.autopay?'on':'off'),()=>{keys.toggleAutopay(h.id);refresh();});
    }
    add('actions',mine?'Visit residence':'Tour open house',()=>service.visit(h));
    if(mine && h.spaces)add('actions','Visit garage',()=>service.visit(h,false,true));
    add('actions','Directions to entrance',()=>locate(h));
    if(lease)add('actions','Review move-out',()=>go('end',h.id));
  }
  function carDetails(c,catalog,keys,step) {
    const mine=keys.cars.has(c.id),dealer=catalog.auto.byId.get(c.dealer);
    headline(dealer?.borough||'Vehicle title',c.name,money(c.price));
    if(step==='orderCar'){
      fact('Total purchase price',money(c.price));
      add('actions','Dealership pickup',()=>{destination=null;refresh();},{selected:!destination,note:dealer?.name});
      for(const h of catalog.housing.homes.filter(h=>!keys.garageError(h)))
        add('actions','Deliver to '+h.name,()=>{destination=h;refresh();},{selected:destination?.id===h.id});
      add('actions','Buy car · '+money(c.price),()=>result(keys.buyCar(c,destination),destination?'Delivered to your garage.':'Title issued. Your car is ready for pickup.'),{className:'estate-primary'});return;
    }
    if(step==='recover'){
      const fee=c.destroyed?650:125;fact('Return to',dealer?.name||'Selling dealer');fact('Recovery charge',money(fee));
      add('actions','Confirm recovery · '+money(fee),()=>result(keys.recover(c.id),'Car returned to the dealership.'),{className:'estate-primary'});return;
    }
    const roof=openCabin(c.make,c.model,c.shape);
    gallery(null,c);fact('Condition at sale',c.factoryNew?'New':'Pre-owned');fact('Body',roof?(roof==='roadster'?'Roadster · 2 seats':'Convertible · 4 seats'):c.shape);fact('Odometer at sale',mileage(c));fact('Dealership',dealer?.name||'Local dealer');
    if(mine){
      fact('Location',carLocation(c,catalog));
      if(c.location==='street'){
        add('actions','Locate car',()=>locate(c));add('actions','Tow to dealership',()=>go('recover',c.id));
      }else if(c.location==='dealer' && dealer)add('actions','Visit dealer for pickup',()=>service.visit(dealer,true));
      else if(catalog.housing.byId.has(c.location))add('actions','Visit home garage',()=>service.visit(catalog.housing.byId.get(c.location),false,true));
    }else add('actions','Review purchase',()=>go('orderCar',c.id),{className:'estate-primary'});
    if(dealer)add('actions','Dealership details',()=>go('dealer',dealer.id));
  }
  function render() {
    const catalog=data(),keys=service?.keys,now=service?.position()||{x:0,z:0},cur=current(),billDay=service?.day();
    const sig=[app,tab,page,sort,garageOnly,design,cur?.type,cur?.id,node('search').value,keys?.revision,billDay,scope,level,destination?.id,message,!!catalog,loadError,cur?0:Math.round(now.x/50),cur?0:Math.round(now.z/50)].join('|');
    if(sig===cached)return;cached=sig;
    for(const key of ['tabs','items','actions','facts'])node(key).replaceChildren();
    node('preview').hidden=true;node('pager').hidden=true;node('filters').hidden=true;node('status').textContent=message;
    if(!catalog){headline('',app==='homes'?'Homes':'Autos');node('status').textContent=loadError||'Loading listings…';if(loadError)add('actions','Retry',()=>open(app));return;}
    if(!cur){list(catalog,keys,now);return;}
    if(cur.type==='building'){
      const b=catalog.housing.buildings.find(b=>b.id===cur.id);if(!b)return;
      headline(b.area+' · '+b.borough,b.address);
      for(const h of b.homes)add('items',h.unit?'Unit '+h.unit:h.label,()=>go('home',h.id),{className:'estate-row',
        note:[h.label,beds(h),parking(h)].join(' · '),price:keys.homes.has(h.id)?'Your home':h.offer==='rent'?money(h.rent)+'/mo':money(h.price)});
      add('actions','Directions to entrance',()=>locate(b));
    }else if(['home','sign','end'].includes(cur.type)){
      const h=catalog.housing.byId.get(cur.id);if(h)homeDetails(h,keys,cur.type);
    }else if(cur.type==='dealer'){
      const d=catalog.auto.byId.get(cur.id);if(!d)return;
      headline(d.borough,d.name);fact('Available',catalog.auto.inventory.get(d.id).filter(c=>!keys.cars.has(c.id)).length+' vehicles');
      if(d.address)fact('Address',d.address);
      if(d.licenseType)fact('Sales',d.licenseType==='DLN'?'New and pre-owned':'Pre-owned');
      add('actions','Browse this dealership',()=>{history=[];scope=d.id;tab='For sale';page=0;node('search').value='';refresh();},{className:'estate-primary'});
      add('actions','Visit showroom',()=>service.visit(d,true));add('actions','Directions',()=>locate(d));
    }else{
      const c=keys.cars.get(cur.id)||catalog.auto.offers.get(cur.id);if(c)carDetails(c,catalog,keys,cur.type);
    }
    add('actions',cur.type==='end'||cur.type==='sign'||cur.type==='orderCar'||cur.type==='recover'?'Cancel':'Back',back);
  }
  node('search').addEventListener('input',()=>{page=0;cached='';render();});
  node('design').addEventListener('change',()=>{design=node('design').value;page=0;cached='';render();});
  node('garage').addEventListener('click',e=>activate(node('garage'),e,()=>{garageOnly=!garageOnly;page=0;refresh();}));
  for(const [id,act] of [['prev',()=>page--],['next',()=>page++],['sort',()=>{sort=sort==='Nearest'?'Price ↑':sort==='Price ↑'?'Price ↓':'Nearest';page=0;}]])
    node(id).addEventListener('click',e=>activate(node(id),e,()=>{act();refresh();}));
  return {open,back,render,get nested(){return history.length>0;},get app(){return app;},get title(){return app==='homes'?'Homes':'Autos';}};
}
