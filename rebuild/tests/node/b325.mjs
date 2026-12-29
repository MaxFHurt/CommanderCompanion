// Card rules batch 73 (agent C): each new wording played through the real engine.
//   node tests/node/b325.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(325);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { gatherRequirements } from '../../src/game/requirements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal', loyalty: x.loyalty });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b325-def-${++uid}`;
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
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p: String(p), t: String(tough), colors: x.colors }));
const bf = (t, i) => t.P(i).deck.battlefield;
const has = (t, i, c) => bf(t, i).some(x => x.instanceId === c.instanceId);
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
/** Compile `text`, answer its questions with `pick(decision)` (default: the first options), then apply it. */
function play(t, text, name, { bindings = {}, pick } = {}) {
  const r = compileEffectText(text, { sourceName: name });
  if (!r.supported) throw new Error(`unsupported: ${text} ${JSON.stringify(r.unsupported)}`);
  const me = t.P(0), asked = [];
  const ask = (key, build) => { const d = build(); asked.push(d); const v = pick ? pick(d) : undefined; if (v !== undefined) return v; return d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id; };
  const b = { sourceId: null, ...bindings };
  if (r.requirements.length) gatherRequirements(t.game, { player: me, sourceName: name, cancellable: false }, r.requirements.filter(q => !(q.bind in b)), b, ask, 'x');
  applyEffects(t.game, me.playerId, r.effects, b);
  return { r, b, asked };
}
const by = id => d => d.options.find(o => o.id === id)?.id;

section('Invoke Despair');
{
  const TXT = 'Target opponent sacrifices a creature of their choice. If they can’t, they lose 2 life and you draw a card. Then repeat this process for an enchantment and a planeswalker.';
  const t = base(); const a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), e = mk(t, 1, 'battlefield', SC('Charm', 'Enchantment'));
  const l = t.P(1).life, h = hand(t);
  play(t, TXT, 'Invoke Despair', { bindings: { player0: t.P(1).playerId }, pick: by(b.instanceId) });
  check('the opponent picks the creature; the enchantment goes too; no planeswalker: 2 life and a card', has(t, 1, a) && !has(t, 1, b) && !has(t, 1, e) && t.P(1).life === l - 2 && hand(t) === h + 1, `${l}->${t.P(1).life} ${h}->${hand(t)}`);
  const t2 = base(); const l2 = t2.P(1).life, h2 = hand(t2);
  play(t2, TXT, 'Invoke Despair', { bindings: { player0: t2.P(1).playerId } });
  check('nothing to sacrifice: 6 life and 3 cards', t2.P(1).life === l2 - 6 && hand(t2) === h2 + 3);
}

section('Complete the Circuit');
{
  const t = base();
  play(t, 'You may cast sorcery spells this turn as though they had flash. When you next cast an instant or sorcery spell this turn, copy that spell twice. You may choose new targets for the copies.', 'Complete the Circuit');
  const perms = t.P(0).temporaryPermissions || [];
  check('two copies waiting and sorceries have flash', perms.some(x => x.kind === 'b159A-next-copy' && x.copies === 2) && perms.length >= 2, JSON.stringify(perms));
}

section('Once Upon a Time');
{
  const TXT = 'If this spell is the first spell you’ve cast this game, you may cast it without paying its mana cost.\nLook at the top five cards of your library. You may reveal a creature or land card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.';
  const t = base(); const c = mk(t, 0, 'hand', SC('Once Upon a Time', 'Instant', TXT, { cost: '{1}{G}' }));
  const d = definitionFor(t.game, c);
  check('free before any spell was cast', castModes(t.game, t.P(0), c, d).some(m => m.id === 'free-condition'));
  t.P(0).castNamesGame = [{ name: 'Forest Spell' }];
  check('not free after a spell', !castModes(t.game, t.P(0), c, d).some(m => m.id === 'free-condition'));
}

section('Omega');
{
  const t = base(); const v = creature(t, 1, 'Victim'); mk(t, 0, 'battlefield', SC('Maze', 'Land')); mk(t, 0, 'battlefield', SC('Cave', 'Land'));
  const l = t.P(0).life;
  play(t, 'For each opponent, tap up to one target nonland permanent that opponent controls. Put X stun counters on each of those permanents and you gain X life, where X is the number of nonbasic lands you control.', 'Omega, Heartless Evolution', { bindings: { perOppB183C: { [t.P(1).playerId]: v.instanceId } } });
  check('tapped, 2 stun counters, 2 life', v.tapped && v.counters.stun === 2 && t.P(0).life === l + 2, JSON.stringify(v.counters));
}

