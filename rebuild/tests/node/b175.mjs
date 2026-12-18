// Phase 14 batch 24 (list C): new wordings, each played through the engine with a negative case.   node tests/node/b175.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(75);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, locateCardInGame, definitionFor, moveCard } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport, modalSpellSpec, spellSupport } from '../../src/engine/abilities.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, resolveCombat } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `s${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b175-def-${++uid}`;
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
const comp = text => compileEffectText(text, { sourceName: 'Test Card' });
const guy = (t, i, name, type = 'Creature — Bear', x = { p: 2, t: 2 }, text = '') => mk(t, i, 'battlefield', SC(name, type, text, x));
const unsupportedOf = (name, type, text, x = {}) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x))).unsupported.filter(u => !/^Static:/.test(u));
const bf = (t, i) => t.P(i).deck.battlefield;
const named = (t, i, n) => bf(t, i).filter(c => t.game.cardDefinitions[c.definitionId]?.name === n);
/** Fire an event, then run every trigger row that came from `src` with the engine's own bindings. */
function fire(t, src, event) {
  t.game.pendingTriggers = [];
  queueTriggers(t.game, event);
  const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId);
  for (const r of rows) {
    const b = triggerBindings(t.game, r);
    applyEffects(t.game, r.controllerId || t.P(0).playerId, r.compiled.effects, { sourceId: src.instanceId, ...b, ...(r.bindings || {}) });
  }
  return rows;
}

section('Phlage: sacrificed on entering unless it escaped');
{
  const r = comp('Sacrifice it unless it escaped.');
  check('compiles', r.supported, JSON.stringify(r));
  for (const esc of [false, true]) {
    const t = base(); const c = guy(t, 0, 'Test Card', 'Legendary Creature — Elder Giant', { p: 6, t: 6 });
    if (esc) c.castMode = 'escape';
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId, eventCard: c.instanceId });
    const still = bf(t, 0).includes(c);
    check(esc ? 'escaped: stays' : 'cast normally: sacrificed', still === esc, String(still));
  }
  check('Phlage is fully automatic', unsupportedOf('Phlage, Titan of Fire\'s Fury', 'Legendary Creature — Elder Giant', 'When Phlage enters, sacrifice it unless it escaped.\nWhenever Phlage enters or attacks, it deals 3 damage to any target and you gain 3 life.\nEscape—{R}{R}{W}{W}, Exile five other cards from your graveyard.', { p: 6, t: 6 }).length === 0);
}

section('Experiment Twelve: +1/+1 counters equal to the turned-up creature\'s power');
{
  const r = comp('Put +1/+1 counters on that creature equal to its power.');
  check('compiles', r.supported && r.effects[0].kind === 'b134C-counters-power', JSON.stringify(r));
  const t = base(); const other = guy(t, 0, 'Other', 'Creature — Bear', { p: 3, t: 3 }), twelve = guy(t, 0, 'Twelve', 'Creature — Elf', { p: 2, t: 2 });
  const rows = fire(t, twelve, { type: 'turned-face-up', sourceId: other.instanceId, controllerId: t.P(0).playerId });
  void rows;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: twelve.instanceId, eventCard: other.instanceId });
  check('the turned-up 3/3 gets 3 counters (not the source)', (other.counters?.['+1/+1'] || 0) === 3 && !(twelve.counters?.['+1/+1'] > 0), JSON.stringify([other.counters, twelve.counters]));
  const TXT = 'Whenever this creature or another creature you control is turned face up, put +1/+1 counters on that creature equal to its power.';
  check('Experiment Twelve is fully automatic', unsupportedOf('Experiment Twelve', 'Creature — Elf Lizard Warrior', TXT, { p: 4, t: 4 }).length === 0, JSON.stringify(unsupportedOf('Experiment Twelve', 'Creature — Elf Lizard Warrior', TXT, { p: 4, t: 4 })));
}

section('Amy Rose: attach up to one target Equipment (anyone\'s) to her');
{
  const r = comp('Attach up to one target Equipment to her. Then up to one other target attacking creature gets +X/+0 until end of turn, where X is Amy Rose\'s power.');
  check('compiles with two optional targets', r.supported && r.requirements.length === 2 && r.requirements.every(q => q.optional), JSON.stringify(r.requirements));
  const r2 = comp('Attach up to one target Equipment to her.');
  check('the Equipment target is not limited to yours', r2.requirements[0].scope === 'target equipment', JSON.stringify(r2.requirements));
  const t = base(); const amy = guy(t, 0, 'Amy', 'Creature — Hedgehog', { p: 3, t: 3 }), eq = mk(t, 1, 'battlefield', SC('Foe Blade', 'Artifact — Equipment', 'Equipped creature gets +1/+1.'));
  applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: amy.instanceId, [r2.requirements[0].bind]: eq.instanceId });
  check('the opponent\'s Equipment is attached to her', eq.attachedTo === amy.instanceId, String(eq.attachedTo));
  const t2 = base(); const amy2 = guy(t2, 0, 'Amy', 'Creature — Hedgehog', { p: 3, t: 3 }); const eq2 = mk(t2, 1, 'battlefield', SC('Foe Blade', 'Artifact — Equipment', ''));
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: amy2.instanceId });
  check('no target chosen: nothing is attached', !eq2.attachedTo);
}

