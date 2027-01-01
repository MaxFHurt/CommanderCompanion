// The commander's goal (engine/cmdgoal.js; owner, 1 Jan 2027). node v4/cmdgoal.js ../candidate
const path = require('path'), H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), run = H.run, js = JSON.stringify;
let bad = 0;
const T = (id, ok, info) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + id + (info ? ' · ' + info : '')); };
run(`EDH={key:'',map:null,decks:0,state:'fail'};var gd=(n,k,no)=>({id:'g',name:'g',format:'commander',commander:find(n).n,cards:[],aims:[],tribe:'',colors:[],dismissed:[],goal:k?{c:find(n).n,k,no:no||cgAvoid(find(n),k)}:undefined})`);
const WANT = {'Deadpool, Trading Card': 'enter', 'Peter Parker // Amazing Spider-Man': 'cheap.legendary', 'Krenko, Mob Boss': 'tap', 'Syr Konrad, the Grim': 'dies', 'Isshin, Two Heavens as One': 'attack', 'Talrand, Sky Summoner': 'cast.is',
  'Edgar Markov': 'cast.Vampire', 'Teysa Karlov': 'dies', 'Nekusar, the Mindrazer': 'theydraw', 'Omnath, Locus of Creation': 'land', 'Muldrotha, the Gravetide': 'grave', 'Kinnan, Bonder Prodigy': 'mana', 'Chatterfang, Squirrel General': 'arrive', 'Ghalta, Primal Hunger': ''};
const w = Object.keys(WANT).filter(n => run(`((cgFinds(find(${js(n)}))[0]||{}).k||'')`) !== WANT[n]);
T('GOAL-01 the goal is read from the commander\'s text', !w.length, w.join('; '));
// [commander, goal, card, 'up' it serves the goal, 'bad' it works against it, '' neither]
const CARDS = [['Deadpool, Trading Card', 'enter', 'Twinflame', 'up'], ['Deadpool, Trading Card', 'enter', 'Helm of the Host', 'up'], ['Deadpool, Trading Card', 'enter', 'Blasphemous Act', 'bad'], ['Deadpool, Trading Card', 'enter', 'Toxic Deluge', 'bad'],
  ['Deadpool, Trading Card', 'enter', 'Withering Curse', 'bad'], ['Deadpool, Trading Card', 'enter', 'Agent Venom', 'bad'], ['Deadpool, Trading Card', 'enter', 'Phyrexian Arena', 'bad'], ['Deadpool, Trading Card', 'enter', 'Black Market Connections', 'bad'],
  ['Deadpool, Trading Card', 'enter', 'Bolas\'s Citadel', 'bad'], ['Deadpool, Trading Card', 'enter', 'Vandalblast', ''], ['Deadpool, Trading Card', 'enter', 'Fiery Confluence', ''], ['Deadpool, Trading Card', 'enter', 'Exploding Barrel', ''], ['Deadpool, Trading Card', 'enter', 'Dark Ritual', ''],
  ['Deadpool, Trading Card', 'enter', 'Golden Argosy', 'up'], ['Krenko, Mob Boss', 'tap', 'Thornbite Staff', 'up'], ['Krenko, Mob Boss', 'tap', 'Relentless Assault', ''], ['Krenko, Mob Boss', 'tap', 'Dragon\'s Hoard', ''], ['Krenko, Mob Boss', 'tap', 'Impact Tremors', 'up'],
  ['Krenko, Mob Boss', 'tap', 'Blasphemous Act', 'bad'], ['Isshin, Two Heavens as One', 'attack', 'Aggravated Assault', 'up'], ['Isshin, Two Heavens as One', 'attack', 'Sol Ring', ''], ['Teysa Karlov', 'dies', 'Viscera Seer', 'up'], ['Teysa Karlov', 'dies', 'Rest in Peace', 'bad'],
  ['Peter Parker // Amazing Spider-Man', 'cheap.legendary', 'Koma, Cosmos Serpent', 'up'], ['Omnath, Locus of Creation', 'land', 'Azusa, Lost but Seeking', 'up'], ['Edgar Markov', 'cast.Vampire', 'Captivating Vampire', 'up']];
const c = CARDS.filter(([n, k, x, v]) => run(`(c=>{if(!c)return 'gone';const r=cgRead(c,gd(${js(n)},${js(k)}));return r.bad?'bad':r.v>=0.5?'up':''})(find(${js(x)}))`) !== v);
T('GOAL-02 cards are read as serving the goal, against it, or neither', !c.length, CARDS.length + ' cards' + (c.length ? ', wrong: ' + c.map(x => x[2]).join('; ') : ''));
T('GOAL-03 no goal, no effect; a goal kept for another commander does nothing', run(`(()=>{const a=gd('Deadpool, Trading Card'),b=Object.assign(gd('Krenko, Mob Boss'),{goal:{c:'Deadpool, Trading Card',k:'enter',no:['wipe']}}),c=find('Blasphemous Act');return [a,b].every(d=>!cgBad(c,d)&&mustOk(c,d)&&!cgFit(c,d)&&cgKey(d)===''&&targetsOf(d,ctxOf(d)).wipe>0)})()`));
T('GOAL-04 a confirmed goal stops its opposites: no wipes wanted by Health, none offered, flagged in the deck', run(`(()=>{const d=gd('Deadpool, Trading Card','enter'),c=find('Blasphemous Act');return targetsOf(d,ctxOf(d)).wipe===0&&!mustOk(c,d)&&/works against your goal/.test((cardClash(c,d)||{}).say)&&apexKey(d)!==apexKey(gd('Deadpool, Trading Card'))})()`));
process.exit(bad ? 1 : 0);