section('Ursine Monstrosity');
{
  const t = base(); const u = creature(t, 0, 'Ursine Monstrosity', 3, 3);
  top(t, 0, [SC('Trinket', 'Artifact Creature — Golem', '', { p: '1', t: '1' })]); mk(t, 0, 'graveyard', SC('Bolt', 'Instant'));
  play(t, 'Mill a card and choose an opponent at random. This creature attacks that player this combat if able. Until end of turn, this creature gains indestructible and gets +1/+1 for each card type among cards in your graveyard.', 'Ursine Monstrosity', { bindings: { sourceId: u.instanceId } });
  const pumps = (u.temporaryEffects || []).filter(x => x.kind === 'pt');
  check('+3/+3 (instant, artifact, creature) and indestructible', pumps.some(x => x.power === 3 && x.toughness === 3) && (u.temporaryEffects || []).some(x => /indestructible/i.test(x.keyword || '')), JSON.stringify(u.temporaryEffects));
}

section('Rowan');
{
  const txt = 'Spells you cast this turn that are black and/or red cost {X} less to cast, where X is the amount of life you lost this turn. Activate only as a sorcery.';
  const t = base(); play(t, 'You lose 3 life.', 'x', { bindings: { onEvent: e => queueTriggers(t.game, e) } }); play(t, txt, 'Rowan, Scion of War');
  const p = (t.P(0).temporaryPermissions || []).find(x => x.kind === 'b182A-cost-less');
  check('discount 3 for black and red', p?.n === 3 && p.colors.join('') === 'BR', JSON.stringify(p));
}

section('Fraying Omnipotence / Pox Plague');
{
  const t = base(); for (let i = 0; i < 2; i++) { creature(t, i, `A${i}`); creature(t, i, `B${i}`); creature(t, i, `C${i}`); mk(t, i, 'battlefield', SC(`L${i}`, 'Land')); for (let n = 0; n < 3; n++) mk(t, i, 'hand', SC(`H${n}`, 'Instant')); }
  t.P(0).life = 21; t.P(1).life = 40;
  const l0 = bf(t, 0).length, l1 = bf(t, 1).length;
  const r = play(t, 'Each player loses half their life, then discards half the cards in their hand, then sacrifices half the creatures they control of their choice. Round up each time.', 'Fraying Omnipotence');
  check('round up: 11 and 20 life lost', t.P(0).life === 10 && t.P(1).life === 20, `${t.P(0).life} ${t.P(1).life}`);
  check('2 of 3 cards discarded, 2 of 3 creatures sacrificed', hand(t, 0) === 1 && hand(t, 1) === 1 && bf(t, 0).length === l0 - 2 && bf(t, 1).length === l1 - 2);
  check('the other player is asked for their own picks', r.asked.some(d => d.playerId === t.P(1).playerId));
  const t2 = base(); for (let i = 0; i < 2; i++) { creature(t2, i, `A${i}`); mk(t2, i, 'battlefield', SC(`L${i}`, 'Land')); mk(t2, i, 'battlefield', SC(`M${i}`, 'Artifact')); for (let n = 0; n < 3; n++) mk(t2, i, 'hand', SC(`H${n}`, 'Instant')); }
  t2.P(0).life = 21; const c = bf(t2, 1).length;
  play(t2, 'Each player loses half their life, then discards half the cards in their hand, then sacrifices half the permanents they control of their choice. Round down each time.', 'Pox Plague');
  check('round down: 10 life, 1 card, half the permanents', t2.P(0).life === 11 && hand(t2, 0) === 2 && bf(t2, 1).length === c - Math.floor(c / 2), `${t2.P(0).life} ${hand(t2, 0)} ${bf(t2, 1).length}/${c}`);
}

section('Jared Carthalion');
{
  const t = base(); const a = creature(t, 0, 'Two', 2, 2, 'Creature — Bear', { colors: ['G', 'W'] }), b = creature(t, 0, 'Grey');
  play(t, 'Choose up to two target creatures. For each of them, put a number of +1/+1 counters on it equal to the number of colors it is.', 'Jared Carthalion', { bindings: { multi0: [a.instanceId, b.instanceId] } });
  check('2 counters on the two-colour one, none on the colourless one', a.counters['+1/+1'] === 2 && !b.counters?.['+1/+1'], JSON.stringify([a.counters, b.counters]));
  const t6 = 'Return target multicolored card from your graveyard to your hand. If that card was all colors, draw a card and create two Treasure tokens.';
  for (const all of [true, false]) {
    const t2 = base(); const g = mk(t2, 0, 'graveyard', SC('Gold', 'Creature — Avatar', '', { p: '1', t: '1', colors: all ? ['W', 'U', 'B', 'R', 'G'] : ['W', 'U'] })); const h = hand(t2);
    play(t2, t6, 'Jared Carthalion', { bindings: { grave0: g.instanceId } });
    const treasures = bf(t2, 0).filter(x => definitionFor(t2.game, x)?.name === 'Treasure').length;
    check(all ? 'all colors: card back, a draw and two Treasures' : 'two colors: only the card back', hand(t2) === h + (all ? 2 : 1) && treasures === (all ? 2 : 0), `${hand(t2) - h} ${treasures}`);
  }
}

