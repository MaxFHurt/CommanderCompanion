// Card rules batch 82 (agent B): each new wording played through the real game (effects-b192B.js).
//   node tests/node/b351.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(351);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword, resolveCombat } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { collectTriggers } from '../../src/engine/triggers.js';
import { attach } from '../../src/game/attachments.js';
import { goadersOf } from '../../src/engine/rules.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b192B-def-${++uid}`;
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
    if (d) { asked.push(d); let v = pick(d); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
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
const main = t => { t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main'; };
const def = (t, c) => definitionFor(t.game, c)?.name;
const pid = (t, i) => t.P(i).playerId;
const inLib = (t, i, c) => has(lib(t, i), c);
const card = (name, type, text = '', x = {}) => SC(name, type, text, x);
const LAND = () => card('Test Isle', 'Land');
const perm = (t, i, name, type, text, x = {}) => mk(t, i, 'battlefield', card(name, type, text, x));
const enter = (t, c, pick) => fire(t, { type: 'enters-battlefield', sourceId: c.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Creature', definitionId: c.definitionId }, pick);
const mana = (t, i = 0) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: pid(t, i), color: c, delta: 30, amount: 30 }); };
const life = (t, i = 0) => t.P(i).life;
/** Cast a card from P0's hand through the real game. */
const cast = (t, s, pick) => {
  const c = mk(t, 0, 'hand', { ...s, mana_cost: s.mana_cost || '{1}' }); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick);
  if (!r.ok) console.log('cast: ' + r.error);
  return { c, r };
};
const src = (t, i, name, text, type = 'Enchantment', x = {}) => perm(t, i, name, type, text, x);
const step = (t, i, phase) => { t.game.activePlayerId = pid(t, i); t.game.phase = phase; };
const red = (n = 'Imp') => SC(n, 'Creature — Imp', '', { p: '3', t: '3', colors: ['R'] });
const comp = (text, name) => compileEffectText(text, { sourceName: name });
const fx = (t, text, name, bindings = {}) => { const r = comp(text, name); applyEffects(t.game, pid(t, 0), r.effects, { onEvent: e => queueTriggers(t.game, e), ...bindings }); settle(t); return r; };
const oneTurn = (t) => {};
const st = (t, i, o = {}) => (t.P(i).statuses = o);
const endStep = (t, i = 0, pick) => { step(t, i, 'ending'); fire(t, { type: 'end-step', playerId: pid(t, i) }, pick); };
const upkeep = (t, i = 0, pick) => { step(t, i, 'upkeep'); fire(t, { type: 'upkeep', playerId: pid(t, i) }, pick); };
const give = (t, i, name) => mk(t, i, 'hand', BEAR(name));
const sorcery = (t, name, text, pick) => { main(t); return cast(t, card(name, 'Sorcery', text), d => (d.options?.find(o => o.label === 'P2')?.id) ?? pick?.(d)); };
const ans = re => d => (d.kind === 'choose-one' ? d.options.find(o => re.test(o.label))?.id : undefined);

const castEv = (t, i, extra) => ({ type: 'spell-cast', playerId: pid(t, i), controllerId: pid(t, i), fromZone: 'hand', typeLine: 'Creature — Bear', manaValue: 2, sourceId: 'nobody', ...extra });
section("Urza's Bauble");
{
  const t = base(); main(t);
  const b = perm(t, 0, "Urza's Bauble", 'Artifact', "{T}, Sacrifice this artifact: Look at a card at random in target player's hand. You draw a card at the beginning of the next turn's upkeep.");
  give(t, 1, 'Secret Bear');
  const h = hand(t);
  const r = activate(t, b, /random/, d => d.options?.find(o => o.label === 'P2')?.id);
  check('activates', r.ok, r.error);
  check('looks at a random card of the chosen player', t.game.log.some(e => /looks at a card at random in P2.s hand: Secret Bear/.test(e.text)));
  check('no draw yet', hand(t) === h);
  t.autoPass = true; t.end(0);
  check('draws at the next turn\u2019s upkeep', hand(t) === h + 1, `${h} ${hand(t)}`);
}

