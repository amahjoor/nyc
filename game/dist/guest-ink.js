// Original linework on the shared 2048 skin UV layout. Both the close-up
// material and the worker use a private copy so the marks stay with the guest.
export function guestInk(image,style){
  if(!['blond-shag','twists','side-cap'].includes(style))return image;
  const canvas=new OffscreenCanvas(image.width,image.height),ctx=canvas.getContext('2d');
  ctx.drawImage(image,0,0);
  ctx.scale(canvas.width/2048,canvas.height/2048);
  ctx.lineJoin=ctx.lineCap='round';
  ctx.fillStyle=ctx.strokeStyle='#282531';
  function line(path,width=3,alpha=.66){
    ctx.lineWidth=width;ctx.globalAlpha=alpha;
    ctx.stroke(new Path2D(path));
  }
  function star(x,y,r){
    const path=new Path2D();
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,s=i%2?r*.5:r;
      path.lineTo(x+Math.sin(a)*s,y-Math.cos(a)*s);
    }
    path.closePath();
    ctx.globalAlpha=.65;
    ctx.fill(path);
  }
  if(style==='blond-shag'){
    ctx.translate(779,192);
    // Symmetrical barbs either side of the throat.
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);
      line('M0 46 Q15 10 4 -5 Q29 5 28 22 L70 -29 L55 -4 L95 -28 Q73 6 90 30 L56 13 L65 54 L27 30 L7 77 Z',4);
      line('M2 34 Q30 34 34 13 L32 27 Q51 -19 76 13 Q49 0 46 26 L92 61 L59 48 L55 73 L31 47 L15 94',2.4);
      line('M7 61 Q33 16 43 37 Q31 33 23 69 L37 58 L28 92 L47 66 M73 27 L106 9 L98 53',2,.5);
      star(73,-5,11);star(41,21,8);
      ctx.restore();
    }
    star(0,50,15);
  }else if(style==='twists'){
    // The waistband follows the exact hip surface, including the side
    // seams, instead of intersecting it when the wearer bends.
    ctx.save();
    ctx.fillStyle='#e9f0f6';ctx.fillRect(298,965,962,134);
    ctx.fillStyle='#929aa3';ctx.fillRect(298,965,962,4);ctx.fillRect(298,989,962,3);
    for(let x=308;x<1250;x+=22){
      ctx.fillStyle='#343439';
      ctx.fillRect(x,971,3,15);ctx.fillRect(x-4,975,11,3);ctx.fillRect(x+6,982,5,3);
    }
    ctx.restore();
    // Small script, a portrait on the ribs, shoulder motifs and two stars.
    line('M760 432 C719 414 750 463 756 432 Q751 450 763 439 Q760 449 770 437 Q761 449 785 446',2.2);
    line('M853 696 Q841 728 852 758 L882 779 Q901 774 917 744 Q933 684 883 683 Z M856 719 L875 723 M892 721 L909 714 M866 728 L870 730 M897 726 L900 724 M883 725 L878 745 L887 744 M872 755 Q883 751 893 753 Q884 762 872 755',3.2);
    for(let i=0;i<9;i++)line('M'+(834+i*2)+' 759 q-7 -95 41 -84 q63 -6 50 95 l-9 -21',3,.32);
    line('M841 715 Q867 680 903 699 L923 719 M832 743 L832 703 L878 668 L919 681 L939 735',5,.43);
    star(628,891,23);star(687,911,21);
    line('M621 890 l-7 14 17 6 14 -10 -1 -15 -16 -13 -15 6 Z M668 912 l16 14 22 -11 -4 -17 -21 -5 Z',4);
    star(1143,369,28);star(1195,411,18);
    line('M1115 392 Q1128 328 1181 359 L1165 376 L1204 389 L1163 408 Z M1184 425 Q1207 373 1233 429 Q1210 444 1184 425 Z',5);
    line('M1250 408 l13 -34 12 34 11 -27 6 24 17 -16',4);
  }else{
    for(const x of [0,1558]){
      ctx.save();ctx.translate(x,0);if(x)ctx.scale(-1,1);
      line('M1423 379 a27 27 0 1 0 54 0 a27 27 0 1 0 -54 0 M1423 379 H1477 M1450 379 L1434 359 M1450 379 L1434 399',4.5);
      line('M1505 350 Q1470 397 1510 412 L1550 393 L1545 359 Z M1508 365 L1531 373 L1534 391 L1504 399 Z',4);
      line('M1351 351 L1411 403 L1382 392 L1404 434 L1370 406 L1364 431 L1345 391 L1314 397 L1355 376 Z',3,.5);
      star(1385,375,15);
      ctx.restore();
    }
  }
  return canvas;
}
