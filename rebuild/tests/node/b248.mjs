// Phase 15 batch 49 (agent A): Malamet Battle Glyph, Beastie Beatdown, Outmuscle, Salvager of Ruin, Killer, Tzaangor Shaman, Genestealer Patriarch
// (effects-b159A.js).   node tests/node/b248.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(48);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b248-def-${++uid}`;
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
const G = t => t.game;
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const ev = t => e => queueTriggers(G(t), e);
const cast = (t, text, bindings = {}, name = 'Test Card', who = 0) => { const r = comp(text, name); applyEffects(G(t), t.P(who).playerId, r.effects, { sourceId: bindings.sourceId ?? null, onEvent: ev(t), ...bindings }); return r; };
const bear = (t, i, p = 2, tt = 2, type = 'Creature — Bear', text = '') => mk(t, i, 'battlefield', SC('Bear', type, text, { p, t: tt }));
const pw = (t, c) => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game);
const tough = (t, c) => effectiveToughness(c, t.game.cardDefinitions[c.definitionId], t.game);
const cnt = c => Number(c.counters?.['+1/+1'] || 0);
const inZone = (t, i, zone, c) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);

const MAL = "Choose target creature you control and target creature you don't control. If the creature you control entered this turn, put a +1/+1 counter on it. Then those creatures fight each other.";
const BEA = 'Choose target creature you control and target creature an opponent controls. Delirium — If there are four or more card types among cards in your graveyard, put two +1/+1 counters on the creature you control. The creature you control deals damage equal to its power to the creature an opponent controls.';
const OUT = "Put a +1/+1 counter on target creature you control, then it fights target creature you don't control. Adamant — If at least three green mana was spent to cast this spell, the creature you control gains indestructible until end of turn.";
const SAL = 'Choose target permanent card in your graveyard that was put there from the battlefield this turn. Return it to your hand.';
const KIL = 'Killer deals 3 damage to target creature and each other creature that shares a creature type with it.';

