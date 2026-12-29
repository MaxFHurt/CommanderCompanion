// Card rules batch 76 (agent A): each new wording played through the real game (effects-b186A.js).
//   node tests/node/b332.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(332);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { refreshManaSource } from '../../src/engine/transactions.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b186A-def-${++uid}`;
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

const pid = (t, i) => t.P(i).playerId;
const nm = (t, c) => definitionFor(t.game, c)?.name;
const inHand = (t, i, c) => has(t.P(i).deck.hand, c);
const card = (t, i, zone, name, type = 'Creature — Bear', x = {}) => mk(t, i, zone, SC(name, type, x.text || '', { p: x.p ?? (/Creature/.test(type) ? '2' : null), t: x.t ?? (/Creature/.test(type) ? '2' : null), ...x }));
const sorcery = (t, name, text, pick, cost = '{0}', type = 'Sorcery') => spell(t, name, type, text, pick, cost);
/** Answer by title/prompt: rules is a list of [regex on prompt+title, answer(decision)]. */
const by = (...rules) => d => { for (const [re, f] of rules) if (re.test(`${d.title || ''} ${d.prompt || ''} ${d.kind}`)) return typeof f === 'function' ? f(d) : f; return undefined; };
const opt = (re, d) => d.options.find(o => re.test(o.label))?.id;

section('Endless Ranks of HYDRA');
{
  const t = base();
  const { r } = sorcery(t, 'Endless Ranks of HYDRA', 'For each opponent, you create a 2/1 black Villain creature token with menace.\nWhenever your commander enters or attacks, you may pay {1}{B}. If you do, return this card from your graveyard to your hand.');
  check('cast', r.ok, r.error);
  check('one Villain per opponent', named(t, 0, 'Villain').length === 1, String(named(t, 0, 'Villain').length));
}

