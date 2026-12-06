// V4 Phase 03: Spider-Man with its cheap enter-creature count forced to 6 and 12 (weakest cards swapped out), scored with and without play data. Usage (from proto/tests): node v4/etb-target.js
const path=require('path'),fs=require('fs');const H=require('../h.js')(path.resolve('../candidate'));const X=H.ctx,run=H.run;
run('Object.assign(UP,{ledger:1,stratOpt:1,stratPayN:3})');
const N='Peter Parker // Amazing Spider-Man';
const f=['../../snapshot/edhrec/','../../data2/edhrec/'].map(p=>path.resolve(__dirname,p+H.slug(N)+'.json')).find(fs.existsSync);
const j=JSON.parse(fs.readFileSync(f)),pm={};(j.container.json_dict.cardlists||[]).forEach(L=>(L.cardviews||[]).forEach(v=>{if(v.name&&v.potential_decks)pm[v.name]=Math.max(pm[v.name]||0,v.num_decks/v.potential_decks)}));
X.__pm=pm;
for(const mode of ['data','nodata']){
  if(mode==='nodata')run(`EDH={key:'',map:null,decks:0,state:'fail'}`);else H.edh(N);
  console.log(run(`(()=>{const ETB=/When(?:ever)? [^.]{0,80}\\benters\\b|When you cast (?:this spell|CARDNAME)/i;
  const d={id:'g',name:'g',format:'commander',commander:'',tier:'apex',aims:[],tribe:'',colors:[],aimLocked:false,cards:[],dismissed:[],auto:'commander'};setCommander(d,${JSON.stringify(N)});
  const plan=buildPlan(d,[],null,new Set());d.cards=[];plan.forEach(s=>addCard(d,s.a,s.q));
  const id=ctxOf(d).ident, isE=c=>c&&/Creature/.test(frontType(c))&&c.cmc<=3&&ETB.test(c.o||'');
  const sv=c=>{try{return strValue(c,d,false)}catch(e){return 0}};
  const seen=new Set(),pool=[];for(const c of IDX.values()){if(!c||seen.has(c._n))continue;seen.add(c._n);if(tags(c).land||!legalIn(c,'commander')||!c.ci.every(x=>id.includes(x)))continue;pool.push(c)}
  const out=[];
  const meas=(lab,dd)=>{const cs=dd.cards.map(e=>find(e.n)).filter(Boolean),sp=cs.filter(c=>!tags(c).land);const e=evaluateDeck(dd),w=winCheck(dd);
    const ag=sp.reduce((a,c)=>a+(__pm[c.n]||__pm[c.n.split(' // ')[0]]||0),0)/sp.length;
    out.push(lab+': cards '+dd.cards.reduce((a,e)=>a+e.q,0)+', cheapETB '+sp.filter(isE).length+', score '+e.exact.toFixed(1)+' '+JSON.stringify(e.parts)+', routes '+w.routes.length+(w.ok?' ok':' not ok')+', agreement '+ag.toFixed(3)+' | mana: '+e.why.mana)};
  meas('as built',d);
  for(const T of [6,12]){const dd=JSON.parse(JSON.stringify(d));const cs=()=>dd.cards.map(e=>find(e.n)).filter(c=>c&&!tags(c).land);let have=cs().filter(isE).length;
    if(have<T){const inD=new Set(dd.cards.map(e=>find(e.n)&&find(e.n)._n));const add=pool.filter(c=>isE(c)&&!inD.has(c._n)).sort((a,b)=>sv(b)-sv(a)).slice(0,T-have);
      const cut=cs().filter(c=>!isE(c)&&c.n!==dd.commander).sort((a,b)=>sv(a)-sv(b)).slice(0,add.length);
      cut.forEach(c=>cutCard(dd,c.n,1));add.forEach(c=>addCard(dd,c.n,1));out.push('  T'+T+' added: '+add.map(c=>c.n).join('; ')+' | cut: '+cut.map(c=>c.n).join('; '))}
    else if(have>T){const inD=new Set(dd.cards.map(e=>find(e.n)&&find(e.n)._n));const cut=cs().filter(isE).sort((a,b)=>sv(a)-sv(b)).slice(0,have-T);
      const add=pool.filter(c=>!isE(c)&&!inD.has(c._n)).sort((a,b)=>sv(b)-sv(a)).slice(0,cut.length);
      cut.forEach(c=>cutCard(dd,c.n,1));add.forEach(c=>addCard(dd,c.n,1));out.push('  T'+T+' added: '+add.map(c=>c.n).join('; ')+' | cut: '+cut.map(c=>c.n).join('; '))}
    meas('target '+T,dd)}
  return '== '+${JSON.stringify(mode)}+'\\n'+out.join('\\n')})()`));
}
