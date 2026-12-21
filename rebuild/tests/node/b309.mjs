// Phase 14 batch 69 (agent B): Plague Spores, Loyal Cathar, Flay, damage redirects (Vassal's Duty, Daughter of Autumn, Ward of Piety, Mirrorwood Treefolk,
// Shimian Night Stalker), Soul Nova, Wretched Banquet, Suicidal Charge, Raka Sanctuary, Sylvia Tilly, Elkin Bottle.   node tests/node/b309.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { resolveCombat, effectivePower } from '../../src/engine/combat.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { triggerBindings } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b309-def-${++uid}`;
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
const PID = t => t.P(0).playerId;
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i) => t.P(i).deck.graveyard;
const dmg = c => Number(c.damageMarked || 0);
const bear = (t, i, x = {}) => mk(t, i, 'battlefield', SC(x.name || 'Bear', 'Creature — Bear', '', { p: x.p ?? 2, t: x.t ?? 2, colors: x.colors || [] }));
const fire = (t, amount, targetId, sourceId = null) => applyEffects(t.game, PID(t), [{ kind: 'damage', amount, targetId, sourceName: 'Bolt' }], { sourceId });

section('Plague Spores: a nonblack creature and a land, neither can be regenerated');
{
  const txt = "Destroy target nonblack creature and target land. They can't be regenerated.";
  const r = comp(txt, 'Plague Spores'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  check('two targets with their own binds', r.requirements.length === 2 && r.requirements[0].bind !== r.requirements[1].bind && /nonblack creature/.test(r.requirements[0].scope) && /land/.test(r.requirements[1].scope), JSON.stringify(r.requirements));
  const t = base(); const a = bear(t, 1), land = mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  a.temporaryEffects = [{ kind: 'regen-shield', expires: 'cleanup' }];
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId, [r.requirements[1].bind]: land.instanceId });
  check('both destroyed, the regeneration shield did not help', gy(t, 1).includes(a) && gy(t, 1).includes(land), `${bf(t, 1).length}`);
  const t2 = base(); const b = bear(t2, 1), l2 = mk(t2, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  const bl = mk(t2, 1, 'battlefield', SC('Black Bear', 'Creature — Bear', '', { p: 2, t: 2, colors: ['B'] }));
  const c1 = candidatesFor(t2.game, r.requirements[0], t2.P(0), null).map(x => x.id), c2 = candidatesFor(t2.game, r.requirements[1], t2.P(0), null).map(x => x.id);
  check('a black creature is not offered for the first target, a land only for the second', !c1.includes(bl.instanceId) && c1.includes(b.instanceId) && c2.includes(l2.instanceId) && !c2.includes(b.instanceId), JSON.stringify([c1.length, c2.length]));
}

section('Loyal Cathar: dies, comes back transformed under your control at the next end step');
{
  const r = comp('Return it to the battlefield transformed under your control at the beginning of the next end step.', 'Loyal Cathar');
  check('compiles', r.supported && !r.unsupported.length && r.effects[0].kind === 'delay', JSON.stringify(r));
  const t = base();
  const c = mk(t, 0, 'graveyard', SC('Loyal Cathar', 'Creature — Human Soldier', '', { p: 2, t: 2 }));
  t.game.cardDefinitions[c.definitionId].cardFaces = [{ name: 'Loyal Cathar', typeLine: 'Creature — Human Soldier', power: 2, toughness: 2, colors: ['W'] }, { name: 'Unhallowed Cathar', typeLine: 'Creature — Zombie Soldier', power: 2, toughness: 2, colors: ['B'] }];
  applyEffects(t.game, PID(t), r.effects, { sourceId: c.instanceId, eventCard: c.instanceId });
  check('it waits in the graveyard', gy(t, 0).includes(c) && (t.game.delayedTriggers || []).length === 1);
  const rows = queueTriggers(t.game, { type: 'end-step', playerId: PID(t) });
  check('the end step returns it', rows.length === 1, String(rows.length));
  for (const row of rows) applyEffects(t.game, row.controllerId, row.compiled.effects, { sourceId: null });
  check('it is back on the battlefield, transformed', bf(t, 0).includes(c) && c.activeFaceIndex === 1 && definitionFor(t.game, c).name === 'Unhallowed Cathar', `${c.activeFaceIndex}`);
  // exiled before the end step: it stays away
  const t2 = base(); const c2 = mk(t2, 0, 'graveyard', SC('Loyal Cathar', 'Creature — Human Soldier', '', { p: 2, t: 2 }));
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: c2.instanceId, eventCard: c2.instanceId });
  moveCard(t2.game, c2.instanceId, 'exile', {});
  for (const row of queueTriggers(t2.game, { type: 'end-step', playerId: PID(t2) })) applyEffects(t2.game, row.controllerId, row.compiled.effects, { sourceId: null });
  check('exiled in between: it does not return', !bf(t2, 0).includes(c2));
}

