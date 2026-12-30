// Batch 85 part C: popular cards still by hand. Each check plays the wording through the real engine.   node tests/node/b361.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { definitionFor } from '../../src/engine/effects.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b361-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const creature = (t, i, name, x = {}) => mk(t, i, 'battlefield', SC(name, x.type || 'Creature — Bear', x.text || '', { p: x.p ?? '2', t: x.t ?? '2' }));
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });

section('compile');
for (const [s, n] of [
  ['The owner of target creature or enchantment puts it into their library second from the top or on the bottom. You create a Clue token.'],
  ["Reveal the top X cards of your library. You may put any number of artifact cards with mana value X or less from among them onto the battlefield. Then put all cards revealed this way that weren't put onto the battlefield into your graveyard."],
  ['look at the top five cards of your library. If you do, reveal up to one basic land card from among them, then put that card on top of your library and the rest on the bottom in any order.'],
  ['switch the power and toughness of each of any number of target creatures until end of turn.'],
  ['Will of the council — Starting with you, each player votes for death or torture. If death gets more votes, each opponent sacrifices a creature of their choice. If torture gets more votes or the vote is tied, each opponent loses 4 life.'],
  ['Tap up to three target creatures. Put a stun counter on one of them.'],
]) { const r = comp(s, n); check(`supported: ${s.slice(0, 60)}`, r.supported && !(r.unsupported || []).length, JSON.stringify(r.unsupported)); }

/** Run the game on, answering each question (answers keyed by a piece of the decision key). */
function drive(t, a = {}) {
  const asked = [];
  for (let i = 0; i < 80; i++) {
    flowSettle(t.game); t.passAll(); flowSettle(t.game); t.passAll();
    const d = t.decision();
    if (!d) break;
    asked.push(d);
    let v;
    for (const [k, x] of Object.entries(a)) if (d.key.includes(k)) v = typeof x === 'function' ? x(d) : x;
    if (v === undefined) v = d.kind === 'confirm' ? true : d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.kind === 'arrange' ? { top: (d.options || d.cards || []).map(o => o.id || o.instanceId), bottom: [] } : d.allowNone ? null : d.options?.[0]?.id;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
  }
  return asked;
}
/** Cast a card from hand without paying, through the real casting and resolution. */
function cast(t, card, a = {}) {
  t.game.flow.freeCast = { playerId: t.P(0).playerId, instanceId: card.instanceId };
  return drive(t, a);
}
const spell = (t, name, type, text, x) => mk(t, 0, 'hand', SC(name, type, text, x));
const on = (t, i, id) => t.P(i).deck.battlefield.some(c => c.instanceId === id);
const inZone = (t, i, z, id) => t.P(i).deck[z].some(c => c.instanceId === id);
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; }).reverse(); };
const named = (t, i, name) => t.P(i).deck.battlefield.filter(c => definitionFor(t.game, c).name === name);
const fire = (t, event, a) => { queueTriggers(t.game, event); return drive(t, a); };
const enter = (t, card, i = 0) => ({ type: 'enters-battlefield', sourceId: card.instanceId, definitionId: card.definitionId, controllerId: t.P(i).playerId, ownerId: t.P(i).playerId, typeLine: definitionFor(t.game, card).typeLine });
const auto = d => { const r = analyzeDefinitionSupport(scryfallToDefinition(d)); return r; };

section('Lost Days: the owner chooses second from the top or the bottom');
for (const where of ['second', 'bottom']) {
  const t = base(); const bear = creature(t, 1, 'Bear');
  const c = spell(t, 'Lost Days', 'Instant', 'The owner of target creature or enchantment puts it into their library second from the top or on the bottom. You create a Clue token.');
  const asked = cast(t, c, { target: bear.instanceId, b195cPlace: where });
  const lib = t.P(1).deck.remainingLibrary, at = lib.findIndex(x => x.instanceId === bear.instanceId);
  check(`${where}: in the library there`, where === 'second' ? at === 1 : at === lib.length - 1, `${at}/${lib.length}`);
  check('the owner was asked', asked.some(d => d.key.includes('b195cPlace') && d.playerId === t.P(1).playerId));
  check('a Clue for the caster', named(t, 0, 'Clue').length === 1);
}

