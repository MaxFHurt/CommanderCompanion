// Phase 15 batch 53 (agent C): Pendelhaven Elder, Tattermunge Witch, Kytheon's Tactics, Razorgrass Invoker, Wall of Dust, Somnophore,
// Keldon Twilight, Antagonism, Greener Pastures, Inflame, Quarry Colossus, Void Stalker, Forcemage Advocate, Exert Influence,
// Heretic's Punishment, Curzon Dax, Mark for Death, Avalanche Tusker, Bioplasm, Fell Shepherd.   node tests/node/b262.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { interveningIfFails, applyEffects, compileEffectText, moveCard, definitionFor, conditionHolds } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { validateAttack } from '../../src/engine/rules.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { castText } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b262-def-${++uid}`;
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
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const exile = (t, i = 0) => t.P(i).deck.exile;
const life = (t, i) => t.P(i).life;
const CRE = (name, p = 2, tt = 2, x = {}) => SC(name, 'Creature — Bear', '', { p, t: tt, ...x });
const pt = (t, c) => { const d = t.game.cardDefinitions[c.definitionId]; return [effectivePower(c, d, t.game), effectiveToughness(c, d, t.game)]; };
const kw = (t, c, k) => hasKeyword(c, t.game.cardDefinitions[c.definitionId], k, t.game);
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const r = analyzeDefinitionSupport(/Instant|Sorcery/i.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d); const spell = /Instant|Sorcery/i.test(type); return !r.unsupported.filter(u => !(spell && u.startsWith('Static: '))).length; };   // like rules-audit: a spell's own lines are not statics
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const checkCond = (t, who, e) => conditionHolds(t.game, t.P(who).playerId, e, {});
const util = { playerById: (g, id) => g.players.find(p => p.playerId === id), defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c, p, sub) => ({ id: c.instanceId, label: g.cardDefinitions[c.definitionId]?.name, sub }) };

section('Pendelhaven Elder: "Each 1/1 creature you control gets +1/+2 until end of turn."');
{
  const txt = 'Each 1/1 creature you control gets +1/+2 until end of turn.';
  const r = comp(txt, 'Pendelhaven Elder');
  check('compiles', r.supported && r.effects.length === 1 && r.effects[0].kind === 'pump-each' && !r.requirements.length, JSON.stringify(r));
  check('the card is fully automatic', auto('Pendelhaven Elder', 'Creature — Elf Shaman', `{T}: ${txt}`, { p: 1, t: 1 }));
  const t = base();
  const one = mk(t, 0, 'battlefield', CRE('One', 1, 1)), two = mk(t, 0, 'battlefield', CRE('Two', 2, 2)), big = mk(t, 0, 'battlefield', CRE('Counter', 0, 0));
  big.counters = { '+1/+1': 1 };
  const foe = mk(t, 1, 'battlefield', CRE('Foe', 1, 1)), wide = mk(t, 0, 'battlefield', CRE('Wide', 1, 2));
  apply(t, r);
  check('a 1/1 of mine becomes 2/3', JSON.stringify(pt(t, one)) === '[2,3]', JSON.stringify(pt(t, one)));
  check('a 0/0 with a +1/+1 counter counts as 1/1', JSON.stringify(pt(t, big)) === '[2,3]', JSON.stringify(pt(t, big)));
  check('a 2/2 is not changed', JSON.stringify(pt(t, two)) === '[2,2]');
  check('a 1/2 is not changed', JSON.stringify(pt(t, wide)) === '[1,2]');
  check('the opponent\'s 1/1 is not changed', JSON.stringify(pt(t, foe)) === '[1,1]');
  apply(t, r);
  check('a creature that is no longer 1/1 (it became 2/3) is not pumped again', JSON.stringify(pt(t, one)) === '[2,3]', JSON.stringify(pt(t, one)));
}

section('Tattermunge Witch: "Each blocked creature gets +1/+0 and gains trample until end of turn."');
{
  const txt = 'Each blocked creature gets +1/+0 and gains trample until end of turn.';
  const r = comp(txt, 'Tattermunge Witch');
  check('compiles to two effects on blocked creatures', r.supported && r.effects.length === 2 && r.effects.every(e => /b163c-blocked/.test(e.filter)), JSON.stringify(r));
  check('the card is fully automatic', auto('Tattermunge Witch', 'Creature — Goblin Shaman', `{R}{G}: ${txt}`, { p: 2, t: 2 }));
  const t = base();
  const a1 = mk(t, 0, 'battlefield', CRE('Blocked', 2, 2)), a2 = mk(t, 0, 'battlefield', CRE('Unblocked', 2, 2)), idle = mk(t, 0, 'battlefield', CRE('Idle', 2, 2));
  const blk = mk(t, 1, 'battlefield', CRE('Blocker', 3, 3));
  t.game.combatState = { attackers: [{ instanceId: a1.instanceId, defenderId: t.P(1).playerId }, { instanceId: a2.instanceId, defenderId: t.P(1).playerId }], defenders: [], blocks: { [t.P(1).playerId]: { confirmed: true, assignments: [{ blockerId: blk.instanceId, attackerId: a1.instanceId }] } }, damage: [], resolved: false };
  apply(t, r);
  check('the blocked attacker gets +1/+0 and trample', JSON.stringify(pt(t, a1)) === '[3,2]' && kw(t, a1, 'trample'), JSON.stringify(pt(t, a1)));
  check('an unblocked attacker is not changed', JSON.stringify(pt(t, a2)) === '[2,2]' && !kw(t, a2, 'trample'));
  check('a creature that is not attacking is not changed', JSON.stringify(pt(t, idle)) === '[2,2]');
  check('the blocker itself is not a blocked creature', JSON.stringify(pt(t, blk)) === '[3,3]');
}

