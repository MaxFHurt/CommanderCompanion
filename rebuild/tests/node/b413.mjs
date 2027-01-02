// Phase 14 batch 103 (agent C): wordings in effects-b213C.js, played through the real stack.   node tests/node/b413.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { readFileSync } from 'node:fs';
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { compileEffectText } from '../../src/engine/effects.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { defOf } from '../../src/game/helpers.js';

const C = (name, mana_cost, type_line, oracle_text, x = {}) => ({ name, mana_cost, type_line, oracle_text, colors: [], keywords: [], cmc: 0, layout: 'normal', ...x });
const CARDS = Object.fromEntries([
  C("God-Pharaoh's Gift", '{7}', 'Artifact', "At the beginning of combat on your turn, you may exile a creature card from your graveyard. If you do, create a token that's a copy of that card, except it's a 4/4 black Zombie. It gains haste until end of turn.", { cmc: 7 }),
  C('Atemsis, All-Seeing', '{3}{U}{U}{U}', 'Legendary Creature — Sphinx', "Flying\n{2}{U}, {T}: Draw two cards, then discard a card.\nWhenever Atemsis deals damage to an opponent, you may reveal your hand. If cards with at least six different mana values are revealed this way, that player loses the game.", { keywords: ['Flying'], power: '4', toughness: '5', cmc: 6 }),
  C('Slimefoot and Squee', '{B}{R}{G}', 'Legendary Creature — Fungus Goblin', "Whenever Slimefoot and Squee enters or attacks, create a 1/1 green Saproling creature token.\n{1}{B}{R}{G}, Sacrifice a Saproling: Return this card and up to one other target creature card from your graveyard to the battlefield. Activate only as a sorcery.", { power: '3', toughness: '3', cmc: 3 }),
  C('Wrath of the Skies', '{X}{W}{W}', 'Sorcery', 'You get X {E} (energy counters), then you may pay any amount of {E}. Destroy each artifact, creature, and enchantment with mana value less than or equal to the amount of {E} paid this way.', { cmc: 2 }),
  C('Saheeli, Radiant Creator', '{1}{G}{U}{R}', 'Legendary Creature — Human Artificer', "Whenever you cast an Artificer or artifact spell, you get {E} (an energy counter).\nAt the beginning of combat on your turn, you may pay {E}{E}{E}. When you do, create a token that's a copy of target permanent you control, except it's a 5/5 artifact creature in addition to its other types and has haste. Sacrifice it at the beginning of the next end step.", { power: '2', toughness: '3', cmc: 4 }),
  C('Indoraptor, the Perfect Hybrid', '{1}{B/G}{R}', 'Legendary Creature — Dinosaur Mutant', "Bloodthirst X\nMenace\nEnrage — Whenever Indoraptor is dealt damage, choose an opponent at random. Indoraptor deals damage equal to its power to that player unless they sacrifice a nontoken creature of their choice.", { keywords: ['Menace', 'Bloodthirst', 'Enrage'], power: '3', toughness: '3', cmc: 3 }),
  C('Biting-Palm Ninja', '{2}{B}', 'Creature — Human Ninja', "Ninjutsu {2}{B}\nThis creature enters with a menace counter on it.\nWhenever this creature deals combat damage to a player, you may remove a menace counter from it. When you do, that player reveals their hand and you choose a nonland card from it. Exile that card.", { keywords: ['Ninjutsu'], power: '3', toughness: '3', cmc: 3 }),
  C("Quest for Ula's Temple", '{U}', 'Enchantment', "At the beginning of your upkeep, you may look at the top card of your library. If it's a creature card, you may reveal it and put a quest counter on this enchantment.\nAt the beginning of each end step, if there are three or more quest counters on this enchantment, you may put a Kraken, Leviathan, Octopus, or Serpent creature card from your hand onto the battlefield.", { cmc: 1 }),
  C('Furygale Flocking', '{8}{R}{R}', 'Sorcery', "This spell costs {1} less to cast for each instant and sorcery card in your graveyard.\nFor each opponent, create two 3/3 blue and red Elemental creature tokens with flying that attack that opponent this turn if able. They gain haste until end of turn.", { cmc: 10 }),
  C('Yidris, Maelstrom Wielder', '{U}{B}{R}{G}', 'Legendary Creature — Ogre Wizard', "Trample\nWhenever Yidris deals combat damage to a player, as you cast spells from your hand this turn, they gain cascade. (When you cast the spell, exile cards from the top of your library until you exile a nonland card that costs less. You may cast it without paying its mana cost. Put the exiled cards on the bottom in a random order.)", { keywords: ['Trample'], power: '5', toughness: '4', cmc: 4 }),
  C('Under the Skin', '{2}{G}', 'Sorcery', 'Manifest dread. (Look at the top two cards of your library. Put one onto the battlefield face down as a 2/2 creature and the other into your graveyard. Turn it face up any time for its mana cost if it\'s a creature card.)\nYou may return a permanent card from your graveyard to your hand.', { cmc: 3 }),
  C("Fix What's Broken", '{2}{W}{B}', 'Sorcery', 'As an additional cost to cast this spell, pay X life.\nReturn each artifact and creature card with mana value X from your graveyard to the battlefield.', { cmc: 4 }),
  C("Ghouls' Night Out", '{3}{B}{B}', 'Sorcery', "For each player, choose a creature card in that player's graveyard. Put those cards onto the battlefield under your control. They're black Zombies in addition to their other colors and types and they gain decayed. (A creature with decayed can't block. When it attacks, sacrifice it at end of combat.)", { cmc: 5 }),
  C('The Eagles Are Coming!', '{1}{W}', 'Instant', 'Kicker {2}{W}{W}\nChoose target creature you own. If this spell was kicked, instead choose any number of target creatures you own. Return each chosen creature to your hand. At the beginning of the next upkeep, create a 4/4 white Bird Soldier creature token with flying for each creature returned to your hand this way.', { cmc: 2, keywords: ['Kicker'] }),
  C('One Last Job', '{2}{W}', 'Sorcery', 'Spree (Choose one or more additional costs.)\n+ {2} — Return target creature card from your graveyard to the battlefield.\n+ {1} — Return target Mount or Vehicle card from your graveyard to the battlefield.\n+ {1} — Return target Aura or Equipment card from your graveyard to the battlefield attached to a creature you control.', { cmc: 3, keywords: ['Spree'] }),
  C("Dead Man's Chest", '{1}{B}', 'Enchantment — Aura', "Enchant creature an opponent controls\nWhen enchanted creature dies, exile cards equal to its power from the top of its owner's library. You may cast spells from among those cards for as long as they remain exiled, and mana of any type can be spent to cast them.", { cmc: 2 }),
  C('Inside Information', '{X}{B}{B}', 'Sorcery', "Exile the top X cards of target opponent's library. You may play those cards this turn. If you cast a spell this way, pay life equal to its mana value rather than pay its mana cost.", { cmc: 2 }),
  C("Let's Play a Game", '{3}{B}', 'Sorcery', "Delirium — Choose one. If there are four or more card types among cards in your graveyard, choose one or more instead.\n• Creatures your opponents control get -1/-1 until end of turn.\n• Each opponent discards two cards.\n• Each opponent loses 3 life and you gain 3 life.", { cmc: 4 }),
].map(x => [x.name, x]));
let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b413-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', 'library'); c.definitionId = id;
  if (zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone });
  const z = zone === 'library' ? 'remainingLibrary' : zone;
  const got = t.P(i).deck[z].find(x => x.instanceId === c.instanceId); got.enteredTurn = 0; got.controlSinceTurn = 0;
  if (zone === 'library') { const lib = t.P(i).deck.remainingLibrary; lib.splice(lib.indexOf(got), 1); lib.unshift(got); }
  return got;
}
const card = (t, n, zone = 'hand', i = 0) => mk(t, i, zone, CARDS[n]);
const land = (t, i, extra = '') => mk(t, i, 'battlefield', SC(`Prism${++uid}`, 'Land', `{T}: Add one mana of any color.${extra}`));
function base(lands = 12) {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  for (let i = 0; i < lands; i++) land(t, 0);
  return t;
}
const bear = (t, i, n, p = 2, tough = p, x = {}) => mk(t, i, 'battlefield', SC(n, x.type || 'Creature — Bear', x.text || '', { p: String(p), t: String(tough), mv: 2, cost: '{2}', ...x }));
const def = (t, c) => defOf(t.game, c);
const pid = (t, i) => t.P(i).playerId;
const ZONES = ['battlefield', 'hand', 'graveyard', 'exile', 'remainingLibrary'];
const where = (t, c) => { for (const [i, p] of t.game.players.entries()) for (const z of ZONES) { const h = (p.deck[z] || []).find(x => x.instanceId === c.instanceId); if (h) return { zone: z === 'remainingLibrary' ? 'library' : z, i, card: h }; } return { zone: null }; };
const zone = (t, c) => where(t, c).zone;
const now = (t, c) => where(t, c).card;
/** Answer every decision with pick(decision) (undefined: the first / minimum choice) and pass until the stack is empty. */
function flow(t, pick = () => undefined, log = []) {
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) {
      log.push(d);
      let v = pick(d);
      if (v === undefined) v = d.kind === 'choose-many' ? d.options.slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.kind === 'text' ? 'Nothing' : d.options?.[0]?.id;
      const who = t.game.players.findIndex(p => p.playerId === d.playerId);
      const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, t.as(who));
      if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
      continue;
    }
    if (t.game.flow.priority?.holderId) {
      if (!t.game.stack.length && !(t.game.pendingTriggers || []).length) break;
      const r = t.ctl.dispatch({ type: 'pass' }, { playerId: t.game.flow.priority.holderId, isHost: false }); if (!r.ok) throw new Error(r.error); continue;
    }
    if ((t.game.pendingTriggers || []).length || t.game.stack.length) { t.edit({ kind: 'life', playerId: pid(t, 0), delta: 0 }); continue; }
    break;
  }
  return log;
}
const want = (...ids) => d => { if (!d.options) return undefined; const hit = ids.filter(id => d.options.some(o => o.id === id)); return d.kind === 'choose-many' ? (hit.length ? hit.slice(0, d.max) : undefined) : hit[0]; };
const say = (name, rest = () => undefined) => d => (d.kind === 'text' ? name : rest(d));
function cast(t, c, pick, log) { const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (!r.ok) throw new Error(`cast ${def(t, c).name}: ${r.error}`); return flow(t, pick, log); }
function activate(t, c, n, pick, log) { const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: parseActivatedAbilities(def(t, c))[n].id }, t.as(0)); if (!r.ok) return r.error; flow(t, pick, log); return ''; }

