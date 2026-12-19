// Phase 14 batch 35 (agent A): wordings read in effects-b145A.js.   node tests/node/b206.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b206-def-${++uid}`;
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
const bear = (t, i, name = 'Bear') => mk(t, i, 'battlefield', SC(name, 'Creature — Bear', '', { p: 2, t: 2 }));
const cnt = (c, k = '+1/+1') => Number(c.counters?.[k] || 0);

section('compile');
for (const s of [
  'Put a +1/+1 counter on each of one or two target creatures.',
  "Return one or two target attacking creatures to their owner's hand.",
  'Each player exiles two cards from their hand.',
  'Each opponent exiles two cards from their hand.',
  "Shuffle target nontoken permanent you control into its owner's library.",
  "This creature doesn't untap during your next untap step.",
  "Return target nonland permanent you control and target nonland permanent you don't control to their owners' hands.",
  'Remove a -1/-1 counter from each creature you control.',
]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s)));
{
  const r = comp('Put a +1/+1 counter on each of one or two target creatures.');
  check('one or two: at least one target, at most two', r.requirements.length === 1 && r.requirements[0].min === 1 && r.requirements[0].max === 2, JSON.stringify(r.requirements));
  check('"up to two" is unchanged (min 0)', comp('Put a +1/+1 counter on each of up to two target creatures.').requirements[0].min === 0);
  check('"one or two target creatures and/or X" stays by hand', !comp('Return one or two target creatures and/or enchantments you own to your hand.').supported);
  check('"each of one or two targets" stays by hand', !comp('Prismari Charm deals 1 damage to each of one or two targets.').supported);
  check('other subject "doesn\'t untap" stays by hand', !comp("Target creature doesn't untap during your next untap step.", 'X').effects.some(e => e.bind === 'sourceId'));
}

section('one or two targets');
{
  const t = base(), a = bear(t, 0, 'A'), b = bear(t, 0, 'B'), c = bear(t, 0, 'C');
  run(t, 'Put a +1/+1 counter on each of one or two target creatures.', { multi0: [a.instanceId, b.instanceId] });
  check('both chosen get a counter', cnt(a) === 1 && cnt(b) === 1 && cnt(c) === 0, `${cnt(a)} ${cnt(b)} ${cnt(c)}`);
  const t2 = base(), x = bear(t2, 0, 'X');
  run(t2, 'Put a +1/+1 counter on each of one or two target creatures.', { multi0: [x.instanceId] });
  check('one target is fine', cnt(x) === 1);
}
{
  const t = base(), a = bear(t, 1, 'A'), b = bear(t, 1, 'B');
  run(t, "Return one or two target attacking creatures to their owners' hands.", { multi0: [a.instanceId, b.instanceId] });
  check('Command of Unsummoning: both return to their owner\'s hand', t.P(1).deck.hand.some(c => c.instanceId === a.instanceId) && t.P(1).deck.hand.some(c => c.instanceId === b.instanceId));
}

section('exile cards from hand');
{
  const t = base();
  const mine = [0, 1, 2].map(i => mk(t, 0, 'hand', SC('M' + i, 'Sorcery'))), theirs = [0, 1, 2].map(i => mk(t, 1, 'hand', SC('T' + i, 'Sorcery')));
  const r = run(t, 'Each player exiles two cards from their hand.', { [comp('Each player exiles two cards from their hand.').requirements[0].bind]: { [t.P(0).playerId]: [mine[0].instanceId, mine[1].instanceId], [t.P(1).playerId]: [theirs[2].instanceId, theirs[0].instanceId] } });
  check('each player: two exiled from each hand', t.P(0).deck.hand.length === 1 && t.P(1).deck.hand.length === 1, `${t.P(0).deck.hand.length} ${t.P(1).deck.hand.length}`);
  check('they are in exile', (t.P(0).deck.exile || []).length === 2 && (t.P(1).deck.exile || []).length === 2);
  check('the kept cards are the unchosen ones', t.P(0).deck.hand[0].instanceId === mine[2].instanceId && t.P(1).deck.hand[0].instanceId === theirs[1].instanceId);
}
{
  const t = base();
  const mine = [0, 1].map(i => mk(t, 0, 'hand', SC('M' + i, 'Sorcery'))), theirs = [0, 1, 2].map(i => mk(t, 1, 'hand', SC('T' + i, 'Sorcery')));
  const bind = comp('Each opponent exiles two cards from their hand.').requirements[0].bind;
  run(t, 'Each opponent exiles two cards from their hand.', { [bind]: { [t.P(1).playerId]: [theirs[0].instanceId, theirs[1].instanceId] } });
  check('each opponent: only the opponent exiles', t.P(0).deck.hand.length === 2 && t.P(1).deck.hand.length === 1);
}
{
  const t = base(); t.P(1).deck.hand.splice(0);
  const only = mk(t, 1, 'hand', SC('Only', 'Sorcery'));
  const bind = comp('Each opponent exiles two cards from their hand.').requirements[0].bind;
  run(t, 'Each opponent exiles two cards from their hand.', { [bind]: { [t.P(1).playerId]: [only.instanceId] } });
  check('a one-card hand exiles that card only', t.P(1).deck.hand.length === 0 && (t.P(1).deck.exile || []).length === 1);
}

