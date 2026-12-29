// Card rules batch 74 (agent A): each new wording played through the real engine.
//   node tests/node/b326.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(326);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { cardHasKeyword } from '../../src/engine/combat.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { abilityRows } from '../../src/game/legal.js';
import { modalSpellSpec } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: x.faces ? 'transform' : 'normal', card_faces: x.faces, loyalty: x.loyalty });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b326-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(players = 2) {
  const t = newGame(Array(players).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p: String(p), t: String(tough), colors: x.colors, cmc: x.cmc }));
const bf = (t, i) => t.P(i).deck.battlefield;
const has = (t, i, c) => bf(t, i).some(x => x.instanceId === c.instanceId);
const inZone = (t, i, zone, c) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; }).reverse(); };
const toks = (t, i, name) => bf(t, i).filter(x => x.token && definitionFor(t.game, x)?.name === name);
/** Compile `text`, answer its questions with `pick(decision)` (default: the first options), then apply it. */
function play(t, text, name, { bindings = {}, pick } = {}) {
  const r = compileEffectText(text, { sourceName: name });
  if (!r.supported) throw new Error(`unsupported: ${text} ${JSON.stringify(r.unsupported)}`);
  const me = t.P(0), asked = [];
  const ask = (key, build) => { const d = build(); asked.push(d); const v = pick ? pick(d) : undefined; if (v !== undefined) return v; return d.kind === 'number' ? 0 : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options ? d.options[0].id : true; };
  const b = { sourceId: null, ...bindings };
  if (r.requirements.length) gatherRequirements(t.game, { player: me, sourceName: name, cancellable: false }, r.requirements.filter(q => !(q.bind in b)), b, ask, 'x');
  applyEffects(t.game, me.playerId, r.effects, b);
  return { r, b, asked };
}
/** Resolve everything on the stack (and waiting triggers), answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined) {
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) { const v = pick(d); t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' });
  }
}
const enters = (t, i, c) => queueTriggers(t.game, { type: 'enters-battlefield', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(i).playerId, typeLine: definitionFor(t.game, c).typeLine });

section('Flux, Steal the Show, Mishra\'s Command');
{
  const t = base(); const a = mk(t, 0, 'hand', SC('A', 'Land')); mk(t, 0, 'hand', SC('B', 'Land')); mk(t, 1, 'hand', SC('C', 'Land'));
  play(t, 'Each player discards any number of cards, then draws that many cards. Draw a card.', 'Flux', { pick: d => d.playerId === t.P(0).playerId ? [a.instanceId] : [] });
  check('I discard one and draw one, then one more; the opponent keeps theirs', hand(t) === 3 && inZone(t, 0, 'graveyard', a) && hand(t, 1) === 1 && !t.P(1).deck.graveyard.length, `${hand(t)} ${hand(t, 1)}`);
  const t2 = base(); const c = mk(t2, 1, 'hand', SC('C', 'Land')), e = mk(t2, 1, 'hand', SC('E', 'Land'));
  play(t2, 'Target player discards any number of cards, then draws that many cards.', 'Steal the Show', { bindings: { player0: t2.P(1).playerId } });
  check('the target player chooses, discards two and draws two', hand(t2, 1) === 2 && inZone(t2, 1, 'graveyard', c) && inZone(t2, 1, 'graveyard', e) && hand(t2) === 0);
  const t3 = base(); mk(t3, 1, 'hand', SC('C', 'Land')); mk(t3, 1, 'hand', SC('E', 'Land'));
  const r = play(t3, 'Choose target player. They may discard up to X cards. Then they draw a card for each card discarded this way.', "Mishra's Command", { bindings: { player0: t3.P(1).playerId, X: 1 } });
  check('at most X', r.asked.find(d => d.kind === 'choose-many').max === 1 && t3.P(1).deck.graveyard.length === 1 && hand(t3, 1) === 2);
}

section('Breakthrough');
{
  const t = base(); const old = mk(t, 0, 'hand', SC('Old', 'Land'));
  const [n1, n2] = top(t, 0, ['N1', 'N2', 'N3', 'N4'].map(n => SC(n, 'Land')));
  play(t, 'Draw four cards, then choose X cards in your hand and discard the rest.', 'Breakthrough', { bindings: { X: 2 }, pick: d => d.kind === 'choose-many' ? [old.instanceId, n2.instanceId] : undefined });
  check('keeps exactly the two chosen', hand(t) === 2 && inZone(t, 0, 'hand', old) && inZone(t, 0, 'hand', n2) && inZone(t, 0, 'graveyard', n1) && t.P(0).deck.graveyard.length === 3);
  const t2 = base(); mk(t2, 0, 'hand', SC('Old', 'Land'));
  play(t2, 'Draw four cards, then choose X cards in your hand and discard the rest.', 'Breakthrough', { bindings: { X: 0 } });
  check('X = 0: the whole hand goes', hand(t2) === 0 && t2.P(0).deck.graveyard.length === 5);
}

section('Special Move, Secret Identity, Molten Collapse');
{
  const t = base(); const mine = creature(t, 0, 'Mine', 3, 3); const l = t.P(1).life;
  play(t, 'Target creature you control deals damage equal to its power to any other target. Then sacrifice it.', 'Special Move', { bindings: { target0: mine.instanceId, target1: t.P(1).playerId } });
  check('3 damage, then it is sacrificed', t.P(1).life === l - 3 && !has(t, 0, mine) && inZone(t, 0, 'graveyard', mine));
  const t2 = base(); const c = creature(t2, 0, 'Plain', 1, 1);
  play(t2, 'Until end of turn, target creature you control becomes a Hero with base power and toughness 3/4 and gains flying and vigilance.', 'Secret Identity', { bindings: { target0: c.instanceId } });
  check('flying and vigilance', cardHasKeyword(c, definitionFor(t2.game, c), 'Flying', t2.game) && cardHasKeyword(c, definitionFor(t2.game, c), 'Vigilance', t2.game));
  const spec = modalSpellSpec({ name: 'Molten Collapse', typeLine: 'Sorcery', oracleText: 'Choose one. If you descended this turn, you may choose both instead. (You descended if a permanent card was put into your graveyard from anywhere.)\n• Destroy target creature or planeswalker.\n• Destroy target noncreature, nonland permanent with mana value 1 or less.' });
  check('two modes, both only when descended', spec && spec.bothCond === 'you descended this turn' && !spec.commanderBoth && spec.compiledModes.every(x => x.supported), JSON.stringify(spec?.bothCond));
}

section('Reality Acid');
{
  const t = base(); const host = creature(t, 1, 'Host'), other = creature(t, 1, 'Other');
  const acid = mk(t, 0, 'battlefield', SC('Reality Acid', 'Enchantment — Aura', 'Enchant permanent\nWhen this Aura leaves the battlefield, enchanted permanent\'s controller sacrifices it.'));
  acid.attachedTo = host.instanceId; host.attachments = [acid.instanceId];
  moveCard(t.game, acid.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  settle(t);
  check('the enchanted creature is sacrificed by its controller', !has(t, 1, host) && inZone(t, 1, 'graveyard', host) && has(t, 1, other), JSON.stringify(t.game.log.slice(0, 3).map(e => e.text)));
}

section('Huatli −8 and Wick');
{
  const t = base();
  play(t, 'You get an emblem with "Whenever a creature you control enters, you may draw a card."', 'Huatli, Radiant Champion');
  const c = creature(t, 0, 'Newcomer'); const h = hand(t); enters(t, 0, c); settle(t);
  check('the emblem draws', hand(t) === h + 1, `${h}->${hand(t)}`);
  const TXT = 'Create a 1/1 black Snail creature token if you don\'t control a Snail. Otherwise, put a +1/+1 counter on a Snail you control.';
  const t2 = base();
  play(t2, TXT, 'Wick, the Whorled Mind');
  check('no Snail: one is made, no counter', toks(t2, 0, 'Snail').length === 1 && !toks(t2, 0, 'Snail')[0].counters?.['+1/+1']);
  play(t2, TXT, 'Wick, the Whorled Mind');
  check('a Snail: it gets a counter and no second one appears', toks(t2, 0, 'Snail').length === 1 && toks(t2, 0, 'Snail')[0].counters['+1/+1'] === 1);
}

section('Technomancer');
{
  const t = base();
  const big = mk(t, 0, 'graveyard', SC('Big', 'Artifact Creature — Golem', '', { p: '5', t: '5', cmc: 5 }));
  const plain = mk(t, 0, 'graveyard', SC('Plain', 'Creature — Bear', '', { p: '2', t: '2', cmc: 1 }));
  const [m1, m2] = top(t, 0, [SC('Small', 'Artifact Creature — Golem', '', { p: '1', t: '1', cmc: 2 }), SC('Tiny', 'Artifact Creature — Golem', '', { p: '1', t: '1', cmc: 1 }), SC('Rock', 'Land')]);
  const tech = mk(t, 0, 'battlefield', SC('Technomancer', 'Artifact Creature — Necron Wizard', 'When this creature enters, mill three cards, then return any number of artifact creature cards with total mana value 6 or less from your graveyard to the battlefield.', { p: '3', t: '4' }));
  const seen = [];
  enters(t, 0, tech); settle(t, d => { if (d.kind === 'choose-one') { seen.push(d.options.map(o => o.id)); return d.options.find(o => [big, m2].some(x => x.instanceId === o.id))?.id ?? null; } });
  check('returns 5 + 1; the 2 no longer fits and a non-artifact is never offered', has(t, 0, big) && has(t, 0, m2) && inZone(t, 0, 'graveyard', m1) && !seen.flat().includes(plain.instanceId), JSON.stringify(seen));
}

section('Jadelight Spelunker');
{
  const t = base();
  const [land, spell] = top(t, 0, [SC('Grove', 'Land'), SC('Bolt', 'Instant'), SC('Deep', 'Sorcery')]);
  const j = mk(t, 0, 'battlefield', SC('Jadelight Spelunker', 'Creature — Merfolk Scout', 'When this creature enters, it explores X times.', { p: '1', t: '1', cost: '{X}{G}{G}' }));
  j.castX = 3;
  enters(t, 0, j); const qs = []; settle(t, d => { if (d.kind === 'confirm') { qs.push(d.prompt); return qs.length === 1; } });
  check('land to hand, Bolt to graveyard, Deep stays: two counters', inZone(t, 0, 'hand', land) && inZone(t, 0, 'graveyard', spell) && j.counters?.['+1/+1'] === 2 && qs.length === 2 && /Bolt/.test(qs[0]) && /Deep/.test(qs[1]), `${JSON.stringify(j.counters)} ${qs.length}`);
}

section('Eivor');
{
  const t = base();
  const [saga, land, spell] = top(t, 0, [SC('Tale', 'Enchantment — Saga', 'I — Draw a card.\nII — Draw a card.\nIII — Draw a card.'), SC('Grove', 'Land'), SC('Bolt', 'Instant')]);
  const e = mk(t, 0, 'battlefield', SC('Eivor, Wolf-Kissed', 'Legendary Creature — Human', 'Whenever Eivor deals combat damage to a player, you mill that many cards. You may put a Saga card and/or a land card from among them onto the battlefield.', { p: '3', t: '3' }));
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: e.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3 });
  settle(t);
  check('mills three; the Saga and the land enter; the instant stays', has(t, 0, saga) && has(t, 0, land) && inZone(t, 0, 'graveyard', spell), JSON.stringify(t.game.log.slice(0, 4).map(x => x.text)));
  const s = bf(t, 0).find(x => x.instanceId === saga.instanceId);
  check('the Saga gets its lore counter', Number(s?.counters?.lore || 0) === 1, JSON.stringify(s?.counters));
}

section('Oildeep Gearhulk');
{
  const t = base(); const x = mk(t, 1, 'hand', SC('X', 'Sorcery')), y = mk(t, 1, 'hand', SC('Y', 'Instant'));
  const TXT = "Look at target player's hand. You may choose a card from it. If you do, that player discards that card, then draws a card.";
  play(t, TXT, 'Oildeep Gearhulk', { bindings: { player0: t.P(1).playerId }, pick: () => y.instanceId });
  check('the chosen card is discarded and they draw', inZone(t, 1, 'graveyard', y) && inZone(t, 1, 'hand', x) && hand(t, 1) === 2);
  const t2 = base(); mk(t2, 1, 'hand', SC('X', 'Sorcery'));
  play(t2, TXT, 'Oildeep Gearhulk', { bindings: { player0: t2.P(1).playerId }, pick: () => null });
  check('nothing chosen: no discard, no draw', hand(t2, 1) === 1 && !t2.P(1).deck.graveyard.length);
}

section('Saheeli −7 and Loki, Lord of Misrule');
{
  const t = base(); mk(t, 0, 'battlefield', SC('Rock', 'Artifact')); mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: '2', t: '2' })); mk(t, 1, 'battlefield', SC('Theirs', 'Artifact'));
  play(t, "For each artifact you control, create a token that's a copy of it. Those tokens gain haste. Exile those tokens at the beginning of the next end step.", 'Saheeli, the Gifted');
  const copy = toks(t, 0, 'Rock')[0];
  check('one copy, with haste', toks(t, 0, 'Rock').length === 1 && !toks(t, 0, 'Theirs').length && cardHasKeyword(copy, definitionFor(t.game, copy), 'Haste', t.game));
  check('an end-step exile is waiting for that token', JSON.stringify(t.game.delayedTriggers || t.game.delayed || []).includes(copy.instanceId), JSON.stringify(Object.keys(t.game).filter(k => /delay/i.test(k))));
  const t2 = base(); const chief = mk(t2, 0, 'battlefield', SC('Chief', 'Legendary Creature — Giant', '', { p: '7', t: '7' })), small = creature(t2, 0, 'Small', 1, 1), foe = creature(t2, 1, 'Foe', 1, 1);
  play(t2, "Choose target creature you control. Each creature you control other than the chosen creature becomes a copy of that creature until end of turn, except it isn't legendary. Activate only as a sorcery.", 'Loki, Lord of Misrule', { bindings: { target0: chief.instanceId } });
  const d = definitionFor(t2.game, small);
  check('mine become nonlegendary copies; the opponent\'s does not', d.name === 'Chief' && !/Legendary/.test(d.typeLine) && definitionFor(t2.game, foe).name === 'Foe' && /Legendary/.test(definitionFor(t2.game, chief).typeLine), `${d.name} ${d.typeLine}`);
}

section('Curse of Bounty');
{
  const TXT = 'Enchant player\nWhenever enchanted player is attacked, untap all nonland permanents you control. Each opponent attacking that player untaps all nonland permanents they control.';
  const t = base(3); const curse = mk(t, 0, 'battlefield', SC('Curse of Bounty', 'Enchantment — Aura Curse', TXT)); curse.attachedTo = t.P(2).playerId;
  const mine = creature(t, 0, 'Mine'), att = creature(t, 1, 'Att'), third = creature(t, 2, 'Third');
  mine.tapped = att.tapped = third.tapped = true;
  queueTriggers(t.game, { type: 'attackers-declared', controllerId: t.P(1).playerId, attackers: [att.instanceId], defenders: [t.P(2).playerId], attacks: [{ id: att.instanceId, defenderId: t.P(2).playerId }] });
  settle(t);
  check('my permanents and the attacker\'s untap, the attacked player\'s do not', !mine.tapped && !att.tapped && third.tapped);
}

section('Kethek');
{
  const t = base(); const victim = creature(t, 0, 'Victim', 2, 2, 'Creature — Bear', { cmc: 3 });
  const [big, legend, small] = top(t, 0, [SC('Big', 'Creature — Ox', '', { p: '4', t: '4', cmc: 4 }), SC('Lord', 'Legendary Creature — Ox', '', { p: '1', t: '1', cmc: 1 }), SC('Cub', 'Creature — Bear', '', { p: '1', t: '1', cmc: 2 })]);
  const k = mk(t, 0, 'battlefield', SC('Kethek', 'Legendary Creature — Phyrexian Beast', 'At the beginning of your end step, you may sacrifice another creature. If you do, reveal cards from the top of your library until you reveal a nonlegendary creature card with lesser mana value, put it onto the battlefield, then put the rest on the bottom of your library in a random order.', { p: '4', t: '4' }));
  play(t, 'You may sacrifice another creature. If you do, reveal cards from the top of your library until you reveal a nonlegendary creature card with lesser mana value, put it onto the battlefield, then put the rest on the bottom of your library in a random order.', 'Kethek', { bindings: { sourceId: k.instanceId }, pick: () => victim.instanceId });
  const lib = t.P(0).deck.remainingLibrary;
  check('the sacrificed MV 3: skips MV 4 and the legend, puts the MV 2 in', !has(t, 0, victim) && has(t, 0, small) && lib.indexOf(big) >= lib.length - 2 && lib.indexOf(legend) >= lib.length - 2);
}

section('Shellshock');
{
  const t = base(3); const a = creature(t, 1, 'A', 2, 5), b = creature(t, 2, 'B', 2, 2), c = creature(t, 2, 'C', 2, 2);
  play(t, 'For each opponent, choose up to one target creature that player controls. Shellshock deals X damage to each of those creatures. You create a Mutagen token for each creature dealt damage this way.', 'Shellshock', { bindings: { X: 2 }, pick: d => d.options.find(o => [a.instanceId, b.instanceId].includes(o.id))?.id });
  check('2 damage to each pick, two Mutagens, the other untouched', a.damageMarked === 2 && !has(t, 2, b) && has(t, 2, c) && toks(t, 0, 'Mutagen').length === 2, `${a.damageMarked} ${toks(t, 0, 'Mutagen').length}`);
}

section('The Dalek Emperor');
{
  const TXT = 'Each opponent faces a villainous choice — That player sacrifices a creature of their choice, or you create a 3/3 black Dalek artifact creature token with menace.';
  const t = base(3); const a = creature(t, 1, 'A'), a2 = creature(t, 1, 'A2');
  play(t, TXT, 'The Dalek Emperor', { pick: d => d.playerId === t.P(1).playerId ? a2.instanceId : 'token' });
  check('one sacrifices the creature they chose, the other gives a Dalek', has(t, 1, a) && !has(t, 1, a2) && toks(t, 0, 'Dalek').length === 1);
}

section('Runo Stromkirk');
{
  const TXT = 'Look at the top card of your library. You may reveal that card. If a creature card with mana value 6 or greater is revealed this way, transform Runo Stromkirk.';
  const faces = [{ name: 'Runo Stromkirk', type_line: 'Legendary Creature — Vampire Cleric', oracle_text: TXT, power: '1', toughness: '4', mana_cost: '{1}{U}{B}' }, { name: 'Krothuss, Lord of the Deep', type_line: 'Legendary Creature — Kraken Horror', oracle_text: 'Flying', power: '3', toughness: '5' }];
  const go = (cmc, reveal) => {
    const t = base(); const runo = mk(t, 0, 'battlefield', SC('Runo Stromkirk // Krothuss, Lord of the Deep', 'Legendary Creature — Vampire Cleric // Legendary Creature — Kraken Horror', '', { faces, p: '1', t: '4' }));
    top(t, 0, [SC('Top', 'Creature — Ox', '', { p: '4', t: '4', cmc })]);
    play(t, TXT, 'Runo Stromkirk // Krothuss, Lord of the Deep', { bindings: { sourceId: runo.instanceId }, pick: () => reveal });
    return definitionFor(t.game, runo).name;
  };
  check('revealed 6 or more: transforms', /Krothuss/.test(go(6, true)));
  check('smaller, or not revealed: stays', !/^Krothuss/.test(go(5, true)) && !/^Krothuss/.test(go(7, false)));
}

section('Krothuss');
{
  const TXT = "Create a tapped and attacking token that's a copy of another target attacking creature. If that creature is a Kraken, Leviathan, Octopus, or Serpent, create two of those tokens instead.";
  for (const [type, n] of [['Creature — Bear', 1], ['Creature — Octopus', 2]]) {
    const t = base(); const k = creature(t, 0, 'Krothuss', 3, 5, 'Creature — Kraken Horror'), other = creature(t, 0, 'Ally', 2, 2, type);
    t.game.phase = 'declare-attackers';
    t.game.combatState = { attackers: [k, other].map(x => ({ playerId: t.P(0).playerId, instanceId: x.instanceId, defenderId: t.P(1).playerId, targetId: null })), defenders: [t.P(1).playerId], blocks: {} };
    const r = play(t, TXT, 'Runo Stromkirk // Krothuss, Lord of the Deep', { bindings: { sourceId: k.instanceId }, pick: () => other.instanceId });
    const made = toks(t, 0, 'Ally');
    check(`${n} tapped attacking cop${n === 1 ? 'y' : 'ies'} of ${type}`, made.length === n && made.every(x => x.tapped && t.game.combatState.attackers.some(a => a.instanceId === x.instanceId)), `${made.length}`);
    check('the source itself is not offered', r.asked.every(d => !d.options?.some(o => o.id === k.instanceId)) || r.asked.length === 0, JSON.stringify(r.asked.map(d => d.options)));
  }
}

section('Elbrus');
{
  const faces = [{ name: 'Elbrus, the Binding Blade', type_line: 'Legendary Artifact — Equipment', oracle_text: 'Equipped creature gets +1/+0.\nWhen equipped creature deals combat damage to a player, unattach Elbrus, then transform it.\nEquip {1}', mana_cost: '{7}' }, { name: 'Withengar Unbound', type_line: 'Legendary Creature — Demon', oracle_text: 'Flying, intimidate, trample', power: '13', toughness: '13' }];
  const t = base(); const host = creature(t, 0, 'Host');
  const blade = mk(t, 0, 'battlefield', SC('Elbrus, the Binding Blade // Withengar Unbound', 'Legendary Artifact — Equipment // Legendary Creature — Demon', '', { faces }));
  blade.attachedTo = host.instanceId; host.attachments = [blade.instanceId];
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: host.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3 });
  settle(t);
  check('unattached and now Withengar', !blade.attachedTo && /Withengar/.test(definitionFor(t.game, blade).name), `${blade.attachedTo} ${definitionFor(t.game, blade).name}`);
}

section('ED-E');
{
  const TXT = 'Flying\nED-E My Love — Whenever you attack, if the number of attacking creatures is greater than the number of quest counters on ED-E, put a quest counter on it.\n{2}, Sacrifice ED-E: Draw a card, then draw an additional card for each quest counter on ED-E.';
  const t = base(); const ede = mk(t, 0, 'battlefield', SC('ED-E, Lonesome Eyebot', 'Legendary Artifact Creature — Robot', TXT, { p: '2', t: '1' }));
  const att = creature(t, 0, 'Att');
  const swing = () => { t.game.combatState = { ...(t.game.combatState || {}), attackers: [{ instanceId: att.instanceId, defenderId: t.P(1).playerId }], blocks: {} }; queueTriggers(t.game, { type: 'attackers-declared', controllerId: t.P(0).playerId, attackers: [att.instanceId], defenders: [t.P(1).playerId], attacks: [] }); settle(t); };
  swing();
  check('one attacker, no counters: gets one', ede.counters?.quest === 1, JSON.stringify(ede.counters));
  swing();
  check('one attacker, one counter: nothing', ede.counters.quest === 1);
  ede.counters.quest = 2; const h = hand(t);
  t.game.combatState = null;
  t.give(0, 'Forest', 'battlefield'); t.give(0, 'Forest', 'battlefield');
  t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
  t.do(0, { type: 'activate', instanceId: ede.instanceId, abilityId: abilityRows(t.game, t.P(0), ede)[0].ability.id, force: true });
  settle(t);
  check('sacrificed: draws 1 + 2', !has(t, 0, ede) && hand(t) === h + 3, `${h}->${hand(t)} ${has(t, 0, ede)}`);
}
section('a short name in a sacrifice cost is paid');
{
  const TXT = '{2}, {T}, Sacrifice Syr Ginger: You gain life equal to its power.';
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Syr Ginger, the Meal Ender', 'Legendary Artifact Creature — Food Knight', TXT, { p: '4', t: '4' }));
  const l = t.P(0).life; t.give(0, 'Forest', 'battlefield'); t.give(0, 'Forest', 'battlefield');
  t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
  t.do(0, { type: 'activate', instanceId: g.instanceId, abilityId: abilityRows(t.game, t.P(0), g)[0].ability.id, force: true });
  settle(t);
  check('she is sacrificed and you gain her power', !has(t, 0, g) && t.P(0).life === l + 4, `${l}->${t.P(0).life}`);
}
section('Wick: the sacrificed Snail\'s power; Dalek haste');
{
  const TXT = '{2}, Sacrifice a Snail: Wick deals damage equal to the sacrificed creature\'s power to each opponent. Then draw cards equal to the sacrificed creature\'s power.';
  const t = base(); const w = mk(t, 0, 'battlefield', SC('Wick, the Whorled Mind', 'Legendary Creature — Rat Warlock', TXT, { p: '2', t: '4' }));
  const s = creature(t, 0, 'Snail', 3, 3, 'Creature — Snail'); const l = t.P(1).life, h = hand(t);
  t.give(0, 'Forest', 'battlefield'); t.give(0, 'Forest', 'battlefield');
  t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
  t.do(0, { type: 'activate', instanceId: w.instanceId, abilityId: abilityRows(t.game, t.P(0), w)[0].ability.id, force: true });
  settle(t);
  check('3 damage and 3 cards', !has(t, 0, s) && t.P(1).life === l - 3 && hand(t) === h + 3, `${l}->${t.P(1).life} ${h}->${hand(t)}`);
  const t2 = base(); mk(t2, 0, 'battlefield', SC('The Dalek Emperor', 'Legendary Artifact Creature — Dalek', 'Other Daleks you control have haste.', { p: '6', t: '6' }));
  const drone = creature(t2, 0, 'Drone', 1, 1, 'Creature — Dalek'), bear = creature(t2, 0, 'Bear');
  check('other Daleks have haste, others do not', cardHasKeyword(drone, definitionFor(t2.game, drone), 'Haste', t2.game) && !cardHasKeyword(bear, definitionFor(t2.game, bear), 'Haste', t2.game));
}
done();
