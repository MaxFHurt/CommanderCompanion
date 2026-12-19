// Phase 14 batch 33 (agent A): popular by-hand cards (effects-b143A.js).   node tests/node/b200.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectiveToughness } from '../../src/engine/combat.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b200-def-${++uid}`;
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
const named = (t, i, name) => t.P(i).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === name);

section('compile');
const TEXTS = [
  ['Death by Dragons', 'Each player other than target player creates a 5/5 red Dragon creature token with flying.'],
  ['Blood Lust', "If target creature has toughness 5 or greater, it gets +4/-4 until end of turn. Otherwise, it gets +4/-X until end of turn, where X is its toughness minus 1."],
  ['Azorius Justiciar', 'Detain up to two target creatures your opponents control.'],
  ['Grip of Phyresis', 'Gain control of target Equipment, then create a 0/0 black Phyrexian Germ creature token and attach that Equipment to it.'],
  ['Myr Servitor', 'If this creature is on the battlefield, each player returns all cards named Myr Servitor from their graveyard to the battlefield.'],
  ['Goblin Tinkerer', 'Destroy target artifact. That artifact deals damage equal to its mana value to this creature.'],
  ['Thran Forge', 'Until end of turn, target nonartifact creature gets +1/+0 and becomes an artifact in addition to its other types.'],
  ['Mijae Djinn', 'Flip a coin. If you lose the flip, remove this creature from combat and tap it.'],
  ['Hulkling, Burgeoning Bruiser', 'If it has greater power or toughness than Hulkling, put a +1/+1 counter on Hulkling.'],
  ['Elven Warhounds', 'Put that creature on top of its owner\'s library.'],
  ['Renounce', 'Sacrifice any number of permanents. You gain 2 life for each permanent sacrificed this way.'],
  ['Lorehold Apprentice', 'Until end of turn, Spirit creatures you control gain "{T}: This creature deals 1 damage to each opponent."'],
  ['Ace, Fearless Rebel', 'You may sacrifice an artifact. When you do, put a +1/+1 counter on Ace, then it fights up to one target creature defending player controls.'],
  ['Branching Timeline', 'Reveal the top X cards of your library, where X is the number of differently named lands you control. Put all permanent cards revealed this way onto the battlefield tapped and the rest on the bottom of your library in a random order.'],
  ['Gruesome Menagerie', 'Choose a creature card with mana value 1 in your graveyard, then do the same for creature cards with mana value 2 and 3. Return those cards to the battlefield.'],
  ['Sphere of Annihilation', 'Exile this artifact, all creatures and planeswalkers with mana value less than or equal to the number of void counters on it, and all creature and planeswalker cards in graveyards with mana value less than or equal to the number of void counters on it.'],
];
for (const [n, s] of TEXTS) check(`supported: ${n}`, comp(s, n).supported, JSON.stringify(comp(s, n)));
check('near miss stays by hand: Death by Dragons for each opponent', !comp('Each player other than target opponent creates a 5/5 red Dragon creature token with flying.').supported);
check('near miss stays by hand: Blood Lust with other numbers', !comp('If target creature has toughness 5 or greater, it gets +4/-4 until end of turn. Otherwise, it gets +3/-X until end of turn, where X is its toughness minus 1.').supported);

section('Death by Dragons');
{
  const t = base();
  run(t, TEXTS[0][1], { player0: t.P(1).playerId }, 'Death by Dragons');
  check('caster gets a Dragon, the target player does not', named(t, 0, 'Dragon').length === 1 && named(t, 1, 'Dragon').length === 0, `${named(t, 0, 'Dragon').length}/${named(t, 1, 'Dragon').length}`);
}