section('Multiversal Incursion');
{
  const t = base(); creature(t, 0, 'Legend', 3, 3, 'Legendary Creature — God'); creature(t, 0, 'Bear'); const tok = creature(t, 0, 'Tok'); tok.token = true; creature(t, 1, 'Foe');
  play(t, 'For each nontoken creature you control, create a token that’s a copy of that creature, except it isn’t legendary.', 'Multiversal Incursion');
  const made = bf(t, 0).filter(x => x.token && x !== tok);
  check('two copies (not of the token, not of theirs), none legendary', made.length === 2 && made.every(x => !/Legendary/.test(definitionFor(t.game, x).typeLine)), made.map(x => definitionFor(t.game, x).typeLine).join());
}

section('By Invitation Only');
{
  const TXT = 'Choose a number between 0 and 13. Each player sacrifices that many creatures of their choice.';
  const t = base(); for (let i = 0; i < 2; i++) for (const n of ['A', 'B', 'C']) creature(t, i, n + i);
  const r = play(t, TXT, 'By Invitation Only', { pick: d => d.kind === 'number' ? 2 : undefined });
  check('number asked at resolution, each sacrifices 2', r.r.requirements.every(q => q.kind === 'b183C-invitation') && bf(t, 0).length === 1 && bf(t, 1).length === 1, `${bf(t, 0).length} ${bf(t, 1).length}`);
}

section('Biogenic Upgrade');
{
  const t = base(); const a = creature(t, 0, 'A'), b = creature(t, 0, 'B');
  play(t, 'Distribute three +1/+1 counters among one, two, or three target creatures, then double the number of +1/+1 counters on each of those creatures.', 'Biogenic Upgrade', { bindings: { multi0: [a.instanceId, b.instanceId], divide1: { [a.instanceId]: 2, [b.instanceId]: 1 } } });
  check('4 and 2 counters', a.counters['+1/+1'] === 4 && b.counters['+1/+1'] === 2, JSON.stringify([a.counters, b.counters]));
}

section('Harsh Mercy');
{
  const t = base(); const goblin = creature(t, 0, 'G', 1, 1, 'Creature — Goblin'), elf = creature(t, 1, 'E', 1, 1, 'Creature — Elf'), bear = creature(t, 1, 'Bb'), wall = creature(t, 0, 'W', 0, 4, 'Creature — Wall');
  const want = [ 'Goblin', 'Elf' ]; let n = 0;
  play(t, 'Each player chooses a creature type. Destroy all creatures that aren’t of a type chosen this way. They can’t be regenerated.', 'Harsh Mercy', { pick: () => want[n++] });
  check('the chosen types live, the others die', has(t, 0, goblin) && has(t, 1, elf) && !has(t, 1, bear) && !has(t, 0, wall));
}

section('Dragonspark Reactor');
{
  const TXT = 'It deals damage equal to the number of charge counters on it to target player and that much damage to up to one target creature.';
  const t = base(); const v = creature(t, 1, 'V', 2, 3); const l = t.P(1).life;
  play(t, TXT, 'Dragonspark Reactor', { bindings: { player0: t.P(1).playerId, creature183C: v.instanceId, b183CCounters: { charge: 3 } } });
  check('3 damage to the player and to the creature', t.P(1).life === l - 3 && (!has(t, 1, v) || v.damage === 3), `${t.P(1).life} ${v.damage}`);
  // Through the activation path: the counters are remembered before the sacrifice.
  const t2 = base(); const r = mk(t2, 0, 'battlefield', SC('Dragonspark Reactor', 'Artifact', `Whenever this artifact or another artifact you control enters, put a charge counter on this artifact.\n{4}, Sacrifice this artifact: ${TXT}`));
  r.counters = { charge: 2 }; for (let i = 0; i < 4; i++) mk(t2, 0, 'battlefield', SC('Wastes', 'Basic Land', '{T}: Add {C}.'));
  const l2 = t2.P(1).life;
  t2.game.flow.priority = { holderId: t2.P(0).playerId, passed: [] };
  const res = t2.try(0, { type: 'activate', instanceId: r.instanceId, abilityId: 'ability-0' });
  for (let n = 0; n < 20; n++) {
    const d = t2.decision();
    if (d) { t2.answer(d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.kind === 'confirm' ? true : (d.options.find(o => o.id === t2.P(1).playerId) || d.options[0]).id); continue; }
    if (!(t2.game.stack || []).length || !t2.game.flow.priority?.holderId) break;
    t2.do(t2.game.players.findIndex(p => p.playerId === t2.game.flow.priority.holderId), { type: 'pass' });
  }
  check('activated: sacrificed, 2 damage', res.ok && !has(t2, 0, r) && t2.P(1).life === l2 - 2, `${res.error} ${l2}->${t2.P(1).life}`);
}