section("Saheeli's Directive");
{
  const t = base();
  const [a, b, big, bear] = top(t, 0, [SC('Cheap Relic', 'Artifact', '', { cmc: 1 }), SC('Small Relic', 'Artifact', '', { cmc: 2 }), SC('Huge Relic', 'Artifact', '', { cmc: 7 }), SC('Bear', 'Creature — Bear', '', { p: '2', t: '2', cmc: 2 })]);
  const c = spell(t, "Saheeli's Directive", 'Sorcery', "Improvise (Each artifact you tap after you're done activating mana abilities pays for {1}.)\nReveal the top X cards of your library. You may put any number of artifact cards with mana value X or less from among them onto the battlefield. Then put all cards revealed this way that weren't put onto the battlefield into your graveyard.", { cost: '{X}{R}{R}{R}' });
  cast(t, c, { ':X': 4, number: 4, dig: d => d.options.filter(o => !o.disabled).map(o => o.id), x: 4 });
  check('X = 0 by free cast or 4: the big artifact never enters', !on(t, 0, big.instanceId) && !on(t, 0, bear.instanceId));
}
{
  const t = base();
  const [a, big, bear] = top(t, 0, [SC('Cheap Relic', 'Artifact', '', { cmc: 1 }), SC('Huge Relic', 'Artifact', '', { cmc: 7 }), SC('Bear', 'Creature — Bear', '', { p: '2', t: '2', cmc: 2 })]);
  const r = comp("Reveal the top X cards of your library. You may put any number of artifact cards with mana value X or less from among them onto the battlefield. Then put all cards revealed this way that weren't put onto the battlefield into your graveyard.");
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 3, dig0: { groups: [[a.instanceId]], rest: [big.instanceId, bear.instanceId] } });
  check('chosen artifact on the battlefield', on(t, 0, a.instanceId));
  check('the rest in the graveyard', inZone(t, 0, 'graveyard', big.instanceId) && inZone(t, 0, 'graveyard', bear.instanceId));
}

section('Fertile Thicket: a basic land on top, the rest on the bottom');
{
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Fertile Thicket', 'Land', 'This land enters tapped.\nWhen this land enters, you may look at the top five cards of your library. If you do, reveal up to one basic land card from among them, then put that card on top of your library and the rest on the bottom in any order.\n{T}: Add {G}.'));
  const cards = top(t, 0, [SC('A', 'Creature — Bear'), SC('Nonbasic', 'Land'), SC('Plains', 'Basic Land — Plains'), SC('B', 'Creature — Bear'), SC('C', 'Creature — Bear')]);
  let offered = [];
  fire(t, enter(t, src), { may: 'yes', optional: 'yes', 'dig:0': d => { offered = d.options.filter(o => !o.disabled).map(o => o.id); return [cards[2].instanceId]; } });
  const lib = t.P(0).deck.remainingLibrary;
  check('only the basic land could be chosen', offered.length === 1 && offered[0] === cards[2].instanceId, `${offered.length}`);
  check('basic land on top', lib[0].instanceId === cards[2].instanceId);
  check('the other four on the bottom', lib.slice(-4).every(c => cards.some(k => k.instanceId === c.instanceId)));
}

