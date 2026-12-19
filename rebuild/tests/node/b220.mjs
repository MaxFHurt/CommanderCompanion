// Batch 149 (agent C): new readers, each played through the real engine.   node tests/node/b220.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { definitionFor } from '../../src/engine/effects.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b220-def-${++uid}`;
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
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };

section('Scarab God / Lazotep Quarry: exile a creature card, token copy that is a 4/4 black Zombie');
{
  const txt = "Exile target creature card from a graveyard. Create a token that's a copy of it, except it's a 4/4 black Zombie.";
  const r = comp(txt, 'The Scarab God');
  check('compiles', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'graveyard-target', JSON.stringify(r));
  const t = base();
  const card = mk(t, 1, 'graveyard', SC('Grizzly Test', 'Creature — Bear', 'Trample', { p: 2, t: 2, colors: ['G'], keywords: ['Trample'] }));
  const n0 = t.P(0).deck.battlefield.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: card.instanceId });
  const tok = t.P(0).deck.battlefield[t.P(0).deck.battlefield.length - 1];
  const d = t.game.cardDefinitions[tok.definitionId];
  check('one token for the activator', t.P(0).deck.battlefield.length === n0 + 1 && tok.token === true);
  check('card was exiled from the graveyard', !t.P(1).deck.graveyard.some(c => c.instanceId === card.instanceId) && (t.P(1).deck.exile || []).some(c => c.instanceId === card.instanceId));
  check('copy keeps the name and rules text', d.name === 'Grizzly Test' && /Trample/.test(d.oracleText), JSON.stringify(d));
  check('4/4 black Zombie', d.power === '4' && d.toughness === '4' && d.colors.join() === 'B' && /Creature — Zombie$/.test(d.typeLine) && !/Bear/.test(d.typeLine), JSON.stringify(d));
  // negative: target gone -> no token
  const n1 = t.P(0).deck.battlefield.length;
  applyEffects(t.game, t.P(0).playerId, r.effects.slice(1), { sourceId: null, [r.requirements[0].bind]: 'nonexistent' });
  check('no card exiled: no token', t.P(0).deck.battlefield.length === n1);
}
{
  const r = comp("Exile target creature card with mana value X from your graveyard. Create a token that's a copy of it, except it's a 4/4 black Zombie. Activate only as a sorcery.", 'Lazotep Quarry');
  check('Lazotep Quarry wording compiles', r.supported && r.effects.length === 2, JSON.stringify(r));
}

