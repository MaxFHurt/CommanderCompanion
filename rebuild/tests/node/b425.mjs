// Card rules batch 107 (agent C): Harm's Way, Refraction Trap, Personal Incarnation, Siege of Towers, Muse Vessel,
// Arcum's Weathervane, Halfdane, Ertai's Familiar, Winter's Night, Barbarian Guides, Giant Slug.   node tests/node/b425.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, preventDamage, exiledWith } from '../../src/engine/effects.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castModes } from '../../src/game/casting.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { manaExtras } from '../../src/engine/mana-extras.js';
import { phaseB217C, snowTapB217C, gatherB217C, noPhaseOutB217C } from '../../src/engine/effects-b217C.js';
import { landwalkReasonB177C } from '../../src/engine/effects-b177C.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b425-def-${++uid}`;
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
const apply = (t, r, bindings = {}, i = 0) => applyEffects(t.game, t.P(i).playerId, r.effects, { sourceId: null, ...bindings });
const P = (t, i) => t.P(i).playerId;
const creature = (t, i, p = 2, q = 2, x = {}) => mk(t, i, 'battlefield', SC(x.name || `Bear ${++uid}`, x.type || 'Creature — Bear', x.text || '', { p: String(p), t: String(q), colors: x.colors }));

section('Harm\'s Way / Refraction Trap');
{
  const r = comp("The next 2 damage that a source of your choice would deal to you and/or permanents you control this turn is dealt to any target instead.", "Harm's Way");
  check('supported, asks a target and a source', r.supported && r.requirements.map(q => q.kind).join() === 'target,b110-pick-source', JSON.stringify(r.requirements));
  const t = base(); const mine = creature(t, 0, 2, 5), foe = creature(t, 1, 3, 3), other = creature(t, 1, 3, 3);
  apply(t, r, { [r.requirements[0].bind]: P(t, 1), srcB217C: foe.instanceId });
  const life = () => t.P(1).life; const l0 = life();
  check('another source is not redirected', preventDamage(t.game, mine.instanceId, 1, other.instanceId) === 1 && life() === l0);
  check('an opponent\'s permanent is not covered', preventDamage(t.game, other.instanceId, 1, foe.instanceId) === 1 && life() === l0);
  check('my creature: 1 redirected', preventDamage(t.game, mine.instanceId, 1, foe.instanceId) === 0 && life() === l0 - 1, `${l0} ${life()}`);
  check('me: only the 1 left of 2', preventDamage(t.game, P(t, 0), 3, foe.instanceId) === 2 && life() === l0 - 2, `${l0} ${life()}`);
}
{
  const txt = 'Prevent the next 3 damage that a source of your choice would deal to you and/or permanents you control this turn. If damage is prevented this way, Refraction Trap deals that much damage to any target.';
  const r = comp(txt, 'Refraction Trap');
  check('Trap supported', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const foe = creature(t, 1, 3, 3), trap = mk(t, 0, 'graveyard', SC('Refraction Trap', 'Instant — Trap', txt));
  apply(t, r, { [r.requirements[0].bind]: P(t, 1), srcB217C: foe.instanceId, sourceId: trap.instanceId });
  const l0 = t.P(1).life, m0 = t.P(0).life;
  check('prevents 3 of 4 and deals 3', preventDamage(t.game, P(t, 0), 4, foe.instanceId) === 1 && t.P(1).life === l0 - 3 && t.P(0).life === m0, `${l0} ${t.P(1).life}`);
  const t2 = base();
  const card = mk(t2, 0, 'hand', { ...SC('Refraction Trap', 'Instant — Trap', "If an opponent cast a red instant or sorcery spell this turn, you may pay {W} rather than pay this spell's mana cost.\n" + txt), mana_cost: '{3}{W}' });
  const alt = () => castModes(t2.game, t2.P(0), card, definitionFor(t2.game, card)).some(m => m.id === 'alt-cost');
  check('no red spell: no trap cost', !alt());
  t2.P(1).counters = { castThisTurn: [{ typeLine: 'Sorcery', colors: ['R'] }] };
  check('an opponent cast a red sorcery: trap cost offered', alt());
}

section('Personal Incarnation');
{
  const r = comp("The next 1 damage that would be dealt to this creature this turn is dealt to its owner instead. Only this creature's owner may activate this ability.", 'Personal Incarnation');
  const t = base(); const inc = creature(t, 0, 6, 6, { name: 'Personal Incarnation' }), foe = creature(t, 1);
  apply(t, r, { sourceId: inc.instanceId });
  const l0 = t.P(0).life;
  check('1 of 3 damage goes to the owner', r.supported && preventDamage(t.game, inc.instanceId, 3, foe.instanceId) === 2 && t.P(0).life === l0 - 1, `${l0} ${t.P(0).life}`);
  const d = comp('Its owner loses half their life, rounded up.', 'Personal Incarnation');
  const dead = mk(t, 1, 'graveyard', SC('Personal Incarnation', 'Creature — Avatar Incarnation', '', { p: '6', t: '6' }));
  t.P(1).life = 15; const mine = t.P(0).life; apply(t, d, { sourceId: dead.instanceId });
  check('dies: the owner loses 8 of 15', d.supported && t.P(1).life === 7 && t.P(0).life === mine, `${t.P(1).life}`);
}

section('Siege of Towers');
{
  const r = comp("Target Mountain becomes a 3/1 creature. It's still a land.", 'Siege of Towers');
  const t = base(); const m = mk(t, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain')), f = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  const ids = candidatesFor(t.game, r.requirements[0], t.P(0)).map(o => o.id);
  check('offers the Mountain, not the Forest', r.supported && ids.includes(m.instanceId) && !ids.includes(f.instanceId), JSON.stringify(ids));
  apply(t, r, { [r.requirements[0].bind]: m.instanceId });
  const d = definitionFor(t.game, m);
  check('3/1 creature land', /Creature/.test(d.typeLine) && /Land/.test(d.typeLine) && effectivePower(m, d, t.game) === 3 && effectiveToughness(m, d, t.game) === 1);
}

section('Muse Vessel');
{
  const t = base(); const vessel = mk(t, 0, 'battlefield', SC('Muse Vessel', 'Artifact'));
  const theirs = mk(t, 1, 'hand', SC('Shock', 'Instant', 'Shock deals 2 damage to any target.'));
  const ex = comp('Target player exiles a card from their hand.', 'Muse Vessel');
  const pick = ex.requirements.find(q => q.kind === 'b110-own-pick');
  apply(t, ex, { sourceId: vessel.instanceId, player0: P(t, 1), [pick.bind]: [theirs.instanceId] });
  check('the exiled card is remembered', exiledWith(t.game, vessel.instanceId).some(c => c.instanceId === theirs.instanceId));
  const r = comp('Choose a card exiled with this artifact. You may play that card this turn.', 'Muse Vessel');
  const opts = candidatesFor(t.game, { ...r.requirements[0], sourceId: vessel.instanceId }, t.P(0), vessel).map(o => o.id);
  check('offers that card', r.supported && opts.includes(theirs.instanceId), JSON.stringify(opts));
  apply(t, r, { sourceId: vessel.instanceId, museB217C: theirs.instanceId });
  const mine = t.P(0).deck.exile.find(c => c.instanceId === theirs.instanceId);
  check('I may play it this turn', mine?.playPermission?.playerId === P(t, 0) && mine.playPermission.until === 'turn', JSON.stringify(mine?.playPermission));
}

section('Arcum\'s Weathervane / Winter\'s Night');
{
  const off = comp('Target snow land is no longer snow.', "Arcum's Weathervane"), on = comp('Target nonsnow basic land becomes snow.', "Arcum's Weathervane");
  const t = base(); const snow = mk(t, 0, 'battlefield', SC('Snow-Covered Forest', 'Basic Snow Land — Forest')), plain = mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island'));
  apply(t, off, { [off.requirements[0].bind]: snow.instanceId });
  check('no longer snow', off.supported && !/Snow/.test(definitionFor(t.game, snow).typeLine) && /Forest/.test(definitionFor(t.game, snow).typeLine), definitionFor(t.game, snow).typeLine);
  apply(t, on, { [on.requirements[0].bind]: plain.instanceId });
  check('becomes snow', on.supported && /Snow/.test(definitionFor(t.game, plain).typeLine), definitionFor(t.game, plain).typeLine);
  snowTapB217C(t.game, plain);
  check('without Winter\'s Night nothing is locked', !plain.temporaryEffects.some(e => e.kind === 'skip-next-untap'));
  mk(t, 1, 'battlefield', SC("Winter's Night", 'World Enchantment', "Whenever a player taps a snow land for mana, that player adds one mana of any type that land produced. That land doesn't untap during its controller's next untap step."));
  check('a snow land makes one more', manaExtras(t.game, plain, 'U', 1).amount === 2);
  check('a land no longer snow does not', manaExtras(t.game, snow, 'G', 1).amount === 1);
  snowTapB217C(t.game, plain); snowTapB217C(t.game, snow);
  check('only the snow land stays tapped next untap step', plain.temporaryEffects.filter(e => e.kind === 'skip-next-untap').length === 1 && !(snow.temporaryEffects || []).some(e => e.kind === 'skip-next-untap'));
}

section('Halfdane / Ertai\'s Familiar');
{
  const txt = "Halfdane's base power and toughness become equal to the power and toughness of target creature other than Halfdane until the end of your next upkeep.";
  const r = comp(txt, 'Halfdane');
  const t = base(); const h = creature(t, 0, 3, 3, { name: 'Halfdane' }), big = creature(t, 1, 6, 4);
  apply(t, r, { sourceId: h.instanceId, [r.requirements[0].bind]: big.instanceId });
  const pt = () => { const d = definitionFor(t.game, h); return `${effectivePower(h, d, t.game)}/${effectiveToughness(h, d, t.game)}`; };
  check('takes 6/4', r.supported && pt() === '6/4', pt());
  t.game.activePlayerId = P(t, 0);
  phaseB217C(t.game, 'upkeep', 'draw');
  check('the upkeep it was set in does not end it', pt() === '6/4');
  t.game.turnNumber += 2; phaseB217C(t.game, 'untap', 'upkeep');
  check('still there during the next upkeep', pt() === '6/4');
  phaseB217C(t.game, 'upkeep', 'draw');
  check('ends with my next upkeep', pt() === '3/3', pt());
  const f = comp("Until your next upkeep, this creature can't phase out.", "Ertai's Familiar"), fam = creature(t, 0, 2, 2, { text: 'Phasing' });
  apply(t, f, { sourceId: fam.instanceId });
  check('cannot phase out', f.supported && noPhaseOutB217C(fam));
  apply(t, comp('All creatures you control phase out.'), {});
  check('a phase-out effect leaves it', t.P(0).deck.battlefield.includes(fam));
  t.game.turnNumber += 2; phaseB217C(t.game, 'untap', 'upkeep');
  check('over at my next upkeep', !noPhaseOutB217C(fam));
}

section('Barbarian Guides / Giant Slug');
{
  const r = comp("Choose a land type. Target creature you control gains snow landwalk of the chosen type until end of turn. Return that creature to its owner's hand at the beginning of the next end step.", 'Barbarian Guides');
  const t = base(); const a = creature(t, 0), blocker = creature(t, 1);
  mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  apply(t, r, { [r.requirements[0].bind]: a.instanceId, walkB217C: 'Swamp' });
  check('supported', r.supported && r.effects.some(e => e.kind === 'delay'), JSON.stringify(r.effects));
  check('a plain Swamp does not let it through', !landwalkReasonB177C(t.game, a, blocker));
  mk(t, 1, 'battlefield', SC('Snow-Covered Swamp', 'Basic Snow Land — Swamp'));
  check('a snow Swamp does', !!landwalkReasonB177C(t.game, a, blocker));
  const s = comp('At the beginning of your next upkeep, choose a basic land type. This creature gains landwalk of the chosen type until the end of that turn.', 'Giant Slug');
  const slug = creature(t, 0, 1, 1), bindings = { sourceId: slug.instanceId };
  const inner = s.effects[0].effects;
  gatherB217C(t.game, { effects: inner }, t.P(0), bindings, () => 'Swamp');
  applyEffects(t.game, P(t, 0), inner, bindings);
  check('delayed to upkeep, then swampwalk', s.supported && s.effects[0].kind === 'delay' && s.effects[0].when.event === 'upkeep' && !!landwalkReasonB177C(t.game, slug, blocker));
}
done();