section('Inversion Behemoth');
{
  const t = base(); const src = creature(t, 0, 'Behemoth Stand-in'); const a = creature(t, 0, 'A', { p: '1', t: '5' }), b = creature(t, 1, 'B', { p: '4', t: '2' }), c = creature(t, 1, 'C', { p: '3', t: '1' });
  const r = comp('switch the power and toughness of each of any number of target creatures until end of turn.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  const pt = x => [effectivePower(x, definitionFor(t.game, x), t.game), effectiveToughness(x, definitionFor(t.game, x), t.game)].join('/');
  check('targets switched', pt(a) === '5/1' && pt(b) === '2/4', `${pt(a)} ${pt(b)}`);
  check('others not', pt(c) === '3/1');
}

section("Tyrant's Choice");
const tyrant = "Will of the council — Starting with you, each player votes for death or torture. If death gets more votes, each opponent sacrifices a creature of their choice. If torture gets more votes or the vote is tied, each opponent loses 4 life.";
for (const vote of ['death', 'torture']) {
  const t = base(); creature(t, 0, 'Mine'); const a = creature(t, 1, 'A1'), a2 = creature(t, 1, 'A2'); creature(t, 2, 'B1');
  const life = t.P(1).life, mine = t.P(0).life;
  cast(t, spell(t, "Tyrant's Choice", 'Sorcery', tyrant), { 'vote:': vote, 'tyrant': () => a2.instanceId });
  if (vote === 'death') check('each opponent sacrificed one of their choice', !on(t, 1, a2.instanceId) && on(t, 1, a.instanceId) && named(t, 2, 'B1').length === 0 && named(t, 0, 'Mine').length === 1 && t.P(1).life === life);
  else check('each opponent loses 4, nothing sacrificed', t.P(1).life === life - 4 && t.P(0).life === mine && on(t, 1, a2.instanceId) && named(t, 2, 'B1').length === 1);
}

section('Aerith Rescue Mission, second mode');
{
  const t = base(); const a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), c = creature(t, 1, 'C');
  const c1 = spell(t, 'Rescue Stand-in', 'Sorcery', 'Tap up to three target creatures. Put a stun counter on one of them.');
  cast(t, c1, { multi: [a.instanceId, b.instanceId], stun: b.instanceId });
  check('the two targets are tapped', a.tapped && b.tapped && !c.tapped);
  check('one stun counter on the chosen one', b.counters?.stun === 1 && !a.counters?.stun);
}

section("Druid's Call: the enchanted creature's controller gets the Squirrels");
{
  const t = base(); const host = creature(t, 1, 'Host', { t: '9' });
  const aura = mk(t, 0, 'battlefield', SC("Druid's Call", 'Enchantment — Aura', 'Enchant creature\nWhenever enchanted creature is dealt damage, its controller creates that many 1/1 green Squirrel creature tokens.')); aura.attachedTo = host.instanceId;
  cast(t, spell(t, 'Zap', 'Instant', 'Zap deals 3 damage to target creature.'), { target: host.instanceId });
  check('three Squirrels for the host controller', named(t, 1, 'Squirrel').length === 3 && named(t, 0, 'Squirrel').length === 0, `${named(t, 1, 'Squirrel').length}/${named(t, 0, 'Squirrel').length}`);
}

section('Paranormal Analyst');
{
  const t = base(); mk(t, 0, 'battlefield', SC('Paranormal Analyst', 'Creature — Human Detective', 'Whenever you manifest dread, put a card you put into your graveyard this way into your hand.', { p: '1', t: '3' }));
  const [x, y] = top(t, 0, [SC('X', 'Creature — Bear'), SC('Y', 'Sorcery')]);
  cast(t, spell(t, 'Dread Spell', 'Sorcery', 'Manifest dread.'), { dread: x.instanceId });
  check('the other card came to hand', inZone(t, 0, 'hand', y.instanceId), JSON.stringify(t.P(0).deck.graveyard.length));
  check('the manifested one is on the battlefield', on(t, 0, x.instanceId));
}

section('Curse of Vengeance');
{
  const t = base();
  const curse = mk(t, 0, 'battlefield', SC('Curse of Vengeance', 'Enchantment — Aura Curse', 'Enchant player\nWhenever enchanted player casts a spell, put a spite counter on this Aura.\nWhen enchanted player loses the game, you gain X life and draw X cards, where X is the number of spite counters on this Aura.'));
  curse.attachedTo = t.P(1).playerId; curse.counters = { spite: 3 };
  const life = t.P(0).life, h = t.P(0).deck.hand.length;
  t.P(1).life = 0; drive(t);
  check('3 life and 3 cards', t.P(0).life === life + 3 && t.P(0).deck.hand.length === h + 3, `${t.P(0).life - life} ${t.P(0).deck.hand.length - h}`);
  const t2 = base(); const c2 = mk(t2, 0, 'battlefield', SC('Curse of Vengeance', 'Enchantment — Aura Curse', 'Enchant player\nWhen enchanted player loses the game, you gain X life and draw X cards, where X is the number of spite counters on this Aura.'));
  c2.attachedTo = t2.P(1).playerId; c2.counters = { spite: 2 }; const l2 = t2.P(0).life;
  t2.P(2).life = 0; drive(t2);
  check('another player losing does nothing', t2.P(0).life === l2);
}

