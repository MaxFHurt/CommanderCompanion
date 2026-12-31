// Phase 14 batch 16, agent B (rules long tail, effects-b126B.js): Oketra's Last Mercy, Tibalt, Celestial Flare, Insurrection, Overmaster,
// Gideon the Oathsworn, Madcap Experiment / Audacious Reshapers, Klothys's Design, Unified Will, Roiling Terrain, Gleancrawler / No Rest for
// the Wicked, Mindshrieker, Savage Swipe, Finale of Glory. Each wording is played through the real engine, with a negative case where it matters.
//   node tests/node/b150.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, cardMatchesFilter } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower } from '../../src/engine/combat.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b150-def-${++uid}`;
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
const PID = (t, i = 0) => t.P(i).playerId;
const run = (t, text, bindings = {}, name, who = 0) => { const r = comp(text, name); applyEffects(t.game, PID(t, who), r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings }); return r; };
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const inZone = (t, i, zone, c) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);
const CRE = (n, p = 2, tt = 2) => SC(n, 'Creature — Bear', '', { p, t: tt });

section("Oketra's Last Mercy: life total becomes the starting life total");
{
  const r = comp("Your life total becomes equal to your starting life total. Lands you control don't untap during your next untap step.", "Oketra's Last Mercy");
  check('reads whole', r.supported && r.effects[0].kind === 'b126B-set-life-start', JSON.stringify(r.effects));
  const t = base(); t.P(0).life = 7; run(t, 'Your life total becomes equal to your starting life total.');
  check('7 life -> 40', t.P(0).life === 40, String(t.P(0).life));
  const t2 = base(); t2.P(0).life = 55; run(t2, 'Your life total becomes equal to your starting life total.');
  check('55 life -> 40 (it can go down)', t2.P(0).life === 40, String(t2.P(0).life));
  const t3 = base(); t3.game.rules = { ...(t3.game.rules || {}), startingLife: 30 }; t3.P(0).life = 5; run(t3, 'Your life total becomes equal to your starting life total.');
  check('uses the game\'s starting life (30)', t3.P(0).life === 30, String(t3.P(0).life));
  check('"your life total becomes equal to your life total"-style near miss stays by hand', !comp('Your life total becomes equal to the highest life total among your opponents.').supported);
}

section('Tibalt, the Fiend-Blooded: damage equal to the cards in that player\'s hand');
{
  const txt = "Tibalt deals damage equal to the number of cards in target player's hand to that player.";
  const r = comp(txt, 'Tibalt, the Fiend-Blooded');
  check('reads with the short name', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); for (let i = 0; i < 3; i++) mk(t, 1, 'hand', SC(`H${i}`, 'Instant')); mk(t, 0, 'hand', SC('Mine', 'Instant'));
  t.P(1).life = 40; t.P(0).life = 40;
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: PID(t, 1) });
  check('3 cards in their hand: 3 damage to them, none to me', t.P(1).life === 37 && t.P(0).life === 40, `${t.P(1).life} ${t.P(0).life}`);
  const t2 = base(); t2.P(1).life = 40;
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: PID(t2, 1) });
  check('empty hand: no damage', t2.P(1).life === 40);
}

section('Celestial Flare: they sacrifice an attacking or blocking creature');
{
  const r = comp('Target player sacrifices an attacking or blocking creature of their choice.', 'Celestial Flare');
  check('reads', r.supported && r.effects[0].kind === 'b115B-chosen-move' && /combatant/.test(r.effects[0].filter), JSON.stringify(r.effects));
  const t = base();
  const att = mk(t, 1, 'battlefield', CRE('Attacker')), blk = mk(t, 1, 'battlefield', CRE('Blocker')), idle = mk(t, 1, 'battlefield', CRE('Idle'));
  t.game.combatState = { attackers: [{ instanceId: att.instanceId, defenderId: PID(t, 0) }], blocks: { x: { assignments: [{ attackerId: att.instanceId, blockerId: blk.instanceId }] } } };
  const F = 'creature|combatant';
  check('attacker matches', cardMatchesFilter(t.game, att, F)); check('blocker matches', cardMatchesFilter(t.game, blk, F));
  check('an idle creature does not', !cardMatchesFilter(t.game, idle, F));
  const preq = r.requirements.find(q => q.kind === 'player'), sreq = r.requirements.find(q => q.kind === 'card-selection');
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [preq.bind]: PID(t, 1), [sreq.bind]: [blk.instanceId] });
  check('the chosen blocker is sacrificed, the others stay', inZone(t, 1, 'graveyard', blk) && inZone(t, 1, 'battlefield', att) && inZone(t, 1, 'battlefield', idle));
}

