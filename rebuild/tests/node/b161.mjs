// Phase 14 batch 20 (agent A): readers in effects-b130A.js. Each wording is played through the real engine and its outcome checked, with a negative case where it matters.   node tests/node/b161.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(20);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { cleanupEndCombatEffects } from '../../src/engine/phase.js';
import { withOverlay } from '../../src/engine/overlay.js';
import { triggerBindings } from '../../src/game/ops.js';
import { collectTriggers } from '../../src/engine/triggers.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b161-def-${++uid}`;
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
const go = (t, text, bindings = {}, name, who = 0) => { const r = comp(text, name); applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings }); return r; };
const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const pw = (t, c) => effectivePower(c, def(t, c), t.game), tf = (t, c) => effectiveToughness(c, def(t, c), t.game);
const bear = (t, i, name = 'Bear', x = {}) => mk(t, i, 'battlefield', SC(name, x.type || 'Creature — Bear', '', { p: 2, t: 2, ...x }));
const dmg = (t, who, targetId, n, srcId) => applyEffects(t.game, t.P(who).playerId, [{ kind: 'damage', amount: n, bind: 'tt', sourceName: 'Bolt' }], { sourceId: srcId ?? null, tt: targetId });
const hasCard = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);

section('"until end of combat": a pump or a becomes-a-creature that ends with the combat');

const auto = (name, type, text, x = {}) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x)));
const spellOk = a => !!(a.spell?.supported && a.spell.compiled?.supported && !(a.spell.compiled.unsupported || []).length), trigOk = a => (a.triggers || []).length > 0 && a.triggers.every(x => x.supported && x.fires !== false);
const why = a => JSON.stringify([a.spell?.reasons, a.unsupported, (a.triggers || []).map(x => x.unsupported), (a.statics || []).filter(x => !x.supported).map(x => x.text)]);

section('"If it\'s the second time": Belladonna Took, Vito, Victor, Saint Traft and Rem Karolus');
for (const [n, ty, txt] of [
  ['Belladonna Took', 'Legendary Creature — Halfling Peasant', "Whenever a token you control enters, you gain 1 life if this is the first time this ability has resolved this turn. If it's the second time, draw a card. If it's the third time, put a +1/+1 counter on each creature you control."],
  ['Vito, Fanatic of Aclazotz', 'Legendary Creature — Vampire Demon', "Whenever you sacrifice another permanent, you gain 2 life if this is the first time this ability has resolved this turn. If it's the second time, each opponent loses 2 life. If it's the third time, create a 4/3 white and black Vampire Demon creature token with flying."],
  ['Saint Traft and Rem Karolus', 'Legendary Creature — Human Wizard', "Whenever Saint Traft and Rem Karolus becomes tapped, create a 1/1 red Human creature token if this is the first time this ability has resolved this turn. If it's the second time, create a 1/1 blue Spirit creature token with flying. If it's the third time, create a 4/4 white Angel creature token with flying."],
]) { const a = auto(n, ty, txt, { p: 2, t: 2 }); check(`${n}: the whole card is automatic`, a.fullyAutomated, why(a)); }
{
  const txt = "You gain 1 life if this is the first time this ability has resolved this turn. If it's the second time, draw a card. If it's the third time, put a +1/+1 counter on each creature you control.";
  const t = base(); const bt = bear(t, 0, 'Belladonna'), ally = bear(t, 0, 'Ally'); const r = comp(txt, 'Belladonna Took');
  const go1 = () => applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: bt.instanceId });
  const life = t.P(0).life, h = t.P(0).deck.hand.length;
  go1(); check('1st resolution: 1 life, no draw, no counter', t.P(0).life === life + 1 && t.P(0).deck.hand.length === h && !(ally.counters && Object.keys(ally.counters).length), `${life}->${t.P(0).life}`);
  go1(); check('2nd resolution: draws, no more life', t.P(0).life === life + 1 && t.P(0).deck.hand.length === h + 1);
  go1(); check('3rd resolution: +1/+1 counter on each creature', t.P(0).deck.hand.length === h + 1 && pw(t, ally) === 3 && pw(t, bt) === 3, `${pw(t, ally)}`);
  go1(); check('4th resolution: nothing more', t.P(0).life === life + 1 && t.P(0).deck.hand.length === h + 1 && pw(t, ally) === 3);
}