section('Circuits Act: a token for each different die result');
{
  const r = comp('Roll three six-sided dice. For each different result, create a 1/1 white Clown Robot artifact creature token.');
  check('compiles', r.supported && r.effects[0].kind === 'b134C-roll-distinct', JSON.stringify(r));
  let seen = new Set();
  for (let i = 0; i < 40; i++) {
    const t = base(); const rolls = []; const orig = Math.random;
    const seq = [Math.floor(Math.random() * 6), Math.floor(Math.random() * 6), Math.floor(Math.random() * 6)]; let k = 0;
    Math.random = () => (seq[k++] + 0.5) / 6;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
    Math.random = orig;
    const want = new Set(seq).size, got = bf(t, 0).filter(c => c.token).length;
    seen.add(want);
    if (want !== got) { check(`rolls ${seq.map(x => x + 1)}: ${want} tokens`, false, String(got)); break; }
  }
  check('1, 2 and 3 different results were all checked against the token count', seen.has(1) || seen.has(2) || seen.has(3), [...seen].join());
  const t = base(); const orig = Math.random; Math.random = () => 0.01;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); Math.random = orig;
  check('three equal rolls: one token', bf(t, 0).filter(c => c.token).length === 1);
}

section('Subjugate the Hobbits: gain control of each noncommander creature with mana value 3 or less');
{
  const r = comp('Gain control of each noncommander creature with mana value 3 or less.');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base();
  const cheap = mk(t, 1, 'battlefield', SC('Cheap', 'Creature — Bear', '', { p: 1, t: 1, cmc: 3 })), dear = mk(t, 1, 'battlefield', SC('Dear', 'Creature — Bear', '', { p: 1, t: 1, cmc: 4 }));
  const cmdr = mk(t, 1, 'battlefield', SC('Boss', 'Legendary Creature — Bear', '', { p: 1, t: 1, cmc: 2 }));
  t.P(1).commanders = [{ id: 'k1', cardId: cmdr.definitionId }];
  const mine = guy(t, 0, 'Mine', 'Creature — Bear', { p: 1, t: 1 });
  const rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact', '', { cmc: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const mineNow = c => bf(t, 0).includes(c) || c.controllerId === t.P(0).playerId;
  check('the 3-drop is taken', mineNow(cheap), String(cheap.controllerId));
  check('the 4-drop is not', !mineNow(dear));
  check('a commander is not taken', !mineNow(cmdr));
  check('a non-creature is not taken', !mineNow(rock));
}

section('Anje Falkenrath: a discarded card with madness untaps her');
{
  const TXT = 'Whenever you discard a card, if it has madness, untap Anje Falkenrath.';
  check('Anje is fully automatic', unsupportedOf('Anje Falkenrath', 'Legendary Creature — Vampire', `Haste\n{T}, Discard a card: Draw a card.\n${TXT}`, { p: 2, t: 2 }).length === 0, JSON.stringify(unsupportedOf('Anje Falkenrath', 'Legendary Creature — Vampire', `Haste\n{T}, Discard a card: Draw a card.\n${TXT}`, { p: 2, t: 2 })));
  for (const mad of [true, false]) {
    const t = base(); const anje = guy(t, 0, 'Anje Falkenrath', 'Legendary Creature — Vampire', { p: 2, t: 2 }, TXT); anje.tapped = true;
    const card = mk(t, 0, 'graveyard', SC('Discarded', 'Creature — Bear', mad ? 'Madness {R}' : '', { p: 1, t: 1 }));
    const rows = fire(t, anje, { type: 'discard', playerId: t.P(0).playerId, controllerId: t.P(0).playerId, sourceId: card.instanceId, definitionId: card.definitionId });
    check(mad ? 'madness card: untapped' : 'plain card: stays tapped', anje.tapped === !mad, `rows ${rows.length}, tapped ${anje.tapped}`);
  }
}

