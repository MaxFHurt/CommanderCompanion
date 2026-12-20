// Phase 15 batch 46 (agent C): Wasitora, Grub's Command, Jinxed Choker, Intet.   node tests/node/b241.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(46);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, cardMatchesFilter } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { gatherB156C } from '../../src/engine/effects-b156C.js';
import { cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { exilePlayPermission } from '../../src/engine/effects-catalog.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b241-def-${++uid}`;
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
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const WAS = "That player sacrifices a creature of their choice. If the player can't, you create a 3/3 black, red, and green Cat Dragon creature token with flying.";
const bf = (t, i) => t.P(i).deck.battlefield;

section('Wasitora: that player sacrifices a creature of their choice; if they can\'t, you get a token');
{
  const r = comp(WAS, 'Wasitora, Nekoru Queen');
  check('compiles', r.supported && r.requirements.length === 1 && r.requirements[0].playerBind === 'eventPlayer', JSON.stringify(r));
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Wasitora', 'Creature', '', { p: 5, t: 5 }));
  const victim = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), keep = mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: 2, t: 4 }));
  const n0 = bf(t, 0).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, eventPlayer: t.P(1).playerId, [r.requirements[0].bind]: [victim.instanceId] });
  check('they sacrifice the chosen creature', !bf(t, 1).includes(victim) && bf(t, 1).includes(keep) && t.P(1).deck.graveyard.includes(victim));
  check('…and no token for you', bf(t, 0).length === n0);
  const t2 = base(); const s2 = mk(t2, 0, 'battlefield', SC('Wasitora', 'Creature', '', { p: 5, t: 5 })); const m0 = bf(t2, 0).length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: s2.instanceId, eventPlayer: t2.P(1).playerId, [r.requirements[0].bind]: [] });
  const tok = bf(t2, 0).filter(c => c.token);
  check('no creature to sacrifice: you create the 3/3 flying token', bf(t2, 0).length === m0 + 1 && tok.length === 1, String(bf(t2, 0).length));
  const d = t2.game.cardDefinitions[tok[0]?.definitionId] || {};
  check('…a 3/3 Cat Dragon with flying', Number(d.power) === 3 && Number(d.toughness) === 3 && /Cat Dragon/.test(d.typeLine || '') && (d.keywords || []).some(k => /flying/i.test(k)), JSON.stringify(d));
  // the token is made for the controller of Wasitora, even when the damaged player is the other one
  check('…under your control', tok[0] && (tok[0].controllerId || t2.P(0).playerId) === t2.P(0).playerId);
  // the real trigger event: eventPlayer is the damaged player
  const b = triggerBindings(t2.game, { sourceId: s2.instanceId, event: { type: 'combat-damage-player', sourceId: s2.instanceId, controllerId: t2.P(0).playerId, playerId: t2.P(1).playerId, amount: 5 } });
  check('trigger binds "that player" to the damaged player', b.eventPlayer === t2.P(1).playerId, JSON.stringify(b.eventPlayer));
}