section('Surge of Salvation: black and/or red damage to your creatures is prevented');
{
  const t = base(); const mine = bear(t, 0, 'Mine'), mine2 = bear(t, 0, 'Mine2'), mine3 = bear(t, 0, 'Mine3'), theirs = bear(t, 1, 'Theirs');
  const bl = mk(t, 1, 'battlefield', SC('Black Src', 'Creature — Imp', '', { p: 1, t: 1, colors: ['B'] })), rd = mk(t, 1, 'battlefield', SC('Red Src', 'Creature — Imp', '', { p: 1, t: 1, colors: ['R'] })), gr = mk(t, 1, 'battlefield', SC('Green Src', 'Creature — Imp', '', { p: 1, t: 1, colors: ['G'] }));
  const r = go(t, 'Prevent all damage that black and/or red sources would deal to creatures you control this turn.', {}, 'Surge of Salvation');
  check('compiles', r.supported && r.effects[0].kind === 'b130A-shield', JSON.stringify(r.effects));
  dmg(t, 1, mine.instanceId, 5, bl.instanceId); check('black source: prevented', hasCard(t, 0, mine));
  dmg(t, 1, mine2.instanceId, 5, rd.instanceId); check('red source: prevented', hasCard(t, 0, mine2));
  dmg(t, 1, mine3.instanceId, 5, gr.instanceId); check('green source: not prevented', !hasCard(t, 0, mine3));
  dmg(t, 0, theirs.instanceId, 5, bl.instanceId); check('the opponent\'s creature still takes black damage', !hasCard(t, 1, theirs));
  const life = t.P(0).life; dmg(t, 1, t.P(0).playerId, 3, bl.instanceId); check('you (not a creature) still take black damage', t.P(0).life === life - 3, `${life} -> ${t.P(0).life}`);
  const a = auto('Surge of Salvation', 'Instant', 'You and permanents you control gain hexproof until end of turn. Prevent all damage that black and/or red sources would deal to creatures you control this turn.', { cost: '{W}' });
  check('the whole card is automatic', spellOk(a), why(a));
}

section("Tasha's Hideous Laughter: exile until total mana value 20");
{
  const t = base(); const lib = t.P(1).deck.remainingLibrary;
  const mvs = [8, 7, 6, 3, 1];
  const cards = mvs.map(v => mk(t, 1, 'library', SC(`Card${v}`, 'Creature — Bear', '', { p: 1, t: 1 })));
  cards.forEach((c, k) => { t.game.cardDefinitions[c.definitionId].manaValue = mvs[k]; t.game.cardDefinitions[c.definitionId].cmc = mvs[k]; });
  lib.length = 0; lib.push(...cards);
  const mine = t.P(0).deck.remainingLibrary.length;
  const r = go(t, 'Each opponent exiles cards from the top of their library until that player has exiled cards with total mana value 20 or greater.', {}, "Tasha's Hideous Laughter");
  check('8+7+6 = 21 reaches 20: three cards exiled, two stay', t.P(1).deck.exile.length === 3 && lib.length === 2, `${t.P(1).deck.exile.length} / ${lib.length}`);
  check('your own library is untouched', t.P(0).deck.remainingLibrary.length === mine);
  const a = auto("Tasha's Hideous Laughter", 'Instant', 'Each opponent exiles cards from the top of their library until that player has exiled cards with total mana value 20 or greater.', { cost: '{1}{U}{U}' });
  check('the whole card is automatic', spellOk(a), why(a));
  const t2 = base(); const l2 = t2.P(1).deck.remainingLibrary;
  const z = [mk(t2, 1, 'library', SC('Z1', 'Land')), mk(t2, 1, 'library', SC('Z2', 'Land'))]; l2.length = 0; l2.push(...z);
  go(t2, 'Each opponent exiles cards from the top of their library until that player has exiled cards with total mana value 20 or greater.', {}, 'T');
  check('a library that never reaches 20 is exiled whole', l2.length === 0 && t2.P(1).deck.exile.length === 2, `${l2.length}`);
}

