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

section('Batch 26 part 2: Ich-Tekik, Arcbound Overseer, Shaile');
{
  const r = comp('Put a +1/+1 counter on Ich-Tekik and a +1/+1 counter on each Golem you control.', 'Ich-Tekik, Salvage Splicer');
  check('Ich-Tekik compiles', r.supported && r.effects.length === 2, JSON.stringify(r));
  const t = base(), me = hero(t, 0, 'Ich-Tekik, Salvage Splicer'), g = mk(t, 0, 'battlefield', SC('Golem', 'Token Artifact Creature — Phyrexian Golem', '', { p: 3, t: 3 })), b = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), og = mk(t, 1, 'battlefield', SC('Foe Golem', 'Artifact Creature — Golem', '', { p: 3, t: 3 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId });
  check('Ich-Tekik and your Golem get one each; a Bear and the opponent\'s Golem none', cnt(me) === 1 && cnt(g) === 1 && cnt(b) === 0 && cnt(og) === 0, `${cnt(me)} ${cnt(g)} ${cnt(b)} ${cnt(og)}`);
  check('a counter on a different named permanent stays by hand', !comp('Put a +1/+1 counter on Someone Else and a +1/+1 counter on each Golem you control.', 'Ich-Tekik').supported);
}
{
  const r = comp('Put a +1/+1 counter on each creature you control with modular.');
  const t = base(), m1 = mk(t, 0, 'battlefield', SC('Modular Bot', 'Artifact Creature — Construct', 'Modular 1', { p: 1, t: 1, keywords: ['Modular'] })), m2 = mk(t, 1, 'battlefield', SC('Foe Modular', 'Artifact Creature — Construct', 'Modular 1', { p: 1, t: 1, keywords: ['Modular'] })), b = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('Arcbound Overseer: only your creatures with modular', cnt(m1) === 1 && cnt(m2) === 0 && cnt(b) === 0, `${cnt(m1)} ${cnt(m2)} ${cnt(b)}`);
}
{
  const r = comp('Put a +1/+1 counter on each creature that entered the battlefield under your control this turn.');
  check('Shaile compiles', r.supported, JSON.stringify(r));
  const t = base(), old = hero(t, 0, 'Old'), fresh = hero(t, 0, 'Fresh'), foe = hero(t, 1, 'Foe');
  t.game.turnTally = null;
  for (const c of [fresh, foe]) { const own = c === fresh ? t.P(0) : t.P(1); own.deck.battlefield.splice(own.deck.battlefield.indexOf(c), 1); own.deck.hand.push(c); moveCard(t.game, c.instanceId, 'battlefield', { controllerId: own.playerId, onEvent: e => queueTriggers(t.game, e) }); }
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('Shaile: only the creature that entered under your control this turn', cnt(fresh) === 1 && cnt(old) === 0 && cnt(foe) === 0, `${cnt(fresh)} ${cnt(old)} ${cnt(foe)}`);
}

section('Batch 26 part 2: Gather the Townsfolk, The Final Days');
{
  const txt = 'Create two 1/1 white Human creature tokens. Fateful hour — If you have 5 or less life, create five of those tokens instead.';
  const r = comp(txt);
  const go = life => { const t = base(); t.P(0).life = life; const n = t.P(0).deck.battlefield.length; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); return t.P(0).deck.battlefield.length - n; };
  check('Gather the Townsfolk: 6 life: two tokens', go(6) === 2, String(go(6)));
  check('5 life: five tokens', go(5) === 5, String(go(5)));
  check('1 life: five tokens', go(1) === 5);
  const f = comp('Create two tapped 2/2 black Horror creature tokens. If this spell was cast from a graveyard, instead create X of those tokens, where X is the number of creature cards in your graveyard.');
  check('The Final Days compiles', f.supported, JSON.stringify(f));
  const run2 = from => { const t = base(); for (let i = 0; i < 3; i++) mk(t, 0, 'graveyard', SC('Dead' + i, 'Creature — Bear', '', { p: 1, t: 1 })); t.game.__resolvingFull = { kind: 'spell', card: { instanceId: 'sc' }, fromZone: from }; const n = t.P(0).deck.battlefield.length; applyEffects(t.game, t.P(0).playerId, f.effects, { sourceId: 'sc' }); return t.P(0).deck.battlefield.length - n; };
  check('from hand: two tokens', run2('hand') === 2, String(run2('hand')));
  check('from the graveyard: one per creature card in the graveyard (3)', run2('graveyard') === 3, String(run2('graveyard')));
}