section('Nine-Lives Familiar');
const FAM = card('Nine-Lives Familiar', 'Creature — Cat', 'This creature enters with eight revival counters on it if you cast it.\nWhen this creature dies, if it had a revival counter on it, return it to the battlefield with one fewer revival counter on it at the beginning of the next end step.', { p: '1', t: '1' });
{
  const t = base(); main(t);
  const { c } = cast(t, FAM);
  const on = bf(t, 0).find(x => x.instanceId === c.instanceId);
  check('cast: eight revival counters', on?.counters?.revival === 8, JSON.stringify(on?.counters));
  die(t, on);
  check('dies: stays in the graveyard until the end step', has(gy(t), c));
  endStep(t);
  const back = bf(t, 0).find(x => x.instanceId === c.instanceId);
  check('returns with seven', back?.counters?.revival === 7, JSON.stringify(back?.counters));
  die(t, back); endStep(t);
  check('returns with six', bf(t, 0).find(x => x.instanceId === c.instanceId)?.counters?.revival === 6);
}
{
  const t = base(); main(t);
  const c = mk(t, 0, 'battlefield', FAM);
  die(t, c); endStep(t);
  check('no counter (not cast): stays dead', has(gy(t), c) && !has(bf(t, 0), c));
}

section('Court of Ambition');
const COURT = 'When this enchantment enters, you become the monarch.\nAt the beginning of your upkeep, each opponent loses 3 life unless they discard a card. If you\'re the monarch, instead each opponent loses 6 life unless they discard two cards.';
{
  const t = base(); perm(t, 0, 'Court of Ambition', 'Enchantment', COURT);
  give(t, 1, 'A'); const l = life(t, 1);
  upkeep(t, 0, ans(/^Lose/));
  check('not monarch, chooses life: loses 3', life(t, 1) === l - 3 && hand(t, 1) === 1, `${l} ${life(t, 1)}`);
  upkeep(t, 0, ans(/^Discard/));
  check('discards one instead', life(t, 1) === l - 3 && hand(t, 1) === 0, `${life(t, 1)} ${hand(t, 1)}`);
}
{
  const t = base(); perm(t, 0, 'Court of Ambition', 'Enchantment', COURT);
  t.P(0).statuses = ['Monarch'];
  give(t, 1, 'A'); const l = life(t, 1);
  upkeep(t, 0);
  check('monarch, one card only: loses 6, keeps the card', life(t, 1) === l - 6 && hand(t, 1) === 1, `${l} ${life(t, 1)} ${hand(t, 1)}`);
  give(t, 1, 'B'); give(t, 1, 'C');
  upkeep(t, 0, ans(/^Discard/));
  check('monarch: discards two', life(t, 1) === l - 6 && hand(t, 1) === 1, `${life(t, 1)} ${hand(t, 1)}`);
}

section("Ral, Crackling Wit -10");
{
  const t = base(); main(t);
  const r = fx(t, 'Draw three cards. You get an emblem with "Instant and sorcery spells you cast have storm."', 'Ral, Crackling Wit');
  check('compiles', r.supported);
  check('emblem and three cards', (t.P(0).emblems || []).length === 1 && hand(t) === 3, `${hand(t)}`);
  const n = hand(t);
  cast(t, card('Test Bolt', 'Instant', 'Draw a card.'), undefined);
  check('first spell of the turn: no copies', hand(t) === n + 1, `${n} ${hand(t)}`);
  cast(t, card('Test Zap', 'Instant', 'Draw a card.'), undefined);
  check('second instant has storm: one copy', hand(t) === n + 3, `${n} ${hand(t)}`);
  const m = hand(t);
  cast(t, BEAR('Storm Bear'));
  check('creature spells do not storm', (t.game.stack || []).length === 0 && named(t, 0, 'Storm Bear').length === 1 && hand(t) === m);
}

section('Professor Onyx -8');
{
  const t = base(); main(t);
  give(t, 1, 'A'); give(t, 1, 'B');
  const l = life(t, 1);
  const w = perm(t, 0, 'Professor Onyx', 'Legendary Planeswalker — Liliana', "−8: Each opponent may discard a card. If they don't, they lose 3 life. Repeat this process six more times.", { loyalty: '8' }); w.counters = { loyalty: 8 };
  const r = activate(t, w, /opponent/);
  check('activates', r.ok, r.error);
  check('seven rounds: discards two cards (chosen first), loses 15', life(t, 1) === l - 15 && hand(t, 1) === 0, `${l} ${life(t, 1)} ${hand(t, 1)}`);
  check('you lose nothing', life(t, 0) === 40);
}

