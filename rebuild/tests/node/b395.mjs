// Phase 14 batch 97 (agent B): each new wording played through the real engine.   node tests/node/b395.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { gatherB207B, askBlightB207B } from '../../src/engine/effects-b207B.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { cardHasKeyword, effectivePower } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b395-def-${++uid}`;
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
const bear = (t, i = 0, x = {}) => mk(t, i, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: '2', t: '2', ...x }));
const on = (t, c) => t.game.players.some(p => p.deck.battlefield.some(x => x.instanceId === c.instanceId));
const zone = (t, c) => ['battlefield', 'graveyard', 'exile', 'hand'].find(z => t.game.players.some(p => (p.deck[z] || []).some(x => x.instanceId === c.instanceId)));

section('Shuttlecraft Galileo');
{
  const t = base(), a = bear(t), b = bear(t);
  const r = comp('Up to seven target attacking creatures gain flying until end of turn.', 'Shuttlecraft Galileo');
  check('targets only attackers, up to seven', r.supported && r.requirements[0].scope === 'target attacking creature' && r.requirements[0].max === 7, JSON.stringify(r.requirements));
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], blocks: {} };
  const rows = candidatesFor(t.game, { kind: 'target', scope: 'target attacking creature', bind: 'x' }, t.P(0), null).map(x => x.id);
  check('only the attacker is offered', rows.length === 1 && rows[0] === a.instanceId, JSON.stringify(rows));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [a.instanceId] });
  check('the chosen creature flies, the other does not', cardHasKeyword(a, t.game.cardDefinitions[a.definitionId], 'flying', t.game) && !cardHasKeyword(b, t.game.cardDefinitions[b.definitionId], 'flying', t.game));
}

section('Turntimber Basilisk');
{
  const t = base(), me = bear(t), them = bear(t, 1);
  const r = comp('You may have target creature block this creature this turn if able.', 'Turntimber Basilisk');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, mayB207B: false, target0: them.instanceId });
  check('"no": nothing', !(them.temporaryEffects || []).some(e => e.kind === 'forced-block'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, mayB207B: true, target0: them.instanceId });
  check('"yes": must block this creature', (them.temporaryEffects || []).some(e => e.kind === 'forced-block' && e.attackerId === me.instanceId), JSON.stringify(them.temporaryEffects));
  check('without "you may" the line is left alone', !comp('Target creature block this creature this turn if able.', 'X').supported);
}

section("Tamiyo's Compleation");
{
  const t = base(), host = bear(t), eq = mk(t, 1, 'battlefield', SC('Blade', 'Artifact — Equipment')), aura = mk(t, 0, 'battlefield', SC("Tamiyo's Compleation", 'Enchantment — Aura'));
  eq.attachedTo = host.instanceId; aura.attachedTo = eq.instanceId;
  run(t, "Tap enchanted permanent. If it's an Equipment, unattach it.", { sourceId: aura.instanceId, __attached: eq.instanceId });
  check('an Equipment is tapped and unattached', eq.tapped && !eq.attachedTo);
  const c = bear(t); aura.attachedTo = c.instanceId; c.attachedTo = host.instanceId;
  run(t, "Tap enchanted permanent. If it's an Equipment, unattach it.", { sourceId: aura.instanceId, __attached: c.instanceId });
  check('a non-Equipment keeps what it is attached to', c.tapped && c.attachedTo === host.instanceId);
}

section('Elemental Masterpiece');
{
  const text = 'Create two 4/4 blue and red Elemental creature tokens.\n{U/R}{U/R}, Discard this card: Create a Treasure token.';
  const d = scryfallToDefinition(SC('Elemental Masterpiece', 'Sorcery', text));
  check('spell and hand ability both read', analyzeDefinitionSupport(d).fullyAutomated);
  check('the cast spell does not make a Treasure', !/Treasure/.test(castText(text)), castText(text));
}

section('Volcano Hellion');
{
  const t = base(), h = bear(t), them = bear(t, 1, { p: '9', t: '9' });
  const l0 = t.P(0).life, l1 = t.P(1).life;
  const r = run(t, "It deals an amount of damage of your choice to you and target creature. The damage can't be prevented.", { sourceId: h.instanceId, b207Btarget: them.instanceId, b207Bamount: 4 }, 'Volcano Hellion');
  check('you and the creature take 4; the opponent takes nothing', r.supported && t.P(0).life === l0 - 4 && t.P(1).life === l1 && Number(them.damageMarked) === 4, `${t.P(0).life} ${them.damageMarked}`);
  check('prevention is only off for this damage', t.game.unpreventableTurn !== t.game.turnNumber);
  moveCard(t.game, them.instanceId, 'graveyard');
  run(t, "It deals an amount of damage of your choice to you and target creature. The damage can't be prevented.", { sourceId: h.instanceId, b207Btarget: them.instanceId, b207Bamount: 4 }, 'Volcano Hellion');
  check('target gone: no damage to you either', t.P(0).life === l0 - 4);
}

