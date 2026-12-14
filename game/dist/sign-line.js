// Small hand-lettered signs. A monoline alphabet lets us put the lettering
// in the same batch and material as the counter, with no extra texture.
const letters={
  A:'060210304246 0343', B:'06003041422303 233344453606',
  C:'4130100105163645',D:'06002041452606',E:'40000646 0333',F:'400006 0333',
  G:'41301001051636454323',H:'0006 4046 0343',I:'0040 2026 0646',J:'004045361605',
  K:'0006 4003 1346',L:'000646',M:'0600234046',N:'06004640',O:'103041453616050110',
  P:'06003041423303',Q:'103041453616050110 2446',R:'06003041423303 2346',
  S:'413010010213334445361605',T:'0040 2026',U:'000516364540',V:'002640',W:'0005234540',
  X:'0046 0640',Y:'002340 2326',Z:'00400646',
  0:'103041453616050110 0541',1:'112026 1636',2:'01103041420646',3:'003041422344453606 1323',
  4:'3036 300444',5:'400003334445361605',6:'4130100105163645443303',
  7:'004016',8:'103041423313020110 1304051636454433',9:'4313020110304145361605',
  '-':'0343','.':'2526','/':'4006','$':'413010010213334445361605 2026'
};

export function signLine(m,f,text,u,v,y,width,height,ink=0xfff0cd,tile=0){
  const step=Math.min(width/text.length,height*.98),pen=Math.min(step*.092,height*.081);
  for(const [i,char] of [...text.toUpperCase()].entries()){
    const paths=letters[char];
    if(!paths)continue;
    const centre=u-m.right*(i+.5-text.length/2)*step;
    for(const path of paths.split(' ')){
      let a,b;
      for(let j=0;j<path.length;j+=2){
        const x=centre-m.right*(Number(path[j])-2)*step*.164,z=y+height*(1-Number(path[j+1])/6);
        if(j && (a!==x||b!==z)){
          const len=Math.hypot(x-a,z-b),dx=pen*(z-b)/len,dz=pen*(x-a)/len;
          const p=(s,t)=>f.point(a+(x-a)*s+dx*t+dz*(s-.5),v,b+(z-b)*s-dz*t+dx*(s-.5));
          m.quad(p(0,-1),p(0,1),p(1,1),p(1,-1),ink,tile);
        }
        a=x;b=z;
      }
    }
  }
}
