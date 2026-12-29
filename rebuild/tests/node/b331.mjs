// Card rules batch 75 (agent C): each new wording played through the real game (effects-b185C.js).
//   node tests/node/b331.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(331);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b185C-def-${++uid}`;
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

const def = (t, c) => definitionFor(t.game, c)?.name;
const pid = (t, i) => t.P(i).playerId;
const inLib = (t, i, c) => has(lib(t, i), c);
const card = (name, type, text = '', x = {}) => SC(name, type, text, x);
const LAND = () => card('Test Isle', 'Land');
const perm = (t, i, name, type, text, x = {}) => mk(t, i, 'battlefield', card(name, type, text, x));
const enter = (t, c, pick) => fire(t, { type: 'enters-battlefield', sourceId: c.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Creature', definitionId: c.definitionId }, pick);

section('Jadelight Ranger');
{
  const TEXT = 'When this creature enters, it explores, then it explores again.';
  const t = base(); main(t);
  const [a, b] = top(t, 0, [BEAR('First'), LAND()]);
  const j = creature(t, 0, 'Jadelight Ranger', 2, 1, 'Creature — Merfolk Scout Ranger', { text: TEXT });
  enter(t, j, d => (d.kind === 'confirm' ? true : undefined));
  check('nonland then land: one counter, the first binned, the land to hand', j.counters['+1/+1'] === 1 && has(gy(t), a) && has(t.P(0).deck.hand, b), JSON.stringify([j.counters, gy(t).length, hand(t)]));
  const t2 = base(); main(t2);
  const [c, d2] = top(t2, 0, [BEAR('Keeper'), LAND()]);
  const j2 = creature(t2, 0, 'Jadelight Ranger', 2, 1, 'Creature — Merfolk Scout Ranger', { text: TEXT });
  enter(t2, j2, d => (d.kind === 'confirm' ? false : undefined));
  check('kept on top: the same card is explored twice', j2.counters['+1/+1'] === 2 && lib(t2)[0].instanceId === c.instanceId && inLib(t2, 0, d2), JSON.stringify(j2.counters));
}

section('Torsten');
{
  const TEXT = 'When Torsten enters, reveal the top seven cards of your library. Put any number of creature and/or land cards from among them into your hand and the rest on the bottom of your library in a random order.\nWhen Torsten dies, create seven 1/1 white Soldier creature tokens.';
  const t = base(); main(t);
  const seven = top(t, 0, [BEAR('A'), LAND(), card('Zap', 'Instant'), BEAR('B'), card('Rock', 'Artifact'), LAND(), card('Aura', 'Enchantment')]);
  const c = creature(t, 0, 'Torsten, Founder of Benalia', 7, 7, 'Legendary Creature — Human Soldier', { text: TEXT });
  const size = lib(t).length;
  enter(t, c, d => (d.kind === 'choose-many' ? [seven[0].instanceId, seven[1].instanceId] : undefined));
  const q = asked.find(d => d.kind === 'choose-many');
  check('only the four creature and land cards are offered', q?.options.length === 4, q?.options.map(o => o.label).join());
  check('the two picked go to hand, five to the bottom', hand(t) === 2 && lib(t).length === size - 2 && lib(t).slice(-5).every(x => seven.some(s => s.instanceId === x.instanceId)), `${hand(t)} ${size} ${lib(t).length}`);
}

section('Timesifter');
{
  const TEXT = "At the beginning of each upkeep, each player exiles the top card of their library. The player who exiled the card with the greatest mana value takes an extra turn after this one. If two or more players' cards are tied for greatest, the tied players repeat this process until the tie is broken.";
  const t = base(); main(t);
  perm(t, 0, 'Timesifter', 'Artifact', TEXT, { cmc: 5 });
  top(t, 0, [card('Three', 'Instant', '', { cmc: 3 }), card('One', 'Instant', '', { cmc: 1 })]);
  top(t, 1, [card('Three', 'Instant', '', { cmc: 3 }), card('Five', 'Instant', '', { cmc: 5 })]);
  fire(t, { type: 'upkeep', playerId: pid(t, 1), controllerId: pid(t, 1) });
  check('a tie repeats, then the higher card wins the extra turn', JSON.stringify(t.game.extraTurnQueue) === JSON.stringify([pid(t, 1)]) && t.P(0).deck.exile.length === 2 && t.P(1).deck.exile.length === 2, JSON.stringify([t.game.extraTurnQueue, t.P(0).deck.exile.length]));
}

section('Moonshae Pixie');
{
  const TEXT = 'Flying\nWhen this creature enters, draw cards equal to the number of opponents who were dealt combat damage this turn.';
  const run = hit => {
    const t = base(); main(t);
    const a = creature(t, 0, 'Cub');
    if (hit) fire(t, { type: 'combat-damage-player', playerId: pid(t, 1), sourceId: a.instanceId, definitionId: a.definitionId, controllerId: pid(t, 0), amount: 2 });
    const p = creature(t, 0, 'Moonshae Pixie', 2, 2, 'Creature — Faerie', { text: TEXT });
    const h = hand(t); enter(t, p); return hand(t) - h;
  };
  check('one opponent was hit: draw one', run(true) === 1);
  check('nobody was hit: draw nothing', run(false) === 0);
}

section("Warrior's Resolve");
{
  const TEXT = 'Creatures you control have training.\nAt the beginning of your end step, if you control a creature with a +1/+1 counter on it that attacked this turn, draw a card.';
  const run = (counter, attacked) => {
    const t = base(); main(t);
    perm(t, 0, "Warrior's Resolve", 'Enchantment', TEXT);
    const a = creature(t, 0, 'Cub');
    if (counter) a.counters = { '+1/+1': 1 };
    if (attacked) a.attackedTurn = t.game.turnNumber;
    const h = hand(t); fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) }); return hand(t) - h;
  };
  check('counter and attacked: draw', run(true, true) === 1);
  check('attacked without a counter: no draw', run(false, true) === 0);
  check('counter but did not attack: no draw', run(true, false) === 0);
  const t = base(); main(t);
  perm(t, 0, "Warrior's Resolve", 'Enchantment', TEXT);
  const small = creature(t, 0, 'Cub'), big = creature(t, 0, 'Ogre', 5, 5);
  t.game.combatState = { attackers: [{ instanceId: small.instanceId, defenderId: pid(t, 1) }, { instanceId: big.instanceId, defenderId: pid(t, 1) }], blocks: {} };
  fire(t, { type: 'attacks', sourceId: small.instanceId, controllerId: pid(t, 0), playerId: pid(t, 0), defenderId: pid(t, 1) });
  check('the granted training is applied', small.counters['+1/+1'] === 1, JSON.stringify(small.counters));
}

