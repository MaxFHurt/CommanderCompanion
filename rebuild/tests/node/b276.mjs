// Phase 14 batch 58 (agent B): typed "When you discard a <type> card this way" after a loot (Evie Frye, Narset), the comma "then you may discard" form,
// "You may pay {2} and sacrifice a token. If you do, …" (Killer Service) and Occult Epiphany.   node tests/node/b276.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b276-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const pid = (t, i) => t.P(i).playerId;
const gy = (t, i) => t.P(i).deck.graveyard.map(c => c.name || t.game.cardDefinitions[c.definitionId]?.name);

const EVIE = "Draw a card, then discard a card. When you discard a creature card this way, target creature you control can't be blocked this turn.";
const NARSET = "Draw a card, then you may discard a card. When you discard a nonland card this way, Narset deals damage equal to that card's mana value to target creature or planeswalker.";
const KILLER = 'You may pay {2} and sacrifice a token. If you do, create a 4/4 green Rhino Warrior creature token.';
const OCCULT = 'Draw X cards, then discard X cards. Create a 1/1 white Spirit creature token with flying for each card type among cards discarded this way.';

section('compile');
for (const s of [EVIE, NARSET, KILLER, OCCULT, 'Draw a card, then you may discard a card.']) check(`supported: ${s.slice(0, 60)}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
check('a typed "When you discard" after a different first sentence stays by hand', !comp("Scry 2. Draw a card, then discard a card. When you discard a creature card this way, you gain 2 life.").effects.some(e => e.test === 'b168B-discarded-type'));
check('Killer Service with "another" noun stays by hand', !comp('You may pay {2} and sacrifice a Food. If you do, draw a card.').supported);

section('Evie Frye: only a creature card discarded makes the target unblockable');
for (const kind of ['Creature — Elf', 'Instant', 'Land']) {
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('Runner', 'Creature — Elf', '', { p: 1, t: 1 }));
  const d = mk(t, 0, 'hand', SC('Discarded ' + kind, kind, '', { p: kind.startsWith('Creature') ? 2 : null, t: kind.startsWith('Creature') ? 2 : null }));
  const r = comp(EVIE); const b = r.requirements.find(q => q.kind === 'target').bind;
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, discardCards0: [d.instanceId], [b]: mine.instanceId });
  const rest = JSON.stringify((t.game.combatRestrictions || t.game.restrictions || mine.restrictions || mine) ).includes('cant-be-blocked') || JSON.stringify(mine).includes('cant-be-blocked') || JSON.stringify(t.game).includes('cant-be-blocked');
  check(`${kind} discarded: ${kind.startsWith('Creature') ? 'unblockable' : 'nothing'}`, rest === kind.startsWith('Creature'), String(rest));
}

section('Narset: "you may discard" and a nonland card deals its mana value');
{
  const r = comp(NARSET); const yn = r.requirements.find(q => q.kind === 'yes-no').bind, tg = r.requirements.find(q => q.kind === 'target').bind;
  for (const [label, may, type, cmc, dmg] of [['declined', false, 'Sorcery', 4, 0], ['a sorcery (4)', true, 'Sorcery', 4, 4], ['a land', true, 'Land', 0, 0]]) {
    const t = base(); const foe = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 9 }));
    const d = mk(t, 0, 'hand', SC('Disc', type, '', { cmc }));
    t.game.cardDefinitions[d.definitionId].manaValue = cmc;
    applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, [yn]: may, [tg]: foe.instanceId, discardCards0: may ? [d.instanceId] : [] });
    check(`Narset ${label}: ${dmg} damage`, Number(foe.damageMarked || 0) === dmg && (may ? gy(t, 0).includes('Disc') : !gy(t, 0).includes('Disc')), `${foe.damageMarked} ${gy(t, 0)}`);
  }
}

section('Killer Service: pay {2} and sacrifice a token');
{
  const r = comp(KILLER);
  const rhinos = t => t.P(0).deck.battlefield.filter(c => c.token && /Rhino/.test(definitionName(t, c))).length;
  const definitionName = (t, c) => (t.game.cardDefinitions[c.definitionId]?.typeLine || '') + (c.name || '');
  const sel = r.requirements.find(q => q.kind === 'card-selection');
  check('the sacrifice only offers tokens', sel.filter === 'permanent|token', JSON.stringify(sel));
  for (const paid of [false, true]) {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Killer Service', 'Enchantment'));
    const nontoken = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    const tok = mk(t, 0, 'battlefield', SC('Goblin', 'Token Creature — Goblin', '', { p: 1, t: 1 })); tok.token = true;
    const before = t.P(0).deck.battlefield.length;
    applyEffects(t.game, pid(t, 0), r.effects, { sourceId: src.instanceId, mayPaid: paid, [sel.bind]: [tok.instanceId] });
    const bf = t.P(0).deck.battlefield;
    if (paid) check('paid: the token is sacrificed, the Bear stays, a 4/4 arrives', !bf.some(c => c.instanceId === tok.instanceId) && bf.some(c => c.instanceId === nontoken.instanceId) && bf.length === before && bf.some(c => c.token && c.instanceId !== tok.instanceId), `${before} -> ${bf.length}`);
    else check('not paid: nothing sacrificed, nothing made', bf.some(c => c.instanceId === tok.instanceId) && bf.length === before, `${before} -> ${bf.length}`);
  }
}

section('Occult Epiphany: a token for each card type among ALL the discarded cards');
{
  const r = comp(OCCULT);
  const t = base();
  const a = mk(t, 0, 'hand', SC('Dragon', 'Creature — Dragon', '', { p: 1, t: 1 })), b = mk(t, 0, 'hand', SC('Relic Land', 'Artifact Land')), c2 = mk(t, 0, 'hand', SC('Bolt', 'Instant')), d = mk(t, 0, 'hand', SC('Golem', 'Artifact Creature — Golem', '', { p: 1, t: 1 }));
  const tk = () => t.P(0).deck.battlefield.filter(c => c.token).length, n0 = tk();
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: null, X: 4, discardCards0: [a.instanceId, b.instanceId, c2.instanceId, d.instanceId] });
  check('creature, artifact, land, instant (artifact creature and artifact land overlap): 4 Spirits', tk() - n0 === 4, `${tk() - n0}`);
  const t2 = base(); const e = mk(t2, 0, 'hand', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 })), f = mk(t2, 0, 'hand', SC('Elf2', 'Creature — Elf', '', { p: 1, t: 1 }));
  const n1 = t2.P(0).deck.battlefield.filter(c => c.token).length;
  applyEffects(t2.game, pid(t2, 0), r.effects, { sourceId: null, X: 2, discardCards0: [e.instanceId, f.instanceId] });
  check('two creature cards: 1 Spirit', t2.P(0).deck.battlefield.filter(c => c.token).length - n1 === 1);
  const t3 = base(); const n2 = t3.P(0).deck.battlefield.filter(c => c.token).length;
  applyEffects(t3.game, pid(t3, 0), r.effects, { sourceId: null, X: 0, discardCards0: [] });
  check('X = 0: no Spirits', t3.P(0).deck.battlefield.filter(c => c.token).length === n2);
}

section('"Until end of turn, whenever …" reads like "Whenever … this turn" (Subira, Benefactor\'s Draught)');
{
  const SUB = 'Until end of turn, whenever a creature you control with power 2 or less deals combat damage to a player, draw a card.';
  const BEN = 'Untap all creatures. Until end of turn, whenever a creature an opponent controls blocks, draw a card.';
  for (const s of [SUB, BEN]) check(`supported: ${s.slice(0, 50)}`, comp(s).supported && comp(s).effects.some(e => e.kind === 'b128C-watch'), JSON.stringify(comp(s).unsupported));
  check('a second watcher sentence the reader cannot place keeps the card by hand', !comp('Until end of turn, whenever a creature you control dies, exile the top card of your library.').supported);
  const r = comp(SUB);
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Subira', 'Creature — Human', '', { p: 2, t: 2 }));
  applyEffects(t.game, pid(t, 0), r.effects, { sourceId: src.instanceId });
  const drain = () => { let n = 0; for (const row of [...(t.game.pendingTriggers || [])]) { if (!/delayed effect/.test(row.abilityText || '')) continue; applyEffects(t.game, row.controllerId, row.compiled.effects, { ...triggerBindings(t.game, row), sourceId: row.sourceId }); n++; } t.game.pendingTriggers = (t.game.pendingTriggers || []).filter(x => !/delayed effect/.test(x.abilityText || '')); return n; };
  const hand = () => t.P(0).deck.hand.length, lib0 = () => t.P(0).deck.remainingLibrary.length;
  const hit = (power, owner = 0) => { const c = mk(t, owner, 'battlefield', SC('Hitter', 'Creature — Elf', '', { p: power, t: 2 })); queueTriggers(t.game, { type: 'combat-damage-player', sourceId: c.instanceId, controllerId: pid(t, owner), playerId: pid(t, 1 - owner), amount: power, power }); return drain(); };
  const h0 = hand();
  hit(2); check('power 2 creature hits a player: a card', hand() === h0 + 1, `${h0} -> ${hand()}`);
  hit(3); check('power 3 creature: nothing', hand() === h0 + 1);
  hit(1, 1); check("an opponent's creature: nothing", hand() === h0 + 1);
  hit(1); check('another power 1 hit: a second card (it lasts the turn)', hand() === h0 + 2);
}

done();
