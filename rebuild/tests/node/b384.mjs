// Phase 14 batch 93 (agent B): popular by-hand cards, played through the engine.   node tests/node/b384.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, locateCardInGame, definitionFor, moveCard, isIndestructible } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { castModes, costChanges } from '../../src/game/casting.js';
import { syncAttachments } from '../../src/game/attachments.js';
import { goadersOf } from '../../src/engine/rules.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost ?? '{0}', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b384-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'remainingLibrary' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const cr = (name, sub, p = 2, tg = 2, x = {}) => SC(name, `Creature — ${sub}`, x.text || '', { p: String(p), t: String(tg), ...x });
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; }).reverse(); };
const zone = (t, id) => locateCardInGame(t.game, id)?.zone;
const me = t => t.P(0).playerId;
const run = (t, text, name, bindings = {}) => { const r = compileEffectText(text, { sourceName: name }); applyEffects(t.game, me(t), r.effects, { sourceId: null, ...bindings }); return r; };
/** Cast a free spell through the engine, then pass until it has resolved or asks something. */
function cast(t, i, card) { t.do(i, { type: 'play', instanceId: card.instanceId }); }
/** Answer decisions with `pick(decision)` until none is left, passing priority in between. */
function drive(t, pick) {
  for (let n = 0; n < 30; n++) {
    if (t.game.flow.op?.decision) { t.answer(pick(t.game.flow.op.decision)); continue; }
    if (t.game.flow.freeCast) break;
    if (t.game.stack.length && t.game.flow.priority?.holderId) { t.ctl.dispatch({ type: 'pass' }, { playerId: t.game.flow.priority.holderId, isHost: false }); continue; }
    break;
  }
}

section('emblems');
{
  const t = base();
  const bear = mk(t, 0, 'battlefield', cr('Bear', 'Bear')), theirs = mk(t, 1, 'battlefield', cr('Ox', 'Ox'));
  const def = definitionFor(t.game, bear);
  check('no emblem: not indestructible', !isIndestructible(bear, def, t.game));
  const r = run(t, 'You get an emblem with "Artifacts, creatures, enchantments, and lands you control have indestructible."', 'Elspeth, Knight-Errant');
  check('Elspeth compiles', r.supported);
  check('my creature is indestructible', isIndestructible(bear, def, t.game));
  check('theirs is not', !isIndestructible(theirs, definitionFor(t.game, theirs), t.game));
  run(t, 'Destroy target creature.', 'X', { target0: bear.instanceId });
  check('destroy fails', zone(t, bear.instanceId) === 'battlefield');
}
{
  const t = base();
  const bolt = mk(t, 0, 'graveyard', SC('Zap', 'Instant', 'Draw a card.', { cost: '{R}' }));
  const rock = mk(t, 0, 'graveyard', SC('Rock', 'Artifact', '', { cost: '{1}' }));
  const modes = c => castModes(t.game, t.P(0), c, definitionFor(t.game, c)).map(m => m.id);
  check('before: no retrace', !modes(bolt).includes('retrace'), JSON.stringify(modes(bolt)));
  check('Wrenn compiles', run(t, 'You get an emblem with "Instant and sorcery cards in your graveyard have retrace."', 'Wrenn and Six').supported);
  check('instant has retrace', modes(bolt).includes('retrace'), JSON.stringify(modes(bolt)));
  check('artifact does not', !modes(rock).includes('retrace'));
}
section("Lord Skitter's Blessing, Fire Nation Turret, Stoic Rebuttal");
{
  const t = base(); const bear = mk(t, 0, 'battlefield', cr('Bear', 'Bear'));
  const r = run(t, 'Create a Wicked Role token attached to target creature you control.', "Lord Skitter's Blessing", { target0: bear.instanceId });
  check('supported', r.supported);
  syncAttachments(t.game);
  check('Role attached and +1/+1', effectivePower(bear, definitionFor(t.game, bear), t.game) === 3 && t.P(0).deck.battlefield.some(c => c.attachedTo === bear.instanceId), JSON.stringify([effectivePower(bear, definitionFor(t.game, bear), t.game), t.P(0).deck.battlefield.map(c => [definitionFor(t.game, c).name, c.attachedTo])]));
}
{
  const t = base(); const bear = mk(t, 0, 'battlefield', cr('Bear', 'Bear'));
  const r = run(t, 'Up to one target creature gets +2/+0 and gains firebending 2 until end of turn.', 'Fire Nation Turret', { target0: bear.instanceId });
  check('supported', r.supported && r.requirements[0].optional, JSON.stringify(r.requirements));
  check('+2/+0 and firebending 2', effectivePower(bear, definitionFor(t.game, bear), t.game) === 4 && (bear.temporaryEffects || []).some(e => e.keyword === 'firebending 2'));
}
{
  const t = base();
  const text = 'Metalcraft — This spell costs {1} less to cast if you control three or more artifacts.\nCounter target spell.';
  const def = { name: 'Stoic Rebuttal', typeLine: 'Instant', oracleText: text, manaCost: '{1}{U}{U}' };
  check('supported', analyzeDefinitionSupport(def).spell?.supported !== false && compileEffectText(text, { sourceName: def.name }).supported);
  const cost = () => costChanges(t.game, t.P(0), def, { zone: 'hand' }).delta;
  mk(t, 0, 'battlefield', SC('A', 'Artifact')); mk(t, 0, 'battlefield', SC('B', 'Artifact'));
  check('two artifacts: full price', cost() === 0, String(cost()));
  mk(t, 0, 'battlefield', SC('C', 'Artifact'));
  check('three artifacts: {1} less', cost() === -1, String(cost()));
}

