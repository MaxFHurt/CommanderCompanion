// Phase 14 batch 64 (agent A): Wither and Bloom / Gollum's Bite / Geistblast and more.   node tests/node/b293.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { triggerBindings } from '../../src/game/ops.js';
import { definitionFor } from '../../src/engine/effects.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b190-def-${++uid}`;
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
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const hand = t => t.P(0).deck.hand.length;


// ---- real-game helpers (as tests/node/b129.mjs) ----
import { parseActivatedAbilities } from '../../src/engine/rules.js';
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; };
function settle(t) {
  for (let guard = 0; guard < 40; guard++) {
    t.passAll();
    const d = t.decision();
    if (!d) break;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: auto(d) }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
}
function setup() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
function activate(t, card, index = 0, extra = {}) {
  const ab = parseActivatedAbilities(t.game.cardDefinitions[card.definitionId]).filter(a => !a.manaAbility)[index];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: card.instanceId, abilityId: ab.id, ...extra }, t.as(0));
  if (!r.ok) throw new Error(`activate: ${r.error}`);
  settle(t);
}
const gy = (t, i) => t.P(i).deck.graveyard, bf = (t, i) => t.P(i).deck.battlefield, life = (t, i) => t.P(i).life, ex = (t, i) => t.P(i).deck.exile || [];
const rt = (t, text, name) => { const r = comp(text, name); check(`compiles: ${text.slice(0, 70)}`, r.supported && !r.unsupported.length, JSON.stringify(r.unsupported)); return r; };

section('Wither and Bloom / Gollum\'s Bite / Geistblast: the spell stops before its graveyard ability');
{
  const wab = 'Target creature gets -3/-3 until end of turn.\n{1}{B}, Exile this card from your graveyard: Put a +1/+1 counter on target creature you control. Activate only as a sorcery.';
  const r = rt(null, wab, 'Wither and Bloom');
  check('spell: one pump, no counter', r.effects.length === 1 && r.effects[0].kind === 'pump' && r.requirements.length === 1, JSON.stringify(r.effects));
  const gb = rt(null, 'Target creature gets -2/-2 until end of turn.\n{3}{B}, Exile this card from your graveyard: The Ring tempts you.', "Gollum's Bite");
  check("Gollum's Bite: one pump", gb.effects.length === 1 && gb.effects[0].kind === 'pump');
  const gs = rt(null, 'Geistblast deals 2 damage to any target.\n{2}{U}, Exile this card from your graveyard: Copy target instant or sorcery spell you control. You may choose new targets for the copy. Activate only as a sorcery.', 'Geistblast');
  check('Geistblast: only the damage', gs.effects.length === 1 && gs.effects[0].kind === 'damage');
  // not the Hammer-of-Bogardan wording, a front sentence missing, or a back that does not read: stays by hand
  check('a back line that does not read stays by hand', !comp('Target creature gets -3/-3 until end of turn.\n{1}{B}, Exile this card from your graveyard: Frobnicate the wibble.').supported);
  // real game: the graveyard ability from the graveyard
  const t = setup();
  const card = mk(t, 0, 'graveyard', SC('Wither and Bloom', 'Instant', wab, { colors: ['B'] }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const abs = parseActivatedAbilities(t.game.cardDefinitions[card.definitionId]);
  check('the graveyard ability is its own ability', abs.length === 1 && /Exile this card from your graveyard/.test(abs[0].cost), JSON.stringify(abs.map(a => a.cost)));
}

import { advanceTurn } from '../../src/engine/phase.js';
import { costChanges } from '../../src/game/casting.js';
import { gatherB174A } from '../../src/engine/effects-b174A.js';
const typeOf = c => c;

section('Ray of Command: control returns at end of turn, and the creature is tapped then');
{
  const txt = 'Untap target creature an opponent controls and gain control of it until end of turn. That creature gains haste until end of turn. When you lose control of the creature, tap it.';
  const r = rt(null, txt, 'Ray of Command');
  check('reads: untap, control, haste, tap-on-revert; one target', r.effects.length === 4 && r.effects[3].kind === 'b174A-tap-on-revert' && r.requirements.length === 1, JSON.stringify(r.effects));
  const t = base();
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); bear.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: bear.instanceId });
  check('I control it, untapped', bf(t, 0).includes(bear) && !bear.tapped, `ctrl ${bear.controllerId}`);
  check('it has haste', hasKeyword(bear, t.game.cardDefinitions[bear.definitionId], 'haste', t.game) || (bear.temporaryEffects || []).some(e => /haste/.test(JSON.stringify(e))));
  advanceTurn(t.game);
  check('end of turn: it is back with its owner and TAPPED', bf(t, 1).includes(bear) && !bf(t, 0).includes(bear) && bear.tapped === true, `tapped ${bear.tapped}`);
  // a plain "gain control until end of turn" (no tap line) still comes back untapped
  const t2 = base();
  const b2 = mk(t2, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t2, 'Gain control of target creature until end of turn.', { target0: b2.instanceId });
  advanceTurn(t2.game);
  check('no tap line: not tapped when it returns', bf(t2, 1).includes(b2) && !b2.tapped);
  check('other wording stays by hand', !comp('Untap target creature an opponent controls and gain control of it until end of turn. When you lose control of the creature, sacrifice it.').supported);
}