section('Allosaurus Shepherd: Elves get base 5/5 and become Dinosaurs');
{
  const txt = 'Until end of turn, each Elf creature you control has base power and toughness 5/5 and becomes a Dinosaur in addition to its other creature types.';
  const r = comp(txt, 'Allosaurus Shepherd');
  check('compiles', r.supported && r.effects.length === 1, JSON.stringify(r));
  const t = base();
  const elf = mk(t, 0, 'battlefield', SC('Elf Test', 'Creature — Elf Shaman', '', { p: 1, t: 1 }));
  const gob = mk(t, 0, 'battlefield', SC('Goblin Test', 'Creature — Goblin', '', { p: 2, t: 2 }));
  const oelf = mk(t, 1, 'battlefield', SC('Their Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const dp = c => effectivePower(c, definitionFor(t.game, c), t.game);
  check('your Elf is 5/5 Dinosaur Elf', dp(elf) === 5 && /Dinosaur/.test(definitionFor(t.game, elf).typeLine) && /Elf/.test(definitionFor(t.game, elf).typeLine), definitionFor(t.game, elf).typeLine + ' ' + dp(elf));
  check('your Goblin is unchanged', dp(gob) === 2 && !/Dinosaur/.test(definitionFor(t.game, gob).typeLine));
  check("opponent's Elf is unchanged", dp(oelf) === 1 && !/Dinosaur/.test(definitionFor(t.game, oelf).typeLine));
}
section('Tezzeret the Seeker: artifacts become 5/5 artifact creatures');
{
  const r = comp('Artifacts you control become artifact creatures with base power and toughness 5/5 until end of turn.', 'Tezzeret the Seeker');
  check('compiles', r.supported && r.effects.length === 1, JSON.stringify(r));
  const t = base();
  const art = mk(t, 0, 'battlefield', SC('Rock', 'Artifact', ''));
  const ench = mk(t, 0, 'battlefield', SC('Charm', 'Enchantment', ''));
  const oart = mk(t, 1, 'battlefield', SC('Their Rock', 'Artifact', ''));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const ty = c => definitionFor(t.game, c).typeLine;
  check('your artifact is an artifact creature 5/5', /Artifact Creature|Creature Artifact/.test(ty(art)) && effectivePower(art, definitionFor(t.game, art), t.game) === 5, ty(art));
  check('enchantment and opponent artifact unchanged', !/Creature/.test(ty(ench)) && !/Creature/.test(ty(oart)));
}

section('Valakut Exploration: exiled cards to graveyards, that much damage to each opponent');
{
  const txt = "put them into their owner's graveyard, then this enchantment deals that much damage to each opponent.";
  const r = comp(txt, 'Valakut Exploration');
  check('compiles', r.supported && r.effects.length === 2, JSON.stringify(r));
  const t = base();
  const src = mk(t, 0, 'battlefield', SC('Valakut Exploration', 'Enchantment', ''));
  const a = mk(t, 0, 'exile', SC('Card A', 'Instant', '')), b = mk(t, 0, 'exile', SC('Card B', 'Creature — Bear', '', { p: 1, t: 1 }));
  for (const c of [a, b]) c.exiledBy = src.instanceId;
  src.linkedExile = [a.instanceId, b.instanceId];
  const life = t.P(1).life, mine = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
  check('both cards went to their owner graveyard', t.P(0).deck.graveyard.filter(c => [a.instanceId, b.instanceId].includes(c.instanceId)).length === 2);
  check('opponent lost 2, you lost nothing', t.P(1).life === life - 2 && t.P(0).life === mine, `${life} -> ${t.P(1).life}`);
  // negative: nothing exiled with it -> no damage
  const l2 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
  check('no cards: no damage', t.P(1).life === l2);
}

section('Hedge Shredder / Colossal Grave-Reaver: the cards of a milled batch');
{
  const { triggerBindings } = await import('../../src/game/ops.js');
  const { gatherB149C } = await import('../../src/engine/effects-b149C.js');
  const lib = (t, i, cards) => { for (const c of cards) { const x = mk(t, i, 'library', c); const L = t.P(i).deck.remainingLibrary; L.splice(L.indexOf(x), 1); L.unshift(x); } };
  const rig = (txt, x = 'Creature — Dragon') => { const t = base(); const src = mk(t, 0, 'battlefield', SC('Src', x, txt, { p: 2, t: 2 })); return { t, src }; };
  const millThree = r => { lib(r.t, 0, [SC('L1', 'Land'), SC('E1', 'Creature — Elf', '', { p: 1, t: 1 }), SC('L2', 'Land')]); applyEffects(r.t.game, P0(r.t), compileEffectText('Mill three cards.', { sourceName: 'X' }).effects, { sourceId: null, onEvent: e => queueTriggers(r.t.game, e) }); return (r.t.game.pendingTriggers || []).filter(x => x.sourceId === r.src.instanceId); };
  var P0 = t => t.P(0).playerId;
  { // Hedge Shredder
    const r = rig('Whenever one or more land cards are put into your graveyard from your library, put them onto the battlefield tapped.');
    const trg = millThree(r);
    check('one trigger for the batch, with both lands', trg.length === 1 && (trg[0].event.cardIds || []).length === 2, JSON.stringify(trg.map(x => x.event)));
    const b = triggerBindings(r.t.game, trg[0]);
    const eff = compileEffectText(trg[0].effectText, { sourceName: 'Src' });
    check('effect compiles', eff.supported && eff.effects[0].kind === 'b149C-batch-put', JSON.stringify(eff));
    applyEffects(r.t.game, P0(r.t), eff.effects, { ...b });
    const bf = r.t.P(0).deck.battlefield.filter(c => c.tapped && /^L[12]$/.test(r.t.game.cardDefinitions[c.definitionId]?.name));
    check('both lands entered tapped', bf.length === 2, `${bf.length}`);
    check('the creature stays in the graveyard', r.t.P(0).deck.graveyard.some(c => r.t.game.cardDefinitions[c.definitionId]?.name === 'E1'));
  }
  { // Colossal Grave-Reaver
    const r = rig('Whenever one or more creature cards are put into your graveyard from your library, put one of them onto the battlefield.');
    lib(r.t, 0, [SC('E1', 'Creature — Elf', '', { p: 1, t: 1 }), SC('E2', 'Creature — Elf', '', { p: 2, t: 2 }), SC('L1', 'Land')]);
    applyEffects(r.t.game, P0(r.t), compileEffectText('Mill three cards.', { sourceName: 'X' }).effects, { sourceId: null, onEvent: e => queueTriggers(r.t.game, e) });
    const trg = (r.t.game.pendingTriggers || []).filter(x => x.sourceId === r.src.instanceId);
    check('one trigger with both creatures', trg.length === 1 && (trg[0].event.cardIds || []).length === 2, JSON.stringify(trg.map(x => x.event)));
    const eff = compileEffectText(trg[0].effectText, { sourceName: 'Src' });
    check('effect asks for one card', eff.supported && eff.requirements[0]?.kind === 'b149C-event-pick', JSON.stringify(eff));
    const b = triggerBindings(r.t.game, trg[0]);
    let asked = null;
    gatherB149C(r.t.game, {}, eff.requirements[0], b, (key, fn) => { asked = fn(); return asked.options[1].id ?? asked.options[1].value ?? asked.options[1].instanceId; }, 'k', 't', {}, { cardOption: (g, c) => ({ id: c.instanceId, label: r.t.game.cardDefinitions[c.definitionId]?.name }) });
    check('player is asked to pick between the two', asked && asked.options.length === 2, JSON.stringify(asked));
    const pickedId = b.b149Cpick;
    applyEffects(r.t.game, P0(r.t), eff.effects, { ...b });
    check('only the picked creature entered', r.t.P(0).deck.battlefield.filter(c => c.instanceId === pickedId).length === 1 && r.t.P(0).deck.graveyard.filter(c => /^E[12]$/.test(r.t.game.cardDefinitions[c.definitionId]?.name)).length === 1);
  }
  { // other wording still fires per card
    const r = rig('Whenever one or more creature cards are put into your graveyard from your library, create a 2/2 black Zombie creature token.');
    const trg = millThree(r);
    check('Sidisi-style effect: still one trigger, no card ids needed', trg.length === 1 && !(trg[0].event.cardIds));
  }
}

section('Firemane Commando: another player attacks with two or more, draws if none attacked you');
{
  const { triggerBindings } = await import('../../src/game/ops.js');
  const text = 'Whenever another player attacks with two or more creatures, they draw a card if none of those creatures attacked you.';
  const go = mkAttacks => {
    const t = base(); const attacks = mkAttacks(t.P(0).playerId); const src = mk(t, 0, 'battlefield', SC('Commando', 'Creature — Angel', text, { p: 2, t: 2 }));
    const opp = t.P(1).playerId;
    queueTriggers(t.game, { type: 'attackers-declared', controllerId: opp, attackers: attacks.map(a => a.id), defenders: [...new Set(attacks.map(a => a.defenderId))], attacks });
    const trg = (t.game.pendingTriggers || []).filter(x => x.sourceId === src.instanceId);
    if (!trg.length) return { fired: 0 };
    const eff = compileEffectText(trg[0].effectText, { sourceName: 'Commando' });
    const h0 = t.P(1).deck.hand.length, m0 = t.P(0).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, eff.effects, { ...triggerBindings(t.game, trg[0]) });
    return { fired: trg.length, supported: eff.supported, theirs: t.P(1).deck.hand.length - h0, mine: t.P(0).deck.hand.length - m0, me: t.P(0).playerId };
  };
  let r = go(me => [{ id: 'a1', defenderId: me, targetId: null }, { id: 'a2', defenderId: me, targetId: null }]);
  check('both attack me: no draw', r.fired === 1 && r.supported && r.theirs === 0 && r.mine === 0, JSON.stringify(r));
  r = go(me => [{ id: 'a1', defenderId: 'some-third-player', targetId: null }, { id: 'a2', defenderId: 'some-third-player', targetId: null }]);
  check('both attack someone else: the attacker draws, not me', r.theirs === 1 && r.mine === 0, JSON.stringify(r));
  r = go(me => [{ id: 'a1', defenderId: 'some-third-player', targetId: null }, { id: 'a2', defenderId: me, targetId: null }]);
  check('one of them attacks me: no draw', r.theirs === 0, JSON.stringify(r));
  r = go(me => [{ id: 'a1', defenderId: me, targetId: 'my-planeswalker' }, { id: 'a2', defenderId: me, targetId: 'my-planeswalker' }]);
  check('attacking only my planeswalker is not attacking me: draw', r.theirs === 1, JSON.stringify(r));
  r = go(me => [{ id: 'a1', defenderId: 'some-third-player', targetId: null }]);
  check('a single attacker: no trigger', r.fired === 0, JSON.stringify(r));
}

section('Jaxis, the Troublemaker: token copy with haste and a dies trigger, sacrificed at the next end step');
{
  const txt = 'Create a token that\'s a copy of another target creature you control. It gains haste and "When this token dies, draw a card." Sacrifice it at the beginning of the next end step. Activate only as a sorcery.';
  const r = comp(txt, 'Jaxis, the Troublemaker');
  check('compiles', r.supported && r.effects[0].kind === 'copy-token' && r.effects[0].except.haste && /draw a card/.test(r.effects[0].except.extraText) && r.effects[1].kind === 'delay', JSON.stringify(r));
  const t = base();
  const bear = mk(t, 0, 'battlefield', SC('Bear Test', 'Creature — Bear', 'Vigilance', { p: 2, t: 2, keywords: ['Vigilance'] }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: bear.instanceId });
  const tok = t.P(0).deck.battlefield[t.P(0).deck.battlefield.length - 1];
  const d = t.game.cardDefinitions[tok.definitionId];
  check('token copy has haste and the dies trigger text, and the original text', tok.token && /When this token dies, draw a card\./.test(d.oracleText) && /Vigilance/.test(d.oracleText) && d.keywords.some(k => /haste/i.test(k)), JSON.stringify(d));
  check('the original is not changed', !/draw a card/.test(t.game.cardDefinitions[bear.definitionId].oracleText));
  check('a delayed sacrifice is waiting', (t.game.delayedTriggers || []).length >= 1);
  moveCard(t.game, tok.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  const pend = (t.game.pendingTriggers || []).filter(x => x.sourceId === tok.instanceId);
  check('when the token dies its trigger goes on the waiting list, and it draws', pend.length === 1 && /draw a card/i.test(pend[0].effectText), JSON.stringify(pend.map(x => x.effectText)));
}

done();
