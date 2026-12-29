// Card rules batch 79 (agent A): each new wording played through the real game (effects-b189A.js).
//   node tests/node/b341.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(341);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { definitionFor, moveCard, compileEffectText, applyEffects } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { costChanges } from '../../src/game/casting.js';
import { refreshManaSource } from '../../src/engine/transactions.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b341-def-${++uid}`;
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

// ---- batch 79 ----
const oracle = {
  mono: 'Target player chooses a card in their hand and discards the rest.',
  addle: 'Choose a color. Target player reveals their hand and you choose a card of that color from it. That player discards that card.',
  klaw: 'Target player reveals a number of cards from their hand equal to one plus the number of creature cards in your graveyard. You choose one of them. That player discards that card.',
  decree: "Choose a creature type. Target player reveals their hand and discards all creature cards of that type. Then destroy all creatures of that type that player controls. They can't be regenerated.",
  voidT: 'Choose a number. Destroy all artifacts and creatures with mana value equal to that number. Then target player reveals their hand and discards all nonland cards with mana value equal to the number.',
  end: "Exile target creature or planeswalker. Search its controller's graveyard, hand, and library for any number of cards with the same name as that permanent and exile them. That player shuffles, then draws a card for each card exiled from their hand this way.",
  clues: 'Look at the top four cards of your library. You may reveal up to two instant and/or sorcery cards from among them and put the revealed cards into your hand. Put the rest on the bottom of your library in any order.',
  coven: 'Target creature gets +2/+2 until end of turn.\nCoven — Then if you control three or more creatures with different powers, draw a card.',
  silence: 'Exile any number of target creatures and all Auras attached to them.',
  dip: 'Reveal the top three cards of your library. For each of those cards, put that card into your hand unless any opponent pays 3 life. Then exile the rest.',
  balance: 'Each player who controls six or more lands chooses five lands they control and sacrifices the rest. Each player who controls four or fewer lands may search their library for up to X basic land cards and put them onto the battlefield, where X is five minus the number of lands they control. Then each player who searched their library this way shuffles.',
  realm: 'that player chooses artifact, creature, land, or non-Aura enchantment. All nontoken permanents of that type phase out.',
  clash: "Choose target nonland permanent. Its owner may put it on top of their library. If they do, Clash of Elements deals 2 damage to them. If they didn't put the card on top of their library, they put it on the bottom.",
  worlds: "Exile all creatures. Each player may put any number of creature cards from their hand onto the battlefield. Then put all cards exiled this way into their owners' hands. Exile Worlds Within Worlds.",
  carnarium: 'All creatures get -2/-2 until end of turn. Exile all creature cards in all graveyards that were put there from the battlefield this turn. If a creature would die this turn, exile it instead.',
};
const reads = (t, name = 'Test') => compileEffectText(t, { sourceName: name }).supported;
const at = (t, ...wanted) => d => { for (const w of wanted) { const id = typeof w === 'number' ? t.P(w).playerId : w.instanceId || w; if (ids(d).includes(id)) return d.kind === 'choose-many' ? [id] : id; } return undefined; };
const names = (t, i, zone) => t.P(i).deck[zone].map(c => definitionFor(t.game, c)?.name);

section('near wordings stay by hand');
check('a different count is not Klaw', !reads('Target player reveals a number of cards from their hand equal to two plus the number of creature cards in your graveyard. You choose one of them. That player discards that card.'));
check('"destroy both creatures" only for Alaborn Zealot', !reads('Destroy both creatures.') && reads('Destroy both creatures.', 'Alaborn Zealot'));
check('Arrow Storm wording is tied to the card name', !reads('Arrow Storm deals 4 damage to any target. Raid — If you attacked this turn, instead Arrow Storm deals 5 damage to that permanent or player and the damage can\u2019t be prevented.', 'Other'));