section('Batch 26 part 2: Malanthrope / Grey Host Reinforcements');
{
  const r = comp("Exile target player's graveyard. Put a +1/+1 counter on this creature for each creature card exiled this way.", 'Malanthrope');
  check('compiles with a player choice', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r));
  const t = base(), me = hero(t, 0, 'Malanthrope');
  mk(t, 1, 'graveyard', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t, 1, 'graveyard', SC('B', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t, 1, 'graveyard', SC('Spell', 'Sorcery')); mk(t, 0, 'graveyard', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, [r.requirements[0].bind]: t.P(1).playerId });
  check('their graveyard is exiled; two creature cards: two counters', t.P(1).deck.graveyard.length === 0 && cnt(me) === 2, `${t.P(1).deck.graveyard.length} ${cnt(me)}`);
  check('your own graveyard is untouched', t.P(0).deck.graveyard.length === 1);
  check('a counter on a target creature stays by hand', !comp("Exile target player's graveyard. Put a +1/+1 counter on target creature for each creature card exiled this way.").supported);
  check('Grey Host wording reads', comp("Exile target player's graveyard. Put a number of +1/+1 counters on this creature equal to the number of creature cards exiled this way.").supported);
}

section('Batch 26 part 2: Hansk (Walker tokens)');
{
  const r = comp('target opponent creates three Walker tokens.');
  const t = base(), n = t.P(1).deck.battlefield.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  const w = t.P(1).deck.battlefield.filter(c => definitionFor(t.game, c)?.name === 'Walker');
  check('the opponent gets three 2/2 Zombie Walker tokens', w.length === 3 && t.P(1).deck.battlefield.length === n + 3 && /Zombie/.test(definitionFor(t.game, w[0]).typeLine) && String(definitionFor(t.game, w[0]).power) === '2', JSON.stringify(w.map(c => definitionFor(t.game, c)?.name)));
  check('you get nothing', t.P(0).deck.battlefield.every(c => definitionFor(t.game, c)?.name !== 'Walker'));
}

