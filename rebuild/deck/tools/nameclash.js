// Name-clash check (owner, 6 Dec 2026: "Yes to both"). The Deck Builder's scripts (files.json: data, engine, ui) all load into
// one page (and app.min.js joins them into one file), so two top-level declarations with the same name do not live side by
// side: a later `function x` silently replaces an earlier one, and a repeated const / let / class stops the page loading.
// That broke starting a deck in the browser on 6 Dec (engine planCost vs ui/upgrades.js planCost), and the Node tests could
// not see it because they load the engine without ui/. This lists every top-level name declared in more than one place.
// Usage (from rebuild/deck):  node tools/nameclash.js            exit 1 on any clash not in tools/nameclash-allow.txt
//                             node tools/nameclash.js --all      also print the allowed ones
//                             node tools/nameclash.js <deck-dir> check another copy (the branch gate); its allow-list too
// No dependencies: a small scanner that tracks strings, comments, template literals, regex literals and bracket depth, and
// reads the declarations at depth 0 (function, async function, function*, class, const / let / var with every declarator).
const fs = require('fs'), path = require('path');
const ARG = process.argv.slice(2).find(a => !a.startsWith('--'));
const DIR = ARG ? path.resolve(ARG) : path.resolve(__dirname, '..'), F = JSON.parse(fs.readFileSync(path.join(DIR, 'files.json'), 'utf8'));
const FILES = F.data.concat(F.engine, F.ui);
const KW_BEFORE_REGEX = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);