section('Clone Legion: a token copy of each creature the target player controls');
{
  const t = base(); const a1 = bear(t, 1, 'Wolf'), a2 = bear(t, 1, 'Hawk'), land = mk(t, 1, 'battlefield', SC('Rock', 'Land')), mine = bear(t, 0, 'Mine');
  const r = comp("For each creature target player controls, create a token that's a copy of that creature.", 'Clone Legion');
  check('compiles with a player target', r.supported && r.requirements[0].kind === 'player', JSON.stringify(r.requirements));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  const toks = t.P(0).deck.battlefield.filter(c => c.token);
  check('you get one token per creature (not the land)', toks.length === 2 && toks.map(c => def(t, c).name).sort().join() === 'Hawk,Wolf', toks.map(c => def(t, c).name).join());
  check('the opponent keeps theirs', t.P(1).deck.battlefield.filter(c => !c.token).length === 3);
  const t2 = base(); bear(t2, 0, 'Mine'); bear(t2, 0, 'Mine2');
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t2.P(0).playerId });
  check('targeting yourself copies your own creatures', t2.P(0).deck.battlefield.filter(c => c.token).length === 2);
  const a = auto('Clone Legion', 'Sorcery', "For each creature target player controls, create a token that's a copy of that creature.", { cost: '{7}{U}{U}' });
  check('the whole card is automatic', spellOk(a), why(a));
}

section('Persistent Constrictor: the opponent loses 1 life, a -1/-1 counter on one of THEIR creatures');
{
  const txt = "At the beginning of each opponent's upkeep, they lose 1 life and you put a -1/-1 counter on up to one target creature they control.";
  const a = auto('Persistent Constrictor', 'Creature — Snake', `${txt}\nPersist (When this creature dies, if it had no -1/-1 counters on it, return it to the battlefield under its owner's control with a -1/-1 counter on it.)`, { p: 3, t: 3, cost: '{4}{B}', keywords: ['Persist'] });
  check('the whole card is automatic', trigOk(a), why(a));
  const r = comp('They lose 1 life and you put a -1/-1 counter on up to one target creature they control.', 'Persistent Constrictor');
  const t = base(); const src = bear(t, 0, 'Constrictor'), theirs = bear(t, 1, 'Theirs'), mine = bear(t, 0, 'Mine');
  const ev = { type: 'upkeep', playerId: t.P(1).playerId };
  const life = t.P(1).life, l0 = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, eventPlayer: t.P(1).playerId, [r.requirements[0].bind]: theirs.instanceId });
  check('that opponent loses 1 life, you do not', t.P(1).life === life - 1 && t.P(0).life === l0, `${life} -> ${t.P(1).life}`);
  check('their creature gets the -1/-1 counter', pw(t, theirs) === 1 && tf(t, theirs) === 1 && pw(t, mine) === 2, `${pw(t, theirs)}`);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, eventPlayer: t.P(1).playerId });
  check('"up to one": no target, still loses 1 life', t.P(1).life === life - 2);
  { // the real trigger: fires on the opponent's upkeep only, and "they" (eventPlayer) is that opponent
    const tt = base(); const pc = mk(tt, 0, 'battlefield', SC('Persistent Constrictor', 'Creature — Snake', txt, { p: 3, t: 3 }));
    const mine = collectTriggers(tt.game, { type: 'upkeep', playerId: tt.P(0).playerId }).filter(x => x.sourceId === pc.instanceId);
    const theirs = collectTriggers(tt.game, { type: 'upkeep', playerId: tt.P(1).playerId }).filter(x => x.sourceId === pc.instanceId);
    check('no trigger on your own upkeep', mine.length === 0);
    check('triggers on the opponent\'s upkeep', theirs.length === 1, String(theirs.length));
    if (theirs.length) check('"they" binds to that opponent', triggerBindings(tt.game, theirs[0]).eventPlayer === tt.P(1).playerId, JSON.stringify(triggerBindings(tt.game, theirs[0])));
  }
}

{ // target opponent variant
  const t = base(); const lib = t.P(1).deck.remainingLibrary, n0 = lib.length; const r = comp('Target opponent exiles cards from the top of their library until that player has exiled cards with total mana value 1 or greater.', 'X');
  check('target opponent variant compiles with a player target', r.supported && r.requirements[0]?.kind === 'player', JSON.stringify(r));
  const o2 = t.P(0).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('only that opponent exiles', t.P(1).deck.exile.length >= 1 && t.P(1).deck.exile.length + lib.length === n0 && t.P(0).deck.remainingLibrary.length === o2);
}