section('Scythe Specter');
{
  const TEXT = 'Flying\nWhenever this creature deals combat damage to a player, each opponent discards a card. Each player who discarded a card with the greatest mana value among cards discarded this way loses life equal to that mana value.';
  const t = base(); main(t);
  const s = creature(t, 0, 'Scythe Specter', 4, 4, 'Creature — Specter', { text: TEXT });
  const big = mk(t, 1, 'hand', card('Big', 'Instant', '', { cmc: 4 })); mk(t, 1, 'hand', card('Small', 'Instant', '', { cmc: 1 }));
  const l0 = t.P(0).life, l1 = t.P(1).life;
  fire(t, { type: 'combat-damage-player', playerId: pid(t, 1), sourceId: s.instanceId, definitionId: s.definitionId, controllerId: pid(t, 0), amount: 4 }, d => (d.options?.some(o => o.id === big.instanceId) ? big.instanceId : undefined));
  check('the opponent discards their pick and loses 4', has(gy(t, 1), big) && hand(t, 1) === 1 && t.P(1).life === l1 - 4 && t.P(0).life === l0, `${t.P(1).life} ${l1}`);
  check('the opponent is the one asked', asked.some(d => d.playerId === pid(t, 1)));
}

section('Damocles Base');
{
  const TEXT = 'Flying, deathtouch\nWhenever Damocles Base deals combat damage to a player, that player faces a villainous choice — They sacrifice a nontoken creature of their choice, or they lose 2 life and you draw two cards.\nCrew 3';
  const run = sac => {
    const t = base(); main(t);
    const s = creature(t, 0, 'Damocles Base, Sword of Kang', 5, 5, 'Legendary Artifact Creature — Vehicle', { text: TEXT });
    const v = creature(t, 1, 'Victim');
    const h = hand(t), l = t.P(1).life;
    fire(t, { type: 'combat-damage-player', playerId: pid(t, 1), sourceId: s.instanceId, definitionId: s.definitionId, controllerId: pid(t, 0), amount: 5 }, d => (d.kind === 'confirm' ? sac : undefined));
    return { t, v, drew: hand(t) - h, lost: l - t.P(1).life };
  };
  const a = run(true), b = run(false);
  check('sacrifice: the creature goes, no life, no cards', has(gy(a.t, 1), a.v) && a.drew === 0 && a.lost === 0);
  check('refuse: lose 2 and you draw two', has(bf(b.t, 1), b.v) && b.drew === 2 && b.lost === 2, `${b.drew} ${b.lost}`);
}

