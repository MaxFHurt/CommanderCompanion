// Two devices on one save (owner, 26 Dec: "I need flawless sync across devices"): whatever each does, both end with the same
// decks as the online copy, and no edit is gone: it is in the deck or in that deck's History.
// Usage: node tests/twodev_ui.mjs [case]   OLD=<folder of an earlier release's rebuild/> also runs one device on that release.
import {createRequire} from 'module';const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PW || 'playwright');
import {spawn} from 'child_process';
const R=new URL('../..',import.meta.url).pathname;
const st=spawn('python3',['-m','http.server','4197','--bind','127.0.0.1'],{cwd:R+'/rebuild',stdio:'ignore'});
const wk=spawn('node',['cloud/dev-server.mjs','8797'],{cwd:R,stdio:'ignore'});
await new Promise(r=>setTimeout(r,1500));
const Q='?online=http://127.0.0.1:8797',B='http://127.0.0.1:4197/';
const b=await chromium.launch();
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function dev(){const c=await b.newContext({viewport:{width:1180,height:820},serviceWorkers:'block'});
 await c.route('**/*',r=>/127\.0\.0\.1/.test(r.request().url())?r.continue():r.abort());
 await c.addInitScript(()=>{localStorage.setItem('cc.welcomeDone','1')});return c.newPage();}
const mk=(id,n)=>({id,name:'Spider '+id,format:'commander',commander:'',tier:'apex',aims:[],tribe:'',colors:[],cards:[{n:'Forest',q:1},{n,q:1}],dismissed:[]});
const state=p=>p.evaluate(async()=>{const g=k=>JSON.parse(localStorage.getItem(k)||'null');const L=g('cc.deckProfile');
 const cs=x=>x&&x.decks.map(d=>d.id+':'+d.cards.map(e=>e.n).join('+')).join(' ');
 const link=g('cc-online-profile');let on=null;try{on=await fetch('http://127.0.0.1:8797/profiles/'+link.key).then(r=>r.json())}catch(e){}
 const idb=typeof profDb==='function'?await profDb('readonly',s=>s.get('profile')).catch(()=>null):null;
 return {screen:typeof S!=='undefined'&&S.profile?cs(S.profile):null,ls:cs(L),idb:idb&&cs(idb.profile),online:on&&on.backup&&cs(on.backup.deckBuilder||{decks:[]}),link:link&&link.rev,onRev:on&&on.rev,sync:(g('cc.sync.status')||{}).state};});
