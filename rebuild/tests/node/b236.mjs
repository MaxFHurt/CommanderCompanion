// Phase 15 batch 45 (agent A): Tainted Indulgence, Dream Cache, Fishing Gear, Fisher's Talent, Squee's Revenge, Azog, Sin.   node tests/node/b236.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { castModes } from '../../src/game/casting.js';
import { collectTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b236-def-${++uid}`;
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
const go = (t, text, bindings = {}, who = 0) => { const r = comp(text); applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const names = arr => arr.map(c => t0defName(c));
const t0defName = c => c.name || c.definitionId;

section('Tainted Indulgence');
{
  const txt = 'Draw two cards. Then discard a card unless there are five or more mana values among cards in your graveyard.';
  check('compiles', comp(txt).supported, JSON.stringify(comp(txt)));
  const t = base(); top(t, 0, [SC('A', 'Instant'), SC('B', 'Instant')]);
  for (const n of [0, 1, 2, 3]) mk(t, 0, 'graveyard', SC('G' + n, 'Creature', '', { cmc: n }));
  const r = comp(txt); const h0 = hand(t);
  const pick = t.P(0).deck.remainingLibrary[0].instanceId;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [pick] });
  check('4 mana values: draws two and discards one', hand(t) === h0 + 1 && t.P(0).deck.graveyard.length === 5, `${h0} -> ${hand(t)} gy ${t.P(0).deck.graveyard.length}`);
  const t2 = base(); top(t2, 0, [SC('A', 'Instant'), SC('B', 'Instant')]);
  for (const n of [0, 1, 2, 3, 4]) mk(t2, 0, 'graveyard', SC('G' + n, 'Creature', '', { cmc: n }));
  const r2 = comp(txt); const h2 = hand(t2);
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null, [r2.requirements[0].bind]: [] });
  check('5 mana values: draws two, keeps both', hand(t2) === h2 + 2 && t2.P(0).deck.graveyard.length === 5, `${h2} -> ${hand(t2)}`);
  const t3 = base(); top(t3, 0, [SC('A', 'Instant'), SC('B', 'Instant')]);
  for (const n of [0, 0, 0, 0, 0, 1]) mk(t3, 0, 'graveyard', SC('G' + n, 'Creature', '', { cmc: n }));
  const r3 = comp(txt); const h3 = hand(t3);
  applyEffects(t3.game, t3.P(0).playerId, r3.effects, { sourceId: null, [r3.requirements[0].bind]: [t3.P(0).deck.remainingLibrary[0].instanceId] });
  check('6 cards but only 2 different values: discards', hand(t3) === h3 + 1, `${h3} -> ${hand(t3)}`);
}

section('Dream Cache');
{
  const txt = 'Draw three cards, then put two cards from your hand both on top of your library or both on the bottom of your library.';
  const r0 = comp(txt);
  check('compiles with a pick and a top/bottom question', r0.supported && r0.requirements.length === 2, JSON.stringify(r0.requirements));
  for (const topWanted of [true, false]) {
    const t = base(); top(t, 0, [SC('A', 'Instant'), SC('B', 'Instant'), SC('C', 'Instant')]);
    const r = comp(txt); const h0 = hand(t); const libN = t.P(0).deck.remainingLibrary.length;
    const hid = t.P(0).deck.remainingLibrary.slice(0, 2).map(c => c.instanceId);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: { top: hid }, [r.requirements[1].bind]: topWanted });
    const lib = t.P(0).deck.remainingLibrary;
    check(`${topWanted ? 'top' : 'bottom'}: hand is +1, library is -1`, hand(t) === h0 + 1 && lib.length === libN - 3 + 2, `${h0} -> ${hand(t)}, lib ${libN} -> ${lib.length}`);
    const at = topWanted ? lib.slice(0, 2) : lib.slice(-2);
    check(`${topWanted ? 'top' : 'bottom'}: the two chosen cards are there`, hid.every(id => at.some(c => c.instanceId === id)));
  }
}

section("Fishing Gear");
{
  const txt = "Exile the top card of that player's library. If it's a permanent card, you may put it onto the battlefield under your control. If you don't, create a 1/1 blue Fish creature token.";
  const r0 = comp(txt);
  check('compiles', r0.supported && r0.requirements.length === 1, JSON.stringify(r0));
  const q = r0.requirements[0].bind;
  const fish = t => bf(t).filter(c => /Fish/.test(t.game.cardDefinitions[c.definitionId]?.name || c.name || '') || c.tokenName === 'Fish').length;
  { const t = base(); top(t, 1, [SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })]); const n0 = bf(t).length;
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, eventPlayer: t.P(1).playerId, [q]: true });
    check('permanent, accepted: it enters under my control, no Fish', bf(t).length === n0 + 1 && bf(t).some(c => /Bear/.test(t.game.cardDefinitions[c.definitionId]?.name || '')) && t.P(1).deck.exile.length === 0, `${n0} -> ${bf(t).length}`); }
  { const t = base(); top(t, 1, [SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })]); const n0 = bf(t).length;
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, eventPlayer: t.P(1).playerId, [q]: false });
    check('permanent, declined: a Fish and the card stays exiled', bf(t).length === n0 + 1 && !bf(t).some(c => /Bear/.test(t.game.cardDefinitions[c.definitionId]?.name || '')) && t.P(1).deck.exile.length === 1, `${n0} -> ${bf(t).length}`); }
  { const t = base(); top(t, 1, [SC('Bolt', 'Instant')]); const n0 = bf(t).length;
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, eventPlayer: t.P(1).playerId, [q]: true });
    check('instant: never enters, a Fish', bf(t).length === n0 + 1 && t.P(1).deck.exile.length === 1 && !bf(t).some(c => /Bolt/.test(t.game.cardDefinitions[c.definitionId]?.name || '')), `${n0} -> ${bf(t).length}`); }
}

section("Fisher's Talent");
{
  const txt = "Look at the top card of your library. You may reveal it if it's a land card. Create a 1/1 blue Fish creature token if you revealed it this way. Then draw a card.";
  const r0 = comp(txt); const q = r0.requirements[0]?.bind;
  check('compiles', r0.supported && r0.requirements.length === 1, JSON.stringify(r0));
  for (const [label, card, yes, fish] of [['land, revealed', SC('Isle', 'Land'), true, 1], ['land, not revealed', SC('Isle', 'Land'), false, 0], ['nonland, "yes" does nothing', SC('Bear', 'Creature — Bear'), true, 0]]) {
    const t = base(); top(t, 0, [card]); const n0 = bf(t).length, h0 = hand(t);
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, [q]: yes });
    check(`${label}: ${fish} Fish, then a draw`, bf(t).length === n0 + fish && hand(t) === h0 + 1, `bf ${n0} -> ${bf(t).length}, hand ${h0} -> ${hand(t)}`);
  }
}

section("Squee's Revenge");
{
  const txt = "Choose a number. Flip a coin that many times or until you lose a flip, whichever comes first. If you win all the flips, draw two cards for each flip.";
  const r0 = comp(txt); const q = r0.requirements[0]?.bind;
  check('compiles', r0.supported && r0.requirements[0]?.kind === 'number', JSON.stringify(r0));
  let drew = new Set(), all = 0;
  for (let i = 0; i < 40; i++) {
    const t = base(); const h0 = hand(t);
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, [q]: 3 });
    drew.add(hand(t) - h0); all++;
  }
  check('with 3 flips you draw 0 or 6 cards, never anything else', [...drew].every(n => n === 0 || n === 6) && drew.size >= 1, [...drew].join(','));
  { const t = base(); const h0 = hand(t); applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, [q]: 0 }); check('0 flips: no cards', hand(t) === h0); }
  let sixes = 0;
  for (let i = 0; i < 60; i++) { const t = base(); const h0 = hand(t); applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, [q]: 1 }); const d = hand(t) - h0; if (d !== 0 && d !== 2) sixes = -999; else if (d === 2) sixes++; }
  check('1 flip: 0 or 2 cards, both happen', sixes > 0, String(sixes));
}

section("Azog, Moria's Ruin");
{
  const txt = "Destroy up to one other target creature. Its controller amasses Goblins X, where X is that creature's power. If you controlled that creature, draw a card.";
  const r0 = comp(txt); const q = r0.requirements[0]?.bind;
  check('compiles', r0.supported && r0.requirements.length === 1, JSON.stringify(r0));
  const army = (t, i) => bf(t, i).filter(c => /\bArmy\b/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || c.typeLine || ''));
  const counters = c => Number(c.counters?.['+1/+1'] || 0);
  { const t = base(); const v = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 3, t: 3 })); const h0 = hand(t);
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, [q]: v.instanceId });
    check('opponent creature: destroyed, opponent amasses 3, I do not draw', !bf(t, 1).includes(v) && army(t, 1).length === 1 && counters(army(t, 1)[0]) === 3 && army(t, 0).length === 0 && hand(t) === h0, `army ${army(t, 1).length} counters ${army(t, 1)[0] ? counters(army(t, 1)[0]) : '-'} hand ${h0} -> ${hand(t)}`); }
  { const t = base(); const v = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', '', { p: 2, t: 2 })); const h0 = hand(t);
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, [q]: v.instanceId });
    check('my own creature: I amass 2 and draw', army(t, 0).length === 1 && counters(army(t, 0)[0]) === 2 && hand(t) === h0 + 1, `army ${army(t, 0).length} hand ${h0} -> ${hand(t)}`); }
  { const t = base(); const h0 = hand(t); applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null });
    check('no target chosen: nothing happens', army(t, 0).length === 0 && army(t, 1).length === 0 && hand(t) === h0); }
}

section("Sin, Spira's Punishment");
{
  const txt = "Exile a permanent card from your graveyard at random, then create a tapped token that's a copy of that card. If the exiled card is a land card, repeat this process.";
  const r0 = comp(txt);
  check('compiles', r0.supported, JSON.stringify(r0));
  { const t = base(); mk(t, 0, 'graveyard', SC('Bolt', 'Instant')); const n0 = bf(t).length;
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null });
    check('only an instant in the graveyard: nothing happens', bf(t).length === n0 && t.P(0).deck.graveyard.length === 1); }
  { const t = base(); mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 0, 'graveyard', SC('Bolt', 'Instant')); const n0 = bf(t).length;
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null });
    const tok = bf(t)[bf(t).length - 1];
    check('a creature: exiled, a tapped token copy, no repeat', bf(t).length === n0 + 1 && !!tok.tapped && t.P(0).deck.exile.length === 1 && t.P(0).deck.graveyard.length === 1, `${n0} -> ${bf(t).length} tapped ${tok?.tapped}`); }
  { const t = base(); mk(t, 0, 'graveyard', SC('Isle', 'Land')); mk(t, 0, 'graveyard', SC('Hill', 'Land')); mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 0, 'graveyard', SC('Rock', 'Artifact')); const n0 = bf(t).length;
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null });
    const exiled = t.P(0).deck.exile.length;
    check('repeats on a land and stops at a nonland: copies = exiled cards', exiled >= 1 && bf(t).length === n0 + exiled && t.P(0).deck.graveyard.length === 4 - exiled, `exiled ${exiled}, bf ${n0} -> ${bf(t).length}`); }
}

section('Convert to Slime / Urgent Necropsy / Boom Box: a list of "up to one target" parts is one target each');
{
  const slime = 'Destroy up to one target artifact, up to one target creature, and up to one target enchantment. Delirium — Then if there are four or more card types among cards in your graveyard, create an X/X green Ooze creature token, where X is the total mana value of permanents destroyed this way.';
  const r0 = comp(slime);
  check('Convert to Slime compiles with three optional targets', r0.supported && r0.requirements.length === 3 && r0.requirements.every(r => r.optional && r.kind === 'target'), JSON.stringify(r0.requirements));
  const ooze = t => bf(t).filter(c => /Ooze/.test(t.game.cardDefinitions[c.definitionId]?.name || c.name || ''));
  const setup = (t, gyTypes) => {
    const a = mk(t, 1, 'battlefield', SC('Relic', 'Artifact', '', { cmc: 2 })), c = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2, cmc: 3 })), e = mk(t, 1, 'battlefield', SC('Aura', 'Enchantment', '', { cmc: 4 }));
    for (const ty of gyTypes) mk(t, 0, 'graveyard', SC('G' + ty, ty));
    return [a, c, e];
  };
  { const t = base(); const [a, c, e] = setup(t, ['Land', 'Instant', 'Sorcery', 'Artifact']);   // four types in MY graveyard (the destroyed cards go to their owner's)
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, [r0.requirements[0].bind]: a.instanceId, [r0.requirements[1].bind]: c.instanceId, [r0.requirements[2].bind]: e.instanceId });
    const o = ooze(t)[0];
    check('delirium: all three destroyed, a 9/9 Ooze (2+3+4)', !bf(t, 1).includes(a) && !bf(t, 1).includes(c) && !bf(t, 1).includes(e) && !!o && String(o.power ?? t.game.cardDefinitions[o.definitionId]?.power) === '9', `ooze ${ooze(t).length} ${o && JSON.stringify([o.power, t.game.cardDefinitions[o.definitionId]?.power])}`); }
  { const t = base(); const [a, c, e] = setup(t, ['Land', 'Instant', 'Sorcery']);   // only three card types in my graveyard
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, [r0.requirements[0].bind]: a.instanceId, [r0.requirements[1].bind]: c.instanceId, [r0.requirements[2].bind]: e.instanceId });
    check('no delirium (3 types): destroyed, no Ooze', !bf(t, 1).length && ooze(t).length === 0, `${bf(t, 1).length} ${ooze(t).length}`); }
  { const t = base(); const [, c] = setup(t, ['Land', 'Instant', 'Sorcery', 'Artifact']);
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, [r0.requirements[1].bind]: c.instanceId });
    const o = ooze(t)[0];
    check('only the creature chosen: just it dies and the Ooze is 3/3', bf(t, 1).length === 2 && !!o && String(o.power ?? t.game.cardDefinitions[o.definitionId]?.power) === '3'); }
  const nec = comp('Destroy up to one target artifact, up to one target creature, up to one target enchantment, and up to one target planeswalker.');
  check('four separate optional targets', nec.supported && nec.requirements.length === 4 && nec.effects.length === 4 && new Set(nec.requirements.map(r => r.bind)).size === 4 && nec.requirements.every(r => r.optional), JSON.stringify(nec.requirements.map(r => r.scope)));
  { const t = base(); const a = mk(t, 1, 'battlefield', SC('Relic', 'Artifact')), c = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    applyEffects(t.game, t.P(0).playerId, nec.effects, { sourceId: null, [nec.requirements[0].bind]: a.instanceId, [nec.requirements[1].bind]: c.instanceId });
    check('Urgent Necropsy: both chosen permanents die', bf(t, 1).length === 0); }
  const rh = comp('Return up to one target artifact card, up to one target enchantment card, up to one target instant card, up to one target sorcery card, and up to one target planeswalker card from your graveyard to your hand.');
  check('graveyard list with "up to one" stays by hand (it used to return one card)', !rh.supported);
  check('a repeated type stays by hand', !comp('Destroy up to one target creature, up to one target creature, and up to one target land.').supported);
}

section('Enlightened Confidant');
{
  const txt = 'If you gained life this turn, surveil 1. If you put a card with mana value less than or equal to the amount of life you gained this turn into your graveyard this way, put that card into your hand.';
  const r0 = comp(txt); const q = r0.requirements[0]?.bind;
  check('compiles', r0.supported && r0.requirements.length === 1 && r0.requirements[0].kind === 'surveil', JSON.stringify(r0));
  const trial = (cmc, gained, toGy) => {
    const t = base(); top(t, 0, [SC('Top', 'Creature — Bear', '', { cmc, p: 1, t: 1 })]);
    if (gained) t.game.gainedLifeTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber, n: gained } };
    const id = t.P(0).deck.remainingLibrary[0].instanceId, h0 = hand(t);
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, [q]: toGy ? { top: [], graveyard: [id] } : { top: [id], graveyard: [] } });
    return { inHand: t.P(0).deck.hand.some(c => c.instanceId === id), inGy: t.P(0).deck.graveyard.some(c => c.instanceId === id), onTop: t.P(0).deck.remainingLibrary[0]?.instanceId === id, h0, h: hand(t) };
  };
  let r = trial(2, 3, true); check('mana value 2, gained 3, milled: goes to hand', r.inHand && !r.inGy, JSON.stringify(r));
  r = trial(3, 3, true); check('mana value 3, gained 3 (equal): goes to hand', r.inHand);
  r = trial(4, 3, true); check('mana value 4, gained 3: stays in the graveyard', !r.inHand && r.inGy, JSON.stringify(r));
  r = trial(1, 3, false); check('kept on top: not put into the graveyard, so not taken', !r.inHand && r.onTop, JSON.stringify(r));
  r = trial(1, 0, true); check('no life gained: nothing is surveiled at all', !r.inHand && !r.inGy, JSON.stringify(r));
}

section('Celeborn the Wise');
{
  const oracle = 'Whenever you attack with one or more Elves, scry 1.\nWhenever you scry, Celeborn the Wise gets +1/+1 until end of turn for each card looked at while scrying this way.';
  const go2 = (libSize, amount) => {
    const t = base(); const cel = mk(t, 0, 'battlefield', SC('Celeborn the Wise', 'Legendary Creature — Elf Noble', oracle, { p: 3, t: 3 }));
    const lib = t.P(0).deck.remainingLibrary; lib.splice(libSize);
    const events = [];
    const r = comp(`Scry ${amount}.`);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: { top: lib.slice(0, amount).map(c => c.instanceId), bottom: [] }, onEvent: e => events.push(e) });
    const ev = events.find(e => e.type === 'scry');
    const trg = ev && collectTriggers(t.game, ev).find(x => x.sourceId === cel.instanceId && /looked at/.test(x.abilityText));
    if (trg) applyEffects(t.game, t.P(0).playerId, trg.compiled.effects, { ...triggerBindings(t.game, { ...trg, event: ev }) });
    return { trg: !!trg, power: effectivePower(cel, t.game.cardDefinitions[cel.definitionId], t.game) };
  };
  let r = go2(10, 2); check('scry 2 with a full library: +2/+2 (5 power)', r.trg && r.power === 5, JSON.stringify(r));
  r = go2(1, 3); check('scry 3 with one card left: only one card looked at, +1/+1', r.trg && r.power === 4, JSON.stringify(r));
  r = go2(10, 1); check('scry 1: +1/+1', r.power === 4, JSON.stringify(r));
}

section('Jason Bright, Glowing Prophet');
{
  const oracle = 'Whenever a Zombie or Mutant you control dies, if its power was different from its base power, draw a card.\n{2}, Sacrifice a creature: Put a +1/+1 counter on target creature you control. It gains flying until end of turn.';
  const dies = (type, mod, owner = 0) => {
    const t = base(); const jb = mk(t, 0, 'battlefield', SC('Jason Bright, Glowing Prophet', 'Legendary Creature — Zombie Mutant Advisor', oracle, { p: 2, t: 2 }));
    const z = mk(t, owner, 'battlefield', SC('Victim', type, '', { p: 2, t: 2 }));
    mod(z);
    const events = []; moveCard(t.game, z.instanceId, 'graveyard', { onEvent: e => events.push(e) });
    const ev = events.find(e => e.type === 'dies');
    const trg = ev && collectTriggers(t.game, ev).find(x => x.sourceId === jb.instanceId && /base power/.test(x.abilityText));
    const h0 = hand(t);
    if (trg) applyEffects(t.game, t.P(0).playerId, trg.compiled.effects, { ...triggerBindings(t.game, { ...trg, event: ev }) });
    return { fired: !!trg, drew: hand(t) - h0 };
  };
  let r = dies('Creature — Zombie', c => { c.counters = { '+1/+1': 1 }; }); check('Zombie with a +1/+1 counter dies: draw', r.fired && r.drew === 1, JSON.stringify(r));
  r = dies('Creature — Zombie', () => {}); check('plain Zombie dies: no draw', r.drew === 0, JSON.stringify(r));
  r = dies('Creature — Mutant', c => { c.counters = { '-1/-1': 1 }; }); check('Mutant with a -1/-1 counter dies: draw', r.drew === 1, JSON.stringify(r));
  r = dies('Creature — Bear', c => { c.counters = { '+1/+1': 1 }; }); check('a Bear with a counter: not a Zombie or Mutant, no trigger', !r.fired && r.drew === 0, JSON.stringify(r));
  r = dies('Creature — Zombie', c => { c.counters = { '+1/+1': 1 }; }, 1); check("an opponent's Zombie: no trigger", !r.fired && r.drew === 0, JSON.stringify(r));
}

section('Tom, Bert, and William');
{
  const oracle = "When Tom, Bert, and William die, if they were a creature, return them to the battlefield. They're an artifact. (They're no longer a creature.)";
  const t = base(); const tom = mk(t, 0, 'battlefield', SC('Tom, Bert, and William', 'Legendary Creature — Troll', oracle, { p: 4, t: 4 }));
  const die = () => {
    const events = []; moveCard(t.game, tom.instanceId, 'graveyard', { onEvent: e => events.push(e) });
    const ev = events.find(e => e.type === 'dies');
    const trg = ev && collectTriggers(t.game, ev).find(x => x.sourceId === tom.instanceId);
    if (trg) applyEffects(t.game, t.P(0).playerId, trg.compiled.effects, { ...triggerBindings(t.game, { ...trg, event: ev }) });
    return !!trg;
  };
  const tl = () => String(definitionFor(t.game, tom)?.typeLine || '');
  check('first death: returns to the battlefield as an artifact, not a creature', die() && t.P(0).deck.battlefield.includes(tom) && /Artifact/.test(tl()) && !/Creature/.test(tl()), tl());
  die();
  check('second death (it was not a creature): stays in the graveyard', !t.P(0).deck.battlefield.includes(tom) && t.P(0).deck.graveyard.some(c => c.instanceId === tom.instanceId));
}

section('Cecil, Dark Knight');
{
  const txt = 'You lose that much life. Then if your life total is less than or equal to half your starting life total, untap Cecil and transform it.';
  const r0 = comp(txt, 'Cecil, Dark Knight');
  check('compiles', r0.supported, JSON.stringify(r0));
  const trial = (life, amount) => {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Cecil, Dark Knight', 'Legendary Creature — Human Knight', '', { p: 3, t: 3 }));
    t.game.cardDefinitions[c.definitionId].cardFaces = [{ name: 'Cecil, Dark Knight' }, { name: 'Cecil, Redeemed Paladin' }];
    c.tapped = true; t.P(0).life = life;
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: c.instanceId, eventAmount: amount });
    return { life: t.P(0).life, tapped: !!c.tapped, face: Number(c.activeFaceIndex || 0) };
  };
  let r = trial(22, 4); check('22 life, loses 4 -> 18 (at most 20): untaps and transforms', r.life === 18 && !r.tapped && r.face === 1, JSON.stringify(r));
  r = trial(24, 4); check('24 life, loses 4 -> exactly 20: transforms (equal counts)', r.life === 20 && r.face === 1, JSON.stringify(r));
  r = trial(40, 3); check('40 life, loses 3 -> 37: nothing else happens (stays tapped, not transformed)', r.life === 37 && r.tapped && r.face === 0, JSON.stringify(r));
  r = trial(25, 4); check('25 life, loses 4 -> 21: not yet', r.life === 21 && r.tapped && r.face === 0, JSON.stringify(r));
}

section('Ethereal Valkyrie');
{
  const txt = 'Draw a card, then exile a card from your hand face down. It becomes foretold. Its foretell cost is its mana cost reduced by {2}.';
  const r0 = comp(txt, 'Ethereal Valkyrie'); const q = r0.requirements[0]?.bind;
  check('compiles with a hand-card question', r0.supported && r0.requirements[0]?.kind === 'hand-card', JSON.stringify(r0));
  const trial = (cost, type = 'Creature — Bear') => {
    const t = base(); top(t, 0, [SC('Drawn', 'Instant')]);
    const h = mk(t, 0, 'hand', { ...SC('Pick', type, '', { p: 2, t: 2 }), mana_cost: cost });
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, [q]: h.instanceId });
    const ex = t.P(0).deck.exile.find(c => c.instanceId === h.instanceId);
    const modesNow = ex ? castModes(t.game, t.P(0), ex, t.game.cardDefinitions[ex.definitionId]) : [];
    t.game.turnNumber += 1;
    const modesLater = ex ? castModes(t.game, t.P(0), ex, t.game.cardDefinitions[ex.definitionId]) : [];
    return { ex, drew: hand(t), modesNow, modesLater };
  };
  let r = trial('{4}{W}{U}');
  check('the chosen card is exiled foretold, and the draw happened', !!r.ex && r.ex.foretold === true && r.drew === 1, JSON.stringify([!!r.ex, r.drew]));
  check('it cannot be cast the turn it was foretold', !r.modesNow.some(m => m.id === 'foretell'), JSON.stringify(r.modesNow));
  check('a later turn: foretell mode costs {2}{W}{U}', r.modesLater.some(m => m.id === 'foretell' && m.cost === '{2}{W}{U}'), JSON.stringify(r.modesLater));
  r = trial('{1}{R}');
  check('{1}{R}: the generic part shrinks to nothing, {R} stays', r.modesLater.some(m => m.id === 'foretell' && m.cost === '{R}'), JSON.stringify(r.modesLater));
  r = trial('{G}{G}');
  check('no generic part: cost unchanged', r.modesLater.some(m => m.id === 'foretell' && m.cost === '{G}{G}'), JSON.stringify(r.modesLater));
}

section('Scholar of the Lost Trove');
{
  const txt = 'You may cast target instant, sorcery, or artifact card from your graveyard without paying its mana cost. If an instant or sorcery spell cast this way would be put into your graveyard, exile it instead.';
  const r0 = comp(txt); const q = r0.requirements[0]?.bind;
  check('compiles (the plain "cast" wording too)', r0.supported && comp(txt.replace(/^You may c/, 'C')).supported, JSON.stringify(r0));
  const trial = type => {
    const t = base(); const g = mk(t, 0, 'graveyard', SC('Target', type));
    applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, [q]: [g.instanceId] });
    return { exileInstead: !!g.exileInsteadOfGraveyard, free: t.game.flow?.freeCast?.instanceId === g.instanceId };
  };
  let r = trial('Instant'); check('an instant: free cast, and exiled instead of the graveyard', r.free && r.exileInstead, JSON.stringify(r));
  r = trial('Sorcery'); check('a sorcery: same', r.free && r.exileInstead, JSON.stringify(r));
  r = trial('Artifact'); check('an artifact: free cast, but never exiled instead (it is a permanent)', r.free && !r.exileInstead, JSON.stringify(r));
  { const t = base(); applyEffects(t.game, t.P(0).playerId, r0.effects, { sourceId: null, [q]: [] }); check('no card chosen: nothing is cast', !t.game.flow?.freeCast); }
}

done();
