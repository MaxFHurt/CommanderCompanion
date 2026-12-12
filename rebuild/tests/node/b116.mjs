// Phase 15 (batch 5) agent C: trigger conditions the engine parsed but never fired.   node tests/node/b115C.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(15);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers, auditTriggers } from '../../src/engine/triggers.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `c${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b115c-def-${++uid}`;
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
const P0 = t => t.P(0).playerId, P1 = t => t.P(1).playerId;
/** a permanent with the trigger on player 0's side; returns {t, src, fire(event) -> number of its triggers queued} */
function rig(trigger, { type = 'Enchantment', name = 'Rig Card', zone = 'battlefield', owner = 0, extra = '' } = {}) {
  const t = base(); const src = mk(t, owner, zone, SC(name, type, `${trigger}, you gain 1 life.${extra}`, type.includes('Creature') ? { p: 2, t: 2 } : {}));
  const fire = ev => { const r = queueTriggers(t.game, ev) || []; return r.filter(x => x.sourceId === src.instanceId || x.card?.instanceId === src.instanceId).length; };
  return { t, src, fire };
}
const bear = (t, i, text = '', typeLine = 'Creature — Bear', x = { p: 2, t: 2 }) => mk(t, i, 'battlefield', SC('Bear', typeLine, text, x));
const declare = (t, who, attacks) => {   // attacks: [{ card, def?, target? }] -> the events flow.js sends
  const list = attacks.map(a => ({ instanceId: a.card.instanceId, defenderId: a.def, targetId: a.target || null }));
  const out = [];
  for (const a of list) out.push({ type: 'attacks', sourceId: a.instanceId, controllerId: who, defenderId: a.defenderId, targetId: a.targetId });
  const defenders = [...new Set(list.map(a => a.defenderId))];
  out.push({ type: 'attackers-declared', controllerId: who, attackers: list.map(a => a.instanceId), defenders, attacks: list.map(a => ({ id: a.instanceId, defenderId: a.defenderId, targetId: a.targetId })) });
  for (const d of defenders) { const at = list.filter(a => a.defenderId === d); out.push({ type: 'attacked-player', controllerId: who, defenderId: d, attackers: at.map(a => a.instanceId), directAttackers: at.filter(a => !a.targetId).map(a => a.instanceId), attacks: at.map(a => ({ id: a.instanceId, defenderId: a.defenderId, targetId: a.targetId })) }); }
  return out;
};
const play = (r, evs) => evs.reduce((n, e) => n + r.fire(e), 0);
const supports = (type, text, name = 'Card') => { const d = scryfallToDefinition(SC(name, type, text, type.includes('Creature') ? { p: 2, t: 2 } : {})); return auditTriggers(d); };


section('attack batches: "one or more X you control attack" fires once per declaration');
{
  const r = rig('Whenever one or more Dragons you control attack', { type: 'Legendary Creature — Dragon' });
  const d1 = bear(r.t, 0, '', 'Creature — Dragon'), d2 = bear(r.t, 0, '', 'Creature — Dragon'), b = bear(r.t, 0), o = P1(r.t);
  check('two Dragons attacking: one trigger', play(r, declare(r.t, P0(r.t), [{ card: d1, def: o }, { card: d2, def: o }])) === 1);
  check('a Bear alone: none', play(r, declare(r.t, P0(r.t), [{ card: b, def: o }])) === 0);
  const opp = bear(r.t, 1, '', 'Creature — Dragon');
  check('an opponent\'s Dragon attacking: none', play(r, declare(r.t, P1(r.t), [{ card: opp, def: P0(r.t) }])) === 0);
  check('"attack" is not read as one creature attacking: the single-attacker event alone does not fire', r.fire({ type: 'attacks', sourceId: d1.instanceId, controllerId: P0(r.t), defenderId: o }) === 0);
}
{
  const r = rig('Whenever one or more artifact creatures you control attack', {});
  const a = bear(r.t, 0, '', 'Artifact Creature — Golem'), b = bear(r.t, 0);
  check('artifact creature attacks: fires', play(r, declare(r.t, P0(r.t), [{ card: a, def: P1(r.t) }, { card: b, def: P1(r.t) }])) === 1);
  check('plain creature: not', play(r, declare(r.t, P0(r.t), [{ card: b, def: P1(r.t) }])) === 0);
}
{
  const r = rig('Whenever one or more creatures you control with power 4 or greater attack', {});
  const big = bear(r.t, 0, '', 'Creature — Giant', { p: 4, t: 4 }), small = bear(r.t, 0);
  check('power 4 attacker fires', play(r, declare(r.t, P0(r.t), [{ card: big, def: P1(r.t) }])) === 1);
  check('power 2 does not', play(r, declare(r.t, P0(r.t), [{ card: small, def: P1(r.t) }])) === 0);
}
section('attack a player: once for each player attacked, planeswalker attacks do not count');
{
  const r = rig('Whenever one or more Warriors you control attack a player', {});
  const w = bear(r.t, 0, '', 'Creature — Warrior'), w2 = bear(r.t, 0, '', 'Creature — Warrior');
  check('Warrior attacks a player: once', play(r, declare(r.t, P0(r.t), [{ card: w, def: P1(r.t) }])) === 1);
  check('Warrior attacks a planeswalker: none', play(r, declare(r.t, P0(r.t), [{ card: w, def: P1(r.t), target: 'pw1' }])) === 0);
  check('two Warriors at one player: once', play(r, declare(r.t, P0(r.t), [{ card: w, def: P1(r.t) }, { card: w2, def: P1(r.t) }])) === 1);
}
{
  const r = rig('Whenever two or more creatures you control attack a player', {});
  const a = bear(r.t, 0), b = bear(r.t, 0), c = bear(r.t, 0);
  check('one creature: none', play(r, declare(r.t, P0(r.t), [{ card: a, def: P1(r.t) }])) === 0);
  check('two at the same player: once', play(r, declare(r.t, P0(r.t), [{ card: a, def: P1(r.t) }, { card: b, def: P1(r.t) }])) === 1);
}
section('"a player attacks you / one of your opponents / enchanted player"');
{
  const r = rig('Whenever a player attacks you', {});
  const a = bear(r.t, 1), me = P0(r.t), o = P1(r.t);
  check('opponent attacks you: once', play(r, declare(r.t, o, [{ card: a, def: me }])) === 1);
  check('opponent attacks a planeswalker you control: none', play(r, declare(r.t, o, [{ card: a, def: me, target: 'pw' }])) === 0);
  check('opponent attacks someone else: none', play(r, declare(r.t, o, [{ card: a, def: o }])) === 0);
}
{
  const r = rig('Whenever a player attacks one of your opponents', {});
  const mine = bear(r.t, 0), theirs = bear(r.t, 1), me = P0(r.t), o = P1(r.t);
  check('I attack an opponent: fires', play(r, declare(r.t, me, [{ card: mine, def: o }])) === 1);
  check('an opponent attacks me: no', play(r, declare(r.t, o, [{ card: theirs, def: me }])) === 0);
}
{
  const r = rig('Whenever a player attacks enchanted player with one or more creatures', { type: 'Enchantment — Aura Curse' });
  r.src.attachedTo = P1(r.t);
  const mine = bear(r.t, 0), me = P0(r.t), o = P1(r.t);
  check('Curse: attacking the enchanted player fires', play(r, declare(r.t, me, [{ card: mine, def: o }])) === 1);
  const r2 = rig('Whenever a player attacks enchanted player with one or more creatures', { type: 'Enchantment — Aura Curse' });
  r2.src.attachedTo = P0(r2.t); const x = bear(r2.t, 0);
  check('Curse: attacking someone else does not', play(r2, declare(r2.t, P0(r2.t), [{ card: x, def: P1(r2.t) }])) === 0);
}
section('one creature attacks you: flying / without flying');
{
  const r = rig('Whenever a creature with flying attacks you', {});
  const f = bear(r.t, 1, 'Flying', 'Creature — Bird', { p: 1, t: 1, keywords: ['Flying'] }), g = bear(r.t, 1);
  const ev = c => ({ type: 'attacks', sourceId: c.instanceId, controllerId: P1(r.t), defenderId: P0(r.t) });
  check('flyer attacks me: fires', r.fire(ev(f)) === 1);
  check('ground creature: no', r.fire(ev(g)) === 0);
  check('flyer attacks someone else: no', r.fire({ ...ev(f), defenderId: P1(r.t) }) === 0);
}
{
  const r = rig('Whenever a creature without flying attacks you or a planeswalker you control', {});
  const f = bear(r.t, 1, 'Flying', 'Creature — Bird', { p: 1, t: 1, keywords: ['Flying'] }), g = bear(r.t, 1);
  const ev = (c, x = {}) => ({ type: 'attacks', sourceId: c.instanceId, controllerId: P1(r.t), defenderId: P0(r.t), ...x });
  check('ground creature attacks me: fires', r.fire(ev(g)) === 1);
  check('ground creature attacks my planeswalker: fires', r.fire(ev(g, { targetId: 'pw' })) === 1);
  check('flyer: no', r.fire(ev(f)) === 0);
}


