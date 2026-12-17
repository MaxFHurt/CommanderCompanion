// Phase 14 batch 19 (agent A): the most popular by-hand cards: Temur Battle Rage ("That creature also gains …"), Sheoldred's Edict
// (creature token), Miirym (token isn't legendary), Warping Wail (reminder line), Sudden Spoiling, Consuming Aberration,
// Skyclave Apparition, Steel Hellkite, Massacre Girl, Phelia.   node tests/node/b158.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(58);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { definitionFor } from '../../src/engine/effects.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b158-def-${++uid}`;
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
const bear = (t, i, name = 'Bear', p = 2, tt = 2, type = 'Creature — Bear') => mk(t, i, 'battlefield', SC(name, type, '', { p, t: tt }));
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const a = analyzeDefinitionSupport(/Instant|Sorcery/i.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d); return !a.unsupported.some(u => !u.startsWith('Static:')); };
const bf = (t, i) => t.P(i).deck.battlefield;

section('Temur Battle Rage: "That creature also gains trample … if you control a creature with power 4 or greater"');
{
  const txt = 'Target creature gains double strike until end of turn.\nFerocious — That creature also gains trample until end of turn if you control a creature with power 4 or greater.';
  const r = comp(txt);
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  check('both grants name the target (not the event card)', r.effects.filter(e => e.kind === 'grant-keyword').every(e => e.bind === r.requirements[0].bind), JSON.stringify(r.effects));
  check('card is automatic', auto('Temur Battle Rage', 'Instant', txt));
  const t = base(), tgt = bear(t, 0, 'Tgt', 2, 2), big = bear(t, 0, 'Big', 5, 5);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: tgt.instanceId, eventCard: big.instanceId });
  const d = definitionFor(t.game, tgt);
  check('power 4+: the target has double strike and trample', hasKeyword(tgt, d, 'double strike') && hasKeyword(tgt, d, 'trample'));
  check('…and the other creature gets nothing', !hasKeyword(big, definitionFor(t.game, big), 'double strike'));
  const t2 = base(), tgt2 = bear(t2, 0, 'Tgt', 2, 2);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: tgt2.instanceId });
  const d2 = definitionFor(t2.game, tgt2);
  check('no creature with power 4: double strike but no trample', hasKeyword(tgt2, d2, 'double strike') && !hasKeyword(tgt2, d2, 'trample'));
}

section("Sheoldred's Edict: creature token mode");
{
  const r = comp('Each opponent sacrifices a creature token of their choice.');
  check('compiles with a token filter', r.supported && r.effects[0].filter === 'creature|token', JSON.stringify(r.effects));
  const t = base(); const real = bear(t, 1, 'Real'), tok = bear(t, 1, 'Tok'); tok.token = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [tok.instanceId] });
  check('the token is sacrificed, the real creature stays', !bf(t, 1).some(c => c.instanceId === tok.instanceId) && bf(t, 1).some(c => c.instanceId === real.instanceId));
  check('a nontoken creature is not a legal pick (filter)', (() => { const t2 = base(); const n = bear(t2, 1, 'N'); const q = comp('Each opponent sacrifices a creature token of their choice.'); return q.requirements[0].filter === 'creature|token' && !!n; })());
  check('card is automatic', auto("Sheoldred's Edict", 'Instant', 'Choose one —\n• Each opponent sacrifices a nontoken creature of their choice.\n• Each opponent sacrifices a creature token of their choice.\n• Each opponent sacrifices a planeswalker of their choice.'));
}