const counters = (t, c, k) => Number(now(t, c)?.counters?.[k] || 0);
const ev = (t, e) => { queueTriggers(t.game, e); };
const settle = (t, pick, log) => flow(t, pick, log);
const toEndStep = (t, pick, log = []) => { ev(t, { type: 'end-step', playerId: pid(t, 0), activePlayerId: pid(t, 0) }); flow(t, pick, log); };
const deck = (t, i, name) => mk(t, i, 'library', SC(name, 'Creature — Bear', '', { p: '1', t: '1' }));

section('audit: the cards are read');
for (const n of Object.keys(CARDS)) {
  const a = analyzeDefinitionSupport(scryfallToDefinition({ color_identity: [], ...CARDS[n] }));
  check(`${n} is automatic`, a.supported ?? a.automated ?? !(a.gaps || []).length, JSON.stringify(a.gaps || a.unsupported || a));
}
section('near misses stay by hand');
for (const s of ['Reveal your hand. If cards with at least five different mana values are revealed this way, that player loses the game.', 'As you cast spells this turn, they gain cascade.', "Exile a creature card from your graveyard. If you do, create a token that's a copy of that card, except it's a 3/3 black Zombie. It gains haste until end of turn."])
  check(`by hand: ${s}`, !compileEffectText(s, { sourceName: 'X' }).supported);