section('Boom // Bust (Boom)');
{
  const t = base(); main(t);
  const mine = mk(t, 0, 'battlefield', LAND()), theirs = mk(t, 1, 'battlefield', LAND());
  const { r } = spell(t, 'Boom', 'Sorcery', "Destroy target land you control and target land you don't control.", d => d.options?.find(o => o.id === mine.instanceId || o.id === theirs.instanceId)?.id);
  check('one land of each is destroyed', r.ok && has(gy(t, 0), mine) && has(gy(t, 1), theirs), JSON.stringify(r));
}

section("Nurgle's Conscription");
{
  const t = base(); main(t);
  const want = mk(t, 1, 'graveyard', BEAR('Prize')), other = mk(t, 1, 'graveyard', card('Zap', 'Instant')), own = mk(t, 0, 'graveyard', BEAR('Mine'));
  const { r } = spell(t, "Nurgle's Conscription", 'Instant', "Put target creature card from an opponent's graveyard onto the battlefield tapped under your control, then exile that player's graveyard.", d => d.options?.find(o => o.id === want.instanceId)?.id);
  const got = bf(t, 0).find(x => x.instanceId === want.instanceId);
  check('it enters tapped under your control', r.ok && got?.tapped === true, JSON.stringify(r));
  check("the rest of that graveyard is exiled, yours is not", has(t.P(1).deck.exile, other) && gy(t, 1).length === 0 && has(gy(t, 0), own));
}

section('Devious Cover-Up');
{
  const TEXT = "Counter target spell. If that spell is countered this way, exile it instead of putting it into its owner's graveyard. You may shuffle up to four target cards from your graveyard into your library.";
  const r = compileEffectText(TEXT, { sourceName: 'Devious Cover-Up' });
  check('the whole text reads with an up-to-four (or no) graveyard choice', r.supported && r.requirements.some(q => q.kind === 'graveyard-multi' && q.max === 4 && q.min === 0), JSON.stringify(r));
  const t = base(); const g = mk(t, 0, 'graveyard', BEAR());
  applyEffects(t.game, pid(t, 0), [{ kind: 'b185C-may-shuffle', bind: 'graveMulti0' }], { graveMulti0: [g.instanceId] });
  check('chosen cards are shuffled in', inLib(t, 0, g) && !has(gy(t), g));
}

section('Tolarian Contempt');
{
  const TEXT = "When this enchantment enters, put a rejection counter on each creature your opponents control.\nAt the beginning of your end step, for each opponent, choose up to one target creature they control with a rejection counter on it. That creature's owner puts it on their choice of the top or bottom of their library.";
  const run = onTop => {
    const t = base(); main(t);
    const e = perm(t, 0, 'Tolarian Contempt', 'Enchantment', TEXT);
    const v = creature(t, 1, 'Victim'), clean = creature(t, 1, 'Clean');
    v.counters = { rejection: 1 };
    fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) }, d => (d.kind === 'confirm' ? onTop : undefined));
    return { t, v, clean, e };
  };
  const a = run(true), b = run(false);
  check('top: the marked creature is the top card', lib(a.t, 1)[0].instanceId === a.v.instanceId && has(bf(a.t, 1), a.clean));
  check('bottom: the marked creature is the bottom card', lib(b.t, 1).at(-1).instanceId === b.v.instanceId);
  check('the owner chooses top or bottom', asked.some(d => d.kind === 'confirm' && d.playerId === pid(b.t, 1)));
}

section('Gandalf, Westward Voyager');
{
  const TEXT = 'Whenever you cast a spell with mana value 5 or greater, each opponent reveals the top card of their library. If any of those cards shares a card type with that spell, copy that spell, you may choose new targets for the copy, and each opponent draws a card. Otherwise, you draw a card.';
  const run = (type, cost = '{5}') => {
    const t = base(); main(t);
    creature(t, 0, 'Gandalf, Westward Voyager', 5, 5, 'Legendary Creature — Avatar Wizard', { text: TEXT });
    top(t, 1, [card('Seen', type)]);
    for (let i = 0; i < 6; i++) mk(t, 0, 'battlefield', card('Forest', 'Basic Land — Forest', '{T}: Add {G}.'));
    const h = hand(t), o = hand(t, 1), life = t.P(0).life;
    const c = mk(t, 0, 'hand', card('Feast', 'Sorcery', 'You gain 3 life.', { cost, cmc: cost === '{5}' ? 5 : 1 }));
    const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (r.ok) settle(t);
    return { r, drew: hand(t) - h, opp: hand(t, 1) - o, gained: t.P(0).life - life };
  };
  const a = run('Sorcery'), b = run('Land'), c = run('Sorcery', '{1}');
  check('shared type: the spell is copied and the opponent draws', a.r.ok && a.gained === 6 && a.opp === 1 && a.drew === 0, JSON.stringify(a));
  check('no shared type: you draw, no copy', b.gained === 3 && b.opp === 0 && b.drew === 1, JSON.stringify(b));
  check('a cheap spell does not trigger it', c.gained === 3 && c.drew === 0 && c.opp === 0, JSON.stringify(c));
}