const hide=(p,h)=>p.evaluate(h=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});if(!h)syncAwayAt=1;document.dispatchEvent(new Event('visibilitychange'))},h);
const deckPage=async p=>{await p.goto(B+'deck/index.html'+Q);await p.waitForFunction(()=>typeof touch==='function'&&S.profile);await wait(3500)};
const edit=(p,id,n)=>p.evaluate(([id,n])=>{const d=S.profile.decks.find(x=>x.id===id);S.deckId=id;d.cards=[{n:'Forest',q:1},{n,q:1}];S.saveNow=true;touch()},[id,n]);
const only=process.argv[2]&&process.argv[2].split(','),OLD=process.env.OLD,OB='http://127.0.0.1:4196/';let n=0,bad=0;
const so=OLD&&spawn('python3',['-m','http.server','4196','--bind','127.0.0.1'],{cwd:OLD,stdio:'ignore'});await wait(600);
const check=(name,ok,extra)=>{n++;if(!ok)bad++;console.log((ok?'PASS  ':'FAIL  ')+name+(ok?'':'  '+JSON.stringify(extra)))};
const open=async(p,base=B)=>{await p.goto(base+'deck/index.html'+Q);await p.waitForFunction(()=>typeof touch==='function'&&S.profile);await settle(p)};
const link=p=>p.evaluate(()=>(JSON.parse(localStorage.getItem('cc-online-profile'))||{}).key);
// put away (saves and syncs) and brought back after a while (pulls)
const settle=async p=>{await p.evaluate(async()=>{await persist();const m=await import(new URL('../src/app/online-profile.js',location.href).href);takeSynced(await m.pushProfileNow())});await wait(350)};
const put=(p,id,cards,name)=>p.evaluate(([id,cards,name])=>{let d=S.profile.decks.find(x=>x.id===id);if(!d){d={id,name:name||id,format:'commander',commander:'',tier:'apex',aims:[],tribe:'',colors:[],cards:[],dismissed:[]};S.profile.decks.push(d);if(S.profile.example){S.profile.decks=[d];S.profile.example=false}}S.deckId=id;d.cards=cards.map(n=>({n,q:1}));touch()},[id,cards,name]);
const del=(p,id)=>p.evaluate(id=>{S.profile.decks=S.profile.decks.filter(d=>d.id!==id);PROF.gone.add(id);S.deckId=(S.profile.decks[0]||{}).id;touch()},id);
const see=p=>p.evaluate(()=>Object.fromEntries(S.profile.decks.map(d=>[d.id,d.cards.map(e=>e.n).sort().join('+')])));
const hist=(p,id)=>p.evaluate(id=>((S.profile.decks.find(d=>d.id===id)||{}).versions||[]).map(v=>v.cards.map(e=>e.n).sort().join('+')),id);
const online=async k=>{const j=await fetch('http://127.0.0.1:8797/profiles/'+k).then(r=>r.json());return Object.fromEntries((j.backup.deckBuilder||{decks:[]}).decks.map(d=>[d.id,d.cards.map(e=>e.n).sort().join('+')]))};
const eq=(a,b)=>JSON.stringify(Object.entries(a).sort())===JSON.stringify(Object.entries(b).sort());
const both=async(a,b)=>{for(const p of [a,b,a,b])await settle(p)};
const agree=async(name,a,b,want)=>{const x=await see(a),y=await see(b),o=await online(await link(a));check(name+': both devices and the online copy agree',eq(x,y)&&eq(x,o),{x,y,o});if(want)check(name+': and hold what they should',eq(x,want),{x,want})};
const cases=[];const run=(name,f,base=B)=>{if(!only||only.includes(name))cases.push(async()=>{const a=await dev(),b=await dev();try{
 await a.goto(B+'index.html'+Q);await a.waitForFunction(()=>localStorage.getItem('cc-online-profile'),null,{timeout:20000});await open(a);await put(a,'x',['Forest','One']);await put(a,'y',['Island','One']);await settle(a);
 const k=await link(a);await b.goto(base+'index.html'+Q);await b.waitForFunction(()=>window.__ccReady);await b.evaluate(async k=>{const m=await import(new URL('src/app/online-profile.js',location.href).href);await m.linkToKey(k)},k);await open(b,base);
 const s=await see(b);check(name+': the second device has the decks',s.x==='Forest+One'&&s.y==='Island+One',s);await f(a,b)}catch(e){check(name+' ran',false,e.message)}await a.context().close();await b.context().close()})};
const offline=(p,v)=>p.context().setOffline(v);
for(const [tag,base] of OLD?[['',B],['old-',OB]]:[['',B]]){
run(tag+'same-deck',async(a,b)=>{await put(a,'x',['Forest','A1']);await wait(30);await put(b,'x',['Forest','B1']);await both(a,b);await agree(tag+'same-deck',a,b,{x:'B1+Forest',y:'Island+One'});const h=[...await hist(a,'x'),...await hist(b,'x')];check(tag+'same-deck: the other edit is in History',h.includes('A1+Forest'),h)},base);
run(tag+'older-last',async(a,b)=>{await put(a,'x',['Forest','A1']);await wait(30);await put(b,'x',['Forest','B1']);await settle(b);await settle(a);await both(a,b);await agree(tag+'older-last',a,b,{x:'B1+Forest',y:'Island+One'})},base);
run(tag+'offline',async(a,b)=>{await offline(a,true);await put(a,'x',['Forest','A1']);await settle(a);await put(a,'n',['Swamp','A2']);await settle(a);await put(b,'y',['Island','B1']);await settle(b);await offline(a,false);await both(a,b);await agree(tag+'offline',a,b,{x:'A1+Forest',y:'B1+Island',n:'A2+Swamp'})},base);
run(tag+'deleted-edited',async(a,b)=>{await del(a,'x');await settle(a);await put(b,'x',['Forest','B1']);await both(a,b);await agree(tag+'deleted-edited',a,b,{x:'B1+Forest',y:'Island+One'});await del(a,'y');await both(a,b);await agree(tag+'deleted',a,b,{x:'B1+Forest'})},base);
run(tag+'stale-open',async(a,b)=>{for(let i=0;i<3;i++){await put(a,'x',['Forest','A'+i]);await settle(a)}await put(b,'y',['Island','B1']);await both(a,b);await agree(tag+'stale-open',a,b,{x:'A2+Forest',y:'B1+Island'})},base);
}
run('unsaved',async(a,b)=>{await a.evaluate(()=>{newDeck({id:'u1',name:'U1',cards:[{n:'Forest',q:1}]});touch();newDeck({id:'u2',name:'U2',cards:[{n:'Swamp',q:1}]});touch()});await put(b,'y',['Island','B1']);await both(a,b);
 const r=await a.evaluate(()=>({draft:S.draft&&S.draft.id,parked:S.profile.drafts.map(d=>d.id)}));check('unsaved: both unsaved decks are still there',r.draft==='u2'&&r.parked.includes('u1'),r);
 await a.evaluate(()=>{S.deckId='u2';handleAct('draft-save','u2')});await both(a,b);await agree('unsaved',a,b,{x:'Forest+One',y:'B1+Island',u2:'Swamp'})});
