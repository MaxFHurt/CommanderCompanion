// Phase 14 batch 35 (B): wordings added in src/engine/effects-b145B.js. Each wording is played through the real engine with a case that
// must happen and a case that must not.   node tests/node/b207.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(35);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { cardHasKeyword, resolveCombat, effectivePower } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b207-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(decks = ['simic', 'simic']) {
  const t = newGame(decks); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const run = (t, text, bindings = {}, who = 0, name) => { const r = comp(text, name); applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const creature = (t, i, name, type = 'Creature — Bear', p = 2, th = 2, x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p, t: th, ...x }));
const onBf = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
const inGy = (t, i, c) => t.P(i).deck.graveyard.some(x => x.instanceId === c.instanceId);
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const fill = (t, i, n) => { for (let k = 0; k < n; k++) mk(t, i, 'hand', SC('Filler' + k, 'Instant')); };
const clear = (t, i) => { t.P(i).deck.hand.splice(0); };

section('Court Hussar: look at three, one to hand, rest on the bottom');
{
  const txt = 'Look at the top three cards of your library, then put one of them into your hand and the rest on the bottom of your library in any order.';
  const r = comp(txt); check('compiles', r.supported && r.effects[0].kind === 'dig', JSON.stringify(r));
  const t = base(); const src = creature(t, 0, 'Hussar');
  const lib = t.P(0).deck.remainingLibrary; const [a, b, c] = lib; const h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, dig0: { groups: [[b.instanceId]], rest: [a.instanceId, c.instanceId] } });
  const lib2 = t.P(0).deck.remainingLibrary;
  check('the chosen card is in hand, two cards went to the bottom', hand(t) === h0 + 1 && t.P(0).deck.hand.includes(b) && lib2.slice(-2).map(x => x.instanceId).sort().join() === [a.instanceId, c.instanceId].sort().join(), `${h0} -> ${hand(t)}`);
}

section('Swarm Surge: only colorless creatures gain first strike; all get +2/+0');
{
  const text = 'Devoid\nCreatures you control get +2/+0 until end of turn. Colorless creatures you control also gain first strike until end of turn.';
  const r = comp(text, 'Swarm Surge'); check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const col = creature(t, 0, 'Colorless Drone', 'Artifact Creature — Eldrazi Drone', 2, 2); const red = creature(t, 0, 'Red Guy', 'Creature — Goblin', 2, 2, { colors: ['R'] }); const foe = creature(t, 1, 'Foe Drone', 'Artifact Creature — Eldrazi Drone', 2, 2);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const fs = c => cardHasKeyword(c, definitionFor(t.game, c), 'first strike');
  check('colorless creature you control has first strike', fs(col));
  check('coloured creature you control does not', !fs(red));
  check("opponent's colorless creature does not", !fs(foe));
}

section("Traitor's Clutch: +1/+0, becomes black, gains shadow");
{
  const txt = 'Target creature gets +1/+0, becomes black, and gains shadow until end of turn.';
  const r = comp(txt, "Traitor's Clutch"); check('compiles with one target', r.supported && r.requirements.length === 1 && r.effects.length === 3, JSON.stringify(r));
  const t = base(); const g = creature(t, 0, 'Green Elf', 'Creature — Elf', 2, 2, { colors: ['G'] }); const other = creature(t, 0, 'Other Elf', 'Creature — Elf', 2, 2, { colors: ['G'] });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: g.instanceId });
  const d = definitionFor(t.game, g), d2 = definitionFor(t.game, other);
  check('target has shadow', cardHasKeyword(g, d, 'shadow'));
  check('target is black only', JSON.stringify((d.colors || []).slice().sort()) === '["B"]', JSON.stringify(d.colors));
  check('the other creature is unchanged', !cardHasKeyword(other, d2, 'shadow') && (d2.colors || []).join() === 'G');
}