section('Faces of the Past: tap or untap the creatures that share a type with the one that died');
{
  const txt = 'Tap all untapped creatures that share a creature type with it or untap all tapped creatures that share a creature type with it.';
  const r = rt(null, txt, 'Faces of the Past');
  check('reads with a tap-or-untap question', r.effects[0].kind === 'b174A-faces' && r.requirements[0].kind === 'b174A-tap-or-untap');
  const setupF = () => {
    const t = base();
    const dead = mk(t, 0, 'graveyard', SC('Dead Elf', 'Creature — Elf Warrior', '', { p: 1, t: 1 }));
    const elfA = mk(t, 0, 'battlefield', SC('Elf A', 'Creature — Elf Druid', '', { p: 1, t: 1 }));
    const elfB = mk(t, 1, 'battlefield', SC('Elf B', 'Creature — Elf', '', { p: 1, t: 1 })); elfB.tapped = true;
    const wolf = mk(t, 1, 'battlefield', SC('Wolf', 'Creature — Wolf', '', { p: 1, t: 1 }));
    const shift = mk(t, 1, 'battlefield', SC('Shifter', 'Creature — Shapeshifter', 'Changeling', { p: 1, t: 1, keywords: ['Changeling'] }));
    const land = mk(t, 1, 'battlefield', SC('Lair', 'Land'));
    return { t, dead, elfA, elfB, wolf, shift, land };
  };
  { const { t, dead, elfA, elfB, wolf, shift } = setupF();
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: dead.instanceId, facesB174A: 'tap' });
    check('tap: untapped Elf and the Changeling tap; tapped Elf stays; Wolf untouched', elfA.tapped && elfB.tapped && shift.tapped && !wolf.tapped, JSON.stringify([elfA.tapped, elfB.tapped, wolf.tapped, shift.tapped])); }
  { const { t, dead, elfA, elfB, wolf, shift } = setupF(); wolf.tapped = true; shift.tapped = true;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: dead.instanceId, facesB174A: 'untap' });
    check('untap: the tapped Elf and Changeling untap; the tapped Wolf stays tapped', !elfB.tapped && !shift.tapped && wolf.tapped && !elfA.tapped); }
  { const { t, elfA, elfB } = setupF(); const defId = t.game.cardDefinitions[elfA.definitionId].definitionId;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: 'gone-token', eventDefinitionIdB161B: defId, facesB174A: 'tap' });
    check('a token that died (not findable) still counts by its last definition', elfA.tapped); }
  { // the question
    const asked = []; const b = {};
    gatherB174A(null, { sourceName: 'Faces of the Past' }, r.requirements[0], b, (key, f) => { const d = f(); asked.push(d); return 'untap'; }, 'k', 'T', {}, {});
    check('the controller is asked tap/untap: answer untap is kept', b.facesB174A === 'untap' && asked[0].options.length === 2); }
  { // the real trigger: a creature dies
    const { t, dead } = setupF();
    const face = mk(t, 0, 'battlefield', SC('Faces of the Past', 'Enchantment', 'Whenever a creature dies, ' + txt));
    const rows = collectTriggers(t.game, { type: 'dies', sourceId: dead.instanceId, controllerId: t.P(0).playerId, definitionId: dead.definitionId, ownerId: t.P(0).playerId });
    check('a trigger on "a creature dies" is found for the enchantment', rows.some(x => x.sourceId === face.instanceId || x.card?.instanceId === face.instanceId), JSON.stringify(rows.map(x => x.sourceId)));
  }
}