// An unsaved build is part of the save too (owner, 28 Dec: a Deadpool deck "Not saved yet" on the iPad was nowhere on the iPhone)
const gates=p=>p.evaluate(()=>{S.view='decks';S.open=false;render();return [...document.querySelectorAll('#main .gate b')].map(x=>x.textContent).filter(t=>/^Unsaved deck/.test(t))});
const start=(p,id,cards)=>p.evaluate(([id,cards])=>{newDeck({id,name:'Build '+id,cards:cards.map(n=>({n,q:1}))});touch()},[id,cards]);
const draft=(p,id)=>p.evaluate(id=>{const d=[S.draft].concat(draftsOf()).find(x=>x&&x.id===id);return d?d.cards.map(e=>e.n).sort().join('+')+(d===S.draft?' open':' parked'):null},id);
const editDraft=(p,id,cards)=>p.evaluate(([id,cards])=>{const d=takeDraft(id);S.deckId=id;d.cards=cards.map(n=>({n,q:1}));touch()},[id,cards]);
run('open-build',async(a,b)=>{await start(a,'dp',['Swamp','One']);await settle(a);await settle(b);
 check('open-build: the other device has the build',(await draft(b,'dp'))==='One+Swamp parked',await draft(b,'dp'));check('open-build: listed under My Decks there',(await gates(b)).length===1,await gates(b));check('open-build: still open on the first',(await draft(a,'dp'))==='One+Swamp open',await draft(a,'dp'));
 await editDraft(b,'dp',['Swamp','Two']);await settle(b);await settle(a);check('open-build: edited there, the first has the edit and keeps it open',(await draft(a,'dp'))==='Swamp+Two open',await draft(a,'dp'));
 await open(a);check('open-build: and after a reload',(await draft(a,'dp'))==='Swamp+Two open',await draft(a,'dp'));
 await b.evaluate(()=>{S.deckId='dp';handleAct('draft-save','dp')});await settle(b);await settle(a);check('open-build: saved there, it is a deck here and no longer unsaved',(await see(a)).dp==='Swamp+Two'&&(await draft(a,'dp'))===null&&!(await gates(a)).length,{d:await see(a),x:await draft(a,'dp')});await both(a,b);await agree('open-build',a,b)});
run('build-discarded',async(a,b)=>{await start(a,'dp',['Swamp','One']);await settle(a);await settle(b);await editDraft(b,'dp',['Swamp','One']);await settle(b);await a.evaluate(()=>{S.deckId='dp';handleAct('draft-discard','dp');const c=document.querySelector('#confirm [data-act="conf-yes"]');if(c)c.click()});await both(a,b);
 check('build-discarded: gone on both',(await draft(a,'dp'))===null&&(await draft(b,'dp'))===null,[await draft(a,'dp'),await draft(b,'dp')])});
run('build-saved-edited',async(a,b)=>{await start(a,'dp',['Swamp','One']);await settle(a);await settle(b);await a.evaluate(()=>{S.deckId='dp';handleAct('draft-save','dp')});await wait(30);await editDraft(b,'dp',['Swamp','Two']);await settle(a);await both(a,b);
 check('build-saved-edited: one deck with the newer edit, not two',(await see(a)).dp==='Swamp+Two'&&(await draft(a,'dp'))===null&&(await draft(b,'dp'))===null,{a:await see(a),x:[await draft(a,'dp'),await draft(b,'dp')]});await agree('build-saved-edited',a,b)});
