// Batch 43 (agent B): Exponential Growth, Vile Mutilator, Scrap Mastery, Anax, Tomik, Surge of Brilliance, Molten-Core Maestro,
// Slime Against Humanity (effects-b153B.js), played through applyEffects / queueTriggers.   node tests/node/b231.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(231);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b231-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controllerId = t.P(i).playerId; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const ON = t => e => queueTriggers(t.game, e);
function fire(t, event, extra = {}) {
  t.game.pendingTriggers = [];
  const queued = queueTriggers(t.game, event) || [];
  for (let tr; (tr = t.game.pendingTriggers.shift());) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), ...extra, onEvent: ON(t) });
  return queued;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const D = (t, c) => definitionFor(t.game, c);
const names = (t, i, zone = 'battlefield') => t.P(i).deck[zone].map(c => D(t, c)?.name);
const pw = (t, c) => effectivePower(c, D(t, c), t.game);

section('Exponential Growth: double target creature\'s power X times');
{
  const r = comp("Until end of turn, double target creature's power X times.", 'Exponential Growth');
  check('reads with one target', r.supported && r.effects[0].kind === 'b153B-double-x-times' && r.requirements.length === 1, JSON.stringify(r));
  for (const [x, want] of [[0, 3], [1, 6], [3, 24]]) {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 3, t: 3 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: c.instanceId, X: x });
    check(`X=${x}: power ${want}`, pw(t, c) === want, String(pw(t, c)));
  }
  const t = base(); const c = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 3, t: 3 })); c.counters = { '+1/+1': 1 };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: c.instanceId, X: 2 });
  check('a +1/+1 counter counts (4 -> 16)', pw(t, c) === 16, String(pw(t, c)));
}

section('Vile Mutilator: each opponent sacrifices a nontoken enchantment, then a nontoken creature');
{
  const TXT = 'Each opponent sacrifices a nontoken enchantment of their choice, then sacrifices a nontoken creature of their choice.';
  const r = comp(TXT, 'Vile Mutilator');
  check('reads: two requirements, one effect', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b153B-sacrifice-pair' && r.requirements.length === 2, JSON.stringify(r.effects));
  const [q1, q2] = r.requirements;
  check('different filters', /enchantment/.test(q1.filter) && /creature/.test(q2.filter) && q1.bind !== q2.bind);
  {
    const t = base(); const o = t.P(1).playerId;
    const e = mk(t, 1, 'battlefield', SC('Aura Thing', 'Enchantment', '')), e2 = mk(t, 1, 'battlefield', SC('Other Ench', 'Enchantment', ''));
    const c = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), c2 = mk(t, 1, 'battlefield', SC('Wolf', 'Creature — Wolf', '', { p: 3, t: 3 }));
    const tok = mk(t, 1, 'battlefield', SC('Token Guy', 'Token Creature — Goblin', '', { p: 1, t: 1 })); tok.token = true;
    const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [q1.bind]: { [o]: [e.instanceId] }, [q2.bind]: { [o]: [c.instanceId] } });
    const bf = names(t, 1);
    check('the chosen enchantment and creature are gone, the rest stay', !bf.includes('Aura Thing') && !bf.includes('Bear') && bf.includes('Other Ench') && bf.includes('Wolf') && bf.includes('Token Guy'), bf.join());
    check('my own creature is untouched', names(t, 0).includes('Mine'));
  }
  { // an enchantment creature chosen for both: it goes as the enchantment, and the creature step takes another creature (no error)
    const t = base(); const o = t.P(1).playerId;
    const ec = mk(t, 1, 'battlefield', SC('God', 'Enchantment Creature — God', '', { p: 4, t: 4, cmc: 4 }));
    const w = mk(t, 1, 'battlefield', SC('Weakling', 'Creature — Bear', '', { p: 1, t: 1, cmc: 1 })), s = mk(t, 1, 'battlefield', SC('Strong', 'Creature — Wolf', '', { p: 5, t: 5, cmc: 5 }));
    let err = null;
    try { applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [q1.bind]: { [o]: [ec.instanceId] }, [q2.bind]: { [o]: [ec.instanceId] } }); } catch (e) { err = e; }
    const bf = names(t, 1);
    check('no error, the God and one other creature are sacrificed', !err && !bf.includes('God') && bf.length === 1, `${err?.message || ''} ${bf.join()}`);
  }
  { // nothing to sacrifice: no error
    const t = base(); const o = t.P(1).playerId; let err = null;
    mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    try { applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [q1.bind]: { [o]: [] }, [q2.bind]: { [o]: [t.P(1).deck.battlefield[0].instanceId] } }); } catch (e) { err = e; }
    check('no enchantment: only the creature goes', !err && names(t, 1).length === 0, err?.message);
  }
  check('different wordings of the same type twice stay by hand', !comp('Each opponent sacrifices a creature of their choice, then sacrifices a creature of their choice.').supported || comp('Each opponent sacrifices a creature of their choice, then sacrifices a creature of their choice.').effects[0]?.kind !== 'b153B-sacrifice-pair');
}

