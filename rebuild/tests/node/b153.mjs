// Phase 14 batch 17 (agent B): readers in effects-b127B.js. Each wording is played through the real engine (applyEffects / queueTriggers)
// and its outcome checked, with a negative case where it matters.   node tests/node/b153.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(17);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { cleanupEndCombatEffects } from '../../src/engine/phase.js';
import { withOverlay } from '../../src/engine/overlay.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b153-def-${++uid}`;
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
{
  const r = comp('it gets +2/+0 until end of combat.', 'Murk Dwellers');
  check('Murk Dwellers wording compiles to a pump that ends at end of combat', r.supported && r.effects.length === 1 && r.effects[0].kind === 'pump' && r.effects[0].expires === 'end-combat', JSON.stringify(r.effects));
  const t = base(); const m = bear(t, 0, 'Murk Dwellers');
  const before = pw(t, m);
  go(t, 'it gets +2/+0 until end of combat.', { eventCard: m.instanceId }, 'Murk Dwellers');
  check('+2/+0 while the combat lasts', pw(t, m) === before + 2 && tf(t, m) === 2, `${before} -> ${pw(t, m)}/${tf(t, m)}`);
  cleanupEndCombatEffects(t.game);
  check('and gone at end of combat', pw(t, m) === before, `${pw(t, m)}`);
  check('"until end of combat" is not read for a delayed "at end of combat" instruction', !comp('Destroy target creature at end of combat.').supported || !comp('Destroy target creature at end of combat.').effects.some(e => e.expires === 'end-combat'));
}
{
  const txt = 'This artifact becomes a 3/6 Golem artifact creature until end of combat.';
  const r = comp(txt, 'Jade Statue');
  check('Jade Statue wording compiles', r.supported && r.effects.length === 1 && r.effects[0].kind === 'animate' && r.effects[0].expires === 'end-combat', JSON.stringify(r.effects));
  const t = base(); const s = mk(t, 0, 'battlefield', SC('Jade Statue', 'Artifact'));
  go(t, txt, { sourceId: s.instanceId }, 'Jade Statue');
  { const o = withOverlay(s, def(t, s)); check('it is a 3/6 Golem artifact creature', String(o.power) === '3' && String(o.toughness) === '6' && /Creature/.test(o.typeLine) && /Artifact/.test(o.typeLine), `${o.power}/${o.toughness} ${o.typeLine}`); }
  cleanupEndCombatEffects(t.game);
  check('and an artifact again at end of combat', !/Creature/.test(withOverlay(s, def(t, s)).typeLine));
  const a = analyzeDefinitionSupport(scryfallToDefinition(SC('Jade Statue', 'Artifact', '{2}: This artifact becomes a 3/6 Golem artifact creature until end of combat. Activate only during combat.', { cost: '{4}' })));
  check('the whole card, with its "Activate only during combat", is automatic', a.fullyAutomated, JSON.stringify(a.activated.map(x => x.reasons)));
}

section('Dimir Keyrune: becomes a creature and can\'t be blocked this turn');
{
  const txt = "This artifact becomes a 2/2 blue and black Horror artifact creature until end of turn and can't be blocked this turn.";
  const r = comp(txt, 'Dimir Keyrune');
  check('compiles to the animation plus an evasion restriction on the same permanent', r.supported && r.effects.length === 2 && r.effects[0].kind === 'animate' && r.effects[1].kind === 'combat-restriction' && r.effects[1].bind === r.effects[0].bind, JSON.stringify(r.effects));
  const t = base(); const k = mk(t, 0, 'battlefield', SC('Dimir Keyrune', 'Artifact'));
  go(t, txt, { sourceId: k.instanceId }, 'Dimir Keyrune');
  { const o = withOverlay(k, def(t, k)); check('a 2/2 creature that can\'t be blocked', String(o.power) === '2' && String(o.toughness) === '2' && /Creature/.test(o.typeLine) && (k.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'cant-be-blocked'), `${o.power}/${o.toughness}`); }
}

