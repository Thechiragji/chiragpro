const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('www/index.html','utf8'), code=html.match(/<script>([\s\S]*?)<\/script>/)[1];new vm.Script(code);
const cfg=JSON.parse(fs.readFileSync('capacitor.config.json'));assert.equal(cfg.webDir,'www');assert.ok(fs.existsSync(cfg.webDir+'/index.html'));
const store=new Map();const context=vm.createContext({console,Date,Math,setInterval:()=>{},setTimeout:()=>{},navigator:{},window:{},document:{addEventListener:()=>{}},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
vm.runInContext(code.replace(/\nrender\(\);\s*$/,'\n'),context);
function check(name,expr){assert.ok(vm.runInContext(expr,context),name);console.log('PASS '+name)}
check('fresh state', 'S.habits.length===0 && S.timer.left===1500');
check('count tracking and persistence', `(()=>{S.habits=[mk(TPL[0],0)];const h=S.habits[0];setVal(h,today(),3);return val(h,today())===3 && JSON.parse(localStorage.getItem(KEY)).log[today()][h.id]===3})()`);
check('partial day counts in rate', 'dayRate(today())===0 && rateOf(S.habits[0],30)===0');
check('backup wrapper + legacy', `(()=>{let old=JSON.parse(JSON.stringify(S));let wrapped=validateBackup({format:'chirag-backup',version:1,data:old});let plain=validateBackup(old);return wrapped.habits.length===1&&plain.log[today()][S.habits[0].id]===3})()`);
check('reject malformed log and habit', `(()=>{let n=0;for(let x of [{habits:[],log:{bad:{}}},{habits:[{id:'evil'}],log:{}},{format:'chirag-backup',version:2,data:S}]){try{validateBackup(x)}catch{n++}}return n===3})()`);
check('sanitize imported styling', `(()=>{let x=JSON.parse(JSON.stringify(S));x.habits[0].color='bad';x.habits[0].icon='<img>';let h=validateBackup(x).habits[0];return h.color===COLORS[0]&&h.icon==='🎯'})()`);
check('timer timestamp', `(()=>{S.timer.run=true;S.timer.end=Date.now()+10000;let v=tleft();S.timer.run=false;return v===10})()`);
check('demo generation and real snapshot', `(()=>{const x=JSON.stringify(S);localStorage.setItem(KEY+'_real',x);seedDemo();return S.demo&&S.habits.length===6&&validateBackup(JSON.parse(localStorage.getItem(KEY+'_real'))).habits.length===1})()`);
console.log('JavaScript syntax, webDir and isolated logic checks passed. Native and browser UI tests are not covered.');