section('a creature with a counter on it dies (last-known counters)');
{
  const r = rig('Whenever a creature with a -1/-1 counter on it dies', {});
  const hurt = bear(r.t, 1), fine = bear(r.t, 1);
  const dies = (c, counters) => ({ type: 'dies', sourceId: c.instanceId, controllerId: P1(r.t), typeLine: 'Creature — Bear', last: { counters } });
  check('a -1/-1 counter: fires', r.fire(dies(hurt, { '-1/-1': 1 })) === 1);
  check('only a +1/+1 counter: no', r.fire(dies(fine, { '+1/+1': 2 })) === 0);
  check('no counters: no', r.fire(dies(fine, {})) === 0);
  const o = rig('Whenever a creature an opponent controls with a -1/-1 counter on it dies', {});
  const mine = bear(o.t, 0), theirs = bear(o.t, 1);
  check('opponent\'s creature with the counter: fires', o.fire({ type: 'dies', sourceId: theirs.instanceId, controllerId: P1(o.t), typeLine: 'Creature — Bear', last: { counters: { '-1/-1': 1 } } }) === 1);
  check('my own creature with the counter: no', o.fire({ type: 'dies', sourceId: mine.instanceId, controllerId: P0(o.t), typeLine: 'Creature — Bear', last: { counters: { '-1/-1': 1 } } }) === 0);
  const b = rig('Whenever a creature with a bounty counter on it dies', {});
  const x = bear(b.t, 1);
  check('bounty counter: fires; a different counter: no', b.fire({ type: 'dies', sourceId: x.instanceId, controllerId: P1(b.t), typeLine: 'Creature — Bear', last: { counters: { bounty: 1 } } }) === 1 && b.fire({ type: 'dies', sourceId: x.instanceId, controllerId: P1(b.t), typeLine: 'Creature — Bear', last: { counters: { '+1/+1': 1 } } }) === 0);
}
section('main phases, plotted, chosen player / colour, coin flips');
{
  const r = rig('At the beginning of each of your main phases', {});
  check('my precombat main: fires', r.fire({ type: 'precombat-main-start', playerId: P0(r.t) }) === 1);
  check('my postcombat main: fires', r.fire({ type: 'postcombat-main-start', playerId: P0(r.t) }) === 1);
  check('opponent\'s main: no', r.fire({ type: 'precombat-main-start', playerId: P1(r.t) }) === 0 && r.fire({ type: 'postcombat-main-start', playerId: P1(r.t) }) === 0);
  check('my upkeep: no', r.fire({ type: 'upkeep', playerId: P0(r.t) }) === 0);
}
{
  const r = rig('When this card becomes plotted', { type: 'Creature — Human', zone: 'exile' });
  check('plotted: this card fires', r.fire({ type: 'plotted', sourceId: r.src.instanceId, controllerId: P0(r.t), playerId: P0(r.t) }) === 1);
  check('another card plotted: no', r.fire({ type: 'plotted', sourceId: 'other', controllerId: P0(r.t), playerId: P0(r.t) }) === 0);
}
{
  const r = rig("At the beginning of the chosen player's upkeep", {});
  r.src.chosenPlayerId = P1(r.t);
  check('chosen player\'s upkeep: fires', r.fire({ type: 'upkeep', playerId: P1(r.t) }) === 1);
  check('my own upkeep: no', r.fire({ type: 'upkeep', playerId: P0(r.t) }) === 0);
  const r2 = rig("At the beginning of the chosen player's upkeep", {});
  check('nobody chosen: no', r2.fire({ type: 'upkeep', playerId: P1(r2.t) }) === 0);
}
{
  const r = rig('Whenever a player casts a spell of the chosen color', { type: 'Artifact' });
  r.src.chosenColor = 'R';
  const cast = (colors, who) => ({ type: 'spell-cast', controllerId: who, sourceId: 'sp', definitionId: 'none', colors, typeLine: 'Instant' });
  check('red spell by an opponent: fires', r.fire(cast(['R'], P1(r.t))) === 1);
  check('red spell by me: fires', r.fire(cast(['R'], P0(r.t))) === 1);
  check('green spell: no', r.fire(cast(['G'], P1(r.t))) === 0);
  const r2 = rig('Whenever a player casts a spell of the chosen color', { type: 'Artifact' });
  check('no colour chosen: no', r2.fire(cast(['R'], P1(r2.t))) === 0);
}
{
  const r = rig('Whenever a player wins a coin flip', { type: 'Creature — Human' });
  check('opponent wins a flip: fires', r.fire({ type: 'coin-flipped', playerId: P1(r.t), controllerId: P1(r.t), won: true }) === 1);
  check('I win a flip: fires', r.fire({ type: 'coin-flipped', playerId: P0(r.t), controllerId: P0(r.t), won: true }) === 1);
  check('a lost flip: no', r.fire({ type: 'coin-flipped', playerId: P1(r.t), controllerId: P1(r.t), won: false }) === 0);
}
section('cards put into a graveyard from a library / milled (real mill)');
{
  const lib = (t, i, cards) => { for (const c of cards) { const x = mk(t, i, 'library', c); const L = t.P(i).deck.remainingLibrary; L.splice(L.indexOf(x), 1); L.unshift(x); } };
  const mill = (r, n, who = 0) => applyEffects(r.t.game, P0(r.t), compileEffectText(`Target player mills ${n} cards.`, { sourceName: 'X' }).effects, { sourceId: null, targets: [], onEvent: e => queueTriggers(r.t.game, e), ...(who ? {} : {}) });
  const r = rig('Whenever one or more creature cards are put into your graveyard from your library', {});
  lib(r.t, 0, [SC('A', 'Creature — Elf', '', { p: 1, t: 1 }), SC('B', 'Creature — Elf', '', { p: 1, t: 1 }), SC('L', 'Land')]);
  const before = (r.t.game.pendingTriggers || []).filter(x => x.sourceId === r.src.instanceId).length;
  applyEffects(r.t.game, P0(r.t), compileEffectText('Mill three cards.', { sourceName: 'X' }).effects, { sourceId: null, onEvent: e => queueTriggers(r.t.game, e) });
  const mine = (r.t.game.pendingTriggers || []).filter(x => x.sourceId === r.src.instanceId);
  check('milling two creatures and a land: the trigger fires once for the batch', mine.length - before === 1, `${mine.length - before}`);
  const r2 = rig('Whenever one or more creature cards are put into your graveyard from your library', {});
  lib(r2.t, 0, [SC('L1', 'Land'), SC('L2', 'Land')]);
  applyEffects(r2.t.game, P0(r2.t), compileEffectText('Mill two cards.', { sourceName: 'X' }).effects, { sourceId: null, onEvent: e => queueTriggers(r2.t.game, e) });
  check('only lands milled: no trigger', (r2.t.game.pendingTriggers || []).filter(x => x.sourceId === r2.src.instanceId).length === 0);
  const r3 = rig('Whenever one or more creature cards are put into your graveyard from your library', {});
  const c = mk(r3.t, 0, 'graveyard', SC('Dead', 'Creature — Elf', '', { p: 1, t: 1 }));
  check('a creature put into the graveyard from the battlefield: no', r3.fire({ type: 'put-into-graveyard', sourceId: c.instanceId, ownerId: P0(r3.t), typeLine: 'Creature — Elf', from: 'battlefield' }) === 0);
  const r4 = rig('Whenever a land card is put into your graveyard from your library', {});
  lib(r4.t, 0, [SC('L1', 'Land'), SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 })]);
  applyEffects(r4.t.game, P0(r4.t), compileEffectText('Mill two cards.', { sourceName: 'X' }).effects, { sourceId: null, onEvent: e => queueTriggers(r4.t.game, e) });
  check('a land card milled: once (the creature does not count)', (r4.t.game.pendingTriggers || []).filter(x => x.sourceId === r4.src.instanceId).length === 1);
  const r5 = rig('Whenever one or more nonland cards are milled', {});
  lib(r5.t, 0, [SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }), SC('L1', 'Land'), SC('Elf2', 'Creature — Elf', '', { p: 1, t: 1 })]);
  applyEffects(r5.t.game, P0(r5.t), compileEffectText('Mill three cards.', { sourceName: 'X' }).effects, { sourceId: null, onEvent: e => queueTriggers(r5.t.game, e) });
  check('nonland cards milled: fires', (r5.t.game.pendingTriggers || []).filter(x => x.sourceId === r5.src.instanceId).length >= 1);
}