section('Invert the Skies: each half depends on its colour of mana');
{
  const txt = 'Creatures your opponents control lose flying until end of turn if {G} was spent to cast this spell, and creatures you control gain flying until end of turn if {U} was spent to cast this spell.';
  const r = comp(txt, 'Invert the Skies'); check('compiles', r.supported, JSON.stringify(r.unsupported));
  for (const [cols, loses, gains] of [[['G'], true, false], [['U'], false, true], [['G', 'U'], true, true], [['R'], false, false]]) {
    const t = base(); const sp = mk(t, 0, 'battlefield', SC('Invert the Skies', 'Instant')); sp.colorsSpent = cols;
    const mine = creature(t, 0, 'Mine', 'Creature — Bear', 2, 2); const foe = creature(t, 1, 'Foe Bird', 'Creature — Bird', 1, 1, { keywords: ['Flying'], text: 'Flying' });
    const fl = c => cardHasKeyword(c, definitionFor(t.game, c), 'flying');
    check(`foe has flying before`, fl(foe));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sp.instanceId });
    check(`spent ${cols.join('')}: opponent's creature ${loses ? 'loses' : 'keeps'} flying, mine ${gains ? 'gains' : 'lacks'} flying`, fl(foe) === !loses && fl(mine) === gains, `foe=${fl(foe)} mine=${fl(mine)}`);
  }
}

section('Balance of Power: draw the difference only if the opponent has more cards');
{
  const txt = 'If target opponent has more cards in hand than you, draw cards equal to the difference.';
  const r = comp(txt, 'Balance of Power'); check('compiles', r.supported && r.requirements[0]?.scope === 'opponent', JSON.stringify(r));
  const go = (mine, theirs) => { const t = base(); clear(t, 0); clear(t, 1); fill(t, 0, mine); fill(t, 1, theirs); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId }); return [hand(t, 0), hand(t, 1)]; };
  check('2 vs 5: draw 3 (hand 5)', go(2, 5)[0] === 5, JSON.stringify(go(2, 5)));
  check('5 vs 5: nothing', go(5, 5)[0] === 5);
  check('6 vs 2: nothing', go(6, 2)[0] === 6);
  check("opponent's hand is untouched", go(1, 4)[1] === 4);
}

section('Avatar of Discord: sacrifice it unless you discard two cards');
{
  const txt = 'When this creature enters, sacrifice it unless you discard two cards.';
  const body = 'Sacrifice it unless you discard two cards.';
  const r = comp(body, 'Avatar of Discord'); check('compiles', r.supported && r.requirements.length === 2, JSON.stringify(r));
  const go = (n, choose) => {
    const t = base(); clear(t, 0); fill(t, 0, n); const av = creature(t, 0, 'Avatar of Discord', 'Creature — Avatar', 3, 3);
    const cards = t.P(0).deck.hand.slice(0, 2).map(c => c.instanceId);
    const b = { sourceId: av.instanceId }; for (const q of r.requirements) b[q.bind] = q.kind === 'yes-no' ? choose : cards;
    try { applyEffects(t.game, t.P(0).playerId, r.effects, b); } catch (e) { return { err: String(e.message || e) }; }
    return { alive: onBf(t, 0, av), hand: hand(t) };
  };
  const a = go(3, true); check('discard two: survives, hand 1', a.alive === true && a.hand === 1, JSON.stringify(a));
  const b = go(3, false); check('decline: sacrificed, hand untouched', b.alive === false && b.hand === 3, JSON.stringify(b));
  const c = go(1, true); check('only one card in hand: cannot pay, sacrificed', c.alive === false, JSON.stringify(c));
  const d = go(0, true); check('empty hand: sacrificed', d.alive === false, JSON.stringify(d));
}

section('Dystopia: that player sacrifices a green or white permanent of their choice');
{
  const r = comp('That player sacrifices a green or white permanent of their choice.', 'Dystopia');
  check('compiles with a card choice', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'card-selection', JSON.stringify(r));
  const t = base(); const g = creature(t, 1, 'Green Elf', 'Creature — Elf', 1, 1, { colors: ['G'] }); const w = creature(t, 1, 'White Kor', 'Creature — Kor', 1, 1, { colors: ['W'] }); const bl = creature(t, 1, 'Black Imp', 'Creature — Imp', 1, 1, { colors: ['B'] });
  const q = r.requirements[0]; const dystopia = mk(t, 0, 'battlefield', SC('Dystopia', 'Enchantment', ''));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: dystopia.instanceId, eventPlayer: t.P(1).playerId, [q.bind]: [w.instanceId] });
  check("their white creature was sacrificed (the opponent's choice)", !onBf(t, 1, w) && onBf(t, 1, g) && onBf(t, 1, bl));
  const t2 = base(); const bl2 = creature(t2, 1, 'Black Imp', 'Creature — Imp', 1, 1, { colors: ['B'] });
  try { applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t2.P(1).playerId, [q.bind]: [bl2.instanceId] }); } catch (e) {}
  check('a black permanent is never sacrificed', onBf(t2, 1, bl2));
}