section('shuffle target permanent into library');
{
  const t = base(), a = bear(t, 0, 'Mine');
  const n0 = t.P(0).deck.remainingLibrary.length;
  run(t, "Shuffle target nontoken permanent you control into its owner's library.", { target0: a.instanceId });
  check('it leaves the battlefield and joins the library', !t.P(0).deck.battlefield.some(c => c.instanceId === a.instanceId) && t.P(0).deck.remainingLibrary.length === n0 + 1);
  check('the requirement is restricted to nontoken permanents you control', comp("Shuffle target nontoken permanent you control into its owner's library.").requirements[0].scope === 'target nontoken permanent you control');
}

section("doesn't untap during your next untap step");
{
  const t = base(), a = bear(t, 0, 'Arb');
  const r = run(t, "This creature doesn't untap during your next untap step.", { sourceId: a.instanceId }, 'Arb');
  check('source is marked to skip its next untap', JSON.stringify(r.effects) === JSON.stringify([{ kind: 'skip-untap', bind: 'sourceId' }]) && (a.temporaryEffects || []).some(e => e.kind === 'skip-next-untap'), JSON.stringify(a.temporaryEffects));
}
{
  const r = comp("Reveka deals 2 damage to any target and doesn't untap during your next untap step.", 'Reveka, Wizard Savant');
  check('Reveka: damage then skip-untap on the source', r.supported && r.effects.length === 2 && r.effects[0].kind === 'damage' && r.effects[1].kind === 'skip-untap' && r.effects[1].bind === 'sourceId', JSON.stringify(r));
  const o = comp("Somebody deals 2 damage to any target and doesn't untap during your next untap step.", 'Reveka, Wizard Savant');
  check('another subject is not read', !o.supported);
  const t = base(), v = bear(t, 0, 'Reveka'), p = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: v.instanceId, target0: t.P(1).playerId });
  check('Reveka: the target takes 2 and the source skips its untap', t.P(1).life === p - 2 && (v.temporaryEffects || []).some(e => e.kind === 'skip-next-untap'), `${p} -> ${t.P(1).life}`);
}

section('two different targets');
{
  const r = comp("Return target nonland permanent you control and target nonland permanent you don't control to their owners' hands.");
  check('two requirements, two binds', r.requirements.length === 2 && r.requirements[0].bind !== r.requirements[1].bind && r.effects[0].bind === r.requirements[0].bind && r.effects[1].bind === r.requirements[1].bind);
  const t = base(), a = bear(t, 0, 'Mine'), b = bear(t, 1, 'Theirs');
  run(t, "Return target nonland permanent you control and target nonland permanent you don't control to their owners' hands.", { target0: a.instanceId, target1: b.instanceId });
  check('each returns to its own owner\'s hand', t.P(0).deck.hand.some(c => c.instanceId === a.instanceId) && t.P(1).deck.hand.some(c => c.instanceId === b.instanceId));
}

section('remove -1/-1 counters');
{
  const t = base(), a = bear(t, 0, 'A'), b = bear(t, 0, 'B'), c = bear(t, 0, 'C'), o = bear(t, 1, 'Opp');
  a.counters = { '-1/-1': 2 }; b.counters = { '-1/-1': 1, '+1/+1': 1 }; o.counters = { '-1/-1': 1 };
  run(t, 'Remove a -1/-1 counter from each creature you control.');
  check('one counter is removed from each of my creatures', cnt(a, '-1/-1') === 1 && cnt(b, '-1/-1') === 0 && cnt(b) === 1 && cnt(c, '-1/-1') === 0);
  check("an opponent's creature is untouched", cnt(o, '-1/-1') === 1);
}
done();
