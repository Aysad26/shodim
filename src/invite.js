// Read the redirect once. Remove credentials from the address bar before loading the SDK.
export function readRedirect(location,history){
 const params=new URLSearchParams(location.hash.slice(1))
 if(!['invite','access_token','refresh_token','error','error_code','type'].some(k=>params.has(k)))return null
 history.replaceState({},'',location.pathname)
 if(params.has('error')||params.has('error_code'))return {}
 if(params.get('invite'))return {token_hash:params.get('invite')}
 if(params.get('type')!=='invite')return {}
 return {access_token:params.get('access_token'),refresh_token:params.get('refresh_token')}
}

export async function acceptInvitation(auth,redirect){
 let result
 if(redirect.token_hash){
  result=await auth.verifyOtp({token_hash:redirect.token_hash,type:'invite'})
 }else if(redirect.access_token&&redirect.refresh_token){
  result=await auth.setSession(redirect)
 }
 // An invalid invite must never use an existing session to reset a password.
 if(!result||result.error||!result.data?.session?.user?.id)return null
 return result.data.session.user
}