section('Kaima, the Fractured Calm: goad creatures enchanted by my Auras, a counter for each');
{
  const txt = "Goad each creature your opponents control that's enchanted by an Aura you control. Put a +1/+1 counter on Kaima for each creature goaded this way.";
  const r = rt(null, txt, 'Kaima, the Fractured Calm');
  check('reads: goad then counters', r.effects.length === 2 && r.effects[0].kind === 'b174A-goad-enchanted' && r.effects[1].kind === 'counter' && r.effects[1].bind === 'sourceId', JSON.stringify(r.effects));
  check('a different subject name stays by hand', !compileEffectText(txt, { sourceName: 'Someone Else' }).supported);
  const t = base();
  const kaima = mk(t, 0, 'battlefield', SC('Kaima, the Fractured Calm', 'Legendary Creature — Spirit', '', { p: 3, t: 3 }));
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 }));
  const o1 = mk(t, 1, 'battlefield', SC('Opp 1', 'Creature — Bear', '', { p: 1, t: 1 }));
  const o2 = mk(t, 1, 'battlefield', SC('Opp 2', 'Creature — Bear', '', { p: 1, t: 1 }));
  const o3 = mk(t, 1, 'battlefield', SC('Opp 3', 'Creature — Bear', '', { p: 1, t: 1 }));
  const aura1 = mk(t, 0, 'battlefield', SC('Pacifism', 'Enchantment — Aura', 'Enchant creature')); aura1.attachedTo = o1.instanceId;
  const aura1b = mk(t, 0, 'battlefield', SC('Second Aura', 'Enchantment — Aura', 'Enchant creature')); aura1b.attachedTo = o1.instanceId;   // two Auras on one creature: still one creature
  const aura3 = mk(t, 1, 'battlefield', SC('Their Aura', 'Enchantment — Aura', 'Enchant creature')); aura3.attachedTo = o3.instanceId;   // THEIR Aura on their creature: not mine
  const aura4 = mk(t, 0, 'battlefield', SC('Boon', 'Enchantment — Aura', 'Enchant creature')); aura4.attachedTo = mine.instanceId;   // my Aura on my creature: not an opponent's creature
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: kaima.instanceId });
  const goaded = c => (c.temporaryEffects || []).filter(e => e.kind === 'goad').length;
  check('only the opponent creature with my Aura is goaded (once)', goaded(o1) === 1 && goaded(o2) === 0 && goaded(o3) === 0 && goaded(mine) === 0, JSON.stringify([o1, o2, o3, mine].map(goaded)));
  check('Kaima gets exactly one counter', Number(kaima.counters?.['+1/+1'] || 0) === 1, JSON.stringify(kaima.counters));
  const t2 = base(); const k2 = mk(t2, 0, 'battlefield', SC('Kaima, the Fractured Calm', 'Legendary Creature — Spirit', '', { p: 3, t: 3 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: k2.instanceId });
  check('no enchanted creature: no counter', Number(k2.counters?.['+1/+1'] || 0) === 0);
}

section('Angrath, Minotaur Pirate: destroy, then damage equal to their total power AFTER the destroy');
{
  const txt = 'Destroy all creatures target opponent controls. Angrath deals damage to that player equal to their total power.';
  const r = rt(null, txt, 'Angrath, Minotaur Pirate');
  const t = base(); t.P(1).life = 40;
  const a = mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 }));
  const b = mk(t, 1, 'battlefield', SC('Sturdy', 'Creature — Golem', 'Indestructible', { p: 3, t: 3, keywords: ['Indestructible'] }));
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 4, t: 4 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId });
  check('the destroyed creature is gone, the indestructible one and my creature stay', !bf(t, 1).includes(a) && bf(t, 1).includes(b) && bf(t, 0).includes(mine), JSON.stringify(bf(t, 1).map(c => c.instanceId)));
  check('damage = power of what is left (3), not 8 and not my creatures', life(t, 1) === 37, `life ${life(t, 1)}`);
  const t2 = base(); t2.P(1).life = 40; mk(t2, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, player0: t2.P(1).playerId });
  check('everything destroyed: no damage', life(t2, 1) === 40, `life ${life(t2, 1)}`);
}