section('Monomania: the target player keeps one card');
{
  const t = base(); const a = mk(t, 1, 'hand', BEAR('A')), b = mk(t, 1, 'hand', BEAR('B')), c = mk(t, 1, 'hand', BEAR('C'));
  const { r } = cast(t, 'Monomania', oracle.mono, d => (ids(d).includes(t.P(1).playerId) ? t.P(1).playerId : ids(d).includes(b.instanceId) ? b.instanceId : undefined));
  check('cast', r.ok, r.error);
  check('the chosen card stays, the others are discarded', hand(t, 1).length === 1 && has(hand(t, 1), b) && has(gy(t, 1), a) && has(gy(t, 1), c), `${hand(t, 1).length}`);
  check('the target player was asked', asked.some(d => d.playerId === t.P(1).playerId));
}

section('Addle: only a card of the chosen colour');
for (const colour of ['U', 'R']) {
  const t = base(); const blue = mk(t, 1, 'hand', BEAR('Blue', { colors: ['U'] })), green = mk(t, 1, 'hand', BEAR('Green', { colors: ['G'] }));
  const { r } = cast(t, 'Addle', oracle.addle, d => (ids(d).includes(t.P(1).playerId) ? t.P(1).playerId : ids(d).includes(colour) ? colour : undefined));
  check('cast', r.ok, r.error);
  if (colour === 'U') check('the blue card is discarded', has(gy(t, 1), blue) && has(hand(t, 1), green));
  else check('no red card: nothing is discarded', hand(t, 1).length === 2);
}

section('Klaw: they reveal 1 + creature cards in your graveyard');
{
  const t = base(); mk(t, 0, 'graveyard', BEAR('Dead')); const cards = ['A', 'B', 'C'].map(n => mk(t, 1, 'hand', BEAR(n)));
  const k = perm(t, 0, 'Klaw, Sonic Subjugator', 'Legendary Creature — Human Rogue', `When Klaw enters, ${oracle.klaw.charAt(0).toLowerCase()}${oracle.klaw.slice(1)}`, { p: '2', t: '2' });
  let shown = 0;
  fire(t, { type: 'enters-battlefield', sourceId: k.instanceId, definitionId: k.definitionId, controllerId: t.P(0).playerId }, d => {
    if (ids(d).includes(t.P(1).playerId)) return t.P(1).playerId;
    if (d.playerId === t.P(1).playerId && d.kind === 'choose-many') return [cards[1].instanceId, cards[2].instanceId];
    if (ids(d).includes(cards[2].instanceId)) { shown = d.options.length; return cards[2].instanceId; }
    return undefined;
  });
  check('two cards shown, the picked one is discarded', shown === 2 && has(gy(t, 1), cards[2]) && hand(t, 1).length === 2, `${shown} ${hand(t, 1).length}`);
}

section('Stinging Vitriol');
{
  const t = base(); const land = mk(t, 1, 'hand', SC('Glade', 'Land — Forest', '')), bear = mk(t, 1, 'hand', BEAR('Pick'));
  const life = t.P(1).life; let offered = [];
  const { r } = cast(t, 'Stinging Vitriol', 'Stinging Vitriol deals 2 damage to target opponent. That player reveals their hand. You choose a nonland card from it. They discard that card.', d => { if (ids(d).includes(bear.instanceId)) { offered = ids(d); return bear.instanceId; } return undefined; });
  check('cast', r.ok, r.error);
  check('2 damage and the nonland card discarded; the land is not offered', t.P(1).life === life - 2 && has(gy(t, 1), bear) && !offered.includes(land.instanceId), `${t.P(1).life}`);
}

section("Tsabo's Decree");
{
  const t = base();
  const inHand = mk(t, 1, 'hand', SC('Gob', 'Creature — Goblin', '', { p: '1', t: '1' })), elf = mk(t, 1, 'hand', SC('Elf', 'Creature — Elf', '', { p: '1', t: '1' }));
  const onBf = creature(t, 1, 'Boss', 2, 2, 'Creature — Goblin'), other = creature(t, 1, 'Cat', 2, 2, 'Creature — Cat'), mine = creature(t, 0, 'Mine', 1, 1, 'Creature — Goblin');
  const { r } = cast(t, "Tsabo's Decree", oracle.decree, d => (ids(d).includes(t.P(1).playerId) ? t.P(1).playerId : d.kind === 'text' ? 'Goblin' : undefined));
  check('cast', r.ok, r.error);
  check('their Goblin card is discarded, their Goblin destroyed; the rest stays', has(gy(t, 1), inHand) && has(hand(t, 1), elf) && has(gy(t, 1), onBf) && has(bf(t, 1), other) && has(bf(t, 0), mine));
}