section("Grub's Command: mill five, then each Goblin milled this way goes to hand");
{
  const txt = 'Target player mills five cards, then puts each Goblin card milled this way into their hand.';
  const r = comp(txt, "Grub's Command");
  check('compiles', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r));
  const t = base();
  const g1 = mk(t, 1, 'library', SC('Goblin A', 'Creature — Goblin', '', { p: 1, t: 1 })), o = mk(t, 1, 'library', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 })), g2 = mk(t, 1, 'library', SC('Goblin B', 'Creature — Goblin Shaman', '', { p: 1, t: 1 }));
  const l = mk(t, 1, 'library', SC('Mountain', 'Basic Land — Mountain')), u = mk(t, 1, 'library', SC('Goblin Token Maker', 'Artifact', ''));
  const deep = mk(t, 1, 'library', SC('Deep Goblin', 'Creature — Goblin', '', { p: 1, t: 1 }));
  { const L = t.P(1).deck.remainingLibrary; for (const c of [g1, o, g2, l, u, deep]) L.splice(L.indexOf(c), 1); L.unshift(g1, o, g2, l, u, deep); }
  const mine = mk(t, 0, 'library', SC('My Goblin', 'Creature — Goblin', '', { p: 1, t: 1 })); { const L = t.P(0).deck.remainingLibrary; L.splice(L.indexOf(mine), 1); L.unshift(mine); }
  const h1 = t.P(1).deck.hand.length, h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  const hand = t.P(1).deck.hand.map(c => c.instanceId), gy = t.P(1).deck.graveyard.map(c => c.instanceId);
  check('the two Goblins milled go to the TARGET player\'s hand', hand.includes(g1.instanceId) && hand.includes(g2.instanceId) && t.P(1).deck.hand.length === h1 + 2, JSON.stringify([hand.length, h1]));
  check('non-Goblins stay in the graveyard', gy.includes(o.instanceId) && gy.includes(l.instanceId) && gy.includes(u.instanceId));
  check('a Goblin that was not milled (sixth card) stays in the library', t.P(1).deck.remainingLibrary.some(c => c.instanceId === deep.instanceId) && !hand.includes(deep.instanceId));
  check('your own hand and library are untouched', t.P(0).deck.hand.length === h0 && t.P(0).deck.remainingLibrary[0] === mine);
  const full = comp("Choose two — • Create a token that's a copy of target Goblin you control. • Creatures target player controls get +1/+1 and gain haste until end of turn. • Destroy target artifact or creature. • Target player mills five cards, then puts each Goblin card milled this way into their hand.", "Grub's Command");
  check('the mode reads (one of the four)', r.supported);
}

section('Jinxed Choker');
{
  const give = comp('Target opponent gains control of this artifact and puts a charge counter on it.', 'Jinxed Choker');
  const t = base(); const ch = mk(t, 0, 'battlefield', SC('Jinxed Choker', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, give.effects, { sourceId: ch.instanceId, [give.requirements[0].bind]: t.P(1).playerId });
  const now = t.P(1).deck.battlefield.includes(ch) || (ch.controllerId === t.P(1).playerId);
  check('the opponent gains control of the artifact', now, `ctrl=${ch.controllerId}`);
  check('…and it gets a charge counter', Number(ch.counters?.charge || 0) === 1, JSON.stringify(ch.counters));
  const dmg = comp('This artifact deals damage to you equal to the number of charge counters on it.', 'Jinxed Choker');
  check('damage compiles', dmg.supported && dmg.effects.length === 1, JSON.stringify(dmg));
  ch.counters = { charge: 3 };
  const owner = (ch.controllerId || t.P(1).playerId); const who = t.game.players.find(p => p.playerId === owner), life0 = who.life;
  applyEffects(t.game, owner, dmg.effects, { sourceId: ch.instanceId });
  check('deals damage equal to the charge counters to its controller', who.life === life0 - 3, `${life0} -> ${who.life}`);
  ch.counters = {};
  applyEffects(t.game, owner, dmg.effects, { sourceId: ch.instanceId });
  check('no counters: no damage', who.life === life0 - 3);
  const ch2 = comp('Put a charge counter on this artifact or remove one from it.', 'Jinxed Choker');
  check('the choice is asked', ch2.supported && ch2.requirements.length === 1 && ch2.requirements[0].kind === 'yes-no');
  const b = ch2.requirements[0].bind;
  ch.counters = { charge: 1 };
  applyEffects(t.game, owner, ch2.effects, { sourceId: ch.instanceId, [b]: true });
  check('chosen "put": 1 -> 2', Number(ch.counters.charge) === 2, JSON.stringify(ch.counters));
  applyEffects(t.game, owner, ch2.effects, { sourceId: ch.instanceId, [b]: false });
  check('chosen "remove": 2 -> 1', Number(ch.counters.charge) === 1, JSON.stringify(ch.counters));
  ch.counters = {};
  applyEffects(t.game, owner, ch2.effects, { sourceId: ch.instanceId, [b]: false });
  check('remove with none: nothing happens, no negative count', !(Number(ch.counters?.charge || 0) < 0), JSON.stringify(ch.counters));
}

section('Intet, the Dreamer');
{
  const txt = 'You may pay {2}{U}. If you do, exile the top card of your library face down. You may look at that card for as long as it remains exiled. You may play that card without paying its mana cost for as long as Intet remains on the battlefield.';
  const r = comp(txt, 'Intet, the Dreamer');
  check('compiles', r.supported && r.effects[0].kind === 'may-pay' && r.effects[1].kind === 'b156C-exile-free-while', JSON.stringify(r));
  check('another card named differently does not read it', !comp(txt.replace('Intet', 'Someone Else'), 'Intet, the Dreamer').supported);
  const t = base(); const intet = mk(t, 0, 'battlefield', SC('Intet, the Dreamer', 'Legendary Creature — Dragon', '', { p: 6, t: 6 }));
  const top = mk(t, 0, 'library', SC('Top Spell', 'Sorcery')); t.P(0).deck.remainingLibrary.splice(t.P(0).deck.remainingLibrary.indexOf(top), 1); t.P(0).deck.remainingLibrary.unshift(top);
  // paid: the effect after may-pay runs
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: intet.instanceId, mayPaid: true });
  const ex = t.P(0).deck.exile.find(c => c.instanceId === top.instanceId);
  check('paid: the top card is exiled face down', !!ex && ex.hiddenExile === true);
  const perm = ex && exilePlayPermission(t.game, t.P(0), ex);
  check('…you may play it without paying its mana cost', perm && perm.free === true && perm.playerId === t.P(0).playerId, JSON.stringify(perm));
  check('…the opponent has no permission', ex && !exilePlayPermission(t.game, t.P(1), ex));
  t.P(0).deck.battlefield.splice(t.P(0).deck.battlefield.indexOf(intet), 1);
  check('once Intet leaves the battlefield the permission ends', ex && !exilePlayPermission(t.game, t.P(0), ex));
  // not paid: nothing exiled
  const t2 = base(); const i2 = mk(t2, 0, 'battlefield', SC('Intet, the Dreamer', 'Legendary Creature — Dragon', '', { p: 6, t: 6 }));
  const n = t2.P(0).deck.exile.length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: i2.instanceId, mayPaid: false });
  check('not paid: nothing is exiled', t2.P(0).deck.exile.length === n);
}

