// Deck edits are never lost (owner, 26 Dec: "I keep losing progress on my decks"). Each case lost an edit before that fix: local
// storage full of play data, or of anything; an edit made while a sync is putting the online copy in place; a build finishing on
// a deck a sync has just replaced; Undo taking the edit times away; a page kept in the browser's memory saving its old copy;
// and a deck whose later edits are only in the device copy. Runs its own static server and test Worker.
// Usage: node tests/saves_ui.mjs [case]   (NODE_PATH or PW for playwright)
import {createRequire} from 'module';const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PW || 'playwright');
import {spawn} from 'child_process';
const R=new URL('../..',import.meta.url).pathname;
const st=spawn('python3',['-m','http.server','4198','--bind','127.0.0.1'],{cwd:R+'/rebuild',stdio:'ignore'});
const wk=spawn('node',['cloud/dev-server.mjs','8798'],{cwd:R,stdio:'ignore'});
await new Promise(r=>setTimeout(r,1500));
const Q='?online=http://127.0.0.1:8798',B='http://127.0.0.1:4198/';
const b=await chromium.launch();
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function dev(){const c=await b.newContext({viewport:{width:1180,height:820},serviceWorkers:'block'});
 await c.route('**/*',r=>/127\.0\.0\.1/.test(r.request().url())?r.continue():r.abort());
 await c.addInitScript(()=>{localStorage.setItem('cc.welcomeDone','1')});return c.newPage();}
const mk=(id,n)=>({id,name:'Spider '+id,format:'commander',commander:'',tier:'apex',aims:[],tribe:'',colors:[],cards:[{n:'Forest',q:1},{n,q:1}],dismissed:[]});
const state=p=>p.evaluate(async()=>{const g=k=>JSON.parse(localStorage.getItem(k)||'null');const L=g('cc.deckProfile');
 const cs=x=>x&&x.decks.map(d=>d.id+':'+d.cards.map(e=>e.n).join('+')).join(' ');
 const link=g('cc-online-profile');let on=null;try{on=await fetch('http://127.0.0.1:8798/profiles/'+link.key).then(r=>r.json())}catch(e){}
 const idb=typeof profDb==='function'?await profDb('readonly',s=>s.get('profile')).catch(()=>null):null;
 return {screen:typeof S!=='undefined'&&S.profile?cs(S.profile):null,ls:cs(L),idb:idb&&cs(idb.profile),online:on&&on.backup&&cs(on.backup.deckBuilder||{decks:[]}),link:link&&link.rev,onRev:on&&on.rev,sync:(g('cc.sync.status')||{}).state};});
const hide=(p,h)=>p.evaluate(h=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});if(!h)syncAwayAt=1;document.dispatchEvent(new Event('visibilitychange'))},h);
const deckPage=async p=>{await p.goto(B+'deck/index.html'+Q);await p.waitForFunction(()=>typeof touch==='function'&&S.profile);await wait(3500)};
const edit=(p,id,n)=>p.evaluate(([id,n])=>{const d=S.profile.decks.find(x=>x.id===id);S.deckId=id;d.cards=[{n:'Forest',q:1},{n,q:1}];S.saveNow=true;touch()},[id,n]);
const only=process.argv[2];let n=0,bad=0;
const check=(name,ok,extra)=>{n++;if(!ok)bad++;console.log((ok?'PASS  ':'FAIL  ')+name+(ok?'':'  '+JSON.stringify(extra)))};
// another device saves something of its own: the online copy moves on
const otherDevice=(p,f='b.want=[{n:"Sol Ring"}]')=>p.evaluate(async f=>{const k=JSON.parse(localStorage.getItem('cc-online-profile')).key;const {fetchOnlineProfile,saveOnlineProfile}=await import('/src/net/online.js');const j=await fetchOnlineProfile(k);new Function('b',f)(j.backup.deckBuilder);await saveOnlineProfile(k,j.rev,j.backup)},f);
const cases=[],run=(name,f)=>{if(!only||only===name)cases.push(async()=>{const p=await dev(),errs=[];p.on('pageerror',e=>errs.push(e.message+' '+(e.stack||'').split('\n').slice(1,4).join(' ')));
 try{await p.goto(B+'index.html'+Q);await p.waitForFunction(()=>localStorage.getItem('cc-online-profile'),null,{timeout:20000});await deckPage(p);
 await p.evaluate(d=>{S.profile={...S.profile,example:false,decks:[d]};S.deckId=d.id;touch();persist()},mk('a','V1'));await wait(200);await hide(p,true);await wait(2000);await hide(p,false);await wait(1200);
 const s=await state(p);check(name+': setup saved online',s.online==='a:Forest+V1',s);await f(p);check(name+': no page errors',!errs.length,errs)}catch(e){check(name+' ran',false,e.message)}await p.context().close()})};
