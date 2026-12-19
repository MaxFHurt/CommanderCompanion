// Phase 14 batch 27 (agent C): popular by-hand cards. Each wording is played through the real engine, with a negative case where it matters.
//   node tests/node/b184.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { castModes } from '../../src/game/casting.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b184-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield;
const has = (t, i, c) => bf(t, i).some(x => x.instanceId === c.instanceId);
const supportOf = scry => analyzeDefinitionSupport(scryfallToDefinition(scry));
const crea = (t, i, name, p = 2, tt = 2, text = '', cmc = 0) => mk(t, i, 'battlefield', SC(name, 'Creature — Beast', text, { p, t: tt, cmc }));

section('Displacement Wave: return all nonland permanents with mana value X or less');
{
  const txt = "Return all nonland permanents with mana value X or less to their owners' hands.";
  check('compiles', comp(txt).supported && comp(txt).effects[0].kind === 'zone-each');
  const t = base();
  const a = crea(t, 0, 'Small', 1, 1, '', 1), b = crea(t, 1, 'Mid', 2, 2, '', 3), c = crea(t, 1, 'Big', 5, 5, '', 6);
  const land = mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest', '', { cmc: 0 }));
  run(t, txt, { X: 3 });
  check('MV 1 and MV 3 return (both players), MV 6 stays', !has(t, 0, a) && !has(t, 1, b) && has(t, 1, c));
  check('a land with MV 0 stays', has(t, 1, land));
  check('the bounced cards are in hand', t.P(0).deck.hand.some(x => x.instanceId === a.instanceId) && t.P(1).deck.hand.some(x => x.instanceId === b.instanceId));
  const t2 = base(); const d = crea(t2, 1, 'Mid2', 2, 2, '', 3); run(t2, txt, { X: 2 });
  check('X = 2 leaves an MV 3 permanent', has(t2, 1, d));
}

section('Muse Seeker (Opus): discard unless five or more mana was spent');
{
  const txt = 'Draw a card. Then discard a card unless five or more mana was spent to cast that spell.';
  const r = comp(txt, 'Muse Seeker');
  check('compiles with one discard choice', r.supported && r.requirements.filter(q => q.kind === 'discard-cards').length === 1, JSON.stringify(r.requirements));
  for (const spent of [3, 5]) {
    const t = base(); const h0 = t.P(0).deck.hand.length; const gy0 = t.P(0).deck.graveyard.length;
    const pick = mk(t, 0, 'hand', SC('Junk', 'Instant'));
    const r2 = comp(txt, 'Muse Seeker');
    const b = { sourceId: null, eventManaSpent: spent }; for (const q of r2.requirements) if (q.kind === 'discard-cards') b[q.bind] = [pick.instanceId];
    applyEffects(t.game, t.P(0).playerId, r2.effects, b);
    const inHand = t.P(0).deck.hand.length;
    check(`${spent} mana: ${spent < 5 ? 'draw then discard (hand +1 -1 +1 junk = same as before the junk)' : 'draw only, no discard'}`, spent < 5 ? (inHand === h0 + 1 && t.P(0).deck.graveyard.length === gy0 + 1) : (inHand === h0 + 2 && t.P(0).deck.graveyard.length === gy0), `${inHand} gy ${t.P(0).deck.graveyard.length - gy0}`);
  }
  check('"unless … to cast this creature" (the source) stays by hand', !comp('Then discard a card unless five or more mana was spent to cast this creature.').supported);
  const sup = supportOf(SC('Muse Seeker', 'Creature — Elf Wizard', 'Opus — Whenever you cast an instant or sorcery spell, draw a card. Then discard a card unless five or more mana was spent to cast that spell.', { p: 1, t: 4 }));
  check('Muse Seeker is automatic', sup.supported !== false && !(sup.gaps || sup.reasons || []).length, JSON.stringify(sup).slice(0, 200));
}

section('Last-Ditch Effort: sacrifice any number, that much damage');
{
  const txt = 'Sacrifice any number of creatures. Last-Ditch Effort deals that much damage to any target.';
  const r = comp(txt, 'Last-Ditch Effort');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const a = crea(t, 0, 'A'), b = crea(t, 0, 'B'), c = crea(t, 0, 'C'), foe = crea(t, 1, 'Foe', 1, 1);
  const life = t.P(1).life;
  const bind = r.requirements.find(q => q.kind === 'card-selection').bind, tb = r.requirements.find(q => q.kind === 'target').bind;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind]: [a.instanceId, b.instanceId], [tb]: t.P(1).playerId });
  check('two creatures sacrificed, third stays', !has(t, 0, a) && !has(t, 0, b) && has(t, 0, c));
  check('2 damage to the chosen player', t.P(1).life === life - 2, `${life} -> ${t.P(1).life}`);
  const t2 = base(); const d = crea(t2, 0, 'D'); const l2 = t2.P(1).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [bind]: [], [tb]: t2.P(1).playerId });
  check('sacrificing none: nothing happens, 0 damage', has(t2, 0, d) && t2.P(1).life === l2);
}