section('Blood Lust');
{
  const t = base();
  const big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 2, t: 6 })), small = mk(t, 1, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 1, t: 3 })), one = mk(t, 1, 'battlefield', SC('One', 'Creature — Elf', '', { p: 1, t: 1 }));
  const tough = c => effectiveToughness(c, t.game.cardDefinitions[c.definitionId], t.game);
  run(t, TEXTS[1][1], { target0: big.instanceId }, 'Blood Lust');
  check('toughness 6: +4/-4 -> toughness 2', tough(big) === 2, String(tough(big)));
  run(t, TEXTS[1][1], { target0: small.instanceId }, 'Blood Lust');
  check('toughness 3: +4/-2 -> toughness 1', tough(small) === 1, String(tough(small)));
  run(t, TEXTS[1][1], { target0: one.instanceId }, 'Blood Lust');
  check('toughness 1: +4/-0 -> toughness 1', tough(one) === 1, String(tough(one)));
}

section('Azorius Justiciar');
{
  const t = base();
  const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Elf', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Elf', '', { p: 1, t: 1 })), c = mk(t, 1, 'battlefield', SC('C', 'Creature — Elf', '', { p: 1, t: 1 }));
  run(t, TEXTS[2][1], { multi0: [a.instanceId, b.instanceId] }, 'Azorius Justiciar');
  const det = x => (x.temporaryEffects || []).some(e => e.kind === 'detained') && (x.temporaryEffects || []).some(e => e.restriction === 'cant-attack-or-block');
  check('both chosen creatures are detained, the third is not', det(a) && det(b) && !det(c));
  run(t, TEXTS[2][1], { multi0: [] }, 'Azorius Justiciar');
  check('up to two: choosing none is fine', !det(c));
}

section('Grip of Phyresis');
{
  const t = base();
  const eq = mk(t, 1, 'battlefield', SC('Sword', 'Artifact — Equipment', 'Equipped creature gets +1/+1.'));
  run(t, TEXTS[3][1], { target0: eq.instanceId }, 'Grip of Phyresis');
  const germ = named(t, 0, 'Germ')[0], sword = named(t, 0, 'Sword')[0];
  check('control of the Equipment changed', !!sword && named(t, 1, 'Sword').length === 0);
  check('a Germ was made and the Equipment is attached to it', !!germ && sword?.attachedTo === germ.instanceId, JSON.stringify({ germ: germ?.instanceId, att: sword?.attachedTo }));
}

section('Myr Servitor');
{
  const t = base();
  const src = mk(t, 0, 'battlefield', SC('Myr Servitor', 'Artifact Creature — Myr', '', { p: 1, t: 1 }));
  mk(t, 0, 'graveyard', SC('Myr Servitor', 'Artifact Creature — Myr', '', { p: 1, t: 1 })); mk(t, 1, 'graveyard', SC('Myr Servitor', 'Artifact Creature — Myr', '', { p: 1, t: 1 })); mk(t, 1, 'graveyard', SC('Other', 'Creature — Elf', '', { p: 1, t: 1 }));
  run(t, TEXTS[4][1], { sourceId: src.instanceId }, 'Myr Servitor');
  check('each player gets their own named card back, others stay', named(t, 0, 'Myr Servitor').length === 2 && named(t, 1, 'Myr Servitor').length === 1 && t.P(1).deck.graveyard.length === 1, `${named(t, 0, 'Myr Servitor').length}/${named(t, 1, 'Myr Servitor').length}/${t.P(1).deck.graveyard.length}`);
  const t2 = base();
  mk(t2, 1, 'graveyard', SC('Myr Servitor', 'Artifact Creature — Myr', '', { p: 1, t: 1 }));
  run(t2, TEXTS[4][1], { sourceId: 'gone' }, 'Myr Servitor');
  check('source gone: nothing returns', named(t2, 1, 'Myr Servitor').length === 0);
}