section('Void');
{
  const t = base();
  const a = creature(t, 1, 'Two', 2, 2, 'Creature — Bear', { cmc: 2 }), b = creature(t, 0, 'MyTwo', 2, 2, 'Creature — Bear', { cmc: 2 }), c = creature(t, 1, 'Three', 2, 2, 'Creature — Bear', { cmc: 3 });
  const h = mk(t, 1, 'hand', SC('Bolt', 'Instant', '', { cmc: 2 })), k = mk(t, 1, 'hand', SC('Big', 'Sorcery', '', { cmc: 5 }));
  const { r } = cast(t, 'Void', oracle.voidT, d => (ids(d).includes(t.P(1).playerId) ? t.P(1).playerId : d.kind === 'number' ? 2 : undefined));
  check('cast', r.ok, r.error);
  check('mana value 2 creatures die and the card is discarded', has(gy(t, 1), a) && has(gy(t, 0), b) && has(bf(t, 1), c) && has(gy(t, 1), h) && has(hand(t, 1), k));
}

section('Judge Unworthy');
{
  const t = base(); const atk = creature(t, 1, 'Raider', 3, 3);
  t.game.combatState = { attackers: [{ instanceId: atk.instanceId, playerId: t.P(1).playerId, defenderId: t.P(0).playerId }], blockers: [] };
  top(t, 0, [SC('Big', 'Sorcery', '', { cmc: 4 }), BEAR('x'), BEAR('y')]);
  const c = card(t, 'Judge Unworthy', 'Instant', 'Choose target attacking or blocking creature. Scry 3, then reveal the top card of your library. Judge Unworthy deals damage equal to that card\u2019s mana value to that creature.');
  const r = play(t, c);
  check('cast', r.ok, r.error);
  check('4 damage from the revealed card kills the 3/3', has(gy(t, 1), atk), `${atk.damage}`);
}

section('Expel the Unworthy (not kicked: mana value 3 or less)');
{
  const t = base(); const small = creature(t, 1, 'Small', 2, 2, 'Creature — Bear', { cmc: 2 }), big = creature(t, 1, 'Huge', 6, 6, 'Creature — Bear', { cmc: 6 });
  const life = t.P(1).life; let offered = [];
  const { r } = cast(t, 'Expel the Unworthy', 'Kicker {2}{W}\nChoose target creature with mana value 3 or less. If this spell was kicked, instead choose target creature. Exile the chosen creature, then its controller gains life equal to its mana value.',
    d => { if (ids(d).includes(small.instanceId)) { offered = ids(d); return small.instanceId; } return ids(d).includes('no') ? 'no' : undefined; });
  check('cast', r.ok, r.error);
  check('the small creature is exiled, its controller gains 2; the big one was not offered', has(ex(t, 1), small) && t.P(1).life === life + 2 && !offered.includes(big.instanceId), `${t.P(1).life - life} ${offered.length}`);
  const e = compileEffectText('Choose target creature with mana value 3 or less. If this spell was kicked, instead choose target creature. Exile the chosen creature, then its controller gains life equal to its mana value.');
  check('kicked, any creature may be chosen', e.requirements[0].scope === 'target creature');
}

section('Arrow Storm');
for (const raid of [false, true]) {
  const t = base(); const life = t.P(1).life;
  const c = card(t, 'Arrow Storm', 'Sorcery', 'Arrow Storm deals 4 damage to any target.\nRaid — If you attacked this turn, instead Arrow Storm deals 5 damage to that permanent or player and the damage can\u2019t be prevented.');
  if (raid) { const s = creature(t, 0, 'Scout'); queueTriggers(t.game, { type: 'attacks', sourceId: s.instanceId, definitionId: s.definitionId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId }); }
  const r = play(t, c, at(t, 1));
  check('cast', r.ok, r.error);
  check(raid ? 'attacked: 5 damage' : 'no attack: 4 damage', t.P(1).life === life - (raid ? 5 : 4), `${life - t.P(1).life}`);
  check('prevention is not switched off afterwards', t.game.unpreventableTurn !== t.game.turnNumber);
}

