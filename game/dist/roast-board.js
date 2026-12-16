import {drinkStyle} from './food-catalog.js';

// A single sign with a painted trade panel and two sets of removable
// letters. Keep all item names and prices verbatim from the register.
export function roastBoard(c,w,h,lines,edition){
  const {line,small,colors}=edition;
  const [paper,cream,sky,light,,ink,gold]=colors;
  const face='"Barlow Condensed",Arial,sans-serif';
  const panel=Math.min(h,w*.237);
  c.save();
  function rule(x,y,w,h,col=gold){
    c.fillStyle=col;c.fillRect(x,y,w,h);
  }
  const stain=c.createLinearGradient(0,0,0,h);
  stain.addColorStop(0,ink);stain.addColorStop(.55,sky);stain.addColorStop(1,ink);
  rule(0,0,w,h,ink);
  c.globalAlpha=.42;rule(0,0,w,h,stain);c.globalAlpha=1;
  c.strokeStyle=gold;c.lineWidth=2;c.strokeRect(6,6,w-12,h-12);
  c.save();
  c.translate(panel*.5+5,h*.5);
  c.scale(panel/256,h/256);
  rule(-119,-116,234,232,sky);
  rule(119,-121,3,243);
  // Gold steam above a little enamel cup.
  c.fillStyle=paper;c.strokeStyle=paper;c.lineWidth=5;
  c.stroke(new Path2D('M21 -71 C58 -83 43 -47 18 -55'));
  c.fill(new Path2D('M-31 -74 H27 Q25 -41 -2 -41 Q-28 -41 -31 -74'));
  c.lineWidth=3;
  c.stroke(new Path2D('M-38 -39 Q-3 -31 35 -39 M-10 -79 C-20 -90 -3 -92 -11 -101 M6 -79 C-5 -89 14 -95 4 -104'));
  c.fillStyle=cream;c.textBaseline='alphabetic';c.textAlign='center';
  c.font='900 72px Bitter,Georgia,serif';c.fillText(line,0,31,211);
  c.font='700 30px '+face;c.fillText(Array.from(small).join('\u2009'),0,69,207);
  rule(-83,91,69,2);rule(14,91,69,2);
  c.fillStyle=light;c.fill(new Path2D('M0 85 L7 92 L0 99 L-7 92Z'));
  c.restore();

  const drinks=[],food=[];
  for(const row of lines)(drinkStyle(row[0])?drinks:food).push(row);
  const split=panel+(w-panel)*.469;
  rule(split,h*.09,1.5,h*.82);
  function column(rows,label,left,right){
    if(!rows.length)return;
    const column=right-left;
    c.font='700 '+Math.round(.14*h)+'px '+face;
    c.fillStyle=paper;c.textAlign='left';c.textBaseline='middle';
    c.fillText(label,left,.135*h,column);
    const end=left+c.measureText(label).width+.05*h;
    if(right>end)rule(end,.133*h,right-end,2);
    const pitch=Math.min(h*.235,h*.716/rows.length);
    const font=Math.round(Math.min(h*.135,pitch*.888));
    for(const [i,[item,cost]] of rows.entries()){
      const y=h*.217+pitch*(i+.5),price='$'+cost.toFixed(2);
      c.font='700 '+font+'px '+face;
      c.fillStyle=cream;c.textAlign='left';
      const nameWidth=Math.min(column*.736,c.measureText(item).width);
      c.fillText(item,left,y,column*.736);
      c.fillStyle=paper;c.textAlign='right';
      c.fillText(price,right,y,column*.226);
      const gap=Math.min(column*.226,c.measureText(price).width)+10;
      for(let x=right-gap;x>left+nameWidth+8;x-=8)rule(x,y+font*.29,2,2);
    }
  }
  column(drinks,'COFFEE BAR',panel+w*.028,split-w*.02);
  column(food,'KITCHEN',split+w*.021,w*.974);
  c.restore();
}