section('Goblin Tinkerer');
{
  const t = base();
  const tink = mk(t, 0, 'battlefield', SC('Goblin Tinkerer', 'Creature — Goblin Artificer', '', { p: 1, t: 4 }));
  const art = mk(t, 1, 'battlefield', SC('Trinket', 'Artifact', '', { cmc: 3 }));
  run(t, TEXTS[5][1], { sourceId: tink.instanceId, target0: art.instanceId }, 'Goblin Tinkerer');
  check('artifact destroyed and 3 damage dealt to the Tinkerer', named(t, 1, 'Trinket').length === 0 && Number(tink.damageMarked || 0) === 3, `${named(t, 1, 'Trinket').length} / ${tink.damageMarked}`);
  const t2 = base();
  const tink2 = mk(t2, 0, 'battlefield', SC('Goblin Tinkerer', 'Creature — Goblin Artificer', '', { p: 1, t: 4 }));
  const tok = mk(t2, 1, 'battlefield', SC('Trinket', 'Artifact', '', { cmc: 2 }));
  run(t2, TEXTS[5][1], { sourceId: tink2.instanceId, target0: tok.instanceId }, 'Goblin Tinkerer');
  check('a second artifact (mana value 2) deals 2', Number(tink2.damageMarked || 0) === 2, String(tink2.damageMarked));
}

section('Thran Forge');
{
  const t = base();
  const c = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, TEXTS[6][1], { target0: c.instanceId }, 'Thran Forge');
  const d = t.game.cardDefinitions[c.definitionId];
  check('+1/+0 and an artifact too', (c.temporaryEffects || []).some(e => e.kind === 'pt' && e.power === 1) && (c.temporaryEffects || []).some(e => e.kind === 'animate' && (e.addTypes || []).includes('Artifact')), JSON.stringify(c.temporaryEffects));
}

section('Mijae Djinn');
{
  const t = base(); const j = mk(t, 0, 'battlefield', SC('Mijae Djinn', 'Creature — Djinn', '', { p: 6, t: 6 }));
  const real = Math.random; Math.random = () => 0.9;
  try { run(t, TEXTS[7][1], { sourceId: j.instanceId }, 'Mijae Djinn'); } finally { Math.random = real; }
  check('lost flip: tapped', !!j.tapped);
  const t2 = base(); const j2 = mk(t2, 0, 'battlefield', SC('Mijae Djinn', 'Creature — Djinn', '', { p: 6, t: 6 }));
  Math.random = () => 0.1;
  try { run(t2, TEXTS[7][1], { sourceId: j2.instanceId }, 'Mijae Djinn'); } finally { Math.random = real; }
  check('won flip: stays untapped', !j2.tapped);
}

section('Hulkling');
{
  const t = base(); const h = mk(t, 0, 'battlefield', SC('Hulkling, Burgeoning Bruiser', 'Legendary Creature — Kree Skrull Hero', '', { p: 2, t: 2 }));
  const big = mk(t, 0, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 3, t: 1 })), small = mk(t, 0, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 1, t: 1 }));
  run(t, TEXTS[8][1], { sourceId: h.instanceId, eventCard: small.instanceId }, TEXTS[8][0]);
  check('smaller creature: no counter', Number(h.counters?.['+1/+1'] || 0) === 0);
  run(t, TEXTS[8][1], { sourceId: h.instanceId, eventCard: big.instanceId }, TEXTS[8][0]);
  check('creature with greater power: counter', Number(h.counters?.['+1/+1'] || 0) === 1, JSON.stringify(h.counters));
}

section('Elven Warhounds');
{
  const t = base(); const w = mk(t, 0, 'battlefield', SC('Elven Warhounds', 'Creature — Dog', '', { p: 3, t: 3 })), blk = mk(t, 1, 'battlefield', SC('Blocker', 'Creature — Elf', '', { p: 1, t: 1 }));
  const b = triggerBindings(t.game, { sourceId: w.instanceId, abilityText: 'Whenever this creature becomes blocked by a creature, put that creature on top of its owner\'s library.', event: { type: 'blocks', attackerId: w.instanceId, blockerId: blk.instanceId, sourceId: blk.instanceId, controllerId: t.P(1).playerId } });
  check('"that creature" is the blocker', b.thatCard === blk.instanceId, JSON.stringify(b.thatCard));
  const r = comp(TEXTS[9][1], 'Elven Warhounds'); applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('the blocker is on top of its owner\'s library', t.P(1).deck.remainingLibrary[0]?.instanceId === blk.instanceId && !t.P(1).deck.battlefield.some(c => c.instanceId === blk.instanceId));
}

