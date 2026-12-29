// Card rules batch 75 (agent B): each new wording played through the real game (effects-b185B.js).
//   node tests/node/b330.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(330);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { definitionFor, moveCard, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b330-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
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
// The printed cards (Scryfall data), trimmed to what the test needs.
const CARD = {
  turn: ['Turn the Earth', 'Instant', "Choose up to three target cards in graveyards. The owners of those cards shuffle them into their libraries. You gain 2 life.\nFlashback {1}{G} (You may cast this card from your graveyard for its flashback cost. Then exile it.)"],
  waltz: ['Sinister Waltz', 'Sorcery', 'Choose three target creature cards in your graveyard. Return two of them at random to the battlefield and put the other on the bottom of your library.'],
  grim: ['Grim Return', 'Instant', 'Choose target creature card in a graveyard that was put there from the battlefield this turn. Put that card onto the battlefield under your control.'],
  ritual: ['Druidic Ritual', 'Sorcery', 'You may mill three cards. Then return up to one creature card and up to one land card from your graveyard to your hand. (To mill a card, put the top card of your library into your graveyard.)'],
  catas: ['Catastrophe', 'Sorcery', "Destroy all lands or all creatures. Creatures destroyed this way can't be regenerated."],
  virtus: ["Virtus's Maneuver", 'Sorcery', 'For each player, choose friend or foe. Each friend returns a creature card from their graveyard to their hand. Each foe sacrifices a creature of their choice.'],
};
const cast = (t, key, pick) => {
  asked = [];
  const [name, type, text] = CARD[key];
  const c = mk(t, 0, 'hand', SC(name, type, text, { cost: '{0}', colors: ['G'] }));
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick);
  return { c, r };
};
const activate = (t, c, match, pick) => {
  asked = [];
  const row = abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
  if (!row) return { ok: false, error: 'no ability' };
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0));
  if (r.ok) settle(t, pick);
  return r;
};
const byLabel = (d, re) => d.options.find(o => re.test(o.label))?.id;
const perm = (t, i, name, type, text, x = {}) => mk(t, i, 'battlefield', SC(name, type, text, x));

section('Turn the Earth');
{
  const t = base(); const a = mk(t, 0, 'graveyard', BEAR('Mine')), b = mk(t, 1, 'graveyard', BEAR('Theirs')); const life = t.P(0).life;
  let n = 0;
  const { r } = cast(t, 'turn', d => (n++ === 0 ? byLabel(d, /Mine/) : n === 2 ? byLabel(d, /Theirs/) : null));
  check('cast', r.ok, r.error);
  check('both cards went into their owners\' libraries', has(lib(t, 0), a) && has(lib(t, 1), b));
  check('gain 2', t.P(0).life === life + 2, `${life} -> ${t.P(0).life}`);
}

section('Sinister Waltz');
{
  const t = base(); const cs = ['A', 'B', 'C'].map(n => mk(t, 0, 'graveyard', BEAR(n)));
  const { r } = cast(t, 'waltz');
  check('two return, one to the bottom of the library', r.ok && cs.filter(c => has(bf(t, 0), c)).length === 2 && cs.filter(c => has(lib(t), c)).length === 1, r.error);
  check('it is at the bottom', cs.some(c => lib(t)[lib(t).length - 1].instanceId === c.instanceId));
}

section('Grim Return');
{
  const t = base(); const fresh = creature(t, 1, 'Fresh'); const old = mk(t, 1, 'graveyard', BEAR('Old'));
  moveCard(t.game, fresh.instanceId, 'graveyard');
  cast(t, 'grim');
  check('only the one that left the battlefield this turn returns, under my control', has(bf(t, 0), fresh) && has(gy(t, 1), old));
}

section('Druidic Ritual');
{
  const t = base(); const [c1, l1] = top(t, 0, [BEAR('Top'), SC('Wild', 'Land')]); top(t, 0, []);
  const before = lib(t).length;
  cast(t, 'ritual', d => (d.kind === 'confirm' ? true : undefined));
  check('mills three and returns a creature and a land', lib(t).length === before - 4 && has(t.P(0).deck.hand, c1) && has(t.P(0).deck.hand, l1), `${before} -> ${lib(t).length}`);
  const t2 = base(); top(t2, 0, [BEAR()]); const g = mk(t2, 0, 'graveyard', BEAR('Old')); const n2 = lib(t2).length;
  cast(t2, 'ritual', d => (d.kind === 'confirm' ? false : undefined));
  check('declined mill: nothing milled, still returns from the graveyard', lib(t2).length === n2 - 1 && has(t2.P(0).deck.hand, g));
}