section('Loyal Cathar through the real dies trigger');
{
  const txt = 'When this creature dies, return it to the battlefield transformed under your control at the beginning of the next end step.';
  const t = base();
  const c = mk(t, 0, 'battlefield', SC('Loyal Cathar', 'Creature — Human Soldier', txt, { p: 2, t: 2 }));
  t.game.cardDefinitions[c.definitionId].cardFaces = [{ name: 'Loyal Cathar', typeLine: 'Creature — Human Soldier', oracleText: txt, power: 2, toughness: 2 }, { name: 'Unhallowed Cathar', typeLine: 'Creature — Zombie Soldier', power: 2, toughness: 2 }];
  const rows = [];
  moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => rows.push(...queueTriggers(t.game, e)) });
  const row = rows.find(x => /return it/i.test(x.compiled?.text || x.text || JSON.stringify(x.compiled?.effects || [])) || x.compiled?.effects?.some(e => e.kind === 'delay'));
  check('the dies trigger queues', !!row, JSON.stringify(rows.map(r => r.compiled?.effects?.map(e => e.kind))));
  if (row) {
    applyEffects(t.game, row.controllerId, row.compiled.effects, triggerBindings(t.game, row));
    for (const r2 of queueTriggers(t.game, { type: 'end-step', playerId: PID(t) })) applyEffects(t.game, r2.controllerId, r2.compiled.effects, { sourceId: null });
    check('it returns transformed at the end step', bf(t, 0).includes(c) && c.activeFaceIndex === 1, `${gy(t, 0).includes(c)} ${c.activeFaceIndex}`);
  }
}

section('Flay: a random discard, then another unless that player pays {1}');
{
  const txt = 'Target player discards a card at random. Then that player discards another card at random unless they pay {1}.';
  const r = comp(txt, 'Flay'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  check('the payer is the target player', r.effects[1].kind === 'unless-pays' && r.effects[1].payerBind === r.requirements[0].bind && r.effects[2].forPlayerBind === r.requirements[0].bind, JSON.stringify(r.effects));
  const mkHand = n => { const t = base(); for (let i = 0; i < n; i++) mk(t, 1, 'hand', SC('Card' + i, 'Sorcery')); return t; };
  const t = mkHand(4);
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('not paid: two cards discarded', t.P(1).deck.hand.length === 2, String(t.P(1).deck.hand.length));
  const t2 = mkHand(4);
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: null, [r.requirements[0].bind]: t2.P(1).playerId, unlessPaid: true });
  check('paid: only one card discarded', t2.P(1).deck.hand.length === 3, String(t2.P(1).deck.hand.length));
}