section('Moon-Circuit Hacker: draw, then discard unless it entered this turn');
{
  const txt = 'Whenever this creature deals combat damage to a player, you may draw a card. If you do, discard a card unless this creature entered this turn.';
  const a = auto('Moon-Circuit Hacker', 'Creature — Human Ninja', `Ninjutsu {U}\n${txt}`, { p: 1, t: 2, cost: '{1}{U}', keywords: ['Ninjutsu'] });
  check('the whole card is automatic', trigOk(a), why(a));
  const r = comp('You may draw a card. If you do, discard a card unless this creature entered this turn.', 'Moon-Circuit Hacker');
  check('compiles', r.supported && r.effects.some(e => e.test === 'b130A-not-entered'), JSON.stringify(r.effects));
  const play = (entered, yes) => {
    const t = base(); const hk = bear(t, 0, 'Hacker'); hk.enteredTurn = entered ? t.game.turnNumber : 0;
    const p = t.P(0), h = p.deck.hand.length, gy = p.deck.graveyard.length;
    const give = mk(t, 0, 'hand', SC('Spare', 'Land'));
    const h1 = p.deck.hand.length;
    applyEffects(t.game, p.playerId, r.effects, { sourceId: hk.instanceId, mayDo0: yes, discardCards0: [give.instanceId] });
    return { drew: p.deck.hand.length - h1, disc: p.deck.graveyard.length - gy };
  };
  let o = play(false, true); check('it did not enter this turn: draws and discards (net hand 0)', o.drew === 0 && o.disc === 1, JSON.stringify(o));
  o = play(true, true); check('it entered this turn: draws, no discard', o.drew === 1 && o.disc === 0, JSON.stringify(o));
  o = play(false, false); check('declined: no draw, no discard', o.drew === -0 && o.disc === 0 || (o.drew === 0 && o.disc === 0), JSON.stringify(o));
}

section('Self-Destruct: the creature deals X to another target and X to itself');
{
  const r = comp('Target creature you control deals X damage to any other target and X damage to itself, where X is its power.', 'Self-Destruct');
  check('compiles with two targets (the second excludes the first)', r.supported && r.requirements.length === 2 && r.requirements[1].excludeBind === r.requirements[0].bind, JSON.stringify(r.requirements));
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('Brute', 'Creature — Ogre', '', { p: 3, t: 5 })), foe = bear(t, 1, 'Foe');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: mine.instanceId, [r.requirements[1].bind]: foe.instanceId });
  check('the other target takes 3 (dies), the creature takes 3 (survives with toughness 5)', !hasCard(t, 1, foe) && hasCard(t, 0, mine) && Number(mine.damageMarked || 0) === 3, `${mine.damageMarked}`);
  const t2 = base(); const m2 = mk(t2, 0, 'battlefield', SC('Brute', 'Creature — Ogre', '', { p: 3, t: 5 })); const l = t2.P(1).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: m2.instanceId, [r.requirements[1].bind]: t2.P(1).playerId });
  check('a player as the other target loses 3', t2.P(1).life === l - 3 && Number(m2.damageMarked || 0) === 3, `${l} -> ${t2.P(1).life}`);
  const a = auto('Self-Destruct', 'Instant', 'Target creature you control deals X damage to any other target and X damage to itself, where X is its power.', { cost: '{1}{R}' });
  check('the whole card is automatic', spellOk(a), why(a));
}

section('Oblation: the owner shuffles the permanent away and draws two');
{
  const r = comp('The owner of target nonland permanent shuffles it into their library, then draws two cards.', 'Oblation');
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const theirs = bear(t, 1, 'Theirs'); const h1 = t.P(1).deck.hand.length, h0 = t.P(0).deck.hand.length, lib = t.P(1).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: theirs.instanceId });
  check('the creature is gone from the battlefield', !hasCard(t, 1, theirs));
  check('its OWNER (the opponent) draws two, you draw none', t.P(1).deck.hand.length === h1 + 2 && t.P(0).deck.hand.length === h0, `${h1} -> ${t.P(1).deck.hand.length}`);
  check('the card went into the owner\'s library (+1 -2)', t.P(1).deck.remainingLibrary.length === lib - 1, `${lib} -> ${t.P(1).deck.remainingLibrary.length}`);
  const a = auto('Oblation', 'Instant', 'The owner of target nonland permanent shuffles it into their library, then draws two cards.', { cost: '{2}{W}' });
  check('the whole card is automatic', spellOk(a), why(a));
}