function tokens(src){
  const out = []; let i = 0, depth = 0, prev = null; const n = src.length, tstack = [];
  const push = (type, value) => { const t = {type, value, depth}; out.push(t); prev = t; };
  while (i < n){
    const c = src[i];
    if (c === '\n' || c === ' ' || c === '\t' || c === '\r'){ i++; continue; }
    if (c === '/' && src[i + 1] === '/'){ while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*'){ const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
    if (c === '"' || c === "'"){ let j = i + 1; while (j < n && src[j] !== c){ if (src[j] === '\\') j++; j++; } i = j + 1; push('str'); continue; }
    if (c === '`'){ // template literal: skip text, recurse into ${ } by tracking depth on a stack
      let j = i + 1;
      for (;;){
        if (j >= n) break;
        if (src[j] === '\\'){ j += 2; continue; }
        if (src[j] === '`'){ j++; break; }
        if (src[j] === '$' && src[j + 1] === '{'){ tstack.push(depth); depth++; i = j + 2; j = -1; break; }
        j++;
      }
      if (j >= 0){ i = j; push('str'); }
      continue;
    }
    if (c === '}' && tstack.length && tstack[tstack.length - 1] === depth - 1){ // end of ${ }: back into the template text
      depth--; tstack.pop(); let j = i + 1;
      for (;;){
        if (j >= n) break;
        if (src[j] === '\\'){ j += 2; continue; }
        if (src[j] === '`'){ j++; break; }
        if (src[j] === '$' && src[j + 1] === '{'){ tstack.push(depth); depth++; i = j + 2; j = -1; break; }
        j++;
      }
      if (j >= 0){ i = j; push('str'); }
      continue;
    }
    if (c === '/'){ // regex literal or division
      const isRe = !prev || prev.type === 'punct' && !/^[)\]}]$/.test(prev.value) || prev.type === 'id' && KW_BEFORE_REGEX.has(prev.value);
      if (isRe){ let j = i + 1, cls = false;
        while (j < n){ const d = src[j]; if (d === '\\'){ j += 2; continue; } if (d === '[') cls = true; else if (d === ']') cls = false; else if (d === '/' && !cls) break; else if (d === '\n') break; j++; }
        j++; while (j < n && /[a-z]/i.test(src[j])) j++; i = j; push('re'); continue; }
    }
    if (/[A-Za-z_$]/.test(c)){ let j = i + 1; while (j < n && /[\w$]/.test(src[j])) j++; push('id', src.slice(i, j)); i = j; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1]))){ let j = i + 1; while (j < n && /[\w.]/.test(src[j])) j++; push('num'); i = j; continue; }
    if (c === '(' || c === '[' || c === '{'){ push('punct', c); depth++; i++; continue; }
    if (c === ')' || c === ']' || c === '}'){ depth--; push('punct', c); i++; continue; }
    push('punct', c); i++;
  }
  return out;
}
// Top-level declarations of one file: [{name, kind}]
function decls(src){
  const T = tokens(src), out = [];
  for (let k = 0; k < T.length; k++){
    const t = T[k]; if (t.depth !== 0 || t.type !== 'id') continue;
    const pv = T[k - 1];
    const startOfStatement = !pv || pv.depth === 0 && pv.type === 'punct' && (pv.value === ';' || pv.value === '}') || pv.type === 'id' && pv.value === 'async' || pv.type === 'id' && pv.value === 'export';
    if (!startOfStatement) continue;
    if (t.value === 'function'){ let m = k + 1; if (T[m] && T[m].value === '*') m++; if (T[m] && T[m].type === 'id') out.push({name: T[m].value, kind: 'function'}); continue; }
    if (t.value === 'class'){ if (T[k + 1] && T[k + 1].type === 'id') out.push({name: T[k + 1].value, kind: 'class'}); continue; }
    if (t.value === 'const' || t.value === 'let' || t.value === 'var'){
      // every declarator up to the ';' at depth 0: a name (or a { } / [ ] pattern) after the keyword or after a ',' at depth 0
      let m = k + 1, expectName = true;
      for (; m < T.length; m++){
        const u = T[m];
        if (u.depth === 0 && u.type === 'punct' && u.value === ';') break;
        if (expectName){
          if (u.type === 'id') out.push({name: u.value, kind: t.value});
          else if (u.type === 'punct' && (u.value === '{' || u.value === '[')){ // pattern: names inside it at depth 1 not followed by ':'
            const d0 = u.depth; let q = m + 1;
            for (; q < T.length && !(T[q].depth === d0 && T[q].type === 'punct' && (T[q].value === '}' || T[q].value === ']')); q++)
              if (T[q].type === 'id' && T[q].depth === d0 + 1 && !(T[q + 1] && T[q + 1].value === ':') && (T[q - 1].value === ',' || T[q - 1].value === '{' || T[q - 1].value === '[' || T[q - 1].value === ':' || T[q - 1].value === '.')) out.push({name: T[q].value, kind: t.value});
            m = q;
          }
          expectName = false; continue;
        }
        if (u.depth === 0 && u.type === 'punct' && u.value === ',') expectName = true;
      }
      k = m;
    }
  }
  return out;
}
const where = new Map();
for (const f of FILES){ const src = fs.readFileSync(path.join(DIR, f), 'utf8');
  for (const d of decls(src)){ if (!where.has(d.name)) where.set(d.name, []); where.get(d.name).push({f, kind: d.kind}); } }
const ALLOWF = path.join(DIR, 'tools', 'nameclash-allow.txt');
const allow = new Set(fs.existsSync(ALLOWF) ? fs.readFileSync(ALLOWF, 'utf8').split('\n').map(l => l.replace(/#.*/, '').trim()).filter(Boolean) : []);
let bad = 0, ok = 0;
for (const [name, list] of [...where].sort()){
  if (list.length < 2) continue;
  const fatal = list.some(x => x.kind !== 'function' && x.kind !== 'var') ? ' (const/let/class: the page stops loading)' : ' (the last one wins: ' + list[list.length - 1].f + ')';
  const line = name + ': ' + list.map(x => x.f + ' ' + x.kind).join(', ') + fatal;
  if (allow.has(name)){ ok++; if (process.argv.includes('--all')) console.log('allowed  ' + line); continue; }
  bad++; console.log('CLASH    ' + line);
}
const total = [...where.values()].reduce((s, l) => s + l.length, 0);
console.log('nameclash: ' + FILES.length + ' files, ' + total + ' top-level names, ' + bad + ' clashes' + (ok ? ', ' + ok + ' allowed' : ''));
process.exitCode = bad ? 1 : 0;