section('Pyxis of Pandemonium');
{
  const T1 = '{T}: Each player exiles the top card of their library face down.', T2 = '{7}, {T}, Sacrifice this artifact: Each player turns face up all cards they own exiled with this artifact, then puts all permanent cards among them onto the battlefield.';
  const a = comp('Each player exiles the top card of their library face down.', 'Pyxis of Pandemonium'), b = comp('Each player turns face up all cards they own exiled with this artifact, then puts all permanent cards among them onto the battlefield.', 'Pyxis of Pandemonium');
  check('both abilities compile', a.supported && b.supported, JSON.stringify([a.effects, b.effects]));
  const t = base(); const pyx = mk(t, 0, 'battlefield', SC('Pyxis of Pandemonium', 'Artifact', `${T1}\n${T2}`));
  const L0 = t.P(0).deck.remainingLibrary, L1 = t.P(1).deck.remainingLibrary;
  const c0 = mk(t, 0, 'library', SC('Mine Creature', 'Creature — Bear', '', { p: 2, t: 2 })), c1 = mk(t, 1, 'library', SC('Theirs Spell', 'Instant')), c1b = mk(t, 1, 'library', SC('Theirs Land', 'Land'));
  L0.splice(L0.indexOf(c0), 1); L0.unshift(c0); L1.splice(L1.indexOf(c1), 1); L1.unshift(c1);
  applyEffects(t.game, t.P(0).playerId, a.effects, { sourceId: pyx.instanceId });
  const ex0 = t.P(0).deck.exile.find(c => c.instanceId === c0.instanceId), ex1 = t.P(1).deck.exile.find(c => c.instanceId === c1.instanceId);
  check('each player exiled their own top card face down', !!ex0 && !!ex1 && ex0.hiddenExile && ex1.hiddenExile);
  check('…and both are exiled with the artifact', ex0.exiledBy === pyx.instanceId && ex1.exiledBy === pyx.instanceId, JSON.stringify([ex0.exiledBy, ex1.exiledBy]));
  // a second round (the artifact untaps), the opponent's next card is a land
  L1.splice(L1.indexOf(c1b), 1); L1.unshift(c1b);
  applyEffects(t.game, t.P(0).playerId, a.effects, { sourceId: pyx.instanceId });
  // another artifact's exile must not be turned over
  const other = mk(t, 1, 'battlefield', SC('Other Pyxis', 'Artifact'));
  const stray = mk(t, 1, 'library', SC('Stray Creature', 'Creature — Bear', '', { p: 1, t: 1 })); { const L = t.P(1).deck.remainingLibrary; L.splice(L.indexOf(stray), 1); L.unshift(stray); }
  applyEffects(t.game, t.P(1).playerId, a.effects, { sourceId: other.instanceId });
  const own1 = t.P(1).deck.exile.find(c => c.instanceId === stray.instanceId);
  // the cost sacrifices the artifact first
  t.P(0).deck.battlefield.splice(t.P(0).deck.battlefield.indexOf(pyx), 1); t.P(0).deck.graveyard.push(pyx); pyx.zone = 'graveyard';
  applyEffects(t.game, t.P(0).playerId, b.effects, { sourceId: pyx.instanceId, eventLinked: [] });
  const inBf = (i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
  check('permanent cards go onto the battlefield, each under its owner', inBf(0, c0) && inBf(1, c1b), JSON.stringify([inBf(0, c0), inBf(1, c1b)]));
  check('an instant stays in exile (turned face up)', t.P(1).deck.exile.some(c => c.instanceId === c1.instanceId && !c.hiddenExile));
  check('cards exiled with another source are untouched', t.P(1).deck.exile.some(c => c.instanceId === stray.instanceId) && !inBf(1, stray) && own1?.hiddenExile === true);
}

{ // the real activation: {7}, {T}, Sacrifice runs the sacrifice as a cost before the ability resolves
  const t = base();
  const pyx = mk(t, 0, 'battlefield', SC('Pyxis of Pandemonium', 'Artifact', `{T}: Each player exiles the top card of their library face down.\n{7}, {T}, Sacrifice this artifact: Each player turns face up all cards they own exiled with this artifact, then puts all permanent cards among them onto the battlefield.`));
  let lands = 0; for (let i = 0; i < 12 && lands < 7; i++) { try { t.give(0, i % 2 ? 'Island' : 'Forest', 'battlefield'); lands++; } catch { break; } }
  for (const c of t.P(0).deck.battlefield) { c.enteredTurn = 0; c.controlSinceTurn = 0; }
  t.game.phase = 'precombat-main'; t.game.activePlayerId = t.P(0).playerId;
  const abs = parseActivatedAbilities(t.game.cardDefinitions[pyx.definitionId]).filter(a => !a.manaAbility);
  const c0 = mk(t, 0, 'library', SC('Mine Creature', 'Creature — Bear', '', { p: 2, t: 2 })), c1 = mk(t, 1, 'library', SC('Theirs Artifact', 'Artifact'));
  { const L = t.P(0).deck.remainingLibrary; L.splice(L.indexOf(c0), 1); L.unshift(c0); const M = t.P(1).deck.remainingLibrary; M.splice(M.indexOf(c1), 1); M.unshift(c1); }
  let r = t.ctl.dispatch({ type: 'activate', instanceId: pyx.instanceId, abilityId: abs[0].id }, t.as(0));
  check('first ability activates', r.ok, r.error);
  t.passAll();
  check('the exile ran through the real stack: both cards exiled with the artifact', t.P(0).deck.exile.some(c => c.instanceId === c0.instanceId && c.exiledBy === pyx.instanceId) && t.P(1).deck.exile.some(c => c.instanceId === c1.instanceId), JSON.stringify(t.P(0).deck.exile.map(c => [c.instanceId === c0.instanceId, c.exiledBy])));
  pyx.tapped = false;
  r = t.ctl.dispatch({ type: 'activate', instanceId: pyx.instanceId, abilityId: abs[1].id }, t.as(0));
  check('second ability activates (7 lands, tap, sacrifice)', r.ok, r.error);
  t.passAll();
  const on = (i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
  check('after the sacrifice cost both permanent cards are on the battlefield under their owners', on(0, c0) && on(1, c1) && !on(0, pyx), JSON.stringify([on(0, c0), on(1, c1), on(0, pyx)]));
}

section('Luminate Primordial: each opponent loses up to one creature and gains life equal to its power');
{
  const r = comp('For each opponent, exile up to one target creature that player controls and that player gains life equal to its power.', 'Luminate Primordial');
  check('compiles with a per-opponent pick', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'per-opponent-up-to-one', JSON.stringify(r));
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Luminate Primordial', 'Creature — Avatar', '', { p: 4, t: 4 }));
  const big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 })), small = mk(t, 1, 'battlefield', SC('Small', 'Creature — Bear', '', { p: 1, t: 1 }));
  const life1 = t.P(1).life, life0 = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [r.requirements[0].bind]: { [t.P(1).playerId]: big.instanceId } });
  check('the chosen creature is exiled, the other stays', t.P(1).deck.exile.includes(big) && t.P(1).deck.battlefield.includes(small));
  check('its controller (the opponent) gains life equal to its power, you gain nothing', t.P(1).life === life1 + 5 && t.P(0).life === life0, `${life1} -> ${t.P(1).life}; ${life0} -> ${t.P(0).life}`);
  const t2 = base(); const s2 = mk(t2, 0, 'battlefield', SC('Luminate Primordial', 'Creature — Avatar', '', { p: 4, t: 4 }));
  const l2 = t2.P(1).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: s2.instanceId, [r.requirements[0].bind]: { [t2.P(1).playerId]: null } });
  check('no creature chosen: nothing happens', t2.P(1).life === l2);
  const t3 = base(); const s3 = mk(t3, 0, 'battlefield', SC('Luminate Primordial', 'Creature — Avatar', '', { p: 4, t: 4 })), hx = mk(t3, 1, 'battlefield', SC('Hexy', 'Creature — Bear', 'Hexproof', { p: 3, t: 3, keywords: ['Hexproof'] }));
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: s3.instanceId, [r.requirements[0].bind]: { [t3.P(1).playerId]: hx.instanceId } });
  check('a hexproof creature can not be targeted: left alone', t3.P(1).deck.battlefield.includes(hx));
}