section('loyalty and artifact/creature ability activations');
{
  const r = rig('Whenever you activate a loyalty ability', {});
  const pw = mk(r.t, 0, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace'));
  check('my loyalty ability: fires', r.fire({ type: 'loyalty-activated', sourceId: pw.instanceId, definitionId: pw.definitionId, controllerId: P0(r.t) }) === 1);
  check('opponent\'s loyalty ability: no', r.fire({ type: 'loyalty-activated', sourceId: pw.instanceId, definitionId: pw.definitionId, controllerId: P1(r.t) }) === 0);
  const ch = rig('Whenever you activate a loyalty ability of a Chandra planeswalker', {});
  const c = mk(ch.t, 0, 'battlefield', SC('Chandra, Test', 'Legendary Planeswalker — Chandra')), j = mk(ch.t, 0, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace'));
  check('Chandra: fires; Jace: no', ch.fire({ type: 'loyalty-activated', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: P0(ch.t) }) === 1 && ch.fire({ type: 'loyalty-activated', sourceId: j.instanceId, definitionId: j.definitionId, controllerId: P0(ch.t) }) === 0);
  const en = rig('Whenever you activate a loyalty ability of enchanted planeswalker', { type: 'Enchantment — Aura' });
  const w = mk(en.t, 0, 'battlefield', SC('Elspeth', 'Legendary Planeswalker — Elspeth')), w2 = mk(en.t, 0, 'battlefield', SC('Other', 'Legendary Planeswalker — Other'));
  en.src.attachedTo = w.instanceId;
  check('enchanted planeswalker only', en.fire({ type: 'loyalty-activated', sourceId: w.instanceId, definitionId: w.definitionId, controllerId: P0(en.t) }) === 1 && en.fire({ type: 'loyalty-activated', sourceId: w2.instanceId, definitionId: w2.definitionId, controllerId: P0(en.t) }) === 0);
  const ab = rig("Whenever you activate an ability of an artifact or creature that isn't a mana ability", { type: 'Creature — Human' });
  const art = mk(ab.t, 0, 'battlefield', SC('Rock', 'Artifact')), land = mk(ab.t, 0, 'battlefield', SC('Wastes', 'Land'));
  check('artifact ability: fires; land ability: no', ab.fire({ type: 'ability-activated', sourceId: art.instanceId, definitionId: art.definitionId, controllerId: P0(ab.t) }) === 1 && ab.fire({ type: 'ability-activated', sourceId: land.instanceId, definitionId: land.definitionId, controllerId: P0(ab.t) }) === 0);
}
{ // the real thing: a planeswalker's loyalty ability sends the event
  const t = base(); const cardsSeen = []; const life0 = t.P(0).life;
  const watcher = mk(t, 0, 'battlefield', SC('Watcher', 'Enchantment', 'Whenever you activate a loyalty ability, you gain 1 life.'));
  const pw = mk(t, 0, 'battlefield', SC('Test Walker', 'Legendary Planeswalker — Test', '+1: You gain 2 life.', {}));
  pw.counters = { loyalty: 3 }; t.game.cardDefinitions[pw.definitionId].loyalty = 3;
  try { t.game.phase = 'precombat-main'; t.game.activePlayerId = P0(t); const ab = parseActivatedAbilities(t.game.cardDefinitions[pw.definitionId])[0]; const r = t.ctl.dispatch({ type: 'activate', instanceId: pw.instanceId, abilityId: ab.id }, t.as(0)); if (!r.ok) cardsSeen.push(r.error); } catch (e) { cardsSeen.push(String(e.message).slice(0, 80)); }
  cardsSeen.push(JSON.stringify({ pend: (t.game.pendingTriggers || []).map(x => x.sourceName), stack: (t.game.stack || []).map(x => x.kind + ':' + (x.name || x.label)), life: t.P(0).life }));
  check('activating a real loyalty ability: the ability gains 2 and the watcher\'s trigger gains 1', t.P(0).life === life0 + 3 && watcher, cardsSeen.join(' | '));
}


section('damage dealt to you / enchanted player');
{
  const me = t => P0(t), op = t => P1(t);
  const dmg = (t, src, who, x = {}) => ({ type: 'damage-player', sourceId: src.instanceId, controllerId: src.controllerId || x.ctl, playerId: who, amount: 2, combat: false, ...x });
  const cmb = (t, src, who, x = {}) => ({ type: 'combat-damage-player', sourceId: src.instanceId, controllerId: x.ctl, playerId: who, amount: 2, ...x });
  const r = rig('Whenever one or more creatures deal combat damage to you', {});
  const a = bear(r.t, 1), b = bear(r.t, 1);
  check('two creatures hit me in one damage step: one trigger', r.fire(cmb(r.t, a, me(r.t), { ctl: op(r.t) })) + r.fire(cmb(r.t, b, me(r.t), { ctl: op(r.t) })) === 1);
  check('damage to the opponent: no', r.fire(cmb(r.t, a, op(r.t), { ctl: me(r.t) })) === 0);
  const r2 = rig('Whenever a source you control deals damage to you', {});
  const m2 = bear(r2.t, 0), o2 = bear(r2.t, 1);
  check('my own source hurts me: fires', r2.fire(dmg(r2.t, m2, me(r2.t), { ctl: me(r2.t) })) === 1);
  check('an opponent\'s source hurts me: no', r2.fire(dmg(r2.t, o2, me(r2.t), { ctl: op(r2.t) })) === 0);
  check('my source hurts the opponent: no', r2.fire(dmg(r2.t, m2, op(r2.t), { ctl: me(r2.t) })) === 0);
  const r3 = rig('Whenever a Human deals damage to you', {});
  const h = bear(r3.t, 1, '', 'Creature — Human'), nh = bear(r3.t, 1);
  check('a Human hurts me: fires; a Bear: no', r3.fire(dmg(r3.t, h, me(r3.t), { ctl: op(r3.t) })) === 1 && r3.fire(dmg(r3.t, nh, me(r3.t), { ctl: op(r3.t) })) === 0);
  const r4 = rig('Whenever a creature deals combat damage to enchanted player', { type: 'Enchantment — Aura Curse' });
  r4.src.attachedTo = P1(r4.t); const c4 = bear(r4.t, 0);
  check('Curse: creature hits the enchanted player: fires; hits me: no', r4.fire(cmb(r4.t, c4, op(r4.t), { ctl: me(r4.t) })) === 1 && r4.fire(cmb(r4.t, bear(r4.t, 1), me(r4.t), { ctl: op(r4.t) })) === 0);
  const r5 = rig('Whenever one or more Pirates you control deal damage to your opponents', {});
  const p5 = bear(r5.t, 0, '', 'Creature — Pirate'), q5 = bear(r5.t, 0, '', 'Creature — Pirate');
  check('two Pirates hit an opponent in one step: once; a Bear: no', r5.fire(cmb(r5.t, p5, op(r5.t), { ctl: me(r5.t) })) + r5.fire(cmb(r5.t, q5, op(r5.t), { ctl: me(r5.t) })) === 1 && r5.fire(cmb(r5.t, bear(r5.t, 0), op(r5.t), { ctl: me(r5.t) })) === 0);
}
section('more attack wordings');
{
  const r = rig('Whenever all non-Wall creatures you control attack', {});
  const a = bear(r.t, 0), b = bear(r.t, 0), w = bear(r.t, 0, '', 'Creature — Wall', { p: 0, t: 4 });
  check('one of two attacks: no', play(r, declare(r.t, P0(r.t), [{ card: a, def: P1(r.t) }])) === 0);
  check('both non-Walls attack (the Wall stays home): fires', play(r, declare(r.t, P0(r.t), [{ card: a, def: P1(r.t) }, { card: b, def: P1(r.t) }])) === 1);
}
{
  const r = rig('Whenever this creature and another creature attack different players', { type: 'Creature — Human' });
  const b = bear(r.t, 0), o = P1(r.t);
  check('same player: no', play(r, declare(r.t, P0(r.t), [{ card: r.src, def: o }, { card: b, def: o }])) === 0);
  check('different players: fires', play(r, declare(r.t, P0(r.t), [{ card: r.src, def: o }, { card: b, def: P0(r.t) }])) === 1);
}
{
  const r = rig('Whenever Sokka and at least one other creature attack'.replace('Sokka', 'Rig Card'), { type: 'Creature — Human' });
  const b = bear(r.t, 0), o = P1(r.t);
  check('alone: no', play(r, declare(r.t, P0(r.t), [{ card: r.src, def: o }])) === 0);
  check('with another creature: once', play(r, declare(r.t, P0(r.t), [{ card: r.src, def: o }, { card: b, def: o }])) === 1);
  check('the other creature alone: no', play(r, declare(r.t, P0(r.t), [{ card: b, def: o }])) === 0);
}
{
  const r = rig('Whenever Raph & Mikey attack', { type: 'Legendary Creature — Turtle', name: 'Raph & Mikey, Troublemakers' });
  check('plural self attack: fires for itself', r.fire({ type: 'attacks', sourceId: r.src.instanceId, controllerId: P0(r.t), defenderId: P1(r.t) }) === 1);
  const b = bear(r.t, 0);
  check('another creature attacking: no', r.fire({ type: 'attacks', sourceId: b.instanceId, controllerId: P0(r.t), defenderId: P1(r.t) }) === 0);
}
{
  const r = rig('When you attack with exactly two creatures', {});
  const a = bear(r.t, 0), b = bear(r.t, 0), c = bear(r.t, 0), o = P1(r.t);
  check('exactly two: fires; one: no; three: no',
    play(r, declare(r.t, P0(r.t), [{ card: a, def: o }, { card: b, def: o }])) === 1 && play(r, declare(r.t, P0(r.t), [{ card: a, def: o }])) === 0 && play(r, declare(r.t, P0(r.t), [{ card: a, def: o }, { card: b, def: o }, { card: c, def: o }])) === 0);
  const r2 = rig('Whenever a creature you control that entered this turn attacks', {});
  const fresh = bear(r2.t, 0), old = bear(r2.t, 0); fresh.enteredTurn = r2.t.game.turnNumber;
  const ev = c => ({ type: 'attacks', sourceId: c.instanceId, controllerId: P0(r2.t), defenderId: P1(r2.t) });
  check('entered this turn: fires; earlier: no', r2.fire(ev(fresh)) === 1 && r2.fire(ev(old)) === 0);
  const r3 = rig('Whenever a creature you control that\'s enchanted or equipped attacks', {});
  const eq = bear(r3.t, 0), plain = bear(r3.t, 0);
  const sword = mk(r3.t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment')); sword.attachedTo = eq.instanceId;
  const ev3 = c => ({ type: 'attacks', sourceId: c.instanceId, controllerId: P0(r3.t), defenderId: P1(r3.t) });
  check('equipped creature attacks: fires; plain: no', r3.fire(ev3(eq)) === 1 && r3.fire(ev3(plain)) === 0);
  const r4 = rig('Whenever an Insect, Leech, Slug, or Worm you control attacks', {});
  const w = bear(r4.t, 0, '', 'Creature — Worm');
  check('Oxford-comma subject types: a Worm attacks fires', r4.fire({ type: 'attacks', sourceId: w.instanceId, controllerId: P0(r4.t), defenderId: P1(r4.t) }) === 1);
}


section('play a card, cards leave a graveyard, cards put into exile');
{
  const r = rig('Whenever you play a card', {});
  check('I cast a spell: fires', r.fire({ type: 'spell-cast', controllerId: P0(r.t), sourceId: 's1', typeLine: 'Instant' }) === 1);
  check('I play a land: fires', r.fire({ type: 'enters-battlefield', sourceId: 'l1', controllerId: P0(r.t), typeLine: 'Basic Land — Forest', played: true }) === 1);
  check('a land enters without being played: no', r.fire({ type: 'enters-battlefield', sourceId: 'l2', controllerId: P0(r.t), typeLine: 'Basic Land — Forest' }) === 0);
  check('an opponent casts: no', r.fire({ type: 'spell-cast', controllerId: P1(r.t), sourceId: 's2', typeLine: 'Instant' }) === 0);
  const c = rig('When you play another land', { type: 'Land' });
  check('another land played fires; this land entering does not', c.fire({ type: 'enters-battlefield', sourceId: 'l9', controllerId: P0(c.t), typeLine: 'Land', played: true }) === 1 && c.fire({ type: 'enters-battlefield', sourceId: c.src.instanceId, controllerId: P0(c.t), typeLine: 'Land', played: true }) === 0);
}
{
  const r = rig('Whenever a creature card leaves your graveyard', {});
  const lg = (type, from = 'graveyard', ownerId) => ({ type: 'zone-change', sourceId: `g${uid++}`, from, to: 'battlefield', ownerId: ownerId || P0(r.t), typeLine: type });
  check('creature card leaves my graveyard: fires; instant: no; from my hand: no; the opponent\'s graveyard: no', r.fire(lg('Creature — Elf')) === 1 && r.fire(lg('Instant')) === 0 && r.fire(lg('Creature — Elf', 'hand')) === 0 && r.fire(lg('Creature — Elf', 'graveyard', P1(r.t))) === 0);
  const r2 = rig('Whenever an instant or sorcery card leaves your graveyard', {});
  check('instant or sorcery', r2.fire({ type: 'zone-change', sourceId: 'q1', from: 'graveyard', to: 'exile', ownerId: P0(r2.t), typeLine: 'Sorcery' }) === 1);
  const r3 = rig('Whenever one or more cards are put into exile from your graveyard', {});
  const ex = (from, owner) => ({ type: 'zone-change', sourceId: `x${uid++}`, from, to: 'exile', ownerId: owner, typeLine: 'Instant', resolutionId: 'res1' });
  check('two cards exiled from my graveyard in one action: one trigger', r3.fire(ex('graveyard', P0(r3.t))) + r3.fire(ex('graveyard', P0(r3.t))) === 1);
  check('from my hand: no', r3.fire(ex('hand', P0(r3.t))) === 0);
}


section('face a dilemma: modal spells and modal triggers');
{
  const r = rig('Whenever you face a dilemma', { type: 'Creature — Human' });
  const modal = mk(r.t, 0, 'hand', SC('Charm', 'Instant', 'Choose one —\n• You gain 2 life.\n• Draw a card.')), plain = mk(r.t, 0, 'hand', SC('Bolt', 'Instant', 'You gain 3 life.'));
  const cast = (c, who) => ({ type: 'spell-cast', controllerId: who, sourceId: c.instanceId, definitionId: c.definitionId, typeLine: 'Instant' });
  check('I cast a modal spell: fires', r.fire(cast(modal, P0(r.t))) === 1);
  check('a non-modal spell: no', r.fire(cast(plain, P0(r.t))) === 0);
  check('an opponent casts a modal spell: no', r.fire(cast(modal, P1(r.t))) === 0);
  check('a modal triggered ability I chose a mode for: fires', r.fire({ type: 'dilemma', controllerId: P0(r.t), sourceId: 'x' }) === 1 && r.fire({ type: 'dilemma', controllerId: P1(r.t), sourceId: 'x' }) === 0);
}


section('"When the fourth plan counter is put on this enchantment"');
{
  const r = rig('When the fourth plan counter is put on this enchantment', {});
  const add = (n, now) => ({ type: 'counter-added', targetId: r.src.instanceId, counter: 'plan', amount: n, oldValue: now - n, newValue: now });
  check('1st to 3rd counter: no', r.fire(add(1, 1)) === 0 && r.fire(add(1, 2)) === 0 && r.fire(add(1, 3)) === 0);
  check('the 4th counter: fires', r.fire(add(1, 4)) === 1);
  check('the 5th counter: no (once only)', r.fire(add(1, 5)) === 0);
  check('two counters at once taking it from 3 to 5: fires', r.fire(add(2, 5)) === 1);
  check('another counter kind: no', r.fire({ ...add(1, 4), counter: 'time' }) === 0);
  const r2 = rig('When the sixth plan counter is put on this enchantment', {});
  check('sixth: a jump from 4 to 6 fires', r2.fire({ type: 'counter-added', targetId: r2.src.instanceId, counter: 'plan', amount: 2, oldValue: 4, newValue: 6 }) === 1);
}


section('"Whenever you put one or more counters on a creature you don\'t control"');
{
  const r = rig("Whenever you put one or more counters on a creature you don't control", {});
  const mine = bear(r.t, 0), theirs = bear(r.t, 1);
  { const c = compileEffectText('Put a +1/+1 counter on target creature.', { sourceName: 'X' }); applyEffects(r.t.game, P0(r.t), c.effects, { sourceId: r.src.instanceId, [c.requirements[0].bind]: theirs.instanceId, onEvent: e => queueTriggers(r.t.game, e) }); }
  check('real effect: my ability puts a counter on their creature: the trigger is queued once', (r.t.game.pendingTriggers || []).filter(x => x.sourceId === r.src.instanceId).length === 1);
  const ev = (target, by) => ({ type: 'counter-added', targetId: target.instanceId, controllerId: target.controllerId, sourceControllerId: by, counter: 'oil', amount: 1 });
  check('my counter on their creature: fires', r.fire(ev(theirs, P0(r.t))) === 1);
  check('my counter on my own creature: no', r.fire(ev(mine, P0(r.t))) === 0);
  check('their counter on their creature: no', r.fire(ev(theirs, P1(r.t))) === 0);
  const n = rig('Whenever you put one or more -1/-1 counters on a creature', {});
  const t1 = bear(n.t, 1);
  check('-1/-1 counters I put: fires; the opponent\'s: no', n.fire({ type: 'counter-added', targetId: t1.instanceId, controllerId: P1(n.t), sourceControllerId: P0(n.t), counter: '-1/-1', amount: 2 }) === 1 && n.fire({ type: 'counter-added', targetId: t1.instanceId, controllerId: P1(n.t), sourceControllerId: P1(n.t), counter: '-1/-1', amount: 2 }) === 0);
}


section('equipped / enchanted creature blocks or becomes blocked');
{
  const r = rig('Whenever equipped creature blocks or becomes blocked by a creature', { type: 'Artifact — Equipment' });
  const host = bear(r.t, 0), atk = bear(r.t, 1), blk = bear(r.t, 1);
  r.src.attachedTo = host.instanceId;
  const blocks = (blocker, attacker, x = {}) => ({ type: 'blocks', blockerId: blocker.instanceId, attackerId: attacker.instanceId, sourceId: blocker.instanceId, controllerId: blocker.controllerId, ...x });
  check('it blocks: fires', r.fire(blocks(host, atk)) === 1);
  check('it becomes blocked: fires', r.fire(blocks(blk, host)) === 1);
  check('two other creatures block each other: no', r.fire(blocks(blk, atk)) === 0);
  const r2 = rig('Whenever enchanted creature blocks or becomes blocked', { type: 'Enchantment — Aura' });
  const h2 = bear(r2.t, 0), a2 = bear(r2.t, 1), b2 = bear(r2.t, 1), b3 = bear(r2.t, 1);
  r2.src.attachedTo = h2.instanceId;
  check('becomes blocked by two creatures: once', r2.fire(blocks(b2, h2)) + r2.fire(blocks(b3, h2, { attackerAgain: true })) === 1);
  const r3 = rig('Whenever equipped creature blocks or becomes blocked by a Vampire', { type: 'Artifact — Equipment' });
  const h3 = bear(r3.t, 0), v = bear(r3.t, 1, '', 'Creature — Vampire'), o = bear(r3.t, 1);
  r3.src.attachedTo = h3.instanceId;
  check('by a Vampire: fires; by a Bear: no', r3.fire(blocks(v, h3)) === 1 && r3.fire(blocks(o, h3)) === 0);
  const r4 = rig('Whenever Bebop & Rocksteady attack or block', { type: 'Legendary Creature — Mutant', name: 'Bebop & Rocksteady' });
  check('attack or block: blocking fires', r4.fire({ type: 'blocks', blockerId: r4.src.instanceId, attackerId: 'z', sourceId: r4.src.instanceId, controllerId: P0(r4.t) }) === 1 && r4.fire({ type: 'attacks', sourceId: r4.src.instanceId, controllerId: P0(r4.t), defenderId: P1(r4.t) }) === 1);
}


section('face-down creatures');
{
  const r = rig('Whenever a face-down creature you control enters', {});
  const fd = bear(r.t, 0), up = bear(r.t, 0); fd.faceDownKind = 'manifest';
  const ent = c => ({ type: 'enters-battlefield', sourceId: c.instanceId, controllerId: P0(r.t), typeLine: 'Creature' });
  check('a face-down creature enters: fires; a face-up one: no', r.fire(ent(fd)) === 1 && r.fire(ent(up)) === 0);
}


section('becomes attached / unattached (real attach effect)');
{
  const t = base();
  const eq = mk(t, 0, 'battlefield', SC('Blade', 'Artifact — Equipment', 'Whenever this Equipment becomes attached to a creature, you gain 1 life.\nWhenever this Equipment becomes unattached from a permanent, you gain 10 life.'));
  const a = bear(t, 0), b = bear(t, 0);
  const att = id => applyEffects(t.game, P0(t), [{ kind: 'attach', equipmentId: eq.instanceId, creatureId: id }], { sourceId: eq.instanceId, onEvent: e => queueTriggers(t.game, e) });
  const pending = () => (t.game.pendingTriggers || []).filter(x => x.sourceId === eq.instanceId).map(x => x.abilityText || x.effectText || '');
  att(a.instanceId);
  check('first equip: only the attached trigger', pending().length === 1 && /attached/.test(pending()[0]), JSON.stringify(pending()));
  t.game.pendingTriggers = [];
  att(a.instanceId);
  check('equipping the same creature again: nothing', pending().length === 0);
  att(b.instanceId);
  check('moving it to another creature: unattached from the first and attached to the second', pending().length === 2, JSON.stringify(pending()));
}
{
  const r = rig('Whenever an Aura becomes attached to this creature', { type: 'Creature — Dragon' });
  const aura = mk(r.t, 0, 'battlefield', SC('Pacifism', 'Enchantment — Aura')), eq = mk(r.t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment'));
  check('an Aura attached to it: fires; an Equipment: no; an Aura attached to another creature: no',
    r.fire({ type: 'attached', sourceId: aura.instanceId, hostId: r.src.instanceId, controllerId: P0(r.t) }) === 1 && r.fire({ type: 'attached', sourceId: eq.instanceId, hostId: r.src.instanceId, controllerId: P0(r.t) }) === 0 && r.fire({ type: 'attached', sourceId: aura.instanceId, hostId: 'else', controllerId: P0(r.t) }) === 0);
  const r2 = rig('When enchanted artifact is put into a graveyard', { type: 'Enchantment — Aura' });
  const art = mk(r2.t, 0, 'battlefield', SC('Rock', 'Artifact')); r2.src.attachedTo = art.instanceId;
  check('the enchanted artifact goes to the graveyard: fires; is exiled: no', r2.fire({ type: 'leaves-battlefield', sourceId: art.instanceId, destination: 'graveyard', typeLine: 'Artifact', controllerId: P0(r2.t) }) === 1 && r2.fire({ type: 'leaves-battlefield', sourceId: art.instanceId, destination: 'exile', typeLine: 'Artifact', controllerId: P0(r2.t) }) === 0);
}


section('Curses: enchanted player casts / draws / controls');
{
  const r = rig('Whenever enchanted player casts a noncreature spell', { type: 'Enchantment — Aura Curse' });
  r.src.attachedTo = P1(r.t);
  const cast = (who, typeLine) => ({ type: 'spell-cast', controllerId: who, sourceId: `s${uid++}`, typeLine });
  check('enchanted player casts an instant: fires; a creature: no; I cast an instant: no', r.fire(cast(P1(r.t), 'Instant')) === 1 && r.fire(cast(P1(r.t), 'Creature — Elf')) === 0 && r.fire(cast(P0(r.t), 'Instant')) === 0);
  const d = rig('Whenever enchanted player draws a card', { type: 'Enchantment — Aura Curse' });
  d.src.attachedTo = P1(d.t);
  check('enchanted player draws: fires; I draw: no', d.fire({ type: 'draw', playerId: P1(d.t) }) === 1 && d.fire({ type: 'draw', playerId: P0(d.t) }) === 0);
  const e = rig('Whenever a nontoken creature enchanted player controls dies', { type: 'Enchantment — Aura Curse' });
  e.src.attachedTo = P1(e.t);
  const dies = (ctl, token) => ({ type: 'dies', sourceId: `d${uid++}`, controllerId: ctl, typeLine: 'Creature — Elf', token });
  check('their nontoken creature dies: fires; a token: no; mine: no', e.fire(dies(P1(e.t), false)) === 1 && e.fire(dies(P1(e.t), true)) === 0 && e.fire(dies(P0(e.t), false)) === 0);
  const s = rig('Whenever an opponent scries, surveils, or searches their library', {});
  check('opponent scries / searches: fires; I scry: no', s.fire({ type: 'scry', playerId: P1(s.t) }) === 1 && s.fire({ type: 'library-searched', playerId: P1(s.t) }) === 1 && s.fire({ type: 'scry', playerId: P0(s.t) }) === 0);
}


section('whole-declaration wordings, once each; no double triggers with the older readers');
{
  const r = rig('Whenever a player attacks with five or more creatures', {});
  const cs = Array.from({ length: 5 }, () => bear(r.t, 1));
  check('five attackers: once (the older "attackers-declared" and the new "attacked-player" events together)', play(r, declare(r.t, P1(r.t), cs.map(card => ({ card, def: P0(r.t) })))) === 1);
  check('four attackers: none', play(r, declare(r.t, P1(r.t), cs.slice(0, 4).map(card => ({ card, def: P0(r.t) })))) === 0);
  const o = rig('Whenever an opponent attacks you with two or more creatures', {});
  const two = Array.from({ length: 2 }, () => bear(o.t, 1));
  check('"attacks you with two or more creatures": exactly one trigger per declaration', play(o, declare(o.t, P1(o.t), two.map(card => ({ card, def: P0(o.t) })))) === 1);
  const q = rig('Whenever an opponent attacks', {});
  check('"an opponent attacks": once per declaration, not for my own attack', play(q, declare(q.t, P1(q.t), two.map(card => ({ card, def: P0(q.t) })))) === 1 && play(q, declare(q.t, P0(q.t), [{ card: bear(q.t, 0), def: P1(q.t) }])) === 0);
}


section('creatures with counters deal combat damage to a player');
{
  const r = rig('Whenever one or more creatures you control with +1/+1 counters on them deal combat damage to a player', {});
  const a = bear(r.t, 0), b = bear(r.t, 0), c = bear(r.t, 0); a.counters = { '+1/+1': 1 }; b.counters = { '+1/+1': 2 };
  const hit = x => ({ type: 'combat-damage-player', sourceId: x.instanceId, controllerId: P0(r.t), playerId: P1(r.t), amount: 3 });
  check('two creatures with +1/+1 counters in one step: once', r.fire(hit(a)) + r.fire(hit(b)) === 1);
  check('a creature with no counters: no', r.fire(hit(c)) === 0);
  const r2 = rig('Whenever one or more creatures you control with counters on them deal combat damage to a player', {});
  const d = bear(r2.t, 0); d.counters = { shield: 1 };
  check('any kind of counter counts', r2.fire({ type: 'combat-damage-player', sourceId: d.instanceId, controllerId: P0(r2.t), playerId: P1(r2.t), amount: 1 }) === 1);
}


section('a card put into your graveyard from your library triggers itself');
{
  const t = base();
  const n = mk(t, 0, 'library', SC('Narco', 'Creature — Fish', 'When this card is put into your graveyard from your library, you gain 3 life.', { p: 1, t: 1 }));
  const L = t.P(0).deck.remainingLibrary; L.splice(L.indexOf(n), 1); L.unshift(n);
  const life0 = t.P(0).life;
  applyEffects(t.game, P0(t), compileEffectText('Mill one card.', { sourceName: 'X' }).effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  check('milled: its own trigger is queued (once)', (t.game.pendingTriggers || []).filter(x => x.sourceId === n.instanceId).length === 1);
  const t2 = base(); const d = mk(t2, 0, 'graveyard', SC('Narco2', 'Creature — Fish', 'When this card is put into your graveyard from your library, you gain 3 life.', { p: 1, t: 1 }));
  queueTriggers(t2.game, { type: 'dies', sourceId: d.instanceId, controllerId: P0(t2), typeLine: 'Creature — Fish' });
  check('put into the graveyard from the battlefield: not triggered', (t2.game.pendingTriggers || []).filter(x => x.sourceId === d.instanceId).length === 0);
}


section('Oxford-comma subjects ("a Frog, Rabbit, Raccoon, or Squirrel you control")');
{
  const r = rig('Whenever another Frog, Rabbit, Raccoon, or Squirrel you control enters', { type: 'Creature — Frog' });
  const ent = (c, ctl) => ({ type: 'enters-battlefield', sourceId: c.instanceId, controllerId: ctl, typeLine: 'Creature — Squirrel' });
  const sq = bear(r.t, 0, '', 'Creature — Squirrel'), sq2 = bear(r.t, 1, '', 'Creature — Squirrel'), bearC = bear(r.t, 0);
  check('my Squirrel enters: fires; an opponent\'s: no; a Bear: no', r.fire(ent(sq, P0(r.t))) === 1 && r.fire(ent(sq2, P1(r.t))) === 0 && r.fire({ ...ent(bearC, P0(r.t)), typeLine: 'Creature — Bear' }) === 0);
}

//@@TESTS@@
done();