section('compile: the wordings read');
for (const [n, s] of [['Malamet', MAL], ['Beastie', BEA], ['Outmuscle', OUT], ['Salvager', SAL], ['Killer', KIL], ['Tzaangor', 'Copy the next instant or sorcery spell you cast this turn when you cast it. You may choose new targets for the copy.'], ['Genestealer', "You create a token that's a copy of that creature, except it's a Tyranid in addition to its other types."]]) {
  const r = comp(s, n === 'Killer' ? 'Coward // Killer' : 'Test Card'); check(`supported: ${n}`, r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
}
check('near miss: a different rider stays by hand', !comp("You create a token that's a copy of that creature, except it's a Tyranid in addition to its other types and it has flying.").supported);
check('near miss: Killer by colour is still the old reading', comp('Test Card deals 3 damage to target creature and each other creature that shares a color with it.').effects[0]?.kind === 'b149B-radiance');

section('Malamet Battle Glyph');
for (const fresh of [true, false]) {
  const t = base(); const mine = bear(t, 0, 2, 2), foe = bear(t, 1, 1, 5);
  mine.enteredTurn = fresh ? Number(G(t).turnNumber || 0) : 0;
  cast(t, MAL, { target0: mine.instanceId, target1: foe.instanceId });
  check(`${fresh ? 'entered this turn' : 'was there before'}: counter ${fresh ? 'added' : 'not added'}`, cnt(mine) === (fresh ? 1 : 0), JSON.stringify(mine.counters));
  check('they fight: the foe took the creature\'s power', Number(foe.damageMarked || 0) === (fresh ? 3 : 2), `${foe.damageMarked}`);
  check('they fight: my creature took 1', Number(mine.damageMarked || 0) === 1, `${mine.damageMarked}`);
}

section('Beastie Beatdown');
for (const delirium of [true, false]) {
  const t = base(); const mine = bear(t, 0, 2, 2), foe = bear(t, 1, 1, 9);
  const gy = (types) => { for (const ty of types) { const c = mk(t, 0, 'graveyard', SC('G' + ty, ty)); } };
  gy(delirium ? ['Creature', 'Land', 'Instant', 'Sorcery'] : ['Creature', 'Land', 'Instant']);
  cast(t, BEA, { target0: mine.instanceId, target1: foe.instanceId });
  check(`${delirium ? 'four types' : 'three types'}: counters ${delirium ? 'two' : 'none'}`, cnt(mine) === (delirium ? 2 : 0), JSON.stringify(mine.counters));
  check('the foe is dealt damage equal to power (counters included)', Number(foe.damageMarked || 0) === (delirium ? 4 : 2), `${foe.damageMarked}`);
  check('my creature takes nothing (it only deals damage)', Number(mine.damageMarked || 0) === 0, `${mine.damageMarked}`);
}

section('Outmuscle');
for (const g of [3, 2]) {
  const t = base(); const mine = bear(t, 0, 2, 2), foe = bear(t, 1, 1, 9);
  const sp = mk(t, 0, 'hand', SC('Outmuscle', 'Sorcery')); sp.colorCounts = { G: g };
  cast(t, OUT, { target0: mine.instanceId, target1: foe.instanceId, sourceId: sp.instanceId });
  check(`${g} green: counter then fight (foe took 3, mine took 1)`, cnt(mine) === 1 && Number(foe.damageMarked || 0) === 3 && Number(mine.damageMarked || 0) === 1, `${cnt(mine)} ${foe.damageMarked} ${mine.damageMarked}`);
  const ind = (mine.grantedKeywords || mine.temporaryKeywords || []);
  check(`${g} green: indestructible ${g >= 3 ? 'granted' : 'not granted'}`, JSON.stringify(mine).includes('indestructible') === (g >= 3), JSON.stringify(Object.keys(mine)).slice(0, 200));
}

section('Salvager of Ruin');
{
  const t = base(); const a = bear(t, 0), b = bear(t, 0), old = mk(t, 0, 'graveyard', SC('Old Relic', 'Artifact'));
  moveCard(G(t), a.instanceId, 'graveyard', { onEvent: ev(t), moveReason: 'destroy' });
  const r = comp(SAL, 'Salvager of Ruin');
  check('requirement is a mandatory graveyard pick', r.requirements.length === 1 && r.requirements[0].required === true && r.requirements[0].fromBfTurn === true, JSON.stringify(r.requirements));
  applyEffects(G(t), t.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t), b159Agy: [a.instanceId] });
  check('the creature that died this turn is back in hand', inZone(t, 0, 'hand', a) && !inZone(t, 0, 'graveyard', a));
  check('an older graveyard card is untouched', inZone(t, 0, 'graveyard', old));
}

section('Killer (shares a creature type)');
{
  const t = base();
  const goblin = bear(t, 1, 2, 5, 'Creature — Goblin Warrior'), shaman = bear(t, 1, 2, 5, 'Creature — Goblin Shaman'), elf = bear(t, 0, 2, 5, 'Creature — Elf Druid');
  const ling = bear(t, 0, 2, 5, 'Creature — Shapeshifter', 'Changeling');
  const art = mk(t, 1, 'battlefield', SC('Golem Relic', 'Artifact — Goblin'));
  cast(t, KIL, { target0: goblin.instanceId }, 'Coward // Killer');
  check('the target takes 3', Number(goblin.damageMarked || 0) === 3, `${goblin.damageMarked}`);
  check('another Goblin takes 3', Number(shaman.damageMarked || 0) === 3, `${shaman.damageMarked}`);
  check('a changeling takes 3', Number(ling.damageMarked || 0) === 3, `${ling.damageMarked}`);
  check('an Elf takes none', Number(elf.damageMarked || 0) === 0, `${elf.damageMarked}`);
  check('a non-creature artifact takes none', Number(art.damageMarked || 0) === 0);
}