section("Vassal's Duty: the next 1 damage to a legendary creature you control is dealt to you");
{
  const txt = 'The next 1 damage that would be dealt to target legendary creature you control this turn is dealt to you instead.';
  const r = comp(txt, "Vassal's Duty"); check('compiles', r.supported && !r.unsupported.length && r.effects[0].kind === 'b179B-redirect', JSON.stringify(r));
  const t = base(); const king = mk(t, 0, 'battlefield', SC('King', 'Legendary Creature — Human', '', { p: 3, t: 6 }));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: king.instanceId });
  const life = t.P(0).life; fire(t, 3, king.instanceId, null);
  check('1 damage goes to me, the other 2 stay on the creature', t.P(0).life === life - 1 && dmg(king) === 2, `life ${life}->${t.P(0).life} dmg ${dmg(king)}`);
  fire(t, 2, king.instanceId, null);
  check('the shield is used up: the next damage hits the creature', t.P(0).life === life - 1 && dmg(king) === 4, `life ${t.P(0).life} dmg ${dmg(king)}`);
  { const cands = candidatesFor(t.game, r.requirements[0], t.P(0), null).map(x => x.id); const theirs = mk(t, 1, 'battlefield', SC('Foe King', 'Legendary Creature — Human', '', { p: 1, t: 1 })), plain = bear(t, 0);
    const c2 = candidatesFor(t.game, r.requirements[0], t.P(0), null).map(x => x.id);
    check('only my legendary creatures can be chosen', cands.includes(king.instanceId) && c2.includes(king.instanceId) && !c2.includes(theirs.instanceId) && !c2.includes(plain.instanceId), JSON.stringify(c2.length)); }
  const t2 = base(); const k2 = mk(t2, 0, 'battlefield', SC('King', 'Legendary Creature — Human', '', { p: 3, t: 4 })), o2 = bear(t2, 0);
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: null, [r.requirements[0].bind]: k2.instanceId });
  fire(t2, 1, o2.instanceId, null);
  check('another creature is not covered', dmg(o2) === 1 && t2.P(0).life === 40, `${dmg(o2)} ${t2.P(0).life}`);
}

section('Daughter of Autumn: the next 1 damage to a white creature goes to this creature instead');
{
  const txt = 'The next 1 damage that would be dealt to target white creature this turn is dealt to Daughter of Autumn instead.';
  const r = comp(txt, 'Daughter of Autumn'); check('compiles', r.supported && !r.unsupported.length && r.effects[0].to === 'source', JSON.stringify(r));
  const t = base(); const d = mk(t, 0, 'battlefield', SC('Daughter of Autumn', 'Creature — Treefolk', '', { p: 4, t: 4, colors: ['G'] })), w = bear(t, 0, { colors: ['W'] });
  applyEffects(t.game, PID(t), r.effects, { sourceId: d.instanceId, [r.requirements[0].bind]: w.instanceId });
  { const nonw = bear(t, 0, { colors: ['R'] }); const ids = candidatesFor(t.game, r.requirements[0], t.P(0), null).map(x => x.id); check('only white creatures can be chosen', ids.includes(w.instanceId) && !ids.includes(nonw.instanceId), String(ids.length)); }
  fire(t, 2, w.instanceId, null);
  check('the white creature takes 1, Daughter takes 1', dmg(w) === 1 && dmg(d) === 1, `${dmg(w)} ${dmg(d)}`);
}

section('Ward of Piety: the enchanted creature\'s next 1 damage goes to any target (a player here)');
{
  const txt = 'The next 1 damage that would be dealt to enchanted creature this turn is dealt to any target instead.';
  const r = comp(txt, 'Ward of Piety'); check('compiles', r.supported && !r.unsupported.length && r.requirements.length === 1 && r.requirements[0].scope === 'any target', JSON.stringify(r));
  const t = base(); const host = bear(t, 0);
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, __attached: host.instanceId, [r.requirements[0].bind]: t.P(1).playerId });
  fire(t, 2, host.instanceId, null);
  check('the opponent loses 1, the creature takes 1', t.P(1).life === 39 && dmg(host) === 1, `${t.P(1).life} ${dmg(host)}`);
  // redirect to a creature
  const t2 = base(); const h2 = bear(t2, 0), v = bear(t2, 1, { t: 3 });
  applyEffects(t2.game, PID(t2), r.effects, { sourceId: null, __attached: h2.instanceId, [r.requirements[0].bind]: v.instanceId });
  fire(t2, 1, h2.instanceId, null);
  check('redirected to a creature: it is marked, the host is not', dmg(v) === 1 && dmg(h2) === 0, `${dmg(v)} ${dmg(h2)}`);
}

