// Phase 14 batch 39 (agent B): radiance / same-name damage, "destroy if its stat <= count", counters on the target, player + each creature
// damage, "it deals N to target creature and N to you", three-token sentence.   node tests/node/b219.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(19);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mc || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b219-def-${++uid}`;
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
const play = (t, text, name, bindings = {}) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const onBf = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
const crea = (t, i, name, colors, p = 2, th = 5, extra = {}) => mk(t, i, 'battlefield', SC(name, 'Creature — Test', '', { colors, p, t: th, ...extra }));
const dmg = c => Number(c.damageMarked || 0);

section('compile');
for (const [txt, nm] of [
  ['Radiance — Cleansing Beam deals 2 damage to target creature and each other creature that shares a color with it.', 'Cleansing Beam'],
  ['Radiance — Brightflame deals X damage to target creature and each other creature that shares a color with it. You gain life equal to the damage dealt this way.', 'Brightflame'],
  ['This creature deals 1 damage to target creature and each other creature with the same name as that creature.', 'Izzet Staticaster'],
  ['Destroy target nonblack creature if its toughness is less than or equal to the number of cards in your graveyard.', 'Ghastly Demise'],
  ['Destroy target nonland permanent if another permanent with the same name is on the battlefield. Draw a card.', 'Winnow'],
  ['Exile target creature or planeswalker. You gain life equal to the number of counters on it.', 'Flay Essence'],
  ['Radiating Lightning deals 3 damage to target player and 1 damage to each creature that player controls.', 'Radiating Lightning'],
  ["Chandra's Fury deals 4 damage to target player or planeswalker and 1 damage to each creature that player or that planeswalker's controller controls.", "Chandra's Fury"],
  ['it deals 1 damage to target creature and 1 damage to you.', 'Forge Devil'],
  ['This creature deals X damage to target creature and X damage to you, where X is the number of Goblins on the battlefield.', 'Sparksmith'],
]) check(`supported: ${nm}`, comp(txt, nm).supported, JSON.stringify(comp(txt, nm)));
// near misses stay by hand
check('Radiating Lightning with a planeswalker-only second half stays by hand', !comp('Radiating Lightning deals 3 damage to target player and 1 damage to each creature that planeswalker controls.', 'Radiating Lightning').supported);
check('"or less" with a different comparison source is not read', !comp('Destroy target creature if its toughness is less than or equal to its power.', 'X').effects.some(e => e.test === 'b149B-cmp'));