section('Renounce');
{
  const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Elf', '', { p: 1, t: 1 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Elf', '', { p: 1, t: 1 })), c = mk(t, 0, 'battlefield', SC('C', 'Creature — Elf', '', { p: 1, t: 1 }));
  const life = t.P(0).life, n0 = t.P(0).deck.battlefield.length;
  run(t, TEXTS[10][1], { cards0: [a.instanceId, b.instanceId] }, 'Renounce');
  check('two sacrificed, 4 life', t.P(0).deck.battlefield.length === n0 - 2 && t.P(0).life === life + 4 && t.P(0).deck.battlefield.some(x => x.instanceId === c.instanceId), `${t.P(0).life - life}`);
  const life2 = t.P(0).life; run(t, TEXTS[10][1], { cards0: [] }, 'Renounce');
  check('any number includes none', t.P(0).life === life2);
}

section('Sphere of Annihilation');
{
  const t = base();
  const sp = mk(t, 0, 'battlefield', SC('Sphere of Annihilation', 'Artifact')); sp.counters = { void: 2 };
  const lo = mk(t, 1, 'battlefield', SC('Low', 'Creature — Elf', '', { p: 1, t: 1, cmc: 2 })), hi = mk(t, 1, 'battlefield', SC('High', 'Creature — Elf', '', { p: 1, t: 1, cmc: 3 })), land = mk(t, 1, 'battlefield', SC('Rock', 'Artifact', '', { cmc: 0 }));
  const glo = mk(t, 1, 'graveyard', SC('GLow', 'Creature — Elf', '', { p: 1, t: 1, cmc: 1 })), ghi = mk(t, 1, 'graveyard', SC('GHigh', 'Creature — Elf', '', { p: 1, t: 1, cmc: 5 })), gs = mk(t, 0, 'graveyard', SC('Bolt', 'Instant', '', { cmc: 0 }));
  run(t, TEXTS[15][1], { sourceId: sp.instanceId }, 'Sphere of Annihilation');
  const inEx = c => t.P(1).deck.exile.some(x => x.instanceId === c.instanceId);
  check('creatures up to MV 2 exiled (battlefield and graveyard)', inEx(lo) && inEx(glo));
  check('higher MV and non-creatures stay', t.P(1).deck.battlefield.some(x => x.instanceId === hi.instanceId) && t.P(1).deck.battlefield.some(x => x.instanceId === land.instanceId) && t.P(1).deck.graveyard.some(x => x.instanceId === ghi.instanceId) && t.P(0).deck.graveyard.some(x => x.instanceId === gs.instanceId));
  check('the Sphere itself is exiled', t.P(0).deck.exile.some(x => x.instanceId === sp.instanceId));
}

section('Lorehold Apprentice');
{
  const t = base();
  const sp = mk(t, 0, 'battlefield', SC('Ghost', 'Creature — Spirit', '', { p: 1, t: 1 })), el = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 })), osp = mk(t, 1, 'battlefield', SC('Their Ghost', 'Creature — Spirit', '', { p: 1, t: 1 }));
  run(t, TEXTS[11][1], {}, 'Lorehold Apprentice');
  check('only my Spirit gains the ability', (sp.temporaryGrants || []).length === 1 && !(el.temporaryGrants || []).length && !(osp.temporaryGrants || []).length, JSON.stringify([sp.temporaryGrants, el.temporaryGrants, osp.temporaryGrants]));
}

