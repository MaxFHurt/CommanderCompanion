// Phase 14 batch 20, agent C (popular by-hand cards): Ovika, Celestine, Blossoming Bogbeast, Ramos, Maester Seymour, Rionya, Kenrith,
// Lord of the Nazgul, The Goose Mother, Kaalia, Increasing Devotion, Counterbalance. Each wording is played through the real engine.   node tests/node/b163.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, collectTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b163-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield;
const pw = (t, c) => effectivePower(c, definitionFor(t.game, c), t.game);
const nameOf = (t, c) => t.game.cardDefinitions[c.definitionId]?.name;
const named = (t, i, n) => bf(t, i).filter(c => nameOf(t, c) === n);
// Gathers the choices the way the game does, then resolves.
function play(t, text, name, src, answers = {}, pre = {}) {
  const r = comp(text, name), asked = [], bindings = { sourceId: src ? src.instanceId : null, onEvent: e => queueTriggers(t.game, e), ...pre };
  const ask = (key, build) => {
    const b = build(); asked.push(b);
    const a = Object.entries(answers).find(([k]) => b.kind === k || key.endsWith(k));
    if (a) return typeof a[1] === 'function' ? a[1](b) : a[1];
    if (b.kind === 'confirm') return true;
    return b.options[0].id;
  };
  gatherRequirements(t.game, { player: t.P(0), sourceName: name }, r.requirements, bindings, ask, 'k');
  applyEffects(t.game, t.P(0).playerId, r.effects, bindings);
  return { r, asked, bindings };
}
const autoOf = (name, oracle, type = 'Legendary Creature — Human', extra = {}) => analyzeDefinitionSupport(scryfallToDefinition({ ...SC(name, type, oracle, { p: 2, t: 2 }), ...extra })).fullyAutomated;

section('Ovika: "create X tokens, where X is the mana value of that spell. They gain haste"');
{
  const t = base();
  const txt = 'create X 1/1 red Phyrexian Goblin creature tokens, where X is the mana value of that spell. They gain haste until end of turn.';
  check('compiles', comp(txt).supported, JSON.stringify(comp(txt)));
  applyEffects(t.game, t.P(0).playerId, comp(txt).effects, { sourceId: null, eventManaValue: 4 });
  const gobs = bf(t, 0).filter(c => c.token && /Goblin/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || ''));
  check('a 4-mana spell makes four Goblins', gobs.length === 4, String(gobs.length));
  check('they have haste', gobs.every(c => hasKeyword(c, t.game.cardDefinitions[c.definitionId], 'Haste', t.game)), 'no haste');
  const t2 = base(); applyEffects(t2.game, t2.P(0).playerId, comp(txt).effects, { sourceId: null, eventManaValue: 0 });
  check('a 0-mana spell makes none', bf(t2, 0).filter(c => c.token).length === 0);
}

section('Celestine: "return target creature card with mana value X or less …, where X is the amount of life you gained this turn"');
{
  const txt = 'return target creature card with mana value X or less from your graveyard to the battlefield, where X is the amount of life you gained this turn.';
  const gy = (t, n, cmc) => mk(t, 0, 'graveyard', SC(n, 'Creature — Bear', '', { p: 1, t: 1, cmc }));
  const t = base(); const a = gy(t, 'Two', 2), b = gy(t, 'Three', 3), c = gy(t, 'Four', 4);
  t.game.gainedLifeTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber, n: 3 } };
  const { asked } = play(t, txt, 'Celestine, the Living Saint', null, { 'choose-one': x => x.options.find(o => /Three/.test(o.label || o.name || ''))?.id || x.options[0].id });
  const offered = (asked[0]?.options || []).map(o => o.label || o.name || o.id).join(',');
  check('3 life gained: only the MV 2 and 3 cards are offered', (asked[0]?.options || []).length === 2 && !/Four/.test(offered), offered);
  check('the chosen MV 3 card returned', named(t, 0, 'Three').length === 1 && named(t, 0, 'Four').length === 0, JSON.stringify(bf(t, 0).map(x => nameOf(t, x))));
  const t2 = base(); const z = gy(t2, 'Big', 5);
  let none = false; try { play(t2, txt, 'Celestine, the Living Saint', null); } catch { none = true; }
  check('no life gained: nothing to return (no legal choice)', none && named(t2, 0, 'Big').length === 0);
  const r = analyzeDefinitionSupport(scryfallToDefinition(SC('Celestine, the Living Saint', 'Legendary Creature — Human Warrior', 'Flying, lifelink\nHealing Tears — At the beginning of your end step, return target creature card with mana value X or less from your graveyard to the battlefield, where X is the amount of life you gained this turn.', { p: 4, t: 4 })));
  check('the card reads fully automatically', r.fullyAutomated, JSON.stringify(r.unsupported));
}