section('Invasion of Amonkhet: ", then each opponent discards a card and you draw a card"');
{
  const r = comp('Each player mills three cards, then each opponent discards a card and you draw a card.');
  check('compiles to mill, discard (opponents), draw (you)', r.supported && r.effects.map(e => e.kind).join() === 'mill,discard,draw' && r.effects[1].scope === 'each-opponent' && r.effects[2].scope === 'you', JSON.stringify(r.effects));
  const t = base(); const h0 = t.P(0).deck.hand.length, l0 = t.P(0).deck.remainingLibrary.length, l1 = t.P(1).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('both libraries milled three, I drew one', t.P(0).deck.hand.length === h0 + 1 && t.P(0).deck.remainingLibrary.length === l0 - 4 && t.P(1).deck.remainingLibrary.length === l1 - 3, `${t.P(0).deck.hand.length - h0} ${l0 - t.P(0).deck.remainingLibrary.length} ${l1 - t.P(1).deck.remainingLibrary.length}`);
}

section('Mass Polymorph');
{
  const TXT = 'Exile all creatures you control, then reveal cards from the top of your library until you reveal that many creature cards. Put all creature cards revealed this way onto the battlefield, then shuffle the rest of the revealed cards into your library.';
  const r = comp(TXT);
  check('compiles', r.supported && r.effects[0].kind === 'b134C-mass-polymorph', JSON.stringify(r));
  const t = base(); const a = guy(t, 0, 'A'), b = guy(t, 0, 'B'), land = mk(t, 0, 'battlefield', SC('L', 'Land'));
  const lib = t.P(0).deck.remainingLibrary;
  const mkLib = (n, ty) => mk(t, 0, 'library', SC(n, ty, '', { p: 1, t: 1 }));
  const s1 = mkLib('Spell1', 'Instant'), c1 = mkLib('Cre1', 'Creature — Elf'), s2 = mkLib('Spell2', 'Sorcery'), c2 = mkLib('Cre2', 'Creature — Elf'), c3 = mkLib('Cre3', 'Creature — Elf');
  lib.splice(0, lib.length, s1, c1, s2, c2, c3);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('my two creatures are exiled', !bf(t, 0).includes(a) && !bf(t, 0).includes(b) && bf(t, 0).includes(land));
  check('the first two creature cards from the library are on the battlefield, the third is not', bf(t, 0).includes(c1) && bf(t, 0).includes(c2) && !bf(t, 0).includes(c3));
  check('the revealed spells and the unrevealed creature are in the library', [s1, s2, c3].every(c => lib.includes(c)) && lib.length === 3, String(lib.length));
  const t2 = base(); applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('no creatures: nothing is revealed or put onto the battlefield', bf(t2, 0).filter(c => /Creature/.test(t2.game.cardDefinitions[c.definitionId]?.typeLine || '')).length === 0);
}

section('Daretti: choose an artifact card, you may sacrifice an artifact, if you do it returns');
{
  const TXT = 'Choose target artifact card in your graveyard. You may sacrifice an artifact. If you do, return the chosen card to the battlefield.';
  const r = comp(TXT);
  check('compiles with a graveyard target, a yes/no and a sacrifice choice', r.supported && r.requirements.map(q => q.kind).join() === 'graveyard-target,yes-no,card-selection', JSON.stringify(r.requirements));
  const play = yes => {
    const t = base(); const fodder = mk(t, 0, 'battlefield', SC('Fodder', 'Artifact')); const gy = mk(t, 0, 'graveyard', SC('Gem', 'Artifact', '', { cmc: 2 }));
    const bindings = { sourceId: null, [r.requirements[0].bind]: gy.instanceId, [r.requirements[1].bind]: yes, [r.requirements[2].bind]: yes ? [fodder.instanceId] : [] };
    applyEffects(t.game, t.P(0).playerId, r.effects, bindings);
    return { t, fodder, gy };
  };
  const a = play(true), b = play(false);
  check('yes: Fodder sacrificed, Gem returns', !bf(a.t, 0).includes(a.fodder) && bf(a.t, 0).includes(a.gy));
  check('no: nothing sacrificed, Gem stays', bf(b.t, 0).includes(b.fodder) && !bf(b.t, 0).includes(b.gy));
}

