// Phase 15 batch 42 (agent A): graveyard returns of cards put there this turn, Mandate of Abaddon, Contest of Claws, Aerith, Betor, Bringer of the Last Gift, March of Progress ...
// Each wording is played through the real engine, with a negative case where it matters.
//   node tests/node/b227.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, cardMatchesFilter, locateCardInGame, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers, parseTriggeredAbilities } from '../../src/engine/triggers.js';
import { effectivePower, resolveCombat, cardHasKeyword } from '../../src/engine/combat.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherB152A } from '../../src/engine/effects-b152A.js';
import { resolveAmount } from '../../src/engine/effects.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b227-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, t.white && i === 0 ? 'Plains' : 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const PID = (t, i = 0) => t.P(i).playerId;
const run = (t, text, bindings = {}, name, who = 0) => { const r = comp(text, name); applyEffects(t.game, PID(t, who), r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings }); return r; };
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const inZone = (t, i, zone, c) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);
const CRE = (n, p = 2, tt = 2) => SC(n, 'Creature — Bear', '', { p, t: tt });
const hasKw = (card, kw) => (card.temporaryEffects || []).some(e => e.kind === 'keyword' && String(e.keyword).toLowerCase() === kw && e.enabled !== false);

const UTIL = { cardOption: (g, c) => ({ id: c.instanceId, label: definitionFor(g, c)?.name }) };
/** Gather the b152A graveyard requirement the way the engine would, answering with `picks` (and returning the options offered). */
function gather(t, r, picks, bindings = {}) {
  const seen = [];
  for (const q of r.requirements.filter(x => x.b152A)) gatherB152A(t.game, { player: t.P(0), sourceName: 'T' }, q, bindings, (k, fn) => { const o = fn(); seen.push(...o.options.map(x => x.id)); return picks(o); }, 'k', 'T', {}, UTIL, resolveAmount);
  return { seen, bindings };
}
const die = (t, c) => moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
const NOBODY = { sourceId: null };

