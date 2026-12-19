// Batch 39 (agent A), second pass: token copies with riders (effects-b149A.js) and "base power and toughness N/N and gains all creature types".
//   node tests/node/b218.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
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
done();
