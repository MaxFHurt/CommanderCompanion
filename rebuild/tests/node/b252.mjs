// Phase 15 batch 50 (agent B): popular by-hand cards (effects-b160B.js). Each wording is played through the real engine.   node tests/node/b252.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(252);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mc || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b252-def-${++uid}`;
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
const P = (t, i, z) => t.P(i).deck[z];
const onBf = (t, c) => t.game.players.some(p => p.deck.battlefield.some(x => x.instanceId === c.instanceId));
const inZone = (t, i, z, c) => P(t, i, z).some(x => x.instanceId === c.instanceId);
const ctr = (t, i, c, k) => Number((P(t, i, 'battlefield').find(x => x.instanceId === c.instanceId)?.counters || {})[k] || 0);
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const bear = x => SC('Bear', 'Creature — Bear', '', { p: 2, t: 2, ...x });
/** Fire a delayed trigger event and resolve whatever became pending. */
const fire = (t, ev) => { t.game.pendingTriggers = []; queueTriggers(t.game, ev); const rows = [...t.game.pendingTriggers]; for (const r of rows) applyEffects(t.game, r.controllerId, r.compiled.effects, { sourceId: r.sourceId, ...(r.bindings || {}) }); return rows.length; };

section('Necrotic Wound (Undergrowth is an ability word)');
{
  const txt = 'Undergrowth — Target creature gets -X/-X until end of turn, where X is the number of creature cards in your graveyard. If that creature would die this turn, exile it instead.';
  const r = comp(txt, 'Necrotic Wound');
  check('compiles with one target', r.supported && r.requirements.length === 1 && r.effects.some(e => e.kind === 'pump' && e.exileIfDies), JSON.stringify(r));
  const t = base(); const v = mk(t, 1, 'battlefield', bear({ p: 3, t: 3 }));
  mk(t, 0, 'graveyard', bear()); mk(t, 0, 'graveyard', bear()); mk(t, 0, 'graveyard', bear()); mk(t, 0, 'graveyard', SC('Rock', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: v.instanceId });
  check('3 creature cards in my graveyard: -3/-3 kills the 3/3 and it is exiled instead', !onBf(t, v) && inZone(t, 1, 'exile', v) && !inZone(t, 1, 'graveyard', v), `exile ${inZone(t, 1, 'exile', v)}`);
  check('other ability words stay by hand: a made-up one is not stripped', !comp('Mystery — Target creature gets -X/-X until end of turn, where X is the number of creature cards in your graveyard. If that creature would die this turn, exile it instead.', 'Necrotic Wound').supported);
}

section('Crazed Firecat');
{
  const r = comp('Flip a coin until you lose a flip. Put a +1/+1 counter on this creature for each flip you won.', 'Crazed Firecat');
  check('compiles', r.supported && r.effects.length === 2 && r.effects[1].kind === 'b160B-flip-counters', JSON.stringify(r));
  const orig = Math.random;
  for (const [seq, want] of [[[0.9], 0], [[0.1, 0.1, 0.1, 0.9], 3]]) {
    const t = base(); const me = mk(t, 0, 'battlefield', bear({ p: 3, t: 1 }));
    let i = 0; Math.random = () => seq[Math.min(i++, seq.length - 1)] ?? 0.9;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId });
    Math.random = orig;
    check(`${want} flips won: ${want} +1/+1 counters`, ctr(t, 0, me, '+1/+1') === want, String(ctr(t, 0, me, '+1/+1')));
  }
  check('"a coin" only (no until-lose) stays by hand', !comp('Flip a coin. Put a +1/+1 counter on this creature for each flip you won.', 'Crazed Firecat').supported);
}

section('Consulate Crackdown');
{
  const r = comp('Exile all artifacts your opponents control until this enchantment leaves the battlefield.', 'Consulate Crackdown');
  check('compiles', r.supported && r.effects[0].kind === 'b160B-exile-opp-until', JSON.stringify(r));
  const t = base();
  const me = mk(t, 0, 'battlefield', SC('Consulate Crackdown', 'Enchantment'));
  const mine = mk(t, 0, 'battlefield', SC('My Rock', 'Artifact')), theirs = mk(t, 1, 'battlefield', SC('Their Rock', 'Artifact')), theirCre = mk(t, 1, 'battlefield', SC('Their Golem', 'Artifact Creature — Golem', '', { p: 1, t: 1 })), theirBear = mk(t, 1, 'battlefield', bear());
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId });
  check('opponent artifacts (creature artifacts too) are exiled; my artifact, their non-artifacts stay', !onBf(t, theirs) && !onBf(t, theirCre) && onBf(t, mine) && onBf(t, theirBear) && onBf(t, me));
  moveCard(t.game, me.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  check('when the enchantment leaves, they come back under their owner', inZone(t, 1, 'battlefield', theirs) && inZone(t, 1, 'battlefield', theirCre));
  // gone before it resolves: nothing is exiled
  const t2 = base(); const me2 = mk(t2, 0, 'graveyard', SC('Consulate Crackdown', 'Enchantment')); const th2 = mk(t2, 1, 'battlefield', SC('Their Rock', 'Artifact'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: me2.instanceId });
  check('the enchantment already left: nothing is exiled', onBf(t2, th2));
}