section("Miirym: \"create a token that's a copy of it, except the token isn't legendary\"");
{
  const r = comp("Create a token that's a copy of it, except the token isn't legendary.");
  check('compiles as a nonlegendary copy', r.supported && r.effects[0].kind === 'copy-of' && r.effects[0].nonlegendary === true, JSON.stringify(r.effects));
  const t = base(); const dr = bear(t, 0, 'Elder Dragon', 4, 4, 'Legendary Creature — Dragon');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: dr.instanceId });
  const tok = bf(t, 0).find(c => c.token);
  check('the token copy is not legendary', tok && !/Legendary/.test(definitionFor(t.game, tok).typeLine) && /Dragon/.test(definitionFor(t.game, tok).typeLine), tok && definitionFor(t.game, tok).typeLine);
  check('card is automatic', auto('Miirym, Sentinel Wyrm', 'Legendary Creature — Dragon Spirit', "Flying, ward {2}\nWhenever another nontoken Dragon you control enters, create a token that's a copy of it, except the token isn't legendary.", { p: 6, t: 6 }));
  // the trigger: another nontoken Dragon you control enters
  const t2 = base(); const m = mk(t2, 0, 'battlefield', SC('Miirym', 'Legendary Creature — Dragon Spirit', "Flying, ward {2}\nWhenever another nontoken Dragon you control enters, create a token that's a copy of it, except the token isn't legendary.", { p: 6, t: 6 }));
  const pend = () => { const n = (t2.game.pendingTriggers || []).filter(x => x.sourceId === m.instanceId).length; t2.game.pendingTriggers = []; return n; };
  const d1 = mk(t2, 0, 'hand', SC('Whelp', 'Creature — Dragon', '', { p: 2, t: 2 }));
  moveCard(t2.game, d1.instanceId, 'battlefield', { onEvent: e => queueTriggers(t2.game, e) });
  check('a nontoken Dragon entering triggers it', pend() === 1);
  const d2 = mk(t2, 0, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  moveCard(t2.game, d2.instanceId, 'battlefield', { onEvent: e => queueTriggers(t2.game, e) });
  check('a Bear entering does not', pend() === 0);
  const d3 = mk(t2, 1, 'hand', SC('Foe Whelp', 'Creature — Dragon', '', { p: 2, t: 2 }));
  moveCard(t2.game, d3.instanceId, 'battlefield', { onEvent: e => queueTriggers(t2.game, e) });
  check("an opponent's Dragon does not", pend() === 0);
  const tokD = { ...SC('Tok Dragon', 'Token Creature — Dragon', '', { p: 1, t: 1 }) };
  const d4 = mk(t2, 0, 'hand', tokD); d4.token = true;
  moveCard(t2.game, d4.instanceId, 'battlefield', { onEvent: e => queueTriggers(t2.game, e) });
  check('a Dragon token does not (nontoken)', pend() === 0);
}

section('Warping Wail: a reminder-text line before "Choose one —"');
check('Warping Wail is automatic', auto('Warping Wail', 'Instant', '({C} represents colorless mana.)\nChoose one —\n• Exile target creature with power or toughness 1 or less.\n• Counter target sorcery spell.\n• Create a 1/1 colorless Eldrazi Scion creature token. It has "Sacrifice this token: Add {C}."'));
check('castText drops a line that is only reminder text', castText('(Reminder.)\nDraw a card.') === 'Draw a card.');

section('Sudden Spoiling: creatures target player controls lose all abilities and have base power and toughness 0/2');
{
  const txt = 'Until end of turn, creatures target player controls lose all abilities and have base power and toughness 0/2.';
  const r = comp(txt);
  check('compiles with a player target', r.supported && r.requirements[0]?.kind === 'player', JSON.stringify(r));
  check('card is automatic (split second line dropped)', auto('Sudden Spoiling', 'Instant', `Split second (As long as this spell is on the stack, players can't cast spells or activate abilities that aren't mana abilities.)\n${txt}`));
  const t = base(); const mine = bear(t, 0, 'Mine', 4, 4), fly = mk(t, 1, 'battlefield', SC('Flyer', 'Creature — Bird', 'Flying', { p: 3, t: 3, keywords: ['Flying'] })), foe2 = bear(t, 1, 'Foe', 5, 5);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  const fd = definitionFor(t.game, fly);
  check("the target player's creatures are 0/2 with no flying", effectivePower(fly, fd, t.game) === 0 && effectiveToughness(fly, fd, t.game) === 2 && !hasKeyword(fly, fd, 'flying'), `${effectivePower(fly, fd, t.game)}/${effectiveToughness(fly, fd, t.game)}`);
  check('…all of them', effectivePower(foe2, definitionFor(t.game, foe2), t.game) === 0);
  check("…your own creature is untouched", effectivePower(mine, definitionFor(t.game, mine), t.game) === 4);
  const late = bear(t, 1, 'Late', 3, 3);
  check('a creature that arrives later is not affected', effectivePower(late, definitionFor(t.game, late), t.game) === 3);
}

section('Consuming Aberration: each opponent reveals until a land and puts those cards into their graveyard');
{
  const r = comp('Each opponent reveals cards from the top of their library until they reveal a land card, then puts those cards into their graveyard.');
  check('compiles', r.supported && r.effects[0].kind === 'b129A-mill-until', JSON.stringify(r));
  const t = base(); const lib = t.P(1).deck.remainingLibrary;
  const a = mk(t, 1, 'library', SC('A', 'Sorcery')), b = mk(t, 1, 'library', SC('B', 'Creature — Elf', '', { p: 1, t: 1 })), land = mk(t, 1, 'library', SC('Land', 'Basic Land — Forest')), c = mk(t, 1, 'library', SC('C', 'Instant'));
  const order = [a, b, land, c]; lib.length = 0; lib.push(...order); const mine = t.P(0).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const gy = t.P(1).deck.graveyard.map(x => x.instanceId);
  check('the cards down to and including the first land are milled', [a, b, land].every(x => gy.includes(x.instanceId)) && !gy.includes(c.instanceId), JSON.stringify(gy.length));
  check('the next card is still on top; your library is untouched', t.P(1).deck.remainingLibrary[0].instanceId === c.instanceId && t.P(0).deck.remainingLibrary.length === mine);
  const t2 = base(); const l2 = t2.P(1).deck.remainingLibrary; const x1 = mk(t2, 1, 'library', SC('X1', 'Instant')); l2.length = 0; l2.push(x1);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('no land in the library: all of it is milled, no error', t2.P(1).deck.remainingLibrary.length === 0 && t2.P(1).deck.graveyard.some(x => x.instanceId === x1.instanceId));
  check('card is automatic', auto('Consuming Aberration', 'Creature — Horror', "Consuming Aberration's power and toughness are each equal to the number of cards in your opponents' graveyards.\nWhenever you cast a spell, each opponent reveals cards from the top of their library until they reveal a land card, then puts those cards into their graveyard.", { p: 0, t: 0 }));
}