section('Mirrorwood Treefolk: the next time damage would be dealt to it, all of it goes to any target');
{
  const txt = 'The next time damage would be dealt to this creature this turn, that damage is dealt to any target instead.';
  const r = comp(txt, 'Mirrorwood Treefolk'); check('compiles', r.supported && !r.unsupported.length && r.effects[0].oneShot === true, JSON.stringify(r));
  const t = base(); const tree = bear(t, 0, { p: 3, t: 4 });
  applyEffects(t.game, PID(t), r.effects, { sourceId: tree.instanceId, [r.requirements[0].bind]: t.P(1).playerId });
  fire(t, 5, tree.instanceId, null);
  check('all 5 go to the opponent', t.P(1).life === 35 && dmg(tree) === 0, `${t.P(1).life} ${dmg(tree)}`);
  fire(t, 2, tree.instanceId, null);
  check('only the next time: the second hit lands on the creature', t.P(1).life === 35 && dmg(tree) === 2, `${t.P(1).life} ${dmg(tree)}`);
}

section('Shimian Night Stalker: all damage to me by the target attacking creature goes to this creature');
{
  const txt = 'All damage that would be dealt to you this turn by target attacking creature is dealt to this creature instead.';
  const r = comp(txt, 'Shimian Night Stalker'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const setup = (activate) => {
    const t = base(); t.game.turnNumber = 5;
    const stalker = mk(t, 1, 'battlefield', SC('Shimian Night Stalker', 'Creature — Nightstalker', txt, { p: 4, t: 6 }));
    const a1 = bear(t, 0, { p: 3, t: 3 }), a2 = bear(t, 0, { p: 2, t: 2 });
    if (activate) applyEffects(t.game, t.P(1).playerId, r.effects, { sourceId: stalker.instanceId, [r.requirements[0].bind]: a1.instanceId });
    t.game.combatState = { attackers: [{ playerId: PID(t), instanceId: a1.instanceId, defenderId: t.P(1).playerId }, { playerId: PID(t), instanceId: a2.instanceId, defenderId: t.P(1).playerId }], blocks: {} };
    return { t, stalker, a1, a2 };
  };
  { const { t, stalker } = setup(true); const life = t.P(1).life; resolveCombat(t.game);
    check('the chosen attacker hit the Stalker (3), the other hit me (2)', dmg(stalker) === 3 && t.P(1).life === life - 2, `dmg ${dmg(stalker)} life ${life}->${t.P(1).life}`); }
  { const { t, stalker } = setup(false); const life = t.P(1).life; resolveCombat(t.game);
    check('without the ability I take 5', dmg(stalker) === 0 && t.P(1).life === life - 5, `${life}->${t.P(1).life}`); }
  { const { t, stalker } = setup(true); const life = t.P(1).life; moveCard(t.game, stalker.instanceId, 'graveyard', {}); resolveCombat(t.game);
    check('Stalker gone: I take the damage myself', t.P(1).life === life - 5, `${life}->${t.P(1).life}`); }
  { const { t, stalker } = setup(true); t.game.turnNumber += 1; const life = t.P(1).life; t.game.damagePrevention = (t.game.damagePrevention || []).filter(e => e.expires !== 'cleanup');
    resolveCombat(t.game);
    check('next turn the shield has ended', dmg(stalker) === 0 && t.P(1).life === life - 5, `${life}->${t.P(1).life}`); }
}

section('Soul Nova: exile the attacking creature and every Equipment attached to it');
{
  const r = comp('Exile target attacking creature and all Equipment attached to it.', 'Soul Nova'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); const a = bear(t, 1);
  const sword = mk(t, 1, 'battlefield', SC('Sword', 'Artifact — Equipment')), aura = mk(t, 1, 'battlefield', SC('Pacifism', 'Enchantment — Aura')), other = mk(t, 1, 'battlefield', SC('Helm', 'Artifact — Equipment'));
  sword.attachedTo = a.instanceId; aura.attachedTo = a.instanceId;
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId });
  const ex = t.P(1).deck.exile.map(c => c.instanceId);
  check('creature and its Equipment exiled; the Aura and an unattached Equipment stay', ex.includes(a.instanceId) && ex.includes(sword.instanceId) && !ex.includes(aura.instanceId) && !ex.includes(other.instanceId), `${ex.length}`);
}

section('Wretched Banquet: destroy only a creature with the least power (ties count)');
{
  const r = comp('Destroy target creature if it has the least power or is tied for least power among creatures on the battlefield.', 'Wretched Banquet'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); const small = bear(t, 1, { p: 1 }), tied = bear(t, 0, { p: 1 }), big = bear(t, 1, { p: 4 });
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: big.instanceId });
  check('a creature with more power survives', bf(t, 1).includes(big));
  applyEffects(t.game, PID(t), r.effects, { sourceId: null, [r.requirements[0].bind]: small.instanceId });
  check('the least power (tied) is destroyed', gy(t, 1).includes(small) && bf(t, 0).includes(tied));
}