section('Brought Back / Continue? / Samwise: cards put into your graveyard from the battlefield this turn');
{
  const BB = 'Choose up to two target permanent cards in your graveyard that were put there from the battlefield this turn. Return them to the battlefield tapped.';
  const r = comp(BB, 'Brought Back');
  check('Brought Back reads, one requirement, returns tapped', r.supported && r.requirements.length === 1 && r.effects[0].kind === 'b152A-return-chosen' && r.effects[0].tapped === true && r.effects[0].to === 'battlefield', JSON.stringify(r));
  const t = base();
  const a = mk(t, 0, 'battlefield', CRE('Died A')), b = mk(t, 0, 'battlefield', SC('Died Relic', 'Artifact', '')), c = mk(t, 0, 'battlefield', CRE('Died C'));
  const old = mk(t, 0, 'graveyard', CRE('Old Corpse'));   // was in the graveyard already: not "put there from the battlefield this turn"
  const hand = mk(t, 0, 'hand', CRE('Discarded'));
  die(t, a); die(t, b); die(t, c);
  moveCard(t.game, hand.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });   // discarded: from the hand
  const g = gather(t, r, o => [o.options[0].id, o.options[1].id, o.options[2].id].slice(0, o.max));
  check('only the three that died this turn are offered', g.seen.length === 3 && [a, b, c].every(x => g.seen.includes(x.instanceId)) && !g.seen.includes(old.instanceId) && !g.seen.includes(hand.instanceId), JSON.stringify(g.seen));
  applyEffects(t.game, PID(t), r.effects, { ...NOBODY, ...g.bindings, onEvent: e => queueTriggers(t.game, e) });
  const back = [a, b, c].filter(x => inZone(t, 0, 'battlefield', x));
  check('"up to two": two come back, tapped', back.length === 2 && back.every(x => x.tapped === true), `${back.length} back`);
  check('the old corpse and the discarded card stay', inZone(t, 0, 'graveyard', old) && inZone(t, 0, 'graveyard', hand));
  // nothing eligible: no choice, nothing happens
  const t2 = base(); mk(t2, 0, 'graveyard', CRE('Old Corpse'));
  const g2 = gather(t2, r, () => { throw new Error('asked'); });
  check('no eligible card: nothing is asked and nothing returns', g2.seen.length === 0); applyEffects(t2.game, PID(t2), r.effects, { ...NOBODY, ...g2.bindings });
  check('and the old card stays in the graveyard', t2.P(0).deck.graveyard.length === 1 && t2.P(0).deck.battlefield.length === 0);
  // a card that died last turn is not eligible this turn
  const t3 = base(); const d3 = mk(t3, 0, 'battlefield', CRE('Died Yesterday')); die(t3, d3); t3.game.turnNumber = (t3.game.turnNumber || 1) + 1;
  check('a card that died on an earlier turn is not offered', gather(t3, r, () => []).seen.length === 0);
  // an opponent's graveyard is not "your graveyard"
  const t4 = base(); const d4 = mk(t4, 1, 'battlefield', CRE('Their Corpse')); die(t4, d4);
  check("an opponent's dead creature is not offered", gather(t4, r, () => []).seen.length === 0);

  const CQ = 'Choose up to four target creature cards in your graveyard that were put there from the battlefield this turn. Return them to the battlefield.';
  const rc = comp(CQ, 'Continue?');
  check('Continue? reads: creature cards, up to four, untapped', rc.supported && rc.requirements[0].types === 'creature' && rc.requirements[0].max === 4 && !rc.effects[0].tapped);
  const t5 = base(); const cr = mk(t5, 0, 'battlefield', CRE('Bear')), rl = mk(t5, 0, 'battlefield', SC('Relic', 'Artifact', '')); die(t5, cr); die(t5, rl);
  const g5 = gather(t5, rc, o => o.options.map(x => x.id));
  check('only the creature card is offered', g5.seen.length === 1 && g5.seen[0] === cr.instanceId);
  applyEffects(t5.game, PID(t5), rc.effects, { ...NOBODY, ...g5.bindings, onEvent: e => queueTriggers(t5.game, e) });
  check('the creature returns untapped, the artifact stays', inZone(t5, 0, 'battlefield', cr) && !cr.tapped && inZone(t5, 0, 'graveyard', rl));

  const SW = 'Choose up to one target permanent card in your graveyard that was put there from the battlefield this turn. Return it to your hand. Then the Ring tempts you.';
  const rs = comp(SW, 'Samwise the Stouthearted');
  check('Samwise reads: to hand, then the Ring tempts you', rs.supported && rs.effects[0].to === 'hand' && rs.effects[1]?.kind === 'ring-tempts', JSON.stringify(rs.effects));
  const t6 = base(); const lost = mk(t6, 0, 'battlefield', SC('Lost Relic', 'Artifact', '')); die(t6, lost);
  const g6 = gather(t6, rs, o => [o.options[0].id]);
  applyEffects(t6.game, PID(t6), rs.effects, { ...NOBODY, ...g6.bindings, onEvent: e => queueTriggers(t6.game, e) });
  check('the permanent card goes to hand', inZone(t6, 0, 'hand', lost));
  // chosen card left the graveyard before resolution: nothing is moved
  const t7 = base(); const x7 = mk(t7, 0, 'battlefield', CRE('Quick')); die(t7, x7);
  const g7 = gather(t7, rs, o => [o.options[0].id]);
  moveCard(t7.game, x7.instanceId, 'exile', {});
  applyEffects(t7.game, PID(t7), rs.effects, { ...NOBODY, ...g7.bindings });
  check('a target that left the graveyard stays where it went', inZone(t7, 0, 'exile', x7) && !inZone(t7, 0, 'hand', x7));
  check('"choose target" without "up to" is left to the older readers (not this one)', !/b152A/.test(JSON.stringify(comp('Choose target creature card in your graveyard that was put there from the battlefield this turn. Return it to the battlefield.').effects)));
}