section('Rules of Acquisition');
{
  const t = base(); stock(t, 0); stock(t, 1);
  const theirs = creature(t, 1, 'Prize');
  const c = card(t, 'Grab', 'Sorcery', 'Gain control of target nonland permanent an opponent controls. That opponent draws three cards.');
  play(t, c, at(t, theirs));
  check('you take it and its former controller draws three', has(bf(t, 0), theirs) && hand(t, 1).length === 3, `${hand(t, 1).length}`);
  const mine = creature(t, 0, 'Gift'); const h0 = hand(t).length;
  const c2 = card(t, 'Give', 'Sorcery', 'Target opponent gains control of target nonland permanent you control. If they do, you draw three cards.');
  play(t, c2, at(t, 1, mine));
  check('they get it and you draw three', has(bf(t, 1), mine) && hand(t).length === h0 + 3, `${hand(t).length - h0}`);
}

section('The End: {2} less at 5 life or less');
{
  const t = base(); const c = card(t, 'The End', 'Instant', 'This spell costs {2} less to cast if your life total is 5 or less.\n' + oracle.end, { cost: '{2}{B}{B}' });
  const now = () => costChanges(t.game, t.P(0), definitionFor(t.game, c), c).delta;
  t.P(0).life = 6; const at6 = now(); t.P(0).life = 5;
  check('6 life: full cost; 5 life: two less', at6 === 0 && now() === -2, `${at6} ${now()}`);
}

section('The End');
{
  const t = base(); stock(t, 1);
  const x = creature(t, 1, 'Twin'); const g = mk(t, 1, 'graveyard', BEAR('Twin')), h = mk(t, 1, 'hand', BEAR('Twin')), l = mk(t, 1, 'library', BEAR('Twin')), o = mk(t, 1, 'hand', BEAR('Other'));
  const before = hand(t, 1).length;
  const c = card(t, 'The End', 'Instant', oracle.end);
  const r = play(t, c, d => (d.kind === 'choose-many' ? ids(d) : ids(d).includes(x.instanceId) ? x.instanceId : undefined));
  check('cast', r.ok, r.error);
  check('the permanent and every same-named card are exiled', [x, g, h, l].every(y => has(ex(t, 1), y)), `${ex(t, 1).length}`);
  check('they draw one for the card from hand', hand(t, 1).length === before && has(hand(t, 1), o), `${hand(t, 1).length} ${before}`);
}

section('Uncovered Clues');
{
  const t = base(); const [a, b] = top(t, 0, [SC('One', 'Instant'), SC('Two', 'Sorcery'), BEAR('Body'), SC('Three', 'Instant')]);
  const { r } = cast(t, 'Uncovered Clues', oracle.clues, d => (d.kind === 'arrange' ? undefined : ids(d).includes(a.instanceId) ? [a.instanceId, b.instanceId] : undefined));
  check('cast', r.ok, r.error);
  check('two instant/sorcery cards to hand', has(hand(t), a) && has(hand(t), b) && hand(t).length === 2, `${hand(t).length}`);
}

section('Might of the Old Ways');
for (const coven of [true, false]) {
  const t = base(); stock(t, 0); const a = creature(t, 0, 'A', 1, 1); creature(t, 0, 'B', 2, 2); creature(t, 0, 'C', coven ? 4 : 2, 4);
  cast(t, 'Might of the Old Ways', oracle.coven, at(t, a));
  check(coven ? 'coven: +2/+2 and a card' : 'no coven: +2/+2, no card', effectivePower(a, definitionFor(t.game, a), t.game) === 3 && hand(t).length === (coven ? 1 : 0), `${hand(t).length}`);
}

section('Alaborn Zealot');
{
  const t = base(); const z = perm(t, 0, 'Alaborn Zealot', 'Creature — Human Soldier', 'When this creature blocks a creature, destroy both creatures.', { p: '1', t: '1' });
  const atk = creature(t, 1, 'Giant', 6, 6), bystander = creature(t, 1, 'Other');
  fire(t, { type: 'blocks', blockerId: z.instanceId, attackerId: atk.instanceId, sourceId: z.instanceId, controllerId: t.P(0).playerId });
  check('both are destroyed, nothing else', has(gy(t, 0), z) && has(gy(t, 1), atk) && has(bf(t, 1), bystander));
}