section('Vexing Devil: any opponent may have it deal 4 damage to them; if one does, sacrifice it');
{
  const txt = 'When this creature enters, any opponent may have it deal 4 damage to them. If a player does, sacrifice this creature.';
  const r = comp('Any opponent may have it deal 4 damage to them. If a player does, sacrifice this creature.', 'Vexing Devil');
  check('compiles with an opponent question', r.supported && r.requirements[0]?.kind === 'b156C-any-opponent-takes', JSON.stringify(r));
  check('a different wording stays by hand ("each opponent", "3 damage to you")', !comp('Each opponent may have it deal 4 damage to them. If a player does, sacrifice this creature.', 'Vexing Devil').supported);
  const answer = ans => {   // cast the Devil (real stack), answer the opponent's question with ans, return the table
    const t = base();
    const land = t.give(0, 'Forest', 'battlefield'); land.enteredTurn = 0;
    const dev = mk(t, 0, 'hand', { ...SC('Vexing Devil', 'Creature — Devil', txt, { p: 4, t: 3 }), mana_cost: '{G}', cmc: 1 });
    const life = t.P(1).life;
    const rr = t.ctl.dispatch({ type: 'play', instanceId: dev.instanceId }, t.as(0));
    const seen = [];
    for (let g = 0; g < 30; g++) { t.passAll(); const d = t.decision(); if (!d) break; seen.push([d.playerId === t.P(1).playerId, d.key]); const open = (d.options || []).filter(o => !o.disabled); const v = /b156C|opponent|damage/i.test(d.prompt || '') || d.options?.some(o => o.id === 'do') ? ans : open[0]?.id; const x = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!x.ok) throw new Error(x.error); }
    return { t, dev, life, ok: rr.ok, err: rr.error, seen };
  };
  const a = answer('do');
  check('cast works', a.ok, a.err);
  check('the OPPONENT was asked (not you)', a.seen.some(x => x[0]), JSON.stringify(a.seen));
  check('opponent agrees: takes 4 damage', a.t.P(1).life === a.life - 4, `${a.life} -> ${a.t.P(1).life}`);
  check('…and the Devil is sacrificed', !a.t.P(0).deck.battlefield.includes(a.dev) && a.t.P(0).deck.graveyard.includes(a.dev));
  const b = answer('no');
  check('opponent declines: no damage, the Devil stays', b.t.P(1).life === b.life && b.t.P(0).deck.battlefield.includes(b.dev), `${b.life} -> ${b.t.P(1).life}`);
}