section('Oblivion Sower');
{
  const t = base(); main(t);
  const old = mk(t, 1, 'exile', card('Old Isle', 'Land'));
  const cards = top(t, 1, [card('Top Isle', 'Land'), BEAR('X1'), card('Top Peak', 'Land'), BEAR('X2')]);
  const sow = card('Oblivion Sower', 'Creature — Eldrazi', 'When you cast this spell, target opponent exiles the top four cards of their library, then you may put any number of land cards that player owns from exile onto the battlefield under your control.', { p: '5', t: '8' });
  cast(t, sow, d => d.options?.find(o => o.label === 'P2')?.id);
  check('the three lands of theirs come to your battlefield', ['Old Isle', 'Top Isle', 'Top Peak'].every(n => named(t, 0, n).length === 1), bf(t, 0).map(c => def(t, c)).join(','));
  check('the other two stay exiled', t.P(1).deck.exile.length === 2);
}

section('Settle the Wreckage');
{
  const t = base(); main(t);
  const a = creature(t, 1, 'Attacker', 2, 2), b = creature(t, 1, 'Also', 2, 2), idle = creature(t, 1, 'Idle', 2, 2);
  t.game.combatState = { attackers: [{ instanceId: a.instanceId }, { instanceId: b.instanceId }], defenders: [], blocks: {} };
  top(t, 1, [card('Plains A', 'Basic Land — Plains'), card('Plains B', 'Basic Land — Plains'), card('Plains C', 'Basic Land — Plains')]);
  sorcery(t, 'Settle the Wreckage', 'Exile all attacking creatures target player controls. That player may search their library for that many basic land cards, put those cards onto the battlefield tapped, then shuffle.');
  check('attackers exiled, others stay', !has(bf(t, 1), a) && !has(bf(t, 1), b) && has(bf(t, 1), idle), bf(t, 1).map(c => def(t, c)).join(','));
  const lands = bf(t, 1).filter(c => /^Plains/.test(def(t, c)));
  check('two basic lands, tapped', lands.length === 2 && lands.every(c => c.tapped), `${lands.length}`);
}

section('Druid of Purification');
{
  const t = base(); main(t);
  const mine = perm(t, 0, 'My Relic', 'Artifact', ''), a = perm(t, 1, 'Their Relic', 'Artifact', ''), b = perm(t, 1, 'Their Charm', 'Enchantment', ''), c = perm(t, 1, 'Their Other', 'Artifact', '');
  const d = perm(t, 0, 'Druid of Purification', 'Creature — Human Druid', 'When this creature enters, starting with you, each player may choose an artifact or enchantment you don\'t control. Destroy each permanent chosen this way.', { p: '2', t: '2' });
  enter(t, d);
  check('one pick each, both of theirs', has(bf(t, 0), mine) && [a, b, c].filter(x => has(bf(t, 1), x)).length === 1, bf(t, 1).map(x => def(t, x)).join(','));
}

section('Slaughter the Strong');
{
  const t = base(); main(t);
  creature(t, 0, 'Big', 5, 5); const s1 = creature(t, 0, 'Two', 2, 2), s2 = creature(t, 0, 'Two2', 2, 2), s3 = creature(t, 0, 'Three', 3, 3);
  creature(t, 1, 'Huge', 7, 7); creature(t, 1, 'One', 1, 1);
  sorcery(t, 'Slaughter the Strong', 'Each player chooses any number of creatures they control with total power 4 or less, then sacrifices all other creatures they control.');
  check('yours: kept total power 4 or less', bf(t, 0).length === 2 && has(bf(t, 0), s1) && has(bf(t, 0), s2), bf(t, 0).map(x => def(t, x)).join(','));
  check('theirs: the big one is sacrificed', bf(t, 1).length === 1 && def(t, bf(t, 1)[0]) === 'One');
}

section('Agitator Ant');
{
  const t = base(); main(t);
  const mine = creature(t, 0, 'Mine', 2, 2), theirs = creature(t, 1, 'Theirs', 2, 2);
  const ant = perm(t, 0, 'Agitator Ant', 'Creature — Insect', 'At the beginning of your end step, each player may put two +1/+1 counters on a creature they control. Goad each creature that had counters put on it this way.', { p: '2', t: '2' });
  endStep(t, 0, d => d.options?.find(o => /^(Mine|Theirs)$/.test(o.label))?.id);
  const m = bf(t, 0).find(c => c.instanceId === mine.instanceId), th = bf(t, 1).find(c => c.instanceId === theirs.instanceId);
  check('both got counters and are goaded', m.counters['+1/+1'] === 2 && th.counters['+1/+1'] === 2 && JSON.stringify(th).includes('goad'), JSON.stringify(th));
}


