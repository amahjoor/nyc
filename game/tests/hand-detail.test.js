import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {BODY_UV} from '../dist/face-detail.js';

const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url));

// The bake writes a single lossless, unfiltered RGB data block.
test('the shared nail finish follows all ten fingertips, including the packed street UVs',()=>{
  const png=read('human/tex/hand-detail.png'),size=png.readUInt32BE(16);
  assert.equal(size,png.readUInt32BE(20));
  assert.equal(png.toString('ascii',37,41),'IDAT');
  const data=inflateSync(png.subarray(41,41+png.readUInt32BE(33)));
  assert.equal(data.length,size*(size*3+1));
  const {body}=JSON.parse(read('human/human.json'));
  const {bones}=JSON.parse(read('motion.json'));
  const binary=read('human/body.bin');
  const view=(Type,[at,count])=>new Type(binary.buffer,binary.byteOffset+at,count);
  const uv=view(Float32Array,body.skin.uv),joints=view(Uint8Array,body.skinIndex);
  const corners=view(Uint16Array,body.skin.corners);
  const [u0,v0,u1,v1]=BODY_UV;
  for(const street of [false,true]){
    const nails=new Map();
    const packed=(x,a,b)=>a+Math.round((x-a)/(b-a)*.5*65535)*2*(b-a)/65535;
    for(let i=0;i<corners.length;i++){
      const u=uv[i*2],v=uv[i*2+1];
      assert.ok(u>=u0 && u<=u1 && v>=v0 && v<=v1);
      let x=2048*(street?packed(u,u0,u1):u),y=2048*(street?packed(v,v1,v0):v);
      if(x<1151.396){x=2302.792-x;y-=.994;}
      const col=Math.floor((x-1152)*size/416),row=Math.floor((416-y)*size/416);
      if(col<0 || col>=size || row<0 || row>=size)continue;
      const at=row*(size*3+1)+1+3*col;
      if(data[at+2]<128)continue;
      const bone=bones[joints[corners[i]*4]].name;
      assert.match(bone,/^(index|middle|ring|pinky|thumb)_03_[lr]$/);
      nails.set(bone,(nails.get(bone) || 0)+1);
    }
    assert.equal(nails.size,10);
    for(const count of nails.values())assert.ok(count>=5);
  }
});
