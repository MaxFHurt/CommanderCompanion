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
done();