section('Silence the Believers');
{
  const t = base(); const a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), keep = creature(t, 1, 'C');
  const aura = perm(t, 1, 'Cloak', 'Enchantment — Aura', 'Enchant creature'); aura.attachedTo = a.instanceId; a.attachments = [aura.instanceId];
  const { r } = cast(t, 'Silence the Believers', oracle.silence, d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined));
  check('cast', r.ok, r.error);
  check('both targets and the Aura are exiled', has(ex(t, 1), a) && has(ex(t, 1), b) && has(ex(t, 1), aura) && has(bf(t, 1), keep));
}

section('Sword-Point Diplomacy');
{
  const t = base(); const [a, b, c] = top(t, 0, [BEAR('A'), BEAR('B'), BEAR('C')]); const life = t.P(1).life; let n = 0;
  const { r } = cast(t, 'Sword-Point Diplomacy', oracle.dip, d => (ids(d).includes('yes') ? (++n === 2 ? 'yes' : 'no') : undefined));
  check('cast', r.ok, r.error);
  check('the paid card is exiled, the others go to hand', has(hand(t), a) && has(ex(t, 0), b) && has(hand(t), c) && t.P(1).life === life - 3, `${hand(t).length} ${life - t.P(1).life}`);
}

section('Natural Balance');
{
  const t = base();
  const mine = []; for (let k = 0; k < 7; k++) mine.push(perm(t, 0, `M${k}`, 'Basic Land — Forest', ''));
  perm(t, 1, 'T0', 'Basic Land — Forest', ''); perm(t, 1, 'T1', 'Basic Land — Forest', '');
  for (let k = 0; k < 5; k++) mk(t, 1, 'library', SC(`Found${k}`, 'Basic Land — Island', ''));
  const { r } = cast(t, 'Natural Balance', oracle.balance);
  check('cast', r.ok, r.error);
  const lands = i => bf(t, i).filter(x => /Land/.test(definitionFor(t.game, x).typeLine)).length;
  check('seven lands down to five, two lands up to five', lands(0) === 5 && lands(1) === 5 && gy(t, 0).length >= 2, `${lands(0)} ${lands(1)}`);
}

section("Teferi's Realm");
{
  const t = base(); const realm = perm(t, 0, "Teferi's Realm", 'World Enchantment', "At the beginning of each player's upkeep, that player chooses artifact, creature, land, or non-Aura enchantment. All nontoken permanents of that type phase out.");
  const art = perm(t, 0, 'Trinket', 'Artifact', ''), c1 = creature(t, 1, 'Body');
  t.game.activePlayerId = t.P(1).playerId; t.game.phase = 'upkeep';
  fire(t, { type: 'upkeep', playerId: t.P(1).playerId, controllerId: t.P(1).playerId }, d => (ids(d).includes('Creature') ? 'Creature' : undefined));
  const gone = x => { const y = bf(t, 1).find(z => z.instanceId === x.instanceId); return !y || !!y.phasedOut; };
  check('the upkeep player chooses; creatures phase out, artifacts stay', asked.some(d => d.playerId === t.P(1).playerId) && gone(c1) && has(bf(t, 0), art) && has(bf(t, 0), realm), JSON.stringify([asked.length, t.game.log.slice(0, 3).map(e => e.text)]));
}

section("Tilonalli's Skinshifter");
{
  const t = base(); const s = perm(t, 0, "Tilonalli's Skinshifter", 'Creature — Human Shaman', 'Haste\nWhenever this creature attacks, it becomes a copy of another target nonlegendary attacking creature until end of turn.', { p: '0', t: '1' });
  const big = creature(t, 0, 'Wurm', 6, 6);
  t.game.combatState = { attackers: [s, big].map(c => ({ instanceId: c.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId })), blockers: [] };
  fire(t, { type: 'attacks', sourceId: s.instanceId, definitionId: s.definitionId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId }, at(t, big));
  check('it is a 6/6 copy', effectivePower(s, definitionFor(t.game, s), t.game) === 6, definitionFor(t.game, s)?.name);
}