section('Blossoming Bogbeast: "you gain 2 life. Then creatures you control gain trample and get +X/+X, where X is the life you gained this turn"');
{
  const txt = 'you gain 2 life. Then creatures you control gain trample and get +X/+X until end of turn, where X is the amount of life you gained this turn.';
  const t = base(); const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.gainedLifeTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber, n: 1 } };   // 1 life gained earlier this turn
  applyEffects(t.game, t.P(0).playerId, comp(txt).effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  const d = t.game.cardDefinitions[bear.definitionId];
  check('1 earlier + 2 now = +3/+3 (power 5)', effectivePower(bear, d, t.game) === 5, String(effectivePower(bear, d, t.game)));
  check('and trample', hasKeyword(bear, d, 'Trample', t.game));
}

section('Ramos: "put a +1/+1 counter on Ramos for each of that spell\'s colors"');
{
  const t = base(); const ramos = mk(t, 0, 'battlefield', SC('Ramos, Dragon Engine', 'Legendary Artifact Creature — Dragon', '', { p: 4, t: 4 }));
  const spell = mk(t, 0, 'hand', SC('Gold Spell', 'Instant', '', { colors: ['U', 'R'] }));
  t.game.stack = [{ id: 'ss1', kind: 'spell', card: spell, controllerId: t.P(0).playerId, label: 'Gold Spell' }];
  const txt = "put a +1/+1 counter on Ramos for each of that spell's colors.";
  check('compiles with the full name', comp(txt, 'Ramos, Dragon Engine').supported, JSON.stringify(comp(txt, 'Ramos, Dragon Engine')));
  applyEffects(t.game, t.P(0).playerId, comp(txt, 'Ramos, Dragon Engine').effects, { sourceId: ramos.instanceId, eventStackId: 'ss1' });
  check('a two-colour spell: two counters', Number(ramos.counters?.['+1/+1'] || 0) === 2, JSON.stringify(ramos.counters));
  const colorless = mk(t, 0, 'hand', SC('Rock', 'Artifact'));
  t.game.stack = [{ id: 'ss2', kind: 'spell', card: colorless, controllerId: t.P(0).playerId, label: 'Rock' }];
  applyEffects(t.game, t.P(0).playerId, comp(txt, 'Ramos, Dragon Engine').effects, { sourceId: ramos.instanceId, eventStackId: 'ss2' });
  check('a colorless spell adds none', Number(ramos.counters?.['+1/+1'] || 0) === 2);
}

section('Maester Seymour: counters equal to its power on ANOTHER creature');
{
  const txt = "put a number of +1/+1 counters equal to Maester Seymour's power on another target creature you control.";
  const r = comp(txt, 'Maester Seymour');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base(); const sey = mk(t, 0, 'battlefield', SC('Maester Seymour', 'Legendary Creature — Human', '', { p: 3, t: 3 })), other = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const { asked } = play(t, txt, 'Maester Seymour', sey);
  check('Seymour is not offered as the target', !(asked[0]?.options || []).some(o => o.id === sey.instanceId));
  check('the other creature gets 3 counters, Seymour none', Number(other.counters?.['+1/+1'] || 0) === 3 && !Number(sey.counters?.['+1/+1'] || 0), JSON.stringify([other.counters, sey.counters]));
}

