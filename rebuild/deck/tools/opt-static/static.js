const fs=require('fs'),path=require('path');const D=''+require('path').resolve(__dirname,'../..')+'';
const F=JSON.parse(fs.readFileSync(D+'/files.json'));const files=F.engine.concat(F.ui);
const src={};files.forEach(f=>src[f]=fs.readFileSync(D+'/'+f,'utf8'));
for(const f of ['work.js','match-worker.js','index.html'])src[f]=fs.readFileSync(D+'/'+f,'utf8');
const all=Object.entries(src);
// tests too
let tests='';const walk=d=>{for(const n of fs.readdirSync(d)){const p=path.join(d,n);const s=fs.statSync(p);if(s.isDirectory()){if(n!=='archive'&&n!=='node_modules')walk(p)}else if(/\.(js|mjs|json|sh)$/.test(n)&&s.size<3e6)tests+=fs.readFileSync(p,'utf8')+'\n'}};walk(D+'/tools/tests');
const joined=all.map(x=>x[1]).join('\n');
// functions
const fnRe=/^(?:async\s+)?function\*?\s+([A-Za-z0-9_$]+)\s*\(/gm;const out=[];
for(const [f,s] of Object.entries(src)){let m;while((m=fnRe.exec(s))){const n=m[1];const re=new RegExp('(?<![A-Za-z0-9_$.])'+n.replace(/\$/g,'\\$')+'(?![A-Za-z0-9_$])','g');const cnt=(joined.match(re)||[]).length;
 // dotted uses
 const re2=new RegExp('\\.'+n.replace(/\$/g,'\\$')+'(?![A-Za-z0-9_$])','g');const c2=(joined.match(re2)||[]).length;
 const inT=(tests.match(new RegExp('(?<![A-Za-z0-9_$])'+n+'(?![A-Za-z0-9_$])','g'))||[]).length;
 if(cnt<=1){const line=s.slice(0,m.index).split('\n').length;// length
  const lines=s.split('\n');let e=line-1,depth=0,started=false;for(let i=line-1;i<lines.length;i++){for(const ch of lines[i]){if(ch=='{'){depth++;started=true}else if(ch=='}')depth--}if(started&&depth<=0){e=i;break}}
  out.push({f,n,line,len:e-line+2,dot:c2,tests:inT});}}}
out.sort((a,b)=>b.len-a.len);
console.log('UNUSED FUNCTIONS (name appears once in app sources):',out.length,'lines',out.reduce((a,b)=>a+b.len,0));
out.forEach(o=>console.log(o.f+':'+o.line,o.n,o.len,'dot'+o.dot,'tests'+o.tests));