section('Scrap Mastery: exile artifact cards from graveyards, sacrifice artifacts, put the exiled cards onto the battlefield');
{
  const r = comp('Each player exiles all artifact cards from their graveyard, then sacrifices all artifacts they control, then puts all cards they exiled this way onto the battlefield.', 'Scrap Mastery');
  check('reads', r.supported && r.effects[0].kind === 'b153B-scrap-mastery', JSON.stringify(r));
  const t = base();
  const g0 = mk(t, 0, 'graveyard', SC('Old Rock', 'Artifact', '')), g0b = mk(t, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 1, t: 1 }));
  const g1 = mk(t, 1, 'graveyard', SC('Old Gem', 'Artifact Creature — Golem', '', { p: 2, t: 2 }));
  const b0 = mk(t, 0, 'battlefield', SC('Mine Sword', 'Artifact — Equipment', '')), b1 = mk(t, 1, 'battlefield', SC('Their Vase', 'Artifact', '')), bl = mk(t, 1, 'battlefield', SC('Their Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('my battlefield: the exiled artifact is back, the sword is sacrificed', names(t, 0).includes('Old Rock') && !names(t, 0).includes('Mine Sword'), names(t, 0).join());
  check('their battlefield: their own exiled card returns under their control, the vase is sacrificed, the bear stays', names(t, 1).includes('Old Gem') && !names(t, 1).includes('Their Vase') && names(t, 1).includes('Their Bear'), names(t, 1).join());
  check('sacrificed artifacts are in the graveyards (not exiled back)', names(t, 0, 'graveyard').includes('Mine Sword') && names(t, 1, 'graveyard').includes('Their Vase') && names(t, 0, 'graveyard').includes('Dead Bear'), `${names(t, 0, 'graveyard')} | ${names(t, 1, 'graveyard')}`);
  check('the returned cards are under their owners\' control', t.P(1).deck.battlefield.find(c => D(t, c).name === 'Old Gem')?.controllerId === t.P(1).playerId);
}

section('Anax: one token, two if the creature had power 4 or greater');
{
  const TXT = 'Whenever Anax or another nontoken creature you control dies, create a 1/1 red Satyr creature token with "This token can\'t block." If the creature had power 4 or greater, create two of those tokens instead.';
  const eff = 'Create a 1/1 red Satyr creature token with "This token can\'t block." If the creature had power 4 or greater, create two of those tokens instead.';
  check('reads', comp(eff, 'Anax').supported, JSON.stringify(comp(eff, 'Anax').effects));
  check('"power 4 or greater" without a creature token stays by hand', !comp('Draw a card. If the creature had power 4 or greater, create two of those tokens instead.', 'Anax').supported);
  for (const [p, want] of [[2, 1], [3, 1], [4, 2], [7, 2]]) {
    const t = base();
    mk(t, 0, 'battlefield', SC('Anax', 'Legendary Enchantment Creature — Demigod', TXT, { p: 1, t: 3 }));
    const c = mk(t, 0, 'battlefield', SC('Victim', 'Creature — Bear', '', { p, t: 5 }));
    const before = names(t, 0).filter(n => n === 'Satyr').length;
    moveCard(t.game, c.instanceId, 'graveyard', { onEvent: ON(t) });
    for (let tr; (tr = t.game.pendingTriggers.shift());) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) });
    const made = names(t, 0).filter(n => n === 'Satyr').length - before;
    check(`a power ${p} creature dies: ${want} token${want === 1 ? '' : 's'}`, made === want, String(made));
  }
}

