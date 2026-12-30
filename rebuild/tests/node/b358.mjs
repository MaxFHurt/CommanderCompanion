// Phase 14 batch 84, part C: each wording played through the real engine.   node tests/node/b358.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { abilityRows } from '../../src/game/legal.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b358-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
const creature = (t, i, name, p = 2, q = 2, text = '', type = 'Creature — Bear') => mk(t, i, 'battlefield', SC(name, type, text, { p, t: q }));
function base() {
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const on = (t, i, id) => t.P(i).deck.battlefield.some(c => c.instanceId === id);
const zone = (t, i, z, id) => t.P(i).deck[z].some(c => c.instanceId === id);
/** Compile, gather the choices (answer(key, decision) picks) and apply. */
function play(t, text, { name = 'Test Card', answer = () => null, source = null, bindings = {} } = {}) {
  const r = comp(text, name);
  check(`supported: ${text.slice(0, 70)}`, r.supported, JSON.stringify(r.unsupported));
  const b = { sourceId: source?.instanceId || null, ...bindings }, asked = [];
  gatherRequirements(t.game, { player: t.P(0), sourceName: name, source: source ? { ...source } : null }, r.requirements || [], b, (key, build) => { const d = build(); asked.push(d); return answer(key, d); }, 'req');
  const notes = applyEffects(t.game, t.P(0).playerId, r.effects, b);
  return { r, b, asked, notes };
}
const pick = (d, id) => (d.kind === 'choose-many' ? [id] : id);

section('Officious Interrogation: investigate once per creature the chosen players control');
{
  const t = base(); creature(t, 1, 'A'); creature(t, 1, 'B'); creature(t, 2, 'C'); creature(t, 0, 'Mine');
  play(t, 'Choose any number of target players. Investigate X times, where X is the total number of creatures those players control.', { answer: () => [t.P(1).playerId] });
  const clues = t.P(0).deck.battlefield.filter(c => definitionFor(t.game, c).name === 'Clue').length;
  check('two Clues for the two creatures of the chosen player', clues === 2, `${clues}`);
}

section('Zoyowa Lava-Tongue: each opponent chooses; only those who did neither take damage');
{
  const t = base(); const perm = creature(t, 1, 'A'); const l1 = t.P(1).life, l2 = t.P(2).life;
  play(t, "Each opponent may discard a card or sacrifice a permanent of their choice. Zoyowa Lava-Tongue deals 3 damage to each opponent who didn't.", { name: 'Zoyowa Lava-Tongue',
    answer: (key, d) => (d.playerId === t.P(1).playerId ? (key.includes(':mode:') ? 'sacrifice' : perm.instanceId) : 'none') });
  check('the sacrificer keeps their life', t.P(1).life === l1 && !on(t, 1, perm.instanceId), `${t.P(1).life}`);
  check('the other opponent takes 3', t.P(2).life === l2 - 3, `${l2} -> ${t.P(2).life}`);
  const iv = comp("If you descended this turn, each opponent may discard a card or sacrifice a permanent of their choice. Zoyowa Lava-Tongue deals 3 damage to each opponent who didn't.", 'Zoyowa Lava-Tongue');
  check('the intervening if is kept', iv.supported && iv.effects[0].kind === 'condition');
}

section('Osseous Sticktwister: damage equal to its power; a land is not enough');
{
  const t = base(); const src = creature(t, 0, 'Osseous Sticktwister', 3, 2); mk(t, 1, 'battlefield', SC('Land', 'Land'));
  const card = mk(t, 2, 'hand', SC('Spare', 'Instant')); const l1 = t.P(1).life, l2 = t.P(2).life;
  const { asked } = play(t, "Each opponent may sacrifice a nonland permanent of their choice or discard a card. Then this creature deals damage equal to its power to each opponent who didn't sacrifice a permanent or discard a card this way.", { name: 'Osseous Sticktwister', source: src,
    answer: key => (key.includes(':mode:') ? 'discard' : card.instanceId) });
  check('an opponent with only a land and no cards is not asked and takes 3', t.P(1).life === l1 - 3 && !asked.some(d => d.playerId === t.P(1).playerId), `${t.P(1).life}`);
  check('the one who discarded is spared', t.P(2).life === l2 && zone(t, 2, 'graveyard', card.instanceId));
}

section('Belbe: the active player gets {C}{C} for each of your opponents who lost life');
{
  const t = base(); const txt = 'The active player adds {C}{C} for each of your opponents who lost life this turn.';
  const active = () => t.game.players.find(p => p.playerId === t.game.activePlayerId);
  const before = Number(active().mana.available.C || 0);
  play(t, txt);
  check('nobody lost life: no mana', Number(active().mana.available.C || 0) === before);
  applyEffects(t.game, t.P(0).playerId, comp('Each opponent loses 1 life.').effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e) });
  play(t, txt);
  check('two opponents lost life: four mana', Number(active().mana.available.C || 0) === before + 4, `${before} -> ${active().mana.available.C}`);
}

