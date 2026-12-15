// Each affected point gets five displacement texels in the cast member's rest pose.
// Row zero is stationary. UV seams share the same body point and displacement.
export const faceColumns = 64, faceTargets = 5;
const stride = faceTargets*4;

// Eye movements come from the same fitted expression units as speech.
// A lash is tied to the skin at three points. Move all three anchors.
export function sculptEyelids(targets, ancestry, scale) {
  const lids=new Map();
  for(const [family,share] of Object.entries(ancestry)) {
    if(!share)continue;
    for(const side of ['left','right']) {
      const target=targets.get('expression/units/'+family+'/eye-'+side+'-closure');
      if(!target)continue;
      const weight=scale*share*target.scale;
      target.points.forEach((p,i)=>{
        const delta=lids.get(p) || [0,0,0];
        for(let a=0;a<3;a++)delta[a]+=weight*target.moves[i*3+a];
        lids.set(p,delta);
      });
    }
  }
  return lids;
}

export function lidDisplacements(lids,corners,part) {
  const offsets=new Float32Array(corners.length*3);
  corners.forEach((p,i)=>{
    if(!part) {
      const delta=lids.get(p);
      if(delta)offsets.set(delta,i*3);
      return;
    }
    for(let j=p*3;j<p*3+3;j++) {
      const delta=lids.get(part.tie[j]);
      if(delta)for(let a=0;a<3;a++)offsets[3*i+a]+=part.share[j]*delta[a];
    }
  });
  return offsets;
}

export function sculptSpeechFace(targets, ancestry, scale, lids) {
  const points = new Map(), rows = [new Float32Array(stride)];
  const shapes = ['mouth-open', 'mouth-corner-puller', 'mouth-pursing', 'mouth-compression', 'mouth-elevation', 'mouth-eversion'];
  for (const [family, share] of Object.entries(ancestry)) {
    if (!share) continue;
    shapes.forEach((name, shape) => {
      const target = targets.get('expression/units/'+family+'/'+name);
      if (!target) return;
      const unit = share*scale*target.scale;
      for (let i=0; i<target.points.length; i++) {
        const p = target.points[i], at = i*3;
        let x=target.moves[at], y=target.moves[at+1], z=target.moves[at+2];
        if (shape === 5) {
          // F/V raises the upper lip and draws the lower lip up and in against
          // the upper incisors. Use the lower-lip portion of the eversion sculpt.
          if (y<=0 || z<=0) continue;
          x=0; z=-z;
        }
        let row = points.get(p);
        if (!row) { row=rows.length; points.set(p,row); rows.push(new Float32Array(stride)); }
        const k = Math.min(shape,4)*4, data = rows[row];
        data[k]+=x*unit; data[k+1]+=y*unit; data[k+2]+=z*unit;
      }
    });
  }
  // Eyelids and brows occupy a different part of the mesh from the
  // mouth. The five RGB slots in their rows are free for expression
  // units. Keep blink XYZ in the existing three alpha channels. A flag
  // in the last alpha identifies these rows even on a very short face.
  const upper=['eyebrows-*-up','eyebrows-*-down','eyebrows-*-inner-up','eye-*-slit','eye-*-opened-up'];
  const upperRow=p=>{
    let row=points.get(p);
    if(row && rows[row][19]===0)return null;
    if(!row){
      row=rows.length;points.set(p,row);
      const data=new Float32Array(stride);data[19]=1;rows.push(data);
    }
    return rows[row];
  };
  for(const [p,delta] of lids||[]){
    const data=upperRow(p);
    if(data)for(let a=0;a<3;a++)data[4*a+3]=delta[a];
  }
  for(const [family,share] of Object.entries(ancestry)){
    if(!share)continue;
    for(const side of ['left','right'])for(const [column,name] of upper.entries()){
      const target=targets.get('expression/units/'+family+'/'+name.replace('*',side));
      if(!target)continue;
      const unit=scale*share*target.scale;
      target.points.forEach((p,i)=>{
        const data=upperRow(p);
        if(data)for(let a=0;a<3;a++)data[4*column+a]+=target.moves[i*3+a]*unit;
      });
    }
  }
  return {
    skin(corners) { return Uint16Array.from(corners, p => points.get(p) || 0); },
    // A single skinned player can use three ordinary relative morphs.
    // Keep these in step with the diner's open / chew speech weights,
    // plus a small pucker for the rim of a cup. Brows use different rows.
    meal(indices){
      const open=new Float32Array(indices.length*3),chew=new Float32Array(open.length),sip=new Float32Array(open.length);
      for(let i=0;i<indices.length;i++){
        if(!indices[i])continue;
        const delta=rows[indices[i]];
        if(delta[19])continue;
        for(let a=0;a<3;a++){
          const j=i*3+a;
          open[j]=.48*delta[a]-.084*delta[4+a];
          chew[j]=.064*delta[a]+.054*delta[8+a]+.068*delta[12+a];
          sip[j]=.105*delta[a]-.053*delta[4+a]+.285*delta[8+a];
        }
      }
      return [open,chew,sip];
    },
    lashes(part) {
      // Interpolate the three body anchors of each lash-card corner,
      // then blend neighbouring corners along the rim. The tip hinges
      // toward the cheek as the upper lid closes.
      const tied=new Map();
      function anchor(corner){
        const p=part.corners[corner];
        if(tied.has(p))return tied.get(p);
        const data=new Float32Array(stride);
        for(let i=p*3;i<p*3+3;i++){
          const row=rows[points.get(part.tie[i])];
          if(!row?.[19] || !part.share[i])continue;
          for(let j=0;j<19;j++)data[j]+=row[j]*part.share[i];
        }
        tied.set(p,data);return data;
      }
      return (i,j,t,length=0)=>{
        const a=anchor(i),b=anchor(j),data=new Float32Array(stride);
        for(let k=0;k<19;k++)data[k]=a[k]+(b[k]-a[k])*t;
        data[7]-=length*.89;
        data[11]+=length*.23;
        data[19]=1;rows.push(data);
        return rows.length-1;
      };
    },
    teeth(part) {
      // The lower teeth share the jaw's body anchors. Upper teeth have stationary anchors.
      const teeth = new Uint16Array(part.points), shared = new Map();
      for (let p=0; p<part.points; p++) {
        const delta = [0,0,0];
        for (let j=0; j<3; j++) {
          const i=p*3+j, row=points.get(part.tie[i]);
          if (row) for (let a=0; a<3; a++) delta[a]+=rows[row][a]*part.share[i];
        }
        const key=delta.map(x=>Math.round(x*10000)).join(',');
        if (key==='0,0,0') continue;
        let row=shared.get(key);
        if (!row) {
          row=rows.length; shared.set(key,row);
          const data=new Float32Array(stride); data.set(delta); rows.push(data);
        }
        teeth[p]=row;
      }
      return Uint16Array.from(part.corners, p => teeth[p]);
    },
    texture() {
      const data=new Float32Array(Math.ceil(rows.length/faceColumns)*faceColumns*stride);
      rows.forEach((row,i)=>data.set(row,i*stride));
      return data;
    },
  };
}
