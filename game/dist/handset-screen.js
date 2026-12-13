// A screen and a few lines of scrollback, shared by every instance of
// this handset. Only the UV window and touch ring change while reading.
export function streetScreen(canvas,feed){
  canvas.width=352;
  canvas.height=944;
  const c=canvas.getContext('2d');
  function rect(x,y,w,h,r,color){
    c.fillStyle=color;
    c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function line(x,y,text,font,color,align='left'){
    c.fillStyle=color;
    c.textAlign=align;
    c.font=font+' sans-serif';
    c.fillText(text,x,y);
  }
  const paper='#f6f8fb',dark='#152237',mint='#58ddbc',blue='#2665ec';
  const bg=feed?dark:paper,ink=feed?paper:dark;
  rect(0,0,352,944,0,bg);
  if(feed){
    line(21,63,'Side B','bold 33px',paper);
    line(22,132,'Local rotation','bold 24px',mint);
    const albums=[
      ['Canal after dark','Ro Moreno','#ed8044','#ffe9ba'],
      ['Missed the last one','Tin Hudson','#1c5565','#74d0c8'],
      ['Pearl Street','Delia','#c8beac','#432e4f'],
      ['Free transfer','Commuter Club','#5849ab','#e5acc1'],
      ['After the rain','Quiet Hours','#3897b1','#d2ed9b'],
      ['Sugar Hill','Birdsong','#ecd87e','#764042'],
      ['Second Ave','Leila Sun','#d0414b','#ffd295'],
    ];
    albums.forEach(([title,artist,bg,ink],i)=>{
      const y=153+i*99;
      rect(18,y,81,81,9,bg);
      c.save();
      c.beginPath();c.roundRect(18,y,81,81,9);c.clip();
      c.translate(58,y+39);c.rotate(i*.74-.27);
      for(let j=0;j<5;j++)rect(-43,-33+13*j,50+i*6,7,2,ink);
      c.restore();
      line(113,y+34,title,'bold 19px',i===1?mint:paper);
      line(113,y+60,artist,'17px','#b0bed2');
    });
    rect(10,860,332,65,12,'#24465e');
    line(23,899,'Missed the last one','bold 18px',mint);
    for(let j=0;j<2;j++)rect(290+12*j,881,6,24,2,paper);
    rect(17,919,173,3,1,mint);
  }else{
    line(16,67,'‹','bold 45px',blue);
    rect(47,26,57,57,28,'#ea8964');
    line(75,65,'J','bold 30px',paper,'center');
    line(117,63,'Jamie','bold 24px',dark);
    line(176,142,'Today','bold 15px','#7c8495','center');
    function bubble(y,text,right=false){
      c.font='20px sans-serif';
      const width=c.measureText(text).width+36;
      const x=right?336-width:16;
      rect(x,y,width,54,22,right?blue:'#e3e9f1');
      line(x+18,y+34,text,'20px',right?paper:dark);
    }
    bubble(165,'You here yet?');
    bubble(233,'Just got off the train',true);
    bubble(299,'Where should we meet?',true);
    bubble(378,'Spring and Mercer');
    // A little illustrated location card in the thread.
    c.save();
    rect(16,442,289,194,16,'#d4e4e0');c.clip();
    c.translate(159,535);c.rotate(-.45);
    for(let j=-2;j<=2;j++){
      rect(j*84-7,-200,16,400,0,'#ffffff');
      rect(-200,j*64-7,400,16,0,'#ffffff');
    }
    rect(15,-53,55,37,2,'#f1ccd3');
    line(-65,5,'Spring St','bold 12px','#475e74');
    c.restore();
    rect(140,490,40,50,20,'#d84551');rect(151,501,18,18,9,paper);
    bubble(655,'By the bookstore');
    bubble(728,'I see you!',true);
    rect(19,864,313,48,24,'#e6eaf1');
    line(40,895,'Message','18px','#7989a5');
    rect(291,872,32,32,16,blue);
    line(308,895,'↑','bold 21px',paper,'center');
  }
  rect(0,90,352,2,0,feed?'#334764':'#dfe5ed');
  for(let i=0;i<4;i++)rect(268+7*i,43-i*3,5,5+i*3,1,ink);
  rect(305,34,25,13,3,ink);
  rect(115,932,122,5,3,ink);
}
