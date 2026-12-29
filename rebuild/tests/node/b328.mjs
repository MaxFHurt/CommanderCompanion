// Card rules batch 74 (agent C): each new wording played through the real game (effects-b184C.js).
//   node tests/node/b328.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(328);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b328-def-${++uid}`;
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
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p: String(p), t: String(tough), ...x }));
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const has = (list, c) => list.some(x => x.instanceId === c.instanceId);
const named = (t, i, n) => bf(t, i).filter(c => definitionFor(t.game, c)?.name === n);
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const top = (t, i, cards) => { const l = lib(t, i); return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); return c; }).reverse(); };
const BEAR = (n = 'Cub', x = {}) => SC(n, 'Creature — Bear', '', { p: '2', t: '2', ...x });
let asked = [];
/** Resolve everything on the stack and waiting triggers, answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined) {
  asked = [];
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) { asked.push(d); const v = pick(d); t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' });
  }
}
const fire = (t, event, pick) => { queueTriggers(t.game, event); settle(t, pick); };
const die = (t, c, pick) => { moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); settle(t, pick); };
const activate = (t, c, match, pick) => {
  const row = abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
  if (!row) return { ok: false, error: 'no ability' };
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0));
  if (r.ok) settle(t, pick);
  return r;
};
const spell = (t, name, type, text, pick, cost = '{0}') => {
  const c = mk(t, 0, 'hand', SC(name, type, text, { cost }));
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick);
  return { c, r };
};
const main = t => { t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main'; };

section('Egon, God of Death');
{
  const TEXT = "Deathtouch\nAt the beginning of your upkeep, exile two cards from your graveyard. If you can't, sacrifice Egon and draw a card.";
  const run = n => {
    const t = base(); const e = creature(t, 0, 'Egon, God of Death', 6, 6, 'Legendary Creature — God', { text: TEXT });
    for (let i = 0; i < n; i++) mk(t, 0, 'graveyard', BEAR());
    const h = hand(t);
    fire(t, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
    return { t, e, h };
  };
  const a = run(3);
  check('three cards: two exiled, Egon stays, no draw', has(bf(a.t, 0), a.e) && gy(a.t).length === 1 && a.t.P(0).deck.exile.length === 2 && hand(a.t) === a.h, `${gy(a.t).length} ${hand(a.t)}`);
  const b = run(1);
  check('one card: sacrificed and a card drawn', !has(bf(b.t, 0), b.e) && hand(b.t) === b.h + 1 && b.t.P(0).deck.exile.length === 0, `${hand(b.t)}`);
}

section("Fang, Roku's Companion");
{
  const t = base(); const f = creature(t, 0, "Fang, Roku's Companion", 4, 4, 'Legendary Creature — Dragon', { text: "Flying\nWhen Fang dies, if he wasn't a Spirit, return this card to the battlefield under your control. He's a Spirit in addition to his other types." });
  die(t, f);
  const back = bf(t, 0).find(c => c.instanceId === f.instanceId);
  check('returns once as a Spirit', !!back && (back.temporaryEffects || []).some(e => e.kind === 'animate' && e.subtypes.includes('Spirit')), JSON.stringify(back?.temporaryEffects));
  if (back) die(t, back);
  check('a Spirit stays dead', !has(bf(t, 0), f) && has(gy(t), f));
}

section('Sorin, Solemn Visitor');
{
  const t = base(); main(t);
  const s = mk(t, 0, 'battlefield', SC('Sorin, Solemn Visitor', 'Legendary Planeswalker — Sorin', '+1: Until your next turn, creatures you control get +1/+0 and gain lifelink.\n−2: Create a 2/2 black Vampire creature token with flying.\n−6: You get an emblem with "At the beginning of each opponent\'s upkeep, that player sacrifices a creature of their choice."', { loyalty: '4' }));
  s.counters = { loyalty: 6 };
  const r = activate(t, s, /emblem/);
  const a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), mine = creature(t, 0, 'Mine');
  check('emblem made', r.ok && (t.P(0).emblems || []).length === 1, r.error);
  fire(t, { type: 'upkeep', playerId: t.P(1).playerId, controllerId: t.P(1).playerId }, d => (d.options?.some(o => o.id === b.instanceId) ? (d.kind === 'choose-many' ? [b.instanceId] : b.instanceId) : undefined));
  check("opponent's upkeep: they sacrifice one they choose", has(bf(t, 1), a) && !has(bf(t, 1), b) && has(bf(t, 0), mine), `${bf(t, 1).length}`);
  fire(t, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  check('not on your own upkeep', has(bf(t, 0), mine) && has(bf(t, 1), a));
}

section('Turn Inside Out');
{
  const t = base(); main(t); const c = creature(t, 0, 'Cub');
  const [m, n] = top(t, 0, [BEAR('Hidden'), SC('Rock', 'Artifact')]);
  const { r } = spell(t, 'Turn Inside Out', 'Instant', 'Target creature gets +3/+0 until end of turn. When it dies this turn, manifest dread.', d => (d.options?.some(o => o.id === c.instanceId) ? c.instanceId : undefined));
  check('pumped, nothing manifested yet', r.ok && effectivePower(c, definitionFor(t.game, c), t.game) === 5 && bf(t, 0).length === 1, r.error);
  die(t, c, d => (d.options?.some(o => o.id === m.instanceId) ? m.instanceId : undefined));
  check('when it dies: one of the top two is manifested, the other to the graveyard', has(bf(t, 0), m) && has(gy(t), n), `${bf(t, 0).length} ${gy(t).length}`);
}

section('Ever After');
{
  const t = base(); main(t); const a = mk(t, 0, 'graveyard', BEAR('A', { colors: ['G'] })), b = mk(t, 0, 'graveyard', BEAR('B'));
  const { c, r } = spell(t, 'Ever After', 'Sorcery', "Return up to two target creature cards from your graveyard to the battlefield. Each of those creatures is a black Zombie in addition to its other colors and types. Put Ever After on the bottom of its owner's library.");
  const x = bf(t, 0).find(q => q.instanceId === a.instanceId);
  check('both return as Zombies, the spell goes to the bottom of the library', r.ok && has(bf(t, 0), a) && has(bf(t, 0), b) && (x.temporaryEffects || []).some(e => e.subtypes?.includes('Zombie')) && lib(t).at(-1)?.instanceId === c.instanceId, `${r.error} ${bf(t, 0).length} ${gy(t).length}`);
}

section('Smoldering Egg');
{
  const TEXT = 'Defender\nWhenever you cast an instant or sorcery spell, put a number of ember counters on this creature equal to the amount of mana spent to cast that spell. Then if this creature has seven or more ember counters on it, remove them and transform this creature.';
  const t = base(); const egg = mk(t, 0, 'battlefield', DFC('Smoldering Egg', 'Creature — Dragon Egg', TEXT, 'Ashmouth Dragon', 'Creature — Dragon', 'Flying', { p: '0', t: '4', bp: '4', bt: '4' }));
  const cast = n => fire(t, { type: 'spell-cast', controllerId: t.P(0).playerId, playerId: t.P(0).playerId, sourceId: 'x', typeLine: 'Instant', manaSpent: n });
  cast(3);
  check('3 mana spent: 3 ember counters', egg.counters?.ember === 3, JSON.stringify(egg.counters));
  cast(4);
  check('seven: counters removed and it transforms', !egg.counters?.ember && definitionFor(t.game, egg).name === 'Ashmouth Dragon', JSON.stringify(egg));
}

section('Sly Instigator');
{
  const t = base(); main(t); const s = creature(t, 0, 'Sly Instigator', 2, 4, 'Creature — Human Wizard', { text: "{U}, {T}: Until your next turn, target creature an opponent controls can't be blocked. Goad that creature." });
  const v = creature(t, 1, 'Victim'); t.give(0, 'Island', 'battlefield');
  const r = activate(t, s, /Goad/);
  check('unblockable and goaded', r.ok && (v.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'cant-be-blocked' && /turn-start/.test(e.expires)) && /goad/i.test(JSON.stringify(v)), `${r.error} ${JSON.stringify(v)}`);
}

section('Dakkon, Shadow Slayer');
{
  const t = base(); main(t);
  const d = mk(t, 0, 'battlefield', SC('Dakkon, Shadow Slayer', 'Legendary Planeswalker — Dakkon', 'Dakkon enters with a number of loyalty counters on him equal to the number of lands you control.\n+1: Surveil 2.\n−3: Exile target creature.\n−6: You may put an artifact card from your hand or graveyard onto the battlefield.'));
  d.counters = { loyalty: 6 };
  const a = mk(t, 0, 'graveyard', SC('Relic', 'Artifact')); mk(t, 0, 'graveyard', BEAR('NotArtifact'));
  const r = activate(t, d, /artifact card/);
  check('an artifact card from the graveyard enters', r.ok && has(bf(t, 0), a) && gy(t).filter(c => definitionFor(t.game, c).name === 'NotArtifact').length === 1, r.error);
  const t2 = base(); main(t2); for (let i = 0; i < 3; i++) mk(t2, 0, 'battlefield', SC(`Land${i}`, 'Land'));
  const c = mk(t2, 0, 'hand', SC('Dakkon, Shadow Slayer', 'Legendary Planeswalker — Dakkon', 'Dakkon enters with a number of loyalty counters on him equal to the number of lands you control.\n+1: Surveil 2.', { cost: '{0}' }));
  const p = t2.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t2.as(0)); if (p.ok) settle(t2);
  const on = bf(t2, 0).find(x => x.instanceId === c.instanceId);
  check('enters with loyalty equal to your lands', on?.counters?.loyalty === 3, `${p.error} ${JSON.stringify(on?.counters)}`);
}

section('Alrund, God of the Cosmos');
{
  const t = base(); mk(t, 0, 'battlefield', SC('Alrund', 'Legendary Creature — God', 'At the beginning of your end step, choose a card type, then reveal the top two cards of your library. Put all cards of the chosen type revealed this way into your hand and the rest on the bottom of your library in any order.', { p: '1', t: '1' }));
  const [a, b] = top(t, 0, [BEAR('Seen'), SC('Rock', 'Artifact')]);
  fire(t, { type: 'end-step', playerId: t.P(0).playerId, controllerId: t.P(0).playerId }, d => d.options?.find(o => o.id === 'Creature' || o.label === 'Creature')?.id);
  check('the chosen type to hand, the other to the bottom', t.P(0).deck.hand.some(c => c.instanceId === a.instanceId) && lib(t).at(-1).instanceId === b.instanceId, `${hand(t)} ${JSON.stringify(asked.map(x => x.kind))}`);
}

{
  const t = base(); const a = creature(t, 0, 'Alrund', 1, 1, 'Legendary Creature — God', { text: 'Alrund gets +1/+1 for each card in your hand and each foretold card you own in exile.' });
  const f = mk(t, 0, 'exile', BEAR()); f.foretold = true; mk(t, 0, 'exile', BEAR()); mk(t, 0, 'hand', BEAR()); mk(t, 0, 'hand', BEAR());
  check('Alrund: +1/+1 per card in hand and foretold card', effectivePower(a, definitionFor(t.game, a), t.game) === 4 && effectiveToughness(a, definitionFor(t.game, a), t.game) === 4, `${effectivePower(a, definitionFor(t.game, a), t.game)}`);
}

section('Leonardo da Vinci');
{
  const t = base(); main(t);
  const l = creature(t, 0, 'Leonardo da Vinci', 3, 3, 'Legendary Creature — Human Artificer', { text: "{3}{U}{U}: Until end of turn, Thopters you control have base power and toughness X/X, where X is the number of cards in your hand.\n{2}{U}, {T}: Draw a card, then discard a card. If the discarded card was an artifact card, exile it from your graveyard. If you do, create a token that's a copy of it, except it's a 0/2 Thopter artifact creature with flying in addition to its other types." });
  for (let i = 0; i < 8; i++) t.give(0, 'Island', 'battlefield');
  const relic = mk(t, 0, 'hand', SC('Relic', 'Artifact'));
  const r = activate(t, l, /Draw a card/, d => (d.options?.some(o => o.id === relic.instanceId) ? [relic.instanceId] : undefined));
  const tok = bf(t, 0).find(c => c.token && definitionFor(t.game, c).name === 'Relic');
  check('loot an artifact: exiled, a 0/2 flying Thopter copy', r.ok && !!tok && has(t.P(0).deck.exile, relic) && effectiveToughness(tok, definitionFor(t.game, tok), t.game) === 2 && cardHasKeyword(tok, definitionFor(t.game, tok), 'Flying', t.game), `${r.error} ${!!tok}`);
  const bear = creature(t, 0, 'NotThopter');
  const r2 = activate(t, l, /base power/);
  const h = hand(t);
  check('Thopters are X/X (cards in hand); others not', r2.ok && !!tok && effectivePower(tok, definitionFor(t.game, tok), t.game) === h && effectiveToughness(tok, definitionFor(t.game, tok), t.game) === h && effectivePower(bear, definitionFor(t.game, bear), t.game) === 2, `${r2.error} hand=${h}`);
}

section('Living Laser');
{
  const TEXT = "Haste\nWhenever Living Laser attacks, for each card you've discarded this turn, create a token that's a copy of Living Laser, except the token isn't legendary. The tokens enter tapped and attacking. Exile the tokens at the beginning of the next end step.";
  const run = n => {
    const t = base(); const l = creature(t, 0, 'Living Laser', 4, 4, 'Legendary Creature — Elemental Villain', { text: TEXT });
    for (let i = 0; i < n; i++) queueTriggers(t.game, { type: 'discard', playerId: t.P(0).playerId, sourceId: `d${i}` });
    t.game.phase = 'declare-attackers'; t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: l.instanceId, defenderId: t.P(1).playerId }], defenders: [t.P(1).playerId], blocks: {} };
    fire(t, { type: 'attacks', sourceId: l.instanceId, controllerId: t.P(0).playerId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId });
    return { t, l };
  };
  const { t } = run(2);
  const toks = bf(t, 0).filter(c => c.token);
  check('two discards: two tapped, attacking, nonlegendary copies', toks.length === 2 && toks.every(c => c.tapped && c.attacking === t.P(1).playerId && !/Legendary/.test(definitionFor(t.game, c).typeLine)), `${toks.length}`);
  fire(t, { type: 'end-step', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  check('exiled at the next end step', bf(t, 0).filter(c => c.token).length === 0);
  check('no discards, no tokens', bf(run(0).t, 0).filter(c => c.token).length === 0);
}

section('Way of the Mind Sculptor');
{
  const t = base(); main(t);
  mk(t, 0, 'battlefield', SC('Way of the Mind Sculptor', 'Legendary Enchantment', 'Whenever you activate a loyalty ability, if you removed two or more loyalty counters to activate it, draw a card.'));
  const w = mk(t, 0, 'battlefield', SC('Walker', 'Legendary Planeswalker — Jace', '+1: You gain 1 life.\n−1: You gain 1 life.\n−2: You gain 1 life.', { loyalty: '5' })); w.counters = { loyalty: 5 };
  let h = hand(t); const a = activate(t, w, /^\+1/);
  check('+1: no card', a.ok && hand(t) === h, a.error);
  w.loyaltyUsedTurn = 0; activate(t, w, /^[−-]1/);
  check('−1: no card', hand(t) === h);
  w.loyaltyUsedTurn = 0; activate(t, w, /^[−-]2/);
  check('−2: draws', hand(t) === h + 1, `${h} -> ${hand(t)}`);
}

section('Sidequest: Play Blitzball');
{
  const TEXT = 'At the beginning of combat on your turn, target creature you control gets +2/+0 until end of turn.\nAt the end of combat on your turn, if a player was dealt 6 or more combat damage this turn, transform this enchantment, then attach it to a creature you control.';
  const run = n => {
    const t = base(); const q = mk(t, 0, 'battlefield', DFC('Sidequest: Play Blitzball', 'Enchantment', TEXT, 'World Champion, Celestial Weapon', 'Legendary Artifact — Equipment', 'Double Overdrive — Equipped creature gets +2/+0 and has double strike.\nEquip {3}')); const c = creature(t, 0, 'Cub');
    queueTriggers(t.game, { type: 'combat-damage-player', playerId: t.P(1).playerId, sourceId: c.instanceId, controllerId: t.P(0).playerId, amount: n });
    settle(t);
    fire(t, { type: 'end-combat', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
    return { t, q, c };
  };
  const a = run(6);
  check('6 combat damage: transforms and attaches', a.q.attachedTo === a.c.instanceId && definitionFor(a.t.game, a.q).name === 'World Champion, Celestial Weapon', JSON.stringify(a.q));
  const b = run(5);
  check('5: nothing', !b.q.attachedTo && definitionFor(b.t.game, b.q).name !== 'World Champion, Celestial Weapon');
}

section('Guildsworn Prowler');
{
  const TEXT = "Deathtouch\nWhen this creature dies, if it wasn't blocking, draw a card.";
  const t = base(); const a = creature(t, 0, 'Guildsworn Prowler', 2, 1, 'Creature — Tiefling Rogue', { text: TEXT }); let h = hand(t); die(t, a);
  check('not blocking: draws', hand(t) === h + 1);
  const b = creature(t, 0, 'Guildsworn Prowler', 2, 1, 'Creature — Tiefling Rogue', { text: TEXT });
  t.game.combatState = { attackers: [{ instanceId: 'atk', playerId: t.P(1).playerId, defenderId: t.P(0).playerId }], blocks: { [t.P(0).playerId]: { assignments: [{ attackerId: 'atk', blockerId: b.instanceId }] } } };
  h = hand(t); die(t, b);
  check('blocking: no card', hand(t) === h);
}

section('Insatiable Frugivore');
{
  const TEXT = 'When this creature enters, create a Food token, then you may exile three cards from your graveyard. If you do, repeat this process.\n{3}{B}, Sacrifice X Foods: Creatures you control get +X/+0 and gain menace until end of turn.';
  const run = (n, yes) => {
    const t = base(); const c = creature(t, 0, 'Insatiable Frugivore', 2, 4, 'Creature — Rat Berserker', { text: TEXT });
    for (let i = 0; i < n; i++) mk(t, 0, 'graveyard', BEAR());
    fire(t, { type: 'enters-battlefield', sourceId: c.instanceId, controllerId: t.P(0).playerId, typeLine: 'Creature' }, d => (d.kind === 'confirm' ? yes : undefined));
    return { t, c };
  };
  const a = run(7, true);
  check('7 cards, yes: two repeats, three Foods, 6 cards exiled', named(a.t, 0, 'Food').length === 3 && gy(a.t).length === 1, `${named(a.t, 0, 'Food').length} ${gy(a.t).length}`);
  const b = run(7, false);
  check('declined: one Food', named(b.t, 0, 'Food').length === 1 && gy(b.t).length === 7);
}

{
  const t = base(); main(t); const c = creature(t, 0, 'Insatiable Frugivore', 2, 4, 'Creature — Rat Berserker', { text: '{3}, Sacrifice X Foods: Creatures you control get +X/+0 and gain menace until end of turn.' });
  for (let i = 0; i < 3; i++) t.give(0, 'Island', 'battlefield');
  for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', SC('Food', 'Token Artifact — Food'));
  const r = activate(t, c, /menace/, d => (d.kind === 'number' ? 2 : undefined));
  check('the other ability really sacrifices X Foods', r.ok && named(t, 0, 'Food').length === 1 && effectivePower(c, definitionFor(t.game, c), t.game) === 4, `${r.error} ${named(t, 0, 'Food').length}`);
}

section('Ashiok, Nightmare Weaver');
{
  const TEXT = "+2: Exile the top three cards of target opponent's library.\n−X: Put a creature card with mana value X exiled with Ashiok onto the battlefield under your control. That creature is a Nightmare in addition to its other types.\n−10: Exile all cards from all opponents' hands and graveyards.";
  const t = base(); main(t);
  const a = mk(t, 0, 'battlefield', SC('Ashiok, Nightmare Weaver', 'Legendary Planeswalker — Ashiok', TEXT, { loyalty: '3' })); a.counters = { loyalty: 3 };
  const [x] = top(t, 1, [BEAR('Stolen', { cmc: 5 }), BEAR('Small', { cmc: 1 }), SC('Rock', 'Artifact')]);
  const r = activate(t, a, /top three/);
  check('+2 exiles three', r.ok && t.P(1).deck.exile.length === 3 && a.counters.loyalty === 5, `${r.error} ${t.P(1).deck.exile.length}`);
  a.loyaltyUsedTurn = 0;
  const r2 = activate(t, a, /mana value X/, d => (d.kind === 'number' ? 5 : undefined));
  const got = bf(t, 0).find(c => c.instanceId === x.instanceId);
  check('−5 (all her loyalty): the 5-drop enters under you as a Nightmare', r2.ok && !has(bf(t, 0), a) && !!got && (got.temporaryEffects || []).some(e => e.subtypes?.includes('Nightmare')), `${r2.error} ${!!got} ${a.counters?.loyalty}`);
  const b = mk(t, 0, 'battlefield', SC('Ashiok, Nightmare Weaver', 'Legendary Planeswalker — Ashiok', TEXT, { loyalty: '3' })); b.counters = { loyalty: 10 };
  mk(t, 1, 'hand', BEAR()); mk(t, 1, 'graveyard', BEAR()); const mine = mk(t, 0, 'hand', BEAR());
  const r3 = activate(t, b, /all opponents/);
  check("−10 empties opponents' hands and graveyards only", r3.ok && hand(t, 1) === 0 && gy(t, 1).length === 0 && t.P(0).deck.hand.some(c => c.instanceId === mine.instanceId), r3.error);
}

section('Vengeful Regrowth');
{
  const t = base(); main(t); const a = mk(t, 0, 'graveyard', SC('L1', 'Land')), b = mk(t, 0, 'graveyard', SC('L2', 'Land')); mk(t, 0, 'graveyard', BEAR());
  const { r } = spell(t, 'Vengeful Regrowth', 'Sorcery', 'Return up to three target land cards from your graveyard to the battlefield tapped. Create that many 4/2 green Plant Warrior creature tokens with reach.');
  const lands = bf(t, 0).filter(c => c.instanceId === a.instanceId || c.instanceId === b.instanceId);
  check('two lands back tapped, two Plant Warriors', r.ok && lands.length === 2 && lands.every(c => c.tapped) && named(t, 0, 'Warrior').length === 2, `${r.error} ${named(t, 0, 'Warrior').length}`);
}

section('Heavenly Blademaster');
{
  const t = base(); const eq = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment', 'Equip {2}'));
  const au = mk(t, 0, 'battlefield', SC('Wings', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature has flying.'));
  const land = mk(t, 0, 'battlefield', SC('Growth', 'Enchantment — Aura', 'Enchant land\nEnchanted land has hexproof.'));
  const h = creature(t, 0, 'Heavenly Blademaster', 3, 6, 'Creature — Angel', { text: 'Flying, double strike\nWhen this creature enters, you may attach any number of Auras and Equipment you control to it.\nOther creatures you control get +1/+1 for each Aura and Equipment attached to this creature.' });
  const other = creature(t, 0, 'Other');
  fire(t, { type: 'enters-battlefield', sourceId: h.instanceId, controllerId: t.P(0).playerId, typeLine: 'Creature' });
  check('the Equipment and the creature Aura attach, the land Aura does not', eq.attachedTo === h.instanceId && au.attachedTo === h.instanceId && !land.attachedTo, `${eq.attachedTo} ${au.attachedTo} ${land.attachedTo}`);
  check('others get +2/+2', effectivePower(other, definitionFor(t.game, other), t.game) === 4);
}

section('Call to the Kindred');
{
  const TEXT = 'Enchant creature\nAt the beginning of your upkeep, you may look at the top five cards of your library. If you do, you may put a creature card that shares a creature type with enchanted creature from among them onto the battlefield, then you put the rest of those cards on the bottom of your library in any order.';
  const t = base(); const host = creature(t, 0, 'Host'); const aura = mk(t, 0, 'battlefield', SC('Call to the Kindred', 'Enchantment — Aura', TEXT));
  aura.attachedTo = host.instanceId; host.attachments = [aura.instanceId];
  const cards = top(t, 0, [SC('Elfy', 'Creature — Elf', '', { p: '1', t: '1' }), BEAR('Kin'), SC('Rock', 'Artifact'), SC('R2', 'Artifact'), SC('R3', 'Artifact'), SC('Sixth', 'Artifact')]);
  fire(t, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  check('only the Bear can be taken; the rest go to the bottom', has(bf(t, 0), cards[1]) && definitionFor(t.game, lib(t)[0]).name === 'Sixth' && lib(t).slice(-4).some(c => c.instanceId === cards[0].instanceId), definitionFor(t.game, lib(t)[0]).name);
}

section('Evra, Halcyon Witness');
{
  const t = base(); main(t);
  const e = creature(t, 0, 'Evra, Halcyon Witness', 4, 4, 'Legendary Creature — Avatar', { text: "Lifelink\n{4}: Exchange your life total with Evra's power." });
  for (let i = 0; i < 4; i++) t.give(0, 'Island', 'battlefield');
  const life = t.P(0).life;
  const r = activate(t, e, /Exchange/);
  check('life becomes 4, power becomes the old life, toughness stays', r.ok && t.P(0).life === 4 && effectivePower(e, definitionFor(t.game, e), t.game) === life && effectiveToughness(e, definitionFor(t.game, e), t.game) === 4, `${r.error} ${t.P(0).life} ${effectivePower(e, definitionFor(t.game, e), t.game)}/${effectiveToughness(e, definitionFor(t.game, e), t.game)}`);
}

section('Dredge the Mire');
{
  const t = base(); main(t); const a = mk(t, 1, 'graveyard', BEAR('A')), b = mk(t, 1, 'graveyard', BEAR('B')); mk(t, 1, 'graveyard', SC('Rock', 'Artifact')); const mine = mk(t, 0, 'graveyard', BEAR('Mine'));
  let who = null;
  const { r } = spell(t, 'Dredge the Mire', 'Sorcery', 'Each opponent chooses a creature card in their graveyard. Put those cards onto the battlefield under your control.', d => { if (d.options?.some(o => o.id === b.instanceId)) { who = d.playerId; return b.instanceId; } });
  check('the opponent chooses; it enters under your control', r.ok && who === t.P(1).playerId && has(bf(t, 0), b) && has(gy(t, 1), a) && has(gy(t), mine), `${r.error} ${who}`);
}

section('Step Between Worlds');
{
  const t = base(); main(t); for (let i = 0; i < 3; i++) mk(t, 0, 'graveyard', BEAR()); for (let i = 0; i < 2; i++) mk(t, 1, 'hand', BEAR()); mk(t, 1, 'graveyard', BEAR());
  const { c, r } = spell(t, 'Step Between Worlds', 'Sorcery', 'Each player may shuffle their hand and graveyard into their library. Each player who does draws seven cards. Exile Step Between Worlds.', d => (d.kind === 'confirm' ? d.playerId === t.P(0).playerId : undefined));
  check('only the player who says yes shuffles and draws seven; the spell is exiled', r.ok && hand(t) === 7 && gy(t).length === 0 && hand(t, 1) === 2 && gy(t, 1).length === 1 && has(t.P(0).deck.exile, c), `${r.error} ${hand(t)} ${gy(t).length} ${hand(t, 1)}`);
}

section("Martyr's Bond");
{
  const TEXT = 'Whenever this enchantment or another nonland permanent you control is put into a graveyard from the battlefield, each opponent sacrifices a permanent of their choice that shares a card type with it.';
  const t = base(); mk(t, 0, 'battlefield', SC("Martyr's Bond", 'Enchantment', TEXT)); const mine = creature(t, 0, 'Mine');
  const theirs = creature(t, 1, 'Theirs'), rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  die(t, mine);
  check('a creature of yours dies: they sacrifice a creature, not the artifact', !has(bf(t, 1), theirs) && has(bf(t, 1), rock), `${bf(t, 1).length}`);
  const land = mk(t, 0, 'battlefield', SC('MyLand', 'Land')); const c2 = creature(t, 1, 'Theirs2'); die(t, land);
  check('your land does nothing', has(bf(t, 1), c2) && has(bf(t, 1), rock));
}

section('Reservoir Kraken');
{
  const TEXT = 'Trample, ward {2}\nAt the beginning of each combat, if this creature is untapped, any opponent may tap an untapped creature they control. If they do, tap this creature and create a 1/1 blue Fish creature token with "This token can\'t be blocked."';
  const run = yes => {
    const t = base(); const k = creature(t, 0, 'Reservoir Kraken', 6, 6, 'Creature — Kraken', { text: TEXT }); const o = creature(t, 1, 'Theirs');
    fire(t, { type: 'begin-combat', playerId: t.P(0).playerId, controllerId: t.P(0).playerId }, d => (d.options?.some(x => x.id === o.instanceId) ? (yes ? o.instanceId : null) : undefined));
    return { t, k, o };
  };
  const a = run(true);
  check('tapped theirs: the Kraken taps and you get a Fish', a.o.tapped && a.k.tapped && named(a.t, 0, 'Fish').length === 1, `${a.o.tapped} ${a.k.tapped} ${named(a.t, 0, 'Fish').length}`);
  const b = run(false);
  check('declined: nothing', !b.o.tapped && !b.k.tapped && named(b.t, 0, 'Fish').length === 0);
}

done();