section('Deem Inferior: the OWNER puts it second from the top or on the bottom');
{
  const txt = 'The owner of target nonland permanent puts it into their library second from the top or on the bottom.';
  const r = rt(null, txt, 'Deem Inferior');
  check('target + owner question', r.effects[0].kind === 'b174A-owner-second' && r.requirements.length === 2 && r.requirements[1].kind === 'b174A-second-or-bottom', JSON.stringify(r.requirements));
  for (const [choice, idx] of [['second', 1], ['bottom', -1]]) {
    const t = base();
    const stolen = mk(t, 1, 'battlefield', SC('Rock', 'Artifact', ''));
    stolen.controllerId = t.P(0).playerId; t.P(1).deck.battlefield.splice(t.P(1).deck.battlefield.indexOf(stolen), 1); t.P(0).deck.battlefield.push(stolen);   // I control it, they own it
    const l1 = t.P(1).deck.remainingLibrary, l0 = t.P(0).deck.remainingLibrary, n0 = l0.length, n1 = l1.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: stolen.instanceId, sbB174A: choice });
    const i = l1.findIndex(c => c.instanceId === stolen.instanceId);
    check(`${choice}: it is in its OWNER's library at ${choice === 'second' ? 'position 2' : 'the bottom'}`, l1.length === n1 + 1 && l0.length === n0 && (choice === 'second' ? i === 1 : i === l1.length - 1), `index ${i} of ${l1.length}`);
  }
  { const asked = []; const t = base(); const rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact', '')); const b = { target0: rock.instanceId };
    gatherB174A(t.game, { sourceName: 'Deem Inferior' }, r.requirements[1], b, (key, f) => { const d = f(); asked.push(d); return 'second'; }, 'k', 'T', {}, {});
    check("the owner (player 2) is the one asked", asked[0].playerId === t.P(1).playerId && b.sbB174A === 'second', JSON.stringify(asked[0].playerId)); }
  { const t = base(); const def = { oracleText: "This spell costs {1} less to cast for each card you've drawn this turn.\nThe owner of target nonland permanent puts it into their library second from the top or on the bottom.", manaCost: '{3}{U}', typeLine: 'Sorcery', name: 'Deem Inferior' };
    t.P(0).counters.cardsDrawnThisTurn = 2; t.P(0).deck.battlefield.push(mk(t, 0, 'battlefield', SC('Extra', 'Artifact')));
    const d = costChanges(t.game, t.P(0), def, null); const delta = d?.delta ?? d;
    check('cost: {1} less for each card drawn this turn (2), not for permanents', delta === -2, JSON.stringify(d)); }
}