section('Rionya: X token copies, X = one plus the instants and sorceries cast this turn');
{
  const txt = "create X tokens that are copies of another target creature you control, where X is one plus the number of instant and sorcery spells you've cast this turn.";
  check('compiles', comp(txt, 'Rionya, Fire Dancer').supported);
  const t = base(); const ri = mk(t, 0, 'battlefield', SC('Rionya, Fire Dancer', 'Legendary Creature — Human Wizard', '', { p: 4, t: 3 })), ogre = mk(t, 0, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 3, t: 3 }));
  const cast = type => { t.P(0).counters = t.P(0).counters || {}; t.P(0).counters.castThisTurn = [...(t.P(0).counters.castThisTurn || []), { typeLine: type }]; };   // the per-turn tally ops.js keeps
  cast('Instant'); cast('Sorcery'); cast('Creature — Elf');
  play(t, txt, 'Rionya, Fire Dancer', ri);
  check('two instants/sorceries cast: three Ogre copies (the creature spell is not counted)', bf(t, 0).filter(c => c.token && nameOf(t, c) === 'Ogre').length === 3, String(bf(t, 0).filter(c => c.token).length));
  const t2 = base(); const r2 = mk(t2, 0, 'battlefield', SC('Rionya, Fire Dancer', 'Legendary Creature — Human Wizard', '', { p: 4, t: 3 })); mk(t2, 0, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 3, t: 3 }));
  play(t2, txt, 'Rionya, Fire Dancer', r2);
  check('none cast: one copy', bf(t2, 0).filter(c => c.token).length === 1);
  const full = 'They gain haste. Exile them at the beginning of the next end step.';
  check('the follow-up sentences read', comp(full).supported, JSON.stringify(comp(full)));
}

section('Kenrith: "put target creature card from a graveyard onto the battlefield under its owner\'s control"');
{
  const txt = "Put target creature card from a graveyard onto the battlefield under its owner's control.";
  const t = base(); const dead = mk(t, 1, 'graveyard', SC('Opp Bear', 'Creature — Bear', '', { p: 2, t: 2 })), mine = mk(t, 0, 'graveyard', SC('My Land', 'Land'));
  const { asked } = play(t, txt, 'Kenrith, the Returned King', null, { 'choose-one': x => dead.instanceId });
  check('only creature cards are offered, from any graveyard', (asked[0]?.options || []).length === 1 && asked[0].options[0].id === dead.instanceId, JSON.stringify((asked[0]?.options || []).map(o => o.id)));
  check('the creature came back under ITS OWNER (the opponent)', named(t, 1, 'Opp Bear').length === 1 && named(t, 0, 'Opp Bear').length === 0, `${bf(t, 0).length}/${bf(t, 1).length}`);
}

section('Lord of the Nazgul: "if you control nine or more Wraiths, Wraiths you control have base power and toughness 9/9"');
{
  const txt = 'Create a 3/3 black Wraith creature token with menace. Then if you control nine or more Wraiths, Wraiths you control have base power and toughness 9/9 until end of turn.';
  check('compiles', comp(txt).supported, JSON.stringify(comp(txt)));
  const t = base(); for (let i = 0; i < 7; i++) mk(t, 0, 'battlefield', SC('Wraith', 'Creature — Wraith', '', { p: 3, t: 3 }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), foe = mk(t, 1, 'battlefield', SC('Foe Wraith', 'Creature — Wraith', '', { p: 3, t: 3 }));
  applyEffects(t.game, t.P(0).playerId, comp(txt).effects, { sourceId: null });
  check('eight Wraiths: unchanged', named(t, 0, 'Wraith').every(c => pw(t, c) === 3));
  applyEffects(t.game, t.P(0).playerId, comp(txt).effects, { sourceId: null });
  const w = bf(t, 0).filter(c => /Wraith/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || ''));
  check('nine Wraiths: all yours are 9/9', w.length === 9 && w.every(c => pw(t, c) === 9), w.map(c => pw(t, c)).join(','));
  check('a non-Wraith and the opponent\'s Wraith are untouched', pw(t, bear) === 2 && pw(t, foe) === 3);
}