section('Detention Sphere: the target and everything with its name');
{
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Detention Sphere', 'Enchantment'));
  const a = creature(t, 1, 'Twin'), b = creature(t, 2, 'Twin'), other = creature(t, 1, 'Other'), sphere2 = mk(t, 1, 'battlefield', SC('Detention Sphere', 'Enchantment'));
  const txt = 'You may exile target nonland permanent not named Detention Sphere and all other permanents with the same name as that permanent.';
  const { asked } = play(t, txt, { name: 'Detention Sphere', source: src, answer: () => [a.instanceId] });
  check('another Detention Sphere cannot be targeted', asked.length && !asked[0].options.some(o => o.id === sphere2.instanceId || o.id === src.instanceId));
  check('both Twins are exiled, the other stays', zone(t, 1, 'exile', a.instanceId) && zone(t, 2, 'exile', b.instanceId) && on(t, 1, other.instanceId));
  check('the Sphere remembers them (its leaves trigger returns them)', (src.linkedExile || []).length === 2, JSON.stringify(src.linkedExile));
  const t2 = base(); const s2 = mk(t2, 0, 'battlefield', SC('Detention Sphere', 'Enchantment')); const c = creature(t2, 1, 'Twin');
  play(t2, txt, { name: 'Detention Sphere', source: s2, answer: () => [] });
  check('choosing none exiles nothing', on(t2, 1, c.instanceId));
}

section('What Must Be Done: the two counters only on a creature');
{
  const txt = "Return target historic permanent card from your graveyard to the battlefield. It enters with two additional +1/+1 counters on it if it's a creature.";
  const t = base(); const g = mk(t, 0, 'graveyard', SC('Legend', 'Legendary Creature — Human', '', { p: 1, t: 1 }));
  play(t, txt, { answer: (k, d) => pick(d, g.instanceId) });
  const back = t.P(0).deck.battlefield.find(c => c.instanceId === g.instanceId);
  check('the creature returns with two counters', back?.counters?.['+1/+1'] === 2, JSON.stringify(back?.counters));
  const t2 = base(); const art = mk(t2, 0, 'graveyard', SC('Relic', 'Artifact'));
  play(t2, txt, { answer: (k, d) => pick(d, art.instanceId) });
  const back2 = t2.P(0).deck.battlefield.find(c => c.instanceId === art.instanceId);
  check('an artifact returns without counters', !!back2 && !back2.counters?.['+1/+1']);
}

section('Floodpits Drowner: both shuffled; only a stunned creature can be targeted');
{
  const txt = "Shuffle this creature and target creature with a stun counter on it into their owners' libraries.";
  const t = base(); const src = creature(t, 0, 'Floodpits Drowner'); const a = creature(t, 1, 'Stunned'); a.counters = { stun: 1 }; const b = creature(t, 1, 'Free'); b.counters = { '+1/+1': 1 };
  const { asked } = play(t, txt, { name: 'Floodpits Drowner', source: src, answer: () => [a.instanceId] });
  check('only the stunned creature is offered', asked[0].options.length === 1 && asked[0].options[0].id === a.instanceId);
  check('both are in their owners\u2019 libraries', zone(t, 0, 'remainingLibrary', src.instanceId) && zone(t, 1, 'remainingLibrary', a.instanceId) && on(t, 1, b.instanceId));
  const t2 = base(); const s2 = creature(t2, 0, 'Floodpits Drowner'); creature(t2, 1, 'Free');
  let threw = false;
  try { play(t2, txt, { name: 'Floodpits Drowner', source: s2 }); } catch { threw = true; }
  check('no stunned creature: cannot be activated', threw && on(t2, 0, s2.instanceId));
}