section('Clay Golem: "{6}, Roll a d8: Monstrosity X, where X is the result."');
{
  const d = scryfallToDefinition(SC('Clay Golem', 'Artifact Creature — Golem', "{6}, Roll a d8: Monstrosity X, where X is the result. (If this creature isn't monstrous, put X +1/+1 counters on it and it becomes monstrous.)\nBerserk — When this creature becomes monstrous, destroy target permanent.", { p: 3, t: 3 }));
  const ab = parseActivatedAbilities(d)[0];
  check('the cost is just {6}; the roll is in the effect', ab.cost === '{6}' && /^Roll a d8\. Monstrosity X/.test(ab.effect), JSON.stringify([ab.cost, ab.effect]));
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Clay Golem', 'Artifact Creature — Golem', '', { p: 3, t: 3 }));
  run(t, ab.effect, { sourceId: g.instanceId });
  const n = Number(g.counters?.['+1/+1'] || 0);
  check('monstrous, with 1 to 8 counters (the die)', g.monstrous === true && n >= 1 && n <= 8, `counters ${n}`);
  const sup = supportOf(SC('Clay Golem', 'Artifact Creature — Golem', "{6}, Roll a d8: Monstrosity X, where X is the result. (If this creature isn't monstrous, put X +1/+1 counters on it and it becomes monstrous.)\nBerserk — When this creature becomes monstrous, destroy target permanent.", { p: 3, t: 3 }));
  check('Clay Golem is automatic', !(sup.gaps || sup.reasons || []).length && sup.supported !== false, JSON.stringify(sup).slice(0, 200));
}

section('Angelic Guardian: one or more creatures you control attack, they gain indestructible');
{
  const t = base();
  const g = mk(t, 0, 'battlefield', SC('Angelic Guardian', 'Creature — Angel', 'Flying\nWhenever one or more creatures you control attack, they gain indestructible until end of turn.', { p: 5, t: 5 }));
  const a = crea(t, 0, 'Atk'), idle = crea(t, 0, 'Idle');
  queueTriggers(t.game, { type: 'attackers-declared', controllerId: t.P(0).playerId, attackers: [a.instanceId], defenders: [t.P(1).playerId], attacks: [{ id: a.instanceId, defenderId: t.P(1).playerId }] });
  const trg = (t.game.pendingTriggers || []).find(x => x.sourceId === g.instanceId);
  check('the trigger is queued and compiled', !!trg && trg.compiled?.supported !== false && /Attacking creatures you control gain indestructible/.test(trg.effectText), JSON.stringify(trg?.effectText));
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], blocks: {} }; a.attacking = true;
  const fx = compileEffectText(trg.effectText, { sourceName: 'Angelic Guardian' });
  applyEffects(t.game, t.P(0).playerId, fx.effects, triggerBindings(t.game, trg));
  check('the attacker gains indestructible, the idle creature does not', hasKeyword(a, t.game.cardDefinitions[a.definitionId], 'indestructible', t.game) && !hasKeyword(idle, t.game.cardDefinitions[idle.definitionId], 'indestructible', t.game));
  const t2 = base(); const g2 = mk(t2, 0, 'battlefield', SC('Angelic Guardian', 'Creature — Angel', 'Whenever one or more creatures you control attack, they gain indestructible until end of turn.', { p: 5, t: 5 }));
  const o = crea(t2, 1, 'Opp');
  queueTriggers(t2.game, { type: 'attackers-declared', controllerId: t2.P(1).playerId, attackers: [o.instanceId], defenders: [t2.P(0).playerId], attacks: [{ id: o.instanceId, defenderId: t2.P(0).playerId }] });
  check('an opponent attacking does not trigger it', !(t2.game.pendingTriggers || []).some(x => x.sourceId === g2.instanceId));
}