section("Descendants' Path");
const PATH = 'At the beginning of your upkeep, reveal the top card of your library. If it\'s a creature card that shares a creature type with a creature you control, you may cast it without paying its mana cost. If you don\'t cast it, put it on the bottom of your library.';
{
  const t = base(); perm(t, 0, "Descendants' Path", 'Enchantment', PATH); creature(t, 0, 'Mate', 2, 2, 'Creature — Elf Warrior');
  const [elf] = top(t, 0, [SC('Kin', 'Creature — Elf', '', { p: '1', t: '1', cost: '{5}', cmc: 5 })]);
  upkeep(t, 0, ans(/^Cast/));
  check('shares a type: cast free', named(t, 0, 'Kin').length === 1, bf(t, 0).map(c => def(t, c)).join(','));
  const [other] = top(t, 0, [SC('Stranger', 'Creature — Goblin', '', { p: '1', t: '1' })]);
  upkeep(t, 0, ans(/^Cast/));
  check('no shared type: goes to the bottom, not asked', lib(t)[lib(t).length - 1].instanceId === other.instanceId && named(t, 0, 'Stranger').length === 0);
  const [elf2] = top(t, 0, [SC('Kin2', 'Creature — Elf', '', { p: '1', t: '1' })]);
  upkeep(t, 0, ans(/bottom/));
  check('declined: bottom', lib(t)[lib(t).length - 1].instanceId === elf2.instanceId);
}

section('Powerbalance');
const BAL = 'Whenever an opponent casts a spell, you may reveal the top card of your library. If you do, you may cast that card without paying its mana cost if the two spells have the same mana value.';
{
  const t = base(); perm(t, 0, 'Powerbalance', 'Enchantment', BAL); main(t);
  top(t, 0, [SC('Two Drop', 'Creature — Bear', '', { p: '2', t: '2', cmc: 2, cost: '{1}{G}' })]);
  fire(t, castEv(t, 1, { manaValue: 3 }), ans(/^Reveal|^Cast/));
  check('different mana value: stays on top', def(t, lib(t)[0]) === 'Two Drop' && !named(t, 0, 'Two Drop').length);
  fire(t, castEv(t, 1, { manaValue: 2 }), ans(/^Reveal|^Cast/));
  check('same mana value: cast free', named(t, 0, 'Two Drop').length === 1, bf(t, 0).map(c => def(t, c)).join(','));
}

section('Planetarium of Wan Shi Tong');
const PLANET = '{1}, {T}: Scry 2.\nWhenever you scry or surveil, look at the top card of your library. You may cast that card without paying its mana cost. Do this only once each turn.';
{
  const t = base(); perm(t, 0, 'Planetarium of Wan Shi Tong', 'Legendary Artifact', PLANET); main(t);
  top(t, 0, [BEAR('First'), BEAR('Second')]);
  fire(t, { type: 'scry', playerId: pid(t, 0), controllerId: pid(t, 0), amount: 2 }, ans(/top$/));
  check('declined: stays on top', def(t, lib(t)[0]) === 'First');
  fire(t, { type: 'surveil', playerId: pid(t, 0), controllerId: pid(t, 0), amount: 1 }, ans(/^Cast/));
  check('cast free', named(t, 0, 'First').length === 1);
  fire(t, { type: 'scry', playerId: pid(t, 0), controllerId: pid(t, 0), amount: 1 }, ans(/^Cast/));
  check('only once each turn', named(t, 0, 'Second').length === 0 && def(t, lib(t)[0]) === 'Second');
  fire(t, { type: 'scry', playerId: pid(t, 1), controllerId: pid(t, 1), amount: 1 }, ans(/^Cast/));
  check('not on an opponent\u2019s scry', asked.length === 0);
}

section('The Key to the Vault');
const KEY = 'Whenever equipped creature deals combat damage to a player, look at that many cards from the top of your library. You may exile a nonland card from among them. Put the rest on the bottom of your library in a random order. You may cast the exiled card without paying its mana cost.\nEquip {2}{U}';
{
  const t = base(); const k = perm(t, 0, 'The Key to the Vault', 'Legendary Artifact — Equipment', KEY); main(t);
  const who = creature(t, 0, 'Wielder', 3, 3); k.attachedTo = who.instanceId;
  const cards = top(t, 0, [card('Isle', 'Land'), BEAR('Prize'), BEAR('Spare'), BEAR('Deep')]);
  fire(t, { type: 'combat-damage-player', sourceId: who.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 3 }, d => d.options?.find(o => o.label === 'Prize')?.id ?? ans(/^Cast/)(d));
  check('cast the exiled card free', named(t, 0, 'Prize').length === 1, bf(t, 0).map(c => def(t, c)).join(','));
  check('only three looked at; the rest went to the bottom', def(t, lib(t)[0]) === 'Deep' && lib(t).slice(-2).map(c => def(t, c)).sort().join() === 'Isle,Spare');
}