section('Lingering Death: its trigger fires at the end step of the enchanted creature\'s controller only');
{
  const text = "Enchant creature\nAt the beginning of the end step of enchanted creature's controller, that player sacrifices that creature.";
  const t = base(); const victim = creature(t, 1, 'Victim', 'Creature — Bear', 2, 2);
  const aura = mk(t, 0, 'battlefield', SC('Lingering Death', 'Enchantment — Aura', text)); aura.attachedTo = victim.instanceId;
  const mine = collectTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId }).filter(x => x.sourceId === aura.instanceId);
  check("my end step: no trigger", mine.length === 0);
  const theirs = collectTriggers(t.game, { type: 'end-step', playerId: t.P(1).playerId }).filter(x => x.sourceId === aura.instanceId);
  check("the enchanted creature's controller's end step: triggers", theirs.length === 1, JSON.stringify(theirs.map(x => x.abilityText)));
  const r = comp('That player sacrifices that creature.', 'Lingering Death'); check('body compiles', r.supported, JSON.stringify(r));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: aura.instanceId, __attached: victim.instanceId });
  check('the enchanted creature is sacrificed', !onBf(t, 1, victim) && inGy(t, 1, victim));
  check('by another name the body is left by hand', !comp('That player sacrifices that creature.', 'Some Card').supported);
}

section('Sky Swallower: target opponent gains control of all other permanents you control');
{
  const r = comp('Target opponent gains control of all other permanents you control.', 'Sky Swallower');
  check('compiles with an opponent target', r.supported && r.requirements.length === 1 && r.requirements[0].scope === 'opponent', JSON.stringify(r));
  const t = base(); const sky = creature(t, 0, 'Sky Swallower', 'Creature — Leviathan', 6, 6); const a = creature(t, 0, 'Bear', 'Creature — Bear'); const land = mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island')); const mine1 = creature(t, 1, 'Their Own', 'Creature — Bear');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sky.instanceId, [r.requirements[0].bind]: t.P(1).playerId });
  const ctl = c => { const hit = [0, 1].find(i => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId)); return c.controllerId || t.P(hit).playerId; };
  check('the other permanents are now controlled by the opponent', ctl(a) === t.P(1).playerId && ctl(land) === t.P(1).playerId, `${ctl(a)} ${ctl(land)}`);
  check('Sky Swallower itself stays with you', ctl(sky) === t.P(0).playerId, ctl(sky));
  check("the opponent's own permanent is unchanged", ctl(mine1) === t.P(1).playerId);
}

section('Harmless Assault: attackers deal no combat damage; blockers still do');
{
  const r = comp('Prevent all combat damage that would be dealt this turn by attacking creatures.', 'Harmless Assault'); check('compiles', r.supported, JSON.stringify(r));
  const go = prevent => {
    const t = base(); t.game.activePlayerId = t.P(0).playerId;
    const atk = creature(t, 0, 'Attacker', 'Creature — Bear', 3, 5), atk2 = creature(t, 0, 'Attacker2', 'Creature — Bear', 2, 2), blk = creature(t, 1, 'Blocker', 'Creature — Wall', 1, 4);
    t.game.combatState = { attackers: [{ instanceId: atk.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId, targetId: null }, { instanceId: atk2.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId, targetId: null }], blocks: { [t.P(1).playerId]: { confirmed: true, assignments: [{ attackerId: atk.instanceId, blockerId: blk.instanceId }] } }, defenders: [t.P(1).playerId] };
    if (prevent) applyEffects(t.game, t.P(1).playerId, r.effects, { sourceId: null });
    resolveCombat(t.game, { attackerPlayerId: t.P(0).playerId });
    return { life: t.P(1).life, blkDmg: Number(blk.damageMarked || 0), atkDmg: Number(atk.damageMarked || 0) + (inGy(t, 0, atk) ? 99 : 0) };
  };
  const a = go(false), b = go(true);
  check('without it: 2 to the player, 3 to the blocker, 1 back', a.life === 38 && a.blkDmg === 3 && a.atkDmg === 1, JSON.stringify(a));
  check('with it: no damage to the player or the blocker', b.life === 40 && b.blkDmg === 0, JSON.stringify(b));
  check('with it: the blocker still hits the attacker', b.atkDmg === 1, JSON.stringify(b));
}

