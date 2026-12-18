import {booklet,openBooklet} from './shop-reading.js';
import {binding} from './library-covers.js';
import {bookIndex,chapterName,typeset} from './library-pages.js';

const memory=new Map();
const keyFor=entry=>'nyc.reader.'+entry.id+'.'+(entry.sha256??entry.revision);
function recall(key){
  if(memory.has(key))return memory.get(key);
  try{return JSON.parse(localStorage.getItem(key));}catch{return null;}
}
function remember(key,value){
  memory.set(key,value);
  try{localStorage.setItem(key,JSON.stringify(value));}catch{/* Guest session */}
}

const markup=`
<header class="lib-tools">
  <button data-lib="back">‹ &nbsp; Books</button>
  <span data-lib="title"></span>
  <button data-lib="contents" title="Contents (C)">Contents</button>
  <button data-lib="shrink" aria-label="Smaller text" title="Smaller text (−)">A−</button>
  <button data-lib="grow" aria-label="Larger text" title="Larger text (+)">A+</button>
  <button data-lib="light" title="Reading light (L)" aria-label="Night mode">☾</button>
  <button data-lib="desk" title="Toggle desk view (R)">Desk</button>
  <button data-lib="exit" title="Leave reader" aria-label="Close library">×</button>
</header>
<div class="lib-stage">
  <div data-lib="message" role="status">
    <span data-lib="status"></span> <button data-lib="retry" hidden>Retry</button>
  </div>
  <div data-lib="shelf" hidden>
    <div class="lib-mast"><small>New York &nbsp; ◆ &nbsp; Reading Room</small><h1 data-lib="branch"></h1></div>
    <div data-lib="bindings"></div>
    <div class="lib-note" data-lib="selection"></div>
  </div>
  <section data-lib="spread" hidden>
    <header><span data-lib="running"></span><span data-lib="byline"></span></header>
    <div data-lib="frame"><article class="lib-prose" data-lib="prose"></article></div>
    <footer><span data-lib="verso"></span><span data-lib="recto"></span></footer>
  </section>
  <section data-lib="toc" hidden>
    <h2 data-lib="heading"></h2>
    <div data-lib="chapters"></div>
    <small data-lib="credit"></small>
  </section>
</div>
<footer class="lib-nav">
  <button data-lib="prev" aria-label="Previous page">←</button>
  <div data-lib="place" aria-live="polite"></div>
  <button data-lib="next" aria-label="Next page">→</button>
</footer>`;

