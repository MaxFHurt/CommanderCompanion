// Batch 43 (agent B): Exponential Growth, Vile Mutilator, Scrap Mastery, Anax, Tomik, Surge of Brilliance, Molten-Core Maestro,
// Slime Against Humanity (effects-b153B.js), played through applyEffects / queueTriggers.   node tests/node/b231.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(231);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { castModes } from '../../src/game/casting.js';
import { goadersOf } from '../../src/engine/rules.js';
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

section('Oversimplify: exile all creatures; each player gets a Fractal with counters equal to the power they lost');
{
  const r = comp('Exile all creatures. Each player creates a 0/0 green and blue Fractal creature token and puts a number of +1/+1 counters on it equal to the total power of creatures they controlled that were exiled this way.', 'Oversimplify');
  check('reads', r.supported && r.effects[0].kind === 'b153B-oversimplify', JSON.stringify(r));
  const t = base();
  mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 3, t: 3 })); const big = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 })); big.counters = { '+1/+1': 2 };
  mk(t, 1, 'battlefield', SC('C', 'Creature — Wolf', '', { p: 5, t: 5 })); mk(t, 1, 'battlefield', SC('Rock', 'Artifact', ''));
  const tk = mk(t, 1, 'battlefield', SC('Tok', 'Token Creature — Goblin', '', { p: 1, t: 1 })); tk.token = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const f0 = t.P(0).deck.battlefield.filter(c => D(t, c).name === 'Fractal'), f1 = t.P(1).deck.battlefield.filter(c => D(t, c).name === 'Fractal');
  check('each player has one Fractal', f0.length === 1 && f1.length === 1, `${f0.length} ${f1.length}`);
  check('I lost 3 + 4 = 7 power: 7 counters', f0[0]?.counters?.['+1/+1'] === 7, String(f0[0]?.counters?.['+1/+1']));
  check('they lost 5 + 1 (token) = 6: 6 counters', f1[0]?.counters?.['+1/+1'] === 6, String(f1[0]?.counters?.['+1/+1']));
  check('all other creatures are gone, the artifact stays', !names(t, 0).some(n => n === 'A' || n === 'B') && !names(t, 1).includes('C') && names(t, 1).includes('Rock'), `${names(t, 0)} | ${names(t, 1)}`);
  check('the Fractal is green and blue', D(t, f0[0]).colors.includes('G') && D(t, f0[0]).colors.includes('U'), JSON.stringify(D(t, f0[0]).colors));
  const t2 = base(); applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('empty board: a 0/0 Fractal for each player with no counters', [0, 1].every(i => { const f = t2.P(i).deck.battlefield.filter(c => D(t2, c).name === 'Fractal'); return f.length === 1 && !(f[0].counters?.['+1/+1'] > 0); }));
}

section('Nissa, Steward of Elements -6: untap up to two lands, they become 5/5 flying haste Elementals until end of turn');
{
  const TXT = "Untap up to two target lands you control. They become 5/5 Elemental creatures with flying and haste until end of turn. They're still lands.";
  const r = comp(TXT, 'Nissa');
  check('reads: untap + animate each', r.supported && r.effects.length === 2 && r.effects[1].kind === 'b153B-animate-each' && r.requirements[0].kind === 'multi-target', JSON.stringify(r.effects));
  check('a single-keyword 3/3 form reads too', comp("Untap up to two target lands you control. They become 3/3 Elemental creatures with trample until end of turn. They're still lands.").supported);
  check('without "still lands" stays by hand', !comp('Untap up to two target lands you control. They become 5/5 Elemental creatures with flying and haste until end of turn.').supported);
  const t = base(); const l1 = mk(t, 0, 'battlefield', SC('Forest A', 'Basic Land — Forest')), l2 = mk(t, 0, 'battlefield', SC('Forest B', 'Basic Land — Forest')), l3 = mk(t, 0, 'battlefield', SC('Forest C', 'Basic Land — Forest'));
  l1.tapped = true; l2.tapped = true; l3.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, multi0: [l1.instanceId, l2.instanceId] });
  check('both chosen lands untap, the third stays tapped', !l1.tapped && !l2.tapped && l3.tapped);
  check('both are 5/5 Elemental creatures that are still lands, with flying and haste',
    [l1, l2].every(c => /Creature/.test(D(t, c).typeLine) && /Land/.test(D(t, c).typeLine) && /Elemental/.test(D(t, c).typeLine) && pw(t, c) === 5 && /flying/i.test(JSON.stringify(c.temporaryEffects)) && /haste/i.test(JSON.stringify(c.temporaryEffects))), JSON.stringify(D(t, l1).typeLine));
  check('the third land is an ordinary land', !/Creature/.test(D(t, l3).typeLine));
  const t2 = base(); const m = mk(t2, 0, 'battlefield', SC('Forest A', 'Basic Land — Forest'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, multi0: [] });
  check('choosing no land does nothing', !/Creature/.test(D(t2, m).typeLine));
}