section("Curator of Sun's Creation");
{
  const t = base(); mk(t, 0, 'battlefield', SC("Curator of Sun's Creation", 'Creature — Human Artificer', "Whenever you discover, discover again for the same value. This ability triggers only once each turn.", { p: '3', t: '3' }));
  top(t, 0, [SC('One', 'Creature — Bear', '', { cmc: 2 }), SC('Two', 'Creature — Bear', '', { cmc: 3 }), SC('Three', 'Creature — Bear', '', { cmc: 2 })]);
  const h = t.P(0).deck.hand.length;
  const asked = cast(t, spell(t, 'Find', 'Sorcery', 'Discover 3.'), { 'discover:cast': 'no' });
  check('discovered twice, once only', t.P(0).deck.hand.length === h + 2 && asked.filter(d => d.key.includes('discover:cast')).length === 2, `${t.P(0).deck.hand.length - h}`);
}

section('Rip, Spawn Hunter');
const ripText = 'Survival — At the beginning of your second main phase, if Rip is tapped, reveal the top X cards of your library, where X is its power. Put any number of creature and/or Vehicle cards with different powers from among them into your hand. Put the rest on the bottom of your library in a random order.';
for (const tapped of [true, false]) {
  const t = base(); const rip = mk(t, 0, 'battlefield', SC('Rip, Spawn Hunter', 'Legendary Creature — Human Survivor', ripText, { p: '4', t: '4' })); rip.tapped = tapped;
  const [a, b, c, d] = top(t, 0, [SC('P2', 'Creature — Bear', '', { p: '2', t: '2' }), SC('P2b', 'Creature — Bear', '', { p: '2', t: '2' }), SC('Truck', 'Artifact — Vehicle', '', { p: '5', t: '5' }), SC('Spell', 'Sorcery')]);
  const seen = [];
  fire(t, { type: 'postcombat-main-start', playerId: t.P(0).playerId }, { 'rip:0': a.instanceId, 'rip:1': x => { seen.push(x.options.map(o => o.id)); return c.instanceId; }, 'rip:2': 'done' });
  if (tapped) { check('two different powers to hand', inZone(t, 0, 'hand', a.instanceId) && inZone(t, 0, 'hand', c.instanceId) && !inZone(t, 0, 'hand', b.instanceId)); check('the same power was not offered again', seen[0] && !seen[0].includes(b.instanceId) && !seen[0].includes(d.instanceId)); check('rest at the bottom', t.P(0).deck.remainingLibrary.slice(-2).every(x => [b.instanceId, d.instanceId].includes(x.instanceId))); }
  else check('untapped: nothing happens', t.P(0).deck.remainingLibrary[0].instanceId === a.instanceId);
}