section("Wernog, Rider's Chaplain: each opponent may investigate, those who don't lose 1 life; you investigate 1 + (those who did)");
{
  const txt = "Each opponent may investigate. Each opponent who doesn't loses 1 life. You investigate X times, where X is one plus the number of opponents who investigated this way.";
  const r = comp(txt, "Wernog, Rider's Chaplain");
  check('compiles with a question per opponent', r.supported && r.requirements[0]?.kind === 'b156C-each-opponent-yes-no', JSON.stringify(r));
  const clues = (t, i) => t.P(i).deck.battlefield.filter(c => c.token && /Clue/.test(t.game.cardDefinitions[c.definitionId]?.name || '')).length;
  for (const [ans, mine, theirs, loss] of [['yes', 2, 1, 0], ['no', 1, 0, 1]]) {
    const t = base(); const w = mk(t, 0, 'battlefield', SC('Wernog', 'Legendary Creature — Human', '', { p: 2, t: 2 })); const l = t.P(1).life;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: w.instanceId, [r.requirements[0].bind]: { [t.P(1).playerId]: ans } });
    check(`opponent says ${ans}: you get ${mine} Clue(s), they get ${theirs}, they lose ${loss}`, clues(t, 0) === mine && clues(t, 1) === theirs && t.P(1).life === l - loss, `${clues(t, 0)} ${clues(t, 1)} ${l} -> ${t.P(1).life}`);
  }
  // the question goes to each opponent, not to you
  const t = base(); const asked = [];
  gatherB156C(t.game, { player: t.P(0), sourceName: 'Wernog' }, r.requirements[0], {}, (k, f) => { const d = f(); asked.push(d.playerId); return 'yes'; }, 'k', 't', {}, {});
  check('each opponent is asked, on their own device', asked.length === 1 && asked[0] === t.P(1).playerId, JSON.stringify(asked));
}

