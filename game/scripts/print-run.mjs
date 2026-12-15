import {spawn} from 'node:child_process';

export async function run(command,args,input){
  const child=spawn(command,args,{stdio:['pipe','pipe','inherit']});
  const buffers=[];
  child.stdout.on('data',buf=>buffers.push(buf));
  const done=new Promise((resolve,reject)=>{
    child.on('error',reject);
    child.on('close',(code,signal)=>code===0?resolve():reject(Error(command+' exited '+(signal||code))));
  });
  child.stdin.on('error',e=>{if(e.code!=='EPIPE')throw e;});
  child.stdin.end(input);
  await done;
  return Buffer.concat(buffers);
}