section('Insurrection: untap all creatures and gain control of them');
{
  const r = comp('Untap all creatures and gain control of them until end of turn. They gain haste until end of turn.', 'Insurrection');
  check('reads', r.supported && r.effects[0].kind === 'gain-control-each' && r.effects.some(e => e.kind === 'untap-those'), JSON.stringify(r.effects));
  const t = base(); const mine = mk(t, 0, 'battlefield', CRE('Mine')), theirs = mk(t, 1, 'battlefield', CRE('Theirs'));
  mine.tapped = true; theirs.tapped = true;
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  check('their creature is mine now and untapped', (theirs.controllerId || PID(t, 1)) === PID(t, 0) && !theirs.tapped, `${theirs.controllerId} ${theirs.tapped}`);
  check('my own creature untaps too', !mine.tapped);
  check('they have haste', (theirs.temporaryEffects || []).some(e => /haste/i.test(JSON.stringify(e))) || (theirs.grantedKeywords || []).length > 0 || JSON.stringify(theirs).toLowerCase().includes('haste'));
}

section('Overmaster: the next instant or sorcery can not be countered');
{
  const r = comp("The next instant or sorcery spell you cast this turn can't be countered. Draw a card.", 'Overmaster');
  check('reads', r.supported && r.effects[0].kind === 'b126B-next-uncounterable', JSON.stringify(r.effects));
  const t = base(); applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  const perms = t.P(0).temporaryPermissions || [];
  check('a permission is waiting for an instant or sorcery', perms.some(x => x.kind === 'next-uncounterable' && /Instant/.test(x.types || '')), JSON.stringify(perms));
  // a creature spell does not use it up and is counterable; an instant is not counterable
  t.autoPass = false;
  for (let i = 0; i < 4; i++) t.give(0, 'Island', 'battlefield');
  for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  const asText = (c, extra) => { t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], ...extra }; return c; };
  t.give(0, 'Grizzly Bears'); const bears = t.hand(0, 'Grizzly Bears');
  const r1 = t.ctl.dispatch({ type: 'play', instanceId: bears.instanceId }, t.as(0));
  check('cast the creature spell', r1.ok, r1.error);
  const so = t.game.stack.find(x => x.card?.instanceId === bears.instanceId);
  check('the creature spell is not marked uncounterable', !so || !so.cantBeCountered);
  check('…and the permission is still there', (t.P(0).temporaryPermissions || []).some(x => x.kind === 'next-uncounterable'));
  t.game.stack.length = 0;
  t.give(0, 'Opt'); const opt = t.hand(0, 'Opt'); asText(opt, { manaCost: '{U}' });
  const r2 = t.ctl.dispatch({ type: 'play', instanceId: opt.instanceId }, t.as(0));
  check('cast the instant', r2.ok, r2.error);
  const si = t.game.stack.find(x => x.card?.instanceId === opt.instanceId);
  check('the instant is marked uncounterable and the permission is used up', si && si.cantBeCountered === true && !(t.P(0).temporaryPermissions || []).some(x => x.kind === 'next-uncounterable'));
}

section('Gideon, the Oathsworn: exile him and each creature your opponents control');
{
  const r = comp('Exile Gideon and each creature your opponents control.', 'Gideon, the Oathsworn');
  check('reads', r.supported && r.effects.length === 2, JSON.stringify(r.effects));
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Gideon, the Oathsworn', 'Legendary Planeswalker — Gideon')), mine = mk(t, 0, 'battlefield', CRE('Mine')), a = mk(t, 1, 'battlefield', CRE('A')), b = mk(t, 1, 'battlefield', CRE('B')), land = mk(t, 1, 'battlefield', SC('Their Land', 'Land'));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: g.instanceId });
  check('his controller keeps their creature; theirs are exiled; their land stays', inZone(t, 0, 'battlefield', mine) && inZone(t, 1, 'exile', a) && inZone(t, 1, 'exile', b) && inZone(t, 1, 'battlefield', land));
  check('Gideon is exiled', inZone(t, 0, 'exile', g) && !inZone(t, 0, 'battlefield', g));
}

