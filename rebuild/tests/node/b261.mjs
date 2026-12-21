// Phase 15 batch 53 (agent B): Mephitic Ooze, Hellfire, Rix Maadi Guildmage, Swift Silence, Flames of the Blood Hand, radiance (Surge of Zeal, Wojek Siren),
// sweep (Charge Across the Araba, Plow Through Reito, Barrel Down Sokenzan), Worf, Brooding Saurian, Nether Spirit, Academy Researchers, Ignorant Bliss,
// Shrewd Negotiation, Imminent Doom (effects-b163B.js).
//   node tests/node/b261.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(261);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherB163B } from '../../src/engine/effects-b163B.js';
import { lifeGainAmount } from '../../src/engine/replacements.js';
import { effectivePower } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b261-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const hand = (t, i = 0) => t.P(i).deck.hand;
const exile = (t, i = 0) => t.P(i).deck.exile;
const life = (t, i = 0) => t.P(i).life;
const util = { playerById: (g, id) => g.players.find(p => p.playerId === id), defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c, p, sub) => ({ id: c.instanceId, label: g.cardDefinitions[c.definitionId]?.name, sub }) };
const gather = (t, req, bindings, who = 0, answer = d => d.options[0]?.id) => { const asked = []; const ask = (key, mk2) => { const d = mk2(); asked.push({ key, ...d }); return typeof answer === 'function' ? answer(d) : answer; }; gatherB163B(t.game, { player: t.P(who), sourceName: 'Test Card' }, req, bindings, ask, 'k', 'T', { playerId: t.P(who).playerId }, util); return asked; };
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const GUY = (n, cols = [], p = 2, tt = 2, type = 'Creature — Bear') => SC(n, type, '', { p, t: tt, colors: cols });

section('Mephitic Ooze: "The creature can\'t be regenerated" after "destroy that creature"');
{
  const r = comp("Destroy that creature. The creature can't be regenerated.");
  check('compiles to one destroy with noRegen', r.supported && r.effects.length === 1 && r.effects[0].kind === 'destroy' && r.effects[0].noRegen === true, JSON.stringify(r));
  const r2 = comp("Destroy that creature.");
  check('without the rider there is no noRegen', r2.effects[0].noRegen !== true);
}

section('Hellfire: destroy all nonblack creatures, then X plus 3 damage to you (X = creatures that died)');
{
  const TXT = 'Destroy all nonblack creatures. Hellfire deals X plus 3 damage to you, where X is the number of creatures that died this way.';
  const r = comp(TXT, 'Hellfire');
  check('compiles: zone-each destroy, then damage to the controller', r.supported && r.effects.length === 2 && r.effects[0].kind === 'zone-each' && r.effects[1].kind === 'damage' && r.effects[1].toController === true, JSON.stringify(r));
  const t = base();
  const a = mk(t, 0, 'battlefield', GUY('Green Bear', ['G'])), b = mk(t, 1, 'battlefield', GUY('Red Bear', ['R'])), c = mk(t, 1, 'battlefield', GUY('Black Bear', ['B'])), d = mk(t, 0, 'battlefield', GUY('Gray Golem', [], 3, 3, 'Artifact Creature — Golem'));
  const l0 = life(t, 0), l1 = life(t, 1);
  apply(t, r, { sourceId: null });
  check('nonblack creatures (both sides, colorless too) died; the black one lives', gy(t, 0).includes(a) && gy(t, 1).includes(b) && gy(t, 0).includes(d) && bf(t, 1).includes(c));
  check('the caster takes 3 + 3 = 6; the opponent loses nothing', life(t, 0) === l0 - 6 && life(t, 1) === l1, `${l0} -> ${life(t, 0)}`);
  const t2 = base(); const l = life(t2, 0); apply(t2, r, { sourceId: null });
  check('no creatures: just 3 damage', life(t2, 0) === l - 3);
  check('a different count word stays by hand', !comp('Destroy all nonblack creatures. Hellfire deals X plus 3 damage to you, where X is the number of creatures that survived.', 'Hellfire').supported);
}

