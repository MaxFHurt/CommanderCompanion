// Phase 14 batch 38 (agent C): wordings added in src/engine/effects-b148C.js. Each wording is played through the real engine with a case that
// must happen and a case that must not.   node tests/node/b217.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(38);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mc || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b217-def-${++uid}`;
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
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const top = (t, i, scry) => { const lib = t.P(i).deck.remainingLibrary; const c = mk(t, i, 'library', scry); lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; };
const inZone = (t, i, c, z) => t.P(i).deck[z].some(x => x.instanceId === c.instanceId);
const setText = (t, card, text) => { t.game.cardDefinitions[card.definitionId] = { ...t.game.cardDefinitions[card.definitionId], oracleText: text }; };
const settle = (t, picks = {}, seen = []) => {
  for (let guard = 0; guard < 30; guard++) {
    t.passAll(); const d = t.decision(); if (!d) break; seen.push(d);
    const key = Object.keys(picks).find(k => d.key.includes(k)); let v = key !== undefined ? picks[key] : undefined;
    if (v === undefined) { const open = (d.options || []).filter(o => !o.disabled); v = d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : open[0]?.id; }
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
  return seen;
};
const prevented = (t, c) => (t.game.combatPrevention || []).some(x => x.turn === t.game.turnNumber && x.scope === 'by-card' && x.cardId === c.instanceId);

section('Loafing Giant: a milled land stops its combat damage');
{
  const txt = 'Mill a card. If a land card was milled this way, prevent all combat damage this creature would deal this turn.';
  const r = comp(txt, 'Loafing Giant'); check('compiles', r.supported && r.effects.length === 3, JSON.stringify(r));
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Loafing Giant', 'Creature — Giant', '', { p: 5, t: 5 }));
  top(t, 0, SC('Plain Land', 'Land')); run(t, txt, { sourceId: g.instanceId }, 'Loafing Giant');
  check('land milled: its damage is prevented', prevented(t, g));
  const t2 = base(); const g2 = mk(t2, 0, 'battlefield', SC('Loafing Giant', 'Creature — Giant', '', { p: 5, t: 5 }));
  top(t2, 0, SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); run(t2, txt, { sourceId: g2.instanceId }, 'Loafing Giant');
  check('nonland milled: nothing prevented', !prevented(t2, g2));
  const w = comp('Mill a card. If a land card was milled this way, prevent all combat damage that would be dealt by this creature this turn.');
  check('"dealt by" wording also reads', w.supported && w.effects[2]?.kind === 'prevent-combat');
}

section('Mtenda Lion: the defending player may pay {U}; if so this creature deals no combat damage');
{
  const txt = 'Defending player may pay {U}. If that player does, prevent all combat damage that would be dealt by this creature this turn.';
  const r = comp(txt, 'Mtenda Lion'); check('compiles', r.supported && r.effects[0].kind === 'unless-pays' && r.effects[0].payerBind === 'defendingPlayer' && r.effects[0].cost === '{U}' && r.effects[0].skip === 1, JSON.stringify(r.effects));
  const t = base(); const l = mk(t, 0, 'battlefield', SC('Mtenda Lion', 'Creature — Cat', '', { p: 3, t: 3 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: l.instanceId, defendingPlayer: t.P(1).playerId, unlessPaid: true });
  check('paid: prevented', prevented(t, l));
  const t2 = base(); const l2 = mk(t2, 0, 'battlefield', SC('Mtenda Lion', 'Creature — Cat', '', { p: 3, t: 3 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: l2.instanceId, defendingPlayer: t2.P(1).playerId });
  check('not paid: not prevented', !prevented(t2, l2));
  // the real attack trigger asks the defending player (not the Lion's controller)
  for (const answer of ['pay', 'no']) {
    const t3 = newGame(['simic', 'simic']); t3.keepAll(); t3.autoPass = false;
    const c = t3.give(0, 'Grizzly Bears', 'battlefield'); c.enteredTurn = 0; c.controlSinceTurn = 0;
    setText(t3, c, 'Whenever this creature attacks, defending player may pay {U}. If that player does, prevent all combat damage that would be dealt by this creature this turn.');
    for (let k = 0; k < 2; k++) t3.give(1, 'Island', 'battlefield');
    t3.end(0); t3.end(1);
    let ok = true, seen = [];
    try {
      t3.do(0, { type: 'next-phase' });
      t3.do(0, { type: 'attack', attacks: [{ instanceId: c.instanceId, defenderId: t3.P(1).playerId }] });
      seen = settle(t3, { 'unless-pays': answer });
    } catch (e) { ok = false; seen = [String(e.message).slice(0, 200)]; }
    const asked = Array.isArray(seen) ? seen.find(d => d?.key?.includes('unless-pays')) : null;
    check(`attack trigger (${answer}) asks the defending player`, ok && asked?.playerId === t3.P(1).playerId, JSON.stringify(seen.map(d => d?.key || d)));
    if (asked) check(`attack trigger (${answer}): damage prevented only if paid`, prevented(t3, c) === (answer === 'pay'));
  }
}

section('Megatherium / Extravagant Spirit: pay {1} for each card in your hand, or sacrifice it');
{
  const txt = 'Sacrifice this creature unless you pay {1} for each card in your hand.';
  const r = comp(txt); check('compiles (this creature)', r.supported && r.effects[0].b148ChandCost && r.effects[1].bind === 'sourceId', JSON.stringify(r.effects));
  const r2 = comp('Sacrifice it unless you pay {1} for each card in your hand.'); check('compiles (it)', r2.supported && r2.effects[0].b148ChandCost && r2.effects[1].kind === 'sacrifice', JSON.stringify(r2.effects));
  check('"for each" on other costs still stays by hand', !comp('Sacrifice this creature unless you pay {1} for each creature you control.').supported);
  for (const [answer, hand, lands] of [['pay', 2, 3], ['no', 2, 3], ['pay', 0, 0], ['pay', 3, 2]]) {
    const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false; t.P(0).deck.hand.splice(0);
    const c = t.give(0, 'Grizzly Bears', 'hand'); setText(t, c, 'When this creature enters, sacrifice it unless you pay {1} for each card in your hand.');
    for (let k = 0; k < lands + 2; k++) t.give(0, 'Forest', 'battlefield');
    for (let k = 0; k < hand; k++) mk(t, 0, 'hand', SC('Filler' + k, 'Instant'));
    t.P(0).deck.battlefield.filter(x => x.zone === 'battlefield').forEach(x => { x.tapped = false; });
    let seen = [];
    try { t.do(0, { type: 'play', instanceId: c.instanceId }); seen = settle(t, { 'may-pay': answer === 'pay' && hand > lands ? 'no' : answer }); } catch (e) { seen = [{ key: 'ERR ' + e.message.slice(0, 160) }]; }
    const asked = seen.find(d => d.key?.includes('may-pay'));
    const alive = t.P(0).deck.battlefield.some(x => x.instanceId === c.instanceId);
    const label = `${answer}, ${hand} in hand, ${lands + 2} lands`;
    if (answer === 'pay' && hand > lands) { check(`${label}: cannot pay (the pay option is disabled) so it is sacrificed`, !alive && !!seen.find(d => d.key?.includes('may-pay'))?.options?.find(o => o.id === 'pay')?.disabled, JSON.stringify(seen.map(d => d.key))); continue; }
    if (hand === 0) { check(`${label}: nothing to ask (costs {0}), it survives`, !asked && alive, JSON.stringify(seen.map(d => d.key))); continue; }
    check(`${label}: the controller is asked`, !!asked && asked.playerId === t.P(0).playerId, JSON.stringify(seen.map(d => d.key)));
    check(`${label}: ${answer === 'pay' ? 'survives' : 'is sacrificed'}`, alive === (answer === 'pay'), String(alive));
    if (asked) check(`${label}: the price is {${hand}}`, new RegExp(`\\{${hand}\\}`).test(JSON.stringify(asked)), JSON.stringify(asked.options?.map(o => o.label)));
  }
}

section('Tombfire: exile every card with flashback from the target player\'s graveyard');
{
  const r = comp('Target player exiles all cards with flashback from their graveyard.', 'Tombfire');
  check('compiles with a player target', r.supported && r.requirements[0]?.kind === 'player', JSON.stringify(r));
  const t = base();
  const fb = mk(t, 1, 'graveyard', SC('Faller', 'Sorcery', 'Deal 1.\nFlashback {2}{R}')), fb2 = mk(t, 1, 'graveyard', SC('Faller Two', 'Instant', '', { keywords: ['Flashback'] }));
  const plain = mk(t, 1, 'graveyard', SC('Plain', 'Sorcery', 'Deal 1.')), mine = mk(t, 0, 'graveyard', SC('Mine', 'Sorcery', 'Flashback {1}'));
  const mention = mk(t, 1, 'graveyard', SC('Mentions', 'Instant', 'Target card in your graveyard gains flashback until end of turn.'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId });
  check('both flashback cards exiled', inZone(t, 1, fb, 'exile') && inZone(t, 1, fb2, 'exile'));
  check('a card without flashback stays (also one that only mentions it)', inZone(t, 1, plain, 'graveyard') && inZone(t, 1, mention, 'graveyard'));
  check('the other player\'s graveyard is not touched', inZone(t, 0, mine, 'graveyard'));
}

section('Word of Blasting: destroy a Wall, then damage equal to its mana value to its controller');
{
  const txt = "Destroy target Wall. It can't be regenerated. Word of Blasting deals damage equal to that Wall's mana value to the Wall's controller.";
  const r = comp(txt, 'Word of Blasting'); check('compiles', r.supported && r.requirements.length === 1 && r.effects.length === 3, JSON.stringify(r));
  const t = base(); const w = mk(t, 1, 'battlefield', SC('Big Wall', 'Creature — Wall', '', { p: 0, t: 6, cmc: 4, mc: '{3}{W}' })); const life0 = t.P(1).life, mine = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: w.instanceId });
  check('the Wall is destroyed', inZone(t, 1, w, 'graveyard'));
  check('its controller takes damage equal to its mana value (4); the caster does not', t.P(1).life === life0 - 4 && t.P(0).life === mine, `${life0} -> ${t.P(1).life}`);
  const t2 = base(); const w2 = mk(t2, 0, 'battlefield', SC('Own Wall', 'Creature — Wall', '', { p: 0, t: 6, cmc: 2, mc: '{1}{W}' })); const l2 = t2.P(0).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, target0: w2.instanceId });
  check('a Wall you control: you take the damage', t2.P(0).life === l2 - 2 && inZone(t2, 0, w2, 'graveyard'), String(t2.P(0).life));
  const t3 = base(); const w3 = mk(t3, 1, 'battlefield', SC('Tough Wall', 'Creature — Wall', '', { p: 0, t: 6, cmc: 3, mc: '{2}{W}', keywords: ['Indestructible'] })); const l3 = t3.P(1).life;
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, target0: w3.instanceId });
  check('an indestructible Wall survives but its controller still takes the damage', inZone(t3, 1, w3, 'battlefield') && t3.P(1).life === l3 - 3, `${t3.P(1).life}`);
}

section('Urza, Planeswalker: three spell kinds cost {2} less this turn, then gain life');
{
  const r = comp('Artifact, instant, and sorcery spells you cast this turn cost {2} less to cast. You gain 2 life.', 'Urza, Planeswalker');
  check('compiles', r.supported && r.effects[0].kind === 'b142A-cost-less-turn' && r.effects[0].types === 'Artifact|Instant|Sorcery' && r.effects[1].kind === 'life', JSON.stringify(r.effects));
  const t = base(); const l0 = t.P(0).life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('life gained and a reduction registered', t.P(0).life === l0 + 2 && (t.P(0).temporaryPermissions || []).some(x => x.kind === 'b142A-cost-less-turn' && x.amount === 2));
}
done();