section('Madcap Experiment / Audacious Reshapers: damage equal to the cards revealed');
{
  const txt = 'Reveal cards from the top of your library until you reveal an artifact card. Put that card onto the battlefield and the rest on the bottom of your library in a random order. Madcap Experiment deals damage to you equal to the number of cards revealed this way.';
  const r = comp(txt, 'Madcap Experiment');
  check('reads', r.supported && r.effects.some(e => e.kind === 'b126B-damage-revealed'), JSON.stringify(r.effects));
  const t = base(); t.P(0).life = 40; top(t, 0, [SC('A', 'Instant'), SC('B', 'Land'), SC('Gem', 'Artifact'), SC('Z', 'Land')]);
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  check('3 revealed: 3 damage, the artifact is on the battlefield', t.P(0).life === 37 && t.P(0).deck.battlefield.some(c => t.game.cardDefinitions[c.definitionId]?.name === 'Gem'), String(t.P(0).life));
  const t2 = base(); t2.P(0).life = 40; top(t2, 0, [SC('Gem', 'Artifact')]);
  applyEffects(t2.game, PID(t2, 0), comp(txt.replace('Madcap Experiment', 'This creature'), 'Audacious Reshapers').effects, { sourceId: null });
  check('Reshapers wording: the artifact on top is 1 damage', t2.P(0).life === 39, String(t2.P(0).life));
}

section("Klothys's Design: +X/+X where X is your devotion");
{
  const txt = 'Creatures you control get +X/+X until end of turn, where X is your devotion to green.';
  const r = comp(txt, "Klothys's Design");
  check('reads', r.supported && r.effects[0].kind === 'set-x' && r.effects[0].amount.kind === 'devotion' && r.effects[0].amount.color === 'G', JSON.stringify(r.effects));
  const t = base(); const a = mk(t, 0, 'battlefield', { ...CRE('Elf', 1, 1), mana_cost: '{G}{G}', colors: ['G'] }); mk(t, 0, 'battlefield', { ...SC('Grove', 'Enchantment'), mana_cost: '{1}{G}', colors: ['G'] }); mk(t, 0, 'battlefield', { ...SC('Red Thing', 'Artifact'), mana_cost: '{R}{R}', colors: ['R'] });
  const b = mk(t, 1, 'battlefield', CRE('Theirs', 1, 1));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  check('devotion 3: my creature is 4/4', effectivePower(a, t.game.cardDefinitions[a.definitionId], t.game) === 4, String(effectivePower(a, t.game.cardDefinitions[a.definitionId], t.game)));
  check("their creature is not pumped", effectivePower(b, t.game.cardDefinitions[b.definitionId], t.game) === 1);
}

section('Unified Will: counter if you control more creatures than its controller');
{
  const r = comp("Counter target spell if you control more creatures than that spell's controller.", 'Unified Will');
  check('reads', r.supported && r.effects[0].kind === 'b126B-counter-if-more-creatures' && r.requirements[0].kind === 'stack-target', JSON.stringify(r));
  const spell = (t, who) => { const c = mk(t, who, 'hand', SC('Bolt', 'Instant', 'x')); t.P(who).deck.hand.splice(t.P(who).deck.hand.indexOf(c), 1); const obj = { id: `st${++uid}`, kind: 'spell', card: c, controllerId: PID(t, who), label: 'Bolt' }; t.game.stack = [...(t.game.stack || []), obj]; return obj; };
  for (const [mine, theirs, want] of [[2, 1, true], [1, 1, false], [0, 2, false]]) {
    const t = base(); for (let i = 0; i < mine; i++) mk(t, 0, 'battlefield', CRE(`M${i}`)); for (let i = 0; i < theirs; i++) mk(t, 1, 'battlefield', CRE(`T${i}`));
    const obj = spell(t, 1);
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: obj.id });
    check(`${mine} vs ${theirs} creatures: ${want ? 'countered' : 'not countered'}`, want ? !t.game.stack.includes(obj) && inZone(t, 1, 'graveyard', obj.card) : t.game.stack.includes(obj));
  }
}

