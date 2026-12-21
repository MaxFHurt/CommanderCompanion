// Phase 14 batch 62 (agent A): Ignite Memories (random reveal, damage = its mana value), Hope-Ender Coatl (counter an opponent's spell
// unless THEY pay), Cosmic Crucible (four mana in any combination of colors), Wall of Nets (exile creatures it blocked at end of combat).
//   node tests/node/b287.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, rarity: 'common', layout: 'normal', image_uris: {} });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b287-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield, hand = (t, i = 0) => t.P(i).deck.hand;
const gather = (t, r, b, answer, who = 0) => { const seen = []; gatherRequirements(t.game, { player: t.P(who), sourceName: 'Test Card', cancellable: false }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d, seen.length - 1); }); return seen; };
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };

section('Ignite Memories: reveal a random card, damage equal to its mana value');
{
  const txt = "Target player reveals a card at random from their hand. Ignite Memories deals damage to that player equal to that card's mana value.";
  const r = comp(txt, 'Ignite Memories');
  check('supported', r.supported && !r.unsupported.length && r.effects[0].kind === 'b172A-reveal-damage', JSON.stringify(r.unsupported));
  check('one player target', r.requirements.length === 1 && r.requirements[0].kind === 'player');
  check('another name for the source stays by hand', !comp(txt.replace('Ignite Memories deals', 'Bogus Card deals'), 'Ignite Memories').supported);
  const t = base(); mk(t, 1, 'hand', SC('Big', 'Creature — Giant', '', { mv: 5, p: 5, t: 5 }));
  const l0 = t.P(1).life, l1 = t.P(0).life;
  apply(t, r, { player0: t.P(1).playerId });
  check('the target player takes 5, I take none', t.P(1).life === l0 - 5 && t.P(0).life === l1, `${l0} -> ${t.P(1).life}`);
  const t2 = base(); const l2 = t2.P(1).life; apply(t2, r, { player0: t2.P(1).playerId });
  check('empty hand: no damage', t2.P(1).life === l2);
  const t3 = base(); mk(t3, 1, 'hand', SC('Forest', 'Basic Land — Forest')); const l3 = t3.P(1).life; apply(t3, r, { player0: t3.P(1).playerId });
  check('a land (mana value 0): no damage', t3.P(1).life === l3);
  const t4 = base(); mk(t4, 0, 'hand', SC('Three', 'Sorcery', '', { mv: 3 })); const l4 = t4.P(0).life; apply(t4, r, { player0: t4.P(0).playerId });
  check('may target myself: damage to me', t4.P(0).life === l4 - 3);
}

section('Hope-Ender Coatl: counter target spell an opponent controls unless THEY pay {1}');
{
  const r = comp('Counter target spell an opponent controls unless they pay {1}.', 'Hope-Ender Coatl');
  check('supported, unless-pays then counter-spell, only opposing spells are targets', r.supported && r.effects[0].kind === 'unless-pays' && r.effects[0].b172Aspell && r.effects[1].kind === 'counter-spell' && r.requirements[0].notYours, JSON.stringify(r.effects));
  check('a different cost is carried', comp('Counter target spell an opponent controls unless they pay {3}.').effects[0].cost === '{3}');
  const d = scryfallToDefinition(SC('Hope-Ender Coatl', 'Creature — Eldrazi Snake', 'Devoid\nFlash\nWhen you cast this spell, counter target spell an opponent controls unless they pay {1}.\nFlying', { p: 3, t: 3, mv: 3, cost: '{2}{U}' }));
  const an = analyzeDefinitionSupport(d);
  check('the card is automated', !an.unsupported.length, JSON.stringify(an.unsupported));
  // the whole game path: P1 flashes in Hope-Ender in response to P0's Lightning Bolt; P0 (not P1) is asked to pay {1}
  for (const [pays, label] of [[false, 'unpaid: Bolt is countered'], [true, 'paid: Bolt resolves']]) {
    const g = newGame(['rakdos', 'simic'], { autoPass: false }); g.keepAll();
    g.give(0, 'Mountain', 'battlefield'); g.give(0, 'Mountain', 'battlefield');
    for (let k = 0; k < 3; k++) g.give(1, 'Island', 'battlefield');
    const coatl = mk(g, 1, 'hand', SC('Hope-Ender Coatl', 'Creature — Eldrazi Snake', 'Devoid\nFlash\nWhen you cast this spell, counter target spell an opponent controls unless they pay {1}.\nFlying', { p: 3, t: 3, mv: 3, cost: '{2}{U}', keywords: ['Flash', 'Flying'] }));
    g.give(0, 'Lightning Bolt');
    g.do(0, { type: 'play', instanceId: g.hand(0, 'Lightning Bolt').instanceId });
    g.answer(g.decision().options.find(o => o.playerId === g.P(1).playerId).id);
    const life0 = g.P(1).life;
    g.do(1, { type: 'play', instanceId: coatl.instanceId });
    let guard = 0, asked = null;
    while (guard++ < 12 && (g.decision() || g.game.stack.length)) {
      const d = g.decision();
      if (d) {
        if (/pay/i.test(d.title || d.prompt || '') ) { asked = d.playerId; g.answer(pays ? d.options.find(o => /pay/i.test(o.label) && !/not|don/i.test(o.label))?.id ?? d.options[0].id : d.options[d.options.length - 1].id); }
        else if (d.options?.length) g.answer(d.options.find(o => o.label === 'Lightning Bolt' || o.sub != null)?.id ?? d.options[0].id);
        else break;
      } else g.try(g.game.players.findIndex(p => p.playerId === g.game.flow.priority?.holderId), { type: 'pass' });
    }
    check(`${label} (P0 is asked to pay: ${asked === g.P(0).playerId})`, asked === g.P(0).playerId && (pays ? g.P(1).life === life0 - 3 : g.P(1).life === life0), JSON.stringify({ asked, life: [life0, g.P(1).life], stack: g.game.stack.length }));
  }
}