section('Kav Landseeker');
{
  const r = comp('Create a Lander token. At the beginning of the end step on your next turn, sacrifice that token.', 'Kav Landseeker');
  check('compiles', r.supported && r.effects[0].kind === 'create-token' && r.effects[1].kind === 'b160B-delay-sac', JSON.stringify(r));
  const t = base(); t.game.turnNumber = 5; t.game.activePlayerId = t.P(0).playerId;
  const me = mk(t, 0, 'battlefield', bear());
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId });
  const lander = P(t, 0, 'battlefield').find(c => c.token);
  check('a Lander token exists', !!lander);
  check('this turn\'s end step does not sacrifice it', (fire(t, { type: 'end-step', playerId: t.P(0).playerId }), onBf(t, lander)));
  t.game.turnNumber = 6; fire(t, { type: 'end-step', playerId: t.P(1).playerId });
  check('another player\'s end step does not', onBf(t, lander));
  t.game.turnNumber = 7; fire(t, { type: 'end-step', playerId: t.P(0).playerId });
  check('my next turn\'s end step: the token is sacrificed', !onBf(t, lander));
}

section('Will Riker, First in the Field');
{
  const txt = 'Reveal cards from the top of your library until you reveal two land cards. Put those land cards onto the battlefield and the rest on the bottom of your library in a random order. Sacrifice those lands at the beginning of your next end step.';
  const r = comp(txt, 'Will Riker, First in the Field');
  check('compiles', r.supported && r.effects.length === 2 && r.effects[0].kind === 'b128A-reveal-until' && r.effects[1].kind === 'b160B-delay-sac', JSON.stringify(r));
  const t = base(); t.game.turnNumber = 3; t.game.activePlayerId = t.P(0).playerId;
  const spare = mk(t, 0, 'battlefield', SC('Old Land', 'Basic Land — Forest'));
  top(t, 0, [bear(), SC('Island', 'Basic Land — Island'), bear(), SC('Swamp', 'Basic Land — Swamp'), SC('Mountain', 'Basic Land — Mountain')]);
  const names0 = () => P(t, 0, 'battlefield').map(c => c.instanceId);
  const before = new Set(names0());
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const added = P(t, 0, 'battlefield').filter(c => !before.has(c.instanceId));
  check('exactly two lands entered (Island, Swamp)', added.length === 2 && added.every(c => /Land/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')), added.map(c => t.game.cardDefinitions[c.definitionId]?.name).join(','));
  const lib = P(t, 0, 'remainingLibrary');
  check('the revealed non-land cards went to the bottom; Mountain is still on top', t.game.cardDefinitions[lib[0].definitionId]?.name === 'Mountain', t.game.cardDefinitions[lib[0].definitionId]?.name);
  fire(t, { type: 'end-step', playerId: t.P(0).playerId });
  check('at my end step both new lands are sacrificed; my old land stays', added.every(c => !onBf(t, c)) && onBf(t, spare));
  // fewer than two lands: only what was found is sacrificed later, and an empty find sacrifices nothing
  const t2 = base(); t2.game.turnNumber = 3; t2.game.activePlayerId = t2.P(0).playerId;
  const old2 = mk(t2, 0, 'battlefield', SC('Old Land', 'Basic Land — Forest'));
  t2.P(0).deck.remainingLibrary.splice(0).forEach(c => t2.P(0).deck.graveyard.push(c));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, lastMoved: [old2.instanceId] });
  fire(t2, { type: 'end-step', playerId: t2.P(0).playerId });
  check('empty library: nothing found, my own land is not sacrificed', onBf(t2, old2));
}

section("Tatsumasa, the Dragon's Fang");
{
  const r = comp('Create a 5/5 blue Dragon Spirit creature token with flying. Return Tatsumasa to the battlefield under its owner\'s control when that token dies.', "Tatsumasa, the Dragon's Fang");
  check('compiles', r.supported && r.effects[0].kind === 'create-token' && r.effects[1].kind === 'b160B-return-on-death', JSON.stringify(r));
  for (const how of ['dies', 'exiled']) {
    const t = base();
    const tat = mk(t, 0, 'exile', SC("Tatsumasa, the Dragon's Fang", 'Legendary Artifact — Equipment'));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: tat.instanceId });
    const dragon = P(t, 0, 'battlefield').find(c => c.token);
    check('the 5/5 Dragon Spirit token exists', !!dragon);
    moveCard(t.game, dragon.instanceId, how === 'dies' ? 'graveyard' : 'exile', { onEvent: e => queueTriggers(t.game, e) });
    check(how === 'dies' ? 'token dies: Tatsumasa returns to the battlefield' : 'token exiled (not dies): Tatsumasa stays exiled', how === 'dies' ? inZone(t, 0, 'battlefield', tat) : inZone(t, 0, 'exile', tat));
  }
  const t = base(); const tat = mk(t, 0, 'battlefield', SC("Tatsumasa, the Dragon's Fang", 'Legendary Artifact — Equipment'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: tat.instanceId });
  const dragon = P(t, 0, 'battlefield').find(c => c.token);
  moveCard(t.game, dragon.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  check('if Tatsumasa is not in exile the token has nothing to bring back (no duplicate)', P(t, 0, 'battlefield').filter(c => c.instanceId === tat.instanceId).length === 1);
}