section("Kytheon's Tactics: +2/+1, and vigilance too with spell mastery");
{
  const txt = "Creatures you control get +2/+1 until end of turn.\nSpell mastery — If there are two or more instant and/or sorcery cards in your graveyard, those creatures also gain vigilance until end of turn.";
  const r = comp(txt.replace('\n', ' '), "Kytheon's Tactics");
  check('compiles', r.supported && r.effects.length === 3 && r.effects[1].test === 'grave-instants', JSON.stringify(r));
  check('the card is fully automatic', auto("Kytheon's Tactics", 'Sorcery', txt));
  const setup = n => { const t = base(); const c = mk(t, 0, 'battlefield', CRE('Mine')), f = mk(t, 1, 'battlefield', CRE('Foe')); for (let i = 0; i < n; i++) mk(t, 0, 'graveyard', SC(`Spell${i}`, i % 2 ? 'Sorcery' : 'Instant')); mk(t, 0, 'graveyard', CRE('Dead')); return { t, c, f }; };
  let { t, c, f } = setup(2); apply(t, r);
  check('with two instants/sorceries: +2/+1 and vigilance on mine, the foe untouched', JSON.stringify(pt(t, c)) === '[4,3]' && kw(t, c, 'vigilance') && JSON.stringify(pt(t, f)) === '[2,2]' && !kw(t, f, 'vigilance'));
  ({ t, c, f } = setup(1)); apply(t, r);
  check('with one: +2/+1 only', JSON.stringify(pt(t, c)) === '[4,3]' && !kw(t, c, 'vigilance'));
}

section('Razorgrass Invoker: this creature and up to one other target creature each get +3/+3');
{
  const txt = 'This creature and up to one other target creature each get +3/+3 until end of turn.';
  const r = comp(txt, 'Razorgrass Invoker');
  check('compiles with an optional "other" target', r.supported && r.requirements.length === 1 && r.requirements[0].optional && r.requirements[0].notSource, JSON.stringify(r));
  check('the card is fully automatic', auto('Razorgrass Invoker', 'Creature — Elf Scout', `Vigilance\n{8}: ${txt}`, { p: 3, t: 3 }));
  const t = base(); const me = mk(t, 0, 'battlefield', CRE('Invoker', 3, 3)), other = mk(t, 0, 'battlefield', CRE('Other')), bystander = mk(t, 0, 'battlefield', CRE('By'));
  apply(t, r, { sourceId: me.instanceId, target0: other.instanceId });
  check('both get +3/+3, a bystander does not', JSON.stringify(pt(t, me)) === '[6,6]' && JSON.stringify(pt(t, other)) === '[5,5]' && JSON.stringify(pt(t, bystander)) === '[2,2]', JSON.stringify([pt(t, me), pt(t, other)]));
  const t2 = base(); const me2 = mk(t2, 0, 'battlefield', CRE('Invoker', 3, 3));
  apply(t2, r, { sourceId: me2.instanceId, target0: null });
  check('with no second target only the Invoker gets it', JSON.stringify(pt(t2, me2)) === '[6,6]');
}

section("Wall of Dust: the creature it blocks can't attack during its controller's next turn");
{
  const txt = "That creature can't attack during its controller's next turn.";
  const r = comp(txt, 'Wall of Dust');
  check('compiles', r.supported && r.effects[0].kind === 'b163C-no-attack-next', JSON.stringify(r));
  check('the card is fully automatic', auto('Wall of Dust', 'Creature — Wall', `Defender\nWhenever this creature blocks a creature, ${txt.toLowerCase().replace(/^that/, 'that')}`, { p: 1, t: 4 }));
  const t = base(); const wall = mk(t, 1, 'battlefield', SC('Wall of Dust', 'Creature — Wall', "Defender\nWhenever this creature blocks a creature, that creature can't attack during its controller's next turn.", { p: 1, t: 4 }));
  const att = mk(t, 0, 'battlefield', CRE('Attacker'));
  t.game.activePlayerId = t.P(0).playerId;
  queueTriggers(t.game, { type: 'blocks', blockerId: wall.instanceId, attackerId: att.instanceId, sourceId: wall.instanceId, controllerId: t.P(1).playerId });
  const rows = pendingFor(t, wall);
  check('the block fires the trigger', rows.length === 1, JSON.stringify(rows.length));
  const b = triggerBindings(t.game, rows[0]);
  check('"that creature" is the attacker', b.thatCard === att.instanceId, b.thatCard);
  const rr = comp(rows[0].effectText || rows[0].abilityText, 'Wall of Dust');
  apply(t, rr, { ...b, sourceId: wall.instanceId }, 1);
  const can = () => validateAttack({ game: t.game, attackerId: att.instanceId, defenderId: t.P(1).playerId, instance: att, definition: t.game.cardDefinitions[att.definitionId] }).reasons || [];
  advanceTurn(t.game);   // player 1's turn
  check('it is a different player\'s turn: nothing yet', !(att.temporaryEffects || []).some(e => e.restriction === 'cant-attack'));
  advanceTurn(t.game);   // back to player 0: its controller\'s next turn
  check("on its controller's next turn it has \"can't attack\"", t.game.activePlayerId === t.P(0).playerId && (att.temporaryEffects || []).some(e => e.restriction === 'cant-attack' && e.expires === 'cleanup'), JSON.stringify(att.temporaryEffects));
  t.game.phase = 'combat';
  check('and the attack is refused', can().length > 0, JSON.stringify(can()));
  advanceTurn(t.game); advanceTurn(t.game);
  check('the turn after that it can attack again', !(att.temporaryEffects || []).some(e => e.restriction === 'cant-attack') && !(t.game.b163CPending || []).length);
}

// plays a trigger the way the game does: event -> pending row -> bindings -> compiled effect text
const play = (t, src, event, who = 0, extra = {}) => {
  queueTriggers(t.game, event);
  const rows = pendingFor(t, src);
  return rows.map(row => { const b = { ...triggerBindings(t.game, row), sourceId: src.instanceId }; const r = comp(row.effectText || row.abilityText, row.sourceName || 'Test Card'); return { row, b, r }; });
};