// a build started on a release that kept it only in cc.deckDraft (the owner's iPad): it goes up when the page opens, with no edit
run('build-before-update',async(a,b)=>{await a.evaluate(async()=>{newDeck({id:'dp',name:'Build dp',cards:[{n:'Swamp',q:1}]});touch();await persist();const p=JSON.parse(localStorage.getItem('cc.deckProfile'));p.drafts=[];localStorage.setItem('cc.deckProfile',JSON.stringify(p));const r=await profDb('readonly',s=>s.get('profile'));r.profile.drafts=[];await profDb('readwrite',s=>s.put(r,'profile'));PROF.dirty=false;clearTimeout(LIVE.t)});
 await open(a);await settle(b);check('build-before-update: still open there, and on the other device',(await draft(a,'dp'))==='Swamp open'&&(await draft(b,'dp'))==='Swamp parked',[await draft(a,'dp'),await draft(b,'dp')])});
// away with no connection: a build changed offline goes over when it is back, also after closing the app in between
run('build-offline',async(a,b)=>{await start(a,'dp',['Swamp','One']);await both(a,b);await a.context().route('**/profiles/**',r=>r.abort());await editDraft(a,'dp',['Swamp','Off']);await settle(a);await open(a);await put(b,'y',['Island','B1']);await settle(b);await a.context().unroute('**/profiles/**');await open(a);await both(a,b);
 check('build-offline: the offline edit is on both',(await draft(a,'dp'))==='Off+Swamp open'&&(await draft(b,'dp'))==='Off+Swamp parked',[await draft(a,'dp'),await draft(b,'dp')]);await agree('build-offline',a,b,{x:'Forest+One',y:'B1+Island'})});
if(OLD)run('build-old-release',async(a,b)=>{await start(a,'dp',['Swamp','One']);await both(a,b);check('build-old-release: the older release lists the build',(await draft(b,'dp'))==='One+Swamp parked',await draft(b,'dp'));await editDraft(b,'dp',['Swamp','Old']);await both(a,b);check('build-old-release: opening it there does not take it from here',(await draft(a,'dp'))!==null,await draft(a,'dp'));
 await b.evaluate(()=>{S.deckId='dp';handleAct('draft-save','dp')});await both(a,b);await both(a,b);check('build-old-release: saved there, it is a deck here with the edit',(await see(a)).dp==='Old+Swamp'&&(await draft(a,'dp'))===null,[await see(a),await draft(a,'dp')])},OB);
// an unsaved deck can be exported (owner, 28 Dec), and discarded from the same menu, by real taps
run('build-export',async(a)=>{await start(a,'dp',['Swamp','One']);await a.evaluate(()=>{document.querySelector('#modal').hidden=true;render()});const tap=q=>a.evaluate(q=>document.querySelector(q).click(),q);
 await tap('#main [data-act="deck-more"]');await wait(300);await tap('#deck-more [data-act="export-open"]');await wait(300);const t=await a.evaluate(()=>(document.querySelector('#exp-box')||{}).value||'');check('build-export: the list of an unsaved deck',/1 Swamp/.test(t)&&/1 One/.test(t),t);
 await a.evaluate(()=>{document.querySelector('#modal').hidden=true});await tap('#main [data-act="deck-more"]');await wait(300);await tap('#deck-more [data-act="draft-discard"]');await wait(500);const ask=await a.evaluate(()=>document.body.innerText.includes('Discard this unsaved deck?'));check('build-export: Discard asks first',ask&&(await draft(a,'dp'))!==null,ask)});