section('Backdraft Hellkite: instants and sorceries gain flashback');
{
  const t = base(); const i = mk(t, 0, 'graveyard', SC('Bolt', 'Instant', 'x', { cost: '{R}' })), c = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { cost: '{1}{G}', p: 2, t: 2 }));
  play(t, 'Each instant and sorcery card in your graveyard gains flashback until end of turn. The flashback cost is equal to its mana cost.');
  check('the instant has flashback for its cost', i.grantedFlashback?.cost === '{R}' && i.grantedFlashback.turn === t.game.turnNumber);
  check('the creature card does not', !c.grantedFlashback);
}

section('Frodo, Sauron\u2019s Bane');
{
  const t = base(); const f = mk(t, 0, 'battlefield', SC("Frodo, Sauron's Bane", 'Legendary Creature — Halfling Citizen', '', { p: 1, t: 2 }));
  const scout = 'If Frodo is a Citizen, it becomes a Halfling Scout with base power and toughness 2/3 and lifelink.';
  const rogue = 'If Frodo is a Scout, it becomes a Halfling Rogue with "Whenever this creature deals combat damage to a player, that player loses the game if the Ring has tempted you four or more times this game. Otherwise, the Ring tempts you."';
  const n = "Frodo, Sauron's Bane", def = () => definitionFor(t.game, f);
  play(t, rogue, { name: n, source: f });
  check('not a Scout yet: the Rogue ability does nothing', !/Rogue/.test(def().typeLine) && !(f.grantedText || []).length);
  play(t, scout, { name: n, source: f });
  check('becomes a Scout 2/3 with lifelink', /Scout/.test(def().typeLine) && !/Citizen/.test(def().typeLine) && effectivePower(f, def(), t.game) === 2 && effectiveToughness(f, def(), t.game) === 3 && cardHasKeyword(f, def(), 'lifelink', t.game), def().typeLine);
  play(t, rogue, { name: n, source: f });
  check('becomes a Rogue, keeps 2/3, gains the trigger', /Rogue/.test(def().typeLine) && !/Scout/.test(def().typeLine) && effectivePower(f, def(), t.game) === 2 && /loses the game/.test(def().oracleText), def().typeLine);
  const end = 'That player loses the game if the Ring has tempted you four or more times this game. Otherwise, the Ring tempts you.';
  play(t, end, { bindings: { eventPlayer: t.P(1).playerId } });
  check('tempted fewer than four times: the Ring tempts you, nobody loses', t.P(0).counters?.ringLevel === 1 && !t.P(1).eliminated);
  t.P(0).counters.ringLevel = 4;
  play(t, end, { bindings: { eventPlayer: t.P(1).playerId } });
  check('tempted four times: that player loses', !!t.P(1).counters?.lostGame && !t.P(0).counters?.lostGame, JSON.stringify(t.P(1).counters));
}

section('Beorn\u2019s Hospitality becomes a Bear as big as your lands');
{
  const t = base(); const e = mk(t, 0, 'battlefield', SC("Beorn's Hospitality", 'Enchantment'));
  for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', SC('Land', 'Land'));
  const txt = 'This enchantment becomes a Bear creature in addition to its other types and gains "This creature\'s power and toughness are each equal to the number of lands you control."';
  play(t, txt, { name: "Beorn's Hospitality", source: e });
  const d = definitionFor(t.game, e), lands = t.P(0).deck.battlefield.filter(c => /Land/.test(definitionFor(t.game, c).typeLine)).length;
  check('it is an enchantment creature Bear', /Creature/.test(d.typeLine) && /Enchantment/.test(d.typeLine) && /Bear/.test(d.typeLine), d.typeLine);
  check('its size is the number of lands', effectivePower(e, d, t.game) === lands && effectiveToughness(e, d, t.game) === lands, `${effectivePower(e, d, t.game)} vs ${lands}`);
}