const step = (t, type, i = 0) => { ev(t, { type, playerId: pid(t, i), activePlayerId: pid(t, i) }); };
const names = (t, i, z = 'battlefield') => (t.P(i).deck[z] || []).map(c => def(t, c)?.name);
const gyc = (t, n, type = 'Creature — Bear', i = 0, x = {}) => mk(t, i, 'graveyard', SC(n, type, '', { p: '2', t: '2', mv: 2, cost: '{2}', ...x }));

section("God-Pharaoh's Gift");
{
  const t = base(); card(t, "God-Pharaoh's Gift", 'battlefield'); const b = gyc(t, 'Old Bear');
  step(t, 'begin-combat'); flow(t, want(b.instanceId));
  const tok = t.P(0).deck.battlefield.find(c => c.token);
  check('the card is exiled', zone(t, b) === 'exile', zone(t, b));
  check('a 4/4 black Zombie copy with haste', !!tok && def(t, tok).name === 'Old Bear' && /Zombie/.test(def(t, tok).typeLine) && effectivePower(tok, def(t, tok), t.game) === 4 && cardHasKeyword(tok, def(t, tok), 'Haste', t.game), tok && JSON.stringify([def(t, tok).name, def(t, tok).typeLine]));
  const t2 = base(); card(t2, "God-Pharaoh's Gift", 'battlefield'); const b2 = gyc(t2, 'Old Bear');
  step(t2, 'begin-combat'); flow(t2, want('none'));
  check('declined: nothing happens', zone(t2, b2) === 'graveyard' && !t2.P(0).deck.battlefield.some(c => c.token));
}