section('Somnophore: tap target creature that player controls; it stays tapped while Somnophore remains on the battlefield');
{
  const txt = "Flying\nWhenever this creature deals damage to a player, tap target creature that player controls. That creature doesn't untap during its controller's untap step for as long as this creature remains on the battlefield.";
  check('the card is fully automatic', auto('Somnophore', 'Creature — Illusion', txt, { p: 2, t: 2 }));
  const t = base(); const som = mk(t, 0, 'battlefield', SC('Somnophore', 'Creature — Illusion', txt, { p: 2, t: 2 }));
  const foe = mk(t, 1, 'battlefield', CRE('Foe')), foe2 = mk(t, 1, 'battlefield', CRE('Foe2'));
  const plays = play(t, som, { type: 'combat-damage-player', sourceId: som.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2 });
  check('combat damage to a player fires it', plays.length === 1);
  const { b, r } = plays[0];
  check('the target must be a creature that player controls', r.requirements.length === 1 && b.eventPlayer === t.P(1).playerId && r.requirements[0].scope === 'target creature that player controls', JSON.stringify(r.requirements));
  apply(t, r, { ...b, target0: foe.instanceId });
  check('the creature is tapped, the other is not', foe.tapped === true && !foe2.tapped);
  foe2.tapped = true;
  t.end(0); // player 1's untap step happens when the turn passes
  check("it doesn't untap in its controller's untap step while Somnophore is on the battlefield", t.game.activePlayerId === t.P(1).playerId && foe.tapped === true && foe2.tapped === false, JSON.stringify([t.game.activePlayerId === t.P(1).playerId, foe.tapped, foe2.tapped]));
  moveCard(t.game, som.instanceId, 'graveyard');
  t.end(1); t.end(0);
  check('once Somnophore has left, it untaps', foe.tapped === false, String(foe.tapped));
}

section('Keldon Twilight: if no creatures attacked this turn, that player sacrifices a creature they controlled since the turn began');
{
  const txt = "At the beginning of each player's end step, if no creatures attacked this turn, that player sacrifices a creature of their choice that they controlled since the beginning of the turn.";
  check('the card is fully automatic', auto('Keldon Twilight', 'Enchantment', txt));
  const setup = () => { const t = base(); const kt = mk(t, 0, 'battlefield', SC('Keldon Twilight', 'Enchantment', txt)); return { t, kt }; };
  let { t, kt } = setup();
  const old1 = mk(t, 1, 'battlefield', CRE('Old1')), old2 = mk(t, 1, 'battlefield', CRE('Old2')), fresh = mk(t, 1, 'battlefield', CRE('Fresh'));
  fresh.enteredTurn = t.game.turnNumber; fresh.controlSinceTurn = t.game.turnNumber;
  t.game.activePlayerId = t.P(1).playerId;
  const plays = play(t, kt, { type: 'end-step', playerId: t.P(1).playerId, controllerId: t.P(1).playerId });
  check('fires at the end step of the other player too', plays.length === 1);
  const { b, r } = plays[0];
  check('"that player" is the player whose end step it is', b.eventPlayer === t.P(1).playerId, b.eventPlayer);
  const asked = [];
  const bind = { ...b };
  gatherRequirements(t.game, { player: t.P(0), sourceName: 'Keldon Twilight', cancellable: false }, r.requirements, bind, (k, f) => { const d = f(); asked.push(d); return [d.options[0].id]; });
  check('that player is asked, and only offered the creatures they held since the turn began', asked.length === 1 && asked[0].playerId === t.P(1).playerId && asked[0].options.length === 2 && !asked[0].options.some(o => o.id === fresh.instanceId), JSON.stringify(asked.map(a => [a.playerId, a.options.map(o => o.id)])));
  apply(t, r, bind);
  check('one of the old creatures is sacrificed, the fresh one stays', gy(t, 1).length === 1 && bf(t, 1).includes(fresh) && bf(t, 1).length === 2);
  // a creature attacked this turn: nothing happens (the condition is the first effect of the trigger: dropped before it goes on the stack)
  ({ t, kt } = setup());
  const o = mk(t, 1, 'battlefield', CRE('Old'));
  queueTriggers(t.game, { type: 'attacks', sourceId: o.instanceId, controllerId: t.P(1).playerId, defenderId: t.P(0).playerId });
  const r2 = comp(plays[0].row.effectText || plays[0].row.abilityText, 'Keldon Twilight');
  const iv = r2.effects[0];
  check('with an attack this turn the condition is false', checkCond(t, 0, iv) === false);
  check('and the trigger is dropped before it goes on the stack', interveningIfFails(t.game, t.P(0).playerId, r2.effects, {}) === true);
  ({ t, kt } = setup());
  check('with no attack this turn the condition is true', checkCond(t, 0, iv) === true);
  check('it is an intervening if: with an attack the trigger is dropped, without it stays', interveningIfFails(t.game, t.P(0).playerId, r2.effects, {}) === false);
  // an attack by someone else last turn does not count
  queueTriggers(t.game, { type: 'attacks', sourceId: 'x', controllerId: t.P(1).playerId, defenderId: t.P(0).playerId });
  t.game.turnNumber += 1;
  check('an attack on an earlier turn does not count', checkCond(t, 0, iv) === true);
}