section('The Goose Mother: "create half X Food tokens, rounded up" (X it was cast with)');
{
  const txt = 'create half X Food tokens, rounded up.';
  const t = base(); const goose = mk(t, 0, 'battlefield', SC('The Goose Mother', 'Legendary Creature — Bird Hydra', '', { p: 0, t: 0 }));
  goose.castX = 5;
  applyEffects(t.game, t.P(0).playerId, comp(txt, 'The Goose Mother').effects, { sourceId: goose.instanceId });
  check('X = 5: three Food', bf(t, 0).filter(c => c.token && /Food/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')).length === 3);
  const t2 = base(); const g2 = mk(t2, 0, 'battlefield', SC('The Goose Mother', 'Legendary Creature — Bird Hydra', '', { p: 0, t: 0 })); g2.castX = 4;
  applyEffects(t2.game, t2.P(0).playerId, comp(txt, 'The Goose Mother').effects, { sourceId: g2.instanceId });
  check('X = 4: two Food', bf(t2, 0).filter(c => c.token).length === 2);
  const t3 = base(); const g3 = mk(t3, 0, 'battlefield', SC('The Goose Mother', 'Legendary Creature — Bird Hydra', '', { p: 0, t: 0 }));
  applyEffects(t3.game, t3.P(0).playerId, comp(txt, 'The Goose Mother').effects, { sourceId: g3.instanceId });
  check('not cast with X (X = 0): none', bf(t3, 0).filter(c => c.token).length === 0);
}

section('Kaalia: a listed creature card from hand, tapped and attacking that opponent');
{
  const txt = 'you may put an Angel, Demon, or Dragon creature card from your hand onto the battlefield tapped and attacking that opponent.';
  const t = base(); const foe = t.P(1).playerId;
  const kaalia = mk(t, 0, 'battlefield', SC('Kaalia of the Vast', 'Legendary Creature — Human Cleric', '', { p: 2, t: 2 }));
  const angel = mk(t, 0, 'hand', SC('Angel', 'Creature — Angel', '', { p: 4, t: 4 })), elf = mk(t, 0, 'hand', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 })), drag = mk(t, 0, 'hand', SC('Dragon', 'Creature — Dragon', '', { p: 5, t: 5 }));
  t.game.phase = 'declare-attackers'; t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: kaalia.instanceId, defenderId: foe }], defenders: [foe] };
  const { asked } = play(t, txt.replace(/^you may /, ''), 'Kaalia of the Vast', kaalia, { 'choose-one': () => drag.instanceId });
  const opts = (asked[0]?.options || []).map(o => o.id);
  check('only the Angel and Dragon are offered, not the Elf', opts.includes(angel.instanceId) && opts.includes(drag.instanceId) && !opts.includes(elf.instanceId), JSON.stringify(opts));
  const d = bf(t, 0).find(c => c.instanceId === drag.instanceId);
  check('the Dragon is on the battlefield, tapped', !!d && !!d.tapped);
  check('and attacking the same opponent Kaalia attacked', t.game.combatState.attackers.some(a => a.instanceId === drag.instanceId && a.defenderId === foe));
  check('the Elf stays in hand', t.P(0).deck.hand.some(c => c.instanceId === elf.instanceId));
  const t2 = base(); const k2 = mk(t2, 0, 'battlefield', SC('Kaalia of the Vast', 'Legendary Creature — Human Cleric', '', { p: 2, t: 2 })); mk(t2, 0, 'hand', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  let none = false; try { play(t2, txt.replace(/^you may /, ''), 'Kaalia of the Vast', k2); } catch { none = true; }
  check('no Angel/Demon/Dragon in hand: nothing happens', bf(t2, 0).length === 1 && !t2.game.combatState?.attackers?.length);
}

section('Increasing Devotion: "If this spell was cast from a graveyard, create ten of those tokens instead"');
{
  const txt = 'Create five 1/1 white Human creature tokens. If this spell was cast from a graveyard, create ten of those tokens instead.';
  const r = comp(txt, 'Increasing Devotion');
  check('compiles', r.supported, JSON.stringify(r));
  const run1 = from => { const t = base(); const sp = mk(t, 0, 'hand', SC('Increasing Devotion', 'Sorcery')); sp.castFromZone = from; sp.wasCast = true; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sp.instanceId }); return bf(t, 0).filter(c => c.token).length; };
  check('from hand: five tokens', run1('hand') === 5, String(run1('hand')));
  check('from the graveyard: ten tokens (not fifteen)', run1('graveyard') === 10, String(run1('graveyard')));
  check('a condition about "that" or X is left alone', !comp('Create two 1/1 white Spirit creature tokens. If that creature had power 4 or greater, create three of those tokens instead.').supported);
}