section('Atemsis');
for (const [mvs, dies] of [[[0, 1, 2, 3, 4, 5], true], [[0, 1, 2, 3, 4, 4], false]]) {
  const t = base(); const a = card(t, 'Atemsis, All-Seeing', 'battlefield');
  mvs.forEach((v, n) => mk(t, 0, 'hand', SC(`H${n}`, 'Instant', '', { mv: v })));
  ev(t, { type: 'combat-damage-player', sourceId: a.instanceId, attackerId: a.instanceId, playerId: pid(t, 1), targetId: pid(t, 1), controllerId: pid(t, 0), amount: 4 }); const log = flow(t, want('reveal'));
  check(`mana values ${mvs}: ${dies ? 'the damaged player loses' : 'nobody loses'}`, !!t.P(1).eliminated === dies && !t.P(0).eliminated, JSON.stringify([t.P(1).eliminated, log.map(d => d.prompt)]));
}

section('Slimefoot and Squee');
{
  const t = base(); const s = card(t, 'Slimefoot and Squee', 'graveyard'); const other = gyc(t, 'Other Bear');
  const sap = mk(t, 0, 'battlefield', SC('Saproling', 'Creature — Saproling', '', { p: '1', t: '1' }));
  const err = activate(t, s, 0, d => (d.options ? want(other.instanceId, sap.instanceId)(d) : undefined));
  check('activated from the graveyard', !err, err);
  check('both return, the Saproling is sacrificed', zone(t, s) === 'battlefield' && zone(t, other) === 'battlefield' && zone(t, sap) !== 'battlefield', [zone(t, s), zone(t, other), zone(t, sap)].join());
  const t2 = base(); const s2 = card(t2, 'Slimefoot and Squee', 'graveyard');
  mk(t2, 0, 'battlefield', SC('Saproling', 'Creature — Saproling', '', { p: '1', t: '1' }));
  const err2 = activate(t2, s2, 0, () => undefined);
  check('with no other creature card it returns alone', !err2 && zone(t2, s2) === 'battlefield', err2 || zone(t2, s2));
}

section('Wrath of the Skies');
{
  const t = base(); const w = card(t, 'Wrath of the Skies'); const two = bear(t, 1, 'Two'); const five = bear(t, 1, 'Five', 2, 2, { mv: 5, cost: '{5}' });
  const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact', '', { mv: 1, cost: '{1}' }));
  t.P(0).counters.energy = 1;
  const log = cast(t, w, d => (d.kind === 'number' ? (/energy/i.test(d.prompt || '') ? 2 : 2) : undefined));
  check('X=2 plus 1 energy: paying 2 destroys mana value 2 or less', zone(t, two) === 'graveyard' && zone(t, rock) === 'graveyard' && zone(t, five) === 'battlefield', [zone(t, two), zone(t, rock), zone(t, five), log.map(d => d.prompt).join('/')].join());
  check('the rest of the energy stays', t.P(0).counters.energy === 1, String(t.P(0).counters.energy));
}