section('Wall of Deceit');
{
  const t = base(); const w = perm(t, 0, 'Wall of Deceit', 'Creature — Wall', 'Defender\n{3}: Turn this creature face down.\nMorph {U}', { p: '0', t: '5' });
  for (let k = 0; k < 3; k++) refreshManaSource(t.game, t.P(0), perm(t, 0, `I${k}`, 'Basic Land — Island', '{T}: Add {U}.'));
  const r = activate(t, w, /face down/);
  check('activated', r.ok, r.error);
  const now = bf(t, 0).find(x => x.instanceId === w.instanceId);
  check('it is a face-down 2/2 that can turn up for {U}', now.faceDownKind === 'morph' && effectivePower(now, definitionFor(t.game, now), t.game) === 2 && now.castFlags?.turnUpCost === '{U}', `${now.faceDownKind}`);
}

section('Wood Sage');
{
  const t = base(); const w = perm(t, 0, 'Wood Sage', 'Creature — Human Druid', '{T}: Choose a creature card name. Reveal the top four cards of your library and put all of them with that name into your hand. Put the rest into your graveyard.', { p: '1', t: '1' });
  const [a, b, c, d0] = top(t, 0, [BEAR('Elk'), BEAR('Ox'), BEAR('Elk'), SC('Rock', 'Artifact')]);
  const r = activate(t, w, /creature card name/, d => (d.kind === 'text' ? 'elk' : undefined));
  check('activated and tapped', r.ok && bf(t, 0).find(x => x.instanceId === w.instanceId).tapped, r.error);
  check('the named cards to hand, the rest to the graveyard', has(hand(t), a) && has(hand(t), c) && has(gy(t), b) && has(gy(t), d0));
}

section('The Stone Brain');
{
  const t = base(); stock(t, 1);
  const s = perm(t, 0, 'The Stone Brain', 'Legendary Artifact', '{2}, {T}, Exile The Stone Brain: Choose a card name. Search target opponent\u2019s graveyard, hand, and library for up to four cards with that name and exile them. That player shuffles, then draws a card for each card exiled from their hand this way. Activate only as a sorcery.');
  for (let k = 0; k < 2; k++) refreshManaSource(t.game, t.P(0), perm(t, 0, `I${k}`, 'Basic Land — Island', '{T}: Add {U}.'));
  const g = mk(t, 1, 'graveyard', BEAR('Foe')), h = mk(t, 1, 'hand', BEAR('Foe')), l = mk(t, 1, 'library', BEAR('Foe')), o = mk(t, 1, 'hand', BEAR('Friend'));
  const r = activate(t, s, /card name/, d => (d.kind === 'text' ? 'Foe' : d.kind === 'choose-many' && ids(d).includes(g.instanceId) ? ids(d) : ids(d).includes(t.P(1).playerId) ? t.P(1).playerId : undefined));
  check('activated', r.ok, r.error);
  check('the Stone Brain is exiled as a cost', has(ex(t, 0), s));
  check('three Foes exiled, one card drawn for the one from hand', [g, h, l].every(x => has(ex(t, 1), x)) && has(hand(t, 1), o) && hand(t, 1).length === 2, `${ex(t, 1).length} ${hand(t, 1).length}`);
}

section('Daring Mechanic');
{
  const t = base(); const m = perm(t, 0, 'Daring Mechanic', 'Creature — Human Artificer', '{3}{W}: Put a +1/+1 counter on target Mount or Vehicle.', { p: '3', t: '3' });
  const car = perm(t, 0, 'Cart', 'Artifact — Vehicle', 'Crew 1', { p: '3', t: '3' }), horse = creature(t, 0, 'Mare', 2, 2, 'Creature — Horse Mount'), man = creature(t, 0, 'Man', 2, 2, 'Creature — Human');
  for (let k = 0; k < 4; k++) refreshManaSource(t.game, t.P(0), perm(t, 0, `P${k}`, 'Basic Land — Plains', '{T}: Add {W}.'));
  let offered = [];
  const r = activate(t, m, /Mount or Vehicle/, d => { if (ids(d).includes(car.instanceId)) { offered = ids(d); return car.instanceId; } return undefined; });
  check('activated', r.ok, r.error);
  const cart = bf(t, 0).find(x => x.instanceId === car.instanceId);
  check('the Vehicle gets the counter; the Mount was offered and the Human was not', cart.counters['+1/+1'] === 1 && offered.includes(horse.instanceId) && !offered.includes(man.instanceId), `${JSON.stringify(cart.counters)} ${offered.length}`);
}

