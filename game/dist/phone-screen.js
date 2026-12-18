// Only the local phone goes through here. Rasterize the visible glass,
// never the surrounding world or the user's desktop. No serialization
// crosses the wire. Other clients get a small, validated app number.
const sheets=new Map();

function imageFrom(src){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(Error('Unreadable phone image'));
    image.src=src;
  });
}

// Limit embedded art to the resolution at which a handheld can show it.
// In particular, don't re-encode the full gallery or the SoHo street photo.
function thumbnail(node,width=324){
  const w=node.naturalWidth||node.width,h=node.naturalHeight||node.height;
  if(!w || !h || node.complete===false)return '';
  const scale=Math.min(1,width/w,540/h);
  const c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
  try{
    c.getContext('2d').drawImage(node,0,0,c.width,c.height);
    return c.toDataURL(w*h>70000?'image/webp':'image/png',.9);
  }catch{return '';}
}

// Use the app's actual CSS, including pseudo-elements, icons and the
// current media queries. Resolve only bundled assets used on this screen.
async function styles(ui,screen){
  const sheet=Array.from(ui.ownerDocument.styleSheets).find(s=>s.href?.split('?')[0].endsWith('/phone.css'));
  if(!sheet)return '';
  const theme=screen==='wallpaper'?'all':screen==='home'?ui.dataset.wallpaper:'';
  const key=[sheet.href,theme,innerWidth,innerHeight].join('/');
  if(sheets.has(key))return sheets.get(key);
  const css=Array.from(sheet.cssRules,r=>{
    if(r.media)return matchMedia(r.conditionText).matches?Array.from(r.cssRules,c=>c.cssText).join('\n'):'';
    return r.selectorText?r.cssText:'';
  }).join('\n').replace(/:focus-visible/g,'[data-key-focus]').replace(/:focus\b/g,'[data-phone-focus]');
  const urls=new Map();
  // Custom properties can retain single quotes and relative paths.
  const source=/url\((['"]?)([^()]+?)\1\)/g;
  for(const [,,file] of css.matchAll(source)){
    if(file.startsWith('data:') || urls.has(file))continue;
    const url=new URL(file,sheet.href);
    const id=file.includes('72-greene')?'soho':file.split('/').pop().split('.')[0].split('-seated')[0].replace('-standing','');
    const bundled=url.origin===location.origin && /\/(vendor\/iui\/|assets\/(phone\/|references\/72-greene\.jpg$))/.test(url.pathname);
    urls.set(file,'');
    if(!bundled || !(file.includes('/iui/')||theme==='all'||theme===id))continue;
    if(id==='charles'&&ui.querySelector('#phone-wall-charles')?.hidden)continue;
    urls.set(file,imageFrom(url.href).then(img=>thumbnail(img)).catch(()=>''));
  }
  await Promise.all([...urls].map(async([file,value])=>urls.set(file,await value)));
  const inline=css.replace(source,(all,quote,file)=>!urls.has(file)?all:urls.get(file)?'url("'+urls.get(file)+'")':'none');
  if(sheets.size>5)sheets.clear();
  sheets.set(key,inline);
  return inline;
}

// Resolve offsets in the untransformed glass. On first open the handset
// and app panels slide in, but their internal layout is already final.
function locationOnGlass(node,glass){
  let x=0,y=0;
  for(let parent=node;parent && parent!==glass;parent=parent.offsetParent){
    x+=parent.offsetLeft+parent.clientLeft;y+=parent.offsetTop+parent.clientTop;
  }
  for(let parent=node.parentElement;parent && parent!==glass;parent=parent.parentElement){
    x-=parent.scrollLeft;y-=parent.scrollTop;
  }
  return {x:x+glass.clientLeft,y:y+glass.clientTop,w:node.clientWidth,h:node.clientHeight};
}

function lens(node,glass){
  const area=locationOnGlass(node,glass),page=node.closest('.phone-screen');
  const camera=node.id==='phone-lens';
  return {...area,node,camera,mirror:camera && node.dataset.facing==='selfie',
    clip:page && locationOnGlass(page,glass),radius:parseFloat(getComputedStyle(node).borderRadius)||0};
}

function blit(c,{node,camera,mirror,clip,radius,x,y,w,h}){
  if(!node.width || !node.height)return;
  c.save();
  if(clip){
    c.beginPath();c.rect(clip.x,clip.y,clip.w,clip.h);c.clip();
  }
  c.beginPath();c.roundRect(x,y,w,h,radius);c.clip();
  c.translate(x+w/2,y+h/2);
  if(mirror)c.scale(-1,1);
  if(camera){
    const scale=Math.max(w/node.width,h/node.height);
    w=scale*node.width;h=scale*node.height;
  }
  c.drawImage(node,-w/2,-h/2,w,h);
  c.restore();
}

function present(context,staging,frame){
  const {width,height,sources,paper}=frame;
  context.save();context.scale(staging.width/width,staging.height/height);
  context.fillStyle=paper||'#15171a';context.fillRect(0,0,width,height);
  // On the map and ride screens, the pins and controls sit over the
  // moving canvas. Charts and the camera sit over an opaque app panel.
  if(paper)for(const source of sources)blit(context,source);
  context.drawImage(staging,0,0,width,height);
  if(!paper)for(const source of sources)blit(context,source);
  context.restore();
}

function copyGlass(ui,glass,css){
  // Detached document keeps clones inert. Copy one active app, avoiding
  // stale values and unloaded assets from the other app panels.
  const doc=document.implementation.createHTMLDocument('');
  const width=glass.offsetWidth,height=glass.offsetHeight;
  if(!width || !height)return;
  const frame=doc.importNode(ui,false);
  frame.removeAttribute('style');
  // The start-up animation remains flagged for the entire first session.
  // Its first frame would obscure every subsequent app in a still image.
  frame.removeAttribute('data-boot');
  const style=doc.createElement('style');
  style.textContent=`
    * {box-sizing:border-box}
    button,input {font:inherit;color:inherit}
    ${css}
    #phone {position:relative;inset:auto;padding:0;margin:0;border:0;transform:none;opacity:1;
      width:${width}px;height:${height}px;border-radius:0;box-shadow:none}
    #phone::before,#phone::after {display:none}
    #phone *,#phone *::before,#phone *::after {transition:none!important;animation:none!important}
  `;
  const sources=[];
  let paper=null;
  frame.append(style);
  function copy(node){
    if(node.nodeType===3)return doc.createTextNode(node.nodeValue);
    if(node.nodeType!==1 || node.hidden || /^(SCRIPT|IFRAME|VIDEO|AUDIO|SOURCE|LINK|OBJECT)$/.test(node.tagName))return;
    const clone=doc.importNode(node,false);
    if(node===document.activeElement){
      clone.setAttribute('data-phone-focus','');
      if(node.matches(':focus-visible'))clone.setAttribute('data-key-focus','');
    }
    if(node.tagName==='IMG'){
      clone.removeAttribute('srcset');clone.removeAttribute('src');
      if(node.offsetWidth && node.offsetHeight){
        const src=thumbnail(node,Math.max(48,node.offsetWidth));
        if(src)clone.setAttribute('src',src);
      }
    }
    if(node.tagName==='CANVAS' && node.offsetWidth && node.offsetHeight){
      sources.push(lens(node,glass));
      // The map uses viewport units. Size it against the game viewport.
      clone.style.width=node.offsetWidth+'px';
      clone.style.height=node.offsetHeight+'px';
      if(node.id==='phone-map-preview'||node.id==='phone-ride-map'){
        paper=getComputedStyle(node).getPropertyValue('--map-paper').trim()||
          (ui.dataset.dark==='true'?'#1f2a32':'#edf0f1');
      }
    }
    if(node.tagName==='INPUT'){
      clone.setAttribute('value',node.type==='password'?'':node.value);
      clone.toggleAttribute('checked',node.checked);
    }
    if(node.tagName==='OPTION')clone.toggleAttribute('selected',node.selected);
    if(node.tagName==='TEXTAREA')clone.textContent=node.value;
    else for(const child of node.childNodes){
      const other=copy(child);
      if(!other)continue;
      // Static documents start at the top of a scroll view. Preserve
      // the original clip while translating the contents inside it.
      if(other.style && (node.scrollTop||node.scrollLeft)){
        other.style.translate=-node.scrollLeft+'px '+(-node.scrollTop)+'px';
      }
      clone.append(other);
    }
    return clone;
  }
  frame.append(copy(glass));
  if(paper)style.textContent+=' #phone,#phone :is(.phone-glass,.phone-screen,.maps-explore,#map-touch,.ride-map,canvas){background:transparent!important}';
  const html=new XMLSerializer().serializeToString(frame);
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${html}</foreignObject></svg>`;
  return {svg,width,height,sources,paper};
}

// Bound refresh work even if a stock ticker, scroll gesture or camera is
// changing every frame. At most one decode runs per active handset.
export function localScreen(ui,context,upload){
  if(!globalThis.MutationObserver || !globalThis.XMLSerializer)return;
  const glass=ui?.querySelector?.('.phone-glass');
  if(!glass?.ownerDocument)return;
  let dirty=true,busy=false,closed=false,failed=false,screen='',revision=0,next=0,frame=null;
  const mark=()=>{dirty=true;};
  const observer=new MutationObserver(mark);
  observer.observe(glass,{subtree:true,childList:true,characterData:true,attributes:true});
  observer.observe(ui,{attributes:true,attributeFilter:['data-app','data-wallpaper','data-dark','data-large-text','data-boot']});
  const events=['scroll','input','change','load','focusin','focusout'];
  for(const event of events)glass.addEventListener(event,mark,true);
  window.addEventListener('resize',mark);
  const staging=document.createElement('canvas');
  staging.width=context.canvas.width;staging.height=context.canvas.height;
  const ctx=staging.getContext('2d',{willReadFrequently:true});
  const snapshot=async tag=>{
    busy=true;dirty=false;
    try{
      const css=await styles(ui,screen);
      if(closed || tag!==revision || ui.hidden)return;
      if(!css || !ctx){failed=true;return;}
      const result=copyGlass(ui,glass,css);
      if(!result)return;
      const {svg}=result;
      if(frame?.svg===svg){
        frame=result;
        if(frame.sources.length){present(context,staging,frame);upload();}
        return;
      }
      const image=await imageFrom('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));
      if(closed || tag!==revision || ui.hidden)return;
      ctx.clearRect(0,0,staging.width,staging.height);
      ctx.drawImage(image,0,0,staging.width,staging.height);
      // Some WebViews restrict SVG with HTML content. Verify it can be
      // read before it can taint the WebGL texture, then fall back safely.
      if(!ctx.getImageData(staging.width>>1,4,1,1).data[3])throw Error('Empty raster');
      frame=result;present(context,staging,frame);upload();
    }catch{if(tag===revision)failed=true;}
    finally{busy=false;}
  };
  return {
    update(name,now){
      if(closed || failed)return false;
      if(name!==screen){screen=name;dirty=true;frame=null;revision++;next=0;}
      const live=name==='camera'||name==='maps'||name==='rides';
      if(!busy && (dirty||live) && now>=next){
        next=now+(name==='camera'?.075:live?.16:.14);
        if(dirty||!frame)snapshot(revision);
        else if(frame.sources.length){present(context,staging,frame);upload();}
      }
      return true;
    },
    close(){
      closed=true;frame=null;
      observer.disconnect();
      window.removeEventListener('resize',mark);
      for(const event of events)glass.removeEventListener(event,mark,true);
    }
  };
}