section('Saheeli, Radiant Creator');
{
  const t = base(); card(t, 'Saheeli, Radiant Creator', 'battlefield'); const b = bear(t, 0, 'Mine'); t.P(0).counters.energy = 3;
  step(t, 'begin-combat'); flow(t, d => want('pay', b.instanceId)(d));
  const tok = t.P(0).deck.battlefield.find(c => c.token);
  check('energy paid', Number(t.P(0).counters.energy) === 0, String(t.P(0).counters.energy));
  check('5/5 artifact creature copy with haste', !!tok && effectivePower(tok, def(t, tok), t.game) === 5 && /Artifact/.test(def(t, tok).typeLine) && /Creature/.test(def(t, tok).typeLine) && cardHasKeyword(tok, def(t, tok), 'Haste', t.game), tok && def(t, tok).typeLine);
  toEndStep(t);
  check('sacrificed at the next end step', !t.P(0).deck.battlefield.some(c => c.token) && zone(t, b) === 'battlefield');
  const t2 = base(); card(t2, 'Saheeli, Radiant Creator', 'battlefield'); const b2 = bear(t2, 0, 'Mine'); t2.P(0).counters.energy = 2;
  step(t2, 'begin-combat'); flow(t2, d => want('no', b2.instanceId)(d));
  check('not enough energy: no token', !t2.P(0).deck.battlefield.some(c => c.token) && t2.P(0).counters.energy === 2);
}

section('Indoraptor');
{
  const run = (pickSac) => {
    const t = base(); const r = card(t, 'Indoraptor, the Perfect Hybrid', 'battlefield'); const victim = bear(t, 1, 'Victim'); const life = t.P(1).life;
    ev(t, { type: 'damage-permanent', targetId: r.instanceId, sourceId: 'x', amount: 1 });
    flow(t, d => (pickSac ? want(victim.instanceId)(d) : want('none')(d)));
    return { t, victim, lost: life - t.P(1).life };
  };
  const a = run(true); check('sacrificing a creature prevents the damage', zone(a.t, a.victim) === 'graveyard' && a.lost === 0, `${zone(a.t, a.victim)} ${a.lost}`);
  const b = run(false); check('otherwise damage equal to its power', zone(b.t, b.victim) === 'battlefield' && b.lost === 3, `${zone(b.t, b.victim)} ${b.lost}`);
}

section('Biting-Palm Ninja');
{
  const t = base(); const n = card(t, 'Biting-Palm Ninja', 'battlefield'); now(t, n).counters = { menace: 1 };
  const land2 = mk(t, 1, 'hand', SC('Their Land', 'Land')); const spell = mk(t, 1, 'hand', SC('Their Spell', 'Instant', '', { mv: 2 })); const spell2 = mk(t, 1, 'hand', SC('Their Other', 'Instant', '', { mv: 2 }));
  const hit = () => ev(t, { type: 'combat-damage-player', sourceId: n.instanceId, attackerId: n.instanceId, playerId: pid(t, 1), targetId: pid(t, 1), controllerId: pid(t, 0), amount: 3 });
  hit(); flow(t, d => want('yes', spell2.instanceId, land2.instanceId)(d));
  check('counter removed, chosen nonland card exiled', counters(t, n, 'menace') === 0 && zone(t, spell2) === 'exile' && zone(t, land2) === 'hand' && zone(t, spell) === 'hand', [counters(t, n, 'menace'), zone(t, spell2), zone(t, land2)].join());
  hit(); const log = flow(t, d => want('yes', spell.instanceId)(d));
  check('no counter left: nothing is exiled', zone(t, spell) === 'hand', log.map(d => d.prompt).join('/'));
}

section("Quest for Ula's Temple");
{
  const t = base(); const q = card(t, "Quest for Ula's Temple", 'battlefield'); deck(t, 0, 'Top Bear');
  step(t, 'upkeep'); flow(t, want('reveal'));
  check('revealing a creature card adds a quest counter', counters(t, q, 'quest') === 1, String(counters(t, q, 'quest')));
  mk(t, 0, 'library', SC('Top Spell', 'Instant'));
  step(t, 'upkeep'); flow(t, want('reveal'));
  check('a noncreature card adds none', counters(t, q, 'quest') === 1);
  const k = mk(t, 0, 'hand', SC('Big Kraken', 'Creature — Kraken', '', { p: '8', t: '8' })); const o = mk(t, 0, 'hand', SC('Plain Bear', 'Creature — Bear', '', { p: '2', t: '2' }));
  step(t, 'end-step'); flow(t, want(k.instanceId));
  check('under three counters: nothing', zone(t, k) === 'hand');
  now(t, q).counters = { quest: 3 };
  step(t, 'end-step'); flow(t, want(o.instanceId, k.instanceId));
  check('three counters: the Kraken is put onto the battlefield, the Bear is not offered', zone(t, k) === 'battlefield' && zone(t, o) === 'hand', [zone(t, k), zone(t, o)].join());
}