section("Roiling Terrain: destroy a land, then damage to its controller for the land cards in their graveyard");
{
  const txt = "Destroy target land, then Roiling Terrain deals damage to that land's controller equal to the number of land cards in that player's graveyard.";
  const r = comp(txt, 'Roiling Terrain');
  check('reads whole', r.supported && r.effects.map(e => e.kind).join() === 'remember-controller,destroy,b126B-damage-land-controller', JSON.stringify(r.effects));
  const t = base(); t.P(1).life = 40; t.P(0).life = 40;
  const land = mk(t, 1, 'battlefield', SC('Their Land', 'Land')); mk(t, 1, 'graveyard', SC('Old Land', 'Land')); mk(t, 1, 'graveyard', SC('Old Land 2', 'Land')); mk(t, 1, 'graveyard', SC('Bolt', 'Instant')); mk(t, 0, 'graveyard', SC('My Land', 'Land'));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: land.instanceId });
  check('the land is destroyed and they take 3 (2 old + itself), I take nothing', inZone(t, 1, 'graveyard', land) && t.P(1).life === 37 && t.P(0).life === 40, `${t.P(1).life} ${t.P(0).life}`);
}

section('Gleancrawler / No Rest for the Wicked: creature cards put into the graveyard from the battlefield this turn');
{
  const r = comp('Return to your hand all creature cards in your graveyard that were put there from the battlefield this turn.', 'No Rest for the Wicked');
  check('reads', r.supported && r.effects[0].kind === 'b126B-return-died', JSON.stringify(r.effects));
  const t = base();
  const died = mk(t, 0, 'battlefield', CRE('Died')), old = mk(t, 0, 'graveyard', CRE('Old')), milled = mk(t, 0, 'library', CRE('Milled')), art = mk(t, 0, 'battlefield', SC('Gem', 'Artifact')), theirs = mk(t, 1, 'battlefield', CRE('Theirs'));
  run(t, 'Destroy target creature.', { target0: died.instanceId }); run(t, 'Destroy target artifact.', { target0: art.instanceId }); run(t, 'Destroy target creature.', { target0: theirs.instanceId });
  run(t, 'Mill a card.');
  run(t, 'Return to your hand all creature cards in your graveyard that were put there from the battlefield this turn.', {}, 'No Rest for the Wicked');
  check('only the creature that died this turn comes back', inZone(t, 0, 'hand', died) && !inZone(t, 0, 'hand', old) && !inZone(t, 0, 'hand', art) && !inZone(t, 1, 'hand', theirs) && inZone(t, 1, 'graveyard', theirs), `${t.P(0).deck.hand.map(c => t.game.cardDefinitions[c.definitionId]?.name)}`);
  // a card that died, went back to hand, and was discarded is no longer "put there from the battlefield"
  const t2 = base(); const c2 = mk(t2, 0, 'battlefield', CRE('Bounced'));
  run(t2, 'Destroy target creature.', { target0: c2.instanceId });
  const ev = { type: 'zone-change', sourceId: c2.instanceId, definitionId: c2.definitionId, from: 'hand', to: 'graveyard', ownerId: PID(t2, 0), controllerId: PID(t2, 0), typeLine: 'Creature' };
  queueTriggers(t2.game, ev);
  run(t2, 'Return to your hand all creature cards in your graveyard that were put there from the battlefield this turn.', {}, 'No Rest for the Wicked');
  check('died, then re-entered the graveyard from elsewhere: stays', inZone(t2, 0, 'graveyard', c2));
}

section("Mindshrieker: +X/+X where X is the milled card's mana value");
{
  const r = comp("Target player mills a card. This creature gets +X/+X until end of turn, where X is the milled card's mana value.", 'Mindshrieker');
  check('reads', r.supported && r.effects.some(e => e.kind === 'set-x' && e.amount.kind === 'b126B-milled-mv'), JSON.stringify(r.effects));
  const t = base(); const bird = mk(t, 0, 'battlefield', { ...CRE('Bird', 1, 1) });
  top(t, 1, [SC('Fatty', 'Creature — Giant', '', { p: 5, t: 5, mv: 5, cost: '{3}{G}{G}' })]);
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: bird.instanceId, [r.requirements[0].bind]: PID(t, 1), onEvent: e => queueTriggers(t.game, e) });
  check('milled a mana value 5 card: +5/+5', effectivePower(bird, t.game.cardDefinitions[bird.definitionId], t.game) === 6, String(effectivePower(bird, t.game.cardDefinitions[bird.definitionId], t.game)));
  const t2 = base(); const bird2 = mk(t2, 0, 'battlefield', { ...CRE('Bird', 1, 1) }); top(t2, 1, [SC('Forest', 'Basic Land — Forest')]);
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: bird2.instanceId, [r.requirements[0].bind]: PID(t2, 1), onEvent: e => queueTriggers(t2.game, e) });
  check('milled a land: +0/+0', effectivePower(bird2, t2.game.cardDefinitions[bird2.definitionId], t2.game) === 1);
}