section("Marshal's Anthem: up to X creature cards, X = times kicked");
{
  const txt = 'Return up to X target creature cards from your graveyard to the battlefield, where X is the number of times this enchantment was kicked.';
  const r = comp(txt, "Marshal's Anthem");
  check('reads with a counted maximum', r.supported && r.requirements[0].maxExpr?.kind === 'b101-kicked', JSON.stringify(r));
  const t = base(); const src = mk(t, 0, 'battlefield', SC("Marshal's Anthem", 'Enchantment', '')); src.kickCount = 2;
  const dead = [1, 2, 3].map(i => mk(t, 0, 'graveyard', CRE(`Dead ${i}`)));
  let max = null;
  const g = gather(t, r, o => { max = o.max; return o.options.map(x => x.id).slice(0, o.max); }, { sourceId: src.instanceId });
  check('kicked twice: at most two cards may be chosen', max === 2, `max ${max}`);
  applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId, ...g.bindings });
  check('two return, the third stays', dead.filter(c => inZone(t, 0, 'battlefield', c)).length === 2 && dead.filter(c => inZone(t, 0, 'graveyard', c)).length === 1);
  const t2 = base(); const s2 = mk(t2, 0, 'battlefield', SC("Marshal's Anthem", 'Enchantment', '')); mk(t2, 0, 'graveyard', CRE('Dead'));
  const g2 = gather(t2, r, () => { throw new Error('asked'); }, { sourceId: s2.instanceId });
  check('not kicked: nothing to choose, nothing returns', g2.seen.length === 0 && t2.P(0).deck.graveyard.length === 1);
}

section('Mandate of Abaddon: destroy all creatures with power less than the chosen creature');
{
  const txt = "Choose target creature you control. Destroy all creatures with power less than that creature's power.";
  const r = comp(txt, 'Mandate of Abaddon');
  check('reads: one target, one effect', r.supported && r.requirements.length === 1 && r.effects.length === 1 && r.effects[0].kind === 'b152A-destroy-power-less', JSON.stringify(r));
  const t = base();
  const big = mk(t, 0, 'battlefield', CRE('Big', 4, 4)), eq = mk(t, 1, 'battlefield', CRE('Equal', 4, 1)), small = mk(t, 1, 'battlefield', CRE('Small', 3, 9)), mine = mk(t, 0, 'battlefield', CRE('My Small', 1, 1));
  const wall = mk(t, 1, 'battlefield', SC('Zero', 'Artifact Creature — Wall', '', { p: 0, t: 5 })), big2 = mk(t, 1, 'battlefield', CRE('Bigger', 5, 5)), relic = mk(t, 1, 'battlefield', SC('Relic', 'Artifact', ''));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: big.instanceId, onEvent: e => queueTriggers(t.game, e) });
  const gone = x => !t.game.players.some(p => p.deck.battlefield.some(c => c.instanceId === x.instanceId));
  check('power 3, 1 and 0 die (mine too)', gone(small) && gone(mine) && gone(wall));
  check('the chosen creature, equal power and bigger power live; a non-creature lives', !gone(big) && !gone(eq) && !gone(big2) && !gone(relic));
  const t2 = base(); const bigC = mk(t2, 0, 'battlefield', CRE('Big', 4, 4)), guy = mk(t2, 1, 'battlefield', CRE('Guy', 1, 1));
  moveCard(t2.game, bigC.instanceId, 'graveyard', {});
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: null, target0: bigC.instanceId });
  check('the chosen creature gone before resolution: nothing is destroyed', inZone(t2, 1, 'battlefield', guy));
  check('a different power wording stays unread by this reader', !/b152A/.test(JSON.stringify(comp("Choose target creature you control. Destroy all creatures with toughness less than that creature's power.").effects)));
}

section('Contest of Claws: discover X for the excess damage');
{
  const txt = 'Target creature you control deals damage equal to its power to another target creature. If excess damage was dealt this way, discover X, where X is that excess damage.';
  const r = comp(txt, 'Contest of Claws');
  check('reads: two targets, damage, condition, discover', r.supported && r.requirements.length === 2 && r.effects.map(e => e.kind).join() === 'damage-from-selected-creature,condition,b123B-discover', JSON.stringify(r.effects));
  for (const [toughness, power, expect] of [[2, 5, 3], [5, 5, 0], [6, 5, 0]]) {
    const t = base(); const mine = mk(t, 0, 'battlefield', CRE('Brute', power, power)), foe = mk(t, 1, 'battlefield', CRE('Foe', 1, toughness));
    const specials = [];
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: mine.instanceId, target1: foe.instanceId, onEvent: e => { if (e.type === 'special-request') specials.push(e); queueTriggers(t.game, e); } });
    check(`${power} power into toughness ${toughness}: ${expect ? `discover ${expect}` : 'no discover'}`, expect ? specials.length === 1 && specials[0].special === 'discover' && specials[0].amount === expect : specials.length === 0, JSON.stringify(specials.map(s => s.amount)));
  }
}

