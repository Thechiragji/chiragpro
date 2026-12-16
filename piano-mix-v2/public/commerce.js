'use strict';
window.Commerce=(()=>{
let token='',paid=false,ui,first=false,config={payments:false},consent=false;
try{token=sessionStorage.getItem('cpm-token')||'';consent=localStorage.getItem('cpm-analytics')==='yes'}catch{}
const $=id=>document.getElementById(id), api=async(path,data,auth=true)=>{
 const r=await fetch('./api/'+path,{method:data===undefined?'GET':'POST',headers:{...(data!==undefined?{'Content-Type':'application/json'}:{}),...(auth&&token?{Authorization:'Bearer '+token}:{})},...(data===undefined?{}:{body:JSON.stringify(data)})});
 let j;try{j=await r.json()}catch{throw Error('Backend not connected')};if(!r.ok)throw Error(j.error||'Request failed');return j;
};
function store(t){token=t;try{if(t)sessionStorage.setItem('cpm-token',t);else sessionStorage.removeItem('cpm-token')}catch{}}
function update(){$('upgrade').textContent=paid?'PRO ✓':'FREE · PRO'}
function event(name){if(consent)api('analytics',{name,source:(new URLSearchParams(location.search).get('utm_source')||'direct').slice(0,40)},false).catch(()=>{})}
async function refresh(){paid=false;if(token){try{paid=(await api('me')).pro===true}catch{}}update()}
function button(p,l,fn){let b=document.createElement('button');b.type='button';b.textContent=l;b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch(e){ui.toast(e.message)}finally{b.disabled=false}};p.append(b);return b}
function text(p,t){const el=document.createElement('p');el.textContent=t;p.append(el)}
function input(p,type,placeholder){const el=document.createElement('input');el.type=type;el.placeholder=placeholder;el.setAttribute('aria-label',placeholder);p.append(el);return el}
function loadCheckout(){return new Promise((res,rej)=>{if(window.Razorpay)return res();let s=document.createElement('script');s.src='https://checkout.razorpay.com/v1/checkout.js';s.onload=res;s.onerror=()=>rej(Error('Checkout unavailable'));document.head.append(s)})}
async function purchase(){if(!config.payments||!token)throw Error('Sign in; payments must be enabled');event('checkout_started');await loadCheckout();const o=await api('order',{});new Razorpay({key:o.key,amount:o.amount,currency:'INR',order_id:o.id,name:'Chirag Piano Mix',description:'Lifetime PRO',handler:async d=>{try{let j=await api('verify',d);await refresh();if(j.pro)event('purchase');ui.toast(j.pro?'PRO unlocked':'Payment pending capture');upgrade()}catch(e){ui.toast(e.message+' — try Restore purchase')}}}).open()}
function upgrade(){event('upgrade_view');ui.dialog(paid?'Chirag Piano Mix PRO':'Upgrade to PRO · ₹199','One-time purchase. Free piano, mixer, drum pads, recording and JSON export remain available.',el=>{
 const p=document.createElement('div');p.className='commerce-form';el.append(p);
 text(p,'PRO includes Soft Keys, Bright Lead, Warm Pad, MIDI/WAV export and up to 30 saved sessions (free: 3). WAV max 60 seconds per export.');
 if(!config.payments)text(p,'Preview: checkout not activated. No money will be collected.');if(config.test)text(p,'TEST MODE — no real payment.');
 if(!token){const em=input(p,'email','Email'),pw=input(p,'password','Password (8+ characters)');const auth=async mode=>{const j=await api(mode,{email:em.value.trim(),password:pw.value},false);if(j.access_token){store(j.access_token);await refresh();event('login');upgrade()}else ui.toast('Check email to confirm signup, then sign in')};button(p,'Sign in',()=>auth('login'));button(p,'Create account',()=>auth('signup'));button(p,'Reset password',async()=>{await api('recover',{email:em.value.trim()},false);ui.toast('Check your email if the account exists')})}
 else{if(!paid)button(p,'Buy PRO · ₹199',purchase).disabled=!config.payments;button(p,'Restore purchase',async()=>{await api('restore',{});await refresh();upgrade()});button(p,'Sign out',async()=>{try{await api('logout',{})}finally{store('');paid=false;update();upgrade()}})}
 button(p,consent?'Analytics ON · disable':'Analytics OFF · enable',()=>{consent=!consent;try{localStorage.setItem('cpm-analytics',consent?'yes':'no')}catch{}if(consent)event('visit');upgrade()});
 button(p,'Share app',async()=>{const url=new URL('./',location.href).href+'?utm_source=share';if(navigator.share)await navigator.share({title:'Chirag Piano Mix',url});else{await navigator.clipboard.writeText(url);ui.toast('Link copied')}});
 const a=document.createElement('a');a.href='./policies.html';a.textContent='Privacy / terms / support';a.target='_blank';a.rel='noopener';p.append(a);
 })}
function init(bridge){ui=bridge;$('upgrade').onclick=upgrade;$('profile').onclick=upgrade;update();api('config',undefined,false).then(x=>config=x).catch(()=>{});refresh();event('visit');const h=new URLSearchParams(location.hash.slice(1));if(h.get('type')==='recovery'&&h.get('access_token')){store(h.get('access_token'));history.replaceState(null,'',location.pathname);ui.dialog('Reset password','Choose a new password.',el=>{const pw=input(el,'password','New password');button(el,'Save password',async()=>{await api('password',{password:pw.value});await refresh();upgrade()})})}}
return {init,event,upgrade,pro:()=>paid,allow:()=>{if(paid)return true;upgrade();return false},firstPlay:()=>{if(!first){first=true;event('first_play')}}};
})();