section('Avatar Destiny');
{
  const t = base(); const host = creature(t, 0, 'Host');
  const dead = mk(t, 0, 'graveyard', SC('Old', 'Creature — Bear'));
  const aura = mk(t, 0, 'battlefield', SC('Avatar Destiny', 'Enchantment — Aura', "Enchant creature you control\nEnchanted creature gets +1/+1 for each creature card in your graveyard and is an Avatar in addition to its other types.\nWhen enchanted creature dies, mill cards equal to its power. Return this card to its owner's hand and up to one creature card milled this way to the battlefield under your control.")); aura.attachedTo = host.instanceId;
  flowSettle(t.game);
  check('the static: +1/+1 per creature card', effectivePower(host, definitionFor(t.game, host), t.game) === 3, `${effectivePower(host, definitionFor(t.game, host), t.game)}`);
  check('and is an Avatar too', /Bear.*Avatar|Avatar.*Bear/.test(definitionFor(t.game, host).typeLine), definitionFor(t.game, host).typeLine);
  const [a, b, c, d] = top(t, 0, [SC('M1', 'Sorcery'), SC('M2', 'Creature — Bear', '', { p: '2', t: '2' }), SC('M3', 'Sorcery'), SC('M4', 'Creature — Bear', '', { p: '2', t: '2' })]);
  moveCard(t.game, host.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  drive(t, { destiny: b.instanceId });
  check('the Aura returned to hand', inZone(t, 0, 'hand', aura.instanceId));
  check('the chosen milled creature returned', on(t, 0, b.instanceId), '');
  check('the rest of the three milled stay', inZone(t, 0, 'graveyard', a.instanceId) && inZone(t, 0, 'graveyard', c.instanceId) && !inZone(t, 0, 'graveyard', d.instanceId));
}

section('Whispering Specter');
{
  const t = base(); const s = mk(t, 0, 'battlefield', SC('Whispering Specter', 'Creature — Phyrexian Specter', 'Flying\nInfect\nWhenever this creature deals combat damage to a player, you may sacrifice it. If you do, that player discards a card for each poison counter they have.', { p: '1', t: '1' }));
  t.P(1).poison = 2;
  const h = [1, 2, 3].map(i => mk(t, 1, 'hand', SC(`H${i}`, 'Sorcery')));
  const asked = fire(t, { type: 'combat-damage-player', sourceId: s.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 1 }, { may: 'yes', optional: 'yes', specter: [h[0].instanceId, h[2].instanceId] });
  check('sacrificed', !on(t, 0, s.instanceId), asked.map(d => d.key).join());
  check('two chosen cards discarded', t.P(1).deck.hand.length === 1 && inZone(t, 1, 'graveyard', h[0].instanceId) && inZone(t, 1, 'graveyard', h[2].instanceId));
}

section('Augusta, Order Returned');
{
  const t = base(); const au = mk(t, 0, 'battlefield', SC('Augusta, Order Returned', 'Legendary Creature — Spirit Advisor', 'Flying, vigilance\nWhenever Augusta attacks, each player exiles a card from their graveyard. When one or more nonland cards are exiled this way, put that many +1/+1 counters on target attacking creature.', { p: '2', t: '2' }));
  const g0 = mk(t, 0, 'graveyard', SC('G0', 'Sorcery')), g1 = mk(t, 1, 'graveyard', SC('G1', 'Land')), g2 = mk(t, 2, 'graveyard', SC('G2', 'Instant'));
  t.game.combatState = { attackers: [{ instanceId: au.instanceId, defenderId: t.P(1).playerId }], blockers: [] };
  fire(t, { type: 'attacks', sourceId: au.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId });
  check('one card exiled from each graveyard', inZone(t, 0, 'exile', g0.instanceId) && inZone(t, 1, 'exile', g1.instanceId) && inZone(t, 2, 'exile', g2.instanceId));
  check('two counters (the land does not count)', au.counters?.['+1/+1'] === 2, JSON.stringify(au.counters));
}

section('Mysterio');
{
  const t = base(); const text = 'When Mysterio enters, create a 3/3 blue Illusion Villain creature token for each nontoken Villain you control. Exile those tokens when Mysterio leaves the battlefield.';
  creature(t, 0, 'Goon', { type: 'Creature — Human Villain' }); creature(t, 0, 'Civilian'); creature(t, 1, 'Theirs', { type: 'Creature — Human Villain' });
  const m = mk(t, 0, 'battlefield', SC('Mysterio, Master of Illusion', 'Legendary Creature — Human Villain', text, { p: '3', t: '3' }));
  fire(t, enter(t, m));
  const toks = () => t.P(0).deck.battlefield.filter(c => c.token);
  check('two tokens (Goon and Mysterio)', toks().length === 2, `${toks().length}`);
  moveCard(t.game, m.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); drive(t);
  check('tokens gone when Mysterio leaves', toks().length === 0, `${toks().length}`);
}

section('Grave Scrabbler: only for its madness cost');
for (const mode of ['madness', 'normal']) {
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Grave Scrabbler', 'Creature — Zombie', "Madness {1}{B}\nWhen this creature enters, if its madness cost was paid, you may return target creature card from a graveyard to its owner's hand.", { p: '2', t: '2' })); g.castMode = mode;
  const dead = mk(t, 1, 'graveyard', SC('Dead', 'Creature — Bear'));
  fire(t, enter(t, g), { may: 'yes', optional: 'yes', target: dead.instanceId });
  check(mode === 'madness' ? 'madness: returned to its owner' : 'normal cast: nothing', inZone(t, 1, 'hand', dead.instanceId) === (mode === 'madness'));
}

section('Aziza');
{
  const t = base(); mk(t, 0, 'battlefield', SC('Aziza, Mage Tower Captain', 'Legendary Creature — Djinn Sorcerer', 'Whenever you cast an instant or sorcery spell, you may tap three untapped creatures you control. If you do, copy that spell. You may choose new targets for the copy.', { p: '2', t: '2' }));
  const cs = [creature(t, 0, 'T1'), creature(t, 0, 'T2')];
  const h = t.P(0).deck.hand.length;
  cast(t, spell(t, 'Study', 'Sorcery', 'Draw a card.'), { may: 'yes', optional: 'yes', aziza: d => d.options.slice(0, 3).map(o => o.id) });
  check('tapped three, two draws', t.P(0).deck.battlefield.filter(c => c.tapped).length === 3 && t.P(0).deck.hand.length === h + 2, `${t.P(0).deck.battlefield.filter(c => c.tapped).length} ${t.P(0).deck.hand.length - h}`);
}

section('Archnemesis: moves to the player who attacks you');
{
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Archnemesis', 'Enchantment — Aura', 'Enchant opponent\nWhenever you attack enchanted player, that player loses 2 life. You draw a card and gain 2 life.\nWhenever a player attacks you, you may attach this Aura to that player.'));
  a.attachedTo = t.P(1).playerId;
  fire(t, { type: 'attacked-player', controllerId: t.P(2).playerId, defenderId: t.P(0).playerId, attackers: ['z'], directAttackers: ['z'] }, { may: 'yes', optional: 'yes' });
  check('now on the attacker', a.attachedTo === t.P(2).playerId && on(t, 0, a.instanceId), `${a.attachedTo}`);
}

section('statics and other lines of the same cards');
{
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Archnemesis', 'Enchantment — Aura', 'Enchant opponent\nWhenever you attack enchanted player, that player loses 2 life. You draw a card and gain 2 life.\nWhenever a player attacks you, you may attach this Aura to that player.'));
  a.attachedTo = t.P(1).playerId; const me = t.P(0).life, them = t.P(1).life, h = t.P(0).deck.hand.length;
  const atk = creature(t, 0, 'Atk');
  fire(t, { type: 'attackers-declared', controllerId: t.P(0).playerId, attackers: [atk.instanceId], defenders: [t.P(1).playerId], attacks: [{ id: atk.instanceId, defenderId: t.P(1).playerId }] });
  check('attacking the enchanted player: 2 life, a card, 2 life', t.P(1).life === them - 2 && t.P(0).life === me + 2 && t.P(0).deck.hand.length === h + 1, `${t.P(1).life - them} ${t.P(0).life - me}`);
}
{
  const t = base(); const curse = mk(t, 0, 'battlefield', SC('Curse of Vengeance', 'Enchantment — Aura Curse', 'Enchant player\nWhenever enchanted player casts a spell, put a spite counter on this Aura.'));
  curse.attachedTo = t.P(1).playerId;
  const sp = mk(t, 1, 'hand', SC('Zip', 'Instant', 'Draw a card.'));
  t.game.flow.freeCast = { playerId: t.P(1).playerId, instanceId: sp.instanceId };
  drive(t);
  check('a spite counter when they cast', curse.counters?.spite === 1, JSON.stringify(curse.counters));
}
section('Grave Scrabbler, cast through the real madness cast');
{
  const t = base();
  const dead = mk(t, 1, 'graveyard', SC('Dead', 'Creature — Bear', '', { p: '2', t: '2' }));
  const g = mk(t, 0, 'exile', SC('Grave Scrabbler', 'Creature — Zombie', "Madness {1}{B}\nWhen this creature enters, if its madness cost was paid, you may return target creature card from a graveyard to its owner's hand.", { p: '2', t: '2', cost: '{3}{B}', cmc: 4 }));
  t.game.flow.freeCast = { playerId: t.P(0).playerId, instanceId: g.instanceId, cost: '{0}' };   // the madness path, at no mana
  drive(t, { may: 'yes', optional: 'yes', target: dead.instanceId });
  check('cast for madness and returned the card', on(t, 0, g.instanceId) && inZone(t, 1, 'hand', dead.instanceId), `${g.castMode}`);
}

done();