section('Jodah, the Unifier');
const JODAH = 'Legendary creatures you control get +X/+X, where X is the number of legendary creatures you control.\nWhenever you cast a legendary spell from your hand, exile cards from the top of your library until you exile a legendary nonland card with lesser mana value. You may cast that card without paying its mana cost. Put the rest on the bottom of your library in a random order.';
{
  const t = base(); const j = perm(t, 0, 'Jodah, the Unifier', 'Legendary Creature — Human Wizard', JODAH, { p: '5', t: '5' }); main(t);
  check('anthem: one legendary creature gets +1/+1', effectivePower(j, definitionFor(t.game, j), t.game) === 6, `${effectivePower(j, definitionFor(t.game, j), t.game)}`);
  top(t, 0, [BEAR('Plain'), SC('Big Legend', 'Legendary Creature — Bear', '', { p: '2', t: '2', cmc: 6 }), SC('Small Legend', 'Legendary Creature — Bear', '', { p: '2', t: '2', cmc: 2, cost: '{2}' }), BEAR('After')]);
  fire(t, castEv(t, 0, { typeLine: 'Legendary Creature — God', manaValue: 6 }), ans(/^Cast/));
  check('finds the first lesser legendary and casts it', named(t, 0, 'Small Legend').length === 1, bf(t, 0).map(c => def(t, c)).join(','));
  check('the passed cards went to the bottom', def(t, lib(t)[0]) === 'After' && lib(t).slice(-2).map(c => def(t, c)).sort().join() === 'Big Legend,Plain', lib(t).slice(-3).map(c => def(t, c)).join(','));
  fire(t, castEv(t, 0, { typeLine: 'Legendary Creature — God', manaValue: 6, fromZone: 'command' }), ans(/^Cast/));
  check('not when cast from the command zone', asked.length === 0);
}

section("Dragonhawk, Fate's Tempest");
const HAWK = 'Flying\nWhenever Dragonhawk enters or attacks, exile the top X cards of your library, where X is the number of creatures you control with power 4 or greater. You may play those cards until your next end step. At the beginning of your next end step, Dragonhawk deals 2 damage to each opponent for each of those cards that are still exiled.';
{
  const t = base(); creature(t, 0, 'Fatty', 4, 4); main(t);
  const h = perm(t, 0, "Dragonhawk, Fate's Tempest", 'Legendary Creature — Bird Dragon', HAWK, { p: '4', t: '4' });
  top(t, 0, [BEAR('One'), BEAR('Two'), BEAR('Three')]);
  enter(t, h);
  const ex = t.P(0).deck.exile.map(c => def(t, c)).sort().join();
  check('two creatures with power 4: two cards exiled, playable', ex === 'One,Two' && t.P(0).deck.exile.every(c => c.playPermission?.playerId === pid(t, 0)), ex);
  const l = life(t, 1);
  endStep(t, 0);
  check('2 damage per card still exiled', life(t, 1) === l - 4, `${l} ${life(t, 1)}`);
}

section("Semester's End");
{
  const t = base(); main(t);
  const a = creature(t, 0, 'Pupil', 2, 2); const w = perm(t, 0, 'Test Walker', 'Legendary Planeswalker — Test', '', { loyalty: '3' }); w.counters = { loyalty: 1 };
  cast(t, card("Semester's End", 'Instant', 'Exile any number of target creatures and/or planeswalkers you control. At the beginning of the next end step, return each of them to the battlefield under its owner\'s control. Each of them enters with an additional +1/+1 counter on it if it\'s a creature and an additional loyalty counter on it if it\'s a planeswalker.'));
  check('both exiled', !has(bf(t, 0), a) && !has(bf(t, 0), w));
  endStep(t, 0);
  const a2 = bf(t, 0).find(c => c.instanceId === a.instanceId), w2 = bf(t, 0).find(c => c.instanceId === w.instanceId);
  check('creature returns with a +1/+1 counter', a2?.counters?.['+1/+1'] === 1, JSON.stringify(a2?.counters));
  check('planeswalker returns with loyalty plus one', w2?.counters?.loyalty === 4, JSON.stringify(w2?.counters));
}