{
  const t = base(); t.autoPass = true;
  const tur = mk(t, 0, 'battlefield', SC('Fire Nation Turret', 'Artifact', 'Remove fifty charge counters from this artifact: It deals 50 damage to any target.'));
  tur.counters = { charge: 49 };
  const ab = () => t.view(0).players[0].battlefield.find(c => c.id === tur.instanceId).abilities[0];
  const r = t.try(0, { type: 'activate', instanceId: tur.instanceId, abilityId: ab().id });
  check('49 counters: the cost cannot be paid', !r.ok && tur.counters.charge === 49, `${r.ok} ${r.error} ${tur.counters.charge}`);
}

section('Itzquinth and Sarkhan');
{
  const r = compileEffectText('You may pay {2}. When you do, target Dinosaur you control deals damage equal to its power to another target creature.', { sourceName: 'Itzquinth, Firstborn of Gishath' });
  check('supported', r.supported && r.requirements.length === 2 && r.requirements[1].excludeBind === 'target0', JSON.stringify(r.requirements));
  const t = base();
  const dino = mk(t, 0, 'battlefield', cr('Raptor', 'Dinosaur', 3, 3)), bear = mk(t, 0, 'battlefield', cr('Bear', 'Bear')), foe = mk(t, 1, 'battlefield', cr('Ox', 'Ox', 2, 3));
  const { candidatesFor } = await import('../../src/game/requirements.js');
  const ids = candidatesFor(t.game, r.requirements[0], t.P(0), null).map(x => x.instanceId || x.id);
  check('only Dinosaurs can deal the damage', ids.includes(dino.instanceId) && !ids.includes(bear.instanceId), JSON.stringify(ids));
  applyEffects(t.game, me(t), r.effects, { sourceId: null, target0: dino.instanceId, target1: foe.instanceId, mayPaid: false });
  check('not paid: nothing', (foe.damage || 0) === 0 && zone(t, foe.instanceId) === 'battlefield');
  applyEffects(t.game, me(t), r.effects, { sourceId: null, target0: dino.instanceId, target1: foe.instanceId, mayPaid: true });
  check('paid: 3 damage', zone(t, foe.instanceId) !== 'battlefield' || foe.damage === 3, `${zone(t, foe.instanceId)} ${foe.damage}`);
}
{
  const t = base();
  const txt = 'You may behold a Dragon. If you do, create a Treasure token.';
  const treasures = () => t.P(0).deck.battlefield.filter(c => /Treasure/.test(definitionFor(t.game, c)?.name || '')).length;
  const r = run(t, txt, 'Sarkhan, Dragon Ascendant', { mayB203B: true });
  check('no Dragon: no Treasure', r.supported && treasures() === 0, String(treasures()));
  mk(t, 0, 'hand', cr('Wyrm', 'Dragon'));
  run(t, txt, 'Sarkhan, Dragon Ascendant', { mayB203B: false });
  check('declined: no Treasure', treasures() === 0);
  run(t, txt, 'Sarkhan, Dragon Ascendant', { mayB203B: true });
  check('Dragon in hand: Treasure', treasures() === 1, String(treasures()));
  const sark = mk(t, 0, 'battlefield', cr('Sarkhan, Dragon Ascendant', 'Human Druid', 2, 2));
  const s = run(t, 'Put a +1/+1 counter on Sarkhan. Until end of turn, Sarkhan becomes a Dragon in addition to his other types and gains flying.', 'Sarkhan, Dragon Ascendant', { sourceId: sark.instanceId });
  check('second trigger: counter and flying', s.supported && sark.counters['+1/+1'] === 1 && hasKeyword(sark, definitionFor(t.game, sark), 'flying', t.game));
}