section('Counterbalance: reveal, counter only on equal mana value');
{
  const txt = 'you may reveal the top card of your library. If you do, counter that spell if it has the same mana value as the revealed card.';
  const r = comp(txt, 'Counterbalance');
  check('compiles', r.supported, JSON.stringify(r));
  const go = (topCmc, spellCmc, say) => {
    const t = base(); const lib = t.P(0).deck.remainingLibrary;
    const top = mk(t, 0, 'library', SC('Top', 'Creature — Bear', '', { p: 1, t: 1, cmc: topCmc })); lib.splice(lib.indexOf(top), 1); lib.unshift(top);
    const sp = mk(t, 1, 'hand', SC('Spell', 'Instant', '', { cmc: spellCmc })); t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(sp), 1);
    t.game.stack = [{ id: 'cb1', kind: 'spell', card: sp, controllerId: t.P(1).playerId, label: 'Spell' }];
    play(t, txt, 'Counterbalance', null, { confirm: say }, { eventStackId: 'cb1', eventManaValue: spellCmc });
    return { countered: t.game.stack.length === 0, topStill: t.P(0).deck.remainingLibrary[0] === top };
  };
  check('same mana value: countered, and the card stays on top', (x => x.countered && x.topStill)(go(3, 3, true)));
  check('different mana value: not countered', !go(3, 4, true).countered);
  check('a land (MV 0) against a 0-MV spell: countered', go(0, 0, true).countered);
  check('declined to reveal: not countered even when equal', !go(3, 3, false).countered);
}

section('real game: The Goose Mother cast with X = 4 makes two Food; Kaalia\'s trigger is found when she attacks a player');
{
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (let i = 0; i < 6; i++) { const l = t.give(0, 'Forest', 'battlefield'); l.enteredTurn = 0; }
  const c = t.give(0, 'Forest', 'hand');
  t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], name: 'The Goose Mother', typeLine: 'Legendary Creature — Bird Hydra', manaCost: '{X}{G}', cmc: 1, manaValue: 1, power: '0', toughness: '0', types: ['Creature'], oracleText: 'The Goose Mother enters with X +1/+1 counters on it.\nWhen The Goose Mother enters, create half X Food tokens, rounded up.' };
  t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  for (let g = 0; g < 30; g++) { const d = t.decision(); if (!d) { t.passAll(); if (!t.decision()) break; continue; } t.ctl.dispatch({ type: 'answer', key: d.key, value: d.kind === 'number' ? 4 : d.kind === 'confirm' ? true : (d.options || []).filter(o => !o.disabled)[0]?.id }, { playerId: d.playerId, isHost: false }); }
  t.passAll();
  const mine = t.P(0).deck.battlefield;
  check('Goose Mother has 4 counters and X = 4 gave two Food', mine.some(x => x.castX === 4 && x.counters?.['+1/+1'] === 4) && mine.filter(x => x.token && /Food/.test(t.game.cardDefinitions[x.definitionId]?.typeLine || '')).length === 2, mine.map(x => `${x.token ? 'tok' : ''}${JSON.stringify(x.counters)}`).join(' '));
  const t2 = base(); const k = mk(t2, 0, 'battlefield', SC('Kaalia of the Vast', 'Legendary Creature — Human Cleric', 'Flying\nWhenever Kaalia attacks an opponent, you may put an Angel, Demon, or Dragon creature card from your hand onto the battlefield tapped and attacking that opponent.', { p: 2, t: 2 }));
  const trig = collectTriggers(t2.game, { type: 'attacks', sourceId: k.instanceId, controllerId: t2.P(0).playerId, defenderId: t2.P(1).playerId, targetId: null });
  check('Kaalia\'s trigger is collected when she attacks a player', trig.some(x => x.sourceId === k.instanceId), JSON.stringify(trig.map(x => x.sourceId)));
}