section('Tzaangor Shaman: copies only the next instant or sorcery');
{
  const t = base(); const me = t.P(0);
  cast(t, 'Copy the next instant or sorcery spell you cast this turn when you cast it. You may choose new targets for the copy.');
  const perm = (me.temporaryPermissions || []).find(p => p.kind === 'b159A-next-copy');
  check('a permission is kept for this turn', !!perm && perm.types === 'Instant|Sorcery', JSON.stringify(me.temporaryPermissions));
}
const castT = () => {
  const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
  const settle = () => { for (let g = 0; g < 30; g++) { const d = t.decision(); if (!d) break; const open = (d.options || []).filter(o => !o.disabled); const v = d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : open[0]?.id; const x = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false }); if (!x.ok) throw new Error(x.error); } };
  for (let i = 0; i < 6; i++) t.give(0, 'Forest', 'battlefield');
  const spell = (name, type, text, cost = '{G}', mv = 1) => { const c = t.give(0, 'Island', 'hand'); t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], name, typeLine: type, manaCost: cost, manaValue: mv, cmc: mv, oracleText: text }; return c; };
  return { t, settle, spell, cast: c => { t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); settle(); } };

};
{
  const r = comp('Copy the next instant or sorcery spell you cast this turn when you cast it. You may choose new targets for the copy.', 'Tzaangor Shaman');
  const { t, spell, cast } = castT();
  const bear2 = t.give(0, 'Grizzly Bears', 'hand'), a = spell('Cantrip A', 'Instant', 'Draw a card.'), b = spell('Cantrip B', 'Sorcery', 'Draw a card.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  cast(bear2);
  check('a creature spell does not use it up and is not copied', (t.P(0).temporaryPermissions || []).some(x => x.kind === 'b159A-next-copy'));
  const h0 = t.P(0).deck.hand.length;
  cast(a);
  check('the next instant is copied: two draws', t.P(0).deck.hand.length - (h0 - 1) === 2, `${h0} -> ${t.P(0).deck.hand.length}`);
  check('the permission is used up', !(t.P(0).temporaryPermissions || []).some(x => x.kind === 'b159A-next-copy'));
  const h1 = t.P(0).deck.hand.length;
  cast(b);
  check('the sorcery after that is not copied: one draw', t.P(0).deck.hand.length - (h1 - 1) === 1, `${h1} -> ${t.P(0).deck.hand.length}`);
}

section('Genestealer Patriarch: a creature with an infection counter dies');
{
  const gp = (t) => mk(t, 0, 'battlefield', SC('Genestealer Patriarch', 'Creature — Tyranid', "Whenever this creature attacks, put an infection counter on target creature defending player controls.\nWhenever a creature with an infection counter on it dies, you create a token that's a copy of that creature, except it's a Tyranid in addition to its other types.", { p: 3, t: 3 }));
  for (const inf of [true, false]) {
    const t = base(); gp(t);
    const victim = bear(t, 1, 2, 2, 'Creature — Bear Warrior'); if (inf) victim.counters = { infection: 1 };
    moveCard(G(t), victim.instanceId, 'graveyard', { onEvent: ev(t), moveReason: 'destroy' });
    const rows = (G(t).pendingTriggers || []).filter(x => x.compiled?.effects?.length);
    check(`${inf ? 'with' : 'without'} a counter: ${inf ? 'one trigger' : 'no trigger'}`, rows.length === (inf ? 1 : 0), JSON.stringify((G(t).pendingTriggers || []).map(x => x.abilityText)));
    if (inf) {
      for (const row of G(t).pendingTriggers.splice(0)) resolveTrigger(G(t), row, triggerBindings(G(t), row));
      const tok = t.P(0).deck.battlefield.find(c => c.token);
      const tl = tok && definitionFor(t.game, tok)?.typeLine;
      check('you get a token copy of the dead creature', !!tok && /Bear/.test(tl || '') && /Warrior/.test(tl || ''), tl);
      check('the copy is also a Tyranid', /Tyranid/.test(tl || ''), tl);
      check('the original card stays in its owner\'s graveyard', t.P(1).deck.graveyard.some(c => c.instanceId === victim.instanceId));
    }
  }
}
section('Random Encounter: shuffle, mill four, creatures in with haste, back to hand at the end step');
{
  const RE = "Shuffle your library, then mill four cards. Put each creature card milled this way onto the battlefield. They gain haste. At the beginning of the next end step, return those creatures to their owner's hand.";
  check('compiles', comp(RE, 'Random Encounter').supported);
  const t = base(); const me = t.P(0);
  const c1 = mk(t, 0, 'library', SC('Elf A', 'Creature — Elf', '', { p: 1, t: 1 })), l1 = mk(t, 0, 'library', SC('Forest X', 'Land')), c2 = mk(t, 0, 'library', SC('Elf B', 'Creature — Elf', '', { p: 2, t: 2 })), i1 = mk(t, 0, 'library', SC('Bolt X', 'Instant'));
  const keep = mk(t, 0, 'library', SC('Fifth Card', 'Creature — Elf', '', { p: 5, t: 5 }));
  me.deck.remainingLibrary = [c1, l1, c2, i1, keep];   // exactly these five; the shuffle decides which four are milled
  cast(t, RE, {}, 'Random Encounter');
  const milled = [c1, l1, c2, i1, keep].filter(c => !me.deck.remainingLibrary.some(x => x.instanceId === c.instanceId));
  check('exactly four cards left the library', milled.length === 4, String(milled.length));
  const onBf = milled.filter(c => inZone(t, 0, 'battlefield', c)), inGy = milled.filter(c => inZone(t, 0, 'graveyard', c));
  check('every milled creature is on the battlefield, every other milled card in the graveyard', onBf.every(c => /Creature/.test(t.game.cardDefinitions[c.definitionId].typeLine)) && inGy.every(c => !/Creature/.test(t.game.cardDefinitions[c.definitionId].typeLine)) && onBf.length + inGy.length === 4, `${onBf.length}/${inGy.length}`);
  check('the creature still in the library never came in', !inZone(t, 0, 'battlefield', keep) || milled.includes(keep));
  check('they have haste', onBf.length > 0 && onBf.every(c => cardHasKeyword(c, t.game.cardDefinitions[c.definitionId], 'Haste', t.game)));
  check('one delayed return is waiting', (t.game.delayedTriggers || []).length === 1, JSON.stringify(t.game.delayedTriggers));
  t.game.pendingTriggers = [];
  queueTriggers(t.game, { type: 'end-step', playerId: me.playerId });
  for (let tr; (tr = t.game.pendingTriggers.shift());) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ev(t) });
  check('at the end step they return to hand', onBf.every(c => inZone(t, 0, 'hand', c) && !inZone(t, 0, 'battlefield', c)), onBf.map(c => c.zone).join());
  check('the non-creatures stay in the graveyard', inGy.every(c => inZone(t, 0, 'graveyard', c)));
}