const fill=(p,pre)=>p.evaluate(pre=>{let i=0;for(const s of [200000,20000,1000,50])try{for(;;i++)localStorage.setItem(pre+i,'x'.repeat(s))}catch(e){}},pre);
const V2='a:Forest+V2',grow=p=>p.evaluate(()=>{S.profile.decks[0].note='n'.repeat(5000)});
for(const [name,pre] of [['full','dc.edh.fill'],['no-room','zz.fill']])run(name,async p=>{
 await fill(p,pre);await grow(p);await edit(p,'a','V2');await wait(400);await hide(p,true);await wait(2500);let s=await state(p);
 check(name+': the edit reaches the online copy',s.online===V2,s);if(name==='full')check('full: and local storage',s.ls===V2,s);
 await otherDevice(p);await p.goto(B+'index.html'+Q);await wait(3000);await deckPage(p);s=await state(p);
 check(name+': still there after another device saves and the app opens again',s.screen===V2&&s.online===V2,s)});
run('mid-sync',async p=>{await otherDevice(p);
 await p.evaluate(()=>{const put=IDBObjectStore.prototype.put;let done=0;IDBObjectStore.prototype.put=function(v,k){if(k==='profile'&&this.transaction.db.name.includes('userdata')&&!done){done=1;const d=S.profile.decks[0];S.deckId=d.id;d.cards=[{n:'Forest',q:1},{n:'V2',q:1}];S.saveNow=true;touch()}return put.call(this,v,k)}});
 await hide(p,false);await wait(3500);let s=await state(p);check('mid-sync: an edit made while the online copy comes in is kept',s.screen===V2&&s.ls===V2,s);
 await hide(p,true);await wait(2500);s=await state(p);check('mid-sync: and goes up with the next save',s.online===V2,s)});
run('build',async p=>{await otherDevice(p,'b.decks[0].name="Renamed";b.decks[0].updatedAt=Date.now()');await p.evaluate(()=>{window.held=S.profile.decks[0];S.deckId='a'});await hide(p,false);await wait(3500);
 await p.evaluate(()=>{held.cards=[{n:'Forest',q:1},{n:'V2',q:1}];touch();persist()});await wait(400);const s=await state(p),nm=await p.evaluate(()=>S.profile.decks[0].name);
 check('build: a build that finishes after a sync lands in the deck',s.screen===V2&&s.ls===V2&&nm==='Renamed',{s,nm})});
run('first-change',async p=>{await deckPage(p);const r=await p.evaluate(()=>{S.deckId='a';UNDO.seq++;S.profile.decks[0].cards[1].n='V2';touch();return {v:(S.profile.decks[0].versions||[]).map(v=>v.cards.map(e=>e.n).join('+')),undo:UNDO.stack.length}});
 check('first-change: the first change of a visit is in History and can be undone',r.v.length===1&&r.v[0]==='Forest+V1'&&r.undo===1,r)});
run('other-deck',async p=>{const r=await p.evaluate(()=>{S.profile.decks.push({id:'b',name:'Other',format:'commander',cards:[{n:'Island',q:1}],aims:[]});touch();S.profile.decks.forEach(d=>d.updatedAt=5);S.deckId='a';S.profile.decks[1].cards.push({n:'V2',q:1});touch();return S.profile.decks.map(d=>d.updatedAt)});
 check('other-deck: an edit to a deck that is not open counts as that deck\'s edit',r[0]===5&&r[1]>1e12,r)});
run('failed',async p=>{const r=await p.evaluate(async()=>{const d=S.profile.decks[0];S.deckId='a';S.view='decks';S.open=true;render();const set=Storage.prototype.setItem,open=IDBFactory.prototype.open;
 Storage.prototype.setItem=()=>{throw new Error('full')};IDBFactory.prototype.open=()=>{throw new Error('full')};d.cards[1].n='V2';touch();await new Promise(r=>setTimeout(r,900));const said=document.querySelector('#save-note').textContent,busy=deckBusy();
 Storage.prototype.setItem=set;IDBFactory.prototype.open=open;await new Promise(r=>setTimeout(r,5500));return {said,busy,after:document.querySelector('#save-note').textContent}});const s=await state(p);
 check('failed: a save that fails is said on the deck, then goes through by itself',/^Not saved/.test(r.said)&&r.busy&&/^Saved/.test(r.after)&&s.ls===V2,{r,s})});