section('Antagonism: 2 damage to that player unless one of their opponents was dealt damage this turn');
{
  const txt = "At the beginning of each player's end step, this enchantment deals 2 damage to that player unless one of their opponents was dealt damage this turn.";
  check('the card is fully automatic', auto('Antagonism', 'Enchantment', txt));
  const run3 = (hurt, how = 'damage-player') => {
    const t = base(3); const an = mk(t, 0, 'battlefield', SC('Antagonism', 'Enchantment', txt));
    if (hurt != null) queueTriggers(t.game, { type: how, playerId: t.P(hurt).playerId, amount: 3, sourceId: 'src', controllerId: t.P(1).playerId, ...(how === 'damage-player' ? { combat: false } : {}) });
    const plays = play(t, an, { type: 'end-step', playerId: t.P(1).playerId, controllerId: t.P(1).playerId });
    const l0 = [life(t, 0), life(t, 1), life(t, 2)];
    apply(t, plays[0].r, plays[0].b);
    return { t, d: [life(t, 0) - l0[0], life(t, 1) - l0[1], life(t, 2) - l0[2]] };
  };
  let x = run3(null);
  check('nobody was dealt damage: that player (not the enchantment\'s controller) takes 2', JSON.stringify(x.d) === '[0,-2,0]', JSON.stringify(x.d));
  x = run3(2);
  check('one of their opponents was dealt damage: nothing', JSON.stringify(x.d) === '[0,0,0]', JSON.stringify(x.d));
  x = run3(2, 'combat-damage-player');
  check('combat damage counts too', JSON.stringify(x.d) === '[0,0,0]', JSON.stringify(x.d));
  x = run3(1);
  check('damage dealt to that player themselves does not count: they still take 2', JSON.stringify(x.d) === '[0,-2,0]', JSON.stringify(x.d));
  x = run3(0);
  check('damage dealt to the enchantment\'s controller counts (they are an opponent of that player)', JSON.stringify(x.d) === '[0,0,0]', JSON.stringify(x.d));
  const t = base(3); const an = mk(t, 0, 'battlefield', SC('Antagonism', 'Enchantment', txt));
  queueTriggers(t.game, { type: 'damage-player', playerId: t.P(2).playerId, amount: 3, sourceId: 'src', controllerId: t.P(1).playerId });
  t.game.turnNumber += 1;
  const plays = play(t, an, { type: 'end-step', playerId: t.P(1).playerId, controllerId: t.P(1).playerId }); const l1 = life(t, 1); apply(t, plays[0].r, plays[0].b);
  check('damage on an earlier turn does not count', life(t, 1) === l1 - 2);
}

section("Greener Pastures: the player (not its controller) with more lands makes a Saproling");
{
  const txt = "At the beginning of each player's upkeep, if that player controls more lands than each other player, the player creates a 1/1 green Saproling creature token.";
  check('the card is fully automatic', auto('Greener Pastures', 'Enchantment', txt));
  const go = (l0, l1, up = 1) => {
    const t = base(); const gp = mk(t, 0, 'battlefield', SC('Greener Pastures', 'Enchantment', txt));
    for (let i = 0; i < l0; i++) mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
    for (let i = 0; i < l1; i++) mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest'));
    const plays = play(t, gp, { type: 'upkeep', playerId: t.P(up).playerId, controllerId: t.P(up).playerId });
    const iv = plays[0].r.effects[0], ok2 = plays.length === 1;
    apply(t, plays[0].r, plays[0].b);
    const sap = i => bf(t, i).filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Saproling').length;
    return { ok2, s: [sap(0), sap(1)] };
  };
  let x = go(2, 4, 1);
  check("the opponent has more lands on their own upkeep: THEY get the Saproling", x.ok2 && JSON.stringify(x.s) === '[0,1]', JSON.stringify(x.s));
  x = go(2, 4, 0);
  check('on my upkeep I have fewer lands: nothing', JSON.stringify(x.s) === '[0,0]', JSON.stringify(x.s));
  x = go(4, 2, 0);
  check('on my upkeep with more lands: I get it', JSON.stringify(x.s) === '[1,0]', JSON.stringify(x.s));
  x = go(3, 3, 1);
  check('equal lands: nothing', JSON.stringify(x.s) === '[0,0]', JSON.stringify(x.s));
}

section('Inflame: 2 damage to each creature that was dealt damage this turn');
{
  const txt = 'Inflame deals 2 damage to each creature dealt damage this turn.';
  const r = comp(txt, 'Inflame');
  check('compiles', r.supported && r.effects[0].kind === 'damage-each' && /b163c-damaged/.test(r.effects[0].filter), JSON.stringify(r));
  check('the card is fully automatic', auto('Inflame', 'Instant', txt));
  const t = base();
  const hurt = mk(t, 0, 'battlefield', CRE('Hurt', 1, 5)), clean = mk(t, 1, 'battlefield', CRE('Clean', 2, 2)), hurt2 = mk(t, 1, 'battlefield', CRE('Hurt2', 3, 3));
  apply(t, comp('Bolt deals 1 damage to target creature.', 'Bolt'), { sourceId: 'bolt-1', target0: hurt.instanceId });
  apply(t, comp('Bolt deals 1 damage to target creature.', 'Bolt'), { sourceId: 'bolt-2', target0: hurt2.instanceId });
  apply(t, r, { sourceId: 'inflame-1' });
  check('the creatures already dealt damage take 2 more (1/5: 3 marked; 3/3: dies)', Number(hurt.damageMarked || 0) === 3 && gy(t, 1).includes(hurt2), JSON.stringify([hurt.damageMarked, hurt2.damageMarked]));
  check('a creature that was not dealt damage is untouched', Number(clean.damageMarked || 0) === 0 && bf(t, 1).includes(clean));
  const t2 = base(); const c2 = mk(t2, 0, 'battlefield', CRE('NoDamage', 2, 2));
  apply(t2, r, { sourceId: 'inflame-2' });
  check('with no damage dealt this turn nothing happens', Number(c2.damageMarked || 0) === 0 && bf(t2).includes(c2));
  const t3 = base(); const c3 = mk(t3, 0, 'battlefield', CRE('Old', 2, 9));
  apply(t3, comp('Bolt deals 1 damage to target creature.', 'Bolt'), { sourceId: 'bolt-3', target0: c3.instanceId });
  t3.game.turnNumber += 1; c3.damageMarked = 0;
  apply(t3, r, { sourceId: 'inflame-3' });
  check('damage dealt on an earlier turn does not count', Number(c3.damageMarked || 0) === 0);
}