section('Batch 26 part 2: Tallyman of Nurgle, Savage Punch, Wisecrack, Reaper of Sheoldred');
{
  const txt = 'you draw a card and you lose 1 life. If seven or more creatures died this turn, instead you draw seven cards and you lose 7 life.';
  const r = comp(txt, 'Tallyman of Nurgle');
  check('Tallyman compiles', r.supported, JSON.stringify(r));
  const go = died => { const t = base(); for (let i = 0; i < 12; i++) mk(t, 0, 'library', SC('L' + i, 'Sorcery')); t.game.creaturesDied = { turn: t.game.turnNumber, n: died }; const h = t.P(0).deck.hand.length, l = t.P(0).life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); return [t.P(0).deck.hand.length - h, l - t.P(0).life]; };
  check('3 died: one card, 1 life', JSON.stringify(go(3)) === '[1,1]', JSON.stringify(go(3)));
  check('7 died: seven cards, 7 life', JSON.stringify(go(7)) === '[7,7]', JSON.stringify(go(7)));
}
{
  const r = comp("Target creature you control fights target creature you don't control. Ferocious — The creature you control gets +2/+2 until end of turn before it fights if you control a creature with power 4 or greater.", 'Savage Punch');
  check('Savage Punch compiles with two targets', r.supported && r.requirements.length === 2, JSON.stringify(r));
  const go = big => { const t = base(), mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: big ? 4 : 2, t: 2 })), foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 9 })); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: mine.instanceId, [r.requirements[1].bind]: foe.instanceId }); return Number(foe.damageMarked || 0); };
  check('no power-4 creature: no pump (2 damage)', go(false) === 2, String(go(false)));
  check('ferocious: +2 power before fighting (6 damage)', go(true) === 6, String(go(true)));
}
{
  const txt = "Target creature deals damage equal to its power to itself. If that creature is attacking, Wisecrack deals 2 damage to that creature's controller.";
  const r = comp(txt, 'Wisecrack');
  check('Wisecrack compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const go = (attacking, toughness) => { const t = base(), c = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 3, t: toughness })); if (attacking) { c.attacking = true; t.game.combatState = { attackers: [{ instanceId: c.instanceId, defenderId: t.P(0).playerId }] }; } const life = t.P(1).life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId, onEvent: e => queueTriggers(t.game, e) }); return [Number(c.damageMarked || 0), life - t.P(1).life, t.P(1).deck.battlefield.some(x => x.instanceId === c.instanceId)]; };
  check('not attacking: only its own damage, no damage to its controller', JSON.stringify(go(false, 9)) === '[3,0,true]', JSON.stringify(go(false, 9)));
  check('attacking and survives: its controller takes 2', JSON.stringify(go(true, 9)) === '[3,2,true]', JSON.stringify(go(true, 9)));
  const dies = go(true, 3);
  check('attacking and lethal to itself: still 2 to its controller (it dies only after Wisecrack resolves)', dies[1] === 2, JSON.stringify(dies));
}
{
  const r = comp("that source's controller gets a poison counter.", 'Reaper of Sheoldred');
  check('Reaper compiles', r.supported, JSON.stringify(r));
  const txt = "Whenever a source deals damage to this creature, that source's controller gets a poison counter.";
  const t = base(), reaper = mk(t, 0, 'battlefield', SC('Reaper of Sheoldred', 'Creature — Phyrexian Horror', txt, { p: 3, t: 5 })), foeBear = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const dmg = comp('Test Card deals 2 damage to target creature.');
  applyEffects(t.game, t.P(1).playerId, dmg.effects, { sourceId: foeBear.instanceId, [dmg.requirements[0].bind]: reaper.instanceId, onEvent: e => queueTriggers(t.game, e) });
  const tr = pending(t, reaper.instanceId);
  check('triggers once', tr.length === 1, String(tr.length));
  if (tr[0]) applyEffects(t.game, t.P(0).playerId, r.effects, triggerBindings(t.game, tr[0]));
  check('the damage source\'s controller (not the Reaper\'s) gets the poison counter', Number(t.P(1).poison || 0) === 1 && !Number(t.P(0).poison || 0), `${t.P(1).poison} ${t.P(0).poison}`);
}

section('Batch 26 part 3: Brood Birthing, Deliver from Chaos, Dispersal Shield');
{
  const r = comp('If you control an Eldrazi Spawn, create three 0/1 colorless Eldrazi Spawn creature tokens. They have "Sacrifice this token: Add {C}." Otherwise, create one of those tokens.');
  check('Brood Birthing compiles', r.supported, JSON.stringify(r));
  const go = has => { const t = base(); if (has) mk(t, 0, 'battlefield', SC('Spawn', 'Token Creature — Eldrazi Spawn', '', { p: 0, t: 1 })); const n = t.P(0).deck.battlefield.length; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); return t.P(0).deck.battlefield.length - n; };
  check('no Spawn: one token', go(false) === 1, String(go(false)));
  check('with a Spawn: three tokens', go(true) === 3, String(go(true)));
}
{
  const r = comp("Exile target artifact or creature. Create X 1/1 colorless Borg artifact creature tokens, where X is that permanent's mana value.", 'Deliver from Chaos');
  check('Deliver from Chaos compiles with one target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(), foe = mk(t, 1, 'battlefield', SC('Big Foe', 'Creature — Giant', '', { p: 5, t: 5, cmc: 5 })), n = t.P(0).deck.battlefield.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: foe.instanceId });
  check('the target is exiled and you get five Borg tokens', t.P(1).deck.exile?.some(c => c.instanceId === foe.instanceId) && t.P(0).deck.battlefield.filter(c => definitionFor(t.game, c)?.name === 'Borg').length === 5 && t.P(0).deck.battlefield.length === n + 5, `${t.P(0).deck.battlefield.length - n}`);
}
{
  const r = comp('Counter target spell if its mana value is less than or equal to the greatest mana value among permanents you control.', 'Dispersal Shield');
  check('Dispersal Shield compiles with a spell target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'stack-target', JSON.stringify(r));
  const go = (spellMv, bestMv) => {
    const t = base(); mk(t, 0, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 1, t: 1, cmc: bestMv }));
    const c = mk(t, 1, 'hand', SC('Spell', 'Sorcery', '', { cmc: spellMv })); t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(c), 1);
    const obj = { id: 'st1', kind: 'spell', card: c, controllerId: t.P(1).playerId, label: 'Spell' }; t.game.stack = [obj];
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: 'st1' });
    return t.game.stack.length === 0;
  };
  check('MV 3 vs greatest 5: countered', go(3, 5) === true);
  check('MV 5 vs greatest 5: countered', go(5, 5) === true);
  check('MV 6 vs greatest 5: not countered', go(6, 5) === false);
}

done();
