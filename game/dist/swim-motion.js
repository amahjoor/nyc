// One full crawl cycle. Both shoulders roll, each hand travels from
// entry through catch, pull and recovery, and the legs kick three times
// per side. The torso is rotated about the waterline in the renderer.
export function writeSwimming(motion,mirror){
  const step={upperarm_l:['z',32,'y',-50],lowerarm_l:['z',54],upperarm_r:['z',24,'y',47],
    lowerarm_r:['z',-83],thigh_l:['x',-53],calf_l:['x',83],thigh_r:['x',-9],calf_r:['x',19],
    '+spine_02':['x',9,'y',7],'+Head':['x',-24]};
  motion.define('ladder',{seconds:.49,loop:true,keys:[[0,step],[.245,mirror(step)]]});
  const arm=[
    [82,23,10], [73,37,29], [62,64,50], [66,100,39],
    [78,144,15], [57,188,51], [41,251,86], [69,306,64],
  ];
  function stroke(i){
    const [z,x,elbow]=arm[i], [zr,xr,er]=arm[i+4];
    const t=Math.PI*i/4, kick=Math.sin(t*3-.9), roll=Math.cos(t+.45);
    return {
      hips:['y',-5*roll],spine_01:['x',1],spine_02:['y',-10*roll],spine_03:['y',-9*roll],
      clavicle_l:['z',4*roll],clavicle_r:['z',4*roll],
      '+neck_01':['x',-16,'y',16*roll],'+Head':['x',-12,'y',18*roll],
      upperarm_l:['z',z,'x',x],lowerarm_l:['y',-elbow],
      upperarm_r:['z',-zr,'x',xr],lowerarm_r:['y',er],
      thigh_l:['x',-4-14*kick],calf_l:['x',17+13*kick],foot_l:['x',26],
      thigh_r:['x',-4+14*kick],calf_r:['x',17-13*kick],foot_r:['x',26],
    };
  }
  const left=arm.slice(0,4).map((_,i)=>stroke(i));
  const crawl=left.concat(left.map(mirror));
  // Turn for one breath on the right. The hand has already cleared
  // the shoulder by the time the face rotates back to the water.
  for(const [i,angle] of [[1,-28],[2,-54],[3,-27]])crawl[i]['+Head'].push('y',angle);
  motion.define('swim',{seconds:1.48,loop:true,keys:crawl.map((pose,i)=>[i*.185,pose])});
  const scull={upperarm_l:['z',-36,'y',-28],upperarm_r:['z',54,'y',45],
    lowerarm_l:['y',-36],lowerarm_r:['y',67],'+Head':['x',-8],
    thigh_l:['x',-38,'z',15],calf_l:['x',74],thigh_r:['x',4],calf_r:['x',20]};
  const tuck={upperarm_l:['z',-48,'y',-39],upperarm_r:['z',42,'y',22],
    lowerarm_l:['y',-63],lowerarm_r:['y',45],'+Head':['x',-5],
    thigh_l:['x',-22,'z',20],calf_l:['x',43],thigh_r:['x',-14,'z',-8],calf_r:['x',40]};
  motion.define('treadWater',{seconds:1.9,loop:true,keys:[[0,scull],[.475,tuck],[.95,mirror(scull)],[1.425,mirror(tuck)]]});
  // Under the surface a simultaneous pull folds the arms back in for
  // a streamlined glide. The knees close with the thrust.
  const glide={hips:[],spine_01:[],spine_02:[],spine_03:[],clavicle_l:[],clavicle_r:[],
    upperarm_l:['z',86,'x',10],upperarm_r:['z',-86,'x',10],
    lowerarm_l:['z',11],lowerarm_r:['z',-11],thigh_l:['x',-3],thigh_r:['x',-3],
    calf_l:['x',8],calf_r:['x',8],foot_l:['x',25],foot_r:['x',25]};
  const sweep={...glide,upperarm_l:['z',26,'x',14],upperarm_r:['z',-26,'x',14],
    lowerarm_l:['y',-40],lowerarm_r:['y',40],'+neck_01':['x',-15],'+Head':['x',-11]};
  const catchPose={...glide,upperarm_l:['z',-43,'y',-48],upperarm_r:['z',43,'y',48],
    lowerarm_l:['z',103,'y',-32],lowerarm_r:['z',-103,'y',32],
    '+neck_01':['x',-16],'+Head':['x',-9],thigh_l:['x',-32,'z',26],thigh_r:['x',-32,'z',-26],
    calf_l:['x',88],calf_r:['x',88]};
  motion.define('diveStroke',{seconds:1.65,loop:true,keys:[[0,glide],[.32,glide],[.7,sweep],[1,catchPose],
    [1.28,{...glide,upperarm_l:['z',75,'x',28],upperarm_r:['z',-75,'x',28],
      thigh_l:['z',24],thigh_r:['z',-24],calf_l:['x',33],calf_r:['x',33]}]]});
}
