import { newGame, seedRandom } from './harness.mjs';
import { scryfallToDefinition } from '../../src/data/card-api.js';
seedRandom(3);
const t = newGame(['simic','simic']); t.keepAll();
const d = scryfallToDefinition({ id:'q', name:'Final Fortune', type_line:'Instant', mana_cost:'{G}{G}', oracle_text:"Take an extra turn after this one. At the beginning of that turn's end step, you lose the game.", colors:['G'], color_identity:['G'], cmc:2, layout:'normal' });
t.game.cardDefinitions.q = { ...d, definitionId:'q' };
for (let i=0;i<2;i++) t.give(0,'Forest','battlefield');
const c = t.give(0,'Forest','hand'); c.definitionId='q';
t.autoPass=true; t.do(0,{type:'play',instanceId:c.instanceId});
console.log(t.game.delayedTriggers, t.game.phase);
t.end(0); console.log(t.game.players[0].eliminated, t.game.activePlayerId===t.game.players[0].playerId, t.game.turnNumber);
for (let n=0;n<8 && !t.game.players[0].eliminated;n++){ try{t.end(0);}catch(e){console.log(e.message);break;} console.log(t.game.players[0].eliminated,t.game.turnNumber)}