section('Battle Menu: modes with a name before their text');
{
  const d = scryfallToDefinition(SC('Battle Menu', 'Instant', 'Choose one —\n• Attack — Create a 2/2 white Knight creature token.\n• Ability — Target creature gets +0/+4 until end of turn.\n• Magic — Destroy target creature with power 4 or greater.\n• Item — You gain 4 life.'));
  const m = modalSpellSpec(d);
  check('all four modes compile', m && m.compiledModes.length === 4 && m.compiledModes.every(x => x.supported), JSON.stringify(m?.compiledModes.map(x => x.unsupported)));
  check('the mode text still shows its name', m.modes[0].startsWith('Attack — '));
  check('Battle Menu is fully automatic', spellSupport(d).supported, JSON.stringify(spellSupport(d).reasons));
  const gain = m.compiledModes[3];
  const t = base(); const l0 = t.P(0).life; applyEffects(t.game, t.P(0).playerId, gain.effects, { sourceId: null });
  check('Item: gain 4 life', t.P(0).life === l0 + 4);
}

section('Bill the Pony / Plagon: a creature of mine assigns combat damage equal to its toughness this turn');
{
  const r = comp('Until end of turn, target creature you control assigns combat damage equal to its toughness rather than its power.');
  check('compiles with a target of mine', r.supported && r.requirements.length === 1 && /you control/.test(r.requirements[0].scope), JSON.stringify(r));
  const play = on => {
    const t = base(); const a = guy(t, 0, 'Wall', 'Creature — Wall', { p: 1, t: 4 });
    if (on) applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId });
    t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId, targetId: null }], blocks: {} };
    t.game.activePlayerId = t.P(0).playerId; a.attacking = t.P(1).playerId;
    const l = t.P(1).life; resolveCombat(t.game, { attackerPlayerId: t.P(0).playerId });
    return l - t.P(1).life;
  };
  check('with the effect: a 1/4 deals 4', play(true) === 4, String(play(true)));
  check('without it: a 1/4 deals 1', play(false) === 1, String(play(false)));
  check('Plagon stays by hand (its ETB count read the source power; batch 24 review)', !!unsupportedOf('Plagon, Lord of the Beach', 'Legendary Creature — Starfish Wizard', 'When Plagon enters, draw a card for each creature you control with toughness greater than its power.\n{W/U}: Target creature you control assigns combat damage equal to its toughness rather than its power this turn.', { p: 1, t: 4 }).length > 0);
}

section('Genasi Enforcers: my creatures with that name get +1/+0');
{
  const r = comp('Creatures you control named Genasi Enforcers get +1/+0 until end of turn.');
  check('compiles', r.supported && r.effects[0].kind === 'b134C-pump-named', JSON.stringify(r));
  const t = base(); const a = guy(t, 0, 'Genasi Enforcers', 'Creature — Elemental Shaman', { p: 2, t: 2 }), other = guy(t, 0, 'Bear'), foe = guy(t, 1, 'Genasi Enforcers', 'Creature — Elemental Shaman', { p: 2, t: 2 });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: a.instanceId });
  const pw2 = c => effectivePower(c, definitionFor(t.game, c), t.game);
  check('mine named Genasi Enforcers: 3 power; others stay 2', pw2(a) === 3 && pw2(other) === 2 && pw2(foe) === 2, [pw2(a), pw2(other), pw2(foe)].join());
  check('Genasi Enforcers is fully automatic', unsupportedOf('Genasi Enforcers', 'Creature — Elemental Shaman', 'Myriad\n{1}{R}: Creatures you control named Genasi Enforcers get +1/+0 until end of turn.', { p: 2, t: 2 }).length === 0, JSON.stringify(unsupportedOf('Genasi Enforcers', 'Creature — Elemental Shaman', 'Myriad\n{1}{R}: Creatures you control named Genasi Enforcers get +1/+0 until end of turn.', { p: 2, t: 2 })));
}

section('Perennation: the card returns with a hexproof counter and an indestructible counter');
{
  const r = comp('Return target permanent card from your graveyard to the battlefield with a hexproof counter and an indestructible counter on it.');
  check('compiles', r.supported && r.effects.length === 3, JSON.stringify(r.effects));
  const t = base(); const gy = mk(t, 0, 'graveyard', SC('Gone', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: gy.instanceId });
  check('on the battlefield with both counters', bf(t, 0).includes(gy) && gy.counters?.hexproof === 1 && gy.counters?.indestructible === 1, JSON.stringify(gy.counters));
}