section('X read by an "enters" / "becomes monstrous" trigger (Arboreal Alliance, Dune Drifter, Kinetic Ooze, Hydra Broodmaster)');
{
  // Plays a card through the real game: lands in play, the card in hand with the given definition, X answered as given, other choices by `pick`.
  const castX = (def, x, pick = d => (d.options || []).filter(o => !o.disabled)[0]?.id, setup = () => {}) => {
    const t = newGame(['simic', 'simic']); t.keepAll();
    for (let i = 0; i < 8; i++) { const l = t.give(0, 'Forest', 'battlefield'); l.enteredTurn = 0; }
    setup(t);
    const c = t.give(0, 'Forest', 'hand'), nid = `b163-cast-${++uid}`;
    t.game.cardDefinitions[nid] = { ...t.game.cardDefinitions[c.definitionId], definitionId: nid, manaCost: '{X}', cmc: 0, manaValue: 0, types: ['Creature'], ...def }; c.definitionId = nid; const before = t.P(0).deck.hand.length;
    t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
    for (let g = 0; g < 30; g++) { let d = t.decision(); if (!d) { t.passAll(); d = t.decision(); if (!d) break; } t.ctl.dispatch({ type: 'answer', key: d.key, value: d.kind === 'number' ? x : d.kind === 'confirm' ? true : pick(d) }, { playerId: d.playerId, isHost: false }); }
    t.passAll();
    return { t, c, before };
  };
  const nonLand = t => t.P(0).deck.battlefield.filter(x => !/^Forest$/.test(t.game.cardDefinitions[x.definitionId]?.name || '') || x.token);
  const { t: ta } = castX({ name: 'Arboreal Alliance', typeLine: 'Enchantment', oracleText: 'When this enchantment enters, create an X/X green Treefolk creature token.' }, 3);
  const tree = ta.P(0).deck.battlefield.find(x => x.token && /Treefolk/.test(ta.game.cardDefinitions[x.definitionId]?.typeLine || ''));
  check('Arboreal Alliance cast with X = 3: a 3/3 Treefolk', !!tree && Number(ta.game.cardDefinitions[tree.definitionId].power) === 3 && Number(ta.game.cardDefinitions[tree.definitionId].toughness) === 3, JSON.stringify(tree && ta.game.cardDefinitions[tree.definitionId]));
  const { t: tz } = castX({ name: 'Arboreal Alliance', typeLine: 'Enchantment', oracleText: 'When this enchantment enters, create an X/X green Treefolk creature token.' }, 0);
  check('X = 0: no 3/3 (nothing asked, a 0/0 is not left behind)', !tz.P(0).deck.battlefield.some(x => x.token && Number(ta.game.cardDefinitions[x.definitionId]?.power) === 3));
  const dd = 'When this Vehicle enters, return target artifact or creature card with mana value X or less from your graveyard to the battlefield.';
  let offered = [];
  const { t: td } = castX({ name: 'Dune Drifter', typeLine: 'Artifact — Vehicle', oracleText: dd }, 2, d => { offered = (d.options || []).map(o => o.label || o.id); return (d.options || []).find(o => /Cheap/.test(o.label || ''))?.id || (d.options || [])[0]?.id; },
    t => { mk(t, 0, 'graveyard', SC('Cheap Bear', 'Creature — Bear', '', { p: 1, t: 1, cmc: 2 })); mk(t, 0, 'graveyard', SC('Pricey Bear', 'Creature — Bear', '', { p: 4, t: 4, cmc: 4 })); });
  check('Dune Drifter with X = 2: only the MV 2 card is offered, and it returns', offered.length === 1 && /Cheap/.test(offered[0]) && td.P(0).deck.battlefield.some(x => td.game.cardDefinitions[x.definitionId]?.name === 'Cheap Bear') && td.P(0).deck.graveyard.some(x => td.game.cardDefinitions[x.definitionId]?.name === 'Pricey Bear'), JSON.stringify(offered));
  const ko = 'This creature enters with X +1/+1 counters on it.\nWhen this creature enters, destroy up to one target artifact or enchantment with mana value X or less. If X is 5 or more, you draw a card. If X is 10 or more, double the number of +1/+1 counters on any number of other target creatures.';
  const { t: tk, before: hb } = castX({ name: 'Kinetic Ooze', typeLine: 'Creature — Ooze', power: '0', toughness: '0', oracleText: ko }, 2, d => { const o = (d.options || []).filter(x => !x.disabled); if (d.kind === 'choose-many') return []; return (o.find(x => /Cheap Relic/.test(x.label || ''))?.id) || o[0]?.id; },
    t => { mk(t, 1, 'battlefield', SC('Cheap Relic', 'Artifact', '', { cmc: 2 })); mk(t, 1, 'battlefield', SC('Big Relic', 'Artifact', '', { cmc: 5 })); });
  check('Kinetic Ooze with X = 2: the MV 2 artifact is destroyed, the MV 5 one is not, no card drawn', !tk.P(1).deck.battlefield.some(x => tk.game.cardDefinitions[x.definitionId]?.name === 'Cheap Relic') && tk.P(1).deck.battlefield.some(x => tk.game.cardDefinitions[x.definitionId]?.name === 'Big Relic') && tk.P(0).deck.hand.length === hb - 1, `${tk.P(0).deck.hand.length} vs ${hb} ${JSON.stringify(tk.P(1).deck.battlefield.map(x => tk.game.cardDefinitions[x.definitionId]?.name))}`);
  // Hydra Broodmaster: {X}{X}{G}: Monstrosity X, then X Hydras
  {
    const t = newGame(['simic', 'simic']); t.keepAll();
    for (let i = 0; i < 8; i++) { const l = t.give(0, 'Forest', 'battlefield'); l.enteredTurn = 0; }
    const c = mk(t, 0, 'battlefield', SC('Hydra Broodmaster', 'Creature — Hydra', '{X}{X}{G}: Monstrosity X.\nWhen this creature becomes monstrous, create X X/X green Hydra creature tokens.', { p: 7, t: 7 }));
    t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: 'ability-0' }, t.as(0));
    for (let g = 0; g < 30; g++) { let d = t.decision(); if (!d) { t.passAll(); d = t.decision(); if (!d) break; } t.ctl.dispatch({ type: 'answer', key: d.key, value: d.kind === 'number' ? 2 : d.kind === 'confirm' ? true : (d.options || []).filter(o => !o.disabled)[0]?.id }, { playerId: d.playerId, isHost: false }); }
    t.passAll();
    const hydras = t.P(0).deck.battlefield.filter(x => x.token && /Hydra/.test(t.game.cardDefinitions[x.definitionId]?.typeLine || ''));
    check('Hydra Broodmaster monstrosity 2: two 2/2 Hydras and 2 counters on it', hydras.length === 2 && hydras.every(h => Number(t.game.cardDefinitions[h.definitionId].power) === 2) && c.counters?.['+1/+1'] === 2, `${hydras.length} ${JSON.stringify(c.counters)}`);
  }
  for (const [n, type, txt] of [['Arboreal Alliance', 'Enchantment', 'When this enchantment enters, create an X/X green Treefolk creature token.'], ['Dune Drifter', 'Artifact — Vehicle', dd], ['Hydra Broodmaster', 'Creature — Hydra', '{X}{X}{G}: Monstrosity X.\nWhen this creature becomes monstrous, create X X/X green Hydra creature tokens.']]) {
    const r = analyzeDefinitionSupport(scryfallToDefinition({ ...SC(n, type, txt, { p: 2, t: 2 }), mana_cost: n === 'Hydra Broodmaster' ? '{3}{G}' : '{X}{G}' })); check(`${n} reads fully automatically`, r.fullyAutomated, JSON.stringify(r.unsupported));
  }
  const { t: t5, before: hb5 } = castX({ name: 'Kinetic Ooze', typeLine: 'Creature — Ooze', power: '0', toughness: '0', oracleText: ko }, 5, d => { const o = (d.options || []).filter(x => !x.disabled); return d.kind === 'choose-many' ? [] : o[0]?.id; });
  check('Kinetic Ooze with X = 5: draws a card (X is 5, read from the cast)', t5.P(0).deck.hand.length === hb5 - 1 + 1, `${t5.P(0).deck.hand.length} vs ${hb5}`);
}

