const fs=require('fs');const D=''+require('path').resolve(__dirname,'../..')+'';
const F=JSON.parse(fs.readFileSync(D+'/files.json'));const files=F.engine.concat(F.ui);
const src={};files.forEach(f=>src[f]=fs.readFileSync(D+'/'+f,'utf8').split('\n'));
src['work.js']=fs.readFileSync(D+'/work.js','utf8').split('\n');
const up=src['engine/upgrades.js'];let a=up.findIndex(l=>l.startsWith('const UP = {')),b=a;while(!/^};/.test(up[b]))b++;
const keys=[];for(let i=a+1;i<b;i++){const r=up[i].match(/^  (\w+): *([^,\/]+?),?\s*(\/\/.*)?$/);if(r)keys.push({k:r[1],v:r[2].trim(),c:(r[3]||'').slice(0,110),line:i+1})}
const res=[];
for(const K of keys){const re=new RegExp('UP\\.'+K.k+'(?![A-Za-z0-9_$])','g');const sites=[];
 for(const [f,ls] of Object.entries(src))ls.forEach((l,i)=>{if(f==='engine/upgrades.js'&&i>=a&&i<=b)return;const m=l.match(re);if(m)sites.push(f+':'+(i+1)+(m.length>1?'x'+m.length:''))});
 // also string-key use e.g. UP['x'] or Object.assign
 res.push({...K,n:sites.length,sites});}
const only=process.argv[2];
console.log('keys',keys.length,'unused',res.filter(r=>r.n==0).map(r=>r.k+'='+r.v).join(' '));
console.log('--- flags 0/1/2 with sites, by n');
res.filter(r=>r.n>0&&/^[012]$/.test(r.v)).sort((x,y)=>x.n-y.n).forEach(r=>console.log(r.k+'='+r.v,'n'+r.n,r.sites.join(' '),'|',r.c));