section('Loamcrafter Faun');
{
  const TXT = 'You may discard one or more land cards. When you do, return up to that many target nonland permanent cards from your graveyard to your hand.';
  const t = base(); const l1 = mk(t, 0, 'hand', SC('L1', 'Land')); mk(t, 0, 'hand', SC('L2', 'Land')); const a = mk(t, 0, 'graveyard', SC('Art', 'Artifact')), b = mk(t, 0, 'graveyard', SC('Cr', 'Creature — Bear', '', { p: '1', t: '1' })); mk(t, 0, 'graveyard', SC('Zap', 'Instant'));
  const r = play(t, TXT, 'Loamcrafter Faun', { pick: d => d.options.some(o => o.id === l1.instanceId) ? [l1.instanceId] : undefined });
  const inHand = id => t.P(0).deck.hand.some(c => c.instanceId === id);
  check('one land discarded: one permanent card back, never the instant or a land', !inHand(l1.instanceId) && (inHand(a.instanceId) !== inHand(b.instanceId)) && r.asked[1].options.length === 2 && r.asked[1].max === 1, JSON.stringify(r.asked.map(d => d.options.length)));
  const t2 = base(); mk(t2, 0, 'hand', SC('L1', 'Land')); const g = mk(t2, 0, 'graveyard', SC('Art', 'Artifact'));
  play(t2, TXT, 'Loamcrafter Faun', { pick: d => [] });
  check('no discard: nothing returns', t2.P(0).deck.graveyard.some(c => c.instanceId === g.instanceId) && hand(t2) === 1);
}

section('Chaos Mutation');
{
  const t = base(); const a = creature(t, 0, 'Mine'), b = creature(t, 1, 'Theirs');
  top(t, 0, [SC('X', 'Instant'), SC('Big', 'Creature — Giant', '', { p: '5', t: '5' })]); top(t, 1, [SC('Huge', 'Creature — Wurm', '', { p: '6', t: '6' })]);
  play(t, 'Exile any number of target creatures controlled by different players. For each creature exiled this way, its controller reveals cards from the top of their library until they reveal a creature card, puts that card onto the battlefield, then puts the rest on the bottom of their library in a random order.', 'Chaos Mutation', { bindings: { multi0: [a.instanceId, b.instanceId] } });
  const names = i => bf(t, i).map(c => definitionFor(t.game, c).name);
  check('both exiled; each controller gets their own next creature', !has(t, 0, a) && !has(t, 1, b) && names(0).includes('Big') && names(1).includes('Huge'), `${names(0)} / ${names(1)}`);
  check('the revealed instant goes to the bottom', definitionFor(t.game, t.P(0).deck.remainingLibrary.at(-1)).name === 'X');
}

section('Urborg');
{
  const t = base(); const v = creature(t, 1, 'V', 2, 2, 'Creature — Bear', { text: 'First strike' });
  play(t, 'Target creature loses first strike or swampwalk until end of turn.', 'Urborg', { bindings: { target0: v.instanceId }, pick: by('swampwalk') });
  check('the chosen ability is lost', (v.temporaryEffects || []).some(x => x.keyword === 'swampwalk' && x.enabled === false) && !(v.temporaryEffects || []).some(x => x.keyword === 'first strike'), JSON.stringify(v.temporaryEffects));
}

section('Wreck and Rebuild: mill, then a land onto the battlefield');
{
  const t = base(); top(t, 0, [SC('Milled Land', 'Land'), SC('a', 'Instant'), SC('b', 'Instant'), SC('c', 'Instant'), SC('d', 'Instant')]);
  play(t, 'Mill five cards, then you may put a land card from your graveyard onto the battlefield tapped.', 'Wreck and Rebuild');
  const land = bf(t, 0).find(c => definitionFor(t.game, c).name === 'Milled Land');
  check('a milled land can be chosen and enters tapped', !!land && land.tapped && t.P(0).deck.graveyard.length === 4);
}

section('Nahiri −2');
{
  const t = base(); const eq = mk(t, 0, 'graveyard', SC('Sword', 'Artifact — Equipment', 'Equip {2}')); mk(t, 0, 'graveyard', SC('Rock', 'Artifact'));
  const r = play(t, 'You may put an Equipment card from your hand or graveyard onto the battlefield.', 'Nahiri, the Lithomancer');
  check('only the Equipment is offered and it enters', r.asked[0].options.length === 1 && has(t, 0, eq));
}

done();
