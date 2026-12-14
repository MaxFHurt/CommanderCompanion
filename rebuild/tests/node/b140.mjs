// Phase 14 batch 13, agent A (rules long tail): filtered sacrifices ("nontoken creature", "non-Demon creature", "Blood token"), the twice-power
// bite, "A creature dealt damage this way can't be regenerated this turn" and keywords granted together with a quoted triggered ability.
// Each check plays the wording through the real engine and checks the outcome, with a negative case where it matters.   node tests/node/b140.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b140-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield;
const hand = t => t.P(0).deck.hand.length;
const count = (t, i, name) => bf(t, i).filter(c => t.game.cardDefinitions[c.definitionId]?.name === name).length;
const ids = (...cs) => cs.map(c => c.instanceId);
const tok = (t, text) => { run(t, text); };

section('compile: filtered sacrifices, twice-power bite, no-regeneration rider, keywords with a quoted ability');
for (const s of [
  "You may sacrifice a nontoken creature. If you do, create X 2/2 green Wolf creature tokens, where X is the sacrificed creature's toughness.",
  "You may sacrifice a nontoken creature. If you do, draw X cards, then mill X cards, where X is that creature's power.",
  'Sacrifice a non-Demon creature. If you do, create a token that\'s a copy of this creature.',
  'You may sacrifice a non-Demon creature. If you do, populate.',
  'You may sacrifice a Blood token. If you do, put a +1/+1 counter on this creature and draw a card.',
  'You may sacrifice a Blood token. If you do, it gets +2/+2 until end of turn.',
  'Sacrifice a Food token.',
  'Target creature you control deals damage equal to twice its power to target creature an opponent controls.',
  'Incinerate deals 3 damage to any target. A creature dealt damage this way can\'t be regenerated this turn.',
  'Until end of turn, target creature gets +3/+3 and gains trample and "Whenever this creature deals combat damage to a player, draw that many cards."',
  'Until end of turn, target creature gains deathtouch and "When this creature dies, return it to the battlefield tapped under its owner\'s control."',
  'Until end of turn, creatures you control gain menace and "Whenever this creature attacks, you gain 1 life."',
  'Target creature gains flying and "Whenever this creature deals combat damage to a player, draw that many cards" until end of turn.',
]) check(`supported: ${s.slice(0, 80)}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
for (const s of [
  'Sacrifice a non-Banana creature.',                       // not a creature type
  'Sacrifice a Goblin token.',                              // not an artifact subtype: left alone
  'Target creature gains trample and "Whenever this creature deals combat damage to a player, draw a card."',   // no duration
  'Until end of turn, target creature gains trample and "{G}: Regenerate this creature."',   // quoted activated ability
  'Until end of turn, target creature gains trample and "When this creature attacks, target creature blocks it this turn if able."',
  'A creature dealt damage this way can\'t be regenerated this turn.',   // nothing before it
]) check(`stays by hand: ${s.slice(0, 80)}`, !comp(s).supported, JSON.stringify(comp(s).effects));

section('filtered sacrifice: nontoken creature (Feed the Pack, Altar of the Wretched)');
{
  const t = base();
  const big = mk(t, 0, 'battlefield', SC('Big', 'Creature — Ogre', '', { p: 4, t: 5 }));
  tok(t, 'Create a 1/1 white Soldier creature token.');
  const token = bf(t, 0).find(c => c.token);
  const text = "You may sacrifice a nontoken creature. If you do, create X 2/2 green Wolf creature tokens, where X is the sacrificed creature's toughness.";
  const r = comp(text);
  const sel = r.requirements.find(q => q.kind === 'card-selection');
  check('the chooser is limited to nontoken creatures', sel && /nontoken/.test(sel.filter), JSON.stringify(sel));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, mayDo0: true, [sel.bind]: ids(big) });
  check('Feed the Pack: the creature is sacrificed and 5 Wolves (its toughness) come', count(t, 0, 'Big') === 0 && bf(t, 0).filter(c => c.token && /Wolf/.test(t.game.cardDefinitions[c.definitionId]?.name || c.name || '')).length === 5, JSON.stringify(bf(t, 0).map(c => t.game.cardDefinitions[c.definitionId]?.name)));
  const t2 = base(); const big2 = mk(t2, 0, 'battlefield', SC('Big', 'Creature — Ogre', '', { p: 4, t: 5 }));
  const r2 = comp(text); applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null, mayDo0: false, [r2.requirements.find(q => q.kind === 'card-selection').bind]: ids(big2) });
  check('answering no: nothing is sacrificed and no Wolves', count(t2, 0, 'Big') === 1 && bf(t2, 0).length === 1);
  const t3 = base(); tok(t3, 'Create a 1/1 white Soldier creature token.');
  const r3 = comp(text); const n0 = bf(t3, 0).length; applyEffects(t3.game, t3.P(0).playerId, r3.effects, { sourceId: null, mayDo0: true, [r3.requirements.find(q => q.kind === 'card-selection').bind]: [] });
  check('only a token: nothing to sacrifice, no Wolves (If you do is false)', bf(t3, 0).length === n0, String(bf(t3, 0).length));
}
{
  const t = base();
  const big = mk(t, 0, 'battlefield', SC('Big', 'Creature — Ogre', '', { p: 3, t: 3 }));
  const lib0 = t.P(0).deck.remainingLibrary.length, h0 = hand(t);
  const text = "You may sacrifice a nontoken creature. If you do, draw X cards, then mill X cards, where X is that creature's power.";
  const r = comp(text); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, mayDo0: true, [r.requirements.find(q => q.kind === 'card-selection').bind]: ids(big) });
  check('Altar of the Wretched: X is the sacrificed creature\'s power (3 drawn)', hand(t) === h0 + 3, `hand ${h0} -> ${hand(t)}`);
}

section('filtered sacrifice: non-Demon creature (Dreadfeast Demon, Promise of Aclazotz)');
{
  const text = "Sacrifice a non-Demon creature. If you do, create a token that's a copy of this creature.";
  const t = base();
  const demon = mk(t, 0, 'battlefield', SC('Dreadfeast Demon', 'Creature — Demon', '', { p: 6, t: 6 }));
  const r = comp(text, 'Dreadfeast Demon'); const sel = r.requirements.find(q => q.kind === 'card-selection');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: demon.instanceId, [sel.bind]: [] });
  check('only a Demon: nothing sacrificed, no copy', bf(t, 0).length === 1, String(bf(t, 0).length));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const r2 = comp(text, 'Dreadfeast Demon');
  applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: demon.instanceId, [r2.requirements.find(q => q.kind === 'card-selection').bind]: ids(bear) });
  check('with a Bear: the Bear is sacrificed and a copy of the Demon appears', count(t, 0, 'Bear') === 0 && count(t, 0, 'Dreadfeast Demon') === 2, JSON.stringify(bf(t, 0).map(c => t.game.cardDefinitions[c.definitionId]?.name)));
  // a Changeling counts as a Demon
  const sel2 = comp('Sacrifice a non-Demon creature.').requirements[0];
  const ch = mk(t, 0, 'battlefield', SC('Shifty', 'Creature — Shapeshifter', 'Changeling', { p: 1, t: 1 }));
  check('the chooser would not offer a Demon', /nonsub:demon/.test(sel2.filter));
}
{
  const t = base();
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  tok(t, 'Create a 1/1 white Soldier creature token.');
  const r = comp('You may sacrifice a non-Demon creature. If you do, populate.');
  const sel = r.requirements.find(q => q.kind === 'card-selection');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, mayDo0: true, [sel.bind]: ids(bear), [r.requirements.find(q => /choose|permanent/.test(q.kind))?.bind]: bf(t, 0).find(c => c.token)?.instanceId });
  check('Promise of Aclazotz: Bear sacrificed, a second Soldier token', count(t, 0, 'Bear') === 0 && bf(t, 0).filter(c => c.token).length === 2, JSON.stringify(r.requirements.map(q => q.kind)));
}

section('filtered sacrifice: Blood token (Bloodcrazed Socialite, Wedding Security), Food token (The Cabbage Merchant)');
{
  const t = base();
  const wed = mk(t, 0, 'battlefield', SC('Wedding Security', 'Creature — Vampire Soldier', '', { p: 4, t: 4 }));
  run(t, 'Create a Food token.'); run(t, 'Create a Blood token.');
  const text = 'You may sacrifice a Blood token. If you do, put a +1/+1 counter on this creature and draw a card.';
  const r = comp(text, 'Wedding Security'); const sel = r.requirements.find(q => q.kind === 'card-selection');
  const names = () => bf(t, 0).map(c => t.game.cardDefinitions[c.definitionId]?.name);
  check('the Blood token, not the Food token, is the only legal choice', /Blood/.test(sel.filter) && /token/.test(sel.filter));
  const blood = bf(t, 0).find(c => c.token && /Blood/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || ''));
  const h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: wed.instanceId, mayDo0: true, [sel.bind]: ids(blood) });
  check('Wedding Security: Blood sacrificed, +1/+1 counter, a card drawn, Food kept', !bf(t, 0).includes(blood) && wed.counters?.['+1/+1'] === 1 && hand(t) === h0 + 1 && names().filter(n => n === 'Food').length === 1, JSON.stringify(names()));
  const h1 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: wed.instanceId, mayDo0: true, [sel.bind]: [] });
  check('no Blood token left: no counter and no card', wed.counters?.['+1/+1'] === 1 && hand(t) === h1);
}
{
  const t = base();
  const soc = mk(t, 0, 'battlefield', SC('Bloodcrazed Socialite', 'Creature — Vampire', '', { p: 3, t: 3 }));
  run(t, 'Create a Blood token.');
  const r = comp('You may sacrifice a Blood token. If you do, it gets +2/+2 until end of turn.', 'Bloodcrazed Socialite'); const sel = r.requirements.find(q => q.kind === 'card-selection');
  const blood = bf(t, 0).find(c => c.token);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: soc.instanceId, eventCard: soc.instanceId, mayDo0: true, [sel.bind]: ids(blood) });
  check('Bloodcrazed Socialite: it (the attacker) gets +2/+2', effectivePower(soc, t.game.cardDefinitions[soc.definitionId], t.game) === 5, String(effectivePower(soc, t.game.cardDefinitions[soc.definitionId], t.game)));
}
{
  const t = base();
  run(t, 'Create a Food token.'); run(t, 'Create a Treasure token.');
  const r = comp('Sacrifice a Food token.'); const sel = r.requirements[0];
  const food = bf(t, 0).find(c => /Food/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || ''));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [sel.bind]: ids(food) });
  check('The Cabbage Merchant: the Food token goes, the Treasure stays', bf(t, 0).length === 1 && /Treasure/.test(t.game.cardDefinitions[bf(t, 0)[0].definitionId]?.typeLine));
}

section('Punishing Punch / Thing Swing: damage equal to twice its power');
{
  const t = base();
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 3, t: 3 }));
  const theirs = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Ogre', '', { p: 2, t: 9 }));
  const r = run(t, 'Target creature you control deals damage equal to twice its power to target creature an opponent controls.', { target0: mine.instanceId, target1: theirs.instanceId });
  check('6 damage to their creature, none to mine', Number(theirs.damageMarked || 0) === 6 && Number(mine.damageMarked || 0) === 0, `${theirs.damageMarked} / ${mine.damageMarked}`);
  check('the second target is "an opponent controls" and excludes the first', r.requirements[1].scope === 'target creature an opponent controls' && r.requirements[1].excludeBind === 'target0');
}

section('Incinerate / Jaya Ballard: "can\'t be regenerated"');
{
  const text = "Incinerate deals 3 damage to any target. A creature dealt damage this way can't be regenerated this turn.";
  const t = base();
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 3 }));
  bear.temporaryEffects = [{ kind: 'regen-shield' }];
  run(t, text, { target0: bear.instanceId });
  check('a creature with a regeneration shield dies', !bf(t, 1).includes(bear) && t.P(1).deck.graveyard.includes(bear), t.names(1, 'battlefield').join());
  const t2 = base();
  const bear2 = mk(t2, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 3 }));
  bear2.temporaryEffects = [{ kind: 'regen-shield' }];
  run(t2, 'Test Card deals 3 damage to any target.', { target0: bear2.instanceId });
  check('control: the same damage without the rider is regenerated', bf(t2, 1).includes(bear2) && bear2.tapped);
  const t3 = base();
  const bear3 = mk(t3, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 9 }));
  run(t3, text, { target0: bear3.instanceId });
  check('a creature that survives is marked: no regeneration for the rest of the turn', (bear3.temporaryEffects || []).some(e => e.kind === 'cant-regenerate') && Number(bear3.damageMarked) === 3);
  const t4 = base(); const life = t4.P(1).life;
  run(t4, text, { target0: t4.P(1).playerId });
  check('a player target: 3 damage and no error', t4.P(1).life === life - 3);
  const t5 = base();
  const prot = mk(t5, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 9 }));
  t5.game.damagePrevention = [{ targetId: prot.instanceId, amount: 10 }];
  run(t5, text, { target0: prot.instanceId });
  check('all damage prevented: no damage and the creature is not marked', Number(prot.damageMarked || 0) === 0 && !(prot.temporaryEffects || []).some(e => e.kind === 'cant-regenerate'), JSON.stringify([prot.damageMarked, prot.temporaryEffects]));
}

section('keywords and a quoted triggered ability (Hunter\'s Prowess, Pain 101, Strength of Will, Root Manipulation ...)');
{
  const t = base();
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), opp = t.P(1).playerId;
  const text = 'Until end of turn, target creature gets +3/+3 and gains trample and "Whenever this creature deals combat damage to a player, draw that many cards."';
  const r = run(t, text, { target0: bear.instanceId });
  check('+3/+3, trample and the granted ability', effectivePower(bear, t.game.cardDefinitions[bear.definitionId], t.game) === 5 && hasKeyword(bear, t.game.cardDefinitions[bear.definitionId], 'trample', t.game) && (bear.grantedText || []).some(x => /draw that many cards/.test(x)), JSON.stringify([bear.grantedText]));
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: bear.instanceId, controllerId: t.P(0).playerId, playerId: opp, amount: 5 });
  const pt = (t.game.pendingTriggers || []).filter(x => x.sourceId === bear.instanceId);
  check('combat damage to a player puts the granted trigger on the stack', pt.length === 1, JSON.stringify((t.game.pendingTriggers || []).map(x => x.abilityText)));
  const hc = hand(t);
  if (pt[0]) { const rr = comp(String(pt[0].abilityText).replace(/^Whenever [^,]+, /, '')); applyEffects(t.game, t.P(0).playerId, rr.effects, { sourceId: bear.instanceId, eventAmount: 5, ...(pt[0].bindings || {}) }); }
  check('"draw that many cards" draws the damage dealt (5)', hand(t) === hc + 5, `${hc} -> ${hand(t)}`);
  const t2 = base(); const bear2 = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const t2other = mk(t2, 0, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t2, text, { target0: bear2.instanceId });
  check('only the chosen creature is changed', !(t2other.grantedText || []).length && effectivePower(t2other, t2.game.cardDefinitions[t2other.definitionId], t2.game) === 2);
}
{
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 1, t: 1 })), o = mk(t, 1, 'battlefield', SC('O', 'Creature — Bear', '', { p: 1, t: 1 }));
  run(t, 'Until end of turn, creatures you control get +2/+2 and gain menace and "Whenever this creature attacks, you gain 1 life."');
  check('Root Manipulation: both of my creatures, not the opponent\'s', effectivePower(a, t.game.cardDefinitions[a.definitionId], t.game) === 4 && effectivePower(b, t.game.cardDefinitions[b.definitionId], t.game) === 3 && effectivePower(o, t.game.cardDefinitions[o.definitionId], t.game) === 1 && (a.grantedText || []).length === 1 && (b.grantedText || []).length === 1 && !(o.grantedText || []).length);
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'attacks', sourceId: a.instanceId, controllerId: t.P(0).playerId });
  check('attacking with one triggers the granted ability once', (t.game.pendingTriggers || []).filter(x => x.sourceId === a.instanceId).length === 1, JSON.stringify((t.game.pendingTriggers || []).map(x => [x.sourceId === a.instanceId, x.abilityText])));
}
{
  const t = base();
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, 'Until end of turn, target creature gains deathtouch and "When this creature dies, return it to the battlefield tapped under its owner\'s control."', { target0: bear.instanceId });
  check('Pain 101: deathtouch and the dies-ability are granted', hasKeyword(bear, t.game.cardDefinitions[bear.definitionId], 'deathtouch', t.game) && (bear.grantedText || []).some(x => /dies, return it/.test(x)));
}

section('"that player loses the game" is that player (Vraska, Scheming Gorgon -10, granted ability)');
{
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, 'Until end of turn, creatures you control gain deathtouch and "Whenever this creature deals damage to an opponent, that player loses the game."');
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: a.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2 });
  const tr = (t.game.pendingTriggers || []).find(x => x.sourceId === a.instanceId);
  check('the granted ability triggers on damage to an opponent', !!tr);
  const b = triggerBindings(t.game, tr);
  applyEffects(t.game, t.P(0).playerId, comp('That player loses the game.').effects, { sourceId: a.instanceId, ...b });
  check('the damaged opponent loses, the controller does not', !!t.P(1).counters?.lostGame && !t.P(0).counters?.lostGame, JSON.stringify([t.P(0).counters?.lostGame, t.P(1).counters?.lostGame]));
}

section('"(You may) exile / sacrifice X. If you do, A. If you don\'t, B." (Masked Vandal, Master Skald, Aegis Sculptor, Entrails Feaster, Ravenous Vampire, Charnel Troll, Forsaken City)');
// Gathers the choices the way the game does (asking the yes/no first, a pick only when it is needed) and then resolves the effects.
function play(t, text, name, src, answers = {}, pre = {}) {
  const r = comp(text, name), asked = [], bindings = { sourceId: src ? src.instanceId : null, ...pre };
  const ask = (key, build) => {
    const b = build(); asked.push(b.kind + ':' + (b.prompt || ''));
    const a = Object.entries(answers).find(([k]) => b.kind === k || key.endsWith(k));
    if (a) return typeof a[1] === 'function' ? a[1](b) : a[1];
    if (b.kind === 'confirm') return true;
    if (b.kind === 'choose-many') return b.options.slice(0, b.min).map(o => o.id);
    return b.options[0].id;
  };
  gatherRequirements(t.game, { player: t.P(0), sourceName: name }, r.requirements, bindings, ask, 'k');
  applyEffects(t.game, t.P(0).playerId, r.effects, bindings);
  return { r, asked, bindings };
}
const gy = (t, i, name, type = 'Creature — Bear') => mk(t, i, 'graveyard', SC(name, type, '', { p: 1, t: 1 }));
{
  const text = 'You may exile a creature card from your graveyard. If you do, exile target artifact or enchantment an opponent controls.';
  const t = base(); const vandal = mk(t, 0, 'battlefield', SC('Masked Vandal', 'Creature — Shapeshifter', '', { p: 1, t: 2 }));
  const g1 = gy(t, 0, 'Dead Bear'), g2 = gy(t, 0, 'Dead Wolf'), land = gy(t, 0, 'Dead Land', 'Land');
  const art = mk(t, 1, 'battlefield', SC('Relic', 'Artifact'));
  const { asked } = play(t, text, 'Masked Vandal', vandal, { 'choose-many': b => [g2.instanceId], 'confirm': true }, { target0: art.instanceId });
  check('Masked Vandal: the chosen creature card and the artifact are exiled, the land card stays', t.P(0).deck.exile.includes(g2) && !t.P(0).deck.graveyard.includes(g2) && t.P(0).deck.graveyard.includes(g1) && t.P(0).deck.graveyard.includes(land) && t.P(1).deck.exile.includes(art), asked.join(' | '));
  const t2 = base(); const v2 = mk(t2, 0, 'battlefield', SC('Masked Vandal', 'Creature — Shapeshifter', '', { p: 1, t: 2 }));
  const h1 = gy(t2, 0, 'Dead Bear'), art2 = mk(t2, 1, 'battlefield', SC('Relic', 'Artifact'));
  const r2 = play(t2, text, 'Masked Vandal', v2, { confirm: false }, { target0: art2.instanceId });
  check('answering no: nothing exiled, no pick asked, the artifact stays', t2.P(0).deck.graveyard.includes(h1) && t2.P(1).deck.battlefield.includes(art2) && !r2.asked.some(a => /^choose-many/.test(a)), r2.asked.join(' | '));
  const t3 = base(); const v3 = mk(t3, 0, 'battlefield', SC('Masked Vandal', 'Creature — Shapeshifter', '', { p: 1, t: 2 })); const art3 = mk(t3, 1, 'battlefield', SC('Relic', 'Artifact'));
  play(t3, text, 'Masked Vandal', v3, {}, { target0: art3.instanceId });
  check('no creature card in the graveyard: "If you do" is false, the artifact stays', t3.P(1).deck.battlefield.includes(art3));
}
{
  const text = 'Exile a creature card from your graveyard. If you do, put a +1/+1 counter on this creature. Otherwise, sacrifice it.';
  const t = base(); const troll = mk(t, 0, 'battlefield', SC('Charnel Troll', 'Creature — Troll', '', { p: 3, t: 3 }));
  const g = gy(t, 0, 'Dead Bear'); const asked = play(t, text, 'Charnel Troll', troll).asked;
  check('Charnel Troll: one creature card is exiled with no question, +1/+1 counter, not sacrificed', t.P(0).deck.exile.includes(g) && troll.counters?.['+1/+1'] === 1 && bf(t, 0).includes(troll) && asked.length === 0, asked.join(' | '));
  play(t, text, 'Charnel Troll', troll);
  check('no creature card left: the Troll is sacrificed', !bf(t, 0).includes(troll) && t.P(0).deck.graveyard.includes(troll));
}
{
  const text = 'You may exile a creature card from a graveyard. If you do, put a +1/+1 counter on this creature. If you don\'t, tap this creature.';
  const t = base(); const f = mk(t, 0, 'battlefield', SC('Entrails Feaster', 'Creature — Zombie Cat', '', { p: 1, t: 1 }));
  const og = gy(t, 1, 'Their Bear');
  play(t, text, 'Entrails Feaster', f);
  check('Entrails Feaster: exiles from an opponent\'s graveyard, +1/+1 counter, stays untapped', t.P(1).deck.exile.includes(og) && f.counters?.['+1/+1'] === 1 && !f.tapped);
  const t2 = base(); const f2 = mk(t2, 0, 'battlefield', SC('Entrails Feaster', 'Creature — Zombie Cat', '', { p: 1, t: 1 })); const og2 = gy(t2, 1, 'Their Bear');
  play(t2, text, 'Entrails Feaster', f2, { confirm: false });
  check('declining: the card stays, no counter, the Feaster is tapped', t2.P(1).deck.graveyard.includes(og2) && !f2.counters?.['+1/+1'] && f2.tapped === true);
  const t3 = base(); const f3 = mk(t3, 0, 'battlefield', SC('Entrails Feaster', 'Creature — Zombie Cat', '', { p: 1, t: 1 }));
  play(t3, text, 'Entrails Feaster', f3);
  check('saying yes with no creature card anywhere: nothing exiled, so it is tapped', f3.tapped === true && !f3.counters?.['+1/+1']);
}
{
  const text = 'You may exile two cards from your graveyard. If you do, put a +1/+1 counter on this creature.';
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Aegis Sculptor', 'Creature — Bird Wizard', '', { p: 2, t: 2 }));
  gy(t, 0, 'One', 'Instant');
  play(t, text, 'Aegis Sculptor', a);
  check('Aegis Sculptor: only one card in the graveyard, nothing exiled and no counter', t.P(0).deck.exile.length === 0 && !a.counters?.['+1/+1']);
  gy(t, 0, 'Two', 'Instant'); gy(t, 0, 'Three', 'Instant');
  play(t, text, 'Aegis Sculptor', a, { 'choose-many': b => b.options.slice(0, 2).map(o => o.id) });
  check('with three cards: two exiled, one counter', t.P(0).deck.exile.length === 2 && t.P(0).deck.graveyard.length === 1 && a.counters?.['+1/+1'] === 1);
}
{
  const text = 'You may sacrifice a nonartifact creature. If you do, put a +1/+1 counter on this creature. If you don\'t, tap this creature.';
  const t = base(); const v = mk(t, 0, 'battlefield', SC('Ravenous Vampire', 'Creature — Vampire', '', { p: 4, t: 4 }));
  const gol = mk(t, 0, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 1, t: 1 }));
  play(t, text, 'Ravenous Vampire', v, {}, {});
  check('Ravenous Vampire: the Golem is an artifact creature, so only the Vampire itself is legal (it sacrifices itself)', !bf(t, 0).includes(v) && bf(t, 0).includes(gol));
  const t2 = base(); const v2 = mk(t2, 0, 'battlefield', SC('Ravenous Vampire', 'Creature — Vampire', '', { p: 4, t: 4 })); const bear = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  play(t2, text, 'Ravenous Vampire', v2, { 'choose-many': b => [bear.instanceId] });
  check('with a Bear to give: the Bear is sacrificed, +1/+1 counter, untapped', !bf(t2, 0).includes(bear) && v2.counters?.['+1/+1'] === 1 && !v2.tapped);
  const t3 = base(); const v3 = mk(t3, 0, 'battlefield', SC('Ravenous Vampire', 'Creature — Vampire', '', { p: 4, t: 4 })); const bear3 = mk(t3, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  play(t3, text, 'Ravenous Vampire', v3, { confirm: false });
  check('declining: the Bear lives, no counter, the Vampire is tapped', bf(t3, 0).includes(bear3) && !v3.counters?.['+1/+1'] && v3.tapped === true);
}
{
  const text = 'You may exile a card from your hand. If you do, untap this land.';
  const t = base(); const city = mk(t, 0, 'battlefield', SC('Forsaken City', 'Land')); city.tapped = true;
  const h = mk(t, 0, 'hand', SC('Spare', 'Sorcery'));
  const r = play(t, text, 'Forsaken City', city, { confirm: false });
  check('Forsaken City: no -> the card is kept and the land stays tapped', t.P(0).deck.hand.includes(h) && city.tapped === true);
  play(t, text, 'Forsaken City', city, { 'choose-many': b => [h.instanceId] });
  check('yes -> that card is exiled from hand and the land untaps', t.P(0).deck.exile.includes(h) && !t.P(0).deck.hand.includes(h) && !city.tapped);
}

done();