section('Witch Hunt: a random opponent gains control');
{
  const t = base();
  const wh = mk(t, 0, 'battlefield', SC('Witch Hunt', 'Enchantment'));
  const r = comp('Target opponent chosen at random gains control of this enchantment.', 'Witch Hunt');
  check('compiles with no target asked', r.supported && r.requirements.length === 0, JSON.stringify(r));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: wh.instanceId, onEvent: ev(t) });
  check('the only opponent now controls it', t.P(1).deck.battlefield.some(c => c.instanceId === wh.instanceId) || (t.P(0).deck.battlefield.find(c => c.instanceId === wh.instanceId)?.controllerId === t.P(1).playerId), JSON.stringify(wh.controllerId));
}

section('Corrupted Grafstone: mana of a color of a card in your graveyard');
{
  const GRAF = 'Choose a color of a card in your graveyard. Add one mana of that color.';
  check('compiles', comp(GRAF, 'Corrupted Grafstone').supported);
  const run1 = (gy, pick) => {
    const t = base();
    const c = mk(t, 0, 'battlefield', SC('Corrupted Grafstone', 'Artifact', 'This artifact enters tapped.\n{T}: ' + GRAF));
    for (const [n, col] of gy) mk(t, 0, 'graveyard', SC(n, col ? 'Creature — Bear' : 'Artifact', '', { colors: col ? [col] : [], p: 1, t: 1 }));
    let offered = null, err = null;
    try {
      t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: 'ability-0' }, t.as(0));
      for (let g = 0; g < 5; g++) { const d = t.decision(); if (!d) break; offered = (d.options || []).map(o => o.id); t.ctl.dispatch({ type: 'answer', key: d.key, value: pick }, t.as(0)); }
    } catch (e) { err = e.message; }
    return { t, c, offered, err, pool: { ...(t.P(0).mana?.floating || {}) } };
  };
  const a = run1([['Red Bear', 'R'], ['Green Bear', 'G'], ['Relic', null]], 'G');
  check('only the colors in the graveyard are offered (R, G; not colorless, not the others)', JSON.stringify(a.offered) === JSON.stringify(['R', 'G']), `${JSON.stringify(a.offered)} ${a.err}`);
  check('the chosen color is added and it taps', a.pool.G === 1 && !a.pool.R && a.c.tapped, JSON.stringify(a.pool));
  const b = run1([['Red Bear', 'R']], 'R');
  check('one color in the graveyard: no question, that color', b.offered === null && b.pool.R === 1, `${JSON.stringify(b.offered)} ${JSON.stringify(b.pool)} ${b.err}`);
  const c = run1([['Relic', null]], 'R');
  check('only a colorless card: no mana and it does not tap', !Object.values(c.pool).some(v => v > 0) && !c.c.tapped, `${JSON.stringify(c.pool)} ${c.err}`);
}