section('Mana Sculpt');
const SCULPT = 'Counter target spell. If you control a Wizard, add an amount of {C} equal to the amount of mana spent to cast that spell at the beginning of your next main phase.';
for (const wizard of [true, false]) {
  const t = base(); main(t);
  if (wizard) creature(t, 0, 'Sage', 1, 1, 'Creature — Human Wizard');
  const bear = mk(t, 1, 'hand', SC('Costly', 'Creature — Bear', '', { p: '2', t: '2', cost: '{3}', cmc: 3 }));
  const c = mk(t, 0, 'hand', card('Mana Sculpt', 'Instant', SCULPT, { cost: '{1}' }));
  step(t, 1, 'precombat-main'); mana(t, 1); mana(t, 0);
  const r = t.ctl.dispatch({ type: 'play', instanceId: bear.instanceId }, t.as(1));
  for (let n = 0; n < 4 && t.game.flow.priority?.holderId === pid(t, 1); n++) t.do(1, { type: 'pass' });
  const r2 = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  settle(t);
  check(`${wizard ? 'Wizard' : 'no Wizard'}: the spell is countered`, r.ok && r2.ok && has(gy(t, 1), bear), `${r.error} ${r2.error}`);
  const later = (t.game.delayedTriggers || []).filter(x => x.effects.some(e => e.kind === 'b192B-sculpt-mana'));
  check(wizard ? 'three colorless mana waits for your next main phase' : 'no mana without a Wizard', wizard ? later.length === 1 && later[0].effects[0].amount === 3 : later.length === 0, JSON.stringify(later.map(x => x.effects)));
}

section('Ghoulish Impetus');
{
  const t = base(); main(t);
  const host = creature(t, 1, 'Host', 2, 2), next = creature(t, 1, 'Next', 2, 2);
  const aura = perm(t, 0, 'Ghoulish Impetus', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1, has deathtouch, and is goaded.\nWhen enchanted creature dies, return this card to the battlefield at the beginning of the next end step.');
  aura.attachedTo = host.instanceId; moveCard(t.game, host.instanceId, 'battlefield', {});
  die(t, bf(t, 1).find(c => c.instanceId === host.instanceId));
  check('the Aura is in the graveyard', has(gy(t, 0), aura), bf(t, 0).map(c => def(t, c)).join(','));
  endStep(t, 0);
  const back = bf(t, 0).find(c => c.instanceId === aura.instanceId);
  check('returns at the next end step on another creature', back?.attachedTo === next.instanceId, JSON.stringify(back));
}

section('Redoubled Stormsinger');
{
  const t = base(); main(t);
  const s = perm(t, 0, 'Redoubled Stormsinger', 'Creature — Orc Wizard', 'First strike\nWhenever this creature attacks, for each creature token you control that entered this turn, create a tapped and attacking token that\'s a copy of that token. At the beginning of the next end step, sacrifice those tokens.', { p: '4', t: '4' });
  applyEffects(t.game, pid(t, 0), comp('Create a 3/3 green Beast creature token.').effects, {});
  const old = creature(t, 0, 'Old Token', 1, 1); old.token = true; old.enteredTurn = -1;
  fire(t, { type: 'attacks', sourceId: s.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1) });
  const beasts = named(t, 0, 'Beast');
  check('one copy of the new token, tapped', beasts.length === 2 && beasts.some(c => c.tapped), `${beasts.length}`);
  check('the older token is not copied', named(t, 0, 'Old Token').length === 1);
  endStep(t, 0);
  check('the copy is sacrificed at the end step', named(t, 0, 'Beast').length === 1);
}

section('Cloudstone Curio');
const CURIO = 'Whenever a nonartifact permanent you control enters, you may return another permanent you control that shares a permanent type with it to its owner\'s hand.';
{
  const t = base(); perm(t, 0, 'Cloudstone Curio', 'Artifact', CURIO); main(t);
  const old = creature(t, 0, 'Old Bear'), rock = perm(t, 0, 'Rock', 'Artifact', ''), isle = perm(t, 0, 'Test Isle', 'Land', '');
  const nu = creature(t, 0, 'New Bear');
  enter(t, nu);
  check('returns another creature, not the entering one', !has(bf(t, 0), old) && has(bf(t, 0), nu) && has(bf(t, 0), rock) && has(bf(t, 0), isle), bf(t, 0).map(c => def(t, c)).join(','));
  check('only creatures were offered for the creature', asked[asked.length - 1].options.every(o => /Bear/.test(o.label)), JSON.stringify(asked.map(d => d.options.map(o => o.label))));
}