section('Enter the Avatar State; Entrapment Maneuver');
{
  const txt = 'Until end of turn, target creature you control becomes an Avatar in addition to its other types and gains flying, first strike, lifelink, and hexproof.';
  const t = base(); const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Elf', '', { p: 2, t: 2 }));
  const { asked } = play(t, txt, 'Enter the Avatar State', null);
  check('only your own creatures are offered', (asked[0]?.options || []).every(o => o.id !== foe.instanceId) && (asked[0]?.options || []).some(o => o.id === bear.instanceId));
  const d = definitionFor(t.game, bear);
  check('it gains all four keywords', ['Flying', 'First strike', 'Lifelink', 'Hexproof'].every(k => hasKeyword(bear, d, k, t.game)));
  check('and is an Avatar as well as a Bear', /Avatar/.test(d.typeLine) && /Bear/.test(d.typeLine), d.typeLine);
  check('the opponent\'s creature is untouched', !hasKeyword(foe, definitionFor(t.game, foe), 'Flying', t.game));
}
{
  const txt = 'Target player sacrifices an attacking creature of their choice. You create X 1/1 white Soldier creature tokens, where X is that creature\'s toughness.';
  const t = base(); const foe = t.P(1).playerId;
  const big = mk(t, 1, 'battlefield', SC('Wall Ogre', 'Creature — Ogre', '', { p: 2, t: 5 })), idle = mk(t, 1, 'battlefield', SC('Idle', 'Creature — Elf', '', { p: 1, t: 1 }));
  t.game.combatState = { attackers: [{ playerId: foe, instanceId: big.instanceId, defenderId: t.P(0).playerId }], defenders: [t.P(0).playerId] }; big.attacking = t.P(0).playerId;
  const r = comp(txt, 'Entrapment Maneuver');
  check('compiles', r.supported, JSON.stringify(r));
  play(t, txt, 'Entrapment Maneuver', null, { 'choose-one': () => foe, 'choose-many': () => [big.instanceId] });
  check('the attacker was sacrificed, the idle creature was not', !bf(t, 1).some(c => c.instanceId === big.instanceId) && bf(t, 1).some(c => c.instanceId === idle.instanceId));
  check('you get five Soldiers (its toughness)', bf(t, 0).filter(c => c.token && /Soldier/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')).length === 5, String(bf(t, 0).filter(c => c.token).length));
}

section('Manaform Hellkite: an X/X Dragon Illusion, X = the mana spent on that spell, exiled at the next end step');
{
  const txt = 'create an X/X red Dragon Illusion creature token with flying and haste, where X is the amount of mana spent to cast that spell. Exile that token at the beginning of the next end step.';
  const r = comp(txt, 'Manaform Hellkite');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base(); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventManaSpent: 5 });
  const tok = bf(t, 0).find(c => c.token);
  const d = tok && t.game.cardDefinitions[tok.definitionId];
  check('five mana spent: a 5/5 flying haste Dragon Illusion', !!d && Number(d.power) === 5 && Number(d.toughness) === 5 && /Dragon Illusion/.test(d.typeLine) && hasKeyword(tok, d, 'Flying', t.game) && hasKeyword(tok, d, 'Haste', t.game), JSON.stringify(d));
  check('an end-of-turn exile is set up for it', (t.game.delayedEffects || t.game.delayedTriggers || []).length > 0 || JSON.stringify(r.effects).includes('exile-ids'));
  const t2 = base(); applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, eventManaSpent: 0 });
  check('a spell cast for free (0 mana spent): a 0/0 that dies, nothing stays', !bf(t2, 0).some(c => c.token && Number(t2.game.cardDefinitions[c.definitionId]?.power) > 0));
}