section('Furygale Flocking');
{
  const t = base(); const f = card(t, 'Furygale Flocking'); cast(t, f);
  const toks = t.P(0).deck.battlefield.filter(c => c.token);
  check('two 3/3 fliers with haste for the one opponent', toks.length === 2 && toks.every(x => effectivePower(x, def(t, x), t.game) === 3 && cardHasKeyword(x, def(t, x), 'Flying', t.game) && cardHasKeyword(x, def(t, x), 'Haste', t.game)), String(toks.length));
  check('each must attack that opponent', toks.every(x => (x.temporaryEffects || []).some(e => e.restriction === 'must-attack' && e.playerId === pid(t, 1))));
}

section('Yidris');
{
  const t = base(); const y = card(t, 'Yidris, Maelstrom Wielder', 'battlefield');
  ev(t, { type: 'combat-damage-player', sourceId: y.instanceId, attackerId: y.instanceId, playerId: pid(t, 1), targetId: pid(t, 1), controllerId: pid(t, 0), amount: 5 }); flow(t);
  const spell = mk(t, 0, 'hand', SC('Big Draw', 'Sorcery', 'Draw a card.', { mv: 3, cost: '{3}' }));
  const small = mk(t, 0, 'library', SC('Small Thing', 'Artifact', '', { mv: 1, cost: '{1}' }));
  const log = cast(t, spell);
  check('a spell cast from hand cascades', zone(t, small) !== 'library', zone(t, small) + ' ' + log.map(d => d.prompt).join('/'));
  const t2 = base(); const spell2 = mk(t2, 0, 'hand', SC('Big Draw', 'Sorcery', 'Draw a card.', { mv: 3, cost: '{3}' })); const small2 = mk(t2, 0, 'library', SC('Small Thing', 'Artifact', '', { mv: 1, cost: '{1}' })); mk(t2, 0, 'library', SC('Filler', 'Instant', '', { mv: 2 }));
  cast(t2, spell2);
  check('without the trigger it does not', zone(t2, small2) === 'library');
}

section('Under the Skin');
{
  const t = base(); const u = card(t, 'Under the Skin'); const b = deck(t, 0, 'Second'); const a = deck(t, 0, 'First');
  const log = cast(t, u, d => want(a.instanceId, b.instanceId)(d));
  check('one card is manifested and the other, just milled, can be returned', zone(t, a) === 'battlefield' && zone(t, b) === 'hand', [zone(t, a), zone(t, b), log.map(d => d.prompt).join('/')].join());
}

section("Fix What's Broken");
{
  const t = base(); const f = card(t, "Fix What's Broken"); const two = gyc(t, 'Two'); const rock = gyc(t, 'Rock', 'Artifact'); const three = gyc(t, 'Three', 'Creature — Bear', 0, { mv: 3, cost: '{3}' }); const ench = gyc(t, 'Ench', 'Enchantment');
  const life = t.P(0).life;
  cast(t, f, d => (d.kind === 'number' ? 2 : undefined));
  check('pay 2 life: artifact and creature cards of mana value 2 return', life - t.P(0).life === 2 && zone(t, two) === 'battlefield' && zone(t, rock) === 'battlefield' && zone(t, three) === 'graveyard' && zone(t, ench) === 'graveyard', [life - t.P(0).life, zone(t, two), zone(t, rock), zone(t, three), zone(t, ench)].join());
}

section("Ghouls' Night Out");
{
  const t = base(); const g = card(t, "Ghouls' Night Out"); const a = gyc(t, 'Mine'); const a2 = gyc(t, 'Mine Too'); const b = gyc(t, 'Theirs', 'Creature — Bear', 1);
  cast(t, g, want(a2.instanceId));
  const za = now(t, a2), zb = now(t, b);
  check('one creature card from each graveyard enters under your control', zone(t, a2) === 'battlefield' && zone(t, a) === 'graveyard' && zone(t, b) === 'battlefield' && where(t, b).i === 0, [zone(t, a), zone(t, a2), zone(t, b), where(t, b).i].join());
  check('they are Zombies with decayed', /Zombie/.test(def(t, za).typeLine) && za.decayedB213C && zb.decayedB213C, def(t, za).typeLine);
  const { validateBlock } = await import('../../src/engine/rules.js');
  check('decayed: it cannot block', !validateBlock({ blocker: za, definition: def(t, za), attackerDefinition: def(t, zb), game: t.game }).legal, JSON.stringify(validateBlock({ blocker: za, definition: def(t, za), attackerDefinition: def(t, zb), game: t.game })));
}