section('Lumbering Battlement');
{
  const t = base(), lb = bear(t), a = bear(t), b = bear(t), tok = bear(t); tok.token = true;
  const r = comp('Exile any number of other nontoken creatures you control until it leaves the battlefield.', 'Lumbering Battlement');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: lb.instanceId, b207Bown: [a.instanceId, tok.instanceId, lb.instanceId], onEvent: e => queueTriggers(t.game, e) });
  check('only the chosen nontoken creature leaves', zone(t, a) === 'exile' && on(t, b) && on(t, tok) && on(t, lb));
  const def = t.game.cardDefinitions[lb.definitionId];
  def.oracleText = 'This creature gets +2/+2 for each card exiled with it.';
  check('+2/+2 for the card exiled with it', effectivePower(lb, def, t.game) === 4, String(effectivePower(lb, def, t.game)));
  moveCard(t.game, lb.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  check('it returns when the Battlement leaves', zone(t, a) === 'battlefield', zone(t, a) + def.name);
}

section('Dance of Many');
{
  const t = base(), orig = bear(t), dance = mk(t, 0, 'battlefield', SC('Dance of Many', 'Enchantment'));
  const other = bear(t); other.token = true;
  run(t, "Create a token that's a copy of target nontoken creature.", { sourceId: dance.instanceId, target0: orig.instanceId }, 'Dance of Many');
  const made = t.P(0).deck.battlefield.filter(c => c.token && c.instanceId !== other.instanceId);
  run(t, 'Exile the token.', { sourceId: dance.instanceId }, 'Dance of Many');
  check('only the token it made is exiled', made.length === 1 && !on(t, made[0]) && on(t, other) && on(t, orig), `${made.length}`);
  check('another card\'s "exile the token" is not read by this', !comp('Exile the token.', 'Other Card').effects.some(e => e.kind === 'b207B-exile-made'));
}

section('The Fifteenth Doctor');
{
  const A = mv => ({ typeLine: 'Artifact', manaValue: mv });
  check('mana value 2 or 3 only', [1, 2, 3, 4].map(v => cardFitsWords(A(v), 'artifact with mana value 2 or 3')).join() === 'false,true,true,false');
  const r = comp('Mill three cards. You may put an artifact card with mana value 2 or 3 from among them into your hand.', 'The Fifteenth Doctor');
  check('the dig keeps the limit in effect and choice', r.supported && r.effects[0].picks[0].filter === 'artifact with mana value 2 or 3' && r.requirements[0].picks[0].filter === 'artifact with mana value 2 or 3');
}

section('Gravestorm');
{
  const t = base(), c = mk(t, 1, 'graveyard', SC('Junk', 'Instant'));
  const r = comp("Target opponent may exile a card from their graveyard. If that player doesn't, you may draw a card.", 'Gravestorm');
  const play = (answers) => {
    const bindings = { b207Bopp: t.P(1).playerId, sourceId: null }, asked = [];
    gatherB207B(t.game, { effects: r.effects, label: 'Gravestorm' }, t.P(0), bindings, (k, f) => { asked.push(f().playerId); return answers[k]; });
    applyEffects(t.game, t.P(0).playerId, r.effects, bindings);
    return asked;
  };
  const h0 = t.P(0).deck.hand.length;
  let asked = play({ 'b207B-exile': 'none', 'b207B-draw': 'yes' });
  check('they decline: the opponent is asked first, then you draw', asked.join() === [t.P(1).playerId, t.P(0).playerId].join() && t.P(0).deck.hand.length === h0 + 1);
  asked = play({ 'b207B-exile': c.instanceId });
  check('they exile: no draw, and you are not asked', asked.length === 1 && zone(t, c) === 'exile' && t.P(0).deck.hand.length === h0 + 1);
  asked = play({ 'b207B-draw': 'no' });
  check('empty graveyard: straight to your choice; "no" draws nothing', asked.join() === t.P(0).playerId && t.P(0).deck.hand.length === h0 + 1);
}

section('Lucius the Eternal');
{
  const t = base(), lu = mk(t, 0, 'graveyard', SC('Lucius the Eternal', 'Legendary Creature — Warrior', '', { p: '5', t: '3' })), them = bear(t, 1), third = bear(t, 1);
  run(t, "Exile it and choose target creature an opponent controls. When that creature leaves the battlefield, return this card from exile to the battlefield under its owner's control.", { sourceId: lu.instanceId, b207Btarget: them.instanceId }, 'Lucius the Eternal');
  check('exiled', zone(t, lu) === 'exile');
  moveCard(t.game, third.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  check('another creature leaving does nothing', zone(t, lu) === 'exile');
  moveCard(t.game, them.instanceId, 'hand', { onEvent: e => queueTriggers(t.game, e) });
  check('the chosen one leaves: it returns under its owner', t.P(0).deck.battlefield.some(c => c.instanceId === lu.instanceId), zone(t, lu));
}

section("Kitsune, Dragon's Daughter");
{
  const t = base(), k = bear(t), mine = bear(t), theirs = bear(t, 1);
  const r = comp('You may exchange control of two other target creatures controlled by different players.', "Kitsune, Dragon's Daughter");
  const q = r.requirements[0];
  check('other creatures, different players, may choose none', q.excludeBind === 'sourceId' && q.min === 0 && /different players/.test(q.scope), JSON.stringify(q));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: k.instanceId, [q.bind]: [] });
  check('none chosen: nothing', t.P(1).deck.battlefield.some(c => c.instanceId === theirs.instanceId));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: k.instanceId, [q.bind]: [mine.instanceId, theirs.instanceId] });
  check('control is exchanged', t.P(0).deck.battlefield.some(c => c.instanceId === theirs.instanceId) && t.P(1).deck.battlefield.some(c => c.instanceId === mine.instanceId));
}

