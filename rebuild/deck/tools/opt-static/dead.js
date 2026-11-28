const fs=require('fs');const D=''+require('path').resolve(__dirname,'../..')+'';
const F=JSON.parse(fs.readFileSync(D+'/files.json'));
const src={};F.engine.concat(F.ui).forEach(f=>src[f]=fs.readFileSync(D+'/'+f,'utf8').split('\n'));
const flags=process.argv[2].split(',');
function blk(ls,i){// size of the statement starting at line i if it opens { ; else 1
  let d=0,st=false;for(let j=i;j<Math.min(ls.length,i+400);j++){for(const ch of ls[j]){if(ch=='{'){d++;st=true}else if(ch=='}')d--}if(st&&d<=0)return j-i+1;if(!st&&j>i+0&&/;\s*$/.test(ls[j]))return j-i+1}return 1}
let tot=0;
for(const k of flags){const re=new RegExp('UP\\.'+k+'(?![A-Za-z0-9_$])');let sum=0;const o=[];
 for(const [f,ls] of Object.entries(src))ls.forEach((l,i)=>{if(re.test(l)){const b=/^\s*(if|\}\s*else if)\b/.test(l)?blk(ls,i):1;o.push(f.replace(/^.*\//,'')+':'+(i+1)+'('+b+')');sum+=b}});
 console.log(k.padEnd(10),String(sum).padStart(4),o.join(' '));tot+=sum}
console.log('TOTAL',tot);