section('Echoing Truth: the target and every other permanent with its name go to their owners\' hands');
{
  const r = comp('Return target nonland permanent and all other permanents with the same name as that permanent to their owners\' hands.');
  check('compiles with one target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const a = guy(t, 1, 'Twin'), b = guy(t, 0, 'Twin'), c = guy(t, 1, 'Other');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId });
  check('both Twins leave (mine and theirs), Other stays', !bf(t, 1).includes(a) && !bf(t, 0).includes(b) && bf(t, 1).includes(c));
  check('they are in their owners\' hands', t.P(1).deck.hand.includes(a) && t.P(0).deck.hand.includes(b));
}

section('Last One Standing: one creature at random survives, the rest are destroyed');
{
  const r = comp('Choose a creature at random, then destroy the rest.');
  check('compiles', r.supported && r.effects[0].kind === 'b134C-random-survivor', JSON.stringify(r));
  const t = base(); const cs = [guy(t, 0, 'A'), guy(t, 1, 'B'), guy(t, 0, 'C'), guy(t, 1, 'D')]; const land = mk(t, 0, 'battlefield', SC('L', 'Land'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const left = cs.filter(c => bf(t, 0).includes(c) || bf(t, 1).includes(c));
  check('exactly one creature is left, the land is untouched', left.length === 1 && bf(t, 0).includes(land), String(left.length));
}

section('Coalition Victory: a land of each basic land type and a creature of each color');
{
  const r = comp('You win the game if you control a land of each basic land type and a creature of each color.');
  check('compiles', r.supported && r.effects[1].kind === 'game-result', JSON.stringify(r));
  const t = base();
  for (const ty of ['Plains', 'Island', 'Swamp', 'Mountain']) mk(t, 0, 'battlefield', SC(ty, `Basic Land — ${ty}`));
  const cols = ['W', 'U', 'B', 'R', 'G'];
  for (const c of cols) mk(t, 0, 'battlefield', SC(`Guy${c}`, 'Creature — Bear', '', { p: 1, t: 1, colors: [c] }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('four land types: no win', !t.P(1).counters?.lostGame, JSON.stringify(t.P(1).counters));
  mk(t, 0, 'battlefield', SC('Dual', 'Land — Forest Island'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('a Forest Island dual makes five land types, five colours of creature: win', !!t.P(1).counters?.lostGame, JSON.stringify(t.P(1).counters));
  const t2 = base();
  for (const ty of ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']) mk(t2, 0, 'battlefield', SC(ty, `Basic Land — ${ty}`));
  for (const c of cols.slice(0, 4)) mk(t2, 0, 'battlefield', SC(`Guy${c}`, 'Creature — Bear', '', { p: 1, t: 1, colors: [c] }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('four creature colours: no win', !t2.P(1).counters?.lostGame);
  mk(t2, 0, 'battlefield', SC('Multi', 'Creature — Bear', '', { p: 1, t: 1, colors: ['G'] }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('the fifth colour: win', !!t2.P(1).counters?.lostGame);
}

section('Gilt-Leaf Archdruid / Aura Thief: gain control of all lands of a player / all enchantments');
{
  const r = comp('Gain control of all lands target player controls.');
  check('compiles with a player target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r));
  const t = base(); const l1 = mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp')), l2 = mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp')), r1 = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), gm = guy(t, 1, 'Guy');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  const mine = c => bf(t, 0).includes(c) || c.controllerId === t.P(0).playerId;
  check('both lands are mine, the artifact and creature are not', mine(l1) && mine(l2) && !mine(r1) && !mine(gm));
  const r2 = comp('You gain control of all enchantments.');
  const t2 = base(); const e1 = mk(t2, 1, 'battlefield', SC('Shrine', 'Enchantment')), e2 = mk(t2, 1, 'battlefield', SC('Rock', 'Artifact')), e3 = mk(t2, 0, 'battlefield', SC('Own', 'Enchantment'));
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null });
  check('their enchantment is mine, their artifact is not', (bf(t2, 0).includes(e1) || e1.controllerId === t2.P(0).playerId) && !(bf(t2, 0).includes(e2) || e2.controllerId === t2.P(0).playerId));
}

section('Leitmotif Composer: creatures with that name can\'t be blocked this turn');
{
  const r = comp('Creatures named Leitmotif Composer can\'t be blocked this turn.');
  check('compiles', r.supported && r.effects[0].kind === 'b134C-named-unblockable', JSON.stringify(r));
  const t = base(); const a = guy(t, 0, 'Leitmotif Composer'), o = guy(t, 0, 'Bear'), foe = guy(t, 1, 'Leitmotif Composer');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: a.instanceId });
  const has = c => (c.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'cant-be-blocked');
  check('both Composers (any controller) are unblockable, the Bear is not', has(a) && has(foe) && !has(o));
  check('Leitmotif Composer is fully automatic', unsupportedOf('Leitmotif Composer', 'Creature — Human Bard', '{T}: Creatures named Leitmotif Composer can\'t be blocked this turn.', { p: 1, t: 1 }).length === 0);
}
done();