section('Quarry Colossus: just beneath the top X cards, X = the number of Plains you control');
{
  const txt = 'When this creature enters, put target creature into its owner\'s library just beneath the top X cards of that library, where X is the number of Plains you control.';
  check('the card is fully automatic', auto('Quarry Colossus', 'Creature — Giant', txt, { p: 7, t: 7 }));
  const eff = txt.replace(/^When this creature enters, /, '');
  const r = comp(eff, 'Quarry Colossus');
  check('compiles with one creature target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'target', JSON.stringify(r));
  const go = (plains, mine = false) => {
    const t = base(); for (let i = 0; i < plains; i++) mk(t, 0, 'battlefield', SC('Plains', 'Basic Land — Plains'));
    mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
    const foe = mk(t, mine ? 0 : 1, 'battlefield', CRE('Victim')); const owner = mine ? 0 : 1;
    const top0 = lib(t, owner).slice(0, 5).map(c => c.instanceId);
    apply(t, r, { sourceId: 'q', target0: foe.instanceId });
    return { t, foe, owner, top0, pos: lib(t, owner).findIndex(c => c === foe) };
  };
  let x = go(3);
  check('3 Plains (a Forest does not count): it is the fourth card', x.pos === 3 && !bf(x.t, 1).includes(x.foe), String(x.pos));
  check('the cards that were on top stay on top, in order', JSON.stringify(lib(x.t, 1).slice(0, 3).map(c => c.instanceId)) === JSON.stringify(x.top0.slice(0, 3)));
  x = go(0);
  check('no Plains: on top', x.pos === 0);
  x = go(2, true);
  check('my own creature goes into my library', x.pos === 2 && x.owner === 0);
  const t = base(); const stolen = mk(t, 0, 'battlefield', CRE('Stolen')); stolen.ownerId = t.P(1).playerId;
  apply(t, r, { sourceId: 'q', target0: stolen.instanceId });
  check('a creature I control but do not own goes into its OWNER\'s library', lib(t, 1).includes(stolen) && !lib(t, 0).includes(stolen));
}

section("Void Stalker: this creature and target creature go on top of their owners' libraries, then those players shuffle");
{
  const txt = "{2}{U}, {T}: Put this creature and target creature on top of their owners' libraries, then those players shuffle their libraries.";
  check('the card is fully automatic', auto('Void Stalker', 'Creature — Elemental', txt, { p: 2, t: 1 }));
  const r = comp("Put this creature and target creature on top of their owners' libraries, then those players shuffle their libraries.", 'Void Stalker');
  const t = base(); const vs = mk(t, 0, 'battlefield', CRE('Void Stalker', 2, 1)), foe = mk(t, 1, 'battlefield', CRE('Foe'));
  const before = [lib(t, 0).map(c => c.instanceId).join(), lib(t, 1).map(c => c.instanceId).join()], n0 = [lib(t, 0).length, lib(t, 1).length];
  apply(t, r, { sourceId: vs.instanceId, target0: foe.instanceId });
  check("both are in their owners' libraries (one more card each), not on the battlefield", lib(t, 0).includes(vs) && lib(t, 1).includes(foe) && lib(t, 0).length === n0[0] + 1 && lib(t, 1).length === n0[1] + 1 && !bf(t, 0).includes(vs) && !bf(t, 1).includes(foe));
  check('both libraries are shuffled (not simply put on top)', lib(t, 0)[0] !== vs || lib(t, 1)[0] !== foe || lib(t, 0).map(c => c.instanceId).join() !== before[0]);
  const t2 = base(); const vs2 = mk(t2, 0, 'battlefield', CRE('Void Stalker')), mine = mk(t2, 0, 'battlefield', CRE('Mine')); const sz = lib(t2, 0).length;
  apply(t2, r, { sourceId: vs2.instanceId, target0: mine.instanceId });
  check('targeting my own creature: both go into my library', lib(t2, 0).length === sz + 2 && lib(t2, 0).includes(vs2) && lib(t2, 0).includes(mine));
  const t3 = base(); const vs3 = mk(t3, 0, 'battlefield', CRE('Void Stalker'));
  apply(t3, r, { sourceId: vs3.instanceId, target0: vs3.instanceId });
  check('targeting itself: it moves once', lib(t3, 0).filter(c => c === vs3).length === 1);
  const t4 = base(); const vs4 = mk(t4, 0, 'graveyard', CRE('Void Stalker')), foe4 = mk(t4, 1, 'battlefield', CRE('Foe'));
  apply(t4, r, { sourceId: vs4.instanceId, target0: foe4.instanceId });
  check('if Void Stalker is no longer on the battlefield only the target moves (it does not come out of the graveyard)', gy(t4, 0).includes(vs4) && lib(t4, 1).includes(foe4));
}

section('Forcemage Advocate: return a card from an opponent\'s graveyard to their hand; +1/+1 counter on a creature');
{
  const txt = "{T}: Return target card from an opponent's graveyard to their hand. Put a +1/+1 counter on target creature.";
  check('the card is fully automatic', auto('Forcemage Advocate', 'Creature — Centaur Shaman', txt, { p: 2, t: 2 }));
  const r = comp("Return target card from an opponent's graveyard to their hand. Put a +1/+1 counter on target creature.", 'Forcemage Advocate');
  check('compiles with a graveyard target and a creature target', r.supported && r.requirements.length === 2 && r.requirements[0].kind === 'graveyard-target' && r.requirements[1].kind === 'target', JSON.stringify(r.requirements));
  const t = base(); const mine = mk(t, 0, 'graveyard', CRE('MyDead')), theirs = mk(t, 1, 'graveyard', CRE('TheirDead')), me = mk(t, 0, 'battlefield', CRE('Me'));
  apply(t, r, { sourceId: me.instanceId, grave0: theirs.instanceId, target0: me.instanceId });
  check("their card goes to THEIR hand and I get the counter", hand(t, 1).includes(theirs) && !gy(t, 1).includes(theirs) && me.counters?.['+1/+1'] === 1, JSON.stringify([hand(t, 1).includes(theirs), me.counters]));
  apply(t, r, { sourceId: me.instanceId, grave0: mine.instanceId, target0: me.instanceId });
  check('a card in my own graveyard is not a legal target: it stays (the counter part still happens)', gy(t, 0).includes(mine) && !hand(t, 0).includes(mine) && me.counters?.['+1/+1'] === 2);
  const t2 = base(); const gone = mk(t2, 1, 'graveyard', CRE('Gone')), me2 = mk(t2, 0, 'battlefield', CRE('Me'));
  moveCard(t2.game, gone.instanceId, 'exile');
  apply(t2, r, { sourceId: me2.instanceId, grave0: gone.instanceId, target0: me2.instanceId });
  check('a target that left the graveyard is not returned', !hand(t2, 1).includes(gone) && exile(t2, 1).includes(gone));
}

section('Exert Influence (Converge): gain control only if power <= the colours of mana spent');
{
  const txt = 'Converge — Gain control of target creature if its power is less than or equal to the number of colors of mana spent to cast this spell.';
  check('the card is fully automatic', auto('Exert Influence', 'Sorcery', txt));
  const r = comp(txt.replace(/^Converge — /, ''), 'Exert Influence');
  const go = (power, colors) => {
    const t = base(); const spell = mk(t, 0, 'hand', SC('Exert Influence', 'Sorcery', txt)); spell.colorsSpent = colors;
    const foe = mk(t, 1, 'battlefield', CRE('Foe', power, 5));
    apply(t, r, { sourceId: spell.instanceId, target0: foe.instanceId });
    return bf(t, 0).includes(foe);
  };
  check('power 2, two colours spent: control', go(2, ['U', 'G']) === true);
  check('power 3, two colours spent: no control', go(3, ['U', 'G']) === false);
  check('power 2, one colour spent: no control', go(2, ['U']) === false);
  check('power 0, no colours: control (0 <= 0)', go(0, []) === true);
  const t = base(); const spell = mk(t, 0, 'hand', SC('Exert Influence', 'Sorcery', txt)); spell.colorsSpent = ['U', 'G', 'R'];
  const foe = mk(t, 1, 'battlefield', CRE('Foe', 1, 1)); foe.counters = { '+1/+1': 3 };
  apply(t, r, { sourceId: spell.instanceId, target0: foe.instanceId });
  check('the power is the current power (with counters: 4 > 3)', !bf(t, 0).includes(foe));
}

section("Heretic's Punishment: mill three, then damage equal to the greatest mana value among the milled cards");
{
  const txt = "{3}{R}: Choose any target, then mill three cards. This enchantment deals damage to that permanent or player equal to the greatest mana value among the milled cards.";
  check('the card is fully automatic', auto("Heretic's Punishment", 'Enchantment', txt));
  const r = comp("Choose any target, then mill three cards. This enchantment deals damage to that permanent or player equal to the greatest mana value among the milled cards.", "Heretic's Punishment");
  check('compiles with an any-target requirement', r.supported && r.requirements.length === 1 && r.requirements[0].scope === 'any target', JSON.stringify(r));
  const top3 = (t, mvs) => { const l = lib(t, 0); for (const mv of mvs.slice().reverse()) { const c = mk(t, 0, 'library', SC(`C${mv}`, 'Instant', '', { cmc: mv })); l.splice(l.indexOf(c), 1); l.unshift(c); } };
  let t = base(); const hp = mk(t, 0, 'battlefield', SC("Heretic's Punishment", 'Enchantment', txt)); top3(t, [1, 4, 2]); const fourth = lib(t, 0)[3];
  const foe = mk(t, 1, 'battlefield', CRE('Foe', 2, 9)), g0 = gy(t, 0).length;
  apply(t, r, { sourceId: hp.instanceId, target0: foe.instanceId });
  check('three cards are milled, the card below them is not', gy(t, 0).length === g0 + 3 && lib(t, 0)[0] === fourth);
  check('4 damage (the greatest of 1, 4, 2) to the chosen permanent', Number(foe.damageMarked || 0) === 4, String(foe.damageMarked));
  t = base(); const hp2 = mk(t, 0, 'battlefield', SC("Heretic's Punishment", 'Enchantment', txt)); top3(t, [0, 3, 0]); const l1 = life(t, 1);
  apply(t, r, { sourceId: hp2.instanceId, target0: t.P(1).playerId });
  check('a player target takes the damage', life(t, 1) === l1 - 3, `${l1} -> ${life(t, 1)}`);
  t = base(); const hp3 = mk(t, 0, 'battlefield', SC("Heretic's Punishment", 'Enchantment', txt)); top3(t, [0, 0, 0]); const l2 = life(t, 1);
  apply(t, r, { sourceId: hp3.instanceId, target0: t.P(1).playerId });
  check('all mana value 0: no damage', life(t, 1) === l2);
  t = base(); const hp4 = mk(t, 0, 'battlefield', SC("Heretic's Punishment", 'Enchantment', txt)); const only = top3(t, [5]) || lib(t, 0)[0]; lib(t, 0).length = 1; const l3 = life(t, 1);
  apply(t, r, { sourceId: hp4.instanceId, target0: t.P(1).playerId });
  check('a library of one card: that card counts (damage 5)', life(t, 1) === l3 - 5 && gy(t, 0).length >= 1 && lib(t, 0).length === 0, String(l3 - life(t, 1)));
}

section('Curzon Dax: put a creature card with mana value 3 or less from your hand onto the battlefield');
{
  const txt = 'When Curzon Dax dies, you may put a creature card with mana value 3 or less from your hand onto the battlefield.';
  check('the card is fully automatic', auto('Curzon Dax, Bound by Blood', 'Legendary Creature — Trill Warrior', `Whenever another Klingon or Warrior you control dies, Curzon Dax deals 1 damage to each opponent.\n${txt}`, { p: 3, t: 3 }));
  const r = comp('You may put a creature card with mana value 3 or less from your hand onto the battlefield.', 'Curzon Dax, Bound by Blood');
  check('compiles', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'hand-card', JSON.stringify(r));
  const t = base(); const h = hand(t, 0); h.splice(0);
  const small = mk(t, 0, 'hand', CRE('Small', 1, 1, { cmc: 2 })), edge = mk(t, 0, 'hand', CRE('Edge', 2, 2, { cmc: 3 })), big = mk(t, 0, 'hand', CRE('Big', 5, 5, { cmc: 5 })), land = mk(t, 0, 'hand', SC('Forest', 'Basic Land — Forest')), spell = mk(t, 0, 'hand', SC('Bolt', 'Instant', '', { cmc: 1 }));
  const seen = []; const b = { sourceId: 'cd' };
  gatherRequirements(t.game, { player: t.P(0), sourceName: 'Curzon Dax', cancellable: false }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return d.options[0].id; });
  const ids = (seen[0]?.options || []).map(o => o.id).sort();
  check('only creature cards with mana value 3 or less are offered', JSON.stringify(ids) === JSON.stringify([small.instanceId, edge.instanceId].sort()), JSON.stringify(ids));
  apply(t, r, { ...b, handCard0: small.instanceId });
  check('the chosen creature enters the battlefield', bf(t, 0).includes(small) && !hand(t, 0).includes(small) && hand(t, 0).includes(big));
  apply(t, r, { ...b, handCard0: null });
  check('choosing nothing is allowed', hand(t, 0).includes(edge) && hand(t, 0).includes(big));
}