section('Nyssa of Traken');
{
  const TEXT = 'You have no maximum hand size.\nSonic Booster — Whenever Nyssa of Traken attacks, sacrifice any number of artifacts. When you sacrifice one or more artifacts this way, tap up to that many target creatures and draw that many cards.';
  const run = n => {
    const t = base(); main(t);
    const me = creature(t, 0, 'Nyssa of Traken', 3, 3, 'Legendary Creature — Human Scientist', { text: TEXT });
    const rocks = [perm(t, 0, 'Rock', 'Artifact', ''), perm(t, 0, 'Gem', 'Artifact', '')];
    const foes = [creature(t, 1, 'Foe'), creature(t, 1, 'Other')];
    const h = hand(t);
    fire(t, { type: 'attacks', sourceId: me.instanceId, controllerId: pid(t, 0), playerId: pid(t, 0), defenderId: pid(t, 1) }, d => {
      if (d.kind !== 'choose-many') return undefined;
      if (d.options.some(o => o.id === rocks[0].instanceId)) return rocks.slice(0, n).map(x => x.instanceId);
      return foes.slice(0, d.max).map(x => x.instanceId);
    });
    return { t, rocks, foes, drew: hand(t) - h };
  };
  const a = run(1), b = run(0);
  check('one artifact: one tap, one card', has(gy(a.t), a.rocks[0]) && a.foes.filter(c => c.tapped).length === 1 && a.drew === 1, `${a.drew}`);
  check('none sacrificed: nothing happens', b.drew === 0 && b.foes.every(c => !c.tapped) && bf(b.t, 0).length === 3);
}

section('Flame Fusillade');
{
  const t = base(); main(t);
  const rock = perm(t, 0, 'Rock', 'Artifact', ''), isle = mk(t, 0, 'battlefield', LAND()), foe = perm(t, 1, 'Their Rock', 'Artifact', '');
  const { r } = spell(t, 'Flame Fusillade', 'Sorcery', 'Until end of turn, permanents you control gain "{T}: This permanent deals 1 damage to any target."');
  const life = t.P(1).life;
  const act = c => activate(t, c, /deals 1 damage/, d => d.options?.find(o => o.id === pid(t, 1))?.id);
  const x = act(rock), y = act(isle);
  check('an artifact and a land can each ping', r.ok && x.ok && y.ok && t.P(1).life === life - 2 && rock.tapped && isle.tapped, JSON.stringify([r.ok, x.error, y.error, life - t.P(1).life]));
  check("an opponent's permanent gains nothing", !abilityRows(t.game, t.P(1), foe).some(z => /deals 1 damage/.test(z.ability.text)));
}

section("Rona, Sheoldred's Faithful");
{
  const TEXT = "Whenever you cast an instant or sorcery spell, each opponent loses 1 life.\nYou may cast this card from your graveyard by discarding two cards in addition to paying its other costs.";
  const make = n => {
    const t = base(); main(t);
    const c = mk(t, 0, 'graveyard', card("Rona, Sheoldred's Faithful", 'Legendary Creature — Human Wizard', TEXT, { p: '3', t: '4', cost: '{0}' }));
    const cards = []; for (let i = 0; i < n; i++) cards.push(mk(t, 0, 'hand', BEAR(`H${i}`)));
    const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (r.ok) settle(t, d => (d.kind === 'choose-many' ? cards.slice(0, 2).map(x => x.instanceId) : undefined));
    return { t, c, cards, r };
  };
  const a = make(3);
  check('cast from the graveyard, two cards discarded', a.r.ok && has(bf(a.t, 0), a.c) && a.cards.slice(0, 2).every(x => has(gy(a.t), x)) && hand(a.t) === 1, JSON.stringify(a.r));
  const b = make(1);
  check('with one card in hand it cannot be cast', !has(bf(b.t, 0), b.c) && has(gy(b.t), b.c) && hand(b.t) === 1);
}

done();