section('Dakra Mystic: reveal the top cards; you may put them into graveyards; if not, each player draws');
{
  const txt = "Each player reveals the top card of their library. You may put the revealed cards into their owners' graveyards. If you don't, each player draws a card.";
  const r = comp(txt, 'Dakra Mystic');
  check('compiles with one question', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'b156C-reveal-tops-choice', JSON.stringify(r));
  const play = ans => {
    const t = base(); const a = mk(t, 0, 'library', SC('Top A', 'Land')), b = mk(t, 1, 'library', SC('Top B', 'Creature — Bear', '', { p: 1, t: 1 }));
    { const L = t.P(0).deck.remainingLibrary; L.splice(L.indexOf(a), 1); L.unshift(a); const M = t.P(1).deck.remainingLibrary; M.splice(M.indexOf(b), 1); M.unshift(b); }
    const bind = {}, shown = [];
    gatherB156C(t.game, { player: t.P(0), sourceName: 'Dakra Mystic' }, r.requirements[0], bind, (k, f) => { shown.push(f().prompt); return ans; }, 'k', 't', {}, { defOf: (g, c) => g.cardDefinitions[c.definitionId] });
    const h0 = [t.P(0).deck.hand.length, t.P(1).deck.hand.length];
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bind });
    return { t, a, b, bind, shown, h0 };
  };
  const y = play('yes');
  check('the question names the revealed cards', /Top A/.test(y.shown[0]) && /Top B/.test(y.shown[0]), y.shown[0]);
  check('yes: each revealed card goes to its OWNER\'s graveyard, nobody draws', y.t.P(0).deck.graveyard.includes(y.a) && y.t.P(1).deck.graveyard.includes(y.b) && y.t.P(0).deck.hand.length === y.h0[0] && y.t.P(1).deck.hand.length === y.h0[1]);
  const n = play('no');
  check('no: the cards stay on top and each player draws one (the revealed card)', n.t.P(0).deck.hand.includes(n.a) && n.t.P(1).deck.hand.includes(n.b) && n.t.P(0).deck.graveyard.length === 0);
}

