// Run locally with the secret key in the process environment. Never commit generated links.
const {SUPABASE_URL, SUPABASE_SECRET_KEY, SITE_URL, INVITE_EMAIL}=process.env
if(!SUPABASE_URL || !SUPABASE_SECRET_KEY || !SITE_URL || !INVITE_EMAIL) throw Error('Set local environment variables per README.')
const endpoint=new URL('/auth/v1/admin/generate_link',SUPABASE_URL)
const target=new URL(SITE_URL)
if(!/^[a-z0-9-]+\.supabase\.co$/.test(endpoint.hostname)||endpoint.protocol!=='https:'||target.protocol!=='https:')throw Error('Expected Supabase cloud and HTTPS site URL')
const headers={'Content-Type':'application/json',apikey:SUPABASE_SECRET_KEY}
if(SUPABASE_SECRET_KEY.startsWith('eyJ'))headers.Authorization='Bearer '+SUPABASE_SECRET_KEY
const response=await fetch(endpoint,{method:'POST',headers,redirect:'error',body:JSON.stringify({type:'invite',email:INVITE_EMAIL})})
const result=await response.json()
if(!response.ok||!result.hashed_token)throw Error('Invitation failed. Check project and existing user. HTTP '+response.status)
target.hash=new URLSearchParams({invite:result.hashed_token}).toString()
process.stdout.write(target.href+'\n')