section('Roar of Jukai: with a Forest, each blocked creature gets +2/+2');
{
  const r = comp('If you control a Forest, each blocked creature gets +2/+2 until end of turn.', 'Roar of Jukai'); check('compiles', r.supported, JSON.stringify(r));
  const go = forest => {
    const t = base(); if (forest) mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
    const a = creature(t, 0, 'Blocked', 'Creature — Bear', 2, 2), b = creature(t, 0, 'Unblocked', 'Creature — Bear', 2, 2), w = creature(t, 1, 'Wall', 'Creature — Wall', 0, 4);
    t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }, { instanceId: b.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], blocks: { [t.P(1).playerId]: { assignments: [{ attackerId: a.instanceId, blockerId: w.instanceId }] } } };
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
    return [effectivePower(a, definitionFor(t.game, a), t.game), effectivePower(b, definitionFor(t.game, b), t.game), effectivePower(w, definitionFor(t.game, w), t.game)];
  };
  check('with a Forest: only the blocked attacker grows', go(true).join() === '4,2,0', go(true).join());
  check('without a Forest: nothing', go(false).join() === '2,2,0', go(false).join());
}

section('Unifying Theory / Horn of Plenty: the casting player may pay, then draws');
{
  const u = comp('that player may pay {2}. If the player does, they draw a card.', 'Unifying Theory');
  check('Unifying Theory compiles', u.supported && u.effects[0].kind === 'unless-pays' && u.effects[1].forPlayerBind === 'eventPlayer', JSON.stringify(u.effects));
  const h = comp('they may pay {1}. If the player does, they draw a card at the beginning of the next end step.', 'Horn of Plenty');
  check('Horn of Plenty compiles', h.supported && h.effects[1].kind === 'delay', JSON.stringify(h.effects));
  const setText = (t, card, text) => { t.game.cardDefinitions[card.definitionId] = { ...t.game.cardDefinitions[card.definitionId], oracleText: text }; };
  const settle = (t, picks = {}, seen = []) => {
    for (let guard = 0; guard < 30; guard++) {
      t.passAll(); const d = t.decision(); if (!d) break; seen.push(d);
      const key = Object.keys(picks).find(k => d.key.includes(k)); let v = key !== undefined ? picks[key] : undefined;
      if (v === undefined) { const open = (d.options || []).filter(o => !o.disabled); v = d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : open[0]?.id; }
      const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
    }
    return seen;
  };
  for (const answer of ['pay', 'no']) {
    const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
    t.give(0, 'Grizzly Bears', 'battlefield'); setText(t, t.bf(0, 'Grizzly Bears'), 'Whenever a player casts a spell, that player may pay {2}. If the player does, they draw a card.');
    t.end(0);
    for (let k = 0; k < 3; k++) t.give(1, 'Forest', 'battlefield'); t.give(1, 'Llanowar Elves');
    const h1 = t.P(1).deck.hand.length, h0 = t.P(0).deck.hand.length;
    t.ctl.dispatch({ type: 'play', instanceId: t.hand(1, 'Llanowar Elves').instanceId }, t.as(1));
    const seen = settle(t, { 'unless-pays': answer });
    const asked = seen.find(d => d.key.includes('unless-pays'));
    check(`asks the caster (${answer})`, asked?.playerId === t.P(1).playerId, JSON.stringify(asked && asked.playerId));
    check(`${answer}: the caster ${answer === 'pay' ? 'draws a card (cast one card, drew one)' : 'draws nothing'}; the Theory's controller never draws`, t.P(1).deck.hand.length === h1 - 1 + (answer === 'pay' ? 1 : 0) && t.P(0).deck.hand.length === h0, `p1 ${h1}->${t.P(1).deck.hand.length} p0 ${h0}->${t.P(0).deck.hand.length}`);
  }
}

{ // Horn of Plenty: paying registers a delayed draw for the caster at the next end step
  const h = comp('they may pay {1}. If the player does, they draw a card at the beginning of the next end step.', 'Horn of Plenty');
  const t = base(); applyEffects(t.game, t.P(0).playerId, h.effects, { sourceId: null, eventPlayer: t.P(1).playerId, unlessPaid: true });
  const d = (t.game.delayedTriggers || []);
  check('paid: one delayed draw owned by the payer', d.length === 1 && d[0].controllerId === t.P(1).playerId, JSON.stringify([d.map(x => x.controllerId), t.P(0).playerId, t.P(1).playerId]));
  const t2 = base(); applyEffects(t2.game, t2.P(0).playerId, h.effects, { sourceId: null, eventPlayer: t2.P(1).playerId });
  check('not paid: nothing is delayed', (t2.game.delayedTriggers || []).length === 0);
}