section('Savage Swipe: +2/+2 only if its power is exactly 2, then it fights');
{
  const txt = "Target creature you control gets +2/+2 until end of turn if its power is 2. Then it fights target creature you don't control.";
  const r = comp(txt, 'Savage Swipe');
  check('reads', r.supported && r.requirements.length === 2, JSON.stringify(r));
  const pw = (t, c) => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game);
  for (const [p, want] of [[2, 4], [3, 3], [1, 1]]) {
    const t = base(); const me = mk(t, 0, 'battlefield', CRE('Mine', p, 3)), foe = mk(t, 1, 'battlefield', CRE('Foe', 1, 9));
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: me.instanceId, [r.requirements[1].bind]: foe.instanceId });
    check(`power ${p}: ends with power ${want}${p === 2 ? ' (pumped)' : ' (not pumped)'}`, pw(t, me) === want, String(pw(t, me)));
    check(`power ${p}: it fights (foe has ${p === 2 ? 4 : p} damage)`, Number(foe.damageMarked || 0) === (p === 2 ? 4 : p), String(foe.damageMarked));
  }
}

section('Finale of Glory: "also" in an "If X is …" rider');
{
  const r = comp('Create X 2/2 white Soldier creature tokens with vigilance. If X is 10 or more, also create X 4/4 white Angel creature tokens with flying and vigilance.', 'Finale of Glory');
  check('reads', r.supported && r.requirements.filter(q => q.bind === 'X').length === 1, JSON.stringify(r.requirements));
  const names = t => t.P(0).deck.battlefield.map(c => t.game.cardDefinitions[c.definitionId]?.name);
  const t = base(); applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, X: 3 });
  check('X = 3: three Soldiers, no Angels', names(t).filter(n => n === 'Soldier').length === 3 && !names(t).includes('Angel'), names(t).join());
  const t2 = base(); applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null, X: 10 });
  check('X = 10: ten Soldiers and ten Angels', names(t2).filter(n => n === 'Soldier').length === 10 && names(t2).filter(n => n === 'Angel').length === 10);
}

section('Converge: the label is dropped, the colors of mana spent are counted');
{
  const spell = (t, colors) => { const c = mk(t, 0, 'hand', SC('Spell', 'Sorcery', 'x')); t.P(0).deck.hand.splice(t.P(0).deck.hand.indexOf(c), 1); const obj = { id: `st${++uid}`, kind: 'spell', card: c, controllerId: PID(t, 0), colorsSpent: colors }; t.game.stack = [obj]; return c; };
  const pt = comp('Converge — You draw X cards and lose X life, where X is the number of colors of mana spent to cast this spell.', 'Painful Truths');
  check('Painful Truths reads', pt.supported && pt.effects[0].amount.kind === 'b101-colors-spent', JSON.stringify(pt.effects));
  const t = base(); const c = spell(t, ['B', 'U', 'R']); t.P(0).life = 40; const h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, PID(t, 0), pt.effects, { sourceId: c.instanceId });
  check('three colors spent: draw 3, lose 3', t.P(0).deck.hand.length === h0 + 3 && t.P(0).life === 37, `${t.P(0).deck.hand.length - h0} ${t.P(0).life}`);
  const t2 = base(); const c2 = spell(t2, ['B']); t2.P(0).life = 40; const h2 = t2.P(0).deck.hand.length;
  applyEffects(t2.game, PID(t2, 0), pt.effects, { sourceId: c2.instanceId });
  check('one color: draw 1, lose 1', t2.P(0).deck.hand.length === h2 + 1 && t2.P(0).life === 39);
  const us = comp('Converge — Create a 1/1 white Kor Ally creature token for each color of mana spent to cast this spell.', 'Unified Front');
  const t3 = base(); const c3 = spell(t3, ['W', 'U']);
  applyEffects(t3.game, PID(t3, 0), us.effects, { sourceId: c3.instanceId });
  check('Unified Front: two colors, two Kor Ally tokens', t3.P(0).deck.battlefield.filter(x => t3.game.cardDefinitions[x.definitionId]?.name === 'Ally').length === 2);
  check('Arcane Omens reads (target player discards X)', comp('Converge — Target player discards X cards, where X is the number of colors of mana spent to cast this spell.', 'Arcane Omens').supported);
  { const pe = comp('Converge — Exile target nonland permanent if its mana value is less than or equal to the number of colors of mana spent to cast this spell.', 'Prismatic Ending');   // batch 28: read with its converge test (b138C)
    check('Prismatic Ending keeps its mana value test (the target does not swallow the "if")', pe.supported && pe.effects.some(e => e.test === 'b138C-converge') && !pe.requirements.some(r => /\bif\b/.test(String(r.scope || ''))), JSON.stringify(pe.effects)); }
  check('Exert Influence is now read (batch 53 C)', !!comp('Converge — Gain control of target creature if its power is less than or equal to the number of colors of mana spent to cast this spell.', 'Exert Influence').supported);
  check('Brilliant Spectrum is now read (batch 90 B: the cards about to be drawn can be discarded)', !!comp('Converge — Draw X cards, where X is the number of colors of mana spent to cast this spell. Then discard two cards.', 'Brilliant Spectrum').requirements.some(r => r.plusDrawBind === 'X'));
}

