import {keyRows,keyPoint,spacePoint,sendPoint,messages} from './handset-text.js';

// A screen and a few lines of scrollback, shared by every instance of
// this handset. Only the UV window and touch ring change while reading.
export function streetScreen(canvas,feed){
  // The first column scrolls. Each other column holds a conversation,
  // its keyboard and a second version of the input row after sending.
  canvas.width=3*352;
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
  for(let column=0;column<2;column++){
    const {name,incoming,previous,question,reply,answer}=messages[column+(feed?2:0)];
    c.save();
    c.translate((column+1)*352,0);
    const board=feed?'#273751':'#cbd0da',key=feed?'#4d6180':'#fff';
    const panel=feed?'#344560':'#e4e9f2',accent=feed?mint:blue;
    rect(0,0,352,944,0,bg);
    rect(42,24,52,52,26,column?'#167a72':'#d45b49');
    line(68,59,name[0],'bold 27px',paper,'center');
    line(14,62,'‹','bold 43px',accent);
    line(107,59,name,'bold 24px',ink);
    for(let j=0;j<4;j++)rect(268+7*j,45-j*3,5,5+j*3,1,ink);
    rect(305,36,25,13,3,ink);
    rect(0,91,352,2,0,panel);
    line(176,123,'Today','bold 15px',feed?'#a9b9ce':'#546178','center');
    const bubble=(y,text,sent=false)=>{
      c.font='19px sans-serif';
      const w=c.measureText(text).width+30,x=sent?336-w:16;
      rect(x,y,w,45,19,sent?blue:panel);
      line(x+15,y+29,text,'19px',sent?paper:ink);
    };
    bubble(138,incoming);
    bubble(196,previous,true);
    bubble(253,question);
    rect(15,420,322,46,22,panel);
    for(let i=0;i<reply.length;i++)line(41+14*i,450,reply[i],'20px',ink,'center');
    rect(sendPoint[0]-17,sendPoint[1]-17,34,34,17,blue);
    line(sendPoint[0],sendPoint[1]+7,'↑','bold 22px',paper,'center');
    rect(0,477,352,263,0,board);
    const cap=(x,y,w,text)=>{
      rect(x-w/2,y-25,w,52,6,'#80889a');
      rect(x-w/2,y-26,w,50,6,key);
      line(x,y+6,text,'21px',ink,'center');
    };
    keyRows.forEach((row,i)=>[...row].forEach((ch,j)=>cap(...keyPoint(i,j),30,ch)));
    cap(26,625,40,'⇧');cap(326,625,40,'⌫');cap(...spacePoint,182,'space');
    cap(43,688,69,'123');cap(309,688,69,'↵');
    rect(115,725,122,5,3,ink);
    // Row 307..476 is replaced by this strip after the send press.
    c.translate(0,441);
    bubble(311,reply,true);
    line(332,382,'Sent','15px',feed?'#a9b9ce':'#546178','right');
    // The incoming response lives in the same strip as the sent text.
    // Columns 240..257 hold clear background beside every response.
    bubble(364,answer);
    rect(15,420,322,46,22,panel);
    line(32,450,'Message','18px',feed?'#b4becb':'#74839a');
    rect(115,488,122,5,3,ink);
    c.restore();
  }
}