section('Rix Maadi Guildmage: target player who lost life this turn loses 1 life');
{
  const r = comp('Target player who lost life this turn loses 1 life.', 'Rix Maadi Guildmage');
  check('compiles: a gate on the chosen player, then the life loss, one player target', r.supported && r.effects.length === 2 && r.effects[0].kind === 'condition' && r.effects[0].test === 'b163B-bound-lost-life' && r.effects[1].kind === 'life' && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r));
  const t = base(); const pid = t.P(1).playerId; t.game.lostLifeTurn = { [pid]: t.game.turnNumber };
  const l = life(t, 1); apply(t, r, { [r.requirements[0].bind]: pid });
  check('a player who lost life this turn loses 1', life(t, 1) === l - 1);
  const t2 = base(); const l2 = life(t2, 1); apply(t2, r, { [r.requirements[0].bind]: t2.P(1).playerId });
  check('a player who did not: nothing', life(t2, 1) === l2);
  const t3 = base(); t3.game.lostLifeTurn = { [t3.P(1).playerId]: t3.game.turnNumber - 1 }; const l3 = life(t3, 1); apply(t3, r, { [r.requirements[0].bind]: t3.P(1).playerId });
  check('lost life only on an earlier turn: nothing', life(t3, 1) === l3);
}