run('frozen',async p=>{await p.evaluate(()=>{const f=fetch;window.fetch=(u,o)=>/profiles/.test(u)&&(!o||o.method!=='PUT')?new Promise((_,no)=>o.signal&&o.signal.addEventListener('abort',()=>no(o.signal.reason))):f(u,o);const t=AbortSignal.timeout;AbortSignal.timeout=()=>t.call(AbortSignal,1500);window.unfreeze=()=>{window.fetch=f;AbortSignal.timeout=t}});
 await edit(p,'a','V2');await hide(p,true);await wait(2500);await p.evaluate(()=>unfreeze());await hide(p,true);await wait(2500);const s=await state(p);check('frozen: a request that never answers does not stop later saves',s.online===V2,s)});
run('closed',async p=>{await p.evaluate(()=>{const d=S.profile.decks[0];S.deckId='a';d.cards[1].n='V2';touch()});await p.goto(B+'index.html'+Q);let s;for(let i=0;i<20&&(s=await state(p),s.online!==V2);i++)await wait(500);check('closed: leaving right after a tap keeps the edit',s.ls===V2&&s.online===V2,s)});
run('gone',async p=>{await otherDevice(p,'b.want=[{n:"Sol Ring"}]');await hide(p,false);await wait(2500); // a pull first: the base must survive it
 await otherDevice(p,'b.decks=[];b.want=[{n:"Forest"}]');await p.evaluate(d=>{S.profile.decks.push(d);touch()},mk('n','V1'));await hide(p,true);await wait(3500);const s=await state(p);
 check('gone: a deck deleted on another device stays deleted, a new one here is kept',s.screen==='n:Forest+V1'&&s.online==='n:Forest+V1',s)});
run('unsaved',async p=>{const v=await p.evaluate(()=>{const d=newDeck({name:'New one',cards:[{n:'Forest',q:1},{n:'V1',q:1}]});touch();d.cards.pop();touch();return S.draft.versions.map(v=>v.cards.map(e=>e.n).join('+'))});
 check('unsaved: an unsaved deck keeps its History too',v.length===1&&v[0]==='Forest+V1',v)});
run('undo',async p=>{const r=await p.evaluate(()=>{const o={id:'b',name:'Other',format:'commander',cards:[{n:'Island',q:1}],aims:[],updatedAt:5};S.profile.decks.push(o);stampDecks(false);UNDO.base=null;undoMark();S.deckId='a';UNDO.seq++;S.profile.decks[0].cards[1].n='V2';touch();undoLast();return S.profile.decks.map(d=>[d.cards.map(e=>e.n).join('+'),d.updatedAt])});
 check('undo: the deck counts as edited now, the others keep their edit time',r[0][0]==='Forest+V1'&&r[0][1]>1e12&&r[1][1]===5,r)});
run('kept-page',async p=>{await p.evaluate(()=>{const L=JSON.parse(localStorage.getItem('cc.deckProfile'));L.decks[0].cards[1].n='V2';L.decks[0].updatedAt=Date.now();L.saveRev=Date.now();localStorage.setItem('cc.deckProfile',JSON.stringify(L));localStorage.setItem('cc.deckRev',JSON.stringify({rev:L.saveRev}));dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))});
 const s=await state(p);check('kept-page: a page back from the browser\'s memory takes the newer decks',s.screen===V2,s)});
run('device-copy',async p=>{await edit(p,'a','V2');await wait(300);
 await p.evaluate(()=>{const L=JSON.parse(localStorage.getItem('cc.deckProfile'));L.decks[0].cards[1].n='V1';L.decks[0].updatedAt-=60000;L.saveRev+=1000;localStorage.setItem('cc.deckProfile',JSON.stringify(L));localStorage.setItem('cc.deckRev',JSON.stringify({rev:L.saveRev}));PROF.dirty=false;clearTimeout(saveT)});
 await deckPage(p);const s=await state(p),v=await p.evaluate(()=>S.profile.decks[0].versions.map(v=>v.cards.map(e=>e.n).join('+')));check('device-copy: later edits only in the device copy come back, the other cards stay in History',s.screen===V2&&s.ls===V2&&v.includes('Forest+V1'),{s,v})});
run('both-edited',async p=>{await otherDevice(p,'b.decks[0].cards[1].n="V9";b.decks[0].updatedAt=Date.now()-1000');await edit(p,'a','V2');await hide(p,true);await wait(3500);
 const s=await state(p),v=await p.evaluate(()=>S.profile.decks[0].versions.map(v=>v.cards.map(e=>e.n).join('+')));check('both-edited: the newer edit is the deck, the other device\'s cards are in History',s.screen===V2&&s.online===V2&&v.includes('Forest+V9'),{s,v})});
for(let i=0;i<cases.length;i+=3)await Promise.all(cases.slice(i,i+3).map(f=>f()));
await b.close();st.kill();wk.kill();
console.log(`${n-bad} of ${n} checks passed`);process.exit(bad?1:0);