section('Nissa, Majestic Genesis, Pir\'s Whim');
{
  const t = base(); for (let i = 0; i < 2; i++) mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  const small = mk(t, 0, 'graveyard', cr('Small', 'Rat', 1, 1, { cmc: 2 })), big = mk(t, 0, 'hand', cr('Big', 'Giant', 5, 5, { cmc: 5 }));
  const spell = mk(t, 0, 'hand', SC('Nissa test', 'Sorcery', 'You may put a creature card with mana value less than or equal to the number of lands you control onto the battlefield from your hand or graveyard with two +1/+1 counters on it.'));
  let offered = [];
  cast(t, 0, spell); drive(t, d => { offered = d.options.map(o => o.id); return d.options[0].id; });
  check('only creatures with low enough mana value offered', offered.includes(small.instanceId) && !offered.includes(big.instanceId), JSON.stringify(offered));
  const c = t.P(0).deck.battlefield.find(x => x.instanceId === small.instanceId);
  check('enters with two counters', c?.counters?.['+1/+1'] === 2, JSON.stringify(c?.counters));
}
{
  const t = base();
  const cmd = t.P(0).deck.commandZone[0]; const x = Number(definitionFor(t.game, cmd)?.manaValue ?? definitionFor(t.game, cmd)?.cmc);
  const cards = top(t, 0, [cr('Perm', 'Elf'), SC('Shock', 'Instant'), SC('Rock', 'Artifact'), ...Array.from({ length: Math.max(0, x) }, (_, i) => cr(`Deep${i}`, 'Elf'))]);
  const spell = mk(t, 0, 'hand', SC('Genesis test', 'Sorcery', 'Reveal the top X cards of your library, where X is the greatest mana value of a commander you own on the battlefield or in the command zone. You may put any number of permanent cards from among them onto the battlefield. Put the rest on the bottom of your library in a random order.'));
  let offered = [], max = 0;
  cast(t, 0, spell); drive(t, d => { offered = d.options.map(o => o.id); max = d.max; return [cards[0].instanceId]; });
  check(`X = commander mana value ${x}: permanents offered, not the instant`, x >= 3 && offered.includes(cards[0].instanceId) && offered.includes(cards[2].instanceId) && !offered.includes(cards[1].instanceId) && !offered.includes(cards[x]?.instanceId), JSON.stringify({ x, n: offered.length }));
  check('picked enters, the rest go to the bottom', zone(t, cards[0].instanceId) === 'battlefield' && zone(t, cards[2].instanceId) === 'remainingLibrary' && t.P(0).deck.remainingLibrary.slice(-(x - 1)).some(c => c.instanceId === cards[2].instanceId), JSON.stringify([zone(t, cards[0].instanceId), zone(t, cards[2].instanceId), x, t.P(0).deck.remainingLibrary.findIndex(c => c.instanceId === cards[2].instanceId), t.P(0).deck.remainingLibrary.length]));
}
{
  const t = base();
  const mine = mk(t, 0, 'battlefield', SC('MyRock', 'Artifact')), theirs = mk(t, 1, 'battlefield', SC('Aura', 'Enchantment'));
  const l0 = top(t, 0, [SC('Island', 'Basic Land — Island')])[0];
  const spell = mk(t, 0, 'hand', SC('Whim test', 'Sorcery', "For each player, choose friend or foe. Each friend searches their library for a land card, puts it onto the battlefield tapped, then shuffles. Each foe sacrifices an artifact or enchantment of their choice."));
  cast(t, 0, spell);
  drive(t, d => d.options.some(o => o.id === 'foe') ? (/you\?/.test(d.prompt) ? 'friend' : 'foe') : d.options[0].id);
  check('friend got a land tapped', t.P(0).deck.battlefield.some(c => c.tapped && /Land/.test(definitionFor(t.game, c).typeLine)));
  check('friend kept the artifact, foe lost theirs', zone(t, mine.instanceId) === 'battlefield' && zone(t, theirs.instanceId) === 'graveyard');
}