section('Ace, Fearless Rebel');
{
  const mkAce = () => { const t = base(); const ace = mk(t, 0, 'battlefield', SC('Ace, Fearless Rebel', 'Legendary Creature — Human Rebel', '', { p: 3, t: 3 })); const art = mk(t, 0, 'battlefield', SC('Gem', 'Artifact')); const foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Elf', '', { p: 1, t: 6 })); return { t, ace, art, foe }; };
  { const { t, ace, art, foe } = mkAce();
    run(t, TEXTS[12][1], { sourceId: ace.instanceId, mayDo0: true, cards0: [art.instanceId], target0: foe.instanceId }, 'Ace, Fearless Rebel');
    check('sacrificed: counter, then fight', !t.P(0).deck.battlefield.some(c => c.instanceId === art.instanceId) && Number(ace.counters?.['+1/+1'] || 0) === 1 && Number(foe.damageMarked || 0) === 4 && Number(ace.damageMarked || 0) === 1, JSON.stringify({ c: ace.counters, d: foe.damageMarked, a: ace.damageMarked })); }
  { const { t, ace, art, foe } = mkAce();
    run(t, TEXTS[12][1], { sourceId: ace.instanceId, mayDo0: false, target0: foe.instanceId }, 'Ace, Fearless Rebel');
    check('declined: nothing happens', t.P(0).deck.battlefield.some(c => c.instanceId === art.instanceId) && !Number(ace.counters?.['+1/+1'] || 0) && !Number(foe.damageMarked || 0)); }
  { const { t, ace, art } = mkAce();
    run(t, TEXTS[12][1], { sourceId: ace.instanceId, mayDo0: true, cards0: [art.instanceId], target0: null }, 'Ace, Fearless Rebel');
    check('sacrificed, no fight target: still the counter', Number(ace.counters?.['+1/+1'] || 0) === 1 && !Number(ace.damageMarked || 0)); }
}

section('Branching Timeline');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')); mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')); mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island')); mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  const lib = t.P(0).deck.remainingLibrary; const n0 = lib.length;
  const a = mk(t, 0, 'library', SC('Perm A', 'Creature — Elf', '', { p: 1, t: 1 })), b = mk(t, 0, 'library', SC('Spell B', 'Instant')); lib.splice(lib.indexOf(a), 1); lib.splice(lib.indexOf(b), 1); lib.unshift(b); lib.unshift(a);
  run(t, TEXTS[13][1], {}, 'Branching Timeline');
  const onBf = t.P(0).deck.battlefield.find(c => c.instanceId === a.instanceId);
  check('two differently named lands: two cards revealed, the permanent enters tapped', !!onBf && onBf.tapped === true);
  check('the instant goes to the bottom, not the graveyard', lib[lib.length - 1]?.instanceId === b.instanceId && !t.P(0).deck.graveyard.some(c => c.instanceId === b.instanceId));
  check('library lost one card net of the bottomed one', lib.length === n0 - 1, `${n0} -> ${lib.length}`);
}

section('Gruesome Menagerie');
{
  const t = base();
  const c1 = mk(t, 0, 'graveyard', SC('One', 'Creature — Elf', '', { p: 1, t: 1, cmc: 1 })), c2 = mk(t, 0, 'graveyard', SC('Two', 'Creature — Elf', '', { p: 1, t: 1, cmc: 2 })), c3 = mk(t, 0, 'graveyard', SC('Three', 'Creature — Elf', '', { p: 1, t: 1, cmc: 3 }));
  run(t, TEXTS[14][1], { grave0: c1.instanceId, grave1: c2.instanceId, grave2: null }, 'Gruesome Menagerie');
  const on = c => t.P(0).deck.battlefield.some(x => x.instanceId === c.instanceId);
  check('chosen cards return, a missing choice is skipped', on(c1) && on(c2) && !on(c3));
}

done();