section('Starfall Invocation');
const STAR = 'Gift a card (You may promise an opponent a gift as you cast this spell. If you do, they draw a card before its other effects.)\nDestroy all creatures. If the gift was promised, return a creature card put into your graveyard this way to the battlefield under your control.';
for (const gift of [true, false]) {
  const t = base(); main(t);
  const a = creature(t, 0, 'Mine'), b = creature(t, 1, 'Theirs');
  cast(t, card('Starfall Invocation', 'Sorcery', STAR), d => (/gift|promise/i.test(`${d.title} ${d.prompt}`) ? (d.options ? d.options[gift ? d.options.findIndex(o => !/^no|don/i.test(o.label)) : d.options.findIndex(o => /^no|don/i.test(o.label))]?.id : gift) : undefined));
  if (gift) check('gift promised: your creature returns, theirs stays dead', has(bf(t, 0), a) && has(gy(t, 1), b), `${bf(t, 0).map(c => def(t, c))} ${JSON.stringify(asked.map(d => d.title))}`);
  else check('no gift: nothing returns', has(gy(t, 0), a) && has(gy(t, 1), b));
}

section('Court of Cunning');
const CUN = 'When this enchantment enters, you become the monarch.\nAt the beginning of your upkeep, any number of target players each mill two cards. If you\'re the monarch, each of those players mills ten cards instead.';
{
  const t = base(); perm(t, 0, 'Court of Cunning', 'Enchantment', CUN);
  const n = lib(t, 1).length, m = lib(t, 0).length;
  upkeep(t, 0, d => (d.kind === 'choose-many' ? [pid(t, 1)] : undefined));
  check('only the chosen player mills two', lib(t, 1).length === n - 2 && lib(t, 0).length === m, `${n} ${lib(t, 1).length}`);
  t.P(0).statuses = ['Monarch'];
  upkeep(t, 0, d => (d.kind === 'choose-many' ? [pid(t, 1)] : undefined));
  check('monarch: ten', lib(t, 1).length === n - 12, `${lib(t, 1).length}`);
}

section('Mimic Vat');
const VAT = 'Imprint — Whenever a nontoken creature dies, you may exile that card. If you do, return each other card exiled with this artifact to its owner\'s graveyard.\n{3}, {T}: Create a token that\'s a copy of a card exiled with this artifact. It gains haste. Exile it at the beginning of the next end step.';
{
  const t = base(); const vat = perm(t, 0, 'Mimic Vat', 'Artifact', VAT); main(t);
  const a = creature(t, 1, 'First'), b = creature(t, 1, 'Second', 3, 3);
  die(t, a, ans(/^Exile/));
  check('the dead creature is exiled with the Vat', t.P(1).deck.exile.some(c => c.instanceId === a.instanceId), t.P(1).deck.exile.map(c => def(t, c)).join() + '|' + gy(t, 1).map(c => def(t, c)).join());
  die(t, b, ans(/^Exile/));
  check('the newer card stays, the other one goes to the graveyard', t.P(1).deck.exile.length === 1 && t.P(1).deck.exile[0].instanceId === b.instanceId && has(gy(t, 1), a), t.P(1).deck.exile.map(c => def(t, c)).join() + '|' + gy(t, 1).map(c => def(t, c)).join());
  mana(t);
  const r = activate(t, vat, /copy/);
  const tok = named(t, 0, 'Second')[0];
  check('token copy of the exiled card with haste', r.ok && tok?.token && cardHasKeyword(tok, definitionFor(t.game, tok), 'Haste', t.game), r.error);
  endStep(t, 0);
  check('the token is exiled at the next end step', named(t, 0, 'Second').length === 0);
}

section('Pantlaza, Sun-Favored');
const PANT = 'Whenever Pantlaza or another Dinosaur you control enters, you may discover X, where X is that creature\'s toughness. Do this only once each turn.';
{
  const t = base(); perm(t, 0, 'Pantlaza, Sun-Favored', 'Legendary Creature — Dinosaur', PANT, { p: '4', t: '4' }); main(t);
  top(t, 0, [SC('Found', 'Creature — Bear', '', { p: '2', t: '2', cmc: 3, cost: '{3}' })]);
  const d1 = creature(t, 0, 'Raptor', 2, 3, 'Creature — Dinosaur'), d2 = creature(t, 0, 'Raptor2', 2, 3, 'Creature — Dinosaur');
  enter(t, d1, ans(/Not now/));
  check('declined: nothing', named(t, 0, 'Found').length === 0);
  enter(t, d2, ans(/Discover 3|Cast/));
  check('can still discover 3 later this turn', named(t, 0, 'Found').length === 1, bf(t, 0).map(c => def(t, c)).join());
  enter(t, d1);
  check('only once each turn', asked.length === 0, JSON.stringify(asked.map(d => d.prompt)));
}

