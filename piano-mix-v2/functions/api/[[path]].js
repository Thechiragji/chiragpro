const PRICE=19900, EVENTS=new Set(['visit','first_play','upgrade_view','checkout_started','purchase','record','session_saved','export','login']);
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
class ApiError extends Error{constructor(status,message){super(message);this.status=status}}
const fail=(n,m)=>{throw new ApiError(n,m)};
const required=(e,n)=>{if(!e[n])fail(503,'Service configuration incomplete');return e[n]};
const test=e=>e.PAYMENTS_ENABLED==='test'&&e.RAZORPAY_KEY_ID?.startsWith('rzp_test_');
const configured=e=>!!((test(e)||(e.PAYMENTS_ENABLED==='true'&&e.RAZORPAY_KEY_ID?.startsWith('rzp_live_')))&&e.RAZORPAY_KEY_SECRET&&e.RAZORPAY_WEBHOOK_SECRET&&e.SUPABASE_URL&&e.SUPABASE_ANON_KEY&&e.SUPABASE_SERVICE_ROLE_KEY&&e.PUBLIC_URL);
const safeId=(id,prefix)=>typeof id==='string'&&new RegExp('^'+prefix+'_[A-Za-z0-9]{5,64}$').test(id);
const bearer=req=>{const m=req.headers.get('Authorization')?.match(/^Bearer (\S+)$/);if(!m)fail(401,'Sign in first');return m[1]};
async function request(url,opts){const r=await fetch(url,opts);let j;try{j=await r.json()}catch{j=null}return {r,j}}
function sb(e,path,key,token,method='GET',body,extra={}){return request(required(e,'SUPABASE_URL').replace(/\/$/,'')+path,{method,headers:{apikey:key,Authorization:'Bearer '+(token||key),'Content-Type':'application/json',...extra},...(body===undefined?{}:{body:JSON.stringify(body)})})}
async function db(e,path,method='GET',body){const k=required(e,'SUPABASE_SERVICE_ROLE_KEY');const {r,j}=await sb(e,'/rest/v1/'+path,k,k,method,body,{Prefer:'return=representation'});if(!r.ok)fail(503,'Database unavailable');return j}
async function user(e,req){const {r,j}=await sb(e,'/auth/v1/user',required(e,'SUPABASE_ANON_KEY'),bearer(req));if(!r.ok||!j?.id||!j.email_confirmed_at)fail(401,'Sign in with a confirmed email');return j}
async function pro(e,id){return (await db(e,'cpm_orders?select=order_id&user_id=eq.'+encodeURIComponent(id)+'&status=eq.paid&limit=1')).length>0}
async function razor(e,path,method='GET',body){const {r,j}=await request('https://api.razorpay.com/v1/'+path,{method,headers:{Authorization:'Basic '+btoa(required(e,'RAZORPAY_KEY_ID')+':'+required(e,'RAZORPAY_KEY_SECRET')),'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});if(!r.ok)fail(503,'Payment provider unavailable');return j}
export async function verifyHmac(secret,message,signature){if(typeof signature!=='string'||!/^[a-fA-F0-9]{64}$/.test(signature))return false;const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);return crypto.subtle.verify('HMAC',key,Uint8Array.from(signature.match(/../g),x=>parseInt(x,16)),enc.encode(message))}
async function lookup(e,id){return (await db(e,'cpm_orders?order_id=eq.'+encodeURIComponent(id)+'&limit=1'))[0]}
async function reconcile(e,paymentId,expected){if(!safeId(paymentId,'pay'))fail(400,'Invalid payment');const p=await razor(e,'payments/'+paymentId);if(!safeId(p.order_id,'order')||p.id!==paymentId)fail(400,'Invalid payment association');const row=await lookup(e,p.order_id);if(!row){if(expected)fail(404,'Order not found');return false}if(expected&&expected!==row.order_id)fail(400,'Payment does not match order');if(p.amount!==PRICE||p.currency!=='INR'||row.amount!==PRICE||row.currency!=='INR')fail(400,'Amount mismatch');if(row.payment_id&&row.payment_id!==p.id)fail(409,'Order already associated');const filter='cpm_orders?order_id=eq.'+encodeURIComponent(row.order_id);
 if(p.amount_refunded>0||p.status==='refunded'){await db(e,filter,'PATCH',{payment_id:p.id,status:'refunded',updated_at:new Date().toISOString()});return false}
 if(p.status!=='captured')return false;
 await db(e,filter+'&status=neq.refunded','PATCH',{payment_id:p.id,status:'paid',updated_at:new Date().toISOString()});return pro(e,row.user_id)}
async function body(req){const raw=await req.text();if(raw.length>32768)fail(413,'Request too large');let d;try{d=JSON.parse(raw)}catch{fail(400,'Invalid JSON')}if(!d||typeof d!=='object'||Array.isArray(d))fail(400,'Invalid JSON');return d}
function creds(d){if(typeof d.email!=='string'||d.email.length>254||!d.email.includes('@')||typeof d.password!=='string'||d.password.length<8||d.password.length>128)fail(400,'Enter valid email and password (8+ characters)');return {email:d.email,password:d.password}}
export async function onRequest({request:req,env:e,params}){
 try{const path=Array.isArray(params.path)?params.path.join('/'):params.path,method=req.method;
 if(!['GET','POST'].includes(method))return json({error:'Method not allowed'},405);
 if(path==='config'&&method==='GET')return json({payments:configured(e),test:!!test(e)});
 if(path==='webhook'&&method==='POST'){const raw=await req.text();if(raw.length>262144)fail(413,'Request too large');if(!await verifyHmac(required(e,'RAZORPAY_WEBHOOK_SECRET'),raw,req.headers.get('X-Razorpay-Signature')))fail(401,'Invalid webhook signature');const hook=JSON.parse(raw);if(['payment.captured','order.paid','refund.processed'].includes(hook.event)){const id=hook.payload?.payment?.entity?.id||hook.payload?.refund?.entity?.payment_id;if(safeId(id,'pay'))await reconcile(e,id)}return json({ok:true})}
 if(method==='POST'&&req.headers.get('Origin')!==new URL(req.url).origin)fail(403,'Origin not allowed');
 if(path==='analytics'&&method==='POST'){const d=await body(req);if(!EVENTS.has(d.name))fail(400,'Invalid event');const source=typeof d.source==='string'&&/^[a-zA-Z0-9_-]{1,40}$/.test(d.source)?d.source:'other';await db(e,'cpm_events','POST',{name:d.name,source});return json({ok:true})}
 if(['signup','login','recover'].includes(path)&&method==='POST'){const d=await body(req),k=required(e,'SUPABASE_ANON_KEY');let route,payload;
 if(path==='recover'){if(typeof d.email!=='string'||d.email.length>254||!d.email.includes('@'))fail(400,'Invalid email');route='/auth/v1/recover?redirect_to='+encodeURIComponent(required(e,'PUBLIC_URL'));payload={email:d.email}}
 else{payload=creds(d);route=path==='signup'?'/auth/v1/signup?redirect_to='+encodeURIComponent(required(e,'PUBLIC_URL')):'/auth/v1/token?grant_type=password'}
 const {r,j}=await sb(e,route,k,null,'POST',payload);if(!r.ok)fail(r.status===429?429:400,'Authentication failed or rate limited');return json({access_token:j?.access_token||null})}
 const u=await user(e,req);
 if(path==='me'&&method==='GET')return json({pro:await pro(e,u.id)});
 if(path==='logout'&&method==='POST'){await sb(e,'/auth/v1/logout',required(e,'SUPABASE_ANON_KEY'),bearer(req),'POST');return json({ok:true})}
 if(path==='password'&&method==='POST'){const d=await body(req);if(typeof d.password!=='string'||d.password.length<8||d.password.length>128)fail(400,'Invalid password');const {r}=await sb(e,'/auth/v1/user',required(e,'SUPABASE_ANON_KEY'),bearer(req),'PUT',{password:d.password});if(!r.ok)fail(400,'Password update failed');return json({ok:true})}
 if(!configured(e))fail(503,'Payments are not activated');
 if(path==='order'&&method==='POST'){if(await pro(e,u.id))fail(409,'Already PRO');const recent=await db(e,'cpm_orders?user_id=eq.'+encodeURIComponent(u.id)+'&status=eq.created&created_at=gt.'+encodeURIComponent(new Date(Date.now()-10*60e3).toISOString())+'&order=created_at.desc&limit=1');if(recent.length){const old=await razor(e,'orders/'+recent[0].order_id);if(old.status!=='paid')return json({key:e.RAZORPAY_KEY_ID,id:old.id,amount:PRICE});fail(409,'Payment being processed; use Restore purchase')}
 const order=await razor(e,'orders','POST',{amount:PRICE,currency:'INR',receipt:'cpm_'+crypto.randomUUID().replace(/-/g,''),notes:{product:'cpm_lifetime'}});if(!safeId(order.id,'order')||order.amount!==PRICE||order.currency!=='INR')fail(503,'Order creation failed');await db(e,'cpm_orders','POST',{order_id:order.id,user_id:u.id,amount:PRICE,currency:'INR'});return json({key:e.RAZORPAY_KEY_ID,id:order.id,amount:PRICE})}
 if(path==='verify'&&method==='POST'){const d=await body(req);if(!safeId(d.razorpay_order_id,'order')||!safeId(d.razorpay_payment_id,'pay'))fail(400,'Invalid payment details');const row=await lookup(e,d.razorpay_order_id);if(!row||row.user_id!==u.id)fail(404,'Order not found');if(!await verifyHmac(required(e,'RAZORPAY_KEY_SECRET'),row.order_id+'|'+d.razorpay_payment_id,d.razorpay_signature))fail(400,'Invalid payment signature');await reconcile(e,d.razorpay_payment_id,row.order_id);return json({pro:await pro(e,u.id)})}
 if(path==='restore'&&method==='POST'){const rows=await db(e,'cpm_orders?user_id=eq.'+encodeURIComponent(u.id)+'&order=created_at.desc&limit=10');for(const row of rows){if(row.status==='refunded')continue;const payments=await razor(e,'orders/'+row.order_id+'/payments');for(const p of payments.items||[])if(p.status==='captured'||p.status==='refunded')await reconcile(e,p.id,row.order_id)}return json({pro:await pro(e,u.id)})}
 return json({error:'Not found'},404);
 }catch(err){return json({error:err instanceof ApiError?err.message:'Unexpected server error'},err instanceof ApiError?err.status:500)}
}
