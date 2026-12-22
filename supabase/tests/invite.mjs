import assert from 'node:assert/strict'
import {readRedirect,acceptInvitation} from '../../src/invite.js'
let clean=false,called=0
const redirect=hash=>readRedirect({hash,pathname:'/shodim/'},{replaceState(a,b,url){assert.equal(url,'/shodim/');clean=true}})
const user={id:'test-user'}
const success={data:{session:{user}}}
const auth={
 setSession(tokens){called++;return tokens.access_token==='mock'&&tokens.refresh_token==='refresh'?success:{error:true}},
 verifyOtp(otp){called++;return otp.type==='invite'&&otp.token_hash==='sample'?success:{error:true}}
}
assert.equal(redirect('#profile'),null)
assert.equal(clean,false)
assert.equal(await acceptInvitation(auth,redirect('#access_token=mock&refresh_token=refresh&type=invite')),user)
assert.equal(clean,true)
assert.equal(await acceptInvitation(auth,redirect('#invite=sample')),user)
assert.equal(await acceptInvitation(auth,redirect('#invite=expired')),null)
for(const hash of ['#type=invite','#error=access_denied','#access_token=mock&type=invite','#access_token=mock&refresh_token=refresh&type=recovery']){
 assert.equal(await acceptInvitation(auth,redirect(hash)),null)
}
assert.equal(called,3)
console.log('Invitation redirect tests passed')