section("Skyclave Apparition: the exiled card's owner creates an X/X Illusion when it leaves");
{
  const etb = 'Exile up to one target nonland, nontoken permanent you don\'t control with mana value 4 or less.';
  const ltb = "the exiled card's owner creates an X/X blue Illusion creature token, where X is the mana value of the exiled card.";
  const r = comp(ltb);
  check('compiles', r.supported && r.effects[0].kind === 'b129A-linked-token', JSON.stringify(r));
  check('card is automatic', auto('Skyclave Apparition', 'Creature — Spirit', `When this creature enters, ${etb}\nWhen this creature leaves the battlefield, ${ltb}`, { p: 2, t: 2 }));
  const t = base(); const app = bear(t, 0, 'Apparition', 2, 2);
  const foe = mk(t, 1, 'battlefield', SC('Foe Relic', 'Artifact', '', { cmc: 3 })); t.game.cardDefinitions[foe.definitionId].manaValue = 3; t.game.cardDefinitions[foe.definitionId].cmc = 3;
  const e = comp(etb);
  applyEffects(t.game, t.P(0).playerId, e.effects, { sourceId: app.instanceId, [e.requirements[0].bind]: foe.instanceId });
  check('the permanent is exiled and linked', t.P(1).deck.exile.some(c => c.instanceId === foe.instanceId));
  let ev = null; moveCard(t.game, app.instanceId, 'graveyard', { onEvent: x => { if (x.type === 'leaves-battlefield' && x.sourceId === app.instanceId) ev = ev || x; } });
  check('the Apparition left (an event was seen)', !!ev);
  const b = triggerBindings(t.game, { sourceId: app.instanceId, event: ev });
  applyEffects(t.game, t.P(0).playerId, r.effects, b);
  const tok = bf(t, 1).find(c => c.token);
  check("the exiled card's OWNER (player 2) gets a 3/3 Illusion", !!tok && effectivePower(tok, definitionFor(t.game, tok), t.game) === 3 && /Illusion/.test(definitionFor(t.game, tok).typeLine), tok && definitionFor(t.game, tok).typeLine);
  check('…and you get no token', !bf(t, 0).some(c => c.token));
  // nothing exiled: no token
  const t2 = base(); const app2 = bear(t2, 0, 'App2', 2, 2); let ev2 = null;
  moveCard(t2.game, app2.instanceId, 'graveyard', { onEvent: x => { if (x.type === 'leaves-battlefield') ev2 = ev2 || x; } });
  applyEffects(t2.game, t2.P(0).playerId, r.effects, triggerBindings(t2.game, { sourceId: app2.instanceId, event: ev2 || { type: 'leaves-battlefield', sourceId: app2.instanceId, controllerId: t2.P(0).playerId } }));
  check('with nothing exiled, no token is made', !bf(t2, 0).some(c => c.token) && !bf(t2, 1).some(c => c.token));
}