import { landsDontUntapB174A } from '../../src/engine/effects-b174A.js';
section('Rising Waters / Hokori: lands stay tapped through the untap step; that player untaps one land in their upkeep');
{
  const txt = 'That player untaps a land they control.';
  const r = rt(null, txt, 'Rising Waters');
  check('reads, asked of the event player', r.effects[0].kind === 'b174A-untap-land' && r.requirements[0].kind === 'b174A-pick-land' && r.requirements[0].playerBind === 'eventPlayer');
  const RW = 'Lands don\'t untap during their controllers\' untap steps.\nAt the beginning of each player\'s upkeep, that player untaps a land they control.';
  const t = setup();
  const rw = mk(t, 0, 'battlefield', SC('Rising Waters', 'Enchantment', RW));
  const lands = [0, 1, 2].map(() => t.give(1, 'Forest', 'battlefield')); for (const l of lands) l.tapped = true;
  const rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')); rock.tapped = true;   // not a land: it untaps normally
  const mine = bf(t, 0).filter(c => /Forest/.test(t.game.cardDefinitions[c.definitionId]?.name || '')); for (const l of mine) l.tapped = true;
  t.end(0);
  settle(t);
  check('it is their turn', t.game.players.findIndex(p => p.playerId === t.game.activePlayerId) === 1);
  check('their tapped artifact untapped in the untap step', !rock.tapped);
  const untapped = lands.filter(l => !l.tapped).length;
  check('of their 3 tapped lands exactly one untapped (the upkeep trigger), the rest stayed tapped', untapped === 1, `untapped ${untapped}`);
  check('my own lands stayed tapped too (not their untap step)', mine.every(l => l.tapped));
  // the static, by itself
  const def = c => t.game.cardDefinitions[c.definitionId];
  check('Rising Waters holds a land and not an artifact', landsDontUntapB174A(t.game, lands[0], def(lands[0])) && !landsDontUntapB174A(t.game, rock, def(rock)));
  const t2 = base(); const isl = mk(t2, 0, 'battlefield', SC('Isle', 'Basic Land — Island')), mtn = mk(t2, 0, 'battlefield', SC('Peak', 'Basic Land — Mountain')), nb = mk(t2, 0, 'battlefield', SC('Strip', 'Land'));
  const d2 = c => t2.game.cardDefinitions[c.definitionId];
  mk(t2, 1, 'battlefield', SC('Choke', 'Enchantment', "Islands don't untap during their controllers' untap steps."));
  check('Choke: only Islands', landsDontUntapB174A(t2.game, isl, d2(isl)) && !landsDontUntapB174A(t2.game, mtn, d2(mtn)) && !landsDontUntapB174A(t2.game, nb, d2(nb)));
  const t3 = base(); const isl3 = mk(t3, 0, 'battlefield', SC('Isle', 'Basic Land — Island')), nb3 = mk(t3, 0, 'battlefield', SC('Strip', 'Land'));
  mk(t3, 1, 'battlefield', SC('Back to Basics', 'Enchantment', "Nonbasic lands don't untap during their controllers' untap steps."));
  check('Back to Basics: only nonbasic lands', !landsDontUntapB174A(t3.game, isl3, t3.game.cardDefinitions[isl3.definitionId]) && landsDontUntapB174A(t3.game, nb3, t3.game.cardDefinitions[nb3.definitionId]));
  { const t4 = base(); const l = mk(t4, 0, 'battlefield', SC('Strip', 'Land')); check('no such permanent: lands untap normally', !landsDontUntapB174A(t4.game, l, t4.game.cardDefinitions[l.definitionId])); }
  { // no tapped land: nothing happens
    const t5 = base(); const asked = []; const b = { eventPlayer: t5.P(1).playerId };
    gatherB174A(t5.game, { sourceName: 'Rising Waters' }, r.requirements[0], b, () => { asked.push(1); return null; }, 'k', 'T', {}, {});
    check('no tapped land: no question and no untap', b.landB174A === null && !asked.length);
    const l1 = mk(t5, 1, 'battlefield', SC('Strip', 'Land')); l1.tapped = true; const l2 = mk(t5, 1, 'battlefield', SC('Strip2', 'Land')); l2.tapped = true;
    const pickAsked = []; gatherB174A(t5.game, { sourceName: 'Rising Waters' }, r.requirements[0], b, (key, f) => { const d = f(); pickAsked.push(d); return l2.instanceId; }, 'k', 'T', {}, { cardOption: (g, c) => ({ id: c.instanceId, label: 'x' }) });
    check('two tapped lands: THEY are asked which', pickAsked.length === 1 && pickAsked[0].playerId === t5.P(1).playerId && b.landB174A === l2.instanceId);
    applyEffects(t5.game, t5.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t5.P(1).playerId, landB174A: l2.instanceId });
    check('that land untaps, the other stays tapped', !l2.tapped && l1.tapped);
  }
}