section('Shiko and Narset: copy only a spell that targets a permanent or player');
{
  const txt = "Copy that spell if it targets a permanent or player, and you may choose new targets for the copy. If you don't copy a spell this way, draw a card.";
  const t = base(); const a = creature(t, 1, 'A');
  t.game.stack.push({ id: 's1', kind: 'spell', controllerId: t.P(0).playerId, label: 'Shock', effects: [], effectBindings: { target0: a.instanceId }, castReqs: [{ kind: 'target', bind: 'target0' }] });
  const h = t.P(0).deck.hand.length;
  play(t, txt, { bindings: { eventStackId: 's1' } });
  check('targets a creature: copied, no draw', t.game.stack.length === 2 && t.game.stack[1].retarget && t.P(0).deck.hand.length === h);
  t.game.stack = [{ id: 's2', kind: 'spell', controllerId: t.P(0).playerId, label: 'Opt', effects: [], effectBindings: {}, castReqs: [] }];
  play(t, txt, { bindings: { eventStackId: 's2' } });
  check('no targets: a card instead', t.game.stack.length === 1 && t.P(0).deck.hand.length === h + 1);
}

section('Breeches: sacrifice, then flip');
{
  const txt = "You may sacrifice an artifact. If you do, flip a coin. When you win the flip, copy that spell. You may choose new targets for the copy. When you lose the flip, Breeches deals damage equal to that spell's mana value to any target.";
  let wins = 0, losses = 0;
  for (let n = 0; n < 12; n++) {
    const t = base(); const src = creature(t, 0, 'Breeches'); const art = mk(t, 0, 'battlefield', SC('Relic', 'Artifact')); const l = t.P(1).life;
    t.game.stack.push({ id: 's1', kind: 'spell', controllerId: t.P(0).playerId, label: 'Spell', effects: [], effectBindings: {} });
    play(t, txt, { name: 'Breeches, the Blastmaker', source: src, bindings: { eventStackId: 's1', eventManaValue: 3 }, answer: (k, d) => (d.options.some(o => o.id === art.instanceId) ? art.instanceId : t.P(1).playerId) });
    check('the artifact is sacrificed', zone(t, 0, 'graveyard', art.instanceId));
    if (t.game.stack.length === 2) { wins++; check('won: no damage', t.P(1).life === l); } else { losses++; check('lost: damage equal to the mana value', t.P(1).life === l - 3, `${l} -> ${t.P(1).life}`); }
  }
  check('both flip results seen', wins > 0 && losses > 0, `${wins}/${losses}`);
  const t = base(); const art = mk(t, 0, 'battlefield', SC('Relic', 'Artifact')); const l = t.P(1).life;
  t.game.stack.push({ id: 's1', kind: 'spell', controllerId: t.P(0).playerId, label: 'Spell', effects: [], effectBindings: {} });
  play(t, txt, { name: 'Breeches, the Blastmaker', bindings: { eventStackId: 's1', eventManaValue: 3 }, answer: (k, d) => (d.options.some(o => o.id === 'no') ? 'no' : t.P(1).playerId) });
  check('declined: nothing happens', on(t, 0, art.instanceId) && t.game.stack.length === 1 && t.P(1).life === l);
}

section('Kheru Spellsnatcher: countered into exile, then yours to cast');
{
  const t = base(); const spell = mk(t, 1, 'library', SC('Big Spell', 'Sorcery', 'Draw a card.'));
  t.P(1).deck.remainingLibrary.splice(t.P(1).deck.remainingLibrary.indexOf(spell), 1); spell.zone = 'stack';
  t.game.stack.push({ id: 's1', kind: 'spell', controllerId: t.P(1).playerId, label: 'Big Spell', card: spell, effects: [], effectBindings: {} });
  play(t, "Counter target spell. If that spell is countered this way, exile it instead of putting it into its owner's graveyard. You may cast that card without paying its mana cost for as long as it remains exiled.", { answer: () => 's1' });
  const c = t.P(1).deck.exile.find(x => x.instanceId === spell.instanceId);
  check('exiled, with permission for you', !!c && c.playPermission?.playerId === t.P(0).playerId && c.playPermission.free === true && !t.game.stack.length);
}