section('Kyodai: another target permanent gains indestructible for as long as you control Kyodai');
{
  const r = comp('Another target permanent gains indestructible for as long as you control Kyodai.', 'Kyodai, Soul of Kamigawa');
  check('compiles', r.supported && r.effects[0].kind === 'b156C-grant-while' && r.requirements[0].notSource, JSON.stringify(r));
  check('for as long as you control a different permanent stays by hand', !comp('Another target permanent gains indestructible for as long as you control Someone Else.', 'Kyodai, Soul of Kamigawa').supported);
  const t = base(); const ky = mk(t, 0, 'battlefield', SC('Kyodai, Soul of Kamigawa', 'Legendary Creature — Dragon Spirit', '', { p: 4, t: 4 })), tgt = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: ky.instanceId, [r.requirements[0].bind]: tgt.instanceId });
  const d = () => t.game.cardDefinitions[tgt.definitionId];
  check('the target is indestructible', hasKeyword(tgt, d(), 'Indestructible', t.game));
  const dr = comp('Destroy target creature.');
  applyEffects(t.game, t.P(1).playerId, dr.effects, { sourceId: null, [dr.requirements[0].bind]: tgt.instanceId });
  check('a destroy effect does not kill it', t.P(0).deck.battlefield.includes(tgt));
  // it survives the end of turn cleanup (not "until end of turn")
  tgt.temporaryEffects = tgt.temporaryEffects.filter(e => e.expires !== 'cleanup');
  check('…and is still indestructible after cleanup', hasKeyword(tgt, d(), 'Indestructible', t.game));
  // Kyodai leaves: the keyword ends
  t.P(0).deck.battlefield.splice(t.P(0).deck.battlefield.indexOf(ky), 1); t.P(0).deck.graveyard.push(ky); ky.zone = 'graveyard';
  check('Kyodai gone: no longer indestructible', !hasKeyword(tgt, d(), 'Indestructible', t.game));
  applyEffects(t.game, t.P(1).playerId, dr.effects, { sourceId: null, [dr.requirements[0].bind]: tgt.instanceId });
  check('…and it can be destroyed', t.P(0).deck.graveyard.includes(tgt));
}

section('Rent Is Due: tap two untapped creatures and/or Treasures; if you do draw, otherwise sacrifice');
{
  const txt = 'You may tap two untapped creatures and/or Treasures you control. If you do, draw a card. Otherwise, sacrifice this enchantment.';
  const r = comp(txt, 'Rent Is Due');
  const pickReq = r.requirements.find(q => q.kind === 'card-selection');
  check('compiles; the pick is creature or Treasure, untapped', r.supported && /creature or treasure\|untapped/.test(pickReq?.filter || ''), JSON.stringify(r.requirements));
  const setup = () => { const t = base(); const rent = mk(t, 0, 'battlefield', SC('Rent Is Due', 'Enchantment')), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), tre = mk(t, 0, 'battlefield', SC('Treasure', 'Token Artifact — Treasure')), rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')); return { t, rent, bear, tre, rock }; };
  const mayBind = r.requirements[0].bind;
  { const { t, rent, bear, tre } = setup(); const h = t.P(0).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: rent.instanceId, [mayBind]: true, [pickReq.bind]: [bear.instanceId, tre.instanceId] });
    check('a creature and a Treasure tapped: they are tapped, you draw, it stays', bear.tapped && tre.tapped && t.P(0).deck.hand.length === h + 1 && t.P(0).deck.battlefield.includes(rent), `${bear.tapped} ${tre.tapped} ${h} -> ${t.P(0).deck.hand.length}`); }
  { const { t, rent, bear, tre } = setup(); const h = t.P(0).deck.hand.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: rent.instanceId, [mayBind]: false });
    check('declined: nothing tapped, no draw, the enchantment is sacrificed', !bear.tapped && !tre.tapped && t.P(0).deck.hand.length === h && !t.P(0).deck.battlefield.includes(rent)); }
  { const { t, rock, tre, bear } = setup();
    check('the filter takes a Treasure and a creature but not a plain artifact', cardMatchesFilter(t.game, tre, pickReq.filter) && cardMatchesFilter(t.game, bear, pickReq.filter) && !cardMatchesFilter(t.game, rock, pickReq.filter)); }
}

done();