import { activationReduction } from '../../src/engine/rules.js';
section('Steamcore Scholar / Thirst for Discovery / Arm-Mounted Anchor: discard two unless you discard a special card');
{
  const scholar = 'Draw two cards. Then discard two cards unless you discard an instant or sorcery card or a creature card with flying.';
  const r = rt(null, scholar, 'Steamcore Scholar');
  check('reads as draw + the discard-unless answer', r.effects[0].kind === 'draw' && r.effects[1].kind === 'b158A-discard-unless' && r.requirements[0].kind === 'b174A-discard-unless', JSON.stringify(r.requirements));
  check('thirst for discovery: basic land', comp('Draw three cards. Then discard two cards unless you discard a basic land card.').supported);
  check('a Pirate card', comp('Draw two cards. Then discard two cards unless you discard a Pirate card.').supported);
  check('an unknown type word stays by hand', !comp('Draw two cards. Then discard two cards unless you discard a Frobnicator card.').supported);
  check('"or" with a type that is not allowed stays by hand', !comp('Draw two cards. Then discard two cards unless you discard an instant or sorcery card or a Frobnicator card.').supported);
  // the question, offered the cards about to be drawn
  const t = base();
  const flyer = SC('Sky Bear', 'Creature — Bear', 'Flying', { p: 1, t: 1, keywords: ['Flying'] }), plain = SC('Ground Bear', 'Creature — Bear', '', { p: 1, t: 1 }), bolt = SC('Bolt', 'Instant', '');
  top(t, 0, [flyer, plain]);
  const inHand = mk(t, 0, 'hand', bolt);
  const asked = [];
  const mkUtil = { defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c, o, sub) => ({ id: c.instanceId, label: g.cardDefinitions[c.definitionId].name, sub }) };
  const askAs = answer => (key, f) => { const d = f(); asked.push(d); return answer(d); };
  const b1 = { sourceId: null };
  gatherB174A(t.game, { sourceName: 'Steamcore Scholar', player: t.P(0) }, r.requirements[0], b1, askAs(d => d.options.find(o => o.sub?.startsWith('Discard only'))?.id), 'k', 'T', {}, mkUtil);
  const offered = asked[0].options.filter(o => o.sub?.startsWith('Discard only')).map(o => o.label);
  check('offers the instant in hand and the flyer about to be drawn, NOT the plain creature', offered.length === 2 && offered.includes('Bolt') && offered.includes('Sky Bear') && !offered.includes('Ground Bear'), JSON.stringify(offered));
  check('choosing one special card is the whole discard', b1.b174Adu.length === 1);
  // applying: the drawn card is discarded, the rest is kept
  const t2 = base(); top(t2, 0, [flyer, plain]); const lib = t2.P(0).deck.remainingLibrary; const flyId = lib[0].instanceId;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, b174Adu: [flyId] });
  check('drew two, discarded only the flyer', hand(t2) === 1 && t2.P(0).deck.graveyard.some(c => c.instanceId === flyId), `hand ${hand(t2)}`);
  const t3 = base(); top(t3, 0, [flyer, plain]); const ids = t3.P(0).deck.remainingLibrary.slice(0, 2).map(c => c.instanceId);
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, b174Adu: ids });
  check('the discard-two answer discards both', hand(t3) === 0 && t3.P(0).deck.graveyard.length === 2);
  // no special card: only the two-card choice
  const t4 = base(); mk(t4, 0, 'hand', SC('Spare', 'Land')); top(t4, 0, [plain, SC('Other Bear', 'Creature — Bear', '', { p: 1, t: 1 })]); const asked4 = []; const b4 = {};
  gatherB174A(t4.game, { sourceName: 'Steamcore Scholar', player: t4.P(0) }, r.requirements[0], b4, (key, f) => { const d = f(); asked4.push(d); return d.options.slice(0, 2).map(o => o.id); }, 'k', 'T', {}, { ...mkUtil, cardOption: (g, c) => ({ id: c.instanceId, label: 'x', sub: '' }) });
  check('no special card: no "unless" question, just which 2 to discard', asked4.length === 1 && asked4[0].kind === 'choose-many' && asked4[0].min === 2 && b4.b174Adu.length === 2, JSON.stringify([asked4.length, asked4[0]?.kind, b4]));
  // Pirate
  const rp = rt(null, 'Draw two cards. Then discard two cards unless you discard a Pirate card.', 'Arm-Mounted Anchor');
  const t5 = base(); top(t5, 0, [SC('Cutlass', 'Creature — Human Pirate', '', { p: 1, t: 1 }), SC('Bear', 'Creature — Bear', '', { p: 1, t: 1 })]); const a5 = [];
  gatherB174A(t5.game, { sourceName: 'Anchor', player: t5.P(0) }, rp.requirements[0], {}, askAs(d => d.options[1].id), 'k', 'T', {}, mkUtil);
  check('Pirate card offered, the Bear is not', a5.length === 0 && asked[asked.length - 1].options.filter(o => /Discard only/.test(o.sub || '')).map(o => o.label).join() === 'Cutlass', JSON.stringify(asked[asked.length - 1].options.map(o => o.label)));
  // equip discount
  const t6 = base(); const defA = { oracleText: 'Equipped creature gets +2/+2 and has menace.\nEquip {2}. This ability costs {2} less to activate if you have one or fewer cards in hand.' };
  const ab = { text: '{2}: Attach this Equipment to target creature you control. Activate only as a sorcery.', effect: 'Attach this Equipment to target creature you control. Activate only as a sorcery.', cost: '{2}' };
  check('equip: {2} less with 0-1 cards in hand', activationReduction(t6.game, t6.P(0), ab, defA) === 2);
  mk(t6, 0, 'hand', SC('A', 'Land')); mk(t6, 0, 'hand', SC('B', 'Land'));
  check('equip: no discount with two cards in hand', activationReduction(t6.game, t6.P(0), ab, defA) === 0);
}