section('Aggressive Biomancy: X token copies, each with "When this token enters, it fights up to one target creature you don\'t control"');
{
  const TXT = 'Create X tokens that are copies of target creature you control, except they have "When this token enters, it fights up to one target creature you don\'t control."';
  const r = comp(TXT, 'Aggressive Biomancy');
  check('reads with the target and X', r.supported && r.requirements.length === 2, JSON.stringify(r));
  check('a different quoted ability stays by hand', !comp('Create X tokens that are copies of target creature you control, except they have "When this token enters, draw a card."').effects.some(e => JSON.stringify(e).includes('extraText')));
  const t = base();
  const src = mk(t, 0, 'battlefield', SC('Hydra', 'Creature — Hydra', '', { p: 3, t: 3 }));
  mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 1, t: 1 }));
  t.game.pendingTriggers = [];
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: src.instanceId, X: 2, onEvent: ON(t) });
  const toks = t.P(0).deck.battlefield.filter(c => c !== src && D(t, c).name === 'Hydra');
  check('two token copies', toks.length === 2, String(toks.length));
  check('each token carries the fight trigger text', toks.every(c => /fights up to one target creature you don't control/i.test(D(t, c).oracleText || '')), D(t, toks[0])?.oracleText);
  const trig = (t.game.pendingTriggers || []).filter(x => /fights/i.test(x.abilityText || x.effectText || ''));
  check('two enters triggers wait, one per token', trig.length === 2, `${(t.game.pendingTriggers || []).length} pending, ${trig.length} fight`);
  const victim = t.P(1).deck.battlefield.find(c => D(t, c).name === 'Victim');
  const one = trig.find(x => x.sourceId === toks[0].instanceId);
  resolveTrigger(t.game, one, { ...triggerBindings(t.game, one), target0: victim.instanceId, onEvent: ON(t) });
  check('the token fights the chosen creature: the 1/1 dies, the 3/3 token has 1 damage', !t.P(1).deck.battlefield.includes(victim) && Number(toks[0].damageMarked || 0) === 1, `${toks[0].damageMarked}`);
  const two = trig.find(x => x.sourceId === toks[1].instanceId);
  resolveTrigger(t.game, two, { ...triggerBindings(t.game, two), onEvent: ON(t) });
  check('"up to one": with no target chosen nothing happens and nothing breaks', Number(toks[1].damageMarked || 0) === 0 && t.P(0).deck.battlefield.includes(toks[1]));
}

section('Baron Strucker: another Villain enters, you may have it connive; only once each turn');
{
  const TXT = 'Whenever another Villain you control enters, you may have it connive. Do this only once each turn.';
  const r = comp('You may have it connive.', 'Baron Strucker');
  check('reads: draw, discard, counter on the creature that entered', r.supported && r.effects[2].kind === 'connive-counters' && r.effects[2].bind === 'eventCard', JSON.stringify(r.effects));
  check('"have that creature connive" is not touched (still by hand unless read elsewhere)', !comp('Have the enchanted creature connive.').supported);
  const t = base();
  const baron = mk(t, 0, 'battlefield', SC('Baron Strucker', 'Legendary Creature — Human Villain', TXT, { p: 2, t: 2 }));
  const enter = c => ({ type: 'enters-battlefield', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(0).playerId, typeLine: D(t, c).typeLine });
  const v1 = mk(t, 0, 'battlefield', SC('Villain One', 'Creature — Human Villain', '', { p: 1, t: 1 })), v2 = mk(t, 0, 'battlefield', SC('Villain Two', 'Creature — Human Villain', '', { p: 1, t: 1 }));
  const hero = mk(t, 0, 'battlefield', SC('Hero', 'Creature — Human Hero', '', { p: 1, t: 1 }));
  const spell = mk(t, 0, 'hand', SC('Big Spell', 'Sorcery', ''));
  const spell2 = mk(t, 0, 'hand', SC('Second Spell', 'Sorcery', ''));
  const q = queueTriggers(t.game, enter(hero)) || []; t.game.pendingTriggers = [];
  check('a non-Villain entering: no trigger', q.length === 0, String(q.length));
  const h0 = t.P(0).deck.hand.length;
  fire(t, enter(v1), { discardCards0: [spell.instanceId] });
  check('first Villain: draws, discards the nonland card, gets a +1/+1 counter', v1.counters?.['+1/+1'] === 1 && t.P(0).deck.graveyard.some(c => c.instanceId === spell.instanceId), JSON.stringify(v1.counters));
  const g = t.P(0).deck.graveyard.length;
  fire(t, enter(v2), { discardCards0: [spell2.instanceId] });
  check('second Villain the same turn: nothing happens (no counter, no discard)', !(v2.counters?.['+1/+1'] > 0) && t.P(0).deck.graveyard.length === g, JSON.stringify(v2.counters));
  t.game.turnNumber += 1;
  fire(t, enter(v2), { discardCards0: [spell2.instanceId] });
  check('next turn it works again', v2.counters?.['+1/+1'] === 1, JSON.stringify(v2.counters));
}

section('Magmatic Hellkite: destroy a nonbasic land, its controller fetches a basic tapped with a stun counter (played through the stack)');
{
  const HK = 'Destroy target nonbasic land an opponent controls. Its controller searches their library for a basic land card, puts it onto the battlefield tapped with a stun counter on it, then shuffles.';
  const asCard = (t, name, text) => { const c = t.hand(0, name); t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], oracleText: text }; return c; };
  const settle = (t, picks = {}, seen = []) => {
    for (let guard = 0; guard < 30 && t.decision(); guard++) {
      const d = t.decision(), key = Object.keys(picks).find(k => d.key.includes(k));
      let v = key !== undefined ? picks[key] : undefined;
      if (typeof v === 'function') v = v(d);
      seen.push({ key: d.key, playerId: d.playerId, min: d.min });
      if (v === undefined) { const open = (d.options || []).filter(o => !o.disabled); v = d.kind === 'choose-many' ? open.slice(0, Math.max(d.min || 0, 1)).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; }
      const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
      if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
    }
    t.passAll();
  };
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  for (let i = 0; i < 2; i++) t.give(0, 'Island', 'battlefield');
  t.give(0, 'Giant Growth'); const odd = t.give(1, 'Forest', 'battlefield'); t.game.cardDefinitions[odd.definitionId] = { ...t.game.cardDefinitions[odd.definitionId], typeLine: 'Land', name: 'Odd Land' };
  const spell = asCard(t, 'Giant Growth', HK), seen = [];
  t.autoPass = false;
  const r = t.ctl.dispatch({ type: 'play', instanceId: spell.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error);
  settle(t, { target: odd.instanceId }, seen);
  const ask = seen.find(x => x.key.includes('their-search'));
  check('the land\'s controller (the opponent) chooses, and must', ask && ask.playerId === t.P(1).playerId && ask.min === 1, JSON.stringify(ask));
  const lands = t.P(1).deck.battlefield.filter(c => /Land/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || ''));
  check('the nonbasic land is destroyed; one tapped basic land with a stun counter arrives', t.P(1).deck.graveyard.some(c => c.instanceId === odd.instanceId) && lands.length === 1 && lands[0].tapped === true && lands[0].counters?.stun === 1, JSON.stringify(lands.map(l => [l.tapped, l.counters])));
  check('the caster gets nothing', t.P(0).deck.battlefield.filter(c => /Land/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')).length === 6);
  { // as an enters trigger (the real card)
    const t2 = newGame(['simic', 'simic']); t2.keepAll();
    for (let i = 0; i < 4; i++) t2.give(0, 'Forest', 'battlefield');
    t2.give(0, 'Grizzly Bears'); const o2 = t2.give(1, 'Forest', 'battlefield'); t2.game.cardDefinitions[o2.definitionId] = { ...t2.game.cardDefinitions[o2.definitionId], typeLine: 'Land', name: 'Odd Land' };
    const dragon = asCard(t2, 'Grizzly Bears', 'When this creature enters, ' + HK.charAt(0).toLowerCase() + HK.slice(1)); const seen2 = [];
    t2.autoPass = false;
    const r2 = t2.ctl.dispatch({ type: 'play', instanceId: dragon.instanceId }, t2.as(0)); if (!r2.ok) throw new Error(r2.error);
    settle(t2, { target: o2.instanceId }, seen2);
    const l2 = t2.P(1).deck.battlefield.filter(c => /Land/.test(t2.game.cardDefinitions[c.definitionId]?.typeLine || ''));
    check('trigger: same result (destroyed, one tapped stunned basic for its controller)', t2.P(1).deck.graveyard.some(c => c.instanceId === o2.instanceId) && l2.length === 1 && l2[0].tapped && l2[0].counters?.stun === 1, JSON.stringify([l2.map(l => [l.tapped, l.counters]), seen2.map(x => x.key)]));
  }
}

section('Liliana, Untouched by Death -3: cast Zombie spells from your graveyard this turn');
{
  const r = comp('You may cast Zombie spells from your graveyard this turn.', 'Liliana');
  check('reads with the Zombie type', r.supported && r.effects[0].kind === 'grant-cast-zone' && r.effects[0].subtype === 'Zombie', JSON.stringify(r.effects));
  check('"creature spells" and a made-up type stay by hand', !comp('You may cast creature spells from your graveyard this turn.').supported && !comp('You may cast Blorp spells from your graveyard this turn.').supported);
  const t = base(); const me = t.P(0);
  const mkG = (name, type) => { const c = mk(t, 0, 'graveyard', SC(name, type, '', { p: 2, t: 2, cost: '{1}{B}' })); c.zone = 'graveyard'; return c; };
  const z = mkG('Rotting Zombie', 'Creature — Zombie'), b = mkG('Plain Bear', 'Creature — Bear'), zi = mkG('Zombify', 'Sorcery'), zk = mkG('Zombie Knight', 'Creature — Zombie Knight');
  const modes = c => castModes(t.game, me, c, D(t, c)).length;
  check('before: nothing can be cast from the graveyard', modes(z) === 0 && modes(b) === 0);
  applyEffects(t.game, me.playerId, r.effects, { sourceId: null });
  check('Zombie creature cards can be cast, Bear and a sorcery cannot', modes(z) > 0 && modes(zk) > 0 && modes(b) === 0 && modes(zi) === 0, `${modes(z)} ${modes(zk)} ${modes(b)} ${modes(zi)}`);
  check('the opponent gets no permission', castModes(t.game, t.P(1), z, D(t, z)).length === 0);
  const t2 = base(); const g2 = mk(t2, 0, 'graveyard', SC('Any Spell', 'Sorcery', '', { cost: '{B}' })); g2.zone = 'graveyard';
  applyEffects(t2.game, t2.P(0).playerId, comp('You may cast spells from your graveyard this turn.').effects, { sourceId: null });
  check('the old "cast spells from your graveyard" permission still allows any spell', castModes(t2.game, t2.P(0), g2, D(t2, g2)).length > 0);
}

section('Rendmaw, Creaking Nest: each player makes a tapped Bird; the tokens are goaded for the rest of the game');
{
  const TXT = 'Each player creates a tapped 2/2 black Bird creature token with flying. The tokens are goaded for the rest of the game.';
  const r = comp(TXT, 'Rendmaw');
  check('reads', r.supported && r.effects[0].kind === 'b153B-mark-created' && r.effects[2].kind === 'b153B-goad-created', JSON.stringify(r.effects));
  check('"goaded for the rest of the game" after anything else stays by hand', !comp('Draw a card. The tokens are goaded for the rest of the game.').supported);
  const t = base(); const me = t.P(0).playerId, op = t.P(1).playerId;
  const old = mk(t, 0, 'battlefield', SC('Old Token', 'Token Creature — Bird', '', { p: 1, t: 1 })); old.token = true;
  const src = mk(t, 0, 'battlefield', SC('Rendmaw', 'Legendary Artifact Creature — Scarecrow', '', { p: 3, t: 3 }));
  applyEffects(t.game, me, r.effects, { sourceId: src.instanceId });
  const birds = i => t.P(i).deck.battlefield.filter(c => D(t, c).name === 'Bird');
  check('one tapped Bird each', birds(0).length === 1 && birds(1).length === 1 && birds(0)[0].tapped && birds(1)[0].tapped, `${birds(0).length} ${birds(1).length}`);
  check('both are goaded by me', [birds(0)[0], birds(1)[0]].every(c => goadersOf(t.game, c, c.controllerId).has(me)));
  check('my earlier token and Rendmaw are not goaded', !goadersOf(t.game, old, me).has(me) && !goadersOf(t.game, src, me).has(me));
  // the goad does not run out at my next turn (only "turn-start:" effects do)
  const e = birds(1)[0].temporaryEffects.find(x => x.kind === 'goad');
  check('the goad has no turn-start expiry', e.expires === 'forever' && e.by === me, JSON.stringify(e));
  // a second resolution goads only its own new tokens (the first pair keeps its single goad)
  applyEffects(t.game, me, r.effects, { sourceId: src.instanceId });
  check('second resolution: 2 Birds each, still 1 goad entry on the first pair', birds(1).length === 2 && birds(1)[0].temporaryEffects.filter(x => x.kind === 'goad').length === 1);
}

done();
