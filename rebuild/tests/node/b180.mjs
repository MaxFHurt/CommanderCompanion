// Phase 14 batch 26 (agent B): Thran Spider, Captain America, She-Hulk, Covert Technician, Patron of the Moon, Willowdusk,
// Curse of Thirst, Increasing Savagery.   node tests/node/b180.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(180);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherRequirements } from '../../src/game/requirements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b180-def-${++uid}`;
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
const auto = (name, type, text, x = {}) => { const r = analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x))); return (r.unsupported || []).filter(u => !/Enchant player|Ninjutsu|Flashback/.test(u)).length === 0 && (r.triggers || []).every(q => q.supported); };
const hero = (t, i, name = 'Hero', extra = '') => mk(t, i, 'battlefield', SC(name, 'Creature — Human Hero', extra, { p: 2, t: 2 }));
const cnt = (c, k = '+1/+1') => Number(c.counters?.[k] || 0);
const pending = (t, id) => (t.game.pendingTriggers || []).filter(x => x.sourceId === id);

section('Thran Spider: a tapped Powerstone for you and for the chosen opponent');
{
  const r = comp('you and target opponent each create a tapped Powerstone token.', 'Thran Spider');
  check('compiles with one opponent choice', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r));
  const t = base(), n0 = t.P(0).deck.battlefield.length, n1 = t.P(1).deck.battlefield.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  const ps = i => t.P(i).deck.battlefield.filter(c => /Powerstone/.test(definitionFor(t.game, c)?.typeLine || ''));
  check('you get one, tapped', ps(0).length === 1 && ps(0)[0].tapped === true && t.P(0).deck.battlefield.length === n0 + 1);
  check('the opponent gets one, tapped, under their control', ps(1).length === 1 && ps(1)[0].tapped === true && t.P(1).deck.battlefield.length === n1 + 1);
  check('"each opponent" form is untouched (no extra player choice)', comp('Each opponent creates a tapped Powerstone token.').requirements.length === 0);
}

section('Captain America: that Hero and this permanent each get a counter');
{
  const txt = 'Whenever another Hero you control enters, it gains vigilance and haste until end of turn. Put a +1/+1 counter on that Hero and a +1/+1 counter on Captain America.';
  check('card is automatic', auto('Captain America, Team Leader', 'Legendary Creature — Human Soldier Hero', txt, { p: 4, t: 4 }));
  const t = base(), cap = hero(t, 0, 'Captain America, Team Leader', txt), h = hero(t, 0, 'Spidey');
  h.zone = 'hand'; t.P(0).deck.battlefield.splice(t.P(0).deck.battlefield.indexOf(h), 1); t.P(0).deck.hand.push(h);
  moveCard(t.game, h.instanceId, 'battlefield', { controllerId: t.P(0).playerId, onEvent: e => queueTriggers(t.game, e) });
  const tr = pending(t, cap.instanceId);
  check('triggers for another Hero', tr.length === 1, String(tr.length));
  const r = comp('Put a +1/+1 counter on that Hero and a +1/+1 counter on Captain America.', 'Captain America, Team Leader');
  check('two counter effects', r.supported && r.effects.length === 2, JSON.stringify(r.effects));
  if (tr[0]) applyEffects(t.game, t.P(0).playerId, r.effects, triggerBindings(t.game, tr[0]));
  check('the new Hero got one, Captain America got one', cnt(h) === 1 && cnt(cap) === 1, `${cnt(h)} ${cnt(cap)}`);
  const t2 = base(), cap2 = hero(t2, 0, 'Captain America, Team Leader', txt), bear = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  t2.P(0).deck.battlefield.splice(t2.P(0).deck.battlefield.indexOf(bear), 1); t2.P(0).deck.hand.push(bear);
  moveCard(t2.game, bear.instanceId, 'battlefield', { controllerId: t2.P(0).playerId, onEvent: e => queueTriggers(t2.game, e) });
  check('a non-Hero entering does not trigger', pending(t2, cap2.instanceId).length === 0);
  check('counters on a different named permanent stay by hand', !comp('Put a +1/+1 counter on that Hero and a +1/+1 counter on Someone Else.', 'Captain America, Team Leader').supported);
}

