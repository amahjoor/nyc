// This input is intentionally limited to device recognition. Unprefixed and
// prefixed constructors may both exist without supporting offline speech.
const language='en-US';
const options=()=>({langs:[language],processLocally:true});
const hint='Tap Speak for one line. It sends after a pause and saves like a typed reply.';
const unavailable='This browser can’t recognize speech on this device. You can still type.';

export function streetMicrophone({button,status,field,onListen,send,available,host=globalThis}){
  button.hidden=true;
  status.textContent='';
  const Recognition=[host.SpeechRecognition,host.webkitSpeechRecognition].find(C=>
    C?.prototype && 'processLocally' in C.prototype && typeof C.available==='function');
  if(!host.isSecureContext || !Recognition)return null;
  let closed=false,step='check',current=null,timeout=null;
  function label(title,description='',lock=false){
    button.disabled=lock;
    button.textContent=title;
    button.setAttribute('aria-pressed',String(!!current));
    status.textContent=description;
  }
  function finish(message='',abort=true){
    const old=current;
    current=null;
    clearTimeout(timeout);
    if(old && abort){
      try{old.abort();}catch{/* A failed start may leave nothing to stop. */}
    }
    label('Speak',message);
  }
  function cancel(){
    if(current)finish();
  }
  async function setup(){
    const install=step==='install';
    label(install?'Setting up…':'Checking…',install?'Getting the English speech pack…':'',true);
    try{
      const result=install ? await Recognition.install(options()) : await Recognition.available(options());
      if(closed)return;
      if(result==='available' || result===true){
        step='ready';
        label('Speak',hint);
      }else if((result==='downloadable' || result==='downloading') && Recognition.install){
        step='install';
        label('Set up','Set up on-device voice. Your browser may download the US English speech pack.');
      }else{
        step='check';
        label('Voice',unavailable);
      }
    }catch{
      if(!closed)label(install?'Set up':'Voice',unavailable);
    }
  }
  function start(){
    if(closed || !available() || button.disabled || host.document.hidden)return;
    if(current)return cancel();
    if(step!=='ready')return setup();
    if(field.value.trim()){
      label('Speak','Send or clear your typed reply first.');
      field.focus();
      return;
    }
    try{
      const mic=new Recognition();
      mic.processLocally=true;
      if(mic.processLocally!==true){label('Voice',unavailable);step='check';return;}
      mic.lang=language;
      mic.continuous=false;
      mic.interimResults=false;
      current=mic;
      mic.onresult=event=>{
        if(current!==mic)return;
        const result=event.results[event.resultIndex];
        if(!result?.isFinal)return;
        const line=result[0]?.transcript?.trim().slice(0,field.maxLength);
        finish();
        if(line && !closed && !field.value.trim() && available() && !host.document.hidden)send(line);
      };
      mic.onerror=event=>{
        if(current!==mic)return;
        if(event.error==='language-not-supported')step='check';
        finish(event.error==='not-allowed'?'Microphone access is off. Type your reply or allow the mic and try again.':
          event.error==='no-speech'?'Didn’t catch that. Try again or type a reply.':
          'Voice is unavailable. You can still type.',false);
      };
      mic.onend=()=>{if(current===mic)finish('Didn’t catch that. Try again or type a reply.',false);};
      onListen?.();
      label('Cancel','Listening on this device. Pause to send.');
      timeout=setTimeout(()=>{if(current===mic)finish('Voice timed out. Tap Speak to try again.');},15000);
      mic.start();
    }catch{
      finish('Voice could not start. You can still type.');
    }
  }
  function background(){if(host.document.hidden)cancel();}
  button.hidden=false;
  label('Voice');
  button.onclick=start;
  field.addEventListener('input',cancel);
  host.document.addEventListener('visibilitychange',background);
  host.addEventListener('pagehide',cancel);
  return {
    cancel,
    close(){
      closed=true;
      cancel();
      field.removeEventListener('input',cancel);
      host.document.removeEventListener('visibilitychange',background);
      host.removeEventListener('pagehide',cancel);
      button.onclick=null;
      button.hidden=true;
      status.textContent='';
    }
  };
}
