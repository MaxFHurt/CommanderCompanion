// Card rules batch 78 (agent A): each new wording played through the real game (effects-b188A.js).
//   node tests/node/b338.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(338);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { definitionFor, moveCard, compileEffectText, applyEffects } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b338-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  // the harness hands back the same library Forest every time: a library card is made in the graveyard and moved
  const c = t.give(i, 'Forest', zone === 'library' ? 'graveyard' : zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  if (zone === 'library') { const g = t.P(i).deck.graveyard; g.splice(g.findIndex(x => x.instanceId === c.instanceId), 1); c.zone = 'library'; t.P(i).deck.remainingLibrary.push(c); return c; }
  return (t.P(i).deck[zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main';
  return t;
}
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p: String(p), t: String(tough), ...x }));
const BEAR = (n = 'Cub', x = {}) => SC(n, 'Creature — Bear', '', { p: '2', t: '2', ...x });
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const ex = (t, i = 0) => t.P(i).deck.exile;
const has = (list, c) => list.some(x => x.instanceId === c.instanceId);
const top = (t, i, cards) => { const l = lib(t, i); return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); return c; }).reverse(); };
let asked = [];
/** Resolve everything on the stack and waiting triggers, answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined) {
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) { asked.push(d); const v = pick(d); t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' });
  }
}
const fire = (t, event, pick) => { asked = []; queueTriggers(t.game, event); settle(t, pick); };
const perm = (t, i, name, type, text, x = {}) => mk(t, i, 'battlefield', SC(name, type, text, x));
// Cast a card from player 0's hand (cost {0}) and resolve it, answering each question with `pick`.
const card = (t, name, type, text, x = {}, zone = 'hand', i = 0) => mk(t, i, zone, SC(name, type, text, { cost: '{0}', colors: ['G'], ...x }));
const play = (t, c, pick) => { asked = []; const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (r.ok) settle(t, pick); return r; };
const cast = (t, name, text, pick, type = 'Sorcery') => { const c = card(t, name, type, text); return { c, r: play(t, c, pick) }; };
const activate = (t, c, match, pick) => {
  asked = [];
  const row = abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
  if (!row) return { ok: false, error: 'no ability' };
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0));
  if (r.ok) settle(t, pick);
  return r;
};
const ids = d => (d.options || []).map(o => o.id);
const hand = (t, i = 0) => t.P(i).deck.hand;
const stock = (t, i, n = 6) => { for (let k = 0; k < n; k++) mk(t, i, 'library', BEAR(`Filler ${i}-${k}`)); };

section('compile: each wording reads, near wordings do not');
const reads = (t, name = 'Test') => compileEffectText(t, { sourceName: name }).supported;
check('Mind Sludge reads', reads('Target player discards a card for each Swamp you control.'));
check('a land target outside Invader Parasite is untouched', compileEffectText('Exile target land.', { sourceName: 'Other' }).supported);

section('Mind Sludge');
{
  const t = base(); perm(t, 0, 'Bog', 'Basic Land — Swamp', ''); perm(t, 0, 'Fen', 'Land — Island Swamp', ''); perm(t, 1, 'Theirs', 'Basic Land — Swamp', '');
  const a = mk(t, 1, 'hand', BEAR('A')), b = mk(t, 1, 'hand', BEAR('B')), c = mk(t, 1, 'hand', BEAR('C'));
  const { r } = cast(t, 'Mind Sludge', 'Target player discards a card for each Swamp you control.', d => (d.options.some(o => /Player|player/.test(o.label)) || d.options.some(o => o.id === t.P(1).playerId) ? t.P(1).playerId : undefined));
  check('cast', r.ok, r.error);
  check('two of your Swamps: two cards discarded, theirs not counted', hand(t, 1).length === 1 && gy(t, 1).length === 2, `${hand(t, 1).length} ${gy(t, 1).length}`);
}

section('Mind Roots');
{
  const t = base(); const land = mk(t, 1, 'hand', SC('Glade', 'Land — Forest', '')), bear = mk(t, 1, 'hand', BEAR('Keep'));
  cast(t, 'Mind Roots', 'Target player discards two cards. Put up to one land card discarded this way onto the battlefield tapped under your control.', d => (ids(d).includes(t.P(1).playerId) ? t.P(1).playerId : undefined));
  const on = bf(t, 0).find(x => x.instanceId === land.instanceId);
  check('the discarded land enters under your control, tapped', !!on && on.tapped && has(gy(t, 1), bear), `${!!on}`);
}

section('Shai-Hulud: a search for as many lands as players who lost a permanent');
for (const theirs of [true, false]) {
  const t = base();
  perm(t, 0, 'Trinket', 'Artifact', ''); if (theirs) perm(t, 1, 'Shrine', 'Enchantment', ''); perm(t, 1, 'Idol', 'Artifact', 'Indestructible');
  const l1 = mk(t, 0, 'library', SC('Forest', 'Basic Land — Forest', '')), l2 = mk(t, 0, 'library', SC('Dunes', 'Land — Desert', '')), l3 = mk(t, 0, 'library', SC('Tower', 'Land', ''));
  const c = card(t, 'Shai-Hulud', 'Creature — Wurm', 'Trample, indestructible\nWhen this creature enters, destroy all artifacts and enchantments. For each player who controlled a permanent destroyed this way, search your library for a basic land card or a Desert card. Put those cards onto the battlefield tapped, then shuffle.', { p: '7', t: '7' });
  let offered = [];
  play(t, c, d => { if (d.kind === 'choose-many') { offered = ids(d); return ids(d).filter(id => [l1.instanceId, l2.instanceId].includes(id)).slice(0, d.max); } return undefined; });
  const got = bf(t, 0).filter(x => [l1.instanceId, l2.instanceId].includes(x.instanceId));
  check(`${theirs ? 'two players' : 'one player'}: ${theirs ? 2 : 1} land(s), tapped`, got.length === (theirs ? 2 : 1) && got.every(x => x.tapped), `${got.length}`);
  check('only basic lands and Deserts are offered', !offered.includes(l3.instanceId));
}

section('Write into Being');
{
  const t = base(); const [a, b] = top(t, 0, [BEAR('First'), BEAR('Second')]);
  cast(t, 'Write into Being', 'Look at the top two cards of your library. Manifest one of those cards, then put the other on the top or bottom of your library.', d => (ids(d).includes('bottom') ? 'bottom' : ids(d).includes(b.instanceId) ? b.instanceId : undefined));
  const m = bf(t, 0).find(x => x.instanceId === b.instanceId);
  check('the chosen card is manifested, the other goes to the bottom', m?.faceDownKind === 'manifest' && lib(t).at(-1).instanceId === a.instanceId);
}

section('Reinforcements');
{
  const t = base(); const a = mk(t, 0, 'graveyard', BEAR('One')), b = mk(t, 0, 'graveyard', BEAR('Two')), n = mk(t, 0, 'graveyard', SC('Bolt', 'Instant', ''));
  let offered = [];
  cast(t, 'Reinforcements', 'Put up to three target creature cards from your graveyard on top of your library.', d => { if (d.kind === 'choose-many') { offered = ids(d); return [b.instanceId, a.instanceId]; } return undefined; });
  check('the two chosen are on top, the first chosen first', lib(t)[0].instanceId === b.instanceId && lib(t)[1].instanceId === a.instanceId && !offered.includes(n.instanceId));
}

section('Dreams of Steel and Oil');
{
  const t = base(); const h = mk(t, 1, 'hand', BEAR('Held')), l = mk(t, 1, 'hand', SC('Glade', 'Land', '')), g = mk(t, 1, 'graveyard', SC('Gear', 'Artifact', ''));
  cast(t, 'Dreams of Steel and Oil', 'Target opponent reveals their hand. You choose an artifact or creature card from it, then choose an artifact or creature card from their graveyard. Exile the chosen cards.');
  check('one from hand and one from graveyard are exiled, the land stays', has(ex(t, 1), h) && has(ex(t, 1), g) && has(hand(t, 1), l));
}

section('Fortunate Few');
{
  const t = base(); const mine = creature(t, 0, 'Mine'), mine2 = creature(t, 0, 'Mine2'), theirs = creature(t, 1, 'Theirs'), theirs2 = creature(t, 1, 'Theirs2'), land = perm(t, 1, 'Glade', 'Land', '');
  cast(t, 'Fortunate Few', "Choose a nonland permanent you don't control, then each other player chooses a nonland permanent they don't control that hasn't been chosen this way. Destroy all other nonland permanents.", d => (ids(d).includes(theirs.instanceId) ? theirs.instanceId : ids(d).includes(mine.instanceId) ? mine.instanceId : undefined));
  check('only the two chosen (and lands) survive', has(bf(t, 1), theirs) && has(bf(t, 0), mine) && has(bf(t, 1), land) && !has(bf(t, 0), mine2) && !has(bf(t, 1), theirs2));
}

section('Bend or Break');
{
  const t = base();
  const a = perm(t, 0, 'A', 'Land', ''), b = perm(t, 0, 'B', 'Land', ''), c = perm(t, 1, 'C', 'Land', ''), d2 = perm(t, 1, 'D', 'Land', '');
  cast(t, 'Bend or Break', 'Each player separates all nontoken lands they control into two piles. For each player, one of their piles is chosen by one of their opponents of their choice. Destroy all lands in the chosen piles. Tap all lands in the other piles.',
    d => (d.kind === 'choose-many' ? [ids(d)[0]] : ids(d).includes('a') ? 'a' : undefined));
  const left = [...bf(t, 0), ...bf(t, 1)].filter(x => [a, b, c, d2].some(y => y.instanceId === x.instanceId));
  check('one land of each player is destroyed, the other is tapped', left.length === 2 && left.every(x => x.tapped) && gy(t, 0).length >= 1 && gy(t, 1).length === 1, `${left.length}`);
}

section('Impossible Man');
{
  const t = base(); const im = perm(t, 0, 'Impossible Man', 'Legendary Creature — Alien', 'Flying\n{0}: Impossible Man becomes a copy of another target permanent until end of turn, except his name is Impossible Man.', { p: '1', t: '1' });
  const big = creature(t, 1, 'Giant', 6, 6, 'Creature — Giant', { text: 'Trample' });
  const r = activate(t, im, /becomes a copy/);
  const d = definitionFor(t.game, bf(t, 0).find(x => x.instanceId === im.instanceId));
  check('activated', r.ok, r.error);
  check('it is a copy with its own name', d.name === 'Impossible Man' && /Giant/.test(d.typeLine) && effectivePower(bf(t, 0).find(x => x.instanceId === im.instanceId), d, t.game) === 6, `${d.name} ${d.typeLine}`);
  t.autoPass = true; t.end(0);
  check('back to itself after the turn', /Alien/.test(definitionFor(t.game, bf(t, 0).find(x => x.instanceId === im.instanceId)).typeLine) && big.instanceId);
}

section("Jester's Mask");
{
  const t = base(); const x = mk(t, 1, 'hand', BEAR('Held')), y = mk(t, 1, 'library', BEAR('Junk'));
  const mask = perm(t, 0, "Jester's Mask", 'Artifact', "{0}, Sacrifice this artifact: Target opponent puts the cards from their hand on top of their library. Search that player's library for that many cards. That player puts those cards into their hand, then shuffles.");
  const r = activate(t, mask, /Search/, d => (d.kind === 'choose-many' ? [y.instanceId] : undefined));
  check('activated', r.ok, r.error);
  check('their hand is replaced by the card you found', has(hand(t, 1), y) && has(lib(t, 1), x) && hand(t, 1).length === 1 && has(gy(t), mask));
}

section('Wake to Slaughter');
{
  const t = base(); const a = mk(t, 0, 'graveyard', BEAR('Alpha')), b = mk(t, 0, 'graveyard', BEAR('Beta'));
  cast(t, 'Wake to Slaughter', 'Choose up to two target creature cards in your graveyard. An opponent chooses one of them. Return that card to your hand. Return the other to the battlefield under your control. It gains haste. Exile it at the beginning of the next end step.',
    d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : d.playerId === t.P(1).playerId ? a.instanceId : undefined));
  const on = bf(t, 0).find(x => x.instanceId === b.instanceId);
  check('the opponent\'s pick to hand, the other to the battlefield with haste', has(hand(t), a) && !!on && cardHasKeyword(on, definitionFor(t.game, on), 'haste', t.game));
  t.autoPass = true; t.end(0); settle(t);
  check('exiled at the next end step', has(ex(t), b));
}

section("Pack's Disdain");
{
  const t = base(); creature(t, 0, 'E1', 1, 1, 'Creature — Elf'); creature(t, 0, 'E2', 1, 1, 'Creature — Elf Warrior'); const foe = creature(t, 1, 'Ogre', 5, 5, 'Creature — Ogre');
  cast(t, "Pack's Disdain", 'Choose a creature type. Target creature gets -1/-1 until end of turn for each permanent of the chosen type you control.',
    d => (ids(d).includes(foe.instanceId) ? foe.instanceId : /creature type/i.test(`${d.title} ${d.prompt}`) ? 'Elf' : undefined), 'Instant');
  check('two Elves: -2/-2', effectivePower(foe, definitionFor(t.game, foe), t.game) === 3, `${effectivePower(foe, definitionFor(t.game, foe), t.game)}`);
}

section('Gilt-Leaf Ambush: won and lost clash');
for (const win of [true, false]) {
  const t = base(); top(t, 0, [SC('Mine', 'Sorcery', '', { cmc: win ? 7 : 0 })]); top(t, 1, [SC('Theirs', 'Sorcery', '', { cmc: 3 })]);
  cast(t, 'Gilt-Leaf Ambush', 'Create two 1/1 green Elf Warrior creature tokens. Clash with an opponent. If you win, those creatures gain deathtouch until end of turn.', undefined, 'Instant');
  const toks = bf(t, 0).filter(x => x.token);
  check(win ? 'won: both tokens have deathtouch' : 'lost: no deathtouch', toks.length === 2 && toks.every(x => cardHasKeyword(x, definitionFor(t.game, x), 'deathtouch', t.game) === win), `${toks.length}`);
}

section('Alluring Siren');
{
  const t = base(); const siren = perm(t, 0, 'Alluring Siren', 'Creature — Siren', '{0}: Target creature an opponent controls attacks you this turn if able.', { p: '1', t: '1' });
  const foe = creature(t, 1, 'Brute');
  const r = activate(t, siren, /attacks you/);
  const fx = (foe.temporaryEffects || []).find(e => e.restriction === 'must-attack');
  check('the creature must attack you', r.ok && fx?.playerId === t.P(0).playerId, r.error);
}

section('flash lines: only while the condition holds');
for (const [name, text, on] of [
  ['Crashing Tide', "This spell has flash as long as you control a Merfolk.\nReturn target creature to its owner's hand.\nDraw a card.", ['Creature — Merfolk', '']],
  ['Graveyard Shift', 'This spell has flash as long as there are five or more mana values among cards in your graveyard.\nReturn target creature card from your graveyard to the battlefield.', null],
  ['Illusion Spinners', "You may cast this spell as though it had flash if you control a Faerie.\nFlying", ['Creature — Faerie', '']],
  ['Mutual Destruction', 'This spell has flash as long as you control a permanent with flash.\nDestroy target creature.', ['Creature — Cat', 'Flash']],
]) {
  const t = base(); creature(t, 1, 'Foe'); mk(t, 0, 'graveyard', BEAR('Dead'));
  const c = card(t, name, name === 'Illusion Spinners' ? 'Creature — Faerie Wizard' : 'Sorcery', text);
  t.game.activePlayerId = t.P(1).playerId; t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
  const no = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  check(`${name}: not at instant speed without the condition`, !no.ok, JSON.stringify(no));
  if (on) perm(t, 0, 'Enabler', on[0], on[1], { p: '1', t: '1' });
  else for (let k = 1; k <= 5; k++) mk(t, 0, 'graveyard', SC(`mv${k}`, 'Sorcery', '', { cmc: k }));
  const yes = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  check(`${name}: at instant speed with it`, yes.ok, yes.error);
}

section('the other lines of the flash cards are carried out');
{
  const t = base(); const spin = perm(t, 0, 'Illusion Spinners', 'Creature — Faerie Wizard', "You may cast this spell as though it had flash if you control a Faerie.\nFlying\nThis creature has hexproof as long as it's untapped.", { p: '4', t: '3' });
  const has1 = () => cardHasKeyword(spin, definitionFor(t.game, spin), 'hexproof', t.game);
  const up = has1(); spin.tapped = true;
  check('Illusion Spinners: hexproof only while untapped', up && !has1(), `${up}`);
}
{
  const t = base(); stock(t, 0); const pal = creature(t, 0, 'Pal'); const junk = mk(t, 0, 'hand', BEAR('Junk'));
  const bard = card(t, "Bard's Company", 'Creature — Human Citizen', "You may cast this spell as though it had flash if you control a Human.\nOther creatures you control get +1/+1.\nWhenever this creature enters or attacks, recruit. (Draw a card, then discard a card. If you discarded a nonland card, create a 1/1 white Human Soldier creature token.)", { p: '2', t: '2' });
  play(t, bard, d => (d.kind === 'choose-many' && ids(d).includes(junk.instanceId) ? [junk.instanceId] : undefined));
  check("Bard's Company: +1/+1 to others, and recruit on entering", effectivePower(pal, definitionFor(t.game, pal), t.game) === 3 && has(gy(t), junk) && bf(t, 0).some(x => x.token), `${effectivePower(pal, definitionFor(t.game, pal), t.game)} ${bf(t, 0).filter(x => x.token).length}`);
}
{
  const t = base(); const mine = creature(t, 0, 'Host'), a = creature(t, 1, 'FoeA'), b = creature(t, 1, 'FoeB');
  const aura = card(t, 'Supernatural Rescue', 'Enchantment — Aura', "This spell has flash as long as you control a Spirit.\nWhen you cast this spell, tap up to two target creatures you don't control.\nEnchant creature you control\nEnchanted creature gets +1/+2.");
  play(t, aura, d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : ids(d).includes(mine.instanceId) ? mine.instanceId : ids(d).includes(a.instanceId) ? a.instanceId : ids(d).includes(b.instanceId) ? b.instanceId : undefined));
  check('Supernatural Rescue: taps theirs, gives +1/+2', a.tapped && b.tapped && effectivePower(mine, definitionFor(t.game, mine), t.game) === 3, `${a.tapped} ${b.tapped} ${effectivePower(mine, definitionFor(t.game, mine), t.game)}`);
}

section('Exquisite Firecraft');
{
  const t = base(); const life = t.P(1).life;
  cast(t, 'Exquisite Firecraft', "Exquisite Firecraft deals 4 damage to any target.\nSpell mastery — If there are two or more instant and/or sorcery cards in your graveyard, this spell can't be countered.", d => (ids(d).includes(t.P(1).playerId) ? t.P(1).playerId : undefined));
  check('4 damage', t.P(1).life === life - 4, `${t.P(1).life}`);
}

section("Trickster's Stratagem");
{
  const t = base(); stock(t, 0); stock(t, 1, 3); const foe = creature(t, 1, 'Gone'), mine = creature(t, 0, 'Sly');
  cast(t, "Trickster's Stratagem", "The owner of target creature an opponent controls puts it into their library second from the top or on the bottom. Then up to one target creature you control connives.",
    d => (ids(d).includes('second') ? 'second' : ids(d).includes(foe.instanceId) ? foe.instanceId : ids(d).includes(mine.instanceId) ? [mine.instanceId].slice(0, 1)[0] : undefined));
  check('second from the top of its owner\'s library', lib(t, 1)[1].instanceId === foe.instanceId);
  check('the connive happened (a card was drawn and one discarded)', gy(t).length >= 2, `${gy(t).length}`);
}

section('Flesh');
{
  const t = base(); const dead = mk(t, 1, 'graveyard', BEAR('Big', { p: '4' })), mine = creature(t, 0, 'Grow');
  cast(t, 'Flesh // Blood', 'Exile target creature card from a graveyard. Put X +1/+1 counters on target creature, where X is the power of the card you exiled.', d => (ids(d).includes(dead.instanceId) ? dead.instanceId : ids(d).includes(mine.instanceId) ? mine.instanceId : undefined));
  check('the card is exiled and its power becomes counters', has(ex(t, 1), dead) && mine.counters?.['+1/+1'] === 4, JSON.stringify(mine.counters));
}

section('Bala Ged Thief');
{
  const t = base(); perm(t, 0, 'Friend', 'Creature — Human Ally', '', { p: '1', t: '1' });
  const a = mk(t, 1, 'hand', BEAR('A')), b = mk(t, 1, 'hand', BEAR('B')), c = mk(t, 1, 'hand', BEAR('C'));
  const thief = card(t, 'Bala Ged Thief', 'Creature — Human Rogue Ally', 'Whenever this creature or another Ally you control enters, target player reveals a number of cards from their hand equal to the number of Allies you control. You choose one of them. That player discards that card.', { p: '2', t: '2' });
  let shown = 0;
  play(t, thief, d => { if (ids(d).includes(t.P(1).playerId)) return t.P(1).playerId; if (d.kind === 'choose-many') return [b.instanceId, c.instanceId]; if (d.playerId === t.P(0).playerId && ids(d).includes(b.instanceId)) { shown = d.options.length; return b.instanceId; } return undefined; });
  check('two Allies: two revealed, you choose the discard', shown === 2 && has(gy(t, 1), b) && has(hand(t, 1), a) && has(hand(t, 1), c), `${shown}`);
}

section('Rootwater Thief: search only when paid');
for (const pay of [true, false]) {
  const t = base(); const prize = mk(t, 1, 'library', BEAR('Prize'));
  const thief = perm(t, 0, 'Rootwater Thief', 'Creature — Merfolk Rogue', "Whenever this creature deals combat damage to a player, you may pay {2}. If you do, search that player's library for a card and exile it, then the player shuffles.", { p: '1', t: '2' });
  perm(t, 0, 'L1', 'Basic Land — Island', ''); perm(t, 0, 'L2', 'Basic Land — Island', '');
  let searched = false;
  fire(t, { type: 'combat-damage-player', sourceId: thief.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 1 },
    d => { if (ids(d).includes('pay')) return pay ? 'pay' : 'no'; if (ids(d).includes(prize.instanceId)) { searched = true; return prize.instanceId; } return undefined; });
  check(pay ? 'paid: the card is exiled' : 'not paid: no search', pay ? has(ex(t, 1), prize) : !searched && has(lib(t, 1), prize), `${searched}`);
}

section('Guild Feud');
{
  const t = base(); stock(t, 0); stock(t, 1);
  const feud = perm(t, 0, 'Guild Feud', 'Enchantment', 'At the beginning of your upkeep, target opponent reveals the top three cards of their library, may put a creature card from among them onto the battlefield, then puts the rest into their graveyard. You do the same with the top three cards of your library. If two creatures are put onto the battlefield this way, those creatures fight each other.');
  const [w] = top(t, 1, [BEAR('Weak', { p: '1', t: '1' })]); const [s] = top(t, 0, [BEAR('Strong', { p: '5', t: '5' })]);
  fire(t, { type: 'upkeep', playerId: t.P(0).playerId }, d => (d.kind === 'choose-many' ? [ids(d)[0]] : undefined));
  check('both enter and fight; the rest are in the graveyards', has(bf(t, 0), s) && has(gy(t, 1), w) && gy(t, 1).length === 3 && gy(t, 0).length === 2 && !!feud, `${gy(t, 1).length} ${gy(t, 0).length}`);
}

section('Deus of Calamity');
for (const [amt, hit] of [[6, true], [5, false]]) {
  const t = base(); const deus = perm(t, 0, 'Deus of Calamity', 'Creature — Spirit Avatar', 'Trample\nWhenever this creature deals 6 or more damage to an opponent, destroy target land that player controls.', { p: '6', t: '6' });
  const mine = perm(t, 0, 'MyLand', 'Land', ''), theirs = perm(t, 1, 'TheirLand', 'Land', '');
  let offered = [];
  fire(t, { type: 'combat-damage-player', sourceId: deus.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: amt }, d => { offered = ids(d); return undefined; });
  check(`${amt} damage: ${hit ? 'their land dies' : 'nothing'}`, has(gy(t, 1), theirs) === hit && has(bf(t, 0), mine) && !offered.includes(mine.instanceId));
}

section('Invader Parasite');
{
  const t = base(); const tgt = perm(t, 1, 'Quarry', 'Land', '');
  const bug = card(t, 'Invader Parasite', 'Creature — Phyrexian Insect', 'Imprint — When this creature enters, exile target land.\nWhenever a land an opponent controls with the same name as the exiled card enters, this creature deals 2 damage to that player.', { p: '3', t: '2' });
  play(t, bug, d => (ids(d).includes(tgt.instanceId) ? tgt.instanceId : undefined));
  check('the land is exiled', has(ex(t, 1), tgt));
  const life = t.P(1).life;
  const enter = (i, name) => { const c = mk(t, i, 'hand', SC(name, 'Land', '')); moveCard(t.game, c.instanceId, 'battlefield', { controllerId: t.P(i).playerId, onEvent: e => queueTriggers(t.game, e) }); settle(t); };
  enter(1, 'Other'); check('another name: nothing', t.P(1).life === life);
  enter(1, 'Quarry'); check('the same name: 2 damage', t.P(1).life === life - 2, `${t.P(1).life}`);
  const mineLife = t.P(0).life; enter(0, 'Quarry'); check('your own land: nothing', t.P(0).life === mineLife && t.P(1).life === life - 2);
}

done();