section('Endless Ranks of HYDRA: the graveyard trigger');
{
  const t = base();
  const text = 'For each opponent, you create a 2/1 black Villain creature token with menace.\nWhenever your commander enters or attacks, you may pay {1}{B}. If you do, return this card from your graveyard to your hand.';
  const r = mk(t, 0, 'graveyard', SC('Endless Ranks of HYDRA', 'Sorcery', text));
  for (let i = 0; i < 2; i++) refreshManaSource(t.game, t.P(0), mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land \u2014 Swamp', '{T}: Add {B}.')));
  const boss = creature(t, 0, 'Boss', 3, 3, 'Legendary Creature \u2014 Human');
  t.P(0).commanders = [{ cardId: boss.definitionId, casts: 0 }];
  fire(t, { type: 'attacks', sourceId: boss.instanceId, definitionId: boss.definitionId, playerId: pid(t, 0), controllerId: pid(t, 0), typeLine: 'Legendary Creature \u2014 Human', defenderId: pid(t, 1) }, by([/pay/i, 'pay']));
  check('paid: back to hand', inHand(t, 0, r), JSON.stringify(asked.map(d => d.kind + d.title)));
}

section('Defossilize');
{
  const t = base();
  const dead = card(t, 0, 'graveyard', 'Old Bones');
  const [spellCard, land] = top(t, 0, [BEAR('Top One'), SC('Top Land', 'Land', '')]);
  const { r } = sorcery(t, 'Defossilize', 'Return target creature card from your graveyard to the battlefield. That creature explores, then it explores again.', by([/Explore 1/, true]));
  check('cast', r.ok, r.error);
  const back = bf(t, 0).find(x => x.instanceId === dead.instanceId);
  check('returned', !!back);
  check('one counter (nonland to graveyard), then the land to hand', back?.counters?.['+1/+1'] === 1 && inHand(t, 0, land) && has(gy(t), spellCard), JSON.stringify(back?.counters));
}

section("Fertilid's Favor");
{
  const t = base();
  const bear = creature(t, 0, 'Grizzly');
  const forest = card(t, 1, 'library', 'Forest Basic', 'Basic Land — Forest');
  const before = bf(t, 1).length;
  const { r } = sorcery(t, "Fertilid's Favor", 'Target player searches their library for a basic land card, puts it onto the battlefield tapped, then shuffles. Put two +1/+1 counters on up to one target artifact or creature.', by([/target player/i, d => opt(new RegExp(t.P(1).displayName), d)], [/search/i, d => d.options ? [d.options[0].id] : true], [/artifact or creature/i, d => bear.instanceId]), '{0}', 'Instant');
  check('cast', r.ok, r.error);
  check('counters', bear.counters?.['+1/+1'] === 2, JSON.stringify(bear.counters));
  check('the target player got a basic land, tapped', bf(t, 1).length === before + 1 && bf(t, 1).at(-1).tapped, `${before} ${bf(t, 1).length} ${asked.map(d => d.kind + ':' + d.title)}`);
}

section('Specimen Freighter targets');
{
  const t = base();
  const craft = card(t, 1, 'battlefield', 'Big Ship', 'Artifact Creature — Spacecraft');
  const bear = creature(t, 1, 'Their Bear');
  const text = "When this Spacecraft enters, return up to two target non-Spacecraft creatures to their owners' hands.";
  spell(t, 'Specimen Freighter', 'Artifact — Spacecraft', text, d => d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : undefined);
  check('the bear returned, the Spacecraft stayed', inHand(t, 1, bear) && has(bf(t, 1), craft), JSON.stringify(asked.map(d => d.options?.map(o => o.label))));
}

section('Syphon Soul');
{
  const t = base();
  const l0 = t.P(0).life, l1 = t.P(1).life;
  sorcery(t, 'Syphon Soul', 'Syphon Soul deals 2 damage to each other player. You gain life equal to the damage dealt this way.');
  check('opponent takes 2, you gain 2', t.P(1).life === l1 - 2 && t.P(0).life === l0 + 2, `${t.P(0).life} ${t.P(1).life}`);
}

section('Mirrorweave');
{
  const t = base();
  const a = creature(t, 0, 'Small', 1, 1), big = creature(t, 1, 'Big', 6, 6), c = creature(t, 1, 'Mid', 3, 3);
  sorcery(t, 'Mirrorweave', 'Each other creature becomes a copy of target nonlegendary creature until end of turn.', by([/nonlegendary/i, big.instanceId]), '{0}', 'Instant');
  check('others are copies', nm(t, a) === 'Big' && nm(t, c) === 'Big' && nm(t, big) === 'Big', [a, big, c].map(x => nm(t, x)).join());
}

section('New Frontiers');
{
  const t = base();
  const mine = [1, 2, 3].map(i => card(t, 0, 'library', `M${i}`, 'Basic Land — Forest'));
  const theirs = [1, 2].map(i => card(t, 1, 'library', `T${i}`, 'Basic Land — Island'));
  for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', SC('Wastes Rock', 'Land', '{T}: Add {G}.'));
  const n0 = bf(t, 0).length, n1 = bf(t, 1).length;
  const { r } = sorcery(t, 'New Frontiers', 'Each player may search their library for up to X basic land cards and put them onto the battlefield tapped. Then each player who searched their library this way shuffles.', by([/number/, 2], [/choose-many/, d => d.options.slice(0, d.max).map(o => o.id)]), '{X}');
  check('cast', r.ok, r.error);
  check('X is asked once', asked.filter(d => d.kind === 'number').length === 1, asked.map(d => d.kind).join());
  check('each player got 2 tapped basics', bf(t, 0).length === n0 + 2 && bf(t, 1).length === n1 + 2 && bf(t, 1).slice(-2).every(x => x.tapped), `${bf(t, 0).length - n0} ${bf(t, 1).length - n1}`);
}

section('Karona');
{
  const t = base();
  const text = 'Haste\nAt the beginning of each player\'s upkeep, that player untaps Karona and gains control of it.';
  const k = mk(t, 0, 'battlefield', SC('Karona, False God', 'Legendary Creature — Avatar', text, { p: '5', t: '5' }));
  k.tapped = true;
  t.game.activePlayerId = pid(t, 1); t.game.phase = 'upkeep';
  fire(t, { type: 'upkeep', playerId: pid(t, 1), controllerId: pid(t, 1) });
  check('the upkeep player untaps it and takes it', has(bf(t, 1), k) && !k.tapped && !has(bf(t, 0), k));
  fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('and it comes back on your upkeep', has(bf(t, 0), k));
}

section('Shadow Urchin');
{
  const t = base();
  const text = 'Whenever a creature you control with one or more counters on it dies, exile that many cards from the top of your library. Until your next end step, you may play those cards.';
  mk(t, 0, 'battlefield', SC('Shadow Urchin', 'Creature — Ouphe', text, { p: '3', t: '4' }));
  const marked = creature(t, 0, 'Marked'), plain = creature(t, 0, 'Plain');
  marked.counters = { '+1/+1': 2, charge: 1 };
  const ex = () => (t.P(0).deck.exile || []).length;
  die(t, plain);
  check('no counters, nothing', ex() === 0, String(ex()));
  die(t, marked);
  check('three counters, three cards, playable', ex() === 3 && t.P(0).deck.exile.every(c => c.playPermission), String(ex()));
}

section('Duel for Dominance');
{
  const text = "Coven — Choose target creature you control and target creature you don't control. If you control three or more creatures with different powers, put a +1/+1 counter on the chosen creature you control. Then the chosen creatures fight each other.";
  for (const coven of [true, false]) {
    const t = base();
    const a = creature(t, 0, 'Fighter', 2, 5); creature(t, 0, 'One', 1, 1); creature(t, 0, 'Three', coven ? 3 : 1, 1);
    const b = creature(t, 1, 'Foe', 2, 9);
    sorcery(t, 'Duel for Dominance', text, by([/you control/i, d => opt(/Fighter/, d) || b.instanceId], [/don't control/i, b.instanceId]), '{0}', 'Instant');
    check(coven ? 'coven: a counter, then they fight' : 'no coven: just the fight', (a.counters?.['+1/+1'] || 0) === (coven ? 1 : 0) && b.damageMarked === (coven ? 3 : 2) && a.damageMarked === 2, `${a.counters?.['+1/+1']} ${a.damageMarked} ${b.damageMarked}`);
  }
}

section('Coordinated Clobbering');
{
  const t = base();
  const a = creature(t, 0, 'A', 2, 2), b = creature(t, 0, 'B', 3, 3), foe = creature(t, 1, 'Foe', 1, 9);
  sorcery(t, 'Coordinated Clobbering', 'Tap one or two target untapped creatures you control. They each deal damage equal to their power to target creature an opponent controls.', by([/untapped|one or two/i, d => d.options.map(o => o.id).slice(0, 2)], [/opponent controls/i, foe.instanceId]));
  check('both tapped, 5 damage on the foe', a.tapped && b.tapped && foe.damageMarked === 5 && !a.damageMarked, `${a.tapped} ${b.tapped} ${foe.damageMarked}`);
}

section('Reign of the Pit');
{
  const t = base();
  creature(t, 0, 'Mine', 3, 3); creature(t, 1, 'Theirs', 4, 4);
  sorcery(t, 'Reign of the Pit', 'Each player sacrifices a creature of their choice. Create an X/X black Demon creature token with flying, where X is the total power of the creatures sacrificed this way.');
  const d = named(t, 0, 'Demon')[0];
  check('both sacrificed, a 7/7 flying Demon', bf(t, 1).every(c => nm(t, c) !== 'Theirs') && !!d && effectivePower(d, definitionFor(t.game, d), t.game) === 7 && cardHasKeyword(d, definitionFor(t.game, d), 'flying', t.game), d && String(effectivePower(d, definitionFor(t.game, d), t.game)));
}

section('Roots of Wisdom');
{
  const text = "Mill three cards, then return a land card or Elf card from your graveyard to your hand. If you can't, draw a card.";
  {
    const t = base();
    const [elf] = top(t, 0, [SC('Wood Elf', 'Creature — Elf', '', { p: '1', t: '1' }), BEAR('x'), BEAR('y'), BEAR('next')]);
    const h = hand(t);
    sorcery(t, 'Roots of Wisdom', text);
    check('the milled Elf comes back, no draw', inHand(t, 0, elf) && hand(t) === h + 1, String(hand(t) - h));
  }
  {
    const t = base();
    top(t, 0, [BEAR('a'), BEAR('b'), BEAR('c'), BEAR('drawn')]);
    const h = hand(t);
    sorcery(t, 'Roots of Wisdom', text);
    check('nothing to return: draw', hand(t) === h + 1 && t.P(0).deck.hand.some(c => nm(t, c) === 'drawn'));
  }
}

section('Orzhov Charm');
{
  const t = base();
  const bear = creature(t, 0, 'Dressed');
  const aura = mk(t, 0, 'battlefield', SC('Cloak', 'Enchantment — Aura', 'Enchant creature'));
  aura.attachedTo = bear.instanceId;
  sorcery(t, 'Orzhov Charm', 'Choose one —\n• Return target creature you control and all Auras you control attached to it to their owner\'s hand.\n• Destroy target creature and you lose life equal to its toughness.\n• Return target creature card with mana value 1 or less from your graveyard to the battlefield.', by([/choose 1/i, d => [d.options[0].id]], [/creature you control/i, bear.instanceId]), '{0}', 'Instant');
  check('creature and Aura in hand', inHand(t, 0, bear) && inHand(t, 0, aura), JSON.stringify(asked.map(d => d.title + d.prompt)));
}

section('Do or Die');
{
  const t = base();
  const a = creature(t, 1, 'Alpha'), b = creature(t, 1, 'Beta');
  sorcery(t, 'Do or Die', "Separate all creatures target player controls into two piles. Destroy all creatures in the pile of that player's choice. They can't be regenerated.", by([/target player/i, d => opt(new RegExp(t.P(1).displayName), d)], [/first pile/i, d => [a.instanceId]], [/pile to be destroyed/, 'two']));
  check('the chosen (second) pile dies, the other stays', has(bf(t, 1), a) && has(gy(t, 1), b), JSON.stringify(asked.map(d => d.kind + d.prompt)));
}

section('Steam Augury and Intrude on the Mind');
for (const intrude of [false, true]) {
  const t = base();
  const five = top(t, 0, ['a', 'b', 'c', 'd', 'e'].map(n => BEAR(n)));
  const text = 'Reveal the top five cards of your library and separate them into two piles. An opponent chooses one of those piles. Put that pile into your hand and the other into your graveyard.' + (intrude ? " Create a 0/0 colorless Thopter artifact creature token with flying, then put a +1/+1 counter on it for each card put into your graveyard this way." : '');
  sorcery(t, intrude ? 'Intrude on the Mind' : 'Steam Augury', text, by([/first pile\. The rest/i, d => [five[0].instanceId, five[1].instanceId]], [/Choose a pile/, 'two']), '{0}', 'Instant');
  check('the opponent chose pile two: three to hand, two to graveyard', five.slice(2).every(c => inHand(t, 0, c)) && five.slice(0, 2).every(c => has(gy(t), c)));
  if (intrude) { const th = named(t, 0, 'Thopter')[0]; check('Thopter with 2 counters', th?.counters?.['+1/+1'] === 2, JSON.stringify(th?.counters)); }
}

section('Blot Out');
{
  const t = base();
  const small = creature(t, 1, 'Cheap', 2, 2, 'Creature — Bear', { cmc: 2 }), dear = creature(t, 1, 'Dear', 1, 1, 'Creature — Bear', { cmc: 6 });
  sorcery(t, 'Blot Out', 'Target opponent exiles a creature or planeswalker they control with the greatest mana value among creatures and planeswalkers they control.', undefined, '{0}', 'Instant');
  check('the greatest mana value is exiled', has(t.P(1).deck.exile, dear) && has(bf(t, 1), small));
}

section('Highcliff Felidar');
{
  const t = base();
  const big = creature(t, 1, 'Huge', 8, 8), small = creature(t, 1, 'Tiny', 1, 1), mine = creature(t, 0, 'Mine', 9, 9);
  spell(t, 'Highcliff Felidar', 'Creature — Cat Beast', 'When this creature enters, for each opponent, choose a creature with the greatest power among creatures that player controls. Destroy those creatures.');
  check("only the opponent's greatest dies", has(gy(t, 1), big) && has(bf(t, 1), small) && has(bf(t, 0), mine));
}

section('Stitcher Geralf');
{
  const t = base();
  const g = mk(t, 0, 'battlefield', SC('Stitcher Geralf', 'Legendary Creature — Human Wizard', '{0}: Each player mills three cards. Exile up to two creature cards put into graveyards this way. Create an X/X blue Zombie creature token, where X is the total power of the cards exiled this way.', { p: '3', t: '4' }));
  const [x] = top(t, 0, [SC('Ogre', 'Creature — Ogre', '', { p: '4', t: '4' }), SC('Rock', 'Artifact', ''), SC('Rock2', 'Artifact', '')]);
  const [y] = top(t, 1, [SC('Imp', 'Creature — Imp', '', { p: '2', t: '2' }), SC('Rock3', 'Artifact', ''), SC('Rock4', 'Artifact', '')]);
  const l0 = lib(t, 0).length;
  const r = activate(t, g, /mills/, by([/creature cards/i, d => d.options.map(o => o.id).slice(0, 2)]));
  check('activated', r.ok, r.error);
  const z = named(t, 0, 'Zombie')[0];
  check('6/6 Zombie, both exiled', lib(t, 0).length === l0 - 3 && !!z && effectivePower(z, definitionFor(t.game, z), t.game) === 6 && has(t.P(0).deck.exile, x) && has(t.P(1).deck.exile, y), z && String(effectivePower(z, definitionFor(t.game, z), t.game)));
}

section("Rakdos's Return");
{
  const t = base();
  for (const n of ['p', 'q', 'r']) card(t, 1, 'hand', n);
  for (let i = 0; i < 2; i++) mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest', '{T}: Add {G}.'));
  const h = hand(t, 1), l = t.P(1).life;
  const { r } = sorcery(t, "Rakdos's Return", "Rakdos's Return deals X damage to target opponent or planeswalker. That player or that planeswalker's controller discards X cards.", by([/number/, 2], [/opponent or planeswalker/i, d => opt(new RegExp(t.P(1).displayName), d)]), '{X}');
  check('cast', r.ok, r.error);
  check('X is asked once', asked.filter(d => d.kind === 'number').length === 1, asked.map(d => d.kind).join());
  check('2 damage and 2 discards', t.P(1).life === l - 2 && hand(t, 1) === h - 2, `${l - t.P(1).life} ${h - hand(t, 1)}`);
}

section("Rakdos's Return at a planeswalker");
{
  const t = base();
  for (const n of ['p', 'q']) card(t, 1, 'hand', n);
  const walker = mk(t, 1, 'battlefield', SC('Their Walker', 'Legendary Planeswalker \u2014 Jace', '', { loyalty: '1' }));
  walker.counters = { loyalty: 1 };
  for (let i = 0; i < 2; i++) refreshManaSource(t.game, t.P(0), mk(t, 0, 'battlefield', SC('Forest', 'Basic Land \u2014 Forest', '{T}: Add {G}.')));
  const h = hand(t, 1), l = t.P(1).life;
  sorcery(t, "Rakdos's Return", "Rakdos's Return deals X damage to target opponent or planeswalker. That player or that planeswalker's controller discards X cards.", by([/number/, 1], [/opponent or planeswalker/i, walker.instanceId]), '{X}');
  check('its controller discards, not their life', has(gy(t, 1), walker) && hand(t, 1) === h - 1 && t.P(1).life === l, `${h - hand(t, 1)} ${l - t.P(1).life}`);
}

section('Crosis');
for (const paid of [true, false]) {
  const t = base();
  const c = mk(t, 0, 'battlefield', SC('Crosis, the Purger', 'Legendary Creature — Dragon', 'Flying\nWhenever Crosis deals combat damage to a player, you may pay {2}{B}. If you do, choose a color, then that player reveals their hand and discards all cards of that color.', { p: '6', t: '6' }));
  for (let i = 0; i < 3; i++) refreshManaSource(t.game, t.P(0), mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp', '{T}: Add {B}.')));
  const red = card(t, 1, 'hand', 'Red One', 'Creature — Bear', { colors: ['R'] }), blue = card(t, 1, 'hand', 'Blue One', 'Creature — Bear', { colors: ['U'] });
  fire(t, { type: 'combat-damage-player', sourceId: c.instanceId, definitionId: c.definitionId, playerId: pid(t, 1), controllerId: pid(t, 0), amount: 6 }, by([/Choose a color/, 'R'], [/pay/i, paid ? 'pay' : 'no']));
  check(paid ? 'paid: red cards discarded' : 'declined: nothing', paid ? has(gy(t, 1), red) && inHand(t, 1, blue) : inHand(t, 1, red) && inHand(t, 1, blue), JSON.stringify(asked.map(d => d.kind + ':' + d.prompt)));
}

section('Ill-Gotten Gains');
{
  const t = base();
  const inGy = card(t, 0, 'graveyard', 'Buried'), inH = card(t, 0, 'hand', 'Held'), their = card(t, 1, 'hand', 'Theirs');
  const { c } = sorcery(t, 'Ill-Gotten Gains', 'Exile Ill-Gotten Gains. Each player discards their hand, then returns up to three cards from their graveyard to their hand.', by([/return up to three/i, d => d.options.map(o => o.id).slice(0, d.max)]));
  check('discarded cards can come back; the spell is exiled', inHand(t, 0, inGy) && inHand(t, 0, inH) && inHand(t, 1, their) && has(t.P(0).deck.exile, c));
}

section('Recall');
{
  const t = base();
  const old = card(t, 0, 'graveyard', 'Treasure Map', 'Artifact'), junk = card(t, 0, 'hand', 'Junk', 'Artifact'), keep = card(t, 0, 'hand', 'Keeper', 'Artifact');
  for (let i = 0; i < 2; i++) mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest', '{T}: Add {G}.'));
  const { r, c } = sorcery(t, 'Recall', 'Discard X cards, then return a card from your graveyard to your hand for each card discarded this way. Exile Recall.', by([/number/, 1], [/Discard 1/, [junk.instanceId]], [/Return 1/, [old.instanceId]]), '{X}{X}');
  check('cast', r.ok, r.error);
  check('one discarded, one returned, Recall exiled', has(gy(t), junk) && inHand(t, 0, old) && inHand(t, 0, keep) && has(t.P(0).deck.exile, c), JSON.stringify(asked.map(d => d.kind + ':' + d.prompt)));
}

section('Decoy Gambit');
for (const draws of [true, false]) {
  const t = base();
  const bear = creature(t, 1, 'Target Bear');
  const h = hand(t, 0);
  sorcery(t, 'Decoy Gambit', "For each opponent, choose up to one target creature that player controls, then return that creature to its owner's hand unless its controller has you draw a card.", by([/to keep/, draws], [/up to one/i, d => d.kind === 'choose-many' ? [bear.instanceId] : bear.instanceId]), '{0}', 'Instant');
  check(draws ? 'they let you draw and keep it' : 'returned', draws ? has(bf(t, 1), bear) && hand(t) === h + 1 : inHand(t, 1, bear) && hand(t) === h, JSON.stringify(asked.map(d => d.kind + ':' + d.prompt)));
}

section('Creeping Dread');
{
  const t = base();
  const d = mk(t, 0, 'battlefield', SC('Creeping Dread', 'Enchantment', 'At the beginning of your upkeep, each player discards a card. Each opponent who discarded a card that shares a card type with the card you discarded loses 3 life.'));
  card(t, 0, 'hand', 'My Creature'); card(t, 1, 'hand', 'Their Creature'); card(t, 1, 'hand', 'Their Rock', 'Artifact');
  const l = t.P(1).life;
  fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }, by([/discard a card/, x => opt(/Creature/, x) || x.options[0].id]));
  check('shared type: 3 life lost', t.P(1).life === l - 3, String(l - t.P(1).life));
  card(t, 0, 'hand', 'My Creature 2');
  fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('different type: nothing', t.P(1).life === l - 3, String(l - t.P(1).life));
}

section('Absorb Identity');
{
  const t = base();
  const shifter = creature(t, 0, 'Morpher', 1, 1, 'Creature — Shapeshifter'), foe = creature(t, 1, 'Titan', 7, 7);
  sorcery(t, 'Absorb Identity', "Return target creature to its owner's hand. You may have Shapeshifters you control become copies of that creature until end of turn.", by([/target creature/i, foe.instanceId], [/Shapeshifters/, true]), '{0}', 'Instant');
  check('returned and copied', inHand(t, 1, foe) && nm(t, shifter) === 'Titan', nm(t, shifter));
}

section('Mirror-Mad Phantasm');
{
  const t = base();
  const text = "Flying\n{0}: This creature's owner shuffles it into their library. If that player does, they reveal cards from the top of that library until a card named Mirror-Mad Phantasm is revealed. The player puts that card onto the battlefield and all other cards revealed this way into their graveyard.";
  const p = mk(t, 0, 'battlefield', SC('Mirror-Mad Phantasm', 'Creature — Spirit', text, { p: '5', t: '1' }));
  const n = lib(t).length, g = gy(t).length;
  const r = activate(t, p, /shuffles/);
  check('activated', r.ok, r.error);
  check('it is back, the revealed cards are in the graveyard', has(bf(t, 0), p) && lib(t).length + (gy(t).length - g) === n, `${n} ${lib(t).length} ${gy(t).length - g}`);
}

done();