section('Tomik: an opponent attacks with creatures, two or more attack you and/or your planeswalkers');
{
  const TXT = 'Whenever an opponent attacks with creatures, if two or more of those creatures are attacking you and/or planeswalkers you control, that opponent loses 3 life and you draw a card.';
  const eff = 'if two or more of those creatures are attacking you and/or planeswalkers you control, that opponent loses 3 life and you draw a card.';
  check('reads', comp(eff, 'Tomik').supported, JSON.stringify(comp(eff, 'Tomik').effects));
  const mkT = () => {
    const t = base(); const tomik = mk(t, 0, 'battlefield', SC('Tomik', 'Legendary Creature — Human Advisor', TXT, { p: 2, t: 2 }));
    const pwk = mk(t, 0, 'battlefield', SC('Walker', 'Legendary Planeswalker — Jace', '')); const bat = mk(t, 0, 'battlefield', SC('Siege', 'Battle — Siege', ''));
    const third = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    return { t, tomik, pwk, bat, ids: [0, 1, 2].map(() => mk(t, 1, 'battlefield', SC('Raider', 'Creature — Bear', '', { p: 2, t: 2 })).instanceId) };
  };
  const ev = (t, ids, me, opp, atk) => ({ type: 'attackers-declared', controllerId: opp, attackers: ids, defenders: [me], attacks: atk });
  { const { t, ids } = mkT(); const me = t.P(0).playerId, op = t.P(1).playerId, l = t.P(1).life, h = t.P(0).deck.hand.length;
    fire(t, ev(t, ids, me, op, [{ id: ids[0], defenderId: me, targetId: null }, { id: ids[1], defenderId: me, targetId: null }, { id: ids[2], defenderId: me, targetId: null }]));
    check('three at me: they lose 3, I draw 1', t.P(1).life === l - 3 && t.P(0).deck.hand.length === h + 1, `${l - t.P(1).life} ${t.P(0).deck.hand.length - h}`); }
  { const { t, ids } = mkT(); const me = t.P(0).playerId, op = t.P(1).playerId, l = t.P(1).life;
    fire(t, ev(t, ids, me, op, [{ id: ids[0], defenderId: me, targetId: null }, { id: ids[1], defenderId: me, targetId: null }]));
    check('exactly two at me: it triggers', t.P(1).life === l - 3); }
  { const { t, ids, pwk } = mkT(); const me = t.P(0).playerId, op = t.P(1).playerId, l = t.P(1).life;
    fire(t, ev(t, ids, me, op, [{ id: ids[0], defenderId: me, targetId: null }, { id: ids[1], defenderId: me, targetId: pwk.instanceId }]));
    check('one at me, one at my planeswalker: it triggers', t.P(1).life === l - 3); }
  { const { t, ids } = mkT(); const me = t.P(0).playerId, op = t.P(1).playerId, l = t.P(1).life, h = t.P(0).deck.hand.length;
    fire(t, ev(t, ids, me, op, [{ id: ids[0], defenderId: me, targetId: null }]));
    check('only one attacker at me: nothing happens', t.P(1).life === l && t.P(0).deck.hand.length === h); }
  { const { t, ids, bat } = mkT(); const me = t.P(0).playerId, op = t.P(1).playerId, l = t.P(1).life;
    fire(t, ev(t, ids, me, op, [{ id: ids[0], defenderId: me, targetId: null }, { id: ids[1], defenderId: me, targetId: bat.instanceId }]));
    check('a battle I protect is not "you or a planeswalker": one counts only, no trigger', t.P(1).life === l); }
  { const { t, ids } = mkT(); const me = t.P(0).playerId, op = t.P(1).playerId, l = t.P(1).life;
    fire(t, ev(t, ids, me, op, [{ id: ids[0], defenderId: 'someone-else', targetId: null }, { id: ids[1], defenderId: 'someone-else', targetId: null }]));
    check('two creatures attacking another player: nothing', t.P(1).life === l); }
  { const { t, ids, tomik } = mkT(); const me = t.P(0).playerId, l = t.P(0).life;
    fire(t, ev(t, [tomik.instanceId], me, me, [{ id: 'a', defenderId: t.P(1).playerId }, { id: 'b', defenderId: t.P(1).playerId }]));
    check('I attack: not an opponent, no trigger', t.P(0).life === l); }
}