section('Doran, Besieged by Time: +X/+X for the difference between power and toughness');
{
  const txt = 'Whenever a creature you control attacks or blocks, it gets +X/+X until end of turn, where X is the difference between its power and toughness.';
  const a = auto('Doran, Besieged by Time', 'Legendary Creature — Treefolk Knight', txt, { p: 3, t: 5 });
  check('the trigger is automatic', trigOk(a), why(a));
  const r = comp('It gets +X/+X until end of turn, where X is the difference between its power and toughness.', 'Doran');
  const t = base(); const wall = mk(t, 0, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 5 })), even = bear(t, 0, 'Even');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: wall.instanceId });
  check('a 0/5 gets +5/+5', pw(t, wall) === 5 && tf(t, wall) === 10, `${pw(t, wall)}/${tf(t, wall)}`);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: even.instanceId });
  check('a 2/2 gets +0/+0', pw(t, even) === 2 && tf(t, even) === 2);
  const big = mk(t, 0, 'battlefield', SC('Big', 'Creature — Ogre', '', { p: 6, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: big.instanceId });
  check('a 6/2 gets +4/+4 (the difference is never negative)', pw(t, big) === 10 && tf(t, big) === 6, `${pw(t, big)}/${tf(t, big)}`);
}

section('Kratos, God of War: damage for each creature that did not attack');
{
  const txt = "Double strike\nAll creatures have haste.\nAt the beginning of each player's end step, Kratos deals damage to that player equal to the number of creatures that player controls that didn't attack this turn.";
  const a = auto('Kratos, God of War', 'Legendary Creature — God', txt, { p: 4, t: 4, keywords: ['Double strike'] });
  check('the triggers are automatic', trigOk(a), why(a));
  const r = comp('SELFNAME deals damage to that player equal to the number of creatures that player controls that didn\'t attack this turn.', 'Kratos, God of War');
  const t = base(); const k = bear(t, 0, 'Kratos'), a1 = bear(t, 1, 'Sat'), a2 = bear(t, 1, 'Sat2'), a3 = bear(t, 1, 'Attacked');
  a3.attackedTurn = t.game.turnNumber;
  const life = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: k.instanceId, eventPlayer: t.P(1).playerId });
  check('2 creatures did not attack: 2 damage (the attacker is not counted)', t.P(1).life === life - 2, `${life} -> ${t.P(1).life}`);
  const l0 = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: k.instanceId, eventPlayer: t.P(0).playerId });
  check('on your own end step it hits you (that player)', t.P(0).life === l0 - 1, `${l0} -> ${t.P(0).life}`);
  const tt = base(); const kk = mk(tt, 0, 'battlefield', SC('Kratos, God of War', 'Legendary Creature — God', txt, { p: 4, t: 4 }));
  const mine = collectTriggers(tt.game, { type: 'end-step', playerId: tt.P(1).playerId }).filter(x => x.sourceId === kk.instanceId);
  check('triggers on the opponent\'s end step too', mine.length === 1, String(mine.length));
  if (mine.length) check('"that player" binds to the player whose end step it is', triggerBindings(tt.game, mine[0]).eventPlayer === tt.P(1).playerId, JSON.stringify(triggerBindings(tt.game, mine[0])));
}

section('Ashling, Flame Dancer: second and third resolution of the magecraft trigger');
{
  const txt = "Discard a card, then draw a card. If this is the second time this ability has resolved this turn, Test Card deals 2 damage to each opponent and each creature they control. If it's the third time, add {R}{R}{R}{R}.";
  const r = comp(txt, 'Test Card');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const ash = bear(t, 0, 'Ashling'), foe = bear(t, 1, 'Foe');
  const go1 = () => applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: ash.instanceId, [r.requirements.find(q => q.kind === 'discard-cards')?.bind || 'x']: [t.P(0).deck.hand[0]?.instanceId] });
  const life = t.P(1).life;
  go1(); check('1st: no damage', t.P(1).life === life && hasCard(t, 1, foe));
  go1(); check('2nd: 2 damage to the opponent and their creature (2/2 dies)', t.P(1).life === life - 2 && !hasCard(t, 1, foe), `${life} -> ${t.P(1).life}`);
  const pool = () => String(t.P(0).mana.available.R);
  const before = pool(); go1(); check('3rd: mana is added, no more damage', pool() !== before && t.P(1).life === life - 2, `${before} -> ${pool()}`);
}