section('radiance: shares a color');
{
  const t = base(), foe = 1;
  const tgt = crea(t, foe, 'Red Wall', ['R']), red2 = crea(t, foe, 'Red Two', ['R']), rg = crea(t, 0, 'Red Green', ['R', 'G']), grn = crea(t, foe, 'Green', ['G']), col = crea(t, foe, 'Golem', []);
  const r = comp('Radiance — Cleansing Beam deals 2 damage to target creature and each other creature that shares a color with it.', 'Cleansing Beam');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: tgt.instanceId });
  check('target takes 2', dmg(tgt) === 2); check('other red creature takes 2', dmg(red2) === 2); check('two-coloured creature (any controller) takes 2', dmg(rg) === 2);
  check('green creature and colorless creature untouched', dmg(grn) === 0 && dmg(col) === 0);
  const t2 = base(); const g2 = crea(t2, 1, 'Golem', []), o2 = crea(t2, 1, 'Golem 2', []);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: g2.instanceId });
  check('colorless target: only the target is hit', dmg(g2) === 2 && dmg(o2) === 0);
}
section('radiance: life gain, X');
{
  const t = base();
  const tgt = crea(t, 1, 'Red Wall', ['R'], 2, 9), r2 = crea(t, 1, 'Red Two', ['R'], 2, 9), l0 = t.P(0).life;
  const r = comp('Radiance — Brightflame deals X damage to target creature and each other creature that shares a color with it. You gain life equal to the damage dealt this way.', 'Brightflame');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 3, [r.requirements.find(q => q.kind === 'target').bind]: tgt.instanceId });
  check('Brightflame X=3: both take 3, gain 6', dmg(tgt) === 3 && dmg(r2) === 3 && t.P(0).life === l0 + 6, `${dmg(tgt)} ${dmg(r2)} ${t.P(0).life - l0}`);
}
section('same name');
{
  const t = base();
  const a = crea(t, 1, 'Soldier', ['W']), b = crea(t, 0, 'Soldier', ['W']), c = crea(t, 1, 'Soldier Captain', ['W']);
  const r = comp('This creature deals 1 damage to target creature and each other creature with the same name as that creature.', 'Izzet Staticaster');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId });
  check('every Soldier takes 1, the differently named one does not', dmg(a) === 1 && dmg(b) === 1 && dmg(c) === 0);
}
section('destroy if stat <= count');
{
  const txt = 'Destroy target nonblack creature if its toughness is less than or equal to the number of cards in your graveyard.';
  const t = base(); for (let i = 0; i < 3; i++) mk(t, 0, 'graveyard', SC('Junk' + i, 'Sorcery'));
  const small = crea(t, 1, 'Small', ['G'], 1, 3), big = crea(t, 1, 'Big', ['G'], 1, 4);
  let r = comp(txt, 'Ghastly Demise');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: small.instanceId });
  check('toughness 3 with 3 cards: destroyed', !onBf(t, 1, small));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: big.instanceId });
  check('toughness 4 with 3 cards: survives', onBf(t, 1, big));
}
{
  const txt = 'Destroy target artifact or enchantment if its mana value is less than or equal to the number of cards in your hand. Draw a card.';
  const t = base(); for (let i = 0; i < 2; i++) mk(t, 0, 'hand', SC('H' + i, 'Sorcery'));
  const a2 = mk(t, 1, 'battlefield', SC('Cheap', 'Artifact', '', { cmc: 2 })), a3 = mk(t, 1, 'battlefield', SC('Dear', 'Artifact', '', { cmc: 3 }));
  const r = comp(txt, 'Rending Vines'), h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: a3.instanceId });
  check('MV 3 vs 2 cards in hand: kept, but the draw still happens', onBf(t, 1, a3) && t.P(0).deck.hand.length === h0 + 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: a2.instanceId });
  check('MV 2 vs 3 cards in hand: destroyed, draw again', !onBf(t, 1, a2) && t.P(0).deck.hand.length === h0 + 2);
}
{
  const txt = 'Exile target attacking creature if its power is less than or equal to the number of Soldiers on the battlefield.';
  const t = base(); mk(t, 0, 'battlefield', SC('Sol', 'Creature — Soldier', '', { p: 1, t: 1 })); mk(t, 0, 'battlefield', SC('Sol2', 'Creature — Soldier', '', { p: 1, t: 1 }));
  const weak = crea(t, 1, 'Weak', ['R'], 2, 2), strong = crea(t, 1, 'Strong', ['R'], 3, 3);
  const r = comp(txt, 'Unified Strike');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: strong.instanceId });
  check('power 3 vs 2 Soldiers: stays', onBf(t, 1, strong));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: weak.instanceId });
  check('power 2 vs 2 Soldiers: exiled', !onBf(t, 1, weak) && t.P(1).deck.exile.some(c => c.instanceId === weak.instanceId));
}
section('Winnow');
{
  const txt = 'Destroy target nonland permanent if another permanent with the same name is on the battlefield. Draw a card.';
  const t = base(); const a = crea(t, 1, 'Twin', ['U']), b = crea(t, 0, 'Twin', ['U']), solo = crea(t, 1, 'Solo', ['U']);
  const r = comp(txt, 'Winnow'), h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: solo.instanceId });
  check('no namesake: not destroyed, still draws', onBf(t, 1, solo) && t.P(0).deck.hand.length === h0 + 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId });
  check('a namesake on the other side: destroyed', !onBf(t, 1, a) && onBf(t, 0, b));
}
section('counters on the target');
{
  const t = base(); const a = crea(t, 1, 'Counterful', ['G'], 2, 5); a.counters = { '+1/+1': 2, charge: 1 };
  const l0 = t.P(0).life;
  play(t, 'Exile target creature or planeswalker. You gain life equal to the number of counters on it.', 'Flay Essence', { target0: a.instanceId });
  check('Flay Essence: exiled, gained 3', !onBf(t, 1, a) && t.P(0).life === l0 + 3, `${t.P(0).life - l0}`);
  const t2 = base(); const b = crea(t2, 1, 'Counterful', ['G'], 2, 5); b.counters = { '+1/+1': 2 }; const h0 = t2.P(0).deck.hand.length, l2 = t2.P(0).life;
  play(t2, 'Destroy target creature. You draw X cards and you lose X life, where X is the number of counters on that creature.', 'Parting Thoughts', { target0: b.instanceId });
  check('Parting Thoughts: destroyed, drew 2, lost 2', !onBf(t2, 1, b) && t2.P(0).deck.hand.length === h0 + 2 && t2.P(0).life === l2 - 2);
  const t3 = base(); const c = crea(t3, 1, 'Bare', ['G']); const h3 = t3.P(0).deck.hand.length, l3 = t3.P(0).life;
  play(t3, 'Destroy target creature. You draw X cards and you lose X life, where X is the number of counters on that creature.', 'Parting Thoughts', { target0: c.instanceId });
  check('no counters: nothing drawn or lost', t3.P(0).deck.hand.length === h3 && t3.P(0).life === l3);
}
section('player + each creature');
{
  const t = base(); const a = crea(t, 1, 'A', ['G'], 1, 3), b = crea(t, 1, 'B', ['G'], 1, 3), mine = crea(t, 0, 'Mine', ['G'], 1, 3);
  play(t, 'Radiating Lightning deals 3 damage to target player and 1 damage to each creature that player controls.', 'Radiating Lightning', { target0: t.P(1).playerId });
  check('player takes 3, their creatures 1 each, mine untouched', t.P(1).life === 37 && dmg(a) === 1 && dmg(b) === 1 && dmg(mine) === 0, `${t.P(1).life}`);
  const t2 = base(); const pw = mk(t2, 1, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace')); pw.counters = { loyalty: 5 };
  const c = crea(t2, 1, 'C', ['G'], 1, 3), me = crea(t2, 0, 'Me', ['G'], 1, 3);
  const r = play(t2, "Chandra's Fury deals 4 damage to target player or planeswalker and 1 damage to each creature that player or that planeswalker's controller controls.", "Chandra's Fury", { target0: pw.instanceId, player0: pw.instanceId });
  check("Chandra's Fury at a planeswalker: its controller's creatures take 1, the player takes none", dmg(c) === 1 && dmg(me) === 0 && t2.P(1).life === 40, `${JSON.stringify(r.requirements)} ${t2.P(1).life} ${dmg(c)}`);
}
section('it deals N to target creature and N to you / its controller');
{
  const t = base(); const v = crea(t, 1, 'Victim', ['G'], 1, 5), l0 = t.P(0).life;
  const r = comp('it deals 1 damage to target creature and 1 damage to you.', 'Forge Devil');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: v.instanceId });
  check('Forge Devil: 1 to the creature, 1 to me', dmg(v) === 1 && t.P(0).life === l0 - 1);
  const t2 = base(); const w = crea(t2, 1, 'Victim', ['G'], 1, 5); const r2 = comp('he deals 2 damage to target creature and 2 damage to that creature\'s controller.', 'Shocker, Unshakable');
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null, [r2.requirements[0].bind]: w.instanceId });
  check("Shocker: 2 to the creature and 2 to ITS controller (not me)", dmg(w) === 2 && t2.P(1).life === 38 && t2.P(0).life === 40);
  const t3 = base(); for (let i = 0; i < 3; i++) mk(t3, 1, 'battlefield', SC('Gob' + i, 'Creature — Goblin', '', { p: 1, t: 9 }));
  const g = t3.P(1).deck.battlefield.at(-1); const r3 = comp('This creature deals X damage to target creature and X damage to you, where X is the number of Goblins on the battlefield.', 'Sparksmith');
  applyEffects(t3.game, t3.P(0).playerId, r3.effects, { sourceId: null, [r3.requirements[0].bind]: g.instanceId });
  check('Sparksmith: X = 3 Goblins: 3 to the target and 3 to me', dmg(g) === 3 && t3.P(0).life === 37, `${dmg(g)} ${t3.P(0).life}`);
}
section('three tokens');
{
  const t = base(); const n0 = t.P(0).deck.battlefield.length;
  play(t, 'Create a 1/1 green Snake creature token, a 2/2 green Wolf creature token, and a 3/3 green Elephant creature token.', 'Bestial Menace');
  const names = t.P(0).deck.battlefield.slice(n0).map(c => t.game.cardDefinitions[c.definitionId]?.name).sort().join(',');
  check('Snake, Wolf and Elephant created', names === 'Elephant,Snake,Wolf', names);
}
done();