section('Hollowhenge Overlord: for each creature you control that is a Wolf or a Werewolf');
{
  const r = comp("for each creature you control that's a Wolf or a Werewolf, create a 2/2 green Wolf creature token.", 'Hollowhenge Overlord');
  check('reads', r.supported && r.effects[0].kind === 'create-token', JSON.stringify(r.effects));
  const t = base(); mk(t, 0, 'battlefield', SC('W1', 'Creature — Wolf', '', { p: 2, t: 2 })); mk(t, 0, 'battlefield', SC('W2', 'Creature — Wolf', '', { p: 2, t: 2 })); mk(t, 0, 'battlefield', SC('WW', 'Creature — Human Werewolf', '', { p: 2, t: 2 }));
  mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 0, 'battlefield', SC('Kindred', 'Kindred Enchantment — Wolf')); mk(t, 1, 'battlefield', SC('Their Wolf', 'Creature — Wolf', '', { p: 2, t: 2 }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  const wolves = t.P(0).deck.battlefield.filter(x => t.game.cardDefinitions[x.definitionId]?.name === 'Wolf');
  check('2 Wolves + 1 Werewolf creature: three tokens (not the Bear, the Kindred enchantment or their Wolf)', wolves.length === 3, String(wolves.length));
  check('"creature that\'s a Pirate"-style unknown type stays by hand', !comp("for each creature you control that's a Zorb, create a 2/2 green Wolf creature token.", 'X').supported);
}

section('Mage Slayer: it deals damage equal to its power to what it is attacking');
{
  const r = comp("it deals damage equal to its power to the player or planeswalker it's attacking.", 'Mage Slayer');
  check('reads', r.supported && r.effects[0].kind === 'b126B-attacker-power-damage', JSON.stringify(r.effects));
  const t = base(); t.P(1).life = 40; const att = mk(t, 0, 'battlefield', CRE('Attacker', 4, 4)); const eq = mk(t, 0, 'battlefield', SC('Mage Slayer', 'Artifact — Equipment'));
  t.game.combatState = { attackers: [{ instanceId: att.instanceId, defenderId: PID(t, 1) }], blocks: {} };
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: eq.instanceId, eventCard: att.instanceId });
  check('the equipped creature (4 power) deals 4 to the defending player', t.P(1).life === 36, String(t.P(1).life));
  const t2 = base(); const att2 = mk(t2, 0, 'battlefield', CRE('Attacker', 3, 3)); const pw = mk(t2, 1, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace')); pw.counters = { loyalty: 5 }; t2.P(1).life = 40;
  t2.game.combatState = { attackers: [{ instanceId: att2.instanceId, defenderId: PID(t2, 1), targetId: pw.instanceId }], blocks: {} };
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: att2.instanceId, eventCard: att2.instanceId });
  check('attacking a planeswalker: it loses 3 loyalty, the player is untouched', pw.counters.loyalty === 2 && t2.P(1).life === 40, `${pw.counters.loyalty} ${t2.P(1).life}`);
  { const tb = triggerBindings(t.game, { sourceId: eq.instanceId, event: { type: 'attacks', sourceId: att.instanceId, controllerId: PID(t, 0) } });
    check('"it" in the equipped creature\'s attack trigger is the attacker, not the Equipment', tb.eventCard === att.instanceId && tb.sourceId === eq.instanceId, JSON.stringify([tb.eventCard, tb.sourceId])); }
  const t3 = base(); t3.P(1).life = 40; const idle = mk(t3, 0, 'battlefield', CRE('Idle', 4, 4)); t3.game.combatState = { attackers: [], blocks: {} };
  applyEffects(t3.game, PID(t3, 0), r.effects, { sourceId: null, eventCard: idle.instanceId });
  check('not attacking: no damage', t3.P(1).life === 40);
}