section('Swift Silence: counter all other spells, draw a card for each');
{
  const r = comp('Counter all other spells. Draw a card for each spell countered this way.', 'Swift Silence');
  check('compiles', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b163B-counter-others', JSON.stringify(r));
  const t = base();
  const own = mk(t, 0, 'hand', SC('Swift Silence', 'Instant')), s1 = mk(t, 1, 'hand', SC('Bolt', 'Instant')), s2 = mk(t, 1, 'hand', SC('Ponder', 'Sorcery')), s3 = mk(t, 0, 'hand', SC('Unstoppable', 'Instant', "This spell can't be countered."));
  const pull = c => { const p = t.P(c.controllerId === t.P(1).playerId ? 1 : 0); for (const q of t.game.players) { const i = q.deck.hand.indexOf(c); if (i >= 0) q.deck.hand.splice(i, 1); } return c; };
  const stk = (c, pi) => t.game.stack.push({ id: `st-${c.instanceId}`, kind: 'spell', card: pull(c), controllerId: t.P(pi).playerId, label: definitionFor(t.game, c).name });
  t.game.stack = [];
  stk(s1, 1); stk(s2, 1); stk(s3, 0);
  const h0 = hand(t, 0).length;
  apply(t, r, { sourceId: own.instanceId });
  check('the two ordinary spells are countered, the uncounterable one stays', gy(t, 1).includes(s1) && gy(t, 1).includes(s2) && t.game.stack.length === 1 && t.game.stack[0].card === s3);
  check('draws two cards (only the countered ones)', hand(t, 0).length === h0 + 2, `${h0} -> ${hand(t, 0).length}`);
  const t2 = base(); t2.game.stack = []; const h2 = hand(t2, 0).length; apply(t2, r, { sourceId: 'x' });
  check('an empty stack draws nothing', hand(t2, 0).length === h2);
}

section('Flames of the Blood Hand: the damaged player (or the planeswalker\'s controller) gains no life this turn');
{
  const TXT = "Flames of the Blood Hand deals 4 damage to target player or planeswalker. The damage can't be prevented. If that player or that planeswalker's controller would gain life this turn, that player gains no life instead.";
  const r = comp(TXT, 'Flames of the Blood Hand');
  check('compiles: no-gain first, then the unpreventable damage', r.supported && r.effects[0].kind === 'b163B-no-gain' && r.effects.some(e => e.kind === 'damage') && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const bind = r.requirements[0].bind, l = life(t, 1);
  apply(t, r, { [bind]: t.P(1).playerId });
  check('4 damage to the player', life(t, 1) === l - 4);
  check('that player gains no life; the caster still does', lifeGainAmount(t.game, t.P(1).playerId, 3) === 0 && lifeGainAmount(t.game, t.P(0).playerId, 3) === 3);
  t.game.turnNumber += 1;
  check('next turn they gain life again', lifeGainAmount(t.game, t.P(1).playerId, 3) === 3);
  const t2 = base(); const pw = mk(t2, 1, 'battlefield', SC('Walker', 'Legendary Planeswalker — Test')); pw.counters = { loyalty: 3 };
  apply(t2, r, { [bind]: pw.instanceId });
  check('aimed at a planeswalker: its controller gains no life', lifeGainAmount(t2.game, t2.P(1).playerId, 2) === 0 && lifeGainAmount(t2.game, t2.P(0).playerId, 2) === 2);
}

section('Radiance: target creature and each other creature that shares a color with it');
{
  const r = comp('Radiance — Target creature and each other creature that shares a color with it gain haste until end of turn.', 'Surge of Zeal');
  check('compiles (grant keyword)', r.supported && r.effects[0].kind === 'b163B-radiance' && r.effects[0].fx.kind === 'grant-keyword', JSON.stringify(r));
  const hasHaste = c => (c.temporaryEffects || []).some(e => e.kind === 'keyword' && /haste/i.test(e.keyword) && e.enabled !== false);
  const t = base();
  const a = mk(t, 0, 'battlefield', GUY('Red Bear', ['R'])), b = mk(t, 1, 'battlefield', GUY('Red Wolf', ['R'])), c = mk(t, 0, 'battlefield', GUY('Gold Guy', ['R', 'G'])), d = mk(t, 0, 'battlefield', GUY('Blue Guy', ['U'])), e = mk(t, 0, 'battlefield', GUY('Gray Golem', [], 1, 1, 'Artifact Creature — Golem'));
  apply(t, r, { [r.requirements[0].bind]: a.instanceId });
  check('the target, a red creature of the other player and a red-green creature get haste', hasHaste(a) && hasHaste(b) && hasHaste(c));
  check('a blue creature and a colorless one do not', !hasHaste(d) && !hasHaste(e));
  const t2 = base(); const g = mk(t2, 0, 'battlefield', GUY('Gray Golem', [], 1, 1, 'Artifact Creature — Golem')), h = mk(t2, 0, 'battlefield', GUY('Other Golem', [], 1, 1, 'Artifact Creature — Golem'));
  apply(t2, r, { [r.requirements[0].bind]: g.instanceId });
  check('a colorless target shares no color: only it is affected', hasHaste(g) && !hasHaste(h));
  const w = comp('Radiance — Target creature and each other creature that shares a color with it get +1/+1 until end of turn.', 'Wojek Siren');
  check('compiles (pump)', w.supported && w.effects[0].kind === 'b163B-radiance' && w.effects[0].fx.kind === 'pump', JSON.stringify(w));
  const t3 = base(); const x = mk(t3, 0, 'battlefield', GUY('White Knight', ['W'], 2, 2)), y = mk(t3, 1, 'battlefield', GUY('White Cleric', ['W'], 1, 1)), z = mk(t3, 0, 'battlefield', GUY('Green Elf', ['G'], 1, 1));
  apply(t3, w, { [w.requirements[0].bind]: x.instanceId });
  const P = c => effectivePower(c, definitionFor(t3.game, c), t3.game);
  check('+1/+1 for both white creatures, not the green one', P(x) === 3 && P(y) === 2 && P(z) === 1, `${P(x)} ${P(y)} ${P(z)}`);
  check('the quoted "can\'t block" radiance wording is read as a can\'t-block restriction (batch 54 B, Incite Hysteria)', comp('Radiance — Until end of turn, target creature and each other creature that shares a color with it gain "This creature can\'t block."').effects.some(e => e.kind === 'b163B-radiance' && e.fx?.restriction === 'cant-block'));
}

section('Sweep: return any number of Plains, then scale by the number returned');
{
  const charge = comp("Sweep — Return any number of Plains you control to their owner's hand. Creatures you control get +1/+1 until end of turn for each Plains returned this way.", 'Charge Across the Araba');
  check('Charge compiles with a battlefield pick', charge.supported && charge.effects[0].kind === 'b163B-sweep' && charge.requirements[0].kind === 'b163B-bf-pick' && charge.requirements[0].sub === 'Plains', JSON.stringify(charge));
  const setup = () => { const t = base(); const p1 = mk(t, 0, 'battlefield', SC('Plains', 'Basic Land — Plains')), p2 = mk(t, 0, 'battlefield', SC('Plains', 'Basic Land — Plains')), p3 = mk(t, 0, 'battlefield', SC('Plains', 'Basic Land — Plains')), isl = mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island')), bear = mk(t, 0, 'battlefield', GUY('Bear', ['G'], 2, 2)), foe = mk(t, 1, 'battlefield', GUY('Foe', ['G'], 2, 2)); return { t, p1, p2, p3, isl, bear, foe }; };
  const P = (t, c) => effectivePower(c, definitionFor(t.game, c), t.game);
  { const { t, p1, p2, p3, bear, foe } = setup(); apply(t, charge, { b163Bsweep0: [p1.instanceId, p2.instanceId] });
    check('two Plains return to hand; my creatures get +2/+2; the opponent\'s do not', hand(t).includes(p1) && hand(t).includes(p2) && bf(t).includes(p3) && P(t, bear) === 4 && P(t, foe) === 2, `${P(t, bear)} ${P(t, foe)}`); }
  { const { t, isl, p1, bear } = setup(); apply(t, charge, { b163Bsweep0: [isl.instanceId, p1.instanceId] });
    check('an Island picked by mistake is not returned and not counted (+1 only)', bf(t).includes(isl) && hand(t).includes(p1) && P(t, bear) === 3, `${P(t, bear)}`); }
  { const { t, foe, bear } = setup(); const fp = mk(t, 1, 'battlefield', SC('Plains', 'Basic Land — Plains')); apply(t, charge, { b163Bsweep0: [fp.instanceId] });
    check('the opponent\'s Plains cannot be returned', bf(t, 1).includes(fp) && P(t, bear) === 2); }
  { const { t, bear } = setup(); apply(t, charge, { b163Bsweep0: [] }); check('none returned: no change', P(t, bear) === 2); }
  { const { t, p1 } = setup(); const asked = gather(t, charge.requirements[0], {}, 0, d => d.options.map(o => o.id));
    check('the pick offers exactly my Plains, any number, none allowed', asked.length === 1 && asked[0].options.length === 3 && asked[0].min === 0 && asked[0].max === 3); }
  const plow = comp("Sweep — Return any number of Plains you control to their owner's hand. Target creature gets +1/+1 until end of turn for each Plains returned this way.", 'Plow Through Reito');
  check('Plow compiles with a target', plow.supported && plow.requirements.some(q => q.kind === 'target'), JSON.stringify(plow));
  { const { t, p1, p2, foe } = setup(); apply(t, plow, { b163Bsweep0: [p1.instanceId, p2.instanceId], [plow.requirements.find(q => q.kind === 'target').bind]: foe.instanceId });
    check('the target gets +2/+2', P(t, foe) === 4); }
  const barrel = comp("Sweep — Return any number of Mountains you control to their owner's hand. Barrel Down Sokenzan deals damage to target creature equal to twice the number of Mountains returned this way.", 'Barrel Down Sokenzan');
  check('Barrel compiles with a target', barrel.supported && barrel.effects[0].mul === 2 && barrel.requirements.some(q => q.kind === 'target'), JSON.stringify(barrel));
  { const t = base(); const m1 = mk(t, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain')), m2 = mk(t, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain')), foe = mk(t, 1, 'battlefield', GUY('Big Foe', ['G'], 5, 4));
    apply(t, barrel, { b163Bsweep0: [m1.instanceId, m2.instanceId], [barrel.requirements.find(q => q.kind === 'target').bind]: foe.instanceId });
    check('two Mountains: 4 damage kills a 5/4', gy(t, 1).includes(foe)); }
  { const t = base(); const m1 = mk(t, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain')), foe = mk(t, 1, 'battlefield', GUY('Big Foe', ['G'], 5, 4));
    apply(t, barrel, { b163Bsweep0: [m1.instanceId], [barrel.requirements.find(q => q.kind === 'target').bind]: foe.instanceId });
    check('one Mountain: 2 damage does not', bf(t, 1).includes(foe)); }
}

section('Worf, Still Not Merry: a tapped and attacking Faerie for each attacking non-Faerie creature');
{
  const r = comp('For each attacking non-Faerie creature, create a tapped and attacking 1/1 blue Faerie creature token with flying.', 'Worf, Still Not Merry');
  check('compiles', r.supported && r.effects[0].kind === 'b163B-per-attacker' && r.effects[0].token.attacking === true, JSON.stringify(r));
  const t = base();
  const w = mk(t, 0, 'battlefield', GUY('Worf', ['R', 'W'], 4, 4, 'Legendary Creature — Klingon Warrior')), b = mk(t, 0, 'battlefield', GUY('Bear', ['G'])), f = mk(t, 0, 'battlefield', GUY('Pixie', ['U'], 1, 1, 'Creature — Faerie')), c = mk(t, 0, 'battlefield', GUY('Idle', ['G']));
  t.game.combatState = { attackers: [w, b, f].map(x => ({ instanceId: x.instanceId, defenderId: t.P(1).playerId })), blocks: {} };
  const before = bf(t).length;
  apply(t, r, { sourceId: w.instanceId });
  const made = bf(t).filter(x => x.token);
  check('two tokens (Worf and the Bear count; the Faerie and the idle creature do not)', bf(t).length === before + 2 && made.length === 2, `${made.length}`);
  check('the tokens are tapped Faeries', made.every(x => x.tapped && /Faerie/.test(definitionFor(t.game, x).typeLine)));
  check('and they are attacking', made.every(x => (t.game.combatState.attackers || []).some(a => a.instanceId === x.instanceId)));
  const t2 = base(); t2.game.combatState = { attackers: [], blocks: {} }; apply(t2, r, { sourceId: null }); check('no attackers: no tokens', bf(t2).filter(x => x.token).length === 0);
}

section('Brooding Saurian: each player gains control of all nontoken permanents they own');
{
  const r = comp('Each player gains control of all nontoken permanents they own.', 'Brooding Saurian');
  check('compiles', r.supported && r.effects[0].kind === 'b163B-return-control', JSON.stringify(r));
  const t = base(); const mine = mk(t, 0, 'battlefield', GUY('Mine', ['G'])), stolen = mk(t, 1, 'battlefield', GUY('Stolen From P0', ['G'])), tok = mk(t, 1, 'battlefield', GUY('Token', ['G']));
  stolen.ownerId = t.P(0).playerId; stolen.controllerId = t.P(1).playerId; tok.token = true; tok.ownerId = t.P(0).playerId; tok.controllerId = t.P(1).playerId;
  apply(t, r, { sourceId: null });
  check('the stolen nontoken permanent goes back to its owner', bf(t, 0).includes(stolen) && !bf(t, 1).includes(stolen) && stolen.controllerId === t.P(0).playerId);
  check('a token stays where it is; own permanents stay', bf(t, 1).includes(tok) && bf(t, 0).includes(mine));
}

section('Nether Spirit: if this card is the only creature card in your graveyard, you may return it');
{
  const TXT = 'If this card is the only creature card in your graveyard, you may return this card to the battlefield.';
  const r = comp(TXT, 'Nether Spirit');
  check('compiles: a gate, the yes/no, the return', r.supported && r.effects[0].test === 'b163B-only-creature-gy' && r.requirements[0].kind === 'yes-no' && r.effects.some(e => e.kind === 'return-self-graveyard'), JSON.stringify(r));
  const run = (others, yes = true) => { const t = base(); const sp = mk(t, 0, 'graveyard', SC('Nether Spirit', 'Creature — Spirit', '', { p: 2, t: 2, colors: ['B'] })); for (const o of others) mk(t, 0, 'graveyard', o); apply(t, r, { sourceId: sp.instanceId, [r.requirements[0].bind]: yes }); return { t, sp }; };
  { const { t, sp } = run([]); check('alone: it returns', bf(t).includes(sp)); }
  { const { t, sp } = run([GUY('Other', ['G'])]); check('another creature card in the graveyard: it stays', gy(t).includes(sp)); }
  { const { t, sp } = run([SC('Bolt', 'Instant')]); check('a noncreature card does not matter', bf(t).includes(sp)); }
  { const { t, sp } = run([], false); check('declined: it stays', gy(t).includes(sp)); }
  { const t = base(); const sp = mk(t, 0, 'graveyard', SC('Nether Spirit', 'Creature — Spirit', 'At the beginning of your upkeep, if this card is the only creature card in your graveyard, you may return this card to the battlefield.', { p: 2, t: 2, colors: ['B'] }));
    queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
    check('the upkeep trigger fires from the graveyard', pendingFor(t, sp).length === 1); }
  { const t = base(); const sp = mk(t, 0, 'battlefield', SC('Nether Spirit', 'Creature — Spirit', 'At the beginning of your upkeep, if this card is the only creature card in your graveyard, you may return this card to the battlefield.', { p: 2, t: 2, colors: ['B'] }));
    queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
    const rows = pendingFor(t, sp); const eff = rows.length ? comp(TXT, 'Nether Spirit') : null;
    if (rows.length) apply(t, eff, { sourceId: sp.instanceId, [eff.requirements[0].bind]: true });
    check('on the battlefield nothing is returned (it is not in the graveyard)', bf(t).filter(x => x === sp).length === 1 && !gy(t).includes(sp)); }
}

section('Academy Researchers: put an Aura card from your hand onto the battlefield attached to this creature');
{
  const r = comp('You may put an Aura card from your hand onto the battlefield attached to this creature.', 'Academy Researchers');
  check('compiles with an Aura pick', r.supported && r.effects[0].kind === 'b163B-aura-from-hand' && r.requirements[0].kind === 'b163B-hand-aura', JSON.stringify(r));
  const t = base(); const host = mk(t, 0, 'battlefield', GUY('Academy Researchers', ['U'], 2, 2, 'Creature — Human Wizard'));
  const aura = mk(t, 0, 'hand', SC('Pacifism-ish', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.')), land = mk(t, 0, 'hand', SC('Forest', 'Basic Land — Forest')), limited = mk(t, 0, 'hand', SC('Fussy Aura', 'Enchantment — Aura', 'Enchant creature with flying\nEnchanted creature gets +1/+1.'));
  const b = { sourceId: host.instanceId }; const asked = gather(t, r.requirements[0], b, 0, d => d.options[0].id);
  check('only the Aura that enchants any creature is offered, and none may be chosen', asked.length === 1 && asked[0].options.length === 1 && asked[0].options[0].label === 'Pacifism-ish' && asked[0].allowNone === true && b.b163Baura0 === aura.instanceId);
  apply(t, r, { sourceId: host.instanceId, b163Baura0: aura.instanceId });
  check('the Aura enters the battlefield attached to the creature', bf(t).includes(aura) && aura.attachedTo === host.instanceId && !hand(t).includes(aura));
  const t2 = base(); const h2 = mk(t2, 0, 'battlefield', GUY('Academy Researchers', ['U'])); const a2 = mk(t2, 0, 'hand', SC('Pacifism-ish', 'Enchantment — Aura', 'Enchant creature'));
  apply(t2, r, { sourceId: h2.instanceId, b163Baura0: null });
  check('declined: the Aura stays in hand', hand(t2).includes(a2));
  const t3 = base(); const none = gather(t3, r.requirements[0], { sourceId: 'x' }, 0); check('no Aura in hand: nothing asked', none.length === 0);
}

section('Ignorant Bliss: exile your hand face down; at the next end step return it and draw a card');
{
  const r = comp('Exile all cards from your hand face down. At the beginning of the next end step, return those cards to your hand, then draw a card.', 'Ignorant Bliss');
  check('compiles', r.supported && r.effects[0].kind === 'b163B-hand-away', JSON.stringify(r));
  const t = base(); const a = mk(t, 0, 'hand', SC('A', 'Instant')), b = mk(t, 0, 'hand', SC('B', 'Sorcery')), o = mk(t, 1, 'hand', SC('Theirs', 'Instant'));
  t.game.delayedTriggers = [];
  apply(t, r, { sourceId: null });
  check('my whole hand is exiled; the opponent\'s hand is untouched', hand(t).length === 0 && exile(t).includes(a) && exile(t).includes(b) && hand(t, 1).includes(o));
  const dl = (t.game.delayedTriggers || [])[0];
  check('one delayed trigger waits for the end step', (t.game.delayedTriggers || []).length === 1 && !!dl, JSON.stringify(t.game.delayedTriggers));
  const lib0 = t.P(0).deck.remainingLibrary.length;
  const eff = dl?.effects || dl?.compiled?.effects || [];
  applyEffects(t.game, t.P(0).playerId, eff, { sourceId: null });
  check('at the end step the cards come back and a card is drawn', hand(t).includes(a) && hand(t).includes(b) && hand(t).length === 3 && t.P(0).deck.remainingLibrary.length === lib0 - 1, `${hand(t).length}`);
  const t2 = base(); t2.game.delayedTriggers = []; apply(t2, r, { sourceId: null }); const eff2 = t2.game.delayedTriggers[0]?.effects || [];
  check('empty hand: the end step still draws one card', applyEffects(t2.game, t2.P(0).playerId, eff2, { sourceId: null }) && hand(t2).length === 1);
}

section('Shrewd Negotiation: exchange control of target artifact you control and target artifact or creature you don\'t control');
{
  const r = comp("Exchange control of target artifact you control and target artifact or creature you don't control.", 'Shrewd Negotiation');
  check('compiles: two targets', r.supported && r.effects[0].kind === 'b134B-exchange-control' && r.requirements.length === 2 && /you control$/.test(r.requirements[0].scope) && /you don't control$/.test(r.requirements[1].scope), JSON.stringify(r));
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('My Rock', 'Artifact')), theirs = mk(t, 1, 'battlefield', GUY('Their Bear', ['G']));
  apply(t, r, { target0: mine.instanceId, target1: theirs.instanceId });
  check('the artifact and the creature swap controllers', bf(t, 1).includes(mine) && bf(t, 0).includes(theirs) && theirs.controllerId === t.P(0).playerId);
}

section('Imminent Doom: cast a spell with mana value equal to the number of doom counters, that much damage to any target');
{
  const TXT = 'Whenever you cast a spell with mana value equal to the number of doom counters on this enchantment, this enchantment deals that much damage to any target. Then put a doom counter on this enchantment.';
  const doom = (t, n) => { const c = mk(t, 0, 'battlefield', SC('Imminent Doom', 'Enchantment', `This enchantment enters with a doom counter on it.\n${TXT}`)); c.counters = { doom: n }; return c; };
  const cast = (t, mv, who = 0) => queueTriggers(t.game, { type: 'spell-cast', sourceId: 'spell-x', controllerId: t.P(who).playerId, playerId: t.P(who).playerId, manaValue: mv, typeLine: 'Sorcery', colors: [] });
  { const t = base(); const d = doom(t, 2); cast(t, 2); check('a spell with mana value 2 and 2 doom counters triggers', pendingFor(t, d).length === 1); }
  { const t = base(); const d = doom(t, 2); cast(t, 3); check('mana value 3 does not', pendingFor(t, d).length === 0); }
  { const t = base(); const d = doom(t, 2); cast(t, 2, 1); check('an opponent\'s spell does not', pendingFor(t, d).length === 0); }
  { const t = base(); const d = doom(t, 0); cast(t, 0); check('0 counters and a mana value 0 spell: triggers', pendingFor(t, d).length === 1); }
  { const t = base(); const d = doom(t, 3); cast(t, 3); const rows = (t.game.pendingTriggers || []).filter(x => x.sourceId === d.instanceId);
    const b = rows[0] && triggerBindings(t.game, rows[0]);
    check('"that much" is the spell\'s mana value', b && b.eventAmount === 3, JSON.stringify(b && b.eventAmount)); }
}

done();