section('Aerith: the better return when 7 or more life was gained');
{
  const txt = 'Return target creature card from your graveyard to your hand. If you gained 7 or more life this turn, return that card to the battlefield instead.';
  const r = comp(txt, 'Aerith, Last Ancient');
  check('reads: target, two conditions, two returns', r.supported && r.requirements.length === 1 && r.effects.length === 4, JSON.stringify(r.effects));
  for (const [life, where] of [[0, 'hand'], [3, 'hand'], [6, 'hand'], [7, 'battlefield'], [9, 'battlefield']]) {
    const t = base(); const dead = mk(t, 0, 'graveyard', CRE('Fallen'));
    if (life) run(t, `You gain ${life} life.`);
    applyEffects(t.game, PID(t), r.effects, { sourceId: null, grave0: dead.instanceId, onEvent: e => queueTriggers(t.game, e) });
    check(`gained ${life}: the card goes to the ${where}`, inZone(t, 0, where, dead) && (where === 'hand' ? !inZone(t, 0, 'battlefield', dead) : !inZone(t, 0, 'hand', dead)), `${where}`);
  }
  const full = 'If you gained life this turn, ' + txt[0].toLowerCase() + txt.slice(1);
  const rf = comp(full, 'Aerith, Last Ancient');
  check('with the intervening "if you gained life this turn" it still reads whole', rf.supported && rf.requirements.length === 1 && rf.effects.length === 5, JSON.stringify(rf.effects));
  for (const [life, where] of [[0, 'graveyard'], [2, 'hand'], [8, 'battlefield']]) {
    const t = base(); const dead = mk(t, 0, 'graveyard', CRE('Fallen'));
    if (life) run(t, `You gain ${life} life.`);
    applyEffects(t.game, PID(t), rf.effects, { sourceId: null, grave0: dead.instanceId, onEvent: e => queueTriggers(t.game, e) });
    check(`end step, gained ${life}: the card ends in the ${where}`, inZone(t, 0, where, dead), where);
  }
}

section('Betor: counters for life gained, a return limited by life lost');
{
  const txt = 'Put a number of +1/+1 counters on up to one other target creature you control equal to the amount of life you gained this turn. Return up to one target creature card with mana value less than or equal to the amount of life you lost this turn from your graveyard to the battlefield.';
  const r = comp(txt, 'Betor, Ancestor\'s Voice');
  check('reads: two optional targets', r.supported && r.requirements.length === 2 && r.requirements.every(q => q.optional) && r.requirements[1].xExpr?.kind === 'b152A-life-lost', JSON.stringify(r.requirements));
  const mkd = (t, n, cmc) => { const c = mk(t, 0, 'graveyard', SC(n, 'Creature — Bear', '', { p: 1, t: 1 })); t.game.cardDefinitions[c.definitionId].manaValue = cmc; t.game.cardDefinitions[c.definitionId].cmc = cmc; return c; };
  const t = base(); const betor = mk(t, 0, 'battlefield', CRE('Betor')), pal = mk(t, 0, 'battlefield', CRE('Pal'));
  run(t, 'You gain 4 life.'); run(t, 'You lose 3 life.');
  const lost = resolveAmount(t.game, PID(t), { kind: 'b152A-life-lost' }, {});
  check('life lost this turn counts (3)', lost === 3, `${lost}`);
  const cheap = mkd(t, 'Cheap', 3), dear = mkd(t, 'Dear', 4);
  applyEffects(t.game, PID(t), r.effects, { sourceId: betor.instanceId, target0: pal.instanceId, b152Agy: cheap.instanceId, onEvent: e => queueTriggers(t.game, e) });
  check('four +1/+1 counters on the other creature', pal.counters?.['+1/+1'] === 4 && !betor.counters?.['+1/+1'], JSON.stringify(pal.counters));
  check('the mana value 3 creature card returns, the 4 does not', inZone(t, 0, 'battlefield', cheap) && inZone(t, 0, 'graveyard', dear));
  // nothing chosen: nothing happens
  const t2 = base(); const b2 = mk(t2, 0, 'battlefield', CRE('Betor')); const d2 = mkd(t2, 'Dead', 0); run(t2, 'You gain 2 life.');
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: b2.instanceId, target0: null, b152Agy: null });
  check('both targets left out: nothing happens', inZone(t2, 0, 'graveyard', d2) && !b2.counters?.['+1/+1']);
  // no life lost: only mana value 0 would be allowed
  const t3 = base(); const none = resolveAmount(t3.game, PID(t3), { kind: 'b152A-life-lost' }, {});
  check('no life lost: 0', none === 0);
}