section('Knollspine Dragon: discard your hand and draw cards equal to the damage dealt to that opponent this turn');
{
  const r = comp('You may discard your hand and draw cards equal to the damage dealt to target opponent this turn.', 'Knollspine Dragon');
  check('reads', r.supported && r.requirements[0].kind === 'player' && r.requirements[0].scope === 'opponent', JSON.stringify(r));
  const t = base(); for (let i = 0; i < 3; i++) mk(t, 0, 'hand', SC(`H${i}`, 'Instant'));
  run(t, 'Test Card deals 5 damage to target player.', { target0: PID(t, 1) });
  run(t, 'Test Card deals 2 damage to target player.', { target0: PID(t, 0) });
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: PID(t, 1) });
  check('5 damage to them this turn (2 to me ignored): hand is 5 new cards', t.P(0).deck.hand.length === 5 && !t.P(0).deck.hand.some(c => /^H\d$/.test(t.game.cardDefinitions[c.definitionId]?.name || '')), String(t.P(0).deck.hand.length));
}

section('Eternity Vessel: life total becomes the charge counters');
{
  const r = comp('Landfall — Whenever a land you control enters, you may have your life total become the number of charge counters on this artifact.', 'Eternity Vessel');
  const rr = comp('Have your life total become the number of charge counters on this artifact.', 'Eternity Vessel');
  check('reads', rr.supported && rr.effects[0].kind === 'set-life', JSON.stringify(rr.effects));
  const t = base(); const ev = mk(t, 0, 'battlefield', SC('Eternity Vessel', 'Artifact')); ev.counters = { charge: 23 }; t.P(0).life = 5;
  applyEffects(t.game, PID(t, 0), rr.effects, { sourceId: ev.instanceId });
  check('5 life, 23 charge counters: 23 life', t.P(0).life === 23, String(t.P(0).life));
  ev.counters = { charge: 2 }; applyEffects(t.game, PID(t, 0), rr.effects, { sourceId: ev.instanceId });
  check('it can go down too: 2 life', t.P(0).life === 2, String(t.P(0).life));
}

section("Seedtime: an extra turn if an opponent cast a spell of that color this turn");
{
  const r = comp('Take an extra turn after this one if an opponent cast a blue spell this turn.', 'Seedtime');
  check('reads', r.supported && r.effects[0].kind === 'b126B-extra-turn-if-opp-cast', JSON.stringify(r.effects));
  const extra = t => (t.game.extraTurns || t.game.extraTurnQueue || t.game.pendingExtraTurns || []);
  const t = base(); t.P(1).counters = { ...(t.P(1).counters || {}), castThisTurn: [{ typeLine: 'Instant', colors: ['U'], manaValue: 1 }] };
  const n0 = JSON.stringify(t.game).length; applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  const grew = JSON.stringify(t.game).length !== n0;
  const t2 = base(); t2.P(1).counters = { ...(t2.P(1).counters || {}), castThisTurn: [{ typeLine: 'Instant', colors: ['R'], manaValue: 1 }] };
  const n2 = JSON.stringify(t2.game).length; applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null });
  check('a blue spell cast by the opponent queues an extra turn; a red one does not', grew && JSON.stringify(t2.game).length === n2);
  const t3 = base(); t3.P(0).counters = { ...(t3.P(0).counters || {}), castThisTurn: [{ typeLine: 'Instant', colors: ['U'], manaValue: 1 }] };
  const n3 = JSON.stringify(t3.game).length; applyEffects(t3.game, PID(t3, 0), r.effects, { sourceId: null });
  check('a blue spell cast by me does not count', JSON.stringify(t3.game).length === n3);
}

