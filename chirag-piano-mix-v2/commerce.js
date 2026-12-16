'use strict';
window.Commerce=(()=>{
 let ui, demo=false; const noop=()=>{};
 function update(){document.getElementById('upgrade').textContent=demo?'PRO DEMO':'V2 PREVIEW'}
 function upgrade(){ui.dialog('Chirag Piano Mix V2 · Preview','Free and PRO feature comparison. This is a non-commercial demonstration; no checkout, sign-in or live analytics.',el=>{
 const p=document.createElement('div');p.className='commerce-form';el.append(p);
 const line=t=>{const a=document.createElement('p');a.textContent=t;p.append(a)};
 line('FREE: 25-key piano, four-channel mixer, drum pads, recording, JSON export and 3 saved sessions.');
 line('PRO concept: Soft Keys, Bright Lead, Warm Pad, MIDI/WAV export and 30 saved sessions. WAV maximum 60 seconds per export.');
 line('Try PRO features locally for free. This is not a purchased membership.');
 const btn=document.createElement('button');btn.type='button';btn.textContent=demo?'Return to FREE demo':'Try PRO demo';btn.onclick=()=>{demo=!demo;update();document.getElementById('dialog').close();ui.toast(demo?'PRO demo enabled for this tab':'FREE demo enabled')};p.append(btn);
 const a=document.createElement('a');a.href='./policies.html';a.textContent='Preview privacy information';p.append(a);
 })}
 function init(bridge){ui=bridge;document.getElementById('upgrade').onclick=upgrade;document.getElementById('profile').onclick=upgrade;update()}
 return {init,upgrade,event:noop,firstPlay:noop,pro:()=>demo,allow:()=>{if(demo)return true;upgrade();return false}};
})();