section('Bringer of the Last Gift: sacrifice all other creatures, then return what was already there');
{
  const txt = "If you cast it, each player sacrifices all other creatures they control. Then each player returns all creature cards from their graveyard that weren't put there this way to the battlefield.";
  const r = comp(txt, 'Bringer of the Last Gift');
  check('reads: cast condition, one effect', r.supported && r.effects[0].test === 'source-cast' && r.effects[1].kind === 'b152A-sac-others-return', JSON.stringify(r.effects));
  const t = base(); const bringer = mk(t, 0, 'battlefield', CRE('Bringer', 8, 8)); bringer.castFromHand = true;
  const m1 = mk(t, 0, 'battlefield', CRE('Mine 1')), o1 = mk(t, 1, 'battlefield', CRE('Theirs 1')), relic = mk(t, 1, 'battlefield', SC('Relic', 'Artifact', ''));
  const myOld = mk(t, 0, 'graveyard', CRE('My Old')), theirOld = mk(t, 1, 'graveyard', CRE('Their Old')), spell = mk(t, 0, 'graveyard', SC('Old Spell', 'Instant', ''));
  const r2 = comp('Each player sacrifices all other creatures they control. Then each player returns all creature cards from their graveyard that weren\'t put there this way to the battlefield.', 'Bringer');
  applyEffects(t.game, PID(t), r2.effects, { sourceId: bringer.instanceId, onEvent: e => queueTriggers(t.game, e) });
  check('every other creature was sacrificed (they stay in the graveyards)', inZone(t, 0, 'graveyard', m1) && inZone(t, 1, 'graveyard', o1));
  check('the Bringer and the artifact stay', inZone(t, 0, 'battlefield', bringer) && inZone(t, 1, 'battlefield', relic));
  check('creature cards that were already there return, each under its owner', inZone(t, 0, 'battlefield', myOld) && inZone(t, 1, 'battlefield', theirOld));
  check('a noncreature card stays in the graveyard', inZone(t, 0, 'graveyard', spell));
  // a token sacrificed disappears; nothing weird
  const t3 = base(); const b3 = mk(t3, 0, 'battlefield', CRE('Bringer', 8, 8)); const tok = run(t3, 'Create a 1/1 white Soldier creature token.');
  applyEffects(t3.game, PID(t3), r2.effects, { sourceId: b3.instanceId, onEvent: e => queueTriggers(t3.game, e) });
  check('a token is sacrificed and does not come back', t3.P(0).deck.battlefield.length === 1 && t3.P(0).deck.graveyard.length === 0);
  check('"if you cast it" is left out when the wording has none', comp(txt.replace('If you cast it, each', 'Each')).effects.length === 1);
}