section('Jurin, Leading the Charge: +1/+0 per creature the attacked player controls');
{
  const J = 'Each creature you control attacking a player gets +1/+0 until end of turn for each creature that player controls.';
  check('compiles', comp(J, 'Jurin, Leading the Charge').supported);
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
  const a = mk(t, 0, 'battlefield', SC('Atk A', 'Creature — Elf', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('Atk B', 'Creature — Elf', '', { p: 2, t: 2 })), pwk = mk(t, 0, 'battlefield', SC('Atk C', 'Creature — Elf', '', { p: 2, t: 2 })), idle = mk(t, 0, 'battlefield', SC('Idle', 'Creature — Elf', '', { p: 2, t: 2 }));
  for (let i = 0; i < 3; i++) mk(t, 1, 'battlefield', SC('P1 guy', 'Creature — Bear', '', { p: 1, t: 1 }));
  mk(t, 2, 'battlefield', SC('P2 guy', 'Creature — Bear', '', { p: 1, t: 1 }));
  const p1 = t.P(1).playerId, p2 = t.P(2).playerId;
  t.game.combatState = { attackers: [
    { playerId: t.P(0).playerId, instanceId: a.instanceId, defenderId: p1, targetId: null },
    { playerId: t.P(0).playerId, instanceId: b.instanceId, defenderId: p2, targetId: null },
    { playerId: t.P(0).playerId, instanceId: pwk.instanceId, defenderId: p1, targetId: 'some-planeswalker' }], defenders: [p1, p2], blocks: {}, damage: [], waitingFor: null, resolved: false };
  cast(t, J, {}, 'Jurin, Leading the Charge');
  check('attacking the player with 3 creatures: +3', pw(t, a) === 5, `${pw(t, a)}`);
  check('attacking the player with 1 creature: +1', pw(t, b) === 3, `${pw(t, b)}`);
  check('attacking a planeswalker: no bonus', pw(t, pwk) === 2, `${pw(t, pwk)}`);
  check('a creature that is not attacking: no bonus', pw(t, idle) === 2, `${pw(t, idle)}`);
  check('toughness is unchanged', tough(t, a) === 2, `${tough(t, a)}`);
}

done();