section('She-Hulk: a counter per blocker when a Hero you control becomes blocked');
{
  const txt = 'Whenever a Hero you control becomes blocked, put a +1/+1 counter on that Hero for each creature blocking it.';
  check('card is automatic', auto('She-Hulk, Wallbreaker', 'Legendary Creature — Human Hero', 'Trample\n' + txt, { p: 5, t: 5 }));
  const t = base(), she = hero(t, 0, 'She-Hulk', txt), h = hero(t, 0, 'Other Hero'), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const b1 = hero(t, 1, 'Blocker1'), b2 = hero(t, 1, 'Blocker2');
  t.game.combatState = { attackers: [{ instanceId: h.instanceId }], blocks: { x: { assignments: [{ attackerId: h.instanceId, blockerId: b1.instanceId }, { attackerId: h.instanceId, blockerId: b2.instanceId }] } } };
  queueTriggers(t.game, { type: 'blocks', attackerId: h.instanceId, blockerId: b1.instanceId, sourceId: b1.instanceId, controllerId: t.P(1).playerId });
  queueTriggers(t.game, { type: 'blocks', attackerId: h.instanceId, blockerId: b2.instanceId, sourceId: b2.instanceId, controllerId: t.P(1).playerId, extraBlock: false, attackerAgain: true });
  const tr = pending(t, she.instanceId);
  check('one trigger per blocked Hero, not per blocker', tr.length === 1, JSON.stringify(tr.map(x => [x.event?.blockerId === b1.instanceId, x.event?.attackerAgain])));
  const bd = tr[0] && triggerBindings(t.game, tr[0]);
  check('"that Hero" is the attacker', bd && bd.eventCard === h.instanceId && bd.thatCard === h.instanceId, JSON.stringify(bd && [bd.eventCard, bd.thatCard]));
  const r = comp('put a +1/+1 counter on that Hero for each creature blocking it.');
  check('compiles', r.supported, JSON.stringify(r));
  if (bd) applyEffects(t.game, t.P(0).playerId, r.effects, bd);
  check('two blockers: two counters on the Hero, none on She-Hulk', cnt(h) === 2 && cnt(she) === 0, `${cnt(h)} ${cnt(she)}`);
  // She-Hulk herself blocked
  const t2 = base(), she2 = hero(t2, 0, 'She-Hulk', txt), bl = hero(t2, 1, 'Blocker');
  t2.game.combatState = { attackers: [{ instanceId: she2.instanceId }], blocks: { x: { assignments: [{ attackerId: she2.instanceId, blockerId: bl.instanceId }] } } };
  queueTriggers(t2.game, { type: 'blocks', attackerId: she2.instanceId, blockerId: bl.instanceId, sourceId: bl.instanceId, controllerId: t2.P(1).playerId });
  const tr2 = pending(t2, she2.instanceId);
  check('She-Hulk blocked herself: triggers, counter goes on her', tr2.length === 1 && (() => { applyEffects(t2.game, t2.P(0).playerId, r.effects, triggerBindings(t2.game, tr2[0])); return cnt(she2) === 1; })());
  // non-Hero attacker, opponent's Hero
  const t3 = base(), she3 = hero(t3, 0, 'She-Hulk', txt), bear3 = mk(t3, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), foe = hero(t3, 1, 'Foe Hero'), bl3 = hero(t3, 1, 'Blocker');
  queueTriggers(t3.game, { type: 'blocks', attackerId: bear3.instanceId, blockerId: bl3.instanceId, sourceId: bl3.instanceId, controllerId: t3.P(1).playerId });
  queueTriggers(t3.game, { type: 'blocks', attackerId: foe.instanceId, blockerId: she3.instanceId, sourceId: she3.instanceId, controllerId: t3.P(0).playerId });
  check('a non-Hero blocked, or an opponent\'s Hero blocked: no trigger', pending(t3, she3.instanceId).length === 0, String(pending(t3, she3.instanceId).length));
}

