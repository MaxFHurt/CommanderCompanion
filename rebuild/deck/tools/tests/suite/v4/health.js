// Healthy generated decks (owner, 7 Dec: "we should never generate any deck with a health problem"). Builds the 8 benchmark
// commanders without play data at Apex, Mid and Budget the way the app does (genDeck, with the health finish UP.hFin) and checks
// every health indicator as the Health tab reads it (healthread.js, shared with genhealth.js). PASS healthy, GAP a problem left.
// "over" lists too many of something, which the Health tab warns about and a built deck may have (owner, 28 Dec). ~5 min.
// Usage (from proto/tests): node v4/health.js ../candidate [UP json]   ONLY=<name part>  TIERS=apex,mid,budget
const path=require('path');const H=require('../h.js')(path.resolve(process.argv[2])),X=H.ctx,run=H.run;
if(process.argv[3]){X.__up=JSON.parse(process.argv[3]);run('Object.assign(UP,__up)');}
require('./healthread.js')(run,path.resolve(process.argv[2]));
const B=['Peter Parker // Amazing Spider-Man','Korvold, Fae-Cursed King','Oloro, Ageless Ascetic','Tatyova, Benthic Druid','Anje Falkenrath',"Atraxa, Praetors' Voice",'Kozilek, the Great Distortion','Jodah, the Unifier'];
const only=(process.env.ONLY||'').toLowerCase();let decks=0,clean=0;const tally={};
for(const n of B){ if(only&&!n.toLowerCase().includes(only))continue; run(`EDH={key:'',map:null,decks:0,state:'fail'}`);
 for(const tier of (process.env.TIERS||'apex,mid,budget').split(',')){X.__n=n;X.__t=tier;const t0=Date.now();
  const r=JSON.parse(run(`(()=>{const d={id:'g',name:'g',format:'commander',commander:'',tier:__t,aims:[],tribe:'',colors:[],aimLocked:false,cards:[],dismissed:[],auto:'commander'};setCommander(d,__n);
   genDeck(d,[],false,new Set(),__t); const e=evaluateDeck(d); const h=hrRead(d),over=hrOver(d);
   return JSON.stringify({h,over,fin:d.healthFin||null,score:e.total,n:d.cards.reduce((s,x)=>s+x.q,0),sol:!!entryOf(d,'Sol Ring')});})()`));
  decks++; if(!r.h.length) clean++; r.h.forEach(x=>{const k=x.replace(/ [\d(].*/,'');tally[k]=(tally[k]||0)+1;});
  console.log((r.h.length?'GAP ':'PASS')+' HEALTH',n.split(',')[0].slice(0,24).padEnd(25),tier.padEnd(7),'score',r.score,'n',r.n,r.sol?'':'NO SOL', 'fin',JSON.stringify(r.fin),'|',r.h.join(' | ')||'healthy',r.over.length?'(over: '+r.over.join(', ')+')':'', ((Date.now()-t0)/1000|0)+'s');}}
console.log('health:',clean,'of',decks,'healthy',JSON.stringify(tally));process.exit(clean===decks?0:1);