section('Catastrophe');
{
  for (const lands of [true, false]) {
    const t = base(); const c = creature(t, 1, 'Guy'); const l = mk(t, 1, 'battlefield', SC('Field', 'Land'));
    cast(t, 'catas', d => (d.kind === 'confirm' ? lands : undefined));
    check(lands ? 'lands only' : 'creatures only', has(gy(t, 1), l) === lands && has(gy(t, 1), c) === !lands);
  }
}

section("Virtus's Maneuver");
{
  const t = base(); const mine = mk(t, 0, 'graveyard', BEAR('Dead')); const my = creature(t, 0, 'Alive'); const theirs = creature(t, 1, 'Foe');
  cast(t, 'virtus', d => (d.kind === 'confirm' ? /P1/.test(d.prompt) : undefined));
  check('friend returns a card, keeps creatures', has(t.P(0).deck.hand, mine) && has(bf(t, 0), my));
  check('foe sacrifices a creature', has(gy(t, 1), theirs));
}

section('Kaya, Orzhov Usurper −5');
{
  const t = base(); const k = perm(t, 0, 'Kaya, Orzhov Usurper', 'Legendary Planeswalker — Kaya', '−5: Kaya deals damage to target player equal to the number of cards that player owns in exile and you gain that much life.', { loyalty: '6' });
  k.counters = { loyalty: 6 };
  mk(t, 1, 'exile', BEAR()); mk(t, 1, 'exile', BEAR()); mk(t, 1, 'exile', BEAR()); mk(t, 0, 'exile', BEAR());
  const a = t.P(1).life, b = t.P(0).life;
  const r = activate(t, k, /exile/, d => byLabel(d, /P2/));
  check('3 damage and 3 life (their exiled cards only)', r.ok && t.P(1).life === a - 3 && t.P(0).life === b + 3, `${r.error} ${a}->${t.P(1).life} ${b}->${t.P(0).life}`);
}

section('Curse of the Pierced Heart');
{
  const t = base(); const curse = perm(t, 0, 'Curse of the Pierced Heart', 'Enchantment — Aura Curse', "Enchant player\nAt the beginning of enchanted player's upkeep, this Aura deals 1 damage to that player or a planeswalker that player controls.");
  curse.attachedTo = t.P(1).playerId; curse.enchantedPlayerId = t.P(1).playerId;
  t.game.activePlayerId = t.P(1).playerId; t.game.phase = 'upkeep';
  const life = t.P(1).life, mine = t.P(0).life;
  fire(t, { type: 'upkeep', playerId: t.P(1).playerId });
  check('1 damage to the enchanted player', t.P(1).life === life - 1 && t.P(0).life === mine, `${life} -> ${t.P(1).life}`);
  const w = perm(t, 1, 'Walker', 'Legendary Planeswalker — Test', '', { loyalty: '3' }); w.counters = { loyalty: 3 };
  fire(t, { type: 'upkeep', playerId: t.P(1).playerId }, d => byLabel(d, /Walker/));
  check('or to their planeswalker', Number(w.counters.loyalty) === 2 && t.P(1).life === life - 1, `${w.counters.loyalty}`);
}

section('Blinding Angel');
{
  const t = base(); const a = perm(t, 0, 'Blinding Angel', 'Creature — Angel', 'Flying\nWhenever this creature deals combat damage to a player, that player skips their next combat phase.', { p: '2', t: '4', keywords: ['Flying'] });
  fire(t, { type: 'combat-damage-player', playerId: t.P(1).playerId, sourceId: a.instanceId, controllerId: t.P(0).playerId, amount: 2 });
  check('the damaged player will skip combat', t.P(1).skipNextCombatB183A === true && !t.P(0).skipNextCombatB183A);
}

section('Myr Custodian');
{
  const t = base(); const m = perm(t, 0, 'Myr Custodian', 'Artifact Creature — Myr', 'When this creature enters, scry 2. Then each opponent may scry 1.', { p: '2', t: '3' });
  fire(t, { type: 'enters-battlefield', sourceId: m.instanceId, definitionId: m.definitionId, controllerId: t.P(0).playerId });
  check('both players are asked about their own libraries', asked.some(d => d.playerId === t.P(0).playerId) && asked.some(d => d.playerId === t.P(1).playerId), asked.map(d => d.title).join(' / '));
}