section('Clash of Elements');
for (const onTop of [true, false]) {
  const t = base(); stock(t, 1); const x = creature(t, 1, 'Victim'); const life = t.P(1).life;
  cast(t, 'Clash of Elements', oracle.clash, d => (ids(d).includes(x.instanceId) ? x.instanceId : ids(d).includes('top') ? (onTop ? 'top' : 'bottom') : undefined));
  const l = lib(t, 1);
  check(onTop ? 'on top and 2 damage' : 'on the bottom, no damage', (onTop ? l[0] : l[l.length - 1]).instanceId === x.instanceId && t.P(1).life === life - (onTop ? 2 : 0), `${life - t.P(1).life}`);
}

section('Worlds Within Worlds');
{
  const t = base(); const mine = creature(t, 0, 'Old'), theirs = creature(t, 1, 'Older');
  const h = mk(t, 0, 'hand', BEAR('New')), h2 = mk(t, 1, 'hand', BEAR('Newer'));
  const { c, r } = cast(t, 'Worlds Within Worlds', oracle.worlds);
  check('cast', r.ok, r.error);
  check('hand creatures come in, the old ones end in hand', has(bf(t, 0), h) && has(bf(t, 1), h2) && has(hand(t, 0), mine) && has(hand(t, 1), theirs));
  check('the spell is exiled', has(ex(t, 0), c), gy(t).map(x => definitionFor(t.game, x)?.name).join());
}

section('Cry of the Carnarium');
{
  const t = base(); const small = creature(t, 1, 'Small'), big = creature(t, 1, 'Big', 5, 5);
  const fresh = mk(t, 0, 'graveyard', BEAR('Fresh')); fresh.fromBattlefieldTurn = t.game.turnNumber; const old = mk(t, 0, 'graveyard', BEAR('Old'));
  const { r } = cast(t, 'Cry of the Carnarium', oracle.carnarium);
  check('cast', r.ok, r.error);
  check('a creature killed by it is exiled; this turn\u2019s dead are exiled, older ones stay', has(ex(t, 1), small) && has(bf(t, 1), big) && has(ex(t, 0), fresh) && has(gy(t), old));
}

section('Rocket Launcher: only once you have had it since your turn began');
{
  const t = base(); const r0 = perm(t, 0, 'Rocket Launcher', 'Artifact', '{2}: This artifact deals 1 damage to any target. Destroy this artifact at the beginning of the next end step. Activate only if you\u2019ve controlled this artifact continuously since the beginning of your most recent turn.');
  for (let k = 0; k < 4; k++) refreshManaSource(t.game, t.P(0), perm(t, 0, `I${k}`, 'Basic Land — Island', '{T}: Add {U}.'));
  const L = () => bf(t, 0).find(x => x.instanceId === r0.instanceId);
  L().controlSinceTurn = t.game.turnNumber;
  check('the turn it arrives: refused', !activate(t, L(), /damage/, at(t, 1)).ok);
  L().controlSinceTurn = t.game.turnNumber - 1;
  const life = t.P(1).life; const r = activate(t, L(), /damage/, at(t, 1));
  check('later: 1 damage', r.ok && t.P(1).life === life - 1, r.error);
  // on another player's turn: judged from your own last turn
  const mineTurn = t.game.turnNumber; t.P(0).lastTurnB189A = mineTurn; t.game.turnNumber = mineTurn + 1; t.game.activePlayerId = t.P(1).playerId;
  L().controlSinceTurn = mineTurn; L().tapped = false;
  t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
  const again = activate(t, L(), /damage/, at(t, 1));
  check('arrived during your last turn: still refused on theirs', !again.ok && /most recent turn/.test(again.error || ''), again.error);
}

done();