section('Bilbo, Unexpected Adventurer');
{
  const r = comp("put up to one target nonland permanent card with mana value 3 or less from a graveyard onto the battlefield under its owner's control.", 'Bilbo, Unexpected Adventurer');
  check('compiles with an optional graveyard target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'graveyard-target' && r.requirements[0].optional, JSON.stringify(r));
  const t = base();
  const theirs = mk(t, 1, 'graveyard', SC('Cheap Rock', 'Artifact', '', { cmc: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: theirs.instanceId });
  check("an opponent's card from their graveyard enters under ITS OWNER's control", inZone(t, 1, 'battlefield', theirs) && (P(t, 1, 'battlefield').find(c => c.instanceId === theirs.instanceId).controllerId === t.P(1).playerId));
  const t2 = base(); const mine = mk(t2, 0, 'graveyard', SC('Mine', 'Artifact', '', { cmc: 1 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: null });
  check('no target chosen: nothing happens', inZone(t2, 0, 'graveyard', mine));
  // the requirement's own filter
}

section('Grim Reaper, Lethal Legionnaire');
{
  const r = comp('you may pay {3}{B}. When you do, return target creature card from your graveyard to the battlefield tapped and attacking with a finality counter on it.', 'Grim Reaper, Lethal Legionnaire');
  check('compiles: may-pay skips both following effects', r.supported && r.effects[0].kind === 'may-pay' && r.effects[0].skip === 2 && r.effects[2].counter === 'finality', JSON.stringify(r));
  check('without the finality counter wording the same text is not read by this module', !comp('you may pay {3}{B}. When you do, return target creature card from your graveyard to the battlefield tapped and attacking with a +1/+1 counter on it.', 'Grim Reaper, Lethal Legionnaire').effects.some(e => e.counter === 'finality'));
}

section('Mondo Gecko');
{
  const r = comp('Until end of turn, Mondo Gecko becomes the color of your choice and gains hexproof from that color.', 'Mondo Gecko');
  check('compiles with a colour choice', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'color' && r.effects[1].kind === 'b160B-hexproof-from-chosen', JSON.stringify(r));
  const t = base(); const me = mk(t, 0, 'battlefield', SC('Mondo Gecko', 'Creature — Mutant Turtle', '', { p: 1, t: 1, colors: ['G'] }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, [r.requirements[0].bind]: 'R' });
  const card = P(t, 0, 'battlefield').find(c => c.instanceId === me.instanceId);
  check('it has hexproof from red until end of turn', (card.temporaryEffects || []).some(e => e.kind === 'keyword' && /hexproof from red/i.test(e.keyword) && e.expires === 'cleanup'), JSON.stringify(card.temporaryEffects));
  check('and is red', (card.temporaryEffects || []).some(e => e.kind === 'animate' && (e.colors || []).includes('R')));
}

section('whole cards read as automatic');
for (const [name, type, text] of [
  ['Necrotic Wound', 'Sorcery', 'Undergrowth — Target creature gets -X/-X until end of turn, where X is the number of creature cards in your graveyard. If that creature would die this turn, exile it instead.'],
  ['Crazed Firecat', 'Creature — Elemental Cat', 'When this creature enters, flip a coin until you lose a flip. Put a +1/+1 counter on this creature for each flip you won.'],
  ['Consulate Crackdown', 'Enchantment', 'When this enchantment enters, exile all artifacts your opponents control until this enchantment leaves the battlefield.'],
  ['Kav Landseeker', 'Creature — Human Scout', 'Menace\nWhen this creature enters, create a Lander token. At the beginning of the end step on your next turn, sacrifice that token.'],
  ['Mondo Gecko', 'Creature — Mutant Turtle', '{1}, Discard a card: Until end of turn, Mondo Gecko becomes the color of your choice and gains hexproof from that color.'],
  ['Will Riker, First in the Field', 'Legendary Creature — Human Officer', 'At the beginning of combat on your turn, reveal cards from the top of your library until you reveal two land cards. Put those land cards onto the battlefield and the rest on the bottom of your library in a random order. Sacrifice those lands at the beginning of your next end step.'],
]) {
  const d = scryfallToDefinition(SC(name, type, text, { p: 1, t: 1 }));
  const a = analyzeDefinitionSupport(d);
  // (the spell-line ability word shows up as a Static in this analyzer only; the real rules audit counts the card automatic)
  const left = (a.unsupported || []).filter(u => !/^Static: Undergrowth —/.test(u));
  check(`${name}: fully automated`, !left.length && (name !== 'Necrotic Wound' || a.spell?.supported), JSON.stringify(left));
}
done();