section('Resplendent Marshal');
{
  const TEXT = 'Flying\nWhen this creature enters or dies, you may exile another creature card from your graveyard. When you do, put a +1/+1 counter on each creature you control other than this creature that shares a creature type with the exiled card.';
  const t = base(); const m = perm(t, 0, 'Resplendent Marshal', 'Creature — Angel Warrior', TEXT, { p: '3', t: '3' });
  const bear = creature(t, 0, 'Bear'), war = creature(t, 0, 'Fighter', 1, 1, 'Creature — Human Warrior'), foe = creature(t, 1, 'Enemy Bear'), dead = mk(t, 0, 'graveyard', BEAR('Corpse'));
  fire(t, { type: 'enters-battlefield', sourceId: m.instanceId, definitionId: m.definitionId, controllerId: t.P(0).playerId });
  check('card exiled, the Bear gets a counter, others do not', has(ex(t), dead) && bear.counters['+1/+1'] === 1 && !war.counters?.['+1/+1'] && !foe.counters?.['+1/+1'] && !m.counters?.['+1/+1']);
  const t2 = base(); const m2 = perm(t2, 0, 'Resplendent Marshal', 'Creature — Angel Warrior', TEXT, { p: '3', t: '3' }); const b2 = creature(t2, 0, 'Bear'); const d2 = mk(t2, 0, 'graveyard', BEAR());
  fire(t2, { type: 'enters-battlefield', sourceId: m2.instanceId, definitionId: m2.definitionId, controllerId: t2.P(0).playerId }, d => (d.allowNone ? null : undefined));
  check('declined: nothing happens', has(gy(t2), d2) && !b2.counters?.['+1/+1']);
}

section('Leatherhead');
{
  const TEXT = 'Trample\nLeatherhead enters with a hexproof counter on her.\nWhenever Leatherhead deals combat damage to a player, you may remove a counter from her. When you do, destroy target artifact or enchantment that player controls.';
  const t = base(); const l = perm(t, 0, 'Leatherhead, Swamp Stalker', 'Legendary Creature — Crocodile Mutant Rogue', TEXT, { p: '4', t: '4' });
  l.counters = { hexproof: 1 };
  const art = perm(t, 1, 'Rock', 'Artifact', ''), own = perm(t, 0, 'My Rock', 'Artifact', '');
  const ev = { type: 'combat-damage-player', playerId: t.P(1).playerId, sourceId: l.instanceId, controllerId: t.P(0).playerId, amount: 4 };
  fire(t, ev);
  check('counter removed, their artifact destroyed (not mine)', !l.counters.hexproof && has(gy(t, 1), art) && has(bf(t, 0), own));
  const art2 = perm(t, 1, 'Rock Two', 'Artifact', '');
  fire(t, ev);
  check('no counter left: nothing destroyed', has(bf(t, 1), art2));
  const t3 = base(); const l3 = mk(t3, 0, 'hand', SC('Leatherhead, Swamp Stalker', 'Legendary Creature — Crocodile Mutant Rogue', TEXT, { p: '4', t: '4', cost: '{0}' }));
  t3.ctl.dispatch({ type: 'play', instanceId: l3.instanceId }, t3.as(0)); settle(t3);
  check('she enters with the hexproof counter', bf(t3, 0).find(c => c.instanceId === l3.instanceId)?.counters?.hexproof === 1);
}

section('Spirit Bonds');
{
  const TEXT = 'Whenever a nontoken creature you control enters, you may pay {W}. If you do, create a 1/1 white Spirit creature token with flying.\n{0}, Sacrifice a Spirit: Target non-Spirit creature gains indestructible until end of turn.';
  const t = base(); const s = perm(t, 0, 'Spirit Bonds', 'Enchantment', TEXT);
  const ghost = creature(t, 0, 'Ghost', 1, 1, 'Creature — Spirit'), bear = creature(t, 0, 'Bear'), ghost2 = creature(t, 1, 'Other Ghost', 1, 1, 'Creature — Spirit');
  let labels = [];
  const r = activate(t, s, /non-Spirit/, d => (d.targeting ? (labels = d.options.map(o => o.label), byLabel(d, /Bear/)) : undefined));
  check('Spirit sacrificed as the cost, the Bear is indestructible', r.ok && has(gy(t), ghost) && cardHasKeyword(bear, definitionFor(t.game, bear), 'indestructible', t.game), r.error);
  check('Spirits are not offered as targets', labels.length === 1 && !labels.some(x => /Ghost/.test(x)), labels.join(','));
}