section('Surge of Brilliance: a card for each spell cast this turn from somewhere other than the hand');
{
  const r = comp("Paradox — Draw a card for each spell you've cast this turn from anywhere other than your hand.", 'Surge of Brilliance');
  check('reads', r.supported && r.effects[0].amount?.notFromHand === true, JSON.stringify(r.effects));
  const t = base(); const me = t.P(0);
  me.counters = { ...(me.counters || {}), castThisTurn: [{ typeLine: 'Instant', fromZone: 'hand' }, { typeLine: 'Sorcery', fromZone: 'graveyard' }, { typeLine: 'Instant', fromZone: 'exile' }, { typeLine: 'Creature', fromZone: 'hand' }] };
  const h = me.deck.hand.length; applyEffects(t.game, me.playerId, r.effects, { sourceId: null });
  check('two spells from graveyard/exile: draws two', me.deck.hand.length === h + 2, String(me.deck.hand.length - h));
  const t2 = base(); const m2 = t2.P(0); m2.counters = { ...(m2.counters || {}), castThisTurn: [{ typeLine: 'Instant', fromZone: 'hand' }] };
  const h2 = m2.deck.hand.length; applyEffects(t2.game, m2.playerId, r.effects, { sourceId: null });
  check('only a spell from hand: draws none', m2.deck.hand.length === h2);
}

section('Molten-Core Maestro: opus mana equal to its power');
{
  const TXT = 'Opus — Whenever you cast an instant or sorcery spell, put a +1/+1 counter on this creature. If five or more mana was spent to cast that spell, add an amount of {R} equal to this creature\'s power.';
  const eff = "Put a +1/+1 counter on this creature. If five or more mana was spent to cast that spell, add an amount of {R} equal to this creature's power.";
  check('reads', comp(eff, 'Molten-Core Maestro').supported, JSON.stringify(comp(eff).effects));
  const r = comp(eff, 'Molten-Core Maestro');
  for (const [spent, want] of [[3, 0], [4, 0], [5, 4], [8, 4]]) {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Maestro', 'Creature — Goblin Bard', TXT, { p: 3, t: 3 }));
    t.P(0).mana.available = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId, eventManaSpent: spent });
    check(`${spent} mana spent: +1 counter, ${want} R`, (c.counters?.['+1/+1'] || 0) === 1 && t.P(0).mana.available.R === want, `${c.counters?.['+1/+1']} counters, R=${t.P(0).mana.available.R}`);
  }
}

section('Slime Against Humanity: X is two plus Oozes and copies of itself in your graveyard and exile');
{
  const spell = "Create a 0/0 green Ooze creature token with trample. Put X +1/+1 counters on it, where X is two plus the total number of cards you own in exile and in your graveyard that are Oozes or are named Slime Against Humanity.\nA deck can have any number of cards named Slime Against Humanity.";
  const r = comp(spell, 'Slime Against Humanity');
  check('reads, the deck-building sentence is no effect', r.supported, JSON.stringify(r));
  const t = base();
  mk(t, 0, 'graveyard', SC('Ooze A', 'Creature — Ooze', '', { p: 1, t: 1 })); mk(t, 0, 'exile', SC('Slime Against Humanity', 'Sorcery', ''));
  mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t, 0, 'graveyard', SC('Ooze Token', 'Token Creature — Ooze', '', { p: 1, t: 1 })).token = true;
  mk(t, 1, 'graveyard', SC('Their Ooze', 'Creature — Ooze', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const tok = t.P(0).deck.battlefield.find(c => D(t, c).name === 'Ooze');
  check('the Ooze token has 2 + 2 = 4 counters (not the Bear, token or their Ooze)', tok && tok.counters?.['+1/+1'] === 4, String(tok?.counters?.['+1/+1']));
}

done();