section('Aerial Extortionist');
const AERIAL = 'Flying\nWhenever this creature enters or deals combat damage to a player, exile up to one target nonland permanent. For as long as that card remains exiled, its owner may cast it.\nWhenever another player casts a spell from anywhere other than their hand, draw a card.';
{
  const t = base(); const bird = perm(t, 0, 'Aerial Extortionist', 'Creature — Bird Soldier', AERIAL, { p: '4', t: '3' }); main(t);
  const victim = creature(t, 1, 'Victim');
  enter(t, bird, d => d.options?.find(o => o.label === 'Victim')?.id);
  const c = t.P(1).deck.exile.find(x => x.instanceId === victim.instanceId);
  check('exiled; its owner may cast it', c?.playPermission?.playerId === pid(t, 1) && c.playPermission.castOnly, JSON.stringify(c?.playPermission));
  const h = hand(t);
  fire(t, castEv(t, 1, { fromZone: 'exile' }));
  check('an opponent casting from exile: draw', hand(t) === h + 1, `${h} ${hand(t)}`);
  fire(t, castEv(t, 1, { fromZone: 'hand' }));
  check('from hand: no draw', hand(t) === h + 1);
}

section('Thunderclap Drake');
{
  const t = base(); main(t); t.P(0).commanders[0].castCount = 2;
  fx(t, 'When you next cast an instant or sorcery spell this turn, copy it for each time you\'ve cast your commander from the command zone this game. You may choose new targets for the copies.', 'Thunderclap Drake');
  const h = hand(t);
  cast(t, card('Test Bolt', 'Instant', 'Draw a card.'));
  check('two commander casts: two copies', hand(t) === h + 3, `${h} ${hand(t)}`);
}

section('statics and other abilities of the same cards');
{
  const t = base(); main(t);
  const host = creature(t, 1, 'Host', 2, 2);
  const aura = perm(t, 0, 'Ghoulish Impetus', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1, has deathtouch, and is goaded.\nWhen enchanted creature dies, return this card to the battlefield at the beginning of the next end step.');
  attach(t.game, aura.instanceId, host.instanceId);
  const h = bf(t, 1).find(c => c.instanceId === host.instanceId), d = definitionFor(t.game, h);
  check('Ghoulish Impetus: +1/+1 and deathtouch', effectivePower(h, d, t.game) === 3 && effectiveToughness(h, d, t.game) === 3 && cardHasKeyword(h, d, 'Deathtouch', t.game), [effectivePower(h, d, t.game), effectiveToughness(h, d, t.game), cardHasKeyword(h, d, 'Deathtouch', t.game)].join());
  check('Ghoulish Impetus: goaded', goadersOf(t.game, h, pid(t, 1)).has(pid(t, 0)));
}
{
  const t = base(); main(t);
  const ral = perm(t, 0, 'Ral, Crackling Wit', 'Legendary Planeswalker — Ral', 'Whenever you cast a noncreature spell, put a loyalty counter on Ral.\n+1: Create a 1/1 blue and red Otter creature token with prowess.', { loyalty: '4' }); ral.counters = { loyalty: 4 };
  cast(t, card('Test Bolt', 'Instant', 'Draw a card.'));
  check('Ral: a noncreature spell adds loyalty', ral.counters.loyalty === 5 || bf(t, 0).find(c => c.instanceId === ral.instanceId).counters.loyalty === 5, JSON.stringify(ral.counters));
}
{
  const t = base(); main(t);
  perm(t, 0, 'Thunderclap Drake', 'Creature — Drake', 'Flying\nInstant and sorcery spells you cast cost {1} less to cast.', { p: '2', t: '1' });
  const c = mk(t, 0, 'hand', card('Costly Bolt', 'Instant', 'Draw a card.', { cost: '{1}{U}' }));
  t.edit({ kind: 'mana', playerId: pid(t, 0), color: 'U', delta: 1, amount: 1 });
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  check('Thunderclap Drake: instants cost {1} less', r.ok, r.error);
}

done();