section('The Motherlode: destroy and keep grounded creatures from blocking');
{
  const t = base(); const land = mk(t, 1, 'battlefield', SC('Nonbasic', 'Land')); const g = creature(t, 1, 'Ground'), f = creature(t, 1, 'Flyer', 2, 2, 'Flying'), elsewhere = creature(t, 2, 'Other');
  const r = comp("You may pay {E}{E}{E}{E}. When you do, destroy target nonbasic land defending player controls, and creatures that player controls without flying can't block this turn.");
  check('compiles with the payment covering both', r.supported && r.effects[0].kind === 'may-pay' && r.effects[0].skip === 2, JSON.stringify(r.effects));
  t.P(0).counters = { energy: 4 };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, mayPaid: true, target0: land.instanceId, defendingPlayer: t.P(1).playerId });
  const locked = c => (c.temporaryEffects || []).some(e => e.restriction === 'cant-block');
  check('the land is destroyed; only the defender\u2019s ground creature cannot block', zone(t, 1, 'graveyard', land.instanceId) && locked(g) && !locked(f) && !locked(elsewhere), JSON.stringify([zone(t, 1, 'graveyard', land.instanceId), locked(g), locked(f), locked(elsewhere)]));
}

section('Mirrorshell Crab: counters an ability too');
{
  const r = comp('Counter target spell or ability unless its controller pays {3}.');
  check('unless-pays then counter-any', r.supported && r.effects[0].kind === 'unless-pays' && r.effects[1].kind === 'counter-any' && r.requirements[0].scope === 'any', JSON.stringify(r.effects));
  const t = base(); t.game.stack.push({ id: 'a1', kind: 'ability', controllerId: t.P(1).playerId, label: 'Ability', effects: [] });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, stack0: 'a1' });
  check('not paid: the ability is countered', !t.game.stack.length);
}

section('Divergent Transformations');
{
  const t = base(); const a = creature(t, 0, 'Mine'), b = creature(t, 1, 'Theirs');
  top(t, 0, [SC('Land', 'Land'), SC('New One', 'Creature — Elf', '', { p: 1, t: 1 })]); top(t, 1, [SC('New Two', 'Creature — Elf', '', { p: 1, t: 1 })]);
  play(t, 'Exile two target creatures. For each of those creatures, its controller reveals cards from the top of their library until they reveal a creature card, puts that card onto the battlefield, then shuffles the rest into their library.', { answer: () => [a.instanceId, b.instanceId] });
  const has = (i, n) => t.P(i).deck.battlefield.some(c => definitionFor(t.game, c).name === n);
  check('both exiled and each controller gets their next creature', zone(t, 0, 'exile', a.instanceId) && zone(t, 1, 'exile', b.instanceId) && has(0, 'New One') && has(1, 'New Two'));
}

section('Invasion of Tarkir: damage is the Dragons revealed plus 2');
{
  const txt = 'Reveal any number of Dragon cards from your hand. When you do, this Siege deals X plus 2 damage to any other target, where X is the number of cards revealed this way.';
  const t = base(); const d = mk(t, 0, 'hand', SC('Drake', 'Creature — Dragon', '', { p: 4, t: 4 })); mk(t, 0, 'hand', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 })); const l = t.P(1).life;
  const { asked } = play(t, txt, { answer: (k, x) => (x.kind === 'choose-many' ? [d.instanceId] : t.P(1).playerId) });
  check('only the Dragon can be revealed', asked.some(x => x.options.length === 1 && x.options[0].id === d.instanceId));
  check('3 damage', t.P(1).life === l - 3, `${l} -> ${t.P(1).life}`);
}

section('Nalia: counters and deathtouch with a full party only');
{
  const txt = 'If you have a full party, put a +1/+1 counter on each creature you control and those creatures gain deathtouch until end of turn.';
  const t = base(); const a = creature(t, 0, 'C', 1, 1, '', 'Creature — Human Cleric');
  play(t, txt);
  check('no full party: nothing', !a.counters?.['+1/+1']);
  for (const k of ['Rogue', 'Warrior', 'Wizard']) creature(t, 0, k, 1, 1, '', `Creature — Human ${k}`);
  play(t, txt);
  check('full party: counter and deathtouch', a.counters?.['+1/+1'] === 1 && cardHasKeyword(a, definitionFor(t.game, a), 'deathtouch', t.game));
}

