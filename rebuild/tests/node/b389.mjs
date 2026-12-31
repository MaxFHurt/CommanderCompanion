// Phase 14 batch 95 A: popular by-hand cards, each played through the real game.   node tests/node/b389.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(389);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor, locateCardInGame } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { validateBlockAssignments } from '../../src/engine/rules.js';
import { abilityRows } from '../../src/game/legal.js';
import { candidatesFor, canTarget, protectedFrom } from '../../src/game/requirements.js';
import { castText, effectRunsByItself } from '../../src/game/ops.js';
import { modeCost, castModes, costChanges } from '../../src/game/casting.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b389-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const spare = t.P(i).deck.remainingLibrary.find(x => t.game.cardDefinitions[x.definitionId]?.name === 'Forest' && !x.b389);
  const c = spare || t.give(i, 'Forest', zone); if (spare && zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone }); c.b389 = true; c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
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
    if (d) { asked.push(d); let v = pick(d); if (process.env.DBG) console.log("Q", d.kind, d.title, d.prompt, d.options && d.options.map(o => o.id + ":" + o.label).join(), "->", JSON.stringify(v)); if (d.kind === 'choose-many' && v !== undefined && !Array.isArray(v)) v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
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

const zone = (t, id) => locateCardInGame(t.game, id)?.zone;
const me = t => t.P(0).playerId;
const spell = (t, name, text, x = {}) => { main(t); return mk(t, 0, 'hand', SC(name, x.type || 'Sorcery', text, { cost: '{0}', ...x })); };
const cast = (t, c, pick) => { t.do(0, { type: 'play', instanceId: c.instanceId }); settle(t, pick); };
const auto = c => { const r = analyzeDefinitionSupport(c); return r; };
const pickId = id => d => (d.options?.some(o => o.id === id) ? id : undefined);
const yes = d => (d.options?.some(o => o.id === 'yes') ? 'yes' : undefined);

section("Hoarder's Greed: repeats while the clash is won");
{
  const t = base();
  // library from the top: two drawn, then the clash card (mana value 5 wins), two drawn, then a mana value 0 card (loses)
  top(t, 0, [BEAR('D1'), BEAR('D2'), SC('Big', 'Creature — Giant', '', { p: '5', t: '5', cmc: 5 }), BEAR('D3'), SC('Zero', 'Artifact', '')]);
  top(t, 1, [SC('Opp', 'Creature — Ox', '', { p: '2', t: '2', cmc: 2 })]);
  const l0 = t.P(0).life, c = spell(t, "Hoarder's Greed", 'You lose 2 life and draw two cards, then clash with an opponent. If you win, repeat this process.');
  cast(t, c, d => (d.options?.some(o => o.id === 'top') ? 'top' : undefined));
  // after winning once the Big card stays on top, so the second draw takes it: D1, D2, Big, D3, then Zero is revealed
  check('two rounds: 4 life lost, 4 cards drawn', t.P(0).life === l0 - 4 && hand(t) === 4, `${l0} -> ${t.P(0).life}, hand ${hand(t)}`);
}
{
  const t = base();
  top(t, 0, [BEAR('D1'), BEAR('D2'), SC('Zero', 'Artifact', '')]); top(t, 1, [SC('Opp', 'Creature — Ox', '', { p: '2', t: '2', cmc: 2 })]);
  const l0 = t.P(0).life;
  cast(t, spell(t, "Hoarder's Greed", 'You lose 2 life and draw two cards, then clash with an opponent. If you win, repeat this process.'), d => (d.options?.some(o => o.id === 'bottom') ? 'bottom' : undefined));
  check('lost clash: once, and the revealed card went to the bottom', t.P(0).life === l0 - 2 && hand(t) === 2 && definitionFor(t.game, lib(t).at(-1))?.name === 'Zero', `${t.P(0).life} ${hand(t)}`);
}

section("Isildur's Fateful Strike");
{
  const text = 'Destroy target creature. If its controller has more than four cards in hand, they exile cards from their hand equal to the difference.';
  const t = base(); const v = creature(t, 1, 'Victim');
  const held = [1, 2, 3, 4, 5, 6].map(i => mk(t, 1, 'hand', BEAR('H' + i)));
  cast(t, spell(t, "Isildur's Fateful Strike", text, { type: 'Instant' }), d => (d.kind === 'choose-many' ? [held[2].instanceId, held[4].instanceId] : pickId(v.instanceId)(d)));
  check('destroyed, and its controller exiled the two they chose', zone(t, v.instanceId) === 'graveyard' && t.P(1).deck.hand.length === 4 && zone(t, held[2].instanceId) === 'exile' && zone(t, held[4].instanceId) === 'exile', `${zone(t, v.instanceId)} ${t.P(1).deck.hand.length}`);
  const t2 = base(); const w = creature(t2, 1, 'Victim'); [1, 2, 3, 4].map(i => mk(t2, 1, 'hand', BEAR('H' + i)));
  cast(t2, spell(t2, "Isildur's Fateful Strike", text, { type: 'Instant' }), pickId(w.instanceId));
  check('four cards: nothing exiled', zone(t2, w.instanceId) === 'graveyard' && t2.P(1).deck.hand.length === 4);
}

section('Desperate Plea');
{
  const line = "Return target creature card from your graveyard to the battlefield if its power is less than or equal to the sacrificed creature's power.";
  for (const [sac, back] of [[3, true], [1, false]]) {
    const t = base(); const g = mk(t, 0, 'graveyard', BEAR('Dead', { p: '2' }));
    const r = compileEffectText(line, { sourceName: 'Desperate Plea' });
    applyEffects(t.game, me(t), r.effects, { sourceId: null, [r.requirements[0].bind]: g.instanceId, sacrificedPower: sac });
    check(`sacrificed power ${sac}: a 2-power card ${back ? 'returns' : 'stays'}`, r.supported && (zone(t, g.instanceId) === 'battlefield') === back, zone(t, g.instanceId));
  }
}

section('Barrowin of Clan Undurr');
{
  const text = "Whenever Barrowin of Clan Undurr attacks, return up to one creature card with mana value 3 or less from your graveyard to the battlefield if you've completed a dungeon.";
  for (const done of [false, true]) {
    const t = base(); const b = creature(t, 0, 'Barrowin of Clan Undurr', 3, 3, 'Legendary Creature — Dwarf Cleric', { text }); const g = mk(t, 0, 'graveyard', BEAR('Dead', { cmc: 2 }));
    if (done) t.P(0).dungeonsCompleted = 1;
    fire(t, { type: 'attacks', sourceId: b.instanceId, controllerId: me(t), playerId: me(t), defenderId: t.P(1).playerId }, d => (d.kind === 'choose-many' ? [g.instanceId] : pickId(g.instanceId)(d)));
    check(done ? 'dungeon completed: the card returns' : 'no dungeon: it stays', (zone(t, g.instanceId) === 'battlefield') === done, zone(t, g.instanceId));
  }
}

section('Scion of Darkness');
{
  const text = "Whenever this creature deals combat damage to a player, you may put target creature card from that player's graveyard onto the battlefield under your control.";
  const t = base(); const s = creature(t, 0, 'Scion of Darkness', 6, 6, 'Creature — Avatar', { text });
  const theirs = mk(t, 1, 'graveyard', BEAR('Theirs')), mine = mk(t, 0, 'graveyard', BEAR('Mine'));
  let offered = null;
  fire(t, { type: 'combat-damage-player', sourceId: s.instanceId, controllerId: me(t), playerId: t.P(1).playerId, targetPlayerId: t.P(1).playerId, defenderId: t.P(1).playerId, amount: 6 }, d => { const ids = d.options?.map(o => o.id) || []; if (ids.includes(theirs.instanceId)) offered = ids; return d.kind === 'choose-many' ? [theirs.instanceId] : pickId(theirs.instanceId)(d); });
  check('only the damaged player’s graveyard is offered', offered && !offered.includes(mine.instanceId), JSON.stringify(offered));
  check('their creature is mine now', bf(t, 0).some(c => c.instanceId === theirs.instanceId) && zone(t, mine.instanceId) === 'graveyard', zone(t, theirs.instanceId));
}

section('Rhys, the Evermore');
{
  const t = base(); main(t);
  const rhys = creature(t, 0, 'Rhys, the Evermore', 2, 2, 'Legendary Creature — Elf Warrior', { text: '{0}: Remove any number of counters from target creature you control. Activate only as a sorcery.' });
  const c = creature(t, 0, 'Cub'); c.counters = { '-1/-1': 1, '+1/+1': 3 };
  const r = activate(t, rhys, /Remove any number/, d => (d.kind === 'number' ? (/-1\/-1/.test(d.prompt) ? 1 : 0) : pickId(c.instanceId)(d)));
  check('the -1/-1 counter is removed, the +1/+1 counters stay', r.ok && !c.counters['-1/-1'] && c.counters['+1/+1'] === 3, `${r.error} ${JSON.stringify(c.counters)}`);
}

section('Overseer of Vault 76');
{
  const text = 'At the beginning of combat on your turn, you may remove three quest counters from among permanents you control. When you do, put a +1/+1 counter on each creature you control and they gain vigilance until end of turn.';
  for (const [n, say] of [[3, true], [3, false], [2, true]]) {
    const t = base(); const o = creature(t, 0, 'Overseer of Vault 76', 3, 3, 'Legendary Creature — Human Advisor', { text }); o.counters = { quest: n }; const c = creature(t, 0, 'Cub');
    main(t); t.game.phase = 'combat';
    fire(t, { type: 'begin-combat', playerId: me(t), controllerId: me(t) }, d => (d.options?.some(x => x.id === 'yes') ? (say ? 'yes' : 'no') : undefined));
    const did = n >= 3 && say;
    check(`${n} counters, ${say ? 'yes' : 'no'}: ${did ? 'counters on each creature, vigilance' : 'nothing'}`, (c.counters?.['+1/+1'] || 0) === (did ? 1 : 0) && cardHasKeyword(c, definitionFor(t.game, c), 'vigilance', t.game) === did && (o.counters.quest || 0) === (did ? 0 : n), JSON.stringify([c.counters, o.counters]));
  }
}

section('Herald of Amity');
{
  const text = 'When this creature enters, exile the top eight cards of your library. You may cast an Aura spell from among them without paying its mana cost. Then put the rest on the bottom of your library in a random order.';
  const t = base(); main(t); const host = creature(t, 0, 'Cub');
  const h = creature(t, 0, 'Herald of Amity', 2, 3, 'Creature — Griffin', { text });
  const stack = top(t, 0, [BEAR('a'), SC('Halo', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.'), BEAR('b'), BEAR('c'), BEAR('d'), BEAR('e'), BEAR('f'), BEAR('g'), BEAR('Ninth')]);
  fire(t, { type: 'enters-battlefield', sourceId: h.instanceId, controllerId: me(t), ownerId: me(t), typeLine: 'Creature — Griffin' }, pickId(stack[1].instanceId));
  settle(t, pickId(host.instanceId));
  check('the Aura is cast on a creature', zone(t, stack[1].instanceId) === 'battlefield' && stack[1].attachedTo === host.instanceId, `${zone(t, stack[1].instanceId)}`);
  check('the other seven are under the ninth card', definitionFor(t.game, lib(t)[0])?.name === 'Ninth' && zone(t, stack[0].instanceId) === 'remainingLibrary');
}

section('Portent of Calamity');
{
  const text = 'Reveal the top X cards of your library. For each card type, you may exile a card of that type from among them. Put the rest into your graveyard. You may cast a spell from among the exiled cards without paying its mana cost if you exiled four or more cards this way. Then put the rest of the exiled cards into your hand.';
  const t = base();
  const cards = top(t, 0, [BEAR('C1'), SC('I1', 'Instant', 'Draw a card.'), SC('S1', 'Sorcery', 'You gain 5 life.'), SC('L1', 'Land', ''), BEAR('C2')]);
  const l0 = t.P(0).life;
  const c = spell(t, 'Portent of Calamity', text, { cost: '{X}' });
  Object.assign(t.P(0).mana.available, { U: 6 });
  t.do(0, { type: 'play', instanceId: c.instanceId, force: true });
  settle(t, d => (d.kind === 'number' ? 5 : d.options?.some(o => o.id === cards[2].instanceId) && /without paying/.test(d.prompt) ? cards[2].instanceId : undefined) ?? (d.options?.length > 1 && d.options[0].id === 'no' ? d.options[1].id : undefined));
  check('creature, instant, land to hand; the sorcery cast free; the second creature to the graveyard', zone(t, cards[0].instanceId) === 'hand' && zone(t, cards[1].instanceId) === 'hand' && zone(t, cards[3].instanceId) === 'hand' && t.P(0).life === l0 + 5 && zone(t, cards[4].instanceId) === 'graveyard', `${[0, 1, 2, 3, 4].map(i => zone(t, cards[i].instanceId))} ${l0}->${t.P(0).life}`);
}

section('Scarlet Witch, Chaotic Avenger');
{
  const text = 'Flying\nWhenever Scarlet Witch deals combat damage to a player, look at the top two cards of your library, then exile them face down. Then you may cast a Hero or noncreature spell from among cards exiled with Scarlet Witch without paying its mana cost.';
  const t = base(); const w = creature(t, 0, 'Scarlet Witch, Chaotic Avenger', 3, 3, 'Legendary Creature — Mutant Warlock Hero', { text });
  const cards = top(t, 0, [BEAR('Plain'), SC('Gain', 'Sorcery', 'You gain 5 life.')]);
  const hit = () => ({ type: 'combat-damage-player', sourceId: w.instanceId, controllerId: me(t), playerId: t.P(1).playerId, targetPlayerId: t.P(1).playerId, defenderId: t.P(1).playerId, amount: 3 });
  const l0 = t.P(0).life; let ids = null;
  fire(t, hit(), d => { if (/Hero or noncreature/.test(d.prompt)) { ids = d.options.map(o => o.id); return cards[1].instanceId; } });
  check('the noncreature card is offered, the ordinary creature is not', ids && ids.includes(cards[1].instanceId) && !ids.includes(cards[0].instanceId), JSON.stringify(ids));
  check('it was cast for free; the other stays exiled face down', t.P(0).life === l0 + 5 && zone(t, cards[0].instanceId) === 'exile' && locateCardInGame(t.game, cards[0].instanceId).card.faceDownExile === true, `${l0}->${t.P(0).life}`);
}

section('Oskar, Rubbish Reclaimer');
{
  const text = 'Whenever you discard a nonland card, you may cast it from your graveyard.';
  for (const say of ['yes', 'no']) {
    const t = base(); main(t); creature(t, 0, 'Oskar, Rubbish Reclaimer', 3, 3, 'Legendary Creature — Human Wizard', { text });
    const z = mk(t, 0, 'hand', SC('Gain', 'Sorcery', 'You gain 5 life.', { cost: '{0}' })), l0 = t.P(0).life;
    moveCard(t.game, z.instanceId, 'graveyard', { moveReason: 'discard' });
    queueTriggers(t.game, { type: 'discard', sourceId: z.instanceId, playerId: me(t), controllerId: me(t), typeLine: 'Sorcery' });
    settle(t, d => (d.options?.some(o => o.id === 'yes') ? say : undefined));
    check(say === 'yes' ? 'cast from the graveyard' : 'declined', t.P(0).life === l0 + (say === 'yes' ? 5 : 0), `${l0}->${t.P(0).life}`);
  }
}

section('Sivriss, Nightmare Speaker');
{
  const text = '{0}: For each opponent, you mill a card, then return that card from your graveyard to your hand unless that player pays 3 life.';
  for (const say of ['yes', 'no']) {
    const t = base(); main(t); const s = creature(t, 0, 'Sivriss, Nightmare Speaker', 2, 4, 'Legendary Creature — Snake Cleric Warlock', { text });
    const [c] = top(t, 0, [BEAR('Milled')]); const l1 = t.P(1).life;
    activate(t, s, /mill a card/, d => (d.options?.some(o => o.id === 'yes') ? say : undefined));
    check(say === 'yes' ? 'they pay 3: it stays in the graveyard' : 'they refuse: it comes to my hand', zone(t, c.instanceId) === (say === 'yes' ? 'graveyard' : 'hand') && t.P(1).life === l1 - (say === 'yes' ? 3 : 0), `${zone(t, c.instanceId)} ${t.P(1).life}`);
  }
}

section('The Foretold Soldier');
{
  const text = 'Whenever this creature deals damage, exile it face down. It becomes foretold.\nForetell {1}{G}';
  const t = base(); const s = creature(t, 0, 'The Foretold Soldier', 5, 4, 'Creature — Alien Zombie Soldier', { text, cost: '{2}{G}{G}' });
  const ab = compileEffectText('exile it face down. It becomes foretold.', { sourceName: 'The Foretold Soldier' });
  applyEffects(t.game, me(t), ab.effects, { sourceId: s.instanceId, eventCard: s.instanceId });
  const h = locateCardInGame(t.game, s.instanceId);
  check('exiled face down and foretold', ab.supported && h.zone === 'exile' && h.card.foretold === true && h.card.faceDownExile === true);
  check('not castable this turn', !castModes(t.game, t.P(0), h.card, definitionFor(t.game, h.card)).some(m => m.id === 'foretell'));
  t.game.turnNumber += 1;
  check('castable for its foretell cost later', castModes(t.game, t.P(0), h.card, definitionFor(t.game, h.card)).some(m => m.id === 'foretell' && m.cost === '{1}{G}'), JSON.stringify(castModes(t.game, t.P(0), h.card, definitionFor(t.game, h.card))));
}

section('Spell Queller');
{
  const text = "Flash\nFlying\nWhen this creature enters, exile target spell with mana value 4 or less.\nWhen this creature leaves the battlefield, the exiled card's owner may cast that card without paying its mana cost.";
  const t = base(); main(t);
  const gain = mk(t, 1, 'hand', SC('Gain', 'Instant', 'You gain 5 life.', { cost: '{0}' }));
  const q = mk(t, 0, 'hand', SC('Spell Queller', 'Creature — Spirit', text, { p: '2', t: '3', cost: '{0}', keywords: ['Flash', 'Flying'] }));
  const l1 = t.P(1).life;
  t.game.activePlayerId = t.P(1).playerId;
  t.do(1, { type: 'play', instanceId: gain.instanceId });
  t.do(0, { type: 'play', instanceId: q.instanceId });
  settle(t);
  check('the spell was exiled, not resolved', zone(t, gain.instanceId) === 'exile' && t.P(1).life === l1, `${zone(t, gain.instanceId)} ${t.P(1).life}`);
  let asker = null;
  die(t, q, d => { if (/without paying/.test(d.prompt)) { asker = d.playerId; return 'yes'; } });
  check('its owner is asked and casts it', asker === t.P(1).playerId && t.P(1).life === l1 + 5, `${asker === t.P(1).playerId} ${l1}->${t.P(1).life} ${zone(t, gain.instanceId)}`);
}

section('Ultimecia: pay, exile eight, transform, and the back face takes an extra turn');
{
  const front = 'At the beginning of your end step, you may pay {4}{U}{U}{B}{B} and exile eight cards from your graveyard. If you do, transform Ultimecia.';
  const back = 'Menace\nTime Compression \u2014 When this creature transforms into Ultimecia, Omnipotent, take an extra turn after this one.';
  const card = DFC('Ultimecia, Time Sorceress', 'Legendary Creature \u2014 Human Warlock', front, 'Ultimecia, Omnipotent', 'Legendary Creature \u2014 Nightmare Warlock', back, { p: '4', t: '4', bp: '7', bt: '7' });
  for (const n of [8, 7]) {
    const t = base(); main(t); t.game.phase = 'end'; t.game.rulesConfig.colorIdentity = false;
    const u = mk(t, 0, 'battlefield', card);
    Object.assign(t.P(0).mana.available, { U: 4, B: 4 });
    for (let i = 0; i < n; i++) mk(t, 0, 'graveyard', BEAR('G' + i));
    fire(t, { type: 'end-step', playerId: me(t), controllerId: me(t) }, yes);
    if (n === 8) {
      check('transformed, eight exiled, mana paid', u.activeFaceIndex === 1 && gy(t).length === 0 && t.P(0).mana.available.U + t.P(0).mana.available.B === 0, `${u.activeFaceIndex} ${gy(t).length} ${JSON.stringify(t.P(0).mana.available)}`);
      check('an extra turn is queued', (t.game.extraTurnQueue || []).includes(me(t)), JSON.stringify([t.game.extraTurnQueue, t.game.log.slice(0, 5).map(e => e.text)]));
    } else check('seven cards: cannot pay, nothing happens', !u.activeFaceIndex && gy(t).length === 7 && t.P(0).mana.available.U === 4);
  }
}

section('Wheel of Potential');
{
  const text = 'You get {E}{E}{E} (three energy counters), then you may pay any amount of {E}.\nEach player may exile their hand and draw a number of cards equal to the amount of {E} paid this way. If seven or more {E} was paid this way, you may play cards you own exiled this way until the end of your next turn.';
  for (const [start, pay] of [[4, 7], [0, 2]]) {
    const t = base(); t.P(0).counters.energy = start;
    const mine = mk(t, 0, 'hand', BEAR('Mine')), theirs = mk(t, 1, 'hand', BEAR('Theirs'));
    const c = spell(t, 'Wheel of Potential', text);
    cast(t, c, d => (d.kind === 'number' ? pay : d.options?.some(o => o.id === 'yes') ? (d.playerId === me(t) ? 'yes' : 'no') : undefined));
    const h = locateCardInGame(t.game, mine.instanceId);
    check(`pay ${pay}: ${pay} drawn, energy left ${start + 3 - pay}, they keep theirs`, t.P(0).deck.hand.length === pay && t.P(0).counters.energy === start + 3 - pay && h.zone === 'exile' && zone(t, theirs.instanceId) === 'hand', `${t.P(0).deck.hand.length} ${t.P(0).counters.energy} ${h.zone} ${zone(t, theirs.instanceId)}`);
    check(pay >= 7 ? 'seven or more: the exiled card is playable' : 'fewer than seven: not playable', !!h.card.playPermission === (pay >= 7));
  }
}

section('Spinning Wheel Kick');
{
  const text = 'Target creature you control deals damage equal to its power to each of X target creatures and/or planeswalkers.';
  const t = base(); main(t);
  const hero = creature(t, 0, 'Hero', 3, 3), a = creature(t, 1, 'A', 1, 3), b = creature(t, 1, 'B', 1, 3), other = creature(t, 1, 'C', 1, 3);
  Object.assign(t.P(0).mana.available, { G: 6 });
  const c = spell(t, 'Spinning Wheel Kick', text, { cost: '{X}{X}{G}{G}' });
  t.do(0, { type: 'play', instanceId: c.instanceId, force: true });
  settle(t, d => (d.kind === 'number' ? 2 : d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : pickId(hero.instanceId)(d)));
  check('the two chosen take 3 and die, the third lives', zone(t, a.instanceId) === 'graveyard' && zone(t, b.instanceId) === 'graveyard' && zone(t, other.instanceId) === 'battlefield' && zone(t, hero.instanceId) === 'battlefield', [a, b, other].map(x => zone(t, x.instanceId)).join());
}

section('Indomitable Creativity');
{
  const text = 'Destroy X target artifacts and/or creatures. For each permanent destroyed this way, its controller reveals cards from the top of their library until an artifact or creature card is revealed and exiles that card. Those players put the exiled cards onto the battlefield, then shuffle.';
  const t = base(); main(t); t.game.rulesConfig.colorIdentity = false;
  const theirs = creature(t, 1, 'Ox'), rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact', '')), hard = creature(t, 1, 'Hard', 2, 2, 'Creature \u2014 Bear', { text: 'Indestructible', keywords: ['Indestructible'] });
  const lib2 = top(t, 1, [SC('Spell', 'Instant', 'Draw a card.'), BEAR('New1'), SC('New2', 'Artifact', '')]);
  Object.assign(t.P(0).mana.available, { U: 6 });
  const c = spell(t, 'Indomitable Creativity', text, { cost: '{X}{U}{U}{U}' });
  t.do(0, { type: 'play', instanceId: c.instanceId, force: true });
  settle(t, d => (d.kind === 'number' ? 3 : d.kind === 'choose-many' ? [theirs.instanceId, rock.instanceId, hard.instanceId] : undefined));
  check('two destroyed, the indestructible one stays', zone(t, theirs.instanceId) === 'graveyard' && zone(t, rock.instanceId) === 'graveyard' && zone(t, hard.instanceId) === 'battlefield', `${zone(t, theirs.instanceId)} ${zone(t, rock.instanceId)}`);
  check('two new permanents, one for each, under their controller; the instant was not taken', zone(t, lib2[1].instanceId) === 'battlefield' && zone(t, lib2[2].instanceId) === 'battlefield' && zone(t, lib2[0].instanceId) === 'remainingLibrary', lib2.map(x => zone(t, x.instanceId)).join());
}

section('Return to the Ranks');
{
  const t = base(); main(t);
  const a = mk(t, 0, 'graveyard', BEAR('A', { cmc: 2 })), b = mk(t, 0, 'graveyard', BEAR('B', { cmc: 1 })), big = mk(t, 0, 'graveyard', BEAR('Big', { cmc: 5 }));
  Object.assign(t.P(0).mana.available, { W: 4, C: 2 });
  const c = spell(t, 'Return to the Ranks', 'Return X target creature cards with mana value 2 or less from your graveyard to the battlefield.', { cost: '{X}{W}{W}' });
  let offered = null;
  t.do(0, { type: 'play', instanceId: c.instanceId, force: true });
  settle(t, d => { if (d.kind === 'number') return 2; if (d.kind === 'choose-many' && d.options.some(o => o.id === a.instanceId)) { offered = d.options.map(o => o.id); return [a.instanceId, b.instanceId]; } });
  check('only the small creature cards are offered; both return', offered && !offered.includes(big.instanceId) && zone(t, a.instanceId) === 'battlefield' && zone(t, b.instanceId) === 'battlefield' && zone(t, big.instanceId) === 'graveyard', `${JSON.stringify(offered)} ${zone(t, a.instanceId)}`);
}

section('Protean Thaumaturge');
{
  const text = 'Constellation \u2014 Whenever an enchantment you control enters, you may have this creature become a copy of another target creature, except it has this ability.';
  for (const say of ['yes', 'no']) {
    const t = base(); main(t);
    const p = creature(t, 0, 'Protean Thaumaturge', 1, 1, 'Creature \u2014 Human Wizard', { text }), ox = creature(t, 1, 'Big Ox', 5, 5, 'Creature \u2014 Ox', { text: 'Trample', keywords: ['Trample'] });
    const e = mk(t, 0, 'battlefield', SC('Aura of Calm', 'Enchantment', ''));
    fire(t, { type: 'enters-battlefield', sourceId: e.instanceId, controllerId: me(t), ownerId: me(t), typeLine: 'Enchantment' }, d => (d.options?.some(o => o.id === 'yes') ? say : pickId(ox.instanceId)(d)));
    const d = definitionFor(t.game, p);
    if (say === 'yes') check('it is a 5/5 trampling Ox that keeps the ability', d.name === 'Big Ox' && effectivePower(p, d, t.game) === 5 && cardHasKeyword(p, d, 'trample', t.game) && /become a copy of another target creature/.test(d.oracleText), `${d.name} ${d.oracleText}`);
    else check('declined: unchanged', d.name === 'Protean Thaumaturge');
  }
}

section("The Grim Captain's Locker");
{
  const t = base(); main(t);
  const src = mk(t, 0, 'battlefield', SC("The Grim Captain's Locker", 'Legendary Artifact', '{0}: Until end of turn, each creature card in your graveyard gains "Escape\u2014{3}{B}, Exile four other cards from your graveyard."'));
  const g = mk(t, 0, 'graveyard', BEAR('Dead', { cost: '{1}{G}' })); const fodder = [1, 2, 3, 4].map(i => mk(t, 0, 'graveyard', SC('J' + i, 'Sorcery', '')));
  const modes = () => castModes(t.game, t.P(0), g, definitionFor(t.game, g)).map(m => m.id);
  check('no escape before', !modes().includes('escape'));
  const r = activate(t, src, /gains/);
  check('escape after, for {3}{B} and four cards', r.ok && castModes(t.game, t.P(0), g, definitionFor(t.game, g)).some(m => m.id === 'escape' && m.cost === '{3}{B}' && m.escapeExile === 4), `${r.error} ${modes()}`);
  const late = mk(t, 0, 'graveyard', BEAR('Late'));
  check('a card that arrives later has none', !castModes(t.game, t.P(0), late, definitionFor(t.game, late)).some(m => m.id === 'escape'));
  t.game.turnNumber += 1;
  check('gone next turn', !modes().includes('escape'));
}

section('Dack Fayden, Helping Hand');
{
  const text = "When Dack Fayden enters, reveal cards from the top of your library until you reveal X creature cards, where X is the number of opponents you have. Put those creature cards onto the battlefield, then shuffle. They're goaded for the rest of the game. For each of those permanents, choose a different opponent. Each opponent gains control of the permanent for which they were chosen.";
  const t = base(); main(t);
  const d = creature(t, 0, 'Dack Fayden, Helping Hand', 3, 3, 'Legendary Creature \u2014 Human Advisor', { text });
  const cards = top(t, 0, [SC('Inst', 'Instant', ''), BEAR('Gift')]);
  fire(t, { type: 'enters-battlefield', sourceId: d.instanceId, controllerId: me(t), ownerId: me(t), typeLine: 'Legendary Creature' });
  const c = locateCardInGame(t.game, cards[1].instanceId);
  check('the first creature card enters under the opponent, goaded', c.zone === 'battlefield' && c.card.controllerId === t.P(1).playerId && (c.card.temporaryEffects || []).some(e => e.kind === 'goad' && e.by === me(t)), `${c.zone} ${c.card.controllerId}`);
  check('the instant stays in the library', zone(t, cards[0].instanceId) === 'remainingLibrary');
}

section('Heroic Feast');
{
  const text = 'Whenever you gain life, choose up to that many target creatures you control. Put a +1/+1 counter on each of them.';
  const t = base(); main(t);
  mk(t, 0, 'battlefield', SC('Heroic Feast', 'Enchantment', text));
  const cs = [creature(t, 0, 'A'), creature(t, 0, 'B'), creature(t, 0, 'C')];
  let max = null;
  fire(t, { type: 'life-gained', playerId: me(t), controllerId: me(t), amount: 2 }, d => { if (d.kind === 'choose-many') { max = d.max; return [cs[0].instanceId, cs[1].instanceId]; } });
  check('gained 2: at most two creatures, each gets a counter', max === 2 && cs[0].counters['+1/+1'] === 1 && cs[1].counters['+1/+1'] === 1 && !cs[2].counters['+1/+1'], `${max} ${cs.map(x => x.counters['+1/+1'] || 0)}`);
}

section('Desperate Plea and The Foretold Soldier through the real game');
{
  const card = 'As an additional cost to cast this spell, sacrifice a creature.\nChoose one or both \u2014\n\u2022 Return target creature card from your graveyard to the battlefield if its power is less than or equal to the sacrificed creature\'s power.\n\u2022 Destroy target creature.';
  const t = base(); main(t);
  const fodder = creature(t, 0, 'Fodder', 3, 3), dead = mk(t, 0, 'graveyard', BEAR('Dead', { p: '2' }));
  const c = spell(t, 'Desperate Plea', card);
  t.do(0, { type: 'play', instanceId: c.instanceId });
  settle(t, d => { const ids = (d.options || []).map(o => o.id); if (ids.includes(fodder.instanceId) && /sacrifice/i.test(d.prompt + d.title)) return fodder.instanceId; if (ids.includes('0') || /mode/i.test(d.prompt)) return d.kind === 'choose-many' ? [d.options[0].id] : d.options[0].id; return pickId(dead.instanceId)(d); });
  check('sacrificed a 3-power creature: the 2-power card returns', zone(t, fodder.instanceId) === 'graveyard' && zone(t, dead.instanceId) === 'battlefield', `${zone(t, fodder.instanceId)} ${zone(t, dead.instanceId)} ${asked.map(d => d.prompt).join(' | ')}`);
  const t2 = base(); const s = creature(t2, 0, 'The Foretold Soldier', 5, 4, 'Creature \u2014 Alien Zombie Soldier', { text: 'Whenever this creature deals damage, exile it face down. It becomes foretold.\nForetell {1}{G}' });
  fire(t2, { type: 'combat-damage-dealt', sourceId: s.instanceId, controllerId: me(t2), amount: 5, to: ['creature'] });
  check('dealing damage exiles it, foretold', zone(t2, s.instanceId) === 'exile' && locateCardInGame(t2.game, s.instanceId).card.foretold === true, zone(t2, s.instanceId));
}

section('Sivriss: the sacrifice cost is really paid');
{
  const t = base(); main(t);
  const s = creature(t, 0, 'Sivriss, Nightmare Speaker', 2, 4, 'Legendary Creature \u2014 Snake Cleric Warlock', { text: '{T}, Sacrifice another creature or an artifact: For each opponent, you mill a card, then return that card from your graveyard to your hand unless that player pays 3 life.' });
  check('nothing to sacrifice: no activation', !activate(t, s, /mill a card/).ok && !s.tapped);
  const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact', '')); top(t, 0, [BEAR('Milled')]);
  const r = activate(t, s, /mill a card/, d => ((d.options || []).some(o => o.id === rock.instanceId) ? rock.instanceId : d.options?.some(o => o.id === 'no') ? 'no' : undefined));
  check('tapped and the artifact sacrificed', r.ok && locateCardInGame(t.game, s.instanceId).card.tapped && zone(t, rock.instanceId) === 'graveyard', `${r.ok} ${r.error} ${s.tapped} ${zone(t, rock.instanceId)}`);
}

section('Statics and other lines on these cards are applied');
{
  const t = base(); main(t);
  const def = { name: 'Oskar, Rubbish Reclaimer', typeLine: 'Legendary Creature \u2014 Human Wizard', oracleText: 'This spell costs {1} less to cast for each different mana value among cards in your graveyard.', manaCost: '{3}{U}{B}' };
  mk(t, 0, 'graveyard', BEAR('a', { cmc: 2 })); mk(t, 0, 'graveyard', BEAR('b', { cmc: 4 }));
  check('Oskar costs {2} less with two mana values', costChanges(t.game, t.P(0), def, { zone: 'hand' }).delta === -2, String(costChanges(t.game, t.P(0), def, { zone: 'hand' }).delta));
}
{
  const t = base(); main(t);
  const rhys = creature(t, 0, 'Rhys, the Evermore', 2, 2, 'Legendary Creature \u2014 Elf Warrior', { text: 'Flash\nWhen Rhys enters, another target creature you control gains persist until end of turn.', keywords: ['Flash'] }); const c = creature(t, 0, 'Cub');
  fire(t, { type: 'enters-battlefield', sourceId: rhys.instanceId, controllerId: me(t), ownerId: me(t), typeLine: 'Legendary Creature' }, pickId(c.instanceId));
  die(t, c);
  const h = locateCardInGame(t.game, c.instanceId);
  check('Rhys: the granted persist brings it back with a -1/-1 counter', h.zone === 'battlefield' && h.card.counters['-1/-1'] === 1, `${h.zone} ${JSON.stringify(h.card.counters)}`);
}

section('The Foretold Soldier: must be blocked, and by one creature only');
{
  const t = base(); const s = creature(t, 0, 'The Foretold Soldier', 5, 4, 'Creature \u2014 Alien Zombie Soldier', { text: "This creature must be blocked if able.\nThis creature can't be blocked by more than one creature.\nWhenever this creature deals damage, exile it face down. It becomes foretold." });
  const a = creature(t, 1, 'A'), b = creature(t, 1, 'B');
  t.game.combatState = { attackers: [{ instanceId: s.instanceId, playerId: me(t), defenderId: t.P(1).playerId }], blocks: {}, defenders: [t.P(1).playerId] };
  const legal = ids => validateBlockAssignments({ game: t.game, defender: t.P(1), assignments: ids.map(x => ({ attackerId: s.instanceId, blockerId: x.instanceId })) }).legal;
  check('no blocker: illegal; one: legal; two: illegal', !legal([]) && legal([a]) && !legal([a, b]), `${legal([])} ${legal([a])} ${legal([a, b])}`);
}

done();
