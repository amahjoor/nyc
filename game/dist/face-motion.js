// The fourth grooming value already tells the hair shader which cut to
// show. Keep its sign for that job. A float can also carry four unsigned
// six-bit values exactly. This avoids another attribute on an instanced
// mesh with bone weights, a wardrobe, speech and two animation frames.
const {sin,cos,abs,round,min,max,exp}=Math;
const clamp=(v,limit=1)=>min(limit,max(-limit,v));
const unit=v=>min(1,max(0,v));
const smooth=v=>unit(v)**2*(3-2*unit(v));
const field=(v,n)=>round(31+clamp(v*n,31));
export function expressionCode(horizontal,vertical,brow,lids){
  const x=field(horizontal,80),y=field(vertical,88),z=field(brow,36),w=round(unit(lids)*63);
  return 1+x+64*(y+64*(z+64*w));
}

// A zero channel belongs to a distant pedestrian or a preview mesh.
export const expressionGLSL=/* glsl */`
vec4 faceAct(float value) {
  float bits=abs(value)-1.;
  vec4 q=mod(floor(bits/vec4(1.,64.,4096.,262144.)),64.);
  return (q-vec4(31.,31.,31.,0.))/vec4(80.,88.,36.,63.);
}
`;

export function createExpressions(){
  const states=new WeakMap();
  let now=0,step=0;
  function begin(dt){
    step=min(.1,max(0,dt));
    now+=step;
  }
  function pose(actor,member,aim,social,words,focus,alarm,effort){
    let state=states.get(actor);
    if(!state||state.member!==member){
      const seed=sin(member*3.752+(actor.phase||0)*2.55+(actor.x||0)*.263+(actor.z||0)*.49);
      state={member,seed,at:-1,blink:-2,next:now+1.95+1.63*seed,
        x:0,y:0,brow:0,lids:.06,smile:0,look:0,voice:false};
      states.set(actor,state);
    }
    if(state.at===now)return state;
    const dt=state.at<0?step:min(.1,now-state.at);
    state.at=now;
    const follow=(a,b,rate)=>a+(b-a)*(1-exp(-dt*rate));
    const {seed}=state,t=now+seed*34;
    const speaking=!!words||social?.talk>.48;
    const listening=!speaking && !!(social?.target||actor.talkingTo);
    const interest=unit((aim?.attention||0)*3.7);
    const turn=unit(abs(aim?.eyeYaw||0)*3.1);
    const hello=social?.hello||0,beat=social?.beat||0,nod=social?.nod||0;
    const talk=words?unit(abs(words[0])*1.56+abs(words[1])*.26):social?.mouth||0;
    if(speaking&&!state.voice)state.spoke=now;
    state.voice=speaking;
    const since=now-(state.spoke??-2);
    // A quick look to one side at the start of a turn. Listeners stay on
    // the speaker even as they nod. Eyes precede a deliberate head turn.
    const away=speaking?smooth(since/.084)*smooth((.53+.17*seed-since)/.171):0;
    const beatTime=t*(.838+.16*seed);
    const fix=Math.floor(beatTime)+smooth((beatTime-Math.floor(beatTime))/.085);
    const scan=(1-.71*interest)*(1-focus);
    const horizontal=(aim?.eyeYaw||0)*(1-focus)+(aim?.readX||0)*focus+.062*sin(fix*1.914)*scan+(seed>0?.153:-.153)*away;
    const vertical=(aim?.eyePitch||0)*(1-focus)+.029*cos(fix*3.74)*scan-.064*away+(aim?.readY??-.233)*focus;
    state.x=follow(state.x,clamp(horizontal,.376),38);
    state.y=follow(state.y,clamp(vertical,.329),33);
    if(now>=state.next || (turn>.81 && state.look<.41 && now-state.blink>1.31)){
      state.blink=now;
      state.next=now+3.73+1.31*sin(t*.673)+seed*.47;
    }
    state.look=turn;
    const age=(now-state.blink)*(1+.137*seed);
    const shut=smooth(age/.072)*smooth((.231-age)/.12);
    const concentration=unit(focus+effort*.52);
    const speech=.177*talk+.119*beat*(social?.talk||0)+.24*away;
    const greet=.413*hello+.17*interest;
    const base=.082*seed+.056*sin(.69*t);
    const guard=social?.guarded||0,warm=social?.warm||0,recoil=social?.recoil||0;
    const brow=alarm?.67:base+greet+speech+(listening?.17*nod:0)-.32*concentration-.73*guard+.82*recoil+.13*warm;
    state.brow=follow(state.brow,brow,alarm?19:9);
    const smile=alarm?0:(.037+.074*seed+.023*sin(t*1.31)+.134*interest+.209*hello+.057*nod+.36*warm-.62*guard)*(1-concentration);
    state.smile=follow(state.smile,smile,6.18);
    const lid=unit(.061+.045*seed+.089*effort-.46*state.y-.098*state.brow+.16*guard-.17*recoil);
    state.lids=lid+(1-lid)*shut;
    state.code=expressionCode(state.x,state.y,state.brow,state.lids);
    return state;
  }
  return {begin,pose};
}