section('Exterminatus: their nonland permanents lose indestructible, then everything nonland is destroyed');
{
  const r = comp('Nonland permanents your opponents control lose indestructible until end of turn.', 'Exterminatus');
  check('reads', r.supported && r.effects[0].kind === 'grant-keyword-each', JSON.stringify(r.effects));
  const t = base();
  const mine = mk(t, 0, 'battlefield', SC('My Indestructible', 'Creature — Golem', 'Indestructible', { p: 2, t: 2, keywords: ['Indestructible'] }));
  const theirs = mk(t, 1, 'battlefield', SC('Their Indestructible', 'Creature — Golem', 'Indestructible', { p: 2, t: 2, keywords: ['Indestructible'] }));
  run(t, 'Nonland permanents your opponents control lose indestructible until end of turn.', {}, 'Exterminatus'); run(t, 'Destroy all nonland permanents.', {}, 'Exterminatus');
  check('theirs dies, mine (indestructible, not an opponent\'s) survives', inZone(t, 1, 'graveyard', theirs) && inZone(t, 0, 'battlefield', mine), `${t.P(1).deck.graveyard.length} ${t.P(0).deck.battlefield.length}`);
}

section('Ideas Unbound: discard three cards at the beginning of the next end step (a real cast)');
{
  const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; };
  const settle = t => { for (let g = 0; g < 40; g++) { t.passAll(); const d = t.decision(); if (!d) break; const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: auto(d) }, { playerId: d.playerId, isHost: false }); if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`); } };
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (let i = 0; i < 4; i++) t.give(0, 'Island', 'battlefield');
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  t.give(0, 'Divination'); const card = t.hand(0, 'Divination');
  t.game.cardDefinitions[card.definitionId] = { ...t.game.cardDefinitions[card.definitionId], name: 'Ideas Unbound', oracleText: 'Draw three cards. Discard three cards at the beginning of the next end step.', manaCost: '{U}{U}' };
  const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0)); check('cast', r.ok, r.error); settle(t);
  const afterCast = t.P(0).deck.hand.length;
  check('three cards drawn', afterCast === 3, String(afterCast));
  t.ctl.dispatch({ type: 'end-turn' }, t.as(0)); settle(t);
  check('at the end step the three cards are discarded', t.P(0).deck.hand.length === 0 && t.P(0).deck.graveyard.length >= 3, `${t.P(0).deck.hand.length} ${t.P(0).deck.graveyard.length}`);
}

section('Gran Pulse Ochu / Fists of Flame: "Until end of turn, … gets +1/+1 for each …"');
{
  const pw = (t, c) => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game);
  const r = comp('Until end of turn, this creature gets +1/+1 for each permanent card in your graveyard.', 'Gran Pulse Ochu');
  check('Gran Pulse Ochu reads', r.supported, JSON.stringify(r));
  const t = base(); const ochu = mk(t, 0, 'battlefield', CRE('Ochu', 1, 1));
  mk(t, 0, 'graveyard', SC('P1', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t, 0, 'graveyard', SC('P2', 'Artifact')); mk(t, 0, 'graveyard', SC('P3', 'Land')); mk(t, 0, 'graveyard', SC('Spell', 'Instant')); mk(t, 1, 'graveyard', SC('Theirs', 'Land'));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: ochu.instanceId });
  check('3 permanent cards in my graveyard (the instant and their land do not count): +3/+3', pw(t, ochu) === 4, String(pw(t, ochu)));
  const f = comp("Until end of turn, target creature gains trample and gets +1/+0 for each card you've drawn this turn.", 'Fists of Flame');
  check('Fists of Flame reads', f.supported, JSON.stringify(f));
  const t2 = base(); const tgt = mk(t2, 0, 'battlefield', CRE('Target', 2, 2));
  const d0 = Number((t2.game.b114Tally?.draws || {})[PID(t2, 0)] || 0);
  run(t2, 'Draw a card.'); run(t2, 'Draw a card.');
  applyEffects(t2.game, PID(t2, 0), f.effects, { sourceId: null, [f.requirements[0].bind]: tgt.instanceId });
  const dN = Number((t2.game.b114Tally?.draws || {})[PID(t2, 0)] || 0);
  check('one more draw per "Draw a card": +N/+0 for the cards drawn this turn', dN === d0 + 2 && pw(t2, tgt) === 2 + dN, `${d0} ${dN} ${pw(t2, tgt)}`);
}

done();
