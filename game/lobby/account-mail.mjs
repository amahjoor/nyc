const subjects = {
  login:'Your Concrete Jungle sign-in code',
  register:'Verify your Concrete Jungle email',
  'link-email':'Verify your Concrete Jungle email',
  reset:'Your Concrete Jungle password reset code',
};

export function accountMailer({RESEND_API_KEY:apiKey, ACCOUNT_EMAIL_FROM:from}) {
  if (!apiKey || !from) return undefined;
  return async ({email,code,action})=>{
    const response=await fetch('https://api.resend.com/emails',{
      method:'POST',
      headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},
      body:JSON.stringify({from,to:[email],subject:subjects[action],
        text:`Your Concrete Jungle code is ${code}. It expires in 10 minutes and can be used once. If you didn’t request this code, you can ignore this email.`}),
      signal:AbortSignal.timeout(8000),
    });
    await response.body?.cancel();
    if (!response.ok) throw Error('Resend email delivery failed');
  };
}