section('Shadowfax');
{
  const TEXT = 'Horses you control have haste.\nWhenever Shadowfax attacks, you may put a creature card with lesser power from your hand onto the battlefield tapped and attacking.';
  const t = base(); const s = perm(t, 0, 'Shadowfax, Lord of Horses', 'Legendary Creature — Horse', TEXT, { p: '4', t: '4' });
  const small = mk(t, 0, 'hand', BEAR('Small')), big = mk(t, 0, 'hand', SC('Big', 'Creature — Giant', '', { p: '4', t: '4' }));
  t.game.phase = 'combat'; t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: s.instanceId, defenderId: t.P(1).playerId }], defenders: [t.P(1).playerId], blocks: {} };
  let labels = [];
  fire(t, { type: 'attacks', sourceId: s.instanceId, controllerId: t.P(0).playerId, defendingPlayer: t.P(1).playerId }, d => { if (d.kind === 'choose-one') labels = d.options.map(o => o.label); return undefined; });
  check('only lesser power offered', labels.length === 1 && /Small/.test(labels[0]), labels.join(','));
  const c = bf(t, 0).find(x => x.instanceId === small.instanceId);
  check('it is tapped and attacking', !!c && c.tapped && t.game.combatState.attackers.some(a => a.instanceId === small.instanceId) && has(t.P(0).deck.hand, big));
  const horse = creature(t, 0, 'Pony', 1, 1, 'Creature — Horse'); horse.enteredTurn = t.game.turnNumber;
  check('other Horses have haste', cardHasKeyword(horse, definitionFor(t.game, horse), 'haste', t.game));
  const bear = creature(t, 0, 'Bear');
  check('a Bear does not', !cardHasKeyword(bear, definitionFor(t.game, bear), 'haste', t.game));
}

section('Jet, Rebel Leader');
{
  const TEXT = 'Whenever Jet attacks, look at the top five cards of your library. You may put a creature card with mana value 3 or less from among them onto the battlefield tapped and attacking. Put the rest on the bottom of your library in a random order.';
  const t = base(); const j = perm(t, 0, 'Jet, Rebel Leader', 'Legendary Creature — Human Rebel Ally', TEXT, { p: '3', t: '3' });
  const cards = top(t, 0, [BEAR('Cheap', { cmc: 2 }), BEAR('Dear', { cmc: 4 }), SC('L1', 'Land'), SC('L2', 'Land'), SC('L3', 'Land'), BEAR('Sixth', { cmc: 1 })]);
  t.game.phase = 'combat'; t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: j.instanceId, defenderId: t.P(1).playerId }], defenders: [t.P(1).playerId], blocks: {} };
  let labels = [];
  fire(t, { type: 'attacks', sourceId: j.instanceId, controllerId: t.P(0).playerId, defendingPlayer: t.P(1).playerId }, d => { if (d.kind === 'choose-one') labels = d.options.map(o => o.label); return undefined; });
  check('only the cheap creature of the top five is offered', labels.length === 1 && /Cheap/.test(labels[0]), labels.join(','));
  check('it attacks; sixth card is now on top', t.game.combatState.attackers.some(a => a.instanceId === cards[0].instanceId) && has(bf(t, 0), cards[0]) && lib(t)[0].instanceId === cards[5].instanceId);
  check('the other four went to the bottom', cards.slice(1, 5).every(c => lib(t).slice(-4).some(x => x.instanceId === c.instanceId)));
}

section('Ryan Sinclair');
{
  const TEXT = "Whenever Ryan attacks, exile cards from the top of your library until you exile a nonland card. You may cast the exiled card without paying its mana cost if it's a spell with mana value less than or equal to Ryan's power. Put the exiled cards not cast this way on the bottom of your library in a random order.";
  const run = cmc => {
    const t = base(); const r = perm(t, 0, 'Ryan Sinclair', 'Legendary Creature — Human', TEXT, { p: '2', t: '2' });
    const cards = top(t, 0, [SC('L1', 'Land'), BEAR('Hit', { cmc }), BEAR('Below', { cmc: 1 })]);
    fire(t, { type: 'attacks', sourceId: r.instanceId, controllerId: t.P(0).playerId, defendingPlayer: t.P(1).playerId });
    return { t, cards };
  };
  const a = run(2);
  check('mana value 2 with power 2: cast free', has(bf(a.t, 0), a.cards[1]), JSON.stringify(a.t.game.flow.op?.type));
  check('the land went to the bottom, next card is on top', lib(a.t)[lib(a.t).length - 1].instanceId === a.cards[0].instanceId && lib(a.t)[0].instanceId === a.cards[2].instanceId);
  const b = run(3);
  check('mana value 3: not cast, both to the bottom', !has(bf(b.t, 0), b.cards[1]) && lib(b.t).slice(-2).some(c => c.instanceId === b.cards[1].instanceId) && !has(ex(b.t), b.cards[1]));
}