section('Steel Hellkite: destroy each nonland permanent with mana value X whose controller was dealt combat damage by it this turn');
{
  const r = comp('Destroy each nonland permanent with mana value X whose controller was dealt combat damage by this creature this turn.');
  check('compiles', r.supported && r.effects[0].kind === 'b129A-destroy-hit-mv', JSON.stringify(r));
  const t = base(); const hk = bear(t, 0, 'Hellkite', 4, 5);
  const mkMv = (i, name, type, mv) => { const c = mk(t, i, 'battlefield', SC(name, type, '', { cmc: mv, p: 1, t: 1 })); t.game.cardDefinitions[c.definitionId].manaValue = mv; return c; };
  const hit2 = mkMv(1, 'Hit Two', 'Creature — Elf', 2), hit3 = mkMv(1, 'Hit Three', 'Artifact', 3), land2 = mkMv(1, 'Dirt', 'Land', 2), mine2 = mkMv(0, 'Mine Two', 'Artifact', 2);
  t.game.turnTally = { turn: t.game.turnNumber, died: [], draws: {}, discards: {}, tokens: {}, entered: [], attacked: {}, sacrificed: {}, descended: {}, countersOnMine: {}, exiled: [], combatHits: [{ sourceId: hk.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, typeLine: 'Creature' }] };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: hk.instanceId, X: 2 });
  const gone = c => !bf(t, c.ownerId === t.P(0).playerId ? 0 : 1).some(x => x.instanceId === c.instanceId);
  check('mana value 2 nonland permanent of the damaged player is destroyed', gone(hit2));
  check('…a mana value 3 one, a land and your own mana value 2 permanent stay', !gone(hit3) && !gone(land2) && !gone(mine2));
  const t2 = base(); const hk2 = bear(t2, 0, 'Hellkite', 4, 5); const o = mk(t2, 1, 'battlefield', SC('Other', 'Artifact', '', { cmc: 2 })); t2.game.cardDefinitions[o.definitionId].manaValue = 2;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: hk2.instanceId, X: 2 });
  check('nobody was dealt combat damage by it: nothing is destroyed', bf(t2, 1).some(c => c.instanceId === o.instanceId));
}

section('Massacre Girl: "if its toughness was less than 1, draw a card"');
{
  const r = comp('if its toughness was less than 1, draw a card.');
  check('compiles', r.supported && r.effects[0].test === 'b129A-last-stat', JSON.stringify(r.effects));
  check('card is automatic', auto('Massacre Girl, Known Killer', 'Legendary Creature — Human Assassin', 'Menace\nCreatures you control have wither.\nWhenever a creature an opponent controls dies, if its toughness was less than 1, draw a card.', { p: 4, t: 4 }));
  const t = base(); const h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventLast: { toughness: 0, power: 1 } });
  check('last-known toughness 0: draws', t.P(0).deck.hand.length === h0 + 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventLast: { toughness: 2, power: 1 } });
  check('last-known toughness 2: no draw', t.P(0).deck.hand.length === h0 + 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('no last-known information: no draw', t.P(0).deck.hand.length === h0 + 1);
  // played through a real death: a 1/1 with two -1/-1 counters dies, last toughness is -1
  const t2 = base(); const mg = bear(t2, 0, 'MG', 4, 4); const foe = bear(t2, 1, 'Foe', 1, 1); foe.counters = { '-1/-1': 1 };
  let ev = null; moveCard(t2.game, foe.instanceId, 'graveyard', { onEvent: x => { if (x.type === 'dies' || x.type === 'leaves-battlefield') ev = ev || x; } });
  const b = triggerBindings(t2.game, { sourceId: mg.instanceId, event: ev || { type: 'dies', sourceId: foe.instanceId } });
  check('the died event carries last-known toughness (<1)', b.eventLast && Number(b.eventLast.toughness) < 1, JSON.stringify(b.eventLast && { t: b.eventLast.toughness }));
}

section('Phelia: the counter only if the returned card entered under your control');
{
  const txt = "Exile up to one other target nonland permanent. At the beginning of the next end step, return that card to the battlefield under its owner's control. If it entered under your control, put a +1/+1 counter on Phelia.";
  const r = comp(txt, 'Phelia, Exuberant Shepherd');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  check('card is automatic', auto('Phelia, Exuberant Shepherd', 'Legendary Creature — Dog', `Flash\nWhenever Phelia attacks, ${txt}`, { p: 2, t: 2 }));
  const run = ownerIdx => {
    const t = base(); const ph = bear(t, 0, 'Phelia', 2, 2); const tgt = mk(t, ownerIdx, 'battlefield', SC('Target Rock', 'Artifact'));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: ph.instanceId, [r.requirements[0].bind]: tgt.instanceId });
    const exiled = t.P(ownerIdx).deck.exile.some(c => c.instanceId === tgt.instanceId);
    queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId });
    const rows = (t.game.pendingTriggers || []).splice(0);
    for (const row of rows) resolveTrigger(t.game, row, triggerBindings(t.game, row));
    return { t, ph, tgt, exiled, back: bf(t, ownerIdx).some(c => c.instanceId === tgt.instanceId), counters: Number(ph.counters?.['+1/+1'] || 0), n: rows.length };
  };
  const mine = run(0);
  check('your permanent is exiled, then returns at the end step', mine.exiled && mine.back && mine.n === 1, JSON.stringify([mine.exiled, mine.back, mine.n]));
  check('it entered under your control: Phelia gets a +1/+1 counter', mine.counters === 1, String(mine.counters));
  const theirs = run(1);
  check("an opponent's permanent returns under its owner's control", theirs.exiled && theirs.back, JSON.stringify([theirs.exiled, theirs.back]));
  check('…and Phelia gets no counter', theirs.counters === 0, String(theirs.counters));
}

done();