// the same cards can show another total on each device: prices are each device's own, the cards are not
run('same-cards',async(a,b)=>{await both(a,b);const f=p=>p.evaluate(()=>S.profile.decks.map(d=>d.id+':'+JSON.stringify(d.cards)).sort().join());check('same-cards: card for card the same, printings too',(await f(a))===(await f(b)),[await f(a),await f(b)])});
// One deck, one price (owner, 28 Dec: Maximum Chaos read $333 on the iPad and $327 on the iPhone). Part of that deck, its printings
// priced by each device at its own time; then one device reads new prices, as opening a card's window does.
const CHAOS=`1 Agent Venom (SPM) 49|1 Along the Crooked Way (HOB) 60|1 Arcane Signet (TMC) 57|1 Avengers Tower (MSH) 260|1 Black Cat, Cunning Thief (SPM) 52|1 Blasphemous Act (1756)|1 Carnage, Crimson Chaos (SPM) 125|1 Dark Ritual (TMC) 131|1 Deadly Rollick (SLD) 1754|1 Lightning Greaves (382)|1 Maximum Carnage (SPM) 83|9 Mountain|1 Orcish Bowmasters (LTR) 103|1 Pain 101 (TMT) 69|1 Saw in Half (SLD) 1755|1 Sol Ring (288)|10 Swamp|1 Trading Post (M13) 220|1 Command Tower (SOC) 129|1 The Darkness Crystal (FIN) 96`.split('|').map(l=>{const m=l.match(/^(\d+) (.*?)(?: \((\w+)\)(?: (\S+))?)?$/);return Object.assign({n:m[2],q:+m[1]},m[4]?{psc:m[3].toLowerCase(),pcn:m[4],pp:1}:{})});
const priced=(p,ago,x)=>p.evaluate(async([ago,x])=>{const at=Date.now()-ago*3600e3;DBINFO={source:'full',count:LIB.length,ts:at,px:''};window.loadPrices=async()=>{};PINS.at=new Map();PINPX.clear();
 pinsNeeded().forEach((_,k)=>{PINS.at.set(k,[at,2+x]);PINPX.set(k,2+x)});LIB.forEach(c=>{if(c.p!=null)c.p=Math.round((c.p+x)*100)/100});if(typeof priceSoon==='function')priceSoon();await new Promise(r=>setTimeout(r,500))},[ago,x]);
const total=p=>p.evaluate(()=>Math.round(deckPrice(S.profile.decks.find(d=>d.id==='mc')).price*100)/100);
const code=p=>p.evaluate(()=>typeof deckCode==='function'?deckCode(S.profile.decks.find(d=>d.id==='mc')):null);
run('one-price',async(a,b)=>{await a.evaluate(c=>{S.profile.decks.push({id:'mc',name:'Maximum Chaos',format:'commander',commander:'Deadpool, Trading Card',cmdSet:'sld',cmdCn:'1753',tier:'apex',aims:[],tribe:'',colors:[],cards:c,dismissed:[]});S.saveNow=true;touch()},CHAOS);await both(a,b);
 await priced(a,20,0);await priced(b,3,0.25);await both(a,b);await wait(500);let x=[await total(a),await total(b)];check('one-price: read at different times, one total',x[0]===x[1]&&x[0]>0,x);const first=x[0];
 const was=await see(b);await a.evaluate(async()=>{const k='ltr/103';if(typeof pinRead==='function')pinRead(k,30);else PINPX.set(k,30);const c=find('Swamp');newerPrices(c,[{id:'zz',p:0.4}]);await new Promise(r=>setTimeout(r,500))});await both(a,b);await wait(500);
 x=[await total(a),await total(b)];check('one-price: a price read on one device reaches the other',x[0]===x[1]&&x[0]>first,[x,first]);check('one-price: no deck was edited by it',eq(was,await see(b)),await see(b));
 const u=await b.evaluate(()=>[UNDO.stack.length,S.profile.decks.find(d=>d.id==='mc').updatedAt]),v=await a.evaluate(()=>S.profile.decks.find(d=>d.id==='mc').updatedAt);check('one-price: and Undo has no step for it',u[0]===0&&u[1]===v,[u,v]);
 let k=[await code(a),await code(b)];check('one-price: the same deck code on both',k[0]&&k[0]===k[1],k);await a.evaluate(()=>{const d=S.profile.decks.find(d=>d.id==='mc');d.cards.find(e=>e.n==='Swamp').q=9;S.saveNow=true;touch()});check('one-price: another code once a card changes',(await code(a))!==k[1],k[1]);
 await b.evaluate(()=>{S.deckId='mc';S.view='decks';S.open=true;S.tab='hist';render();openDeckMore('mc')});check('one-price: the code is shown in the deck\'s menu',await b.evaluate(()=>/Deck code \w{4} · synced/.test(document.querySelector('#deck-more').textContent)),await b.evaluate(()=>document.querySelector('#deck-more').textContent.slice(0,200)))});