section('the cards read fully automatically');
for (const [n, type, txt, pt] of [
  ['Ovika, Enigma Goliath', 'Legendary Creature — Phyrexian Nightmare', 'Flying\nWard—{3}, Pay 3 life.\nWhenever you cast a noncreature spell, create X 1/1 red Phyrexian Goblin creature tokens, where X is the mana value of that spell. They gain haste until end of turn.'],
  ['Blossoming Bogbeast', 'Creature — Beast', 'Whenever this creature attacks, you gain 2 life. Then creatures you control gain trample and get +X/+X until end of turn, where X is the amount of life you gained this turn.'],
  ['Ramos, Dragon Engine', 'Legendary Artifact Creature — Dragon', "Flying\nWhenever you cast a spell, put a +1/+1 counter on Ramos for each of that spell's colors."],
  ['Maester Seymour', 'Legendary Creature — Human Elf Cleric', "At the beginning of combat on your turn, put a number of +1/+1 counters equal to Maester Seymour's power on another target creature you control."],
  ['Rionya, Fire Dancer', 'Legendary Creature — Human Wizard', "At the beginning of combat on your turn, create X tokens that are copies of another target creature you control, where X is one plus the number of instant and sorcery spells you've cast this turn. They gain haste. Exile them at the beginning of the next end step."],
  ['Kenrith, the Returned King', 'Legendary Creature — Human Noble', '{4}{B}: Put target creature card from a graveyard onto the battlefield under its owner\'s control.'],
  ['The Goose Mother', 'Legendary Creature — Bird Hydra', 'Flying\nThe Goose Mother enters with X +1/+1 counters on it.\nWhen The Goose Mother enters, create half X Food tokens, rounded up.'],
  ['Kaalia of the Vast', 'Legendary Creature — Human Cleric', 'Flying\nWhenever Kaalia attacks an opponent, you may put an Angel, Demon, or Dragon creature card from your hand onto the battlefield tapped and attacking that opponent.'],
  ['Counterbalance', 'Enchantment', 'Whenever an opponent casts a spell, you may reveal the top card of your library. If you do, counter that spell if it has the same mana value as the revealed card.'],
]) { const r = analyzeDefinitionSupport(scryfallToDefinition(SC(n, type, txt, { p: 2, t: 2 }))); check(`${n} is fully automatic`, r.fullyAutomated, JSON.stringify(r.unsupported)); }

done();