section('Terror of Towashi: pay, return a creature card, it is also a Phyrexian');
{
  const txt = "you may pay {3}{B}. When you do, return target creature card from your graveyard to the battlefield. It's a Phyrexian in addition to its other types.";
  const r = comp(txt, 'Terror of Towashi');
  check('compiles with three effects', r.supported && r.effects.length === 3 && r.effects[0].skip === 2, JSON.stringify(r.effects.map(e => e.kind)));
  const t = base(); const dead = mk(t, 0, 'graveyard', SC('Dead Beast', 'Creature — Beast', '', { p: 2, t: 2 }));
  const gb = r.requirements.find(q => q.kind === 'graveyard-target').bind;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [gb]: dead.instanceId, mayPaid: true });
  const back = bf(t, 0).find(x => x.instanceId === dead.instanceId);
  check('paid: the creature returns and is also a Phyrexian', !!back && /Phyrexian/.test(definitionFor(t.game, back).typeLine) && /Beast/.test(definitionFor(t.game, back).typeLine), back && definitionFor(t.game, back).typeLine);
  const t2 = base(); const dead2 = mk(t2, 0, 'graveyard', SC('Dead Beast', 'Creature — Beast', '', { p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [gb]: dead2.instanceId, mayPaid: false });
  check('not paid: nothing returns', !has(t2, 0, dead2) && t2.P(0).deck.graveyard.some(x => x.instanceId === dead2.instanceId));
}

section('Vedalken Plotter: exchange control of your land and an opponent\'s land');
{
  const txt = 'Exchange control of target land you control and target land an opponent controls.';
  const r = comp(txt, 'Vedalken Plotter');
  check('compiles with two targets', r.supported && r.requirements.length === 2);
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island')), theirs = mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: mine.instanceId, target1: theirs.instanceId });
  check('the lands swap controllers', (bf(t, 0).some(x => x.instanceId === theirs.instanceId) || t.P(0).deck.battlefield.some(x => x.instanceId === theirs.instanceId)) && bf(t, 1).some(x => x.instanceId === mine.instanceId), 'p0: ' + bf(t, 0).map(x => x.instanceId).join());
  check('the creature version (not just lands) reads the same way', comp('Exchange control of target creature you control and target creature an opponent controls.').supported && !comp('Exchange control of target creature you control and target land an opponent controls.').supported);
}

section('Taeko: another creature leaves the battlefield, if it didn\'t die');
{
  const txt = "Whenever another creature you control leaves the battlefield, if it didn't die, scry 1 and put a +1/+1 counter on Taeko.";
  const mkT = () => { const t = base(); const k = mk(t, 0, 'battlefield', SC('Taeko, the Patient Avalanche', 'Legendary Creature — Turtle Ninja', txt, { p: 3, t: 4 })); return { t, k }; };
  for (const dest of ['hand', 'exile', 'graveyard']) {
    const { t, k } = mkT(); const o = crea(t, 0, 'Other');
    queueTriggers(t.game, { type: 'leaves-battlefield', sourceId: o.instanceId, definitionId: o.definitionId, controllerId: t.P(0).playerId, ownerId: t.P(0).playerId, typeLine: 'Creature — Beast', destination: dest });
    const trg = (t.game.pendingTriggers || []).find(x => x.sourceId === k.instanceId);
    if (!trg) { check(`${dest}: trigger queued (or correctly not)`, dest === 'graveyard', 'no trigger'); continue; }
    const fx = compileEffectText(trg.effectText, { sourceName: 'Taeko, the Patient Avalanche' });
    applyEffects(t.game, t.P(0).playerId, fx.effects, { ...triggerBindings(t.game, trg) });
    const n = Number(k.counters?.['+1/+1'] || 0);
    check(`${dest}: ${dest === 'graveyard' ? 'died, no counter' : 'did not die, one counter'}`, n === (dest === 'graveyard' ? 0 : 1), `counters ${n}`);
  }
}

section("Ent's Fury: the counter depends on the target's power");
{
  const txt = "Put a +1/+1 counter on target creature you control if its power is 4 or greater. Then that creature gets +1/+1 until end of turn and fights target creature you don't control.";
  const r = comp(txt, "Ent's Fury");
  check('compiles with two targets', r.supported && r.requirements.filter(q => q.kind === 'target').length === 2, JSON.stringify(r.unsupported));
  for (const pw of [3, 4]) {
    const t = base(); const mine = crea(t, 0, 'Mine', pw, 6), foe = crea(t, 1, 'Foe', 1, 9);
    const [q0, q1] = r.requirements.filter(q => q.kind === 'target');
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [q0.bind]: mine.instanceId, [q1.bind]: foe.instanceId });
    check(`power ${pw}: ${pw >= 4 ? 'gets the counter' : 'no counter'}; the fight happens (the foe is dealt damage)`, Number(mine.counters?.['+1/+1'] || 0) === (pw >= 4 ? 1 : 0) && Number(foe.damageMarked || 0) === pw + (pw >= 4 ? 2 : 1), `counter ${mine.counters?.['+1/+1']} foe dmg ${foe.damageMarked}`);
  }
}

