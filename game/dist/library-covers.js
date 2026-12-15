// Original cloth bindings. Only these in-house line drawings are parsed
// as SVG. The actual title and author are separate, accessible text.
const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const path=d=>'<path d="'+d+'"/>';
const disk=(x,y,r,fill='none')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>';
const ray=(n,x,y,h,arc=360)=>repeat(n,i=>'<path transform="rotate('+(i*arc/n)+' '+x+' '+y+')" d="M'+x+' '+y+'v-'+h+'"/>');
const gold='currentColor',cloth='var(--cloth)',tint='var(--tint)';
const plates={
  washington:['#773627','#f9d59a','#d98758',()=>
    disk(60,43,35,tint)+
    '<g fill="'+cloth+'">'+path('M26 79V18H94V79H79V54A19 19 0 1 0 41 54V79Z')+
    path('M23 18V14H97V18ZM24 26H96V30H24Z M23 76H43V81H23Z M77 76H97V81H77Z')+'</g>'+
    path('M41 16L60 8L79 16 M44 21H76 M33 33V72 M87 33V72 M9 81H111 M16 85H104 M38 89H82')+
    repeat(2,i=>'<g transform="translate('+(i?120:0)+' 0) scale('+(i?-1:1)+' 1)">'+
      path('M15 79V41M15 60L4 48M15 51L23 38M15 71L23 61M15 55L9 35')+disk(14,41,10)+'</g>')],
  gatsby:['#113d41','#ffe09b','#26998d',()=>
    '<g opacity=".62">'+ray(48,60,47,44)+'</g>'+disk(60,47,32,cloth)+disk(60,47,26,tint)+disk(60,47,19)+
    '<g fill="'+cloth+'">'+path('M5 73V54H12V47H21V64H25V51H30V37H38V54H45V46H50V36H54V25H58L60 8L62 25H66V36H70V51H75V43H79V33H86V60H93V45H100V53H111V73Z')+'</g>'+
    path('M60 29V68M56 40V57M64 40V57M15 77H105 M25 81H95 M38 85H82')+disk(104,65,2.3,'#a0ffcc')],
  innocence:['#713245','#f8dca3','#bf5b56',()=>
    disk(60,44,39)+disk(60,44,34)+
    '<g transform="translate(60 78)">'+repeat(11,i=>'<g transform="rotate('+(i*13-65)+')">'+
      '<path fill="'+(i%2?tint:cloth)+'" d="M0 0L-7.8 -60Q0 -73 7.8 -60Z"/>'+
      path('M0 0V-44L-3 -52L0 -59L3 -52L0 -44')+'</g>')+'</g>'+disk(60,78,4,cloth)+path('M60 82L50 92M60 82L55 93')],
  time:['#203453','#fadaaa','#50849b',()=>
    disk(60,47,40)+disk(60,47,37)+ray(12,60,47,37)+disk(60,47,31,cloth)+
    '<ellipse cx="60" cy="47" rx="54" ry="15" transform="rotate(-29 60 47)"/>'+
    '<ellipse cx="60" cy="47" rx="14" ry="33" transform="rotate(46 60 47)"/>'+
    disk(60,47,12,tint)+path('M36 28L60 47L73 27')+disk(60,47,3,gold)+disk(99,23,4,gold)+disk(26,69,4,cloth)+
    path('M51 5H69 M51 89H69 M13 18H23M18 13V23 M95 76H107M101 70V82')],
  alice:['#205260','#fff0c0','#e59965',()=>
    '<g fill="'+tint+'">'+path('M39 67V31A21 21 0 1 1 81 31V67Z')+'</g>'+
    '<g fill="'+cloth+'">'+path('M44 67V31A16 16 0 1 1 76 31V67Z')+'</g>'+
    disk(60,36,6,gold)+path('M60 42V52 M58 52H62 M31 6V67 M89 6V67 M22 29L27 37L22 45L17 37Z M98 29L103 37L98 45L93 37Z')+
    '<g fill="'+gold+'" stroke="none">'+repeat(4,i=>repeat(8,j=>{
      if((i+j)%2)return '';
      const x=60+(j-4)*(6+i*2),y=67+i*6;
      return path('M'+x+' '+y+'h'+(6+i*2)+'l'+(j-3)*2+' 6h-'+(8+i*2)+'Z');
    }))+'</g>'+path('M5 67H115M5 91H115')],
  jekyll:['#302c42','#ffddad','#b15c52',()=>
    disk(60,47,41)+disk(60,47,38)+
    '<path fill="'+tint+'" d="M60 9A38 38 0 0 0 60 85Z"/>'+
    disk(77,29,10,gold)+
    '<g fill="'+cloth+'">'+path('M13 79V50L21 39L29 50V62H35V54H43V35L57 23L71 35V47L87 36L99 50V66H105V79Z')+'</g>'+
    path('M9 79H111 M57 23V79 M43 47H71 M71 47V79 M49 35V41 M64 35V41 M85 52V58 M64 53V62 M49 53V62 M85 65V72 M21 55V65 M60 7V86')+
    path('M72 36V17H77V43 M78 13Q70 4 81 4T98 11')],
  holmes:['#394833','#ffe3a8','#a67841',()=>
    '<g opacity=".63">'+path('M9 58L63 4M13 70L81 2M35 89L106 18M51 90L110 31M77 83L109 51M16 29L71 84M38 8L109 79M56 4L109 57M15 53L52 90M31 15L92 76')+'</g>'+
    '<g fill="'+tint+'">'+path('M69 56L103 82L95 91L64 61Z')+'</g>'+
    disk(50,38,31,cloth)+disk(50,38,26)+
    path('M31 45L56 20L68 32V48H31Z M38 39V51 M55 23V48M61 33V38 M61 41V45 M45 39V43M29 52H68 M75 61L69 67M79 64L73 70')+disk(38,28,4,tint)],
  douglass:['#643c26','#ffe1a0','#bc8147',()=>
    disk(60,47,39)+disk(60,47,35)+
    '<g fill="'+tint+'">'+path('M32 70Q27 52 46 32L51 38L51 27Q74 8 101 7Q98 23 89 31L76 35L85 36Q65 63 32 70Z')+'</g>'+
    path('M22 84Q54 43 91 15 M42 59L42 46 M52 49L69 44 M66 36V23 M74 29L89 24 M14 86H106 M36 90H84')]
};

// The physical hardbacks use the same engraved artwork as the reader.
export function plateForBook(id){
  const [cloth,foil,tint,draw]=plates[id];
  const svg=draw().replaceAll('currentColor',foil).replaceAll('var(--cloth)',cloth).replaceAll('var(--tint)',tint);
  return {cloth,foil,tint,svg};
}

export function binding(button,edition,percent){
  const [bg,foil,accent,draw]=plates[edition.id]||plates.washington;
  button.className='lib-cover';
  button.style.setProperty('--cloth',bg);
  button.style.setProperty('--foil',foil);
  button.style.setProperty('--tint',accent);
  button.dataset.id=edition.id;
  button.classList.toggle('lib-long',edition.title.length>25);
  const title=document.createElement('strong'),print=document.createElement('span');
  const author=document.createElement('small');
  title.textContent=edition.title;
  author.textContent=edition.author;
  print.innerHTML='<svg viewBox="0 0 120 96" fill="none" stroke="currentColor" stroke-width="1.36" stroke-linejoin="round" aria-hidden="true">'+draw()+'</svg>';
  button.append(title,print,author);
  if(percent!=null){
    const flag=document.createElement('b');
    flag.textContent=percent===100?'Read':'Resume · '+percent+'%';
    button.append(flag);
  }
}