section('Suicidal Charge: -1/-1 to the opponents\' creatures, and they must attack');
{
  const r = comp("Creatures your opponents control get -1/-1 until end of turn. Those creatures attack this turn if able.", 'Suicidal Charge'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); const mine = bear(t, 0, { p: 3, t: 3 }), theirs = bear(t, 1, { p: 3, t: 3 });
  applyEffects(t.game, PID(t), r.effects, { sourceId: null });
  check('theirs shrank, mine did not', effectivePower(theirs, definitionFor(t.game, theirs), t.game) === 2 && effectivePower(mine, definitionFor(t.game, mine), t.game) === 3);
  check('theirs must attack, mine is free', (theirs.temporaryEffects || []).some(e => /attack/.test(JSON.stringify(e))) && !(mine.temporaryEffects || []).some(e => /attack/.test(JSON.stringify(e))), JSON.stringify(theirs.temporaryEffects));
}

section('Raka Sanctuary: 1 damage with a white or blue permanent, 3 with both');
{
  const txt = 'If you control a white or blue permanent, this enchantment deals 1 damage to target creature. If you control a white permanent and a blue permanent, this enchantment deals 3 damage instead.';
  const r = comp(txt, 'Raka Sanctuary'); check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r));
  const go = (colors) => { const t = base(); for (const col of colors) mk(t, 0, 'battlefield', SC('P' + col, 'Enchantment', '', { colors: [col] })); const v = bear(t, 1, { t: 5 }); const src = mk(t, 0, 'battlefield', SC('Raka Sanctuary', 'Enchantment', txt, { colors: ['W', 'U'].filter(x => false) }));
    applyEffects(t.game, PID(t), r.effects, { sourceId: src.instanceId, [r.requirements[0].bind]: v.instanceId }); return dmg(v); };
  check('no white or blue permanent: nothing', go(['G']) === 0);
  check('a white permanent: 1', go(['W']) === 1, String(go(['W'])));
  check('a blue permanent: 1', go(['U']) === 1);
  check('white and blue: 3', go(['W', 'U']) === 3, String(go(['W', 'U'])));
}

section('Sylvia Tilly: pay {1} and exile a graveyard card, then a +1/+1 counter');
{
  const txt = 'You may pay {1} and exile a card from your graveyard. When you do, put a +1/+1 counter on target creature.';
  const r = comp(txt, 'Sylvia Tilly, Joy of Discovery'); check('compiles', r.supported && !r.unsupported.length && r.effects[0].kind === 'may-pay' && r.effects[0].cost === '{1}', JSON.stringify(r.effects[0]));
  const tgtBind = r.requirements.find(q => q.kind === 'target').bind;
  const t = base(); const v = bear(t, 0); mk(t, 0, 'graveyard', SC('Dead', 'Sorcery'));
  check('declined to pay: nothing happens (no counter, card stays)', (() => { applyEffects(t.game, PID(t), r.effects, { sourceId: null, [tgtBind]: v.instanceId }); return !v.counters?.['+1/+1'] && gy(t, 0).length === 1; })());
}

section('Elkin Bottle: exile the top card, playable until your next turn begins');
{
  const r = comp('Exile the top card of your library. Until the beginning of your next upkeep, you may play that card.', 'Elkin Bottle'); check('compiles', r.supported && !r.unsupported.length && r.effects[0].until === 'b175A-next-turn-start', JSON.stringify(r));
  const t = base(); const topCard = mk(t, 0, 'library', SC('Top', 'Sorcery')); t.P(0).deck.remainingLibrary.splice(t.P(0).deck.remainingLibrary.indexOf(topCard), 1); t.P(0).deck.remainingLibrary.unshift(topCard);
  applyEffects(t.game, PID(t), r.effects, { sourceId: null });
  check('the card is exiled with a play permission', t.P(0).deck.exile.includes(topCard) && topCard.playPermission?.until === 'b175A-next-turn-start', JSON.stringify(topCard.playPermission));
}

done();