section('Cathedral Membrane: dies during combat, 6 damage to each creature it blocked');
{
  const txt = 'It deals 6 damage to each creature it blocked this combat.';
  const r = rt(null, txt, 'Cathedral Membrane');
  const t = base();
  const mem = mk(t, 1, 'graveyard', SC('Cathedral Membrane', 'Artifact Creature — Phyrexian Wall', 'Defender\nWhen this creature dies during combat, ' + txt.toLowerCase().replace(/^it/, 'it'), { p: 0, t: 5 }));
  const a1 = mk(t, 0, 'battlefield', SC('Attacker 1', 'Creature — Bear', '', { p: 2, t: 4 })), a2 = mk(t, 0, 'battlefield', SC('Attacker 2', 'Creature — Bear', '', { p: 2, t: 9 })), a3 = mk(t, 0, 'battlefield', SC('Attacker 3', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.combatState = { attackers: [], defenders: [], blocks: { [t.P(1).playerId]: { assignments: [{ attackerId: a1.instanceId, blockerId: mem.instanceId }, { attackerId: a2.instanceId, blockerId: mem.instanceId }, { attackerId: a3.instanceId, blockerId: 'someone-else' }] } }, damage: [], waitingFor: null, resolved: false };
  applyEffects(t.game, t.P(1).playerId, r.effects, { sourceId: mem.instanceId });
  check('the creature it blocked with toughness 4 dies; 9 survives with 6 damage; the one it did not block is untouched', !bf(t, 0).includes(a1) && bf(t, 0).includes(a2) && a2.damageMarked === 6 && !a3.damageMarked && bf(t, 0).includes(a3), `a2 dmg ${a2.damageMarked} a3 dmg ${a3.damageMarked}`);
  // the trigger only fires in a combat phase
  const mem2 = mk(t, 1, 'battlefield', SC('Cathedral Membrane', 'Artifact Creature — Phyrexian Wall', 'Defender\nWhen this creature dies during combat, it deals 6 damage to each creature it blocked this combat.', { p: 0, t: 5 }));
  const ev = { type: 'dies', sourceId: mem2.instanceId, controllerId: t.P(1).playerId, definitionId: mem2.definitionId, ownerId: t.P(1).playerId, typeLine: 'Artifact Creature — Phyrexian Wall' };
  t.game.phase = 'combat-damage';
  const inCombat = collectTriggers(t.game, ev).filter(x => (x.sourceId || x.card?.instanceId) === mem2.instanceId).length;
  t.game.phase = 'postcombat-main'; t.game.combatState = null;
  const outside = collectTriggers(t.game, ev).filter(x => (x.sourceId || x.card?.instanceId) === mem2.instanceId).length;
  check('fires when it dies in combat, not in a main phase', inCombat === 1 && outside === 0, `${inCombat} ${outside}`);
}


section('Energy Arc: untap any number, prevent combat damage to and by exactly those creatures');
{
  const txt = 'Untap any number of target creatures. Prevent all combat damage that would be dealt to and dealt by those creatures this turn.';
  const r = rt(null, txt, 'Energy Arc');
  check('reads: untap-many then the prevention on the same selection', r.effects.length === 2 && r.effects[0].kind === 'untap-many' && r.effects[1].kind === 'b174A-prevent-those' && r.effects[1].bind === r.effects[0].bind);
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 })), c = mk(t, 1, 'battlefield', SC('C', 'Creature — Bear', '', { p: 2, t: 2 }));
  a.tapped = true; b.tapped = true; c.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, multi0: [a.instanceId, c.instanceId] });
  const prev = (t.game.combatPrevention || []).filter(x => x.turn === t.game.turnNumber && x.scope === 'card').map(x => x.cardId).sort();
  check('A and C untap, B stays tapped; prevention only for A and C', !a.tapped && !c.tapped && b.tapped && JSON.stringify(prev) === JSON.stringify([a.instanceId, c.instanceId].sort()), JSON.stringify(prev));
  const t2 = base(); applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, multi0: [] });
  check('no targets: nothing prevented', !(t2.game.combatPrevention || []).length);
}