section('Mark for Death: it blocks if able, is untapped, and the opponent\'s other creatures can\'t block');
{
  const txt = 'Target creature an opponent controls blocks this turn if able. Untap that creature. Other creatures that player controls can\'t block this turn.';
  check('the card is fully automatic', auto('Mark for Death', 'Sorcery', txt));
  const r = comp(txt, 'Mark for Death');
  check('compiles with one target', r.supported && r.requirements.length === 1, JSON.stringify(r.requirements));
  const t = base(); const a = mk(t, 1, 'battlefield', CRE('A')), b = mk(t, 1, 'battlefield', CRE('B')), c = mk(t, 1, 'battlefield', CRE('C')), mine = mk(t, 0, 'battlefield', CRE('Mine')), art = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  a.tapped = true;
  apply(t, r, { target0: a.instanceId });
  const has = (card, f) => (card.temporaryEffects || []).some(f);
  check('the target must block and is untapped', a.tapped === false && has(a, e => e.kind === 'must-block-any'));
  check('the target itself can still block', !has(a, e => e.restriction === 'cant-block'));
  check('the other creatures of that player can\'t block', has(b, e => e.restriction === 'cant-block') && has(c, e => e.restriction === 'cant-block'));
  check('my creatures and their non-creatures are untouched', !has(mine, e => e.restriction === 'cant-block') && !has(art, e => e.restriction === 'cant-block'));
}