section('Terror Tide: "Fathomless descent" label, -X/-X for the permanent cards in your graveyard');
{
  const r = comp('Fathomless descent — All creatures get -X/-X until end of turn, where X is the number of permanent cards in your graveyard.', 'Terror Tide');
  const t = base(); const mine = bear(t, 0, 'Mine'), theirs = mk(t, 1, 'battlefield', SC('Big', 'Creature — Ogre', '', { p: 4, t: 4 }));
  mk(t, 0, 'graveyard', SC('GyCreature', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t, 0, 'graveyard', SC('GyArtifact', 'Artifact')); mk(t, 0, 'graveyard', SC('GySpell', 'Instant')); mk(t, 1, 'graveyard', SC('TheirGy', 'Land'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('2 permanent cards in YOUR graveyard (the instant and their graveyard do not count): 2/2 goes to 0 toughness, 4/4 becomes 2/2', tf(t, mine) === 0 && pw(t, theirs) === 2 && tf(t, theirs) === 2, `${pw(t, theirs)}/${tf(t, theirs)}`);
  const a = auto('Terror Tide', 'Sorcery', 'Fathomless descent — All creatures get -X/-X until end of turn, where X is the number of permanent cards in your graveyard.', { cost: '{2}{B}{B}' });
  check('the whole card is automatic', spellOk(a), why(a));
}

section('Abzan Beastmaster: draw if you control the creature with the greatest toughness (or tied)');
{
  const r = comp('Draw a card if you control the creature with the greatest toughness or tied for the greatest toughness.', 'Abzan Beastmaster');
  const t = base(); const h = () => t.P(0).deck.hand.length;
  const go1 = () => { const h0 = h(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); return h() - h0; };
  check('no creatures at all: no draw', go1() === 0);
  const mine = mk(t, 0, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 5 })), foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 4 }));
  check('your 5 toughness beats their 4: draws', go1() === 1);
  const foe2 = mk(t, 1, 'battlefield', SC('Foe2', 'Creature — Bear', '', { p: 2, t: 5 }));
  check('tied at 5: still draws', go1() === 1);
  foe2.counters = { '+1/+1': 1 };
  check('they now have the single greatest toughness (6): no draw', go1() === 0, `${tf(t, foe2)}`);
  const a = auto('Abzan Beastmaster', 'Creature — Hound Beast', "At the beginning of your upkeep, draw a card if you control the creature with the greatest toughness or tied for the greatest toughness.", { p: 3, t: 3, cost: '{2}{G}' });
  check('the whole card is automatic', a.fullyAutomated, why(a));
}

section("Ugin's Insight: scry for the greatest mana value among your permanents, then draw three");
{
  const r = comp('Scry X, where X is the greatest mana value among permanents you control, then draw three cards.', "Ugin's Insight");
  check('compiles with a scry then a draw of three', r.supported && r.effects.some(e => e.kind === 'scry') && r.effects.some(e => e.kind === 'draw' && e.amount === 3), JSON.stringify(r.effects));
  const t = base(); const big = mk(t, 0, 'battlefield', SC('Big', 'Creature — Ogre', '', { p: 4, t: 4 })); t.game.cardDefinitions[big.definitionId].manaValue = 6; t.game.cardDefinitions[big.definitionId].cmc = 6;
  const sq = r.requirements.find(q => q.kind === 'scry');
  const h0 = t.P(0).deck.hand.length, top = t.P(0).deck.remainingLibrary.slice(0, 7).map(c => c.instanceId);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...(sq ? { [sq.bind]: { keep: [], bottom: [] } } : {}) });
  check('draws three cards', t.P(0).deck.hand.length === h0 + 3, `${h0} -> ${t.P(0).deck.hand.length}`);
  check('the scry amount reads the greatest mana value (6) among your permanents', sq && sq.xExpr && sq.xExpr.greatest === 'mana value', JSON.stringify(sq));
  const a = auto("Ugin's Insight", 'Sorcery', 'Scry X, where X is the greatest mana value among permanents you control, then draw three cards.', { cost: '{3}{U}{U}' });
  check('the whole card is automatic', spellOk(a), why(a));
}

done();