export function openReadingRoom(root,branch,view,exit,featured,single=false){
  root.innerHTML=markup;
  const el=Object.fromEntries([...root.querySelectorAll('[data-lib]')].map(n=>[n.dataset.lib,n]));
  const settings='nyc.reader.settings';
  const sizes=[16,18,20,23,26,30];
  let size=sizes.includes(recall(settings)?.size)?recall(settings).size:20;
  let night=recall(settings)?.night===true;
  let closed=false,request,entries,entry,book,index,layout,first,mark,percent,sheet,reading,drag;
  let mode='message',desk=false,selected=0;
  el.branch.textContent=branch;
  root.hidden=false;
  root.tabIndex=-1;
  const focus=node=>node?.focus({preventScroll:true});
  const buttons=()=>[...root.querySelectorAll('button:enabled')].filter(n=>n.getClientRects().length);
  const text=(node,value)=>node.textContent=value;
  function modeOf(name){
    root.dataset.mode=mode=name;
    for(const key of ['message','shelf','spread','toc'])el[key].hidden=key!==name;
    el.spread.inert=desk;
    root.classList.toggle('lib-desk',desk);
    el.desk.hidden=!view||name!=='spread';
    el.desk.title=view==='held'?'Toggle book in hands (R)':'Toggle desk view (R)';
    text(el.desk,desk?'Read':view==='held'?'Hold':'Desk');
    el.back.hidden=name==='shelf'||(!single&&name==='message'&&!entries);
    text(el.back,name==='toc'?'‹ Read':single?'‹ Back':'‹ Books');
    text(el.title,name==='shelf'||!entry?'':entry.title);
  }
  function preferences(){
    root.classList.toggle('lib-night',night);
    el.light.setAttribute('aria-pressed',night);
    text(el.light,night?'☀':'☾');
    el.shrink.disabled=size===sizes[0];
    el.grow.disabled=size===sizes.at(-1);
    el.prose.style.fontSize=size+'px';
  }

  async function load(edition){
    request?.abort();
    const own=request=new AbortController();
    entry=edition;
    modeOf('message');
    el.retry.hidden=true;
    text(el.status,entry?'Opening '+entry.title+'…':'Finding the collection…');
    focus(root);
    try{
      const id=entry?.id??'catalog';
      let data;
      if(entry?.section!=null)data=await openBooklet(entry);
      else{
        const response=await fetch('./assets/library/'+id+'.json',{signal:own.signal});
        if(!response.ok)throw Error('Book unavailable');
        data=await response.json();
      }
      if(own.signal.aborted)return;
      if(!entry){
        if(!data.editions?.length)throw Error('Empty catalog');
        entries=data.editions;
        const i=entries.findIndex(e=>e.id===featured);
        if(i>=0){
          selected=i;
          return load(entries[i]);
        }
        if(single)throw Error('Edition unavailable');
        shelf();
        return;
      }
      if(data.id!==id||!data.chapters?.length||(entry.chapters!=null&&data.chapters.length!==entry.chapters))throw Error('Wrong edition');
      book=data;
      index=bookIndex(book);
      const saved=recall(keyFor(entry));
      reading=view?{page:null,turn:0,held:view==='held'}:null;
      el.prose.lang=entry.language;
      text(el.running,entry.title);
      text(el.byline,entry.author);
      el.spread.setAttribute('aria-label',entry.title+' by '+entry.author);
      modeOf('spread');
      openAt(index.locate(saved),saved?.percent===100);
      focus(el.next);
    }catch{
      if(own.signal.aborted)return;
      modeOf('message');
      text(el.status,entry?'Couldn’t open this book.':'Couldn’t load the collection.');
      el.retry.hidden=false;
      el.retry.onclick=()=>load(entry);
      focus(el.retry);
    }
  }

  function choose(i){
    selected=i;
    const cover=el.bindings.children[i];
    if(!cover)return;
    cover.scrollIntoView({block:'nearest',inline:'nearest'});
    const e=entries[i];
    text(el.selection,e.title+'   ·   '+e.author+'   ·   '+e.words.toLocaleString('en-US')+' words');
  }
  function shelf(){
    if(single)return exit();
    request?.abort();
    desk=false;
    book=entry=index=layout=reading=sheet=null;
    el.prose.replaceChildren();
    el.chapters.replaceChildren();
    el.bindings.replaceChildren();
    modeOf('shelf');
    entries.forEach((edition,i)=>{
      const button=document.createElement('button');
      const progress=recall(keyFor(edition))?.percent;
      binding(button,edition,Number.isInteger(progress)?progress:null);
      button.onclick=()=>{selected=i;load(edition);};
      button.onfocus=()=>choose(i);
      button.onpointerenter=()=>choose(i);
      el.bindings.append(button);
    });
    focus(el.bindings.children[selected]);
    choose(selected);
  }

  function openAt(to,done=false){
    if(!layout||mark?.chapter!==to.chapter){
      layout=typeset(el.prose,book.chapters[to.chapter]);
      layout.measure();
    }
    const page=layout.spread(to.end?'end':to);
    mark=to.end?{chapter:to.chapter,...layout.anchor(page)}:to;
    first=page;
    save(done);
    display();
  }
  function save(done=false){
    percent=done?100:index.progress(mark);
    remember(keyFor(entry),{...mark,percent});
  }
  function reflow(){
    if(mode!=='spread'||!layout||!el.frame.clientHeight||!el.frame.clientWidth)return;
    layout.measure();
    first=layout.spread(mark);
    display();
  }
  function display(){
    const {pages,columns}=layout;
    const last=Math.min(pages,first+columns);
    const section=chapterName(book.chapters[mark.chapter]);
    layout.show(first);
    el.prev.disabled=!first&&!mark.chapter;
    const end=last===pages&&mark.chapter===book.chapters.length-1;
    text(el.next,end?'Finish':'→');
    el.next.setAttribute('aria-label',end?'Finish book':'Next page');
    if(document.activeElement===el.prev&&el.prev.disabled)focus(el.next);
    text(el.verso,first+1);
    text(el.recto,last>first+1?last:'');
    text(el.place,section+'  ·  '+(last===first+1?last:first+1+'–'+last)+' / '+pages+'  ·  '+percent+'%');
    if(reading){
      const id=[mark.chapter,first,columns,el.frame.clientHeight,el.frame.clientWidth,size].join('/');
      if(sheet!==id){
        sheet=id;
        reading.turn=0;
        reading.page={title:entry.title,section,number:first+1,plate:!first?layout.plate:null,
          left:layout.excerpt(first)||section,right:layout.excerpt(first+1)};
      }
    }
  }
  function turn(dir){
    if(mode!=='spread')return;
    const page=first+dir*layout.columns;
    if(page<0&&!mark.chapter)return;
    if(page>=layout.pages&&mark.chapter===book.chapters.length-1){
      save(true);shelf();return;
    }
    if(page>=layout.pages||page<0)openAt({chapter:mark.chapter+dir,block:0,offset:0,opening:true,end:dir<0});
    else{
      first=page;
      mark={chapter:mark.chapter,...layout.anchor(page)};
      save();
      display();
    }
    if(reading)reading.turn=dir;
    if(!desk&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      el.frame.animate([{opacity:.48,translate:dir*12+'px 0'},{opacity:1,translate:'0 0'}],{duration:175,easing:'ease-out'});
    }
  }
  function resume(){
    modeOf('spread');
    reflow();
    focus(el.next);
  }
  function contents(){
    desk=false;
    modeOf('toc');
    text(el.heading,entry.title);
    text(el.credit,entry.author+(entry.section!=null?'   ·   City chapbooks':'   ·   Text via Standard Ebooks'));
    el.chapters.replaceChildren();
    book.chapters.forEach((chapter,i)=>{
      const button=document.createElement('button');
      text(button,(chapter.part?chapter.part+'   ·   ':'')+chapterName(chapter));
      if(i===mark.chapter)button.setAttribute('aria-current','location');
      button.onclick=()=>{
        modeOf('spread');
        openAt({chapter:i,block:0,offset:0,opening:true});
        focus(el.next);
      };
      el.chapters.append(button);
    });
    const current=el.chapters.children[mark.chapter];
    focus(current);
    current.scrollIntoView({block:'center'});
  }
  function back(){
    if(mode==='toc')resume();
    else if(entries&&mode!=='shelf')shelf();
    else exit();
  }
  function resize(delta){
    size=sizes[sizes.indexOf(size)+delta]||size;
    preferences();
    remember(settings,{night,size});
    reflow();
  }
  el.exit.onclick=exit;
  el.back.onclick=back;
  el.contents.onclick=contents;
  el.shrink.onclick=()=>resize(-1);
  el.grow.onclick=()=>resize(1);
  el.light.onclick=()=>{night=!night;resize(0);};
  el.prev.onclick=()=>turn(-1);
  el.next.onclick=()=>turn(1);
  el.desk.onclick=()=>{desk=!desk;resume();};
  el.frame.onpointerdown=e=>{
    if(e.isPrimary&&e.button===0)drag={x:e.clientX,y:e.clientY,id:e.pointerId};
  };
  el.frame.onpointerup=e=>{
    if(e.pointerId!==drag?.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    drag=null;
    if(Math.abs(dx)>Math.max(40,1.35*Math.abs(dy)))turn(dx<0?1:-1);
  };
  el.frame.onpointercancel=()=>{drag=null;};
  function move(delta,all=false){
    const list=all?buttons():[...(mode==='shelf'?el.bindings:el.chapters).children];
    if(!list.length)return;
    const from=list.indexOf(document.activeElement);
    const node=list[from<0?0:(from+delta+list.length)%list.length];
    focus(node);
    node.scrollIntoView({block:'nearest'});
  }
  function handleKey(event){
    const key=event.key||event.code;
    if(event.ctrlKey||event.metaKey||event.altKey)return;
    event.preventDefault();
    if(key==='Tab')return move(event.shiftKey?-1:1,true);
    const h=key==='ArrowRight'?1:key==='ArrowLeft'?-1:0;
    const v=key==='ArrowDown'?1:key==='ArrowUp'?-1:0;
    if((h||v)&&mode==='shelf'){
      const n=getComputedStyle(el.bindings).gridTemplateColumns.split(' ').length;
      return move(h||v*n);
    }
    if((h||v)&&mode==='toc')return move(h||v);
    if(mode==='spread'&&v)return move(v,true);
    if(mode==='spread'&&(h||key==='PageUp'||key==='PageDown'))return turn(h||(key==='PageUp'?-1:1));
    if(event.repeat)return;
    if(key==='Escape'||key==='Backspace')return back();
    if(key==='Enter'||key===' '||key==='Space'){
      if(key!=='Enter'&&mode==='spread')return turn(event.shiftKey?-1:1);
      if(root.contains(document.activeElement)&&document.activeElement.tagName==='BUTTON')document.activeElement.click();
      return;
    }
    if(mode!=='spread')return;
    if(key==='+'||key==='=')resize(1);
    if(key==='-'||key==='_')resize(-1);
    if(key.toLowerCase()==='l')el.light.click();
    if(key.toLowerCase()==='c')contents();
    if(view&&key.toLowerCase()==='r')el.desk.click();
  }
  const observer=new ResizeObserver(reflow);
  observer.observe(el.frame);
  document.fonts.ready.then(()=>{if(!closed)reflow();});
  preferences();
  load(single?booklet(featured):null);
  return {
    handleKey,
    get reading(){return mode==='spread'?reading:null;},
    focus(){focus(mode==='shelf'?el.bindings.children[selected]:mode==='spread'?el.next:buttons()[0]||root);},
    close(){
      closed=true;
      request?.abort();
      observer.disconnect();
      root.hidden=true;
      root.replaceChildren();
    }
  };
}