section('Blue Dragon');
{
  const t = base(), a = bear(t, 1, { p: '6', t: '6' }), b = bear(t, 1, { p: '6', t: '6' });
  const r = comp('Until your next turn, target creature an opponent controls gets -3/-0, up to one other target creature gets -2/-0, and up to one other target creature gets -1/-0.', 'Blue Dragon');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, b207Ba: a.instanceId, b207Bb: b.instanceId, b207Bc: a.instanceId });
  const pw = c => (c.temporaryEffects || []).filter(e => e.kind === 'pt').reduce((n, e) => n + Number(e.power), 0);
  check('-3 and -2; a repeated third pick does not shrink again', r.supported && pw(a) === -3 && pw(b) === -2, `${pw(a)} ${pw(b)}`);
}

section('Osseous Exhale');
{
  const txt = 'Osseous Exhale deals 5 damage to target attacking or blocking creature. If a Dragon was beheld, you gain 2 life.';
  const t = base(), a = bear(t, 1, { p: '9', t: '9' }), r = comp(txt, 'Osseous Exhale'), l0 = t.P(0).life;
  const bind = r.requirements[0].bind;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind]: a.instanceId });
  check('no Dragon: damage, no life', Number(a.damageMarked) === 5 && t.P(0).life === l0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind]: a.instanceId, revealedDragonB198B: true });
  check('beheld: gain 2', t.P(0).life === l0 + 2);
}

section('Lethal Throwdown');
{
  const txt = 'Destroy target creature or planeswalker. If the modified creature was sacrificed, draw a card.';
  const t = base(), a = bear(t, 1), b = bear(t, 1), h0 = t.P(0).deck.hand.length;
  run(t, txt, { target0: a.instanceId }, 'Lethal Throwdown');
  check('plain creature sacrificed: destroy only', !on(t, a) && t.P(0).deck.hand.length === h0);
  run(t, txt, { target0: b.instanceId, sacrificedModifiedB207B: true }, 'Lethal Throwdown');
  check('modified creature sacrificed: draw', !on(t, b) && t.P(0).deck.hand.length === h0 + 1);
}

section('Cinder Strike / Pyrrhic Strike (blight)');
{
  const txt = "Cinder Strike deals 2 damage to target creature. It deals 4 damage to that creature instead if this spell's additional cost was paid.";
  const t = base(), a = bear(t, 1, { p: '9', t: '9' }), mine = bear(t), r = comp(txt, 'Cinder Strike'), bind = r.requirements[0].bind;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind]: a.instanceId });
  check('not blighted: 2', Number(a.damageMarked) === 2);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind]: a.instanceId, blightedB207B: true });
  check('blighted: 4', Number(a.damageMarked) === 6);
  const def = { name: 'Cinder Strike', oracleText: 'As an additional cost to cast this spell, you may blight 1.\n' + txt };
  check('the cost picks one of your creatures', askBlightB207B(t.game, t.P(0), { instanceId: 'z' }, def, () => mine.instanceId)?.amount === 1);
  check('"don\'t blight" pays nothing', askBlightB207B(t.game, t.P(0), { instanceId: 'z' }, def, () => 'none') === null);
  const p = analyzeDefinitionSupport(scryfallToDefinition(SC('Pyrrhic Strike', 'Instant', 'As an additional cost to cast this spell, you may blight 2.\nChoose one. If this spell\'s additional cost was paid, choose both instead.\n• Destroy target artifact or enchantment.\n• Destroy target creature with mana value 3 or greater.')));
  check('Pyrrhic Strike is read, both only when paid', p.fullyAutomated && p.spell.modal?.bothIfPaidB207B, JSON.stringify(p.unsupported));
}

section('Aisha');
{
  const r = comp('You may cast a sorcery spell from your hand with mana value less than or equal to that damage without paying its mana cost.', 'Aisha of Sparks and Smoke');
  const t = base(), cheap = mk(t, 0, 'hand', SC('Cheap', 'Sorcery', 'Draw a card.', { mv: 2 })), dear = mk(t, 0, 'hand', SC('Dear', 'Sorcery', 'Draw a card.', { mv: 5 })), inst = mk(t, 0, 'hand', SC('Zap', 'Instant', 'Draw a card.', { mv: 1 }));
  const q = r.requirements[0], fits = c => cardFitsWords(t.game.cardDefinitions[c.definitionId], q.fitsWords.replace('EVENTAMOUNT', '3'));
  check('only sorceries up to the damage', r.supported && fits(cheap) && !fits(dear) && !fits(inst), q.fitsWords);
}

done();