section('Avalanche Tusker: target creature defending player controls blocks it this combat if able');
{
  const txt = 'Whenever this creature attacks, target creature defending player controls blocks it this combat if able.';
  check('the card is fully automatic', auto('Avalanche Tusker', 'Creature — Elephant Warrior', txt, { p: 5, t: 4 }));
  const t = base(3); const tusk = mk(t, 0, 'battlefield', SC('Avalanche Tusker', 'Creature — Elephant Warrior', txt, { p: 5, t: 4 }));
  const d1 = mk(t, 1, 'battlefield', CRE('Defender1')), d2 = mk(t, 2, 'battlefield', CRE('Other player'));
  t.game.combatState = { attackers: [{ instanceId: tusk.instanceId, defenderId: t.P(1).playerId }], defenders: [], blocks: {}, damage: [], resolved: false };
  const plays = play(t, tusk, { type: 'attacks', sourceId: tusk.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId });
  check('the attack fires it', plays.length === 1);
  const { b, r } = plays[0];
  const seen = []; gatherRequirements(t.game, { player: t.P(0), sourceName: 'Avalanche Tusker', cancellable: false, source: tusk }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return d.options[0].id; });
  const ids = (seen[0]?.options || []).map(o => o.id);
  check('only the creatures of the player being attacked are offered', ids.length === 1 && ids[0] === d1.instanceId, JSON.stringify(ids));
  apply(t, r, b);
  const fb = (d1.temporaryEffects || []).find(e => e.kind === 'forced-block');
  check('that creature must block the Tusker this combat', fb && fb.attackerId === tusk.instanceId && fb.expires === 'end-combat', JSON.stringify(d1.temporaryEffects));
  check('the other player\'s creature is untouched', !(d2.temporaryEffects || []).length);
}