section('March of Progress: a copy of the artifact creature (and its overload: of each)');
{
  const txt = 'Choose target artifact creature you control. For each creature chosen this way, create a token that\'s a copy of it.';
  const r = comp(txt, 'March of Progress');
  check('reads: one target, a copy token', r.supported && r.requirements.length === 1 && r.effects[0].kind === 'copy-token', JSON.stringify(r));
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 3, t: 3 })), h = mk(t, 0, 'battlefield', SC('Gizmo', 'Artifact Creature — Construct', '', { p: 1, t: 1 })), bear = mk(t, 0, 'battlefield', CRE('Bear')), foe = mk(t, 1, 'battlefield', SC('Foe Golem', 'Artifact Creature — Golem', '', { p: 2, t: 2 }));
  const n0 = t.P(0).deck.battlefield.length;
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, target0: g.instanceId, onEvent: e => queueTriggers(t.game, e) });
  const toks = t.P(0).deck.battlefield.filter(c => c.isToken || c.token);
  check('one token copy of the Golem, only', t.P(0).deck.battlefield.length === n0 + 1 && toks.length === 1 && definitionFor(t.game, toks[0]).name === 'Golem', `${toks.length}`);
  const ro = comp(txt.replace('target', 'each'), 'March of Progress');
  check('the overloaded text reads', ro.supported && ro.requirements.length === 0 && ro.effects[0].kind === 'b152A-copy-each', JSON.stringify(ro));
  const t2 = base(); const a = mk(t2, 0, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 3, t: 3 })), b = mk(t2, 0, 'battlefield', SC('Gizmo', 'Artifact Creature — Construct', '', { p: 1, t: 1 })), bear2 = mk(t2, 0, 'battlefield', CRE('Bear')), foe2 = mk(t2, 1, 'battlefield', SC('Foe Golem', 'Artifact Creature — Golem', '', { p: 2, t: 2 }));
  applyEffects(t2.game, PID(t2), ro.effects, { sourceId: null, onEvent: e => queueTriggers(t2.game, e) });
  const names = t2.P(0).deck.battlefield.filter(c => c.isToken || c.token).map(c => definitionFor(t2.game, c).name).sort();
  check('overloaded: a copy of each of my artifact creatures, none of the Bear or the opponent\'s', names.join() === 'Gizmo,Golem' && t2.P(1).deck.battlefield.length === 1, names.join());
}

section('Omo, Queen of Vesuva: an everything counter on each of up to one land and up to one creature');
{
  const r = comp('Put an everything counter on each of up to one target land and up to one target creature.', 'Omo');
  check('reads: two optional targets, two counters', r.supported && r.requirements.length === 2 && r.effects.length === 2 && r.effects.every(e => e.counter === 'everything' && e.optional));
  const t = base(); const land = mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp', '')), cr = mk(t, 0, 'battlefield', CRE('Bear'));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: land.instanceId, [r.requirements[1].bind]: cr.instanceId });
  check('both get a counter', land.counters?.everything === 1 && cr.counters?.everything === 1);
  const t2 = base(); const l2 = mk(t2, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp', '')), c2 = mk(t2, 0, 'battlefield', CRE('Bear'));
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: null, [r.requirements[0].bind]: null, [r.requirements[1].bind]: c2.instanceId });
  check('land left out: only the creature gets one', !l2.counters?.everything && c2.counters?.everything === 1);
}

section('Ashling, the Limitless: the token copy (not the original) gains haste and is sacrificed unless {W}{U}{B}{R}{G} is paid');
{
  const txt = "Create a token that's a copy of it. The token gains haste until end of turn. At the beginning of your next end step, sacrifice it unless you pay {W}{U}{B}{R}{G}.";
  const r = comp(txt, 'Ashling, the Limitless');
  check('reads: copy, haste to the recent token, delayed sacrifice of the recent token', r.supported && r.effects.map(e => e.kind).join() === 'copy-of,grant-keyword-recent,delay' && r.effects[2].effects[1].kind === 'sacrifice-ids' && r.effects[2].effects[1].fromBind === '__recent', JSON.stringify(r.effects));
  const t = base(); const ash = mk(t, 0, 'battlefield', SC('Ashling', 'Legendary Creature — Elemental', '', { p: 3, t: 3 })), el = mk(t, 0, 'battlefield', SC('Fire Elemental', 'Creature — Elemental', '', { p: 2, t: 2 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: ash.instanceId, eventCard: el.instanceId, onEvent: e => queueTriggers(t.game, e) });
  const tok = t.P(0).deck.battlefield.find(c => (c.isToken || c.token) && definitionFor(t.game, c).name === 'Fire Elemental');
  check('a token copy exists', !!tok);
  check('the token has haste; the original does not', tok && hasKw(tok, 'haste') && !hasKw(el, 'haste') && !hasKw(ash, 'haste'), JSON.stringify(tok?.temporaryEffects));
  const dt = (t.game.delayedTriggers || []).at(-1);
  check('the delayed sacrifice names the token, not Ashling or the original', dt && JSON.stringify(dt).includes(tok.instanceId) && !JSON.stringify(dt.effects || dt).includes(ash.instanceId), JSON.stringify(dt).slice(0, 300));
}
done();