section('The Eagles Are Coming!');
{
  for (const kicked of [false, true]) {
    const t = base(); const e = card(t, 'The Eagles Are Coming!'); const a = bear(t, 0, 'A'); const b = bear(t, 0, 'B');
    cast(t, e, d => (d.options?.some(o => o.id === 'kick' || /kick/i.test(o.label)) ? d.options.find(o => (kicked ? !/^(no|don)/i.test(o.label) : /^(no|don)|not/i.test(o.label)))?.id : want(a.instanceId, b.instanceId)(d)));
    const back = [a, b].filter(x => zone(t, x) === 'hand').length;
    check(`${kicked ? 'kicked: both' : 'not kicked: one'} returned`, back === (kicked ? 2 : 1), String(back));
    t.game.turnNumber++; ev(t, { type: 'upkeep', playerId: pid(t, 1), activePlayerId: pid(t, 1) }); flow(t);
    const birds = t.P(0).deck.battlefield.filter(c => c.token).length;
    check('as many Birds at the next upkeep', birds === back, String(birds));
  }
}

section('One Last Job');
{
  const t = base(); const j = card(t, 'One Last Job'); const host = bear(t, 0, 'Host'); const blade = gyc(t, 'Blade', 'Artifact — Equipment');
  cast(t, j, d => { const m = d.options?.find(o => /Aura or Equipment/.test(o.label)); return m ? (d.kind === 'choose-many' ? [m.id] : m.id) : want(blade.instanceId, host.instanceId)(d); });
  check('the Equipment returns attached to your creature', zone(t, blade) === 'battlefield' && now(t, blade).attachedTo === host.instanceId, [zone(t, blade), now(t, blade)?.attachedTo].join());
}

section("Dead Man's Chest");
{
  const t = base(); const v = bear(t, 1, 'Victim', 3, 3); const ch = card(t, "Dead Man's Chest", 'battlefield'); now(t, ch).attachedTo = v.instanceId;
  const cards = ['One', 'Two', 'Three', 'Four'].map(n => deck(t, 1, n)).reverse();
  t.edit({ kind: 'move', instanceId: v.instanceId, to: 'graveyard' }); flow(t);
  const exiled = cards.filter(c => zone(t, c) === 'exile');
  check('three cards (its power) leave the owner\u2019s library, castable by you', exiled.length === 3 && exiled.every(c => now(t, c).playPermission?.playerId === pid(t, 0) && now(t, c).playPermission.anyMana), String(exiled.length));
}

section('Inside Information');
{
  const t = base(); const i = card(t, 'Inside Information'); const theirs = mk(t, 1, 'library', SC('Their Bear', 'Creature — Bear', '', { p: '2', t: '2', mv: 3, cost: '{1}{G}{G}' }));
  cast(t, i, d => (d.kind === 'number' ? 1 : undefined));
  check('their top card is exiled with a permission', zone(t, theirs) === 'exile' && now(t, theirs).playPermission?.playerId === pid(t, 0), zone(t, theirs));
  const life = t.P(0).life; const x = cast(t, now(t, theirs));
  check('cast by paying 3 life and no mana', zone(t, theirs) === 'battlefield' && life - t.P(0).life === 3 && t.P(0).deck.battlefield.filter(c => c.tapped).length === 3, [zone(t, theirs), life - t.P(0).life, t.P(0).deck.battlefield.filter(c => c.tapped).length].join());
}

section("Let's Play a Game");
for (const delirium of [false, true]) {
  const t = base(); const g = card(t, "Let's Play a Game");
  if (delirium) for (const ty of ['Creature — Bear', 'Artifact', 'Instant', 'Land']) gyc(t, ty, ty);
  let shown; cast(t, g, d => { if (/choose/i.test(d.title || '') && d.options?.length === 3) { shown = d; return d.max > 1 ? d.options.map(o => o.id) : d.kind === 'choose-many' ? [d.options[2].id] : d.options[2].id; } return undefined; });
  check(delirium ? 'delirium: up to all three modes' : 'no delirium: one mode', shown?.max === (delirium ? 3 : 1) && t.P(0).life - t.P(1).life >= 6, JSON.stringify([shown?.max, t.P(0).life, t.P(1).life]));
}
done();
