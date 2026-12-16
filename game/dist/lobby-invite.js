// Copy the public web entry point only. Desktop origins and local
// development addresses cannot be opened on a friend's computer.
export function webInvite(href){
  const page=new URL(href);
  if(page.protocol!=='https:' || page.username || page.password ||
    ['localhost','127.0.0.1','[::1]'].includes(page.hostname))return null;
  return new URL('./',page).href;
}

export function inviteFriends(dialog,button,field,href=location.href){
  const url=webInvite(href);
  if(!url)return;
  let timer;
  const prompt=button.textContent;
  button.hidden=false;
  function clear(){
    clearTimeout(timer);button.textContent=prompt;field.hidden=true;
  }
  dialog.addEventListener('close',clear);
  button.onclick=async()=>{
    clear();
    try{
      await navigator.clipboard.writeText(url);
      if(!dialog.open)return;
      button.textContent='Link copied';
      timer=setTimeout(clear,2300);
    }catch{
      if(!dialog.open)return;
      field.value=url;field.hidden=false;
      field.focus();field.select();
    }
  };
}