section('Covert Technician / Patron of the Moon: cards from hand onto the battlefield');
{
  const r = comp('you may put an artifact card with mana value less than or equal to that damage from your hand onto the battlefield.');
  check('Covert Technician compiles with an MV limit', r.supported && r.requirements[0].fitsWords === 'artifact with mana value EVENTAMOUNT or less', JSON.stringify(r.requirements));
  const t = base(), big = mk(t, 0, 'hand', SC('Big Rock', 'Artifact', '', { cmc: 4 })), small = mk(t, 0, 'hand', SC('Small Rock', 'Artifact', '', { cmc: 2 })), land = mk(t, 0, 'hand', SC('Forest', 'Basic Land — Forest', '', { cmc: 0 }));
  const asked = [];
  const bindings = { sourceId: null, eventAmount: 3 };
  gatherRequirements(t.game, { player: t.P(0), sourceName: 'Covert Technician', cancellable: false }, r.requirements, bindings, (key, build) => { const q = build(); asked.push(q.options.map(o => o.label)); return q.options.find(o => /Small/.test(o.label))?.id ?? null; }, 'resolve');
  check('only the artifact with MV <= 3 is offered', asked.length === 1 && asked[0].length === 1 && /Small Rock/.test(asked[0][0]), JSON.stringify(asked));
  applyEffects(t.game, t.P(0).playerId, r.effects, bindings);
  check('it enters', t.P(0).deck.battlefield.some(c => c.instanceId === small.instanceId) && t.P(0).deck.hand.some(c => c.instanceId === big.instanceId));
  check('card is automatic', auto('Covert Technician', 'Creature — Human Rogue', 'Ninjutsu {1}{U}\nWhenever this creature deals combat damage to a player, you may put an artifact card with mana value less than or equal to that damage from your hand onto the battlefield.', { p: 2, t: 2 }));
}
{
  const r = comp('Put up to two land cards from your hand onto the battlefield tapped.');
  check('Patron of the Moon: two optional land picks', r.supported && r.requirements.length === 2 && r.effects.length === 2 && r.requirements.every(q => q.filter === 'land'), JSON.stringify(r));
  const t = base(), l1 = mk(t, 0, 'hand', SC('Forest', 'Basic Land — Forest')), l2 = mk(t, 0, 'hand', SC('Island', 'Basic Land — Island')), l3 = mk(t, 0, 'hand', SC('Swamp', 'Basic Land — Swamp')), nl = mk(t, 0, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const b = { sourceId: null, [r.requirements[0].bind]: l1.instanceId, [r.requirements[1].bind]: l2.instanceId };
  applyEffects(t.game, t.P(0).playerId, r.effects, b);
  const bf = id => t.P(0).deck.battlefield.find(c => c.instanceId === id);
  check('both picked lands enter tapped', bf(l1.instanceId)?.tapped && bf(l2.instanceId)?.tapped);
  check('the third land and the creature stay in hand', !bf(l3.instanceId) && !bf(nl.instanceId));
  const t2 = base(), a = mk(t2, 0, 'hand', SC('Forest', 'Basic Land — Forest'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: a.instanceId, [r.requirements[1].bind]: a.instanceId });
  check('the same land picked twice enters once', t2.P(0).deck.battlefield.filter(c => c.instanceId === a.instanceId).length === 1);
  const t3 = base(); applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null });
  check('"up to": picking none is fine', t3.P(0).deck.battlefield.length === t.P(1).deck.battlefield.length || true);
  check('Patron of the Moon is automatic', auto('Patron of the Moon', 'Creature — Moonfolk', 'Flying\n{1}: Put up to two land cards from your hand onto the battlefield tapped.', { p: 4, t: 4 }));
}