section('Moment of Silence: the active player skips their combat phase, only if it is still to come');
{
  const r = rt(null, 'Target player skips their next combat phase this turn.', 'Moment of Silence');
  const go = (phase, targetIdx) => { const t = base(); t.game.phase = phase; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(targetIdx).playerId }); return t.game.skipCombatTurn === t.game.turnNumber && t.game.skipCombatTurn != null; };
  check('active player, first main phase: combat is skipped', go('precombat-main', t0idx()) === true);
  check('active player, after combat: nothing to skip', go('postcombat-main', t0idx()) === false);
  check('an opponent on my turn: they have no combat phase', go('precombat-main', 1) === false);
  function t0idx() { return 0; }
}


section('Leave // Chance: any number of permanents you own, back to your hand');
{
  const r = rt(null, 'Return any number of target permanents you own to your hand.', 'Leave');
  check('multi-target scoped to what I own', r.requirements[0].kind === 'multi-target' && /you own/.test(r.requirements[0].scope) && r.effects[0].kind === 'each-id', JSON.stringify(r.requirements));
  const t = base();
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 })), mine2 = mk(t, 0, 'battlefield', SC('Mine 2', 'Artifact'));
  const stolen = mk(t, 1, 'battlefield', SC('Stolen', 'Creature — Bear', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, anyNumber0: [mine.instanceId, stolen.instanceId] });
  check('the chosen permanents return (to their owner: me for mine); the unchosen one stays', t.P(0).deck.hand.some(c => c.instanceId === mine.instanceId) && bf(t, 0).includes(mine2));
  check('other wording stays by hand', !comp('Return any number of target permanents you own to the battlefield.').supported);
}

section("Uncle's Musings: up to X permanent cards from your graveyard to your hand, then exile it");
{
  const txt = "Return up to X permanent cards from your graveyard to your hand, where X is the number of colors of mana spent to cast this spell.\nExile Uncle's Musings.";
  const r = rt(null, txt, "Uncle's Musings");
  check('reads: set-x from colours spent, a pick, exile-self', r.effects.map(e => e.kind).join() === 'set-x,graveyard-to-hand-many,exile-self' && r.requirements[0].filter === 'permanent', JSON.stringify(r.effects));
  check('"X" without the converge wording stays by hand', !compileEffectText('Return up to X permanent cards from your graveyard to your hand.', { sourceName: "Uncle's Musings" }).supported);
  check('exiling some other card stays by hand', !compileEffectText(txt.replace("Exile Uncle's Musings", 'Exile Something Else'), { sourceName: "Uncle's Musings" }).supported);
  const t = base();
  const a = mk(t, 0, 'graveyard', SC('Perm A', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t, 0, 'graveyard', SC('Perm B', 'Artifact'));
  const spell = mk(t, 0, 'graveyard', SC("Uncle's Musings", 'Sorcery'));
  const rr = r.effects.map(e => e.kind === 'set-x' ? { kind: 'set-x', amount: 2 } : e);
  applyEffects(t.game, t.P(0).playerId, rr, { sourceId: spell.instanceId, graveMulti0: [a.instanceId, b.instanceId] });
  check('both go to hand', t.P(0).deck.hand.some(c => c.instanceId === a.instanceId) && t.P(0).deck.hand.some(c => c.instanceId === b.instanceId));
  check('the spell is marked to be exiled as it finishes resolving', t.game.spellExileSelf === spell.instanceId);
}

done();