section('Iron Man and Solstice Revelations');
{
  const text = "Create a Treasure token, then you may sacrifice a noncreature artifact. If you do, search your library for an artifact card with mana value equal to 1 plus the sacrificed artifact's mana value, put it onto the battlefield tapped, then shuffle.";
  const t = base();
  const [two, one] = top(t, 0, [SC('Two', 'Artifact', '', { cmc: 2 }), SC('One', 'Artifact', '', { cmc: 1 })]);
  const spell = mk(t, 0, 'hand', SC('Iron test', 'Sorcery', text));
  const offered = [];
  cast(t, 0, spell);
  drive(t, d => { offered.push(d.options.map(o => o.label)); return d.options.find(o => o.label === 'Treasure')?.id || d.options[0].id; });
  check('the new Treasure can be sacrificed', offered[0]?.includes('Treasure'), JSON.stringify(offered));
  check('a mana value 1 artifact enters tapped', zone(t, one.instanceId) === 'battlefield' && locateCardInGame(t.game, one.instanceId).card.tapped && zone(t, two.instanceId) === 'remainingLibrary', JSON.stringify([offered, zone(t, one.instanceId), locateCardInGame(t.game, one.instanceId).card.tapped, zone(t, two.instanceId), t.game.log.slice(0, 6).map(e => e.text)]));
}
for (const [mountains, want] of [[0, 'hand'], [4, 'cast']]) {
  const t = base(); for (let i = 0; i < mountains; i++) mk(t, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain'));
  const [island, hit] = top(t, 0, [SC('Island', 'Basic Land — Island'), SC('Gem', 'Artifact', '', { cmc: 3 })]);
  const spell = mk(t, 0, 'hand', SC('Solstice test', 'Instant', "Exile cards from the top of your library until you exile a nonland card. You may cast that card without paying its mana cost if the spell's mana value is less than the number of Mountains you control. If you don't cast that card this way, put it into your hand."));
  let asked = false;
  cast(t, 0, spell); drive(t, d => { asked = true; return 'cast'; });
  check(`${mountains} Mountains: ${want}`, want === 'hand' ? !asked && zone(t, hit.instanceId) === 'hand' : asked && ['battlefield', 'stack'].includes(zone(t, hit.instanceId)), `${asked} ${zone(t, hit.instanceId)}`);
  check('the land stays exiled', zone(t, island.instanceId) === 'exile');
}

section('Soul Partition and Hot Pursuit');
{
  const t = base(); const theirs = mk(t, 1, 'battlefield', cr('Ox', 'Ox', 2, 2, { cost: '{G}' }));
  const r = run(t, 'Exile target nonland permanent. For as long as that card remains exiled, its owner may play it. A spell cast by an opponent this way costs {2} more to cast.', 'Soul Partition', { target0: theirs.instanceId });
  const c = locateCardInGame(t.game, theirs.instanceId).card;
  check('exiled with permission for its owner', r.supported && zone(t, c.instanceId) === 'exile' && c.playPermission.playerId === t.P(1).playerId);
  check('the opponent pays {2} more', costChanges(t.game, t.P(1), definitionFor(t.game, c), c).delta === 2);
  const mineC = mk(t, 0, 'battlefield', cr('Own', 'Elf'));
  run(t, 'Exile target nonland permanent. For as long as that card remains exiled, its owner may play it. A spell cast by an opponent this way costs {2} more to cast.', 'Soul Partition', { target0: mineC.instanceId });
  const m = locateCardInGame(t.game, mineC.instanceId).card;
  check('my own card costs nothing extra', costChanges(t.game, t.P(0), definitionFor(t.game, m), m).delta === 0);
}
{
  const t = base(); const foe = mk(t, 1, 'battlefield', cr('Ox', 'Ox'));
  const src = mk(t, 0, 'battlefield', SC('Hot Pursuit', 'Enchantment'));
  const r = run(t, 'Suspect target creature an opponent controls. As long as this enchantment remains on the battlefield, that creature is also goaded.', 'Hot Pursuit', { target0: foe.instanceId, sourceId: src.instanceId });
  check('suspected and goaded', r.supported && foe.suspected && goadersOf(t.game, foe, t.P(1).playerId).has(me(t)));
  const txt = 'If two or more players have lost the game, gain control of all goaded and/or suspected creatures until end of turn. Untap them. They gain haste until end of turn.';
  check('second trigger compiles', run(t, txt, 'Hot Pursuit').supported);
  check('nobody lost: no control change', (foe.controllerId || t.P(1).playerId) === t.P(1).playerId && t.P(1).deck.battlefield.includes(foe));
  moveCard(t.game, src.instanceId, 'graveyard');
  check('enchantment gone: not goaded', !goadersOf(t.game, foe, t.P(1).playerId).size);
}

done();