section('damage shields: Safe Passage, Ethersworn Shieldmage, Lithomancer\'s Focus');
{
  const t = base(); const mine = bear(t, 0, 'Mine'), theirs = bear(t, 1, 'Theirs');
  go(t, 'Prevent all damage that would be dealt to you and creatures you control this turn.', {}, 'Safe Passage');
  const life = t.P(0).life; dmg(t, 1, t.P(0).playerId, 5); dmg(t, 1, mine.instanceId, 5); dmg(t, 0, theirs.instanceId, 5);
  check('Safe Passage: no damage to you or your creature', t.P(0).life === life && hasCard(t, 0, mine), `${life} -> ${t.P(0).life}`);
  check('Safe Passage: the opponent\'s creature still takes damage', !hasCard(t, 1, theirs));
  const l1 = t.P(1).life; dmg(t, 0, t.P(1).playerId, 3);
  check('Safe Passage: the opponent still takes damage', t.P(1).life === l1 - 3);
}
{
  const t = base(); const art = bear(t, 0, 'Golem', { type: 'Artifact Creature — Golem' }), plain = bear(t, 0, 'Plain'), oart = bear(t, 1, 'Thopter', { type: 'Artifact Creature — Thopter' });
  go(t, 'Prevent all damage that would be dealt to artifact creatures this turn.', {}, 'Ethersworn Shieldmage');
  dmg(t, 1, art.instanceId, 5); dmg(t, 1, oart.instanceId, 5); dmg(t, 1, plain.instanceId, 5);
  check('Shieldmage: artifact creatures (any controller) take no damage', hasCard(t, 0, art) && hasCard(t, 1, oart));
  check('Shieldmage: a non-artifact creature still dies', !hasCard(t, 0, plain));
  const life = t.P(0).life; dmg(t, 1, t.P(0).playerId, 4);
  check('Shieldmage: a player still takes damage', t.P(0).life === life - 4);
}
{
  const txt = 'Target creature gets +2/+2 until end of turn. Prevent all damage that would be dealt to that creature this turn by colorless sources.';
  const r = comp(txt, "Lithomancer's Focus");
  check("Lithomancer's Focus compiles", r.supported && r.effects.map(e => e.kind).join() === 'pump,b127B-shield', JSON.stringify(r.effects));
  const t = base(); const mine = bear(t, 0, 'Mine'), colorless = bear(t, 1, 'Golem', { type: 'Artifact Creature — Golem' }), red = bear(t, 1, 'Imp', { colors: ['R'] });
  go(t, txt, { target0: mine.instanceId }, "Lithomancer's Focus");
  check('+2/+2', pw(t, mine) === 4 && tf(t, mine) === 4);
  dmg(t, 1, mine.instanceId, 3, colorless.instanceId);
  check('3 damage from a colorless source is prevented', mine.damage == null || Number(mine.damage || 0) === 0, `damage ${mine.damage}`);
  dmg(t, 1, mine.instanceId, 4, red.instanceId);
  check('4 damage from a red source kills the 4/4', !hasCard(t, 0, mine));
}

section('Kry Shield and Songstitcher');
{
  const txt = 'Prevent all damage that would be dealt this turn by target creature you control. That creature gets +0/+X until end of turn, where X is its mana value.';
  const r = comp(txt, 'Kry Shield');
  check('Kry Shield compiles with its target and no other target', r.supported && r.requirements.length === 1 && r.effects.map(e => e.kind).join() === 'b115B-shield,set-x,pump', JSON.stringify(r.effects));
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 3, t: 3, cmc: 4 }));
  go(t, txt, { target0: mine.instanceId }, 'Kry Shield');
  check('its toughness grows by its mana value (4)', tf(t, mine) === 7, `${tf(t, mine)}`);
  const l = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, [{ kind: 'damage-from-creature', sourceBind: 'src', targetBind: 'tgt' }], { sourceId: null, src: mine.instanceId, tgt: t.P(1).playerId });
  check('damage dealt by it is prevented', t.P(1).life === l, `${l} -> ${t.P(1).life}`);
  const other = bear(t, 0, 'Other'); applyEffects(t.game, t.P(0).playerId, [{ kind: 'damage-from-creature', sourceBind: 'src', targetBind: 'tgt' }], { sourceId: null, src: other.instanceId, tgt: t.P(1).playerId });
  check('another creature still deals damage', t.P(1).life === l - 2, `${l} -> ${t.P(1).life}`);
}
{
  const r = comp('Prevent all combat damage that would be dealt this turn by target attacking creature with flying.', 'Songstitcher');
  check('Songstitcher compiles: by-card prevention on the chosen attacker', r.supported && r.effects.length === 1 && r.effects[0].kind === 'prevent-combat' && r.effects[0].scope === 'by-card' && r.requirements[0].scope === 'target attacking creature with flying', JSON.stringify(r));
  const t = base(); const fl = bear(t, 1, 'Bird');
  go(t, 'Prevent all combat damage that would be dealt this turn by target attacking creature with flying.', { target0: fl.instanceId }, 'Songstitcher');
  check('the prevention is recorded for that creature only', (t.game.combatPrevention || []).some(x => x.scope === 'by-card' && x.cardId === fl.instanceId));
}