section('Spectral Arcanist');
{
  const TEXT = 'Flying\nWhen this creature enters, you may cast an instant or sorcery spell with mana value less than or equal to the number of Spirits you control from a graveyard without paying its mana cost. If that spell would be put into a graveyard, exile it instead.';
  for (const owner of [0, 1]) {
    const t = base(); const a = perm(t, 0, 'Spectral Arcanist', 'Creature — Spirit Wizard', TEXT, { p: '3', t: '2' });
    const bolt = mk(t, owner, 'graveyard', SC('Cheap Spell', 'Instant', 'You gain 3 life.', { cmc: 1, cost: '{W}' }));
    const dear = mk(t, owner, 'graveyard', SC('Dear Spell', 'Sorcery', 'You gain 9 life.', { cmc: 2, cost: '{1}{W}' }));
    const life = t.P(0).life; let labels = [];
    fire(t, { type: 'enters-battlefield', sourceId: a.instanceId, definitionId: a.definitionId, controllerId: t.P(0).playerId }, d => { if (d.allowNone) labels = d.options.map(o => o.label); return undefined; });
    check(`${owner ? "opponent's" : 'own'} graveyard: cast with one Spirit, only mana value 1`, labels.length === 1 && t.P(0).life === life + 3, `${labels} ${life}->${t.P(0).life}`);
    check('the spell is exiled afterwards; the other stays', has(ex(t, owner), bolt) && has(gy(t, owner), dear));
  }
}

section('Black Widow, Super Spy');
{
  const TEXT = "Menace\nWhenever Black Widow deals combat damage to a player, that player exiles cards from the top of their library until they exile a nonland card. You may put a +1/+1 counter on Black Widow. If you don't, you may cast the exiled nonland card until end of turn and mana of any type can be spent to cast that spell.";
  for (const counter of [true, false]) {
    const t = base(); const w = perm(t, 0, 'Black Widow, Super Spy', 'Legendary Creature — Human Spy Hero', TEXT, { p: '2', t: '2' });
    const cards = top(t, 1, [SC('L1', 'Land'), BEAR('Loot', { cmc: 2, cost: '{1}{G}' })]);
    fire(t, { type: 'combat-damage-player', playerId: t.P(1).playerId, sourceId: w.instanceId, controllerId: t.P(0).playerId, amount: 2 }, d => (d.kind === 'confirm' ? counter : undefined));
    check(counter ? 'counter taken, no permission' : 'no counter, may cast this turn', has(ex(t, 1), cards[0]) && has(ex(t, counter ? 1 : 0), cards[1])
      && !!w.counters?.['+1/+1'] === counter && !!cards[1].playPermission === !counter, JSON.stringify(cards[1].playPermission));
    if (!counter) check('the permission is mine, for a cast with any mana', cards[1].playPermission.playerId === t.P(0).playerId && cards[1].playPermission.anyMana);
  }
}

section('Cait, Cage Brawler');
{
  const TEXT = "During your turn, Cait has indestructible.\nWhenever Cait attacks, you and defending player each draw a card, then discard a card. Put two +1/+1 counters on Cait if you discarded the card with the greatest mana value among those cards or tied for greatest.";
  for (const [mine, theirs, want] of [[5, 1, 2], [1, 5, 0], [3, 3, 2]]) {
    const t = base(); const c = perm(t, 0, 'Cait, Cage Brawler', 'Legendary Creature — Human Warrior', TEXT, { p: '2', t: '2' });
    const [a] = top(t, 0, [BEAR('M', { cmc: mine })]), [b] = top(t, 1, [BEAR('T', { cmc: theirs })]);
    t.game.phase = 'combat'; t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: c.instanceId, defenderId: t.P(1).playerId }], defenders: [t.P(1).playerId], blocks: {} };
    fire(t, { type: 'attacks', sourceId: c.instanceId, controllerId: t.P(0).playerId, defendingPlayer: t.P(1).playerId });
    check(`${mine} vs ${theirs}: both discard, ${want} counters`, has(gy(t, 0), a) && has(gy(t, 1), b) && Number(c.counters?.['+1/+1'] || 0) === want, `${c.counters?.['+1/+1']}`);
    if (mine === 5) {
      check('indestructible on your turn', cardHasKeyword(c, definitionFor(t.game, c), 'indestructible', t.game));
      t.game.activePlayerId = t.P(1).playerId;
      check('not on theirs', !cardHasKeyword(c, definitionFor(t.game, c), 'indestructible', t.game));
    }
  }
}