section('Vivien on the Hunt +1: milled creature cards to hand');
{
  const t = base(); top(t, 0, [SC('A', 'Creature — Elf', '', { p: 1, t: 1 }), SC('B', 'Instant'), SC('C', 'Creature — Elf', '', { p: 1, t: 1 }), SC('D', 'Land'), SC('E', 'Land'), SC('F', 'Creature — Elf', '', { p: 1, t: 1 })]);
  const before = t.P(0).deck.remainingLibrary.length;
  play(t, 'Mill five cards, then put any number of creature cards milled this way into your hand.', { answer: (k, d) => d.options.map(o => o.id) });
  const names = t.P(0).deck.hand.map(c => definitionFor(t.game, c).name).sort().join('');
  check('A and C to hand (not F, the sixth card), three cards stay milled', names === 'AC' && t.P(0).deck.graveyard.length === 3 && t.P(0).deck.remainingLibrary.length === before - 5, names);
}

section('Printlifter Ooze: the token counts your other creatures');
{
  const t = base(); creature(t, 0, 'Printlifter Ooze'); creature(t, 0, 'Friend'); creature(t, 1, 'Foe');
  play(t, 'Create a 0/0 green Ooze creature token with trample. The token enters with X +1/+1 counters on it, where X is the number of other creatures you control.', { name: 'Printlifter Ooze' });
  const ooze = t.P(0).deck.battlefield.find(c => c.token);
  check('two counters', ooze?.counters?.['+1/+1'] === 2, JSON.stringify(ooze?.counters));
}

// The real path: cast or activate through the controller, answering each question.
function drive(t, a = {}) {
  const asked = [];
  for (let i = 0; i < 80; i++) {
    flowSettle(t.game); t.passAll();
    const d = t.decision();
    if (!d) break;
    asked.push(d);
    let v;
    for (const [k, x] of Object.entries(a)) if (d.key.includes(k)) v = typeof x === 'function' ? x(d) : x;
    if (v === undefined) v = d.kind === 'confirm' ? true : d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.allowNone ? null : d.options?.find(o => !o.disabled)?.id;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
  }
  return asked;
}
const mana = t => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(0).playerId, color: c, delta: 20, amount: 20 }); };
const floating = t => ['W', 'U', 'B', 'R', 'G', 'C'].reduce((n, c) => n + Number(t.P(0).mana.available[c] || 0), 0);
function real() { const t = base(); t.autoPass = true; return t; }

section('through the game: Officious Interrogation pays {W}{U} more for the second target');
{
  const t = real(); creature(t, 1, 'A'); creature(t, 2, 'B');
  const card = mk(t, 0, 'hand', SC('Officious Interrogation', 'Instant', 'This spell costs {W}{U} more to cast for each target beyond the first.\nChoose any number of target players. Investigate X times, where X is the total number of creatures those players control.', { cost: '{W}{U}' }));
  mana(t); const before = floating(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0));
  check('cast', r.ok, r.error);
  drive(t, { cast: [t.P(1).playerId, t.P(2).playerId] });
  check('two Clues', t.P(0).deck.battlefield.filter(c => definitionFor(t.game, c).name === 'Clue').length === 2);
  check('paid {W}{U} twice', before - floating(t) === 4, `${before - floating(t)}`);
}

section('through the game: Floodpits Drowner activated');
{
  const t = real();
  const src = mk(t, 0, 'battlefield', SC('Floodpits Drowner', 'Creature — Merfolk', "{1}{U}, {T}: Shuffle this creature and target creature with a stun counter on it into their owners' libraries.", { p: 2, t: 1 }));
  const a = creature(t, 1, 'Stunned'); a.counters = { stun: 1 };
  mana(t); flowSettle(t.game);
  const row = abilityRows(t.game, t.P(0), src)[0];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: src.instanceId, abilityId: row.ability.id }, t.as(0));
  check('activated', r.ok, r.error);
  drive(t, { cast: [a.instanceId] });
  check('both gone to libraries', zone(t, 0, 'remainingLibrary', src.instanceId) && zone(t, 1, 'remainingLibrary', a.instanceId));
}