section('Bioplasm: exile the top card; a creature card gives +X/+Y (its power and toughness)');
{
  const txt = "Whenever this creature attacks, exile the top card of your library. If it's a creature card, this creature gets +X/+Y until end of turn, where X is the exiled creature card's power and Y is its toughness.";
  check('the card is fully automatic', auto('Bioplasm', 'Creature — Ooze', txt, { p: 3, t: 3 }));
  const eff = txt.replace(/^Whenever this creature attacks, /, '');
  const r = comp(eff, 'Bioplasm');
  const top = (t, scry) => { const c = mk(t, 0, 'library', scry); const l = lib(t, 0); l.splice(l.indexOf(c), 1); l.unshift(c); return c; };
  let t = base(); const bio = mk(t, 0, 'battlefield', SC('Bioplasm', 'Creature — Ooze', txt, { p: 3, t: 3 })); const card = top(t, CRE('Big', 4, 6));
  apply(t, r, { sourceId: bio.instanceId });
  check('a creature card: exiled, Bioplasm gets +4/+6', exile(t, 0).includes(card) && JSON.stringify(pt(t, bio)) === '[7,9]', JSON.stringify(pt(t, bio)));
  t = base(); const bio2 = mk(t, 0, 'battlefield', SC('Bioplasm', 'Creature — Ooze', txt, { p: 3, t: 3 })); const rock = top(t, SC('Rock', 'Artifact'));
  apply(t, r, { sourceId: bio2.instanceId });
  check('a noncreature card: exiled, no bonus', exile(t, 0).includes(rock) && JSON.stringify(pt(t, bio2)) === '[3,3]');
  t = base(); const bio3 = mk(t, 0, 'battlefield', SC('Bioplasm', 'Creature — Ooze', txt, { p: 3, t: 3 })); t.P(0).deck.remainingLibrary.length = 0;
  apply(t, r, { sourceId: bio3.instanceId });
  check('an empty library: nothing happens', JSON.stringify(pt(t, bio3)) === '[3,3]');
  t = base(); const bio4 = mk(t, 0, 'battlefield', SC('Bioplasm', 'Creature — Ooze', txt, { p: 3, t: 3 })); const w = top(t, CRE('Wurm', 2, 2)); w.counters = { '+1/+1': 5 };
  apply(t, r, { sourceId: bio4.instanceId });
  check('the card\'s own power in exile (no counters): +2/+2', JSON.stringify(pt(t, bio4)) === '[5,5]', JSON.stringify(pt(t, bio4)));
}

section('Fell Shepherd: return all creature cards put into your graveyard from the battlefield this turn');
{
  const txt = 'Whenever this creature deals combat damage to a player, you may return to your hand all creature cards that were put into your graveyard from the battlefield this turn.';
  check('the card is fully automatic', auto('Fell Shepherd', 'Creature — Avatar', `${txt}\n{B}, Sacrifice another creature: Target creature gets -2/-2 until end of turn.`, { p: 8, t: 6 }));
  const r = comp('You may return to your hand all creature cards that were put into your graveyard from the battlefield this turn.', 'Fell Shepherd');
  check('compiles', r.supported && r.effects[0].kind === 'b163C-return-died', JSON.stringify(r));
  const t = base(); const fs = mk(t, 0, 'battlefield', CRE('Fell Shepherd', 8, 6));
  const die = (i, card) => moveCard(t.game, card.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  const dead1 = mk(t, 0, 'battlefield', CRE('Dead1')), dead2 = mk(t, 0, 'battlefield', SC('Dead artifact creature', 'Artifact Creature — Golem', '', { p: 1, t: 1 })), rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), theirs = mk(t, 1, 'battlefield', CRE('Theirs')), tok = mk(t, 0, 'battlefield', CRE('Token')), old = mk(t, 0, 'graveyard', CRE('Old'));
  tok.token = true; const mine2 = mk(t, 0, 'battlefield', CRE('Exiled later'));
  for (const c of [dead1, dead2, rock, theirs, tok, mine2]) die(0, c);
  moveCard(t.game, mine2.instanceId, 'exile');
  const h0 = hand(t, 0).length;
  apply(t, r, { sourceId: fs.instanceId });
  check('my creature cards that died this turn return to my hand (two of them)', hand(t, 0).includes(dead1) && hand(t, 0).includes(dead2) && hand(t, 0).length === h0 + 2, String(hand(t, 0).length - h0));
  check('not the artifact, the opponent\'s creature, the token, the card already in the graveyard, or the exiled one', !hand(t, 0).includes(rock) && gy(t, 0).includes(rock) && gy(t, 1).includes(theirs) && !hand(t, 1).includes(theirs) && gy(t, 0).includes(old) && !hand(t, 0).includes(old) && !hand(t, 0).includes(mine2));
  t.game.turnNumber += 1;
  const late = mk(t, 0, 'battlefield', CRE('Late')); die(0, late);
  const h1 = hand(t, 0).length; apply(t, r, { sourceId: fs.instanceId });
  check('only the creatures from the current turn: yesterday\'s dead stay', hand(t, 0).length === h1 + 1 && hand(t, 0).includes(late));
}

section('Transgress the Mind: you choose a card with mana value 3 or greater from their hand and exile it');
{
  const txt = 'Devoid (This card has no color.)\nTarget player reveals their hand. You choose a card from it with mana value 3 or greater and exile that card.';
  check('the card is fully automatic (with its Devoid line)', auto('Transgress the Mind', 'Sorcery', txt));
  const r = comp(txt, 'Transgress the Mind');
  check('compiles with a player target and a hand pick with the mana value limit', r.supported && r.effects[0].kind === 'hand-pick-move' && r.effects[0].to === 'exile' && r.requirements.some(q => q.kind === 'hand-pick' && /mana value 3 or greater/.test(q.filter)), JSON.stringify(r.requirements));
  const t = base(); hand(t, 1).splice(0);
  const two = mk(t, 1, 'hand', CRE('Two', 2, 2, { cmc: 2 })), three = mk(t, 1, 'hand', CRE('Three', 3, 3, { cmc: 3 })), land = mk(t, 1, 'hand', SC('Forest', 'Basic Land — Forest')), five = mk(t, 1, 'hand', SC('Five', 'Sorcery', '', { cmc: 5 }));
  const seen = []; const b = { sourceId: 'tm' };
  gatherRequirements(t.game, { player: t.P(0), sourceName: 'Transgress the Mind', cancellable: false }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return d.kind === 'choose-many' ? [d.options.find(o => !o.disabled).id] : t.P(1).playerId; });
  const pick = seen.find(d => d.kind === 'choose-many');
  const ok2 = pick && pick.options.filter(o => !o.disabled).map(o => o.id).sort();
  check('only cards with mana value 3 or greater can be chosen (a land and a 2-drop cannot)', JSON.stringify(ok2) === JSON.stringify([three.instanceId, five.instanceId].sort()), JSON.stringify(ok2));
  apply(t, r, { ...b, handPick0: [five.instanceId] });
  check('the chosen card is exiled from that player\'s hand', exile(t, 1).includes(five) && !hand(t, 1).includes(five) && hand(t, 1).length === 3);
}

done();