section('amounts: X plus 3, mana value of the target, power plus toughness, toughness of the entering creature');
{
  const t = base(); const life = t.P(0).life;
  go(t, 'You gain X plus 3 life.', { X: 4 }, 'Vitalizing Cascade');
  check('Vitalizing Cascade with X = 4 gains 7', t.P(0).life === life + 7, `${life} -> ${t.P(0).life}`);
  go(t, 'You gain X plus 3 life.', { X: 0 }, 'Vitalizing Cascade');
  check('with X = 0 gains 3', t.P(0).life === life + 10);
}
{
  const t = base(); const c = mk(t, 0, 'battlefield', SC('Five', 'Creature — Giant', '', { p: 2, t: 2, cmc: 5 }));
  const txt = "Target creature gains trample and gets +X/+0 until end of turn, where X is that creature's mana value.";
  check('Surge of Strength compiles', comp(txt, 'Surge of Strength').supported);
  go(t, txt, { target0: c.instanceId }, 'Surge of Strength');
  check('+5/+0 and trample', pw(t, c) === 7 && tf(t, c) === 2 && (c.temporaryEffects || []).some(e => e.keyword === 'trample'), `${pw(t, c)}/${tf(t, c)}`);
  go(t, "Put X +0/+1 counters on target creature, where X is that creature's mana value.", { target0: c.instanceId }, 'Living Armor');
  check('Living Armor: five +0/+1 counters', tf(t, c) === 7 && c.counters?.['+0/+1'] === 5, JSON.stringify(c.counters));
}
{
  const t = base(); const c = mk(t, 0, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 1, t: 5 })); const life = t.P(0).life;
  const r = comp("Choose target creature you control. You gain life equal to that creature's power plus its toughness.", "Predator's Rapport");
  check("Predator's Rapport compiles with one target", r.supported && r.requirements.length === 1, JSON.stringify(r));
  go(t, "Choose target creature you control. You gain life equal to that creature's power plus its toughness.", { target0: c.instanceId }, "Predator's Rapport");
  check('gains 1 + 5 = 6', t.P(0).life === life + 6, `${life} -> ${t.P(0).life}`);
}
{
  const t = base(); const tree = mk(t, 0, 'battlefield', SC('Treant', 'Creature — Treefolk', '', { p: 2, t: 6 })); const life = t.P(0).life;
  go(t, 'gain life equal to that creature\'s toughness.', { eventCard: tree.instanceId }, 'Orchard Warden');
  check('Orchard Warden: gains the entering creature\'s toughness (6)', t.P(0).life === life + 6, `${life} -> ${t.P(0).life}`);
}