section('through the game: Frodo’s gained trigger fires on combat damage');
{
  const t = real(); const f = mk(t, 0, 'battlefield', SC("Frodo, Sauron's Bane", 'Legendary Creature — Halfling Citizen', '{W/B}{W/B}: If Frodo is a Citizen, it becomes a Halfling Scout with base power and toughness 2/3 and lifelink.\n{B}{B}{B}: If Frodo is a Scout, it becomes a Halfling Rogue with "Whenever this creature deals combat damage to a player, that player loses the game if the Ring has tempted you four or more times this game. Otherwise, the Ring tempts you."', { p: 1, t: 2 }));
  mana(t);
  for (const n of [0, 1]) { const row = abilityRows(t.game, t.P(0), f)[n]; const r = t.ctl.dispatch({ type: 'activate', instanceId: f.instanceId, abilityId: row.ability.id }, t.as(0)); check(`ability ${n + 1}`, r.ok, r.error); drive(t); }
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: f.instanceId, definitionId: f.definitionId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2, typeLine: definitionFor(t.game, f).typeLine });
  drive(t);
  check('the Ring tempts you', t.P(0).counters?.ringLevel === 1, JSON.stringify(t.P(0).counters));
}

section('through the game: Detention Sphere enters and leaves');
{
  const t = real(); const a = creature(t, 1, 'Twin'), b = creature(t, 2, 'Twin');
  const card = mk(t, 0, 'hand', SC('Detention Sphere', 'Enchantment', 'When this enchantment enters, you may exile target nonland permanent not named Detention Sphere and all other permanents with the same name as that permanent.\nWhen this enchantment leaves the battlefield, return the exiled cards to the battlefield under their owner\u2019s control.', { cost: '{1}{W}{U}' }));
  mana(t); const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0));
  check('cast', r.ok, r.error);
  drive(t, { cast: [a.instanceId] });
  check('both Twins exiled', zone(t, 1, 'exile', a.instanceId) && zone(t, 2, 'exile', b.instanceId));
  applyEffects(t.game, t.P(0).playerId, comp('Destroy target enchantment.').effects, { sourceId: null, target0: card.instanceId, onEvent: e => queueTriggers(t.game, e) });
  drive(t);
  check('both come back', on(t, 1, a.instanceId) && on(t, 2, b.instanceId));
}

section('through the game: Zoyowa’s trigger asks each opponent');
{
  const t = real(); const z = mk(t, 0, 'battlefield', SC('Zoyowa Lava-Tongue', 'Legendary Creature — Goblin Warlock', "At the beginning of your end step, if you descended this turn, each opponent may discard a card or sacrifice a permanent of their choice. Zoyowa Lava-Tongue deals 3 damage to each opponent who didn't.", { p: 2, t: 2 }));
  const perm = creature(t, 1, 'Fodder'); const spare = mk(t, 0, 'hand', SC('Relic', 'Artifact'));
  moveCard(t.game, spare.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  const l1 = t.P(1).life, l2 = t.P(2).life;
  queueTriggers(t.game, { type: 'end-step', playerId: t.game.activePlayerId, controllerId: t.game.activePlayerId });
  check('it is our turn', t.game.activePlayerId === t.P(0).playerId);
  const asked = drive(t, { ':mode:': d => (d.playerId === t.P(1).playerId ? 'sacrifice' : 'none') });
  check('the opponents were asked', asked.some(d => d.playerId === t.P(1).playerId), JSON.stringify(asked.map(d => d.key)));
  check('one sacrificed, the other took 3', !on(t, 1, perm.instanceId) && t.P(1).life === l1 && t.P(2).life === l2 - 3, `${t.P(1).life} ${t.P(2).life}`);
}

section('whole cards are read');
for (const [name, type, text] of [
  ['Beorn\u2019s Hospitality'.replace('\u2019', "'"), 'Enchantment', 'Landfall — Whenever a land you control enters, put a +1/+1 counter on target creature you control.\n{5}{G}{G}: This enchantment becomes a Bear creature in addition to its other types and gains "This creature\'s power and toughness are each equal to the number of lands you control." (This effect doesn\'t end.)'],
]) {
  const r = analyzeDefinitionSupport({ ...scryfallToDefinition(SC(name, type, text)), definitionId: 'w' });
  check(`${name} is fully automatic`, r.fullyAutomated, JSON.stringify(r.unsupported));
}
done();