section('Cosmic Crucible: four mana in any combination of colors');
{
  const r = comp('Add four mana in any combination of colors.', 'Cosmic Crucible');
  check('supported, four colour choices', r.supported && r.effects.length === 4 && r.requirements.length === 4 && r.requirements.every(q => q.kind === 'color'), JSON.stringify(r.unsupported));
  const t = base(); const cols = ['R', 'R', 'G', 'U'];
  gather(t, r, {}, (d, i) => cols[i]);
  const b = {}; gather(t, r, b, (d, i) => cols[i]);
  apply(t, r, b);
  const pool = t.P(0).mana.floating || {};
  const total = Object.values(pool).reduce((a, x) => a + (Number(x) || 0), 0);
  check('four mana in the pool', total === 4, JSON.stringify(pool));
  check('chosen colours: two R, one G, one U', (pool.R || 0) === 2 && (pool.G || 0) === 1 && (pool.U || 0) === 1, JSON.stringify(pool));
  const d = scryfallToDefinition(SC('Cosmic Crucible', 'Enchantment', 'At the beginning of your first main phase, add four mana in any combination of colors.', {}));
  check('trigger form is automated', !analyzeDefinitionSupport(d).unsupported.length, JSON.stringify(analyzeDefinitionSupport(d).unsupported));
}

section('Wall of Nets: at end of combat exile all creatures blocked by it');
{
  const r = comp('Exile all creatures blocked by this creature.', 'Wall of Nets');
  check('supported', r.supported && !r.unsupported.length && r.effects[0].kind === 'b172A-exile-blocked');
  check('another creature name stays by hand', !comp('Exile all creatures blocked by Bogus Wall.', 'Wall of Nets').supported);
  const t = base();
  const wall = mk(t, 1, 'battlefield', SC('Wall of Nets', 'Creature — Wall', 'At end of combat, exile all creatures blocked by this creature.', { p: 0, t: 3 }));
  const wall2 = mk(t, 1, 'battlefield', SC('Other Wall', 'Creature — Wall', '', { p: 0, t: 3 }));
  const a1 = mk(t, 0, 'battlefield', SC('Bear A', 'Creature — Bear', '', { p: 2, t: 2 })), a2 = mk(t, 0, 'battlefield', SC('Bear B', 'Creature — Bear', '', { p: 2, t: 2 })), a3 = mk(t, 0, 'battlefield', SC('Bear C', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.combatState = { attackers: [a1, a2, a3].map(a => ({ instanceId: a.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId })), blocks: { [t.P(1).playerId]: { confirmed: true, assignments: [{ attackerId: a1.instanceId, blockerId: wall.instanceId }, { attackerId: a2.instanceId, blockerId: wall.instanceId }, { attackerId: a3.instanceId, blockerId: wall2.instanceId }] } } };
  queueTriggers(t.game, { type: 'end-combat', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  const rows = pendingFor(t, wall);
  check('the end-of-combat trigger is queued (on any player\'s turn)', rows.length === 1, String(rows.length));
  const rr = comp(rows[0].effectText || rows[0].abilityText, 'Wall of Nets');
  check('trigger text compiles', rr.supported && !rr.unsupported.length, JSON.stringify(rr.unsupported));
  apply(t, rr, { ...triggerBindings(t.game, rows[0]), sourceId: wall.instanceId }, 1);
  const names = bf(t, 0).map(c => t.game.cardDefinitions[c.definitionId]?.name);
  check('the two creatures it blocked are exiled', !names.includes('Bear A') && !names.includes('Bear B'), JSON.stringify(names));
  check('the one the other wall blocked stays', names.includes('Bear C'));
  check('the walls stay', bf(t, 1).length >= 2);
}
done();