section('Inquisition and Cerebral Vortex');
{
  const txt = 'Target player reveals their hand. Inquisition deals damage to that player equal to the number of white cards in their hand.';
  const r = comp(txt, 'Inquisition');
  check('Inquisition compiles with one player choice', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r));
  const t = base(); mk(t, 1, 'hand', SC('W1', 'Creature — Human', '', { colors: ['W'] })); mk(t, 1, 'hand', SC('W2', 'Instant', '', { colors: ['W'] })); mk(t, 1, 'hand', SC('B1', 'Instant', '', { colors: ['B'] })); mk(t, 1, 'hand', SC('L', 'Land'));
  const l1 = t.P(1).life, l0 = t.P(0).life;
  go(t, txt, { player0: t.P(1).playerId }, 'Inquisition');
  check('two white cards in the hand: 2 damage to that player only', t.P(1).life === l1 - 2 && t.P(0).life === l0, `${l1} -> ${t.P(1).life}; ${l0} -> ${t.P(0).life}`);
}
{
  const txt = "Target player draws two cards, then Cerebral Vortex deals damage to that player equal to the number of cards they've drawn this turn.";
  const r = comp(txt, 'Cerebral Vortex');
  check('Cerebral Vortex compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); go(t, 'Draw a card.', {}, 'x', 1);
  const l = t.P(1).life; go(t, txt, { player0: t.P(1).playerId }, 'Cerebral Vortex');
  check('one card drawn before + two now = 3 damage to that player', t.P(1).life === l - 3, `${l} -> ${t.P(1).life}`);
}

section('Eater of Days, Hunt the Hunter, Viashino Heretic');
{
  const t = base(); go(t, 'you skip your next two turns.', {}, 'Eater of Days');
  check('two turns skipped', Number(t.P(0).skipTurns || 0) === 2, `${t.P(0).skipTurns}`);
}
{
  const txt = 'Target green creature you control gets +2/+2 until end of turn. It fights target green creature an opponent controls.';
  const r = comp(txt, 'Hunt the Hunter');
  check('Hunt the Hunter: two targets, the fight starts from the first', r.supported && r.requirements.length === 2 && r.effects[1].kind === 'fight' && r.effects[1].sourceBind === r.requirements[0].bind && r.effects[1].targetBind === r.requirements[1].bind, JSON.stringify(r));
  const t = base(); const mine = bear(t, 0, 'Mine', { colors: ['G'], p: 2, t: 2 }), foe = bear(t, 1, 'Foe', { colors: ['G'], p: 3, t: 3 });
  go(t, txt, { target0: mine.instanceId, target1: foe.instanceId }, 'Hunt the Hunter');
  check('4/4 fights a 3/3: the foe dies, mine survives', !hasCard(t, 1, foe) && hasCard(t, 0, mine));
}
{
  const txt = "Destroy target artifact. This creature deals damage to that artifact's controller equal to the artifact's mana value.";
  const r = comp(txt, 'Viashino Heretic');
  check('Viashino Heretic compiles', r.supported && r.requirements.length === 1, JSON.stringify(r.effects));
  const t = base(); const art = mk(t, 1, 'battlefield', SC('Relic', 'Artifact', '', { cmc: 3 })); const src = bear(t, 0, 'Viashino Heretic');
  const l1 = t.P(1).life, l0 = t.P(0).life;
  go(t, txt, { target0: art.instanceId, sourceId: src.instanceId }, 'Viashino Heretic');
  check('the artifact is destroyed and its controller (not you) takes 3', !hasCard(t, 1, art) && t.P(1).life === l1 - 3 && t.P(0).life === l0, `${l1} -> ${t.P(1).life}; ${l0} -> ${t.P(0).life}`);
}

section('Heed the Mists, Al-abara\'s Carpet, Barbed Wire, Sacred Rites / Pyretic Charge, Ertai\'s Trickery');
{
  const txt = "Mill a card, then draw cards equal to the milled card's mana value.";
  check('Heed the Mists compiles', comp(txt, 'Heed the Mists').supported);
  const t = base(); const lib = t.P(0).deck.remainingLibrary;
  const m = mk(t, 0, 'library', SC('Three', 'Creature — Bear', '', { p: 1, t: 1, cmc: 3 })); lib.splice(lib.indexOf(m), 1); lib.unshift(m);
  const h0 = t.P(0).deck.hand.length, l0 = lib.length;
  go(t, txt, {}, 'Heed the Mists');
  check('a mana value 3 card is milled: it goes to the graveyard and three cards are drawn', t.P(0).deck.graveyard.includes(m) && t.P(0).deck.hand.length === h0 + 3 && lib.length === l0 - 4, `${h0} -> ${t.P(0).deck.hand.length}`);
  const t2 = base(); const lib2 = t2.P(0).deck.remainingLibrary; const lnd = mk(t2, 0, 'library', SC('Island', 'Basic Land — Island')); lib2.splice(lib2.indexOf(lnd), 1); lib2.unshift(lnd);
  go(t2, txt, {}, 'Heed the Mists');
  check('a land (mana value 0) draws nothing', t2.P(0).deck.hand.length === 0);
}
{
  const txt = 'Prevent all damage that would be dealt to you this turn by attacking creatures without flying.';
  check("Al-abara's Carpet compiles", comp(txt, "Al-abara's Carpet").supported);
  const t = base(); const ground = bear(t, 1, 'Ground'), flier = bear(t, 1, 'Bird', { keywords: ['Flying'] }), idle = bear(t, 1, 'Idle');
  t.game.combatState = { attackers: [ground, flier].map(c => ({ instanceId: c.instanceId, playerId: t.P(1).playerId, defenderId: t.P(0).playerId })), blocks: {} };
  go(t, txt, {}, "Al-abara's Carpet");
  const l = t.P(0).life;
  dmg(t, 1, t.P(0).playerId, 3, ground.instanceId);
  check('an attacking creature without flying deals nothing', t.P(0).life === l, `${l} -> ${t.P(0).life}`);
  dmg(t, 1, t.P(0).playerId, 3, flier.instanceId);
  check('an attacking creature with flying still deals damage', t.P(0).life === l - 3, `${l} -> ${t.P(0).life}`);
  dmg(t, 1, t.P(0).playerId, 2, idle.instanceId);
  check('a creature that is not attacking still deals damage', t.P(0).life === l - 5, `${l} -> ${t.P(0).life}`);
}
{
  const txt = 'Prevent the next 1 damage that would be dealt by this artifact this turn.';
  check('Barbed Wire compiles', comp(txt, 'Barbed Wire').supported);
  const t = base(); const wire = mk(t, 0, 'battlefield', SC('Barbed Wire', 'Artifact')), other = bear(t, 0, 'Other');
  go(t, txt, { sourceId: wire.instanceId }, 'Barbed Wire');
  const l = t.P(1).life; dmg(t, 0, t.P(1).playerId, 3, other.instanceId);
  check('damage from another source is not prevented', t.P(1).life === l - 3);
  dmg(t, 0, t.P(1).playerId, 3, wire.instanceId);
  check('the Wire\'s 3 damage is reduced by 1', t.P(1).life === l - 3 - 2, `${l} -> ${t.P(1).life}`);
  dmg(t, 0, t.P(1).playerId, 3, wire.instanceId);
  check('and only the next 1 damage', t.P(1).life === l - 3 - 2 - 3, `${l} -> ${t.P(1).life}`);
}
{
  const txt = 'Discard any number of cards. Creatures you control get +0/+1 until end of turn for each card discarded this way.';
  const r = comp(txt, 'Sacred Rites');
  check('Sacred Rites compiles', r.supported, JSON.stringify(r.effects));
  const t = base(); const c = bear(t, 0, 'Mine'), opp = bear(t, 1, 'Theirs');
  const cards = [1, 2, 3].map(n => mk(t, 0, 'hand', SC('H' + n, 'Instant')));
  go(t, txt, { [r.requirements[0].bind]: [cards[0].instanceId, cards[1].instanceId] }, 'Sacred Rites');
  check('two cards discarded: +0/+2 to my creature only', tf(t, c) === 4 && pw(t, c) === 2 && tf(t, opp) === 2, `${tf(t, c)} / ${tf(t, opp)}`);
  const t2 = base(); const c2 = bear(t2, 0, 'Mine'); mk(t2, 0, 'hand', SC('H', 'Instant'));
  go(t2, txt, { [r.requirements[0].bind]: [] }, 'Sacred Rites');
  check('no cards discarded: no bonus', tf(t2, c2) === 2);
}
{
  const txt = 'Discard your hand, then draw four cards. For each card discarded this way, creatures you control get +1/+0 until end of turn.';
  const r = comp(txt, 'Pyretic Charge');
  check('Pyretic Charge compiles', r.supported, JSON.stringify(r.effects));
  const t = base(); const c = bear(t, 0, 'Mine'); for (let n = 0; n < 3; n++) mk(t, 0, 'hand', SC('H' + n, 'Instant'));
  go(t, txt, {}, 'Pyretic Charge');
  check('three discarded, four drawn: +3/+0', pw(t, c) === 5 && t.P(0).deck.hand.length === 4, `${pw(t, c)} ${t.P(0).deck.hand.length}`);
}
{
  const r = comp('Counter target spell if it was kicked.', "Ertai's Trickery");
  check("Ertai's Trickery compiles with a spell target", r.supported && r.requirements[0]?.kind === 'stack-target', JSON.stringify(r));
  for (const kicked of [true, false]) {
    const t = base(); const spell = mk(t, 1, 'hand', SC('Bolt', 'Instant'));
    t.game.stack = [{ id: 'st1', kind: 'spell', card: spell, controllerId: t.P(1).playerId, kicked, kickCount: kicked ? 1 : 0, label: 'Bolt' }];
    t.P(1).deck.hand = t.P(1).deck.hand.filter(c => c !== spell);
    go(t, 'Counter target spell if it was kicked.', { stack0: 'st1' }, "Ertai's Trickery");
    check(kicked ? 'a kicked spell is countered' : 'an unkicked spell stays on the stack', kicked ? t.game.stack.length === 0 : t.game.stack.length === 1, `${t.game.stack.length}`);
  }
}

section('Meglonoth: damage to the controller of the creature it blocks');
{
  const txt = "Whenever this creature blocks a creature, this creature deals damage to that creature's controller equal to this creature's power.";
  const a = analyzeDefinitionSupport(scryfallToDefinition(SC('Meglonoth', 'Creature — Beast', txt, { p: 6, t: 6 })));
  check('the card is automatic', a.fullyAutomated, JSON.stringify(a.triggers.map(x => [x.fires, x.supported, x.unsupported])));
  const t = base(); const meg = mk(t, 1, 'battlefield', SC('Meglonoth', 'Creature — Beast', txt, { p: 6, t: 6 })), atk = bear(t, 0, 'Attacker');
  const ev = { type: 'blocks', blockerId: meg.instanceId, attackerId: atk.instanceId, sourceId: meg.instanceId, controllerId: t.P(1).playerId };
  const b = triggerBindings(t.game, { sourceId: meg.instanceId, event: ev });
  check('"that creature" is the attacker it blocks', b.thatCard === atk.instanceId, JSON.stringify(b.thatCard));
  const l0 = t.P(0).life, l1 = t.P(1).life;
  applyEffects(t.game, t.P(1).playerId, comp("this creature deals damage to that creature's controller equal to this creature's power.", 'Meglonoth').effects, { ...b });
  check('6 damage to the attacker\'s controller, none to Meglonoth\'s', t.P(0).life === l0 - 6 && t.P(1).life === l1, `${l0} -> ${t.P(0).life}; ${l1} -> ${t.P(1).life}`);
}

section('"attacks and isn\'t blocked" fires once blockers are declared, only for an unblocked attacker');
{
  const txt = "Whenever this creature attacks and isn't blocked, it gets +2/+0 until end of combat.";
  const a = analyzeDefinitionSupport(scryfallToDefinition(SC('Murk Dwellers', 'Creature — Zombie', txt, { p: 4, t: 2 })));
  check('the card is automatic (trigger fires, pump read)', a.fullyAutomated, JSON.stringify(a.triggers.map(x => [x.fires, x.supported, x.unsupported])));
  for (const blocked of [false, true]) {
    const t = newGame(['simic', 'simic'], { autoPass: false }); t.keepAll();
    const m = mk(t, 0, 'battlefield', SC('Murk Dwellers', 'Creature — Zombie', txt, { p: 4, t: 2 }));
    const wall = blocked ? mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 9 })) : null;
    t.end(0); t.end(1); t.do(0, { type: 'next-phase' }); t.passAll();
    t.do(0, { type: 'attack', attacks: [{ instanceId: m.instanceId, defenderId: t.P(1).playerId }] });
    if (blocked) t.do(1, { type: 'block', assignments: [{ attackerId: m.instanceId, blockerId: wall.instanceId }] });
    const texts = (t.game.log || []).map(l => l.text || '');
    const pumped = texts.some(x => /Murk Dwellers gets \+2\/\+0 until end of combat/.test(x));
    check(blocked ? 'blocked by the wall: no +2/+0' : 'unblocked: +2/+0 until end of combat, 6 damage to the player', blocked ? !pumped && t.P(1).life === 40 : pumped && t.P(1).life === 34, `${t.P(1).life} ${texts.filter(x => /Murk/.test(x)).join(' // ')}`);
  }
}

done();