section('Knight-Errant of Eos');
{
  const TEXT = 'Convoke\nWhen this creature enters, look at the top six cards of your library. You may reveal up to two creature cards with mana value X or less from among them, where X is the number of creatures that convoked this creature. Put the revealed cards into your hand, then shuffle.';
  const t = base(); const k = perm(t, 0, 'Knight-Errant of Eos', 'Creature — Human Knight', TEXT, { p: '4', t: '4' });
  k.convokedB158C = ['x', 'y'];
  const cards = top(t, 0, [BEAR('Two', { cmc: 2 }), BEAR('Three', { cmc: 3 }), BEAR('One', { cmc: 1 })]);
  let labels = [];
  fire(t, { type: 'enters-battlefield', sourceId: k.instanceId, definitionId: k.definitionId, controllerId: t.P(0).playerId }, d => { if (d.kind === 'choose-many') labels = d.options.map(o => o.label); return undefined; });
  check('X = 2 convokers: mana value 2 or less to hand', has(t.P(0).deck.hand, cards[0]) && has(t.P(0).deck.hand, cards[2]) && has(lib(t), cards[1]), labels.join(','));
}

section('Scholarship Sponsor');
{
  const TEXT = 'When this creature enters, each player who controls fewer lands than the player who controls the most lands searches their library for a number of basic land cards less than or equal to the difference, puts those cards onto the battlefield tapped, then shuffles.';
  const t = base(); const s = perm(t, 0, 'Scholarship Sponsor', 'Creature — Human Advisor', TEXT, { p: '3', t: '3' });
  for (let i = 0; i < 3; i++) mk(t, 1, 'battlefield', SC('Field', 'Land'));
  mk(t, 0, 'battlefield', SC('Field', 'Land'));
  const n0 = bf(t, 0).length, n1 = bf(t, 1).length;
  fire(t, { type: 'enters-battlefield', sourceId: s.instanceId, definitionId: s.definitionId, controllerId: t.P(0).playerId });
  const got = bf(t, 0).slice(n0);
  check('the player two lands behind gets two basics, tapped; the leader none', got.length === 2 && got.every(c => c.tapped) && bf(t, 1).length === n1, `${got.length} ${bf(t, 1).length - n1}`);
}

section('Super-Adaptoid');
{
  const TEXT = "Super-Adaptoid's power is equal to the number of legendary creatures you control.\nWhenever Super-Adaptoid enters or attacks, choose another target creature. If that creature has haste and Super-Adaptoid doesn't, put a haste counter on Super-Adaptoid. Do the same for flying, first strike, double strike, deathtouch, indestructible, lifelink, menace, reach, trample, and vigilance.";
  const t = base(); const s = perm(t, 0, 'Super-Adaptoid', 'Legendary Artifact Creature — Robot Villain', TEXT, { p: '*', t: '4' });
  creature(t, 1, 'Flyer', 2, 2, 'Creature — Bird', { text: 'Flying, lifelink', keywords: ['Flying', 'Lifelink'] });
  fire(t, { type: 'enters-battlefield', sourceId: s.instanceId, definitionId: s.definitionId, controllerId: t.P(0).playerId }, d => byLabel(d, /Flyer/));
  const d = definitionFor(t.game, s);
  check('flying and lifelink counters only', s.counters?.flying === 1 && s.counters?.lifelink === 1 && !s.counters?.haste && cardHasKeyword(s, d, 'flying', t.game), JSON.stringify(s.counters));
  check('power counts legendary creatures', effectivePower(s, d, t.game) === 1, `${effectivePower(s, d, t.game)}`);
}

section('near misses stay by hand');
for (const s of ['That player skips their next untap step and combat phase.', 'Destroy all lands or all artifacts.', 'Choose up to three target cards in graveyards. Exile them.', 'Target non-Zombie creature gains indestructible until end of turn and draws.'])
  check(`by hand: ${s}`, !compileEffectText(s, { sourceName: 'Test Card' }).supported);

done();