section('Die Young: -1/-1 for each energy paid');
{
  const txt = 'Choose target creature. You get {E}{E}, then you may pay any amount of {E}. The creature gets -1/-1 until end of turn for each {E} paid this way.';
  const r = comp(txt, 'Die Young'); check('compiles', r.supported && r.requirements.some(q => q.kind === 'b49-energy-any') && r.requirements.some(q => q.kind === 'target'), JSON.stringify(r));
  for (const n of [0, 1, 2]) {
    const t = base(); const v = creature(t, 1, 'Victim', 'Creature — Bear', 4, 4);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId, energyAny: n });
    check(`paying ${n}: ${4 - n}/${4 - n}, energy left ${2 - n}`, effectivePower(v, definitionFor(t.game, v), t.game) === 4 - n && Number(t.P(0).counters?.energy || 0) === 2 - n, `${effectivePower(v, definitionFor(t.game, v), t.game)} energy ${t.P(0).counters?.energy}`);
  }
}

section('Flames of the Raze-Boar: 4 to the creature, then 2 to each other creature that player controls if you control power 4+');
{
  const txt = 'Flames of the Raze-Boar deals 4 damage to target creature an opponent controls. Then Flames of the Raze-Boar deals 2 damage to each other creature that player controls if you control a creature with power 4 or greater.';
  const r = comp(txt, 'Flames of the Raze-Boar'); check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const go = (power, kill) => {
    const t = base(); const big = creature(t, 0, 'Mine', 'Creature — Bear', power, 3);
    const v = creature(t, 1, 'Victim', 'Creature — Bear', 2, kill ? 4 : 9), o1 = creature(t, 1, 'Other One', 'Creature — Bear', 2, 5), o2 = creature(t, 1, 'Other Two', 'Creature — Bear', 2, 2), mine2 = creature(t, 0, 'My Other', 'Creature — Bear', 1, 1);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: v.instanceId });
    return { v: Number(v.damageMarked || 0), dead: inGy(t, 1, v), o1: Number(o1.damageMarked || 0), o2dead: inGy(t, 1, o2), mine: Number(mine2.damageMarked || 0) + Number(big.damageMarked || 0) };
  };
  const a = go(4, true); check('power 4: the victim dies, the others take 2 (even when it died)', a.dead && a.o1 === 2 && a.o2dead && a.mine === 0, JSON.stringify(a));
  const b = go(3, false); check('power 3: only the target takes 4, the others are untouched', b.v === 4 && b.o1 === 0 && !b.o2dead, JSON.stringify(b));
  const c = go(4, false); check('power 4, the target survives: it is not hit twice', c.v === 4 && c.o1 === 2, JSON.stringify(c));
}

section('Orcish Librarian: exile four of the top eight at random, the rest stay on top');
{
  const r = comp('Look at the top eight cards of your library. Exile four of them at random, then put the rest on top of your library in any order.', 'Orcish Librarian'); check('compiles', r.supported, JSON.stringify(r));
  const t = base(); const ex0 = t.P(0).deck.exile.length; const lib = t.P(0).deck.remainingLibrary; const topIds = lib.slice(0, 8).map(c => c.instanceId); const rest = lib.slice(8, 10).map(c => c.instanceId); const n0 = lib.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const lib2 = t.P(0).deck.remainingLibrary;
  check('four cards exiled, all from the top eight', t.P(0).deck.exile.length === ex0 + 4 && t.P(0).deck.exile.every(c => topIds.includes(c.instanceId)), `${t.P(0).deck.exile.length}`);
  check('library is four smaller; the other four of the eight are still on top, before the rest of the library', lib2.length === n0 - 4 && lib2.slice(0, 4).every(c => topIds.includes(c.instanceId)) && lib2.slice(4, 6).map(c => c.instanceId).join() === rest.join());
  const t2 = base(); t2.P(0).deck.remainingLibrary.splice(3); applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('with only three cards: exiles three, no error', t2.P(0).deck.remainingLibrary.length === 0 && t2.P(0).deck.exile.length >= 3);
}

done();
