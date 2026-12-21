// Phase 14 batch 62 (agent C): attacking <creature type> grants, Syphon Soul, Hunted Wumpus, Rosheen.
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { cardHasKeyword } from '../../src/engine/combat.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b289-def-${++uid}`;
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
const bf = (t, i = 0) => t.P(i).deck.battlefield, gy = (t, i = 0) => t.P(i).deck.graveyard, hand = (t, i = 0) => t.P(i).deck.hand, lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const CRE = (name, p = 2, tt = 2, x = {}) => SC(name, 'Creature — Bear', '', { p, t: tt, ...x });
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const r = analyzeDefinitionSupport(/Instant|Sorcery/i.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d); const spell = /Instant|Sorcery/i.test(type); return !r.unsupported.filter(u => !(spell && u.startsWith('Static: ')) && !/^Static: (?:Enchant |Plainswalk|Morph )/.test(u)).length; };
const gather = (t, r, b, answer, who = 0, source = null) => { const seen = []; gatherRequirements(t.game, { player: t.P(who), sourceName: 'Test Card', cancellable: false, source }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d, seen.length - 1); }); return seen; };
const topLib = (t, i, cards) => { const l = lib(t, i); for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); } };

section('Gnarlroot Trapper / Accursed Horde: "target attacking <type> you control gains …"');
{
  const GT = 'Target attacking Elf you control gains deathtouch until end of turn.';
  const r = comp(GT, 'Gnarlroot Trapper');
  check('supported, one keyword grant, scoped to Elf attackers you control', r.supported && r.effects.length === 1 && r.effects[0].keyword === 'deathtouch' && /elf creature you control attacking/.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  check('"blocking" stays by hand', !comp('Target blocking Wall you control gains deathtouch until end of turn.').supported);
  check('a non-creature word stays by hand', !comp('Target attacking Equipment you control gains deathtouch until end of turn.').supported);
  const t = base();
  const elfA = mk(t, 0, 'battlefield', SC('Elf A', 'Creature — Elf', '', { p: 1, t: 1 })), elfIdle = mk(t, 0, 'battlefield', SC('Elf Idle', 'Creature — Elf', '', { p: 1, t: 1 }));
  const bearA = mk(t, 0, 'battlefield', CRE('Bear A')), elfOpp = mk(t, 1, 'battlefield', SC('Elf Opp', 'Creature — Elf', '', { p: 1, t: 1 }));
  t.game.combatState = { attackers: [{ instanceId: elfA.instanceId }, { instanceId: bearA.instanceId }, { instanceId: elfOpp.instanceId }] };
  const b = { sourceId: 'x' };
  const seen = gather(t, r, b, d => d.options?.find(o => JSON.stringify(o).includes('Elf A'))?.id ?? null);
  const names = (seen[0]?.options || []).map(o => JSON.stringify(o));
  check('only my attacking Elf is offered', names.length === 1 && names[0].includes('Elf A'), names.join(' / '));
  apply(t, r, b);
  check('the chosen Elf gains deathtouch', cardHasKeyword(elfA, definitionFor(t.game, elfA), 'Deathtouch', t.game));
  check('the other Elf does not', !cardHasKeyword(elfIdle, definitionFor(t.game, elfIdle), 'Deathtouch', t.game));
  // no target without an attacking Elf
  t.game.combatState = { attackers: [{ instanceId: bearA.instanceId }] };
  let threw = false; try { gather(t, r, { sourceId: 'x' }, () => null); } catch (e) { threw = /NoLegalChoice|No legal choice/.test(String(e?.name) + String(e?.message)); }
  check('no attacking Elf: no legal target', threw);
  const AH = comp('Target attacking Zombie gains indestructible until end of turn.');
  check('Accursed Horde wording (no "you control") is read', AH.supported && /zombie creature attacking/.test(AH.requirements[0].scope), JSON.stringify(AH.requirements));
  const DF = comp('Target attacking Pirate you control gets +1/+1 and gains deathtouch until end of turn.');
  check('pump plus keyword still reads', DF.supported && DF.effects.length === 2);
}

section('Syphon Soul: damage to each other player');
{
  const r = comp('Syphon Soul deals 2 damage to each other player.', 'Syphon Soul');
  check('supported', r.supported);
  const t = base(3); const l = [0, 1, 2].map(i => t.P(i).life);
  apply(t, r);
  check('both others lose 2, I lose nothing', t.P(0).life === l[0] && t.P(1).life === l[1] - 2 && t.P(2).life === l[2] - 2, [0, 1, 2].map(i => t.P(i).life).join(','));
  check('a different source name stays by hand', !comp('Some Other deals 2 damage to each other player.', 'Syphon Soul').supported);
}

section('Hunted Wumpus: each other player may put a creature card from hand onto the battlefield');
{
  const HW = 'Each other player may put a creature card from their hand onto the battlefield.';
  check('the card is automatic', auto('Hunted Wumpus', 'Creature — Beast', 'When this creature enters, ' + HW.charAt(0).toLowerCase() + HW.slice(1), { p: 6, t: 6, cost: '{3}{G}' }));
  const r = comp(HW, 'Hunted Wumpus');
  const t = base(3);
  const mine = mk(t, 0, 'hand', CRE('My Bear')), c1 = mk(t, 1, 'hand', CRE('P1 Bear')), s1 = mk(t, 1, 'hand', SC('P1 Bolt', 'Instant')), c2 = mk(t, 2, 'hand', CRE('P2 Bear'));
  const asked = []; const b = { sourceId: 'x' };
  gather(t, r, b, d => { asked.push(d.playerId); return d.options?.find(o => JSON.stringify(o).includes('Bear'))?.id ?? null; });
  check('the controller is not asked; the others are, in turn order', JSON.stringify(asked) === JSON.stringify([t.P(1).playerId, t.P(2).playerId]), JSON.stringify(asked));
  apply(t, r, b);
  check('their Bears enter under their own control', bf(t, 1).includes(c1) && bf(t, 2).includes(c2));
  check('my hand card does not enter; their non-creature stays', hand(t, 0).includes(mine) && !bf(t, 0).includes(mine) && hand(t, 1).includes(s1));
  const b2 = { sourceId: 'x' }, t2 = base(2); mk(t2, 0, 'hand', CRE('Mine')); const o = mk(t2, 1, 'hand', CRE('Theirs'));
  gather(t2, r, b2, () => null); apply(t2, r, b2);
  check('"none" puts nothing onto the battlefield', bf(t2, 1).length === 0 && hand(t2, 1).includes(o));
  const r2 = comp('Each other player may put an artifact or enchantment card onto the battlefield from their hand.', 'Wumpus 2');
  check('"an artifact or enchantment card onto the battlefield from their hand" is read', r2.supported && JSON.stringify(r2.effects[0].types) === '["artifact","enchantment"]', JSON.stringify(r2.effects));
}

section('Rosheen, Roaring Prophet: mill, then may put a card with {X} in its mana cost into hand');
{
  const r = comp('Mill six cards. You may put a card with {X} in its mana cost from among them into your hand.', 'Rosheen');
  check('supported as a dig with the {X} filter', r.supported && r.effects[0].kind === 'dig' && /\{X\}/.test(r.effects[0].picks[0].filter), JSON.stringify(r.effects));
  const t = base();
  topLib(t, 0, [SC('Plain', 'Sorcery', '', { cost: '{1}{R}' }), SC('Xspell', 'Sorcery', '', { cost: '{X}{R}' }), SC('Bear', 'Creature — Bear', '', { p: 2, t: 2, cost: '{1}{G}' }), SC('Hydra', 'Creature — Hydra', '', { p: 0, t: 0, cost: '{X}{G}{G}' })]);
  const h0 = hand(t).length, b = { sourceId: 'x' };
  const seen = gather(t, r, b, d => d.options?.find(o => JSON.stringify(o).includes('Xspell'))?.id ?? null);

  const offered = (seen[0]?.options || seen[0]?.cards || []).filter(o => !o.disabled).map(o => JSON.stringify(o));
  check('only the {X} cards are offered', offered.length >= 1 && offered.every(s => /Xspell|Hydra/.test(s)) && offered.some(s => /Xspell/.test(s)) && !offered.some(s => /Plain|Bear/.test(s)), offered.join(' / '));
  apply(t, r, b);
  check('the chosen card is in hand, the rest milled', hand(t).length === h0 + 1 && hand(t).some(c => definitionFor(t.game, c)?.name === 'Xspell') && gy(t).length === 5, `hand ${hand(t).length - h0} gy ${gy(t).length}`);
  check('"a card with X" with a different amount/zone stays by hand', !comp('Mill six cards. You may put a card with {X} in its mana cost from among them onto the battlefield.').supported);
}

done();