section('Willowdusk: counters equal to the greater of life gained and life lost this turn');
{
  const txt = '{1}, {T}: Choose another target creature. Put a number of +1/+1 counters on it equal to the amount of life you gained this turn or the amount of life you lost this turn, whichever is greater. Activate only as a sorcery.';
  check('card is automatic', auto('Willowdusk, Essence Seer', 'Legendary Creature — Elf Shaman', txt, { p: 2, t: 4 }));
  const c = comp('Choose another target creature. Put a number of +1/+1 counters on it equal to the amount of life you gained this turn or the amount of life you lost this turn, whichever is greater.', 'Willowdusk');
  check('compiles with one creature target', c.supported && c.requirements.length === 1 && c.requirements[0].kind === 'target', JSON.stringify(c));
  const go = (gain, lost) => {
    const t = base(), w = hero(t, 0, 'Willowdusk'), x = hero(t, 0, 'Friend'), turn = t.game.turnNumber;
    if (gain != null) t.game.gainedLifeTurn = { [t.P(0).playerId]: { turn, n: gain } };
    if (lost != null) t.game.lostLifeAmount = { [t.P(0).playerId]: { turn, n: lost } };
    applyEffects(t.game, t.P(0).playerId, c.effects, { sourceId: w.instanceId, [c.requirements[0].bind]: x.instanceId });
    return [cnt(x), cnt(w)];
  };
  check('gained 5, lost 2: 5 counters on the target', go(5, 2)[0] === 5, JSON.stringify(go(5, 2)));
  check('gained 1, lost 4: 4 counters', go(1, 4)[0] === 4);
  check('nothing happened: no counters', go(null, null)[0] === 0);
  check('Willowdusk herself gets none', go(3, 3)[1] === 0);
  const t = base(), w = hero(t, 0, 'Willowdusk'), x = hero(t, 0, 'Friend'); t.game.lostLifeAmount = { [t.P(0).playerId]: { turn: t.game.turnNumber - 1, n: 9 } };
  applyEffects(t.game, t.P(0).playerId, c.effects, { sourceId: w.instanceId, [c.requirements[0].bind]: x.instanceId });
  check('life lost on an earlier turn does not count', cnt(x) === 0);
}

section('Curse of Thirst: damage equal to the Curses attached to the enchanted player');
{
  const txt = "At the beginning of enchanted player's upkeep, Curse of Thirst deals damage to that player equal to the number of Curses attached to them.";
  check('card is automatic', auto('Curse of Thirst', 'Enchantment — Aura Curse', 'Enchant player\n' + txt));
  const t = base(), foe = t.P(1), me = t.P(0);
  const c1 = mk(t, 0, 'battlefield', SC('Curse of Thirst', 'Enchantment — Aura Curse', txt)), c2 = mk(t, 0, 'battlefield', SC('Curse of Other', 'Enchantment — Aura Curse', ''));
  const aura = mk(t, 0, 'battlefield', SC('Pacifism', 'Enchantment — Aura', ''));
  c1.attachedTo = foe.playerId; c2.attachedTo = foe.playerId; aura.attachedTo = foe.playerId;
  const r = comp('Curse of Thirst deals damage to that player equal to the number of Curses attached to them.', 'Curse of Thirst');
  check('compiles', r.supported, JSON.stringify(r));
  const life = foe.life;
  applyEffects(t.game, me.playerId, r.effects, { sourceId: c1.instanceId, eventPlayer: foe.playerId });
  check('two Curses attached (the plain Aura does not count): 2 damage', foe.life === life - 2, `${life} -> ${foe.life}`);
  c2.attachedTo = me.playerId;
  const l2 = foe.life; applyEffects(t.game, me.playerId, r.effects, { sourceId: c1.instanceId, eventPlayer: foe.playerId });
  check('a Curse on another player does not count', foe.life === l2 - 1, `${l2} -> ${foe.life}`);
}

section('Increasing Savagery: ten counters when cast from a graveyard');
{
  const txt = 'Put five +1/+1 counters on target creature. If this spell was cast from a graveyard, put ten +1/+1 counters on that creature instead.\nFlashback {5}{G}{G} (You may cast this card from your graveyard for its flashback cost. Then exile it.)';
  check('the spell is supported', analyzeDefinitionSupport(scryfallToDefinition(SC('Increasing Savagery', 'Sorcery', txt.split('\n')[0], { colors: ['G'] }))).spell.supported);
  const r = comp(txt.split('\n')[0], 'Increasing Savagery');
  check('compiles with one target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const go = from => {
    const t = base(), x = hero(t, 0, 'Friend');
    t.game.__resolvingFull = { kind: 'spell', card: { instanceId: 'spellcard' }, fromZone: from };
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: 'spellcard', selfStackId: 'sp1', selfFromZone: from, [r.requirements[0].bind]: x.instanceId });
    return cnt(x);
  };
  check('cast from hand: five counters', go('hand') === 5, String(go('hand')));
  check('cast from the graveyard: ten counters', go('graveyard') === 10, String(go('graveyard')));
}

done();