section('Trygon Prime: counters on itself and up to one other attacker, which cannot be blocked');
{
  const txt = "put a +1/+1 counter on it and a +1/+1 counter on up to one other target attacking creature. That creature can't be blocked this turn.";
  const r = comp(txt, 'Trygon Prime');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const me = crea(t, 0, 'Trygon Prime', 3, 3), ally = crea(t, 0, 'Ally');
  t.game.combatState = { attackers: [{ instanceId: me.instanceId, playerId: t.P(0).playerId }, { instanceId: ally.instanceId, playerId: t.P(0).playerId }], blocks: {} };
  const q = r.requirements.find(x => x.kind === 'target');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, [q.bind]: ally.instanceId });
  check('both get a counter', me.counters?.['+1/+1'] === 1 && ally.counters?.['+1/+1'] === 1);
  check('the ally cannot be blocked, Trygon itself can', JSON.stringify(ally).includes('cant-be-blocked') && !JSON.stringify(me).includes('cant-be-blocked'), JSON.stringify(ally.temporaryEffects));
  const t2 = base(); const me2 = crea(t2, 0, 'Trygon Prime', 3, 3);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: me2.instanceId, [q.bind]: null });
  check('no other target: only itself gets the counter', me2.counters?.['+1/+1'] === 1);
}

section('Grab the Reins: until end of turn, gain control of target creature and it gains haste');
{
  const r = comp('Until end of turn, you gain control of target creature and it gains haste.');
  check('compiles to gain-control + haste', r.supported && r.effects[0].kind === 'gain-control' && r.effects[0].untilEndOfTurn && r.effects[1].keyword === 'haste');
  const t = base(); const v = crea(t, 1, 'Victim');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId });
  check('it is yours now', bf(t, 0).some(x => x.instanceId === v.instanceId));
  check('the card with both modes reads', supportOf(SC('Grab the Reins', 'Instant', 'Choose one —\n• Until end of turn, you gain control of target creature and it gains haste.\n• Sacrifice a creature. Grab the Reins deals damage equal to that creature\'s power to any target.\nEntwine {2}{R} (Choose both if you pay the entwine cost.)', { cost: '{3}{R}' })).supported !== false);
}

section("Chandra, Flame's Catalyst: until end of turn, cast spells from your hand for free");
{
  const r = comp('Discard your hand, then draw seven cards. Until end of turn, you may cast spells from your hand without paying their mana costs.');
  check('compiles', r.supported && r.effects.some(e => e.kind === 'b137C-free-hand-cast'));
  const t = base(); const spell = mk(t, 0, 'hand', SC('Big Spell', 'Sorcery', '', { cost: '{5}{R}{R}', cmc: 7 })), land = mk(t, 0, 'hand', SC('Mountain', 'Basic Land — Mountain'));
  const modes = () => castModes(t.game, t.P(0), spell, t.game.cardDefinitions[spell.definitionId]);
  check('before: only the normal cast', !modes().some(m => m.id === 'free-hand'));
  applyEffects(t.game, t.P(0).playerId, [{ kind: 'b137C-free-hand-cast' }], { sourceId: null });
  check('after: a free cast is offered for a spell in hand', modes().some(m => m.id === 'free-hand' && m.cost === ''));
  check('a land is not a spell: no free mode', !castModes(t.game, t.P(0), land, t.game.cardDefinitions[land.definitionId]).some(m => m.id === 'free-hand'));
  const theirs = mk(t, 1, 'hand', SC('Their Spell', 'Sorcery', '', { cost: '{4}{U}', cmc: 5 }));
  check('the opponent gets nothing', !castModes(t.game, t.P(1), theirs, t.game.cardDefinitions[theirs.definitionId]).some(m => m.id === 'free-hand'));
  const gy = mk(t, 0, 'graveyard', SC('Gy Spell', 'Sorcery', '', { cost: '{1}{R}' }));
  check('only from hand: a graveyard card gets no free mode', !castModes(t.game, t.P(0), gy, t.game.cardDefinitions[gy.definitionId]).some(m => m.id === 'free-hand'));
}

done();