run('two-builds',async(a,b)=>{await start(a,'da',['Swamp']);await start(b,'db',['Island']);await both(a,b);const r=[await draft(a,'da'),await draft(a,'db'),await draft(b,'da'),await draft(b,'db')];check('two-builds: each device keeps its own open and has the other',r.join()==='Swamp open,Island parked,Swamp parked,Island open',r)});
run('editing-meanwhile',async(a,b)=>{await b.evaluate(()=>{S.profile.library={'Sol Ring':{n:'Sol Ring',q:1}};touch()});await start(b,'db',['Island']);await settle(b);
 await a.evaluate(async()=>{await persist();const m=await import(new URL('../src/app/online-profile.js',location.href).href);const st=await m.pushProfileNow();const d=S.profile.decks.find(x=>x.id==='x');S.deckId='x';d.cards=[{n:'Forest',q:1},{n:'A1',q:1}];touch();clearTimeout(saveT);await takeSynced(st);await persist()});
 await both(a,b);const r=await a.evaluate(()=>!!(S.profile.library||{})['Sol Ring']);check('editing-meanwhile: the collection and builds from the other device survive an edit made as they come in',r&&(await draft(a,'db'))==='Island parked'&&(await see(b)).x==='A1+Forest',[r,await draft(a,'db'),await see(b)])});
run('cut-off',async(a,b)=>{await put(a,'x',['Forest','A1']);await a.route('**/profiles/**',async r=>{if(r.request().method()==='PUT'){await r.fetch().catch(()=>{});await r.abort()}else await r.continue()}); // it arrived, the answer did not
 await settle(a);await a.unroute('**/profiles/**');await put(a,'x',['Forest','A2']);await put(b,'y',['Island','B1']);await open(a);await both(a,b);await agree('cut-off',a,b,{x:'A2+Forest',y:'B1+Island'})});
run('full',async(a,b)=>{for(const p of [a,b])await p.evaluate(()=>{let i=0;for(const s of [200000,20000,1000,50])try{for(;;i++)localStorage.setItem('zz.'+i,'x'.repeat(s))}catch(e){}});await put(a,'x',['Forest','A1',...Array.from({length:98},(_,i)=>'Card number '+i)]);await settle(a);await put(b,'y',['Island','B1',...Array.from({length:98},(_,i)=>'Card number '+i)]);await both(a,b);await open(a);await open(b);await agree('full',a,b);const s=await see(a);check('full: both edits are there',s.x.includes('A1')&&s.y.includes('B1'),s)});
run('random',async(a,b)=>{let seed=+(process.env.SEED||7);const rnd=k=>(seed=(seed*16807)%2147483647)%k;const last={};for(let i=0;i<24;i++){const p=[a,b][rnd(2)],id=['x','y','z'][rnd(3)],c='R'+i;await put(p,id,['Forest',c]);last[id]='Forest+'+c;await wait(5);const w=rnd(4);if(w===1)await settle(p);if(w===2)await offline(p,true);if(w===3)await offline(p,false);if(rnd(9)===0)await a.evaluate(()=>1)}
 await offline(a,false);await offline(b,false);await both(a,b);await agree('random',a,b,last)});
run('both-open',async(a,b)=>{await put(a,'x',['Forest','A1']);await wait(8000);check('both-open: an edit goes up while the deck stays open',(await online(await link(a))).x==='A1+Forest');
 await b.evaluate(()=>{dispatchEvent(new Event('pointerdown'));LIVE.at=0});await wait(19000);const s=await see(b);check('both-open: and shows on the other open device by itself',s.x==='A1+Forest',s);
 await put(b,'x',['Forest','A1','B1']);await wait(8000);await settle(a);await agree('both-open',a,b,{x:'A1+B1+Forest',y:'Island+One'})});
for(let i=0;i<cases.length;i+=2)await Promise.all(cases.slice(i,i+2).map(f=>f()));
await b.close();st.kill();wk.kill();if(so)so.kill();
console.log(`${n-bad} of ${n} checks passed`);process.exit(bad?1:0);
