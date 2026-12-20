// Batch 39 (agent A), second pass: token copies with riders (effects-b149A.js) and "base power and toughness N/N and gains all creature types".
//   node tests/node/b218.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { commit } from '../../src/game/ops.js';
import { withOverlay } from '../../src/engine/overlay.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b114-def-${++uid}`;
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
const hand = t => t.P(0).deck.hand.length;
const PID = (t, i = 0) => t.P(i).playerId;
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const df = (t, c) => withOverlay(c, definitionFor(t.game, c));
const tokens = (t, i = 0) => bf(t, i).filter(c => c.token);
const endStep = t => { const rows = queueTriggers(t.game, { type: 'end-step', playerId: PID(t) }); for (const r of rows) applyEffects(t.game, r.controllerId, r.compiled.effects, { sourceId: null, ...(r.bindings || {}) }); return rows.length; };

section('token copies with riders');
const LEG = () => SC('Bearlord', 'Legendary Creature — Bear', 'Trample', { p: 3, t: 3, colors: ['G'], keywords: ['Trample'] });
{
  const txt = 'Create a token that\'s a copy of target creature you control, except it has haste and "At the beginning of the end step, sacrifice this token."';
  const r = comp(txt, 'Electroduplicate'); check('Electroduplicate compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const b = mk(t, 0, 'battlefield', LEG());
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: b.instanceId });
  const tok = tokens(t)[0];
  check('a token copy exists with haste, still legendary, original untouched', tok && df(t, tok).name === 'Bearlord' && hasKeyword(tok, df(t, tok), 'Haste', t.game) && /Legendary/.test(df(t, tok).typeLine) && bf(t).includes(b));
  check('the end step sacrifices the token only', endStep(t) === 1 && tokens(t).length === 0 && bf(t).includes(b));
}
{
  const r = comp('Create a token that\'s a copy of target creature, except it has haste and "At the beginning of the end step, exile this token."', 'Heat Shimmer');
  const t = base(); const b = mk(t, 1, 'battlefield', LEG());
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: b.instanceId });
  check('Heat Shimmer: I control the copy of an opponent\'s creature', tokens(t, 0).length === 1 && tokens(t, 1).length === 0);
  endStep(t);
  check('Heat Shimmer: the token is exiled (not in a graveyard)', tokens(t, 0).length === 0 && !t.P(0).deck.graveyard.some(c => c.token));
}
{
  const r = comp('Create a token that\'s a copy of target creature you control, except the token has flying and it isn\'t legendary.', 'Irenicus');
  const t = base(); const b = mk(t, 0, 'battlefield', LEG());
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: b.instanceId });
  const tok = tokens(t)[0];
  check('Irenicus: flying and not legendary, no haste, no sacrifice', tok && hasKeyword(tok, df(t, tok), 'Flying', t.game) && !/Legendary/.test(df(t, tok).typeLine) && !hasKeyword(tok, df(t, tok), 'Haste', t.game) && !(t.game.delayedTriggers || []).length);
  check('Irenicus: the original has no flying', !hasKeyword(b, df(t, b), 'Flying', t.game));
}
{
  const r = comp('Create a token that\'s a copy of another target creature you control, except it\'s a 1/1 red Balloon creature in addition to its other colors and types and it has flying and haste. Sacrifice it at the beginning of the next end step. Activate only as a sorcery.', 'Jolly');
  check('Jolly Balloon Man compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const b = mk(t, 0, 'battlefield', LEG());
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: b.instanceId });
  const tok = tokens(t)[0], d = tok && df(t, tok);
  check('Jolly: 1/1, red and green, Balloon Bear, flying and haste', tok && effectivePower(tok, d, t.game) === 1 && effectiveToughness(tok, d, t.game) === 1 && d.colors.includes('R') && d.colors.includes('G') && /Balloon/.test(d.typeLine) && /Bear/.test(d.typeLine) && hasKeyword(tok, d, 'Flying', t.game) && hasKeyword(tok, d, 'Haste', t.game), JSON.stringify([d?.colors, d?.typeLine]));
  check('Jolly: sacrificed at the end step', endStep(t) === 1 && tokens(t).length === 0);
}
{
  const r = comp('Create a token that\'s a copy of target creature you control, except it\'s not legendary and it\'s a 4/4 Hero in addition to its other types.', 'Ember Island Production');
  const t = base(); const b = mk(t, 0, 'battlefield', LEG());
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: b.instanceId });
  const tok = tokens(t)[0], d = tok && df(t, tok);
  check('Ember Island: 4/4 Hero Bear, not legendary', tok && effectivePower(tok, d, t.game) === 4 && effectiveToughness(tok, d, t.game) === 4 && /Hero/.test(d.typeLine) && /Bear/.test(d.typeLine) && !/Legendary/.test(d.typeLine), d?.typeLine);
  const r2 = comp('Create a token that\'s a copy of target creature an opponent controls, except it\'s not legendary and it\'s a 2/2 Coward in addition to its other types.', 'Ember Island Production');
  check('Ember Island 2nd mode compiles', r2.supported && !r2.unsupported.length, JSON.stringify(r2.unsupported));
}
{
  const r = comp('Create a token that\'s a copy of target non-Frog creature, except it\'s a 1/1 green Frog.', 'Croaking Counterpart');
  const t = base(); const b = mk(t, 0, 'battlefield', SC('Red Dragon', 'Creature — Dragon', 'Flying', { p: 5, t: 5, colors: ['R'], keywords: ['Flying'] }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: b.instanceId });
  const tok = tokens(t)[0], d = tok && df(t, tok);
  check('Croaking Counterpart: 1/1 green Frog (only Frog), keeps flying', tok && effectivePower(tok, d, t.game) === 1 && d.colors.join() === 'G' && /— Frog$/.test(d.typeLine) && hasKeyword(tok, d, 'Flying', t.game), JSON.stringify([d?.colors, d?.typeLine]));
}
{
  const r = comp('Create a token that\'s a copy of target creature you control, except it enters with an additional +1/+1 counter on it. Activate only as a sorcery.', 'Littjara');
  const t = base(); const b = mk(t, 0, 'battlefield', LEG());
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: b.instanceId });
  const tok = tokens(t)[0];
  check('Littjara: the token has one +1/+1 counter, the original none', tok && tok.counters?.['+1/+1'] === 1 && !b.counters?.['+1/+1'] && effectivePower(tok, df(t, tok), t.game) === 4);
}
{
  const r = comp('Create a token that\'s a copy of target artifact you control, except it\'s a 1/1 Soldier creature in addition to its other types.', 'Urza');
  const t = base(); const b = mk(t, 0, 'battlefield', SC('Gem', 'Artifact', '{T}: Add {C}.'));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: b.instanceId });
  const tok = tokens(t)[0], d = tok && df(t, tok);
  check('Urza: the copy is a 1/1 Soldier artifact creature', tok && /Artifact/.test(d.typeLine) && /Creature/.test(d.typeLine) && /Soldier/.test(d.typeLine) && effectivePower(tok, d, t.game) === 1, d?.typeLine);
}
{
  const r = comp('Create a token that\'s a copy of target noncreature artifact you control, except its name is Mishra\'s Warform and it\'s a 4/4 Construct artifact creature in addition to its other types. It gains haste until end of turn. Sacrifice it at the beginning of the next end step.', 'Mishra');
  check('Mishra compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const b = mk(t, 0, 'battlefield', SC('Gem', 'Artifact', '{T}: Add {C}.'));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: b.instanceId });
  const tok = tokens(t)[0], d = tok && df(t, tok);
  check('Mishra: named Mishra\'s Warform, 4/4 Construct artifact creature with haste', tok && d.name === 'Mishra\'s Warform' && effectivePower(tok, d, t.game) === 4 && /Construct/.test(d.typeLine) && /Creature/.test(d.typeLine) && hasKeyword(tok, d, 'Haste', t.game), JSON.stringify([d?.name, d?.typeLine]));
  check('Mishra: the original artifact keeps its name', df(t, b).name === 'Gem');
  check('Mishra: sacrificed at the end step', endStep(t) === 1 && tokens(t).length === 0);
}
section('token copy riders that are not understood stay by hand');
for (const s of [
  'Create a token that\'s a copy of target creature you control, except it has "Whenever this creature attacks, draw a card."',
  'Create a token that\'s a copy of target creature you control, except it\'s a 4/4 Hero.',
  'Create a token that\'s a copy of target creature you control, except it\'s a 1/1 red Balloon creature in addition to its other types.',
  'Create a token that\'s a copy of target creature you control, except it has haste and "At the beginning of the end step, sacrifice this token." Sacrifice it at the beginning of the next end step.',
]) check(`by hand: ${s.slice(40, 120)}`, !comp(s).supported, JSON.stringify(comp(s).effects));

section('base power and toughness and all creature types');
{
  const r = comp('Until end of turn, target creature has base power and toughness 4/4, gains all creature types, and gains flying.', 'Wings of Velis Vel');
  check('Wings compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const b = mk(t, 0, 'battlefield', SC('Squire', 'Creature — Human', '', { p: 1, t: 1 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: b.instanceId });
  const d = df(t, b);
  check('Wings: 4/4 flying and every creature type', effectivePower(b, d, t.game) === 4 && hasKeyword(b, d, 'Flying', t.game) && hasKeyword(b, d, 'Changeling', t.game));
  const r2 = comp('Choose up to one other target creature. Until end of turn, that creature has base power and toughness 4/4 and gains all creature types.', 'Glamer Gifter');
  check('Glamer Gifter compiles with an optional "other" target', r2.supported && r2.requirements.length === 1 && r2.requirements[0].optional && r2.requirements[0].notSource, JSON.stringify(r2));
  check('an unknown extra (loses flying) stays by hand', !comp('Until end of turn, target creature has base power and toughness 4/4, gains all creature types, and loses flying.').supported);
}
section('Decimate, Scholar of the Ages, Endless Ranks of HYDRA');
{
  const r = comp('Destroy target artifact, target creature, target enchantment, and target land.', 'Decimate');
  check('Decimate compiles with four targets', r.supported && r.requirements.length === 4 && r.requirements.map(q => q.scope).join() === 'target artifact,target creature,target enchantment,target land', JSON.stringify(r.requirements));
  const t = base();
  const a = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), c = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), e = mk(t, 1, 'battlefield', SC('Aura', 'Enchantment')), l = mk(t, 1, 'battlefield', SC('Field', 'Land')), keep = mk(t, 1, 'battlefield', SC('Other Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: a.instanceId, target1: c.instanceId, target2: e.instanceId, target3: l.instanceId });
  check('all four go to the graveyard, the bystander stays', t.P(1).deck.graveyard.length === 4 && bf(t, 1).includes(keep) && bf(t, 1).length === 1);
}
{
  const r = comp('Return up to two target instant and/or sorcery cards from your graveyard to your hand.', 'Scholar of the Ages');
  check('Scholar compiles', r.supported && r.requirements[0]?.kind === 'graveyard-multi' && r.requirements[0].max === 2, JSON.stringify(r.requirements));
  const t = base(); const i = mk(t, 0, 'graveyard', SC('Bolt', 'Instant')), s2 = mk(t, 0, 'graveyard', SC('Wrath', 'Sorcery')), cr = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const h0 = hand(t);
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: [i.instanceId, s2.instanceId] });
  check('both the instant and the sorcery come back, the creature stays', hand(t) === h0 + 2 && t.P(0).deck.graveyard.includes(cr) && t.P(0).deck.hand.includes(i) && t.P(0).deck.hand.includes(s2));
}
{
  const r = comp('For each opponent, you create a 2/1 black Villain creature token with menace.', 'Endless Ranks of HYDRA');
  check('HYDRA compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); applyEffects(t.game, PID(t), r.effects, { sourceId: null });
  const tok = tokens(t, 0);
  check('one Villain per opponent (one opponent here), mine, 2/1 menace', tok.length === 1 && tokens(t, 1).length === 0 && hasKeyword(tok[0], df(t, tok[0]), 'Menace', t.game) && /Villain/.test(df(t, tok[0]).typeLine));
  const t3 = newGame(['simic', 'simic', 'simic']); t3.keepAll(); applyEffects(t3.game, PID(t3), r.effects, { sourceId: null });
  check('three players: two tokens', tokens(t3, 0).length === 2, String(tokens(t3, 0).length));
  check('"for each opponent, create ... unless" stays by hand', !comp('For each opponent, you create a 2/2 black Zombie creature token unless that player sacrifices a creature of their choice.').supported);
}
section('Plagon, War Report, Mana Short, Recurring Insight');
{
  const r = comp('Draw a card for each creature you control with toughness greater than its power.', 'Plagon');
  check('Plagon compiles', r.supported && !r.unsupported.length);
  const t = base();
  mk(t, 0, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 4 })); mk(t, 0, 'battlefield', SC('Turtle', 'Creature — Turtle', '', { p: 1, t: 3 })); mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 0, 'battlefield', SC('Brute', 'Creature — Ogre', '', { p: 5, t: 1 })); mk(t, 1, 'battlefield', SC('Their Wall', 'Creature — Wall', '', { p: 0, t: 5 }));
  const h0 = hand(t); applyEffects(t.game, PID(t), r.effects, { sourceId: null });
  check('draws for the two creatures of mine with toughness > power (not equal, not theirs)', hand(t) === h0 + 2, `${h0} -> ${hand(t)}`);
}
{
  const r = comp('You gain life equal to the number of creatures on the battlefield plus the number of artifacts on the battlefield.', 'War Report');
  const t = base(); mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 1, 'battlefield', SC('Rock', 'Artifact')); mk(t, 1, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('Field', 'Land'));
  const l0 = t.P(0).life; applyEffects(t.game, PID(t), r.effects, { sourceId: null });
  check('3 creatures + 2 artifacts (the artifact creature counts twice) = 5', t.P(0).life === l0 + 5 && t.P(1).life === 40, `${l0} -> ${t.P(0).life}`);
}
{
  const r = comp('Tap all lands target player controls and that player loses all unspent mana.', 'Mana Short');
  check('Mana Short compiles', r.supported && !r.unsupported.length);
  const t = base(); const l1 = mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island')), l0 = mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island'));
  t.P(1).mana = { floating: { W: 0, U: 2, B: 0, R: 0, G: 1, C: 0 } }; t.P(0).mana = { floating: { W: 0, U: 3, B: 0, R: 0, G: 0, C: 0 } };
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: PID(t, 1) });
  check('their lands are tapped and their pool is empty; mine is untouched', !!l1.tapped && !l0.tapped && Object.values(t.P(1).mana.floating).every(v => v === 0) && t.P(0).mana.floating.U === 3);
}
{
  const r = comp("Draw cards equal to the number of cards in target opponent's hand.", 'Recurring Insight');
  check('Recurring Insight compiles with an opponent target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player');
  const t = base(); for (let k = 0; k < 4; k++) mk(t, 1, 'hand', SC('Spare ' + k, 'Sorcery'));
  const n1 = t.P(1).deck.hand.length, h0 = hand(t);
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: PID(t, 1) });
  check('I draw as many cards as they hold, they keep theirs', hand(t) === h0 + n1 && t.P(1).deck.hand.length === n1, `${h0} -> ${hand(t)} (their hand ${n1})`);
}
section('two-part damage and destroy sentences, earthbend twice');
{
  const r = comp('Put a +1/+1 counter on target creature you control, then it deals damage equal to its power to target creature an opponent controls.', 'Knockout Maneuver');
  check('Knockout Maneuver compiles with two targets', r.supported && r.requirements.length === 2);
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), theirs = mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: 1, t: 5 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: mine.instanceId, target1: theirs.instanceId });
  check('the counter lands first: 3 damage, not 2', mine.counters?.['+1/+1'] === 1 && Number(theirs.damageMarked || theirs.damage || 0) === 3, JSON.stringify([mine.counters, theirs.damageMarked, theirs.damage]));
}
{
  const r = comp('It deals 3 damage to target opponent or planeswalker and 3 damage to up to one target creature.', 'Burning Sun\'s Avatar');
  check('the first target is required, the second optional', r.supported && r.requirements.length === 2 && !r.requirements[0].optional && r.requirements[1].optional, JSON.stringify(r.requirements));
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: 1, t: 5 })); const src = mk(t, 0, 'battlefield', SC('Avatar', 'Creature — Avatar', '', { p: 6, t: 6 }));
  const l1 = t.P(1).life; applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId, target0: PID(t, 1) });
  check('with no creature chosen the opponent still takes 3', t.P(1).life === l1 - 3);
  applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId, target0: PID(t, 1), target1: v.instanceId });
  check('with a creature chosen both take 3', t.P(1).life === l1 - 6 && Number(v.damageMarked || v.damage || 0) === 3);
}
{
  const r = comp('Destroy up to one target creature and target player mills three cards.', 'Necron Deathmark');
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: 1, t: 5 })); const g0 = t.P(1).deck.graveyard.length, lib = t.P(1).deck.remainingLibrary.length;
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: v.instanceId, [r.requirements[1].bind]: PID(t, 1) });
  check('the creature dies and that player mills three', !bf(t, 1).includes(v) && t.P(1).deck.graveyard.length === g0 + 4 && t.P(1).deck.remainingLibrary.length === lib - 3, `${g0} -> ${t.P(1).deck.graveyard.length}`);
}
{
  const r = comp('Earthbend 3, then earthbend 3. You gain 3 life.', 'Cracked Earth Technique');
  check('two earthbend targets and the life', r.supported && r.requirements.length === 2 && r.effects.some(e => e.kind === 'life'));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')), b = mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island')); const l0 = t.P(0).life;
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: a.instanceId, target1: b.instanceId });
  check('both lands are 3/3 haste creatures, 3 life gained', a.counters?.['+1/+1'] === 3 && b.counters?.['+1/+1'] === 3 && /Creature/.test(df(t, a).typeLine) && /Creature/.test(df(t, b).typeLine) && t.P(0).life === l0 + 3);
}
{
  const r = comp("Judgment Bolt deals 5 damage to target creature and X damage to that creature's controller, where X is the number of Equipment you control.", 'Judgment Bolt');
  check('Judgment Bolt compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: 1, t: 9 })); mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment')); mk(t, 0, 'battlefield', SC('Axe', 'Artifact — Equipment')); mk(t, 1, 'battlefield', SC('Their Sword', 'Artifact — Equipment'));
  const l1 = t.P(1).life; applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: v.instanceId });
  check('5 to the creature, 2 (my Equipment) to its controller', Number(v.damageMarked || v.damage || 0) === 5 && t.P(1).life === l1 - 2, `${l1} -> ${t.P(1).life}`);
}
section('Deadly Tempest, Within Range, Lightmine Field, Mythos of Nethroi');
{
  const r = comp('Destroy all creatures. Each player loses life equal to the number of creatures they controlled that were destroyed this way.', 'Deadly Tempest');
  check('Deadly Tempest compiles', r.supported && !r.unsupported.length);
  const t = base();
  mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: 2, t: 2 })); mk(t, 1, 'battlefield', SC('Cow', 'Creature — Ox', '', { p: 2, t: 2 })); mk(t, 1, 'battlefield', SC('Phoenix', 'Creature — Phoenix', 'Indestructible', { p: 2, t: 2, keywords: ['Indestructible'] }));
  const l0 = t.P(0).life, l1 = t.P(1).life;
  applyEffects(t.game, PID(t), r.effects, { sourceId: null });
  check('everyone loses life for their own destroyed creatures; the indestructible one is not counted', t.P(0).life === l0 - 1 && t.P(1).life === l1 - 2 && bf(t, 1).length === 1 && bf(t, 0).length === 1, `${l0}->${t.P(0).life}, ${l1}->${t.P(1).life}`);
}
{
  const r = comp('Each opponent loses life equal to the number of creatures attacking them.', 'Within Range');
  const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 1, t: 1 })), pw = mk(t, 1, 'battlefield', SC('Jace', 'Planeswalker — Jace'));
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: PID(t), defenderId: PID(t, 1), targetId: null }, { instanceId: b.instanceId, playerId: PID(t), defenderId: PID(t, 1), targetId: pw.instanceId }] };
  const l1 = t.P(1).life; applyEffects(t.game, PID(t), r.effects, { sourceId: null });
  check('only the creature attacking the player counts, not the one attacking a planeswalker', t.P(1).life === l1 - 1 && t.P(0).life === 40, `${l1} -> ${t.P(1).life}`);
}
{
  const r = comp('This enchantment deals damage to each of those creatures equal to the number of attacking creatures.', 'Lightmine Field');
  const t = base(); const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Ox', '', { p: 1, t: 5 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Ox', '', { p: 1, t: 5 })), c = mk(t, 1, 'battlefield', SC('C', 'Creature — Ox', '', { p: 1, t: 5 })), idle = mk(t, 1, 'battlefield', SC('Idle', 'Creature — Ox', '', { p: 1, t: 5 }));
  t.game.combatState = { attackers: [a, b, c].map(x => ({ instanceId: x.instanceId, playerId: PID(t, 1), defenderId: PID(t), targetId: null })) };
  applyEffects(t.game, PID(t), r.effects, { sourceId: null });
  const dm = x => Number(x.damageMarked || x.damage || 0);
  check('each of three attackers takes 3; a creature that did not attack takes none', [a, b, c].every(x => dm(x) === 3) && dm(idle) === 0);
}
{
  const r = comp("Destroy target nonland permanent if it's a creature or if {G}{W} was spent to cast this spell.", 'Mythos of Nethroi');
  check('Mythos compiles', r.supported && !r.unsupported.length);
  const t = base(); const cr = mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: 1, t: 5 })), ar = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: cr.instanceId });
  check('a creature is destroyed with no mana spent', !bf(t, 1).includes(cr));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: ar.instanceId });
  check('an artifact is not destroyed without {G}{W}', bf(t, 1).includes(ar));
  const sp = mk(t, 0, 'battlefield', SC('Mythos', 'Sorcery')); sp.colorCounts = { G: 1, W: 1 };
  applyEffects(t.game, PID(t), r.effects, { sourceId: sp.instanceId, target0: ar.instanceId });
  check('an artifact is destroyed when {G}{W} was spent to cast the spell', !bf(t, 1).includes(ar));
  const t2 = base(); const ar2 = mk(t2, 1, 'battlefield', SC('Rock', 'Artifact')); const sp2 = mk(t2, 0, 'battlefield', SC('Mythos', 'Sorcery')); sp2.colorCounts = { G: 2 };
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: sp2.instanceId, target0: ar2.instanceId });
  check('only {G} spent: the artifact stays', bf(t2, 1).includes(ar2));
}
section('Together as One, Study the Classics, Words of Wilding / Worship, Felhide Spiritbinder, Endless Evil');
{
  const r = comp('Target player draws X cards, Together as One deals X damage to any target, and you gain X life, where X is the number of colors of mana spent to cast this spell.', 'Together as One');
  check('Together as One compiles with a player and an any-target', r.supported && r.requirements.length === 2 && r.requirements[0].kind === 'player' && r.requirements[1].scope === 'any target' && r.effects[0].kind === 'set-x');
  check('a different split ("Together as One" naming another number) stays by hand', !comp('Target player draws two cards, Together as One deals X damage to any target, and you gain X life, where X is the number of colors of mana spent to cast this spell.').supported);
}
{
  const r = comp('Put a +1/+1 counter on target creature, then double the number of +1/+1 counters on it. You gain life equal to the number of +1/+1 counters on that creature.', 'Study the Classics');
  const t = base(); const b = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); b.counters = { '+1/+1': 2 };
  const l0 = t.P(0).life; applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: b.instanceId });
  check('2 counters + 1 = 3, doubled = 6, 6 life gained', b.counters['+1/+1'] === 6 && t.P(0).life === l0 + 6, JSON.stringify(b.counters) + ' ' + (t.P(0).life - l0));
}
{
  const r = comp('The next time you would draw a card this turn, create a 2/2 green Bear creature token instead.', 'Words of Wilding');
  check('Words of Wilding compiles', r.supported && !r.unsupported.length);
  const t = base(); applyEffects(t.game, PID(t), r.effects, { sourceId: null });
  const h0 = hand(t), lib = t.P(0).deck.remainingLibrary.length;
  applyEffects(t.game, PID(t), comp('Draw two cards.').effects, { sourceId: null });
  check('draw two: the first draw is a Bear token, the second draws a card', tokens(t).length === 1 && hand(t) === h0 + 1 && t.P(0).deck.remainingLibrary.length === lib - 1, `${tokens(t).length} ${h0}->${hand(t)}`);
  applyEffects(t.game, PID(t), comp('Draw a card.').effects, { sourceId: null });
  check('only the next draw is replaced', tokens(t).length === 1 && hand(t) === h0 + 2);
  const t2 = base(); applyEffects(t2.game, PID(t2), r.effects, { sourceId: null }); const h2 = hand(t2);
  commit(t2.game, { type: 'draw', playerId: PID(t2), label: 'draw step' });
  check('the draw step / a turn-based draw is replaced too', tokens(t2).length === 1 && hand(t2) === h2);
  const t3 = base(); applyEffects(t3.game, PID(t3), r.effects, { sourceId: null }); t3.game.turnNumber += 1; const h3 = hand(t3);
  applyEffects(t3.game, PID(t3), comp('Draw a card.').effects, { sourceId: null });
  check('"this turn": it is gone the next turn', tokens(t3).length === 0 && hand(t3) === h3 + 1);
  const t4 = base(); applyEffects(t4.game, PID(t4), r.effects, { sourceId: null }); const h4 = t4.P(1).deck.hand.length;
  applyEffects(t4.game, PID(t4, 1), comp('Draw a card.').effects, { sourceId: null });
  check('only my draws: the opponent draws normally', tokens(t4).length === 0 && t4.P(1).deck.hand.length === h4 + 1);
  const rw = comp('The next time you would draw a card this turn, you gain 5 life instead.', 'Words of Worship');
  const t5 = base(); applyEffects(t5.game, PID(t5), rw.effects, { sourceId: null }); const l5 = t5.P(0).life; applyEffects(t5.game, PID(t5), comp('Draw a card.').effects, { sourceId: null });
  check('Words of Worship: 5 life instead of the card', t5.P(0).life === l5 + 5);
  for (const s of ['The next time you would draw a card this turn, each opponent discards a card instead.', 'The next time you would draw a card this turn, this enchantment deals 2 damage to any target instead.', 'The next time you would draw a card this turn, each player returns a permanent they control to its owner\'s hand instead.'])
    check(`a replacement that needs a choice or target stays by hand: ${s.slice(55, 100)}`, !comp(s).supported);
}
{
  const r = comp('You may pay {1}{R}. If you do, create a token that\'s a copy of another target creature, except it\'s an enchantment in addition to its other types. It gains haste. Exile it at the beginning of the next end step.', 'Felhide Spiritbinder');
  check('Felhide compiles: may-pay first, then copy, haste, exile', r.supported && r.effects[0].kind === 'may-pay' && r.effects[0].skip === r.effects.length - 1 && r.requirements.length === 1);
  const t = base(); const b = mk(t, 1, 'battlefield', LEG());
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: b.instanceId, mayPaid: true });
  const tok = tokens(t)[0];
  check('with the payment: an Enchantment Creature copy with haste', tok && /Enchantment/.test(df(t, tok).typeLine) && /Creature/.test(df(t, tok).typeLine) && hasKeyword(tok, df(t, tok), 'Haste', t.game), tok && df(t, tok).typeLine);
  endStep(t);
  check('exiled at the end step', tokens(t).length === 0);
}
{
  const r = comp('Create a token that\'s a copy of enchanted creature, except the token is 1/1.', 'Endless Evil');
  check('Endless Evil compiles with no target', r.supported && r.requirements.length === 0);
  const t = base(); const b = mk(t, 0, 'battlefield', LEG()); const aura = mk(t, 0, 'battlefield', SC('Endless Evil', 'Enchantment — Aura')); aura.attachedTo = b.instanceId;
  applyEffects(t.game, PID(t), r.effects, { sourceId: aura.instanceId });
  const tok = tokens(t)[0], d = tok && df(t, tok);
  check('the copy of the enchanted creature is 1/1', tok && d.name === 'Bearlord' && effectivePower(tok, d, t.game) === 1 && effectiveToughness(tok, d, t.game) === 1);
}
section('Eccentric Apprentice, Prophet of the Scarab, Eye of Jace');
{
  const r = comp('Up to one target creature becomes a Bird with base power and toughness 1/1 and flying until end of turn.', 'Eccentric Apprentice');
  check('Bird: optional creature target, base 1/1, flying, replaces the creature types', r.supported && r.requirements.length === 1 && r.requirements[0].optional && r.effects[0].kind === 'animate' && r.effects[0].replaceSubtypes && r.effects[0].keywords.includes('Flying'), JSON.stringify(r));
  const t = base(); const b = mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox Warrior', '', { p: 4, t: 4, colors: ['G'] }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: b.instanceId });
  const d = df(t, b);
  check('Ox Warrior is now a 1/1 flying Bird (green still), not an Ox', effectivePower(b, d, t.game) === 1 && hasKeyword(b, d, 'Flying', t.game) && /Bird/.test(d.typeLine) && !/Ox/.test(d.typeLine.split('—')[1] || '') && d.colors.includes('G'), d.typeLine);
  const other = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 3, t: 3 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null });
  check('choosing no creature does nothing', effectivePower(other, df(t, other), t.game) === 3 && /Ogre/.test(df(t, other).typeLine));
}
{
  const r = comp('Draw cards equal to the number of Zombies you control or the number of Zombie cards in your graveyard, whichever is greater.', 'Prophet of the Scarab');
  check('Prophet compiles', r.supported && !r.unsupported.length);
  const t = base(); mk(t, 0, 'battlefield', SC('Z1', 'Creature — Zombie', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('Z2', 'Creature — Zombie', '', { p: 1, t: 1 })); mk(t, 1, 'battlefield', SC('Their Z', 'Creature — Zombie', '', { p: 1, t: 1 }));
  for (let k = 0; k < 3; k++) mk(t, 0, 'graveyard', SC('Dead Z' + k, 'Creature — Zombie', '', { p: 1, t: 1 }));
  mk(t, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 1, t: 1 }));
  const h0 = hand(t); applyEffects(t.game, PID(t), r.effects, { sourceId: null });
  check('3 Zombie cards in the graveyard beat 2 on the battlefield: draws 3 (not 5, not the opponent\'s)', hand(t) === h0 + 3, `${h0} -> ${hand(t)}`);
  const t2 = base(); for (let k = 0; k < 4; k++) mk(t2, 0, 'battlefield', SC('Z' + k, 'Creature — Zombie', '', { p: 1, t: 1 })); mk(t2, 0, 'graveyard', SC('Dead Z', 'Creature — Zombie', '', { p: 1, t: 1 }));
  const h2 = hand(t2); applyEffects(t2.game, PID(t2), r.effects, { sourceId: null });
  check('4 on the battlefield beat 1 in the graveyard: draws 4', hand(t2) === h2 + 4);
}
{
  const r = comp('Surveil 1. Then if there are seven or more cards in your graveyard, sacrifice this artifact, it deals 2 damage to each opponent, and you gain 2 life.', 'Eye of Jace');
  check('Eye of Jace compiles with the surveil choice', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'surveil', JSON.stringify(r.unsupported));
  const mkRun = n => { const t = base(); const eye = mk(t, 0, 'battlefield', SC('Eye of Jace', 'Artifact')); for (let k = 0; k < n; k++) mk(t, 0, 'graveyard', SC('G' + k, 'Sorcery')); return { t, eye }; };
  const a = mkRun(6); const l0 = a.t.P(0).life, o0 = a.t.P(1).life;
  applyEffects(a.t.game, PID(a.t), r.effects, { sourceId: a.eye.instanceId, [r.requirements[0].bind]: { toGraveyard: [] } });
  check('six cards: nothing happens', bf(a.t).includes(a.eye) && a.t.P(0).life === l0 && a.t.P(1).life === o0);
  const b = mkRun(7); const lb = b.t.P(0).life, ob = b.t.P(1).life;
  applyEffects(b.t.game, PID(b.t), r.effects, { sourceId: b.eye.instanceId, [r.requirements[0].bind]: { toGraveyard: [] } });
  check('seven cards: sacrificed, 2 damage to the opponent, 2 life', !bf(b.t).includes(b.eye) && b.t.P(0).life === lb + 2 && b.t.P(1).life === ob - 2, `${lb}->${b.t.P(0).life}, ${ob}->${b.t.P(1).life}`);
}
section('Signature Slam, Fear Fire Foes, Glamer Gifter at runtime');
{
  const r = comp("Put a +1/+1 counter on target creature you control, then each modified creature you control deals damage equal to its power to target creature you don't control.", 'Signature Slam');
  check('Signature Slam compiles with two targets', r.supported && r.requirements.length === 2);
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Modified', 'Creature — Bear', '', { p: 2, t: 2 })); a.counters = { '+1/+1': 1 };
  const b = mk(t, 0, 'battlefield', SC('Plain', 'Creature — Bear', '', { p: 1, t: 1 })); const c = mk(t, 0, 'battlefield', SC('Bystander', 'Creature — Bear', '', { p: 4, t: 4 }));
  const ox = mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: 1, t: 9 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: b.instanceId, target1: ox.instanceId });
  check('the counter makes the plain one modified: 3 + 2 = 5 damage; the unmodified 4-power one does not hit', b.counters?.['+1/+1'] === 1 && Number(ox.damageMarked || ox.damage || 0) === 5, String(ox.damageMarked ?? ox.damage));
}
{
  const r = comp("Damage can't be prevented this turn. Fear, Fire, Foes! deals X damage to target creature and 1 damage to each other creature with the same controller.", 'Fear, Fire, Foes!');
  check('FFF compiles with X and a target', r.supported && r.requirements.length === 2 && r.effects[0].kind === 'unpreventable');
  const t = base(); const tg = mk(t, 1, 'battlefield', SC('Big', 'Creature — Ox', '', { p: 1, t: 9 })), o1 = mk(t, 1, 'battlefield', SC('Small 1', 'Creature — Ox', '', { p: 1, t: 4 })), o2 = mk(t, 1, 'battlefield', SC('Small 2', 'Creature — Ox', '', { p: 1, t: 4 })), mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Ox', '', { p: 1, t: 4 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, X: 3, target0: tg.instanceId });
  const dm = x => Number(x.damageMarked || x.damage || 0);
  check('3 to the target, 1 to each other creature of its controller, none to mine', dm(tg) === 3 && dm(o1) === 1 && dm(o2) === 1 && dm(mine) === 0, [tg, o1, o2, mine].map(dm).join());
}
{
  const r = comp('Choose up to one other target creature. Until end of turn, that creature has base power and toughness 4/4 and gains all creature types.', 'Glamer Gifter');
  const t = base(); const gifter = mk(t, 0, 'battlefield', SC('Gifter', 'Creature — Faerie', 'Flying', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Squire', 'Creature — Human', '', { p: 1, t: 1 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: gifter.instanceId, target0: b.instanceId });
  check('the chosen creature (not Gifter) is 4/4 with every type', effectivePower(b, df(t, b), t.game) === 4 && hasKeyword(b, df(t, b), 'Changeling', t.game) && effectivePower(gifter, df(t, gifter), t.game) === 2);
  applyEffects(t.game, PID(t), r.effects, { sourceId: gifter.instanceId });
  check('no creature chosen: Gifter itself is unchanged', effectivePower(gifter, df(t, gifter), t.game) === 2 && !hasKeyword(gifter, df(t, gifter), 'Changeling', t.game));
}
done();
