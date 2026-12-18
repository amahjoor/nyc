// One chapter is in the DOM at a time. CSS handles line breaking and
// column layout. Map character offsets to the columns the browser drew,
// so bookmarks never rely on a page count or a particular typeface.
export const chapterName=chapter=>/^[IVXLCDM]+$/.test(chapter.title)?'Chapter '+chapter.title:chapter.title;

export function bookIndex(book){
  let total=0;
  const chapters=book.chapters.map(chapter=>{
    const first=total;
    const positions=chapter.blocks.map(([,line])=>{
      const at=total;
      total+=line.length+1;
      return at;
    });
    return {first,positions};
  });
  function locate(mark){
    const inRange=(v,n)=>Number.isSafeInteger(v)&&v>=0&&v<n?v:0;
    const chapter=inRange(mark?.chapter,chapters.length),entry=book.chapters[chapter];
    const block=inRange(mark?.block,entry.blocks.length);
    const offset=inRange(mark?.offset,entry.blocks[block][1].length);
    // Long headings can occupy a page of their own at large type sizes.
    // The first word and the start of the chapter are distinct anchors.
    const opening=!block&&!offset&&mark?.opening!==false;
    return {chapter,block,offset,opening};
  }
  function progress(anchor){
    const {chapter,block,offset}=locate(anchor);
    return Math.min(99,Math.floor((chapters[chapter].positions[block]+offset)*100/total));
  }
  return {locate,progress};
}

export function typeset(text,chapter){
  const put=(tag,role,content)=>{
    const node=document.createElement(tag);
    node.className='lib-'+role;
    node.textContent=content;
    text.append(node);
    return node;
  };
  text.replaceChildren();
  if(chapter.part)put('div','part',chapter.part);
  put('h2','heading',chapterName(chapter));
  // The plate is printed once. Its pixels also go to the small book
  // texture, while bookmarks stay anchored to the text that follows it.
  let plate;
  if(chapter.illustrate){
    plate=put('canvas','plate','');
    plate.width=900;plate.height=360;
    plate.setAttribute('role','img');
    plate.setAttribute('aria-label',chapter.caption);
    chapter.illustrate(plate.getContext('2d'));
  }
  const lines=chapter.blocks.map(([role,line])=>role==='break'?put('p','break','⁂'):
    put(role==='subhead'?'h3':'p',role,line));
  const range=document.createRange();
  let stride,columns,pages;

  function column(block,offset,left){
    const node=lines[block].firstChild;
    const i=Math.min(node.length-1,offset);
    range.setStart(node,i);
    range.setEnd(node,i+1);
    const rect=range.getClientRects()[0];
    return Math.max(0,Math.floor(((rect?.left??left)-left+2)/stride));
  }
  function measure(){
    const style=getComputedStyle(text);
    columns=Number(style.columnCount);
    stride=(text.clientWidth+parseFloat(style.columnGap))/columns;
    const last=lines.length-1;
    pages=column(last,lines[last].textContent.length-1,text.getBoundingClientRect().left)+1;
  }
  function spread(mark){
    const page=mark==='end'?pages-1:!mark||mark.opening?0:column(mark.block,mark.offset,text.getBoundingClientRect().left);
    return page-page%columns;
  }
  // Find the first printable character on a spread, including inside
  // a paragraph that started on an earlier page. Never split a surrogate.
  function anchor(page){
    if(!page)return {block:0,offset:0,opening:true};
    const left=text.getBoundingClientRect().left;
    const first=(end,yes)=>{
      let lo=0,hi=end;
      while(lo<hi){
        const mid=(lo+hi)>>1;
        if(yes(mid))hi=mid;else lo=mid+1;
      }
      return lo;
    };
    const block=first(lines.length-1,i=>column(i,lines[i].textContent.length-1,left)>=page);
    const line=lines[block].textContent;
    let offset=first(line.length-1,i=>column(block,i,left)>=page);
    if(offset && /[\uDC00-\uDFFF]/.test(line[offset]))offset--;
    return {block,offset,opening:false};
  }
  function show(page){
    text.style.transform='translateX('+(-page*stride)+'px)';
  }
  function excerpt(page){
    if(page>=pages)return '';
    const start=anchor(page),stop=page+1<pages?anchor(page+1):{block:lines.length,offset:0};
    return lines.slice(start.block,stop.block+1).map((line,j)=>{
      const i=j+start.block;
      return line.textContent.slice(j===0?start.offset:0,i===stop.block?stop.offset:undefined);
    }).join(' ').trim();
  }
  return {measure,spread,anchor,show,excerpt,plate,get columns(){return columns;},get pages(){return pages;}};
}
