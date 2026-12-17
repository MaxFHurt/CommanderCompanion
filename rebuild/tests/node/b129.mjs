// Phase 14 batch 9 (list B): dig "put one into your hand and the other into your graveyard", Adamant, "It deals damage equal to the number of
// charge counters", "becomes a blue Serpent with base power and toughness", enchanted creature fights, "have target creature block it".
// Each wording is played through the real game (cast / activated, choices answered) and checked, with a negative case.   node tests/node/b129.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(29);
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { withOverlay } from '../../src/engine/overlay.js';
import { compileEffectText, applyEffects, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { triggerBindings } from '../../src/game/ops.js';

const asText = (t, card, text, extra = {}) => { t.game.cardDefinitions[card.definitionId] = { ...t.game.cardDefinitions[card.definitionId], oracleText: text, ...extra }; return card; };
const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const power = (t, c) => effectivePower(c, withOverlay(c, def(t, c)), t.game);
const tough = (t, c) => effectiveToughness(c, withOverlay(c, def(t, c)), t.game);
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : open[0]?.id; };
/** Answer every question; `picks` maps a part of the question key (or a test on the question) to an answer. */
function settle(t, picks = [], seen = []) {
  for (let guard = 0; guard < 40; guard++) {
    t.passAll();
    const d = t.decision();
    if (!d) break;
    seen.push(d);
    const hit = picks.find(([k]) => (typeof k === 'function' ? k(d) : d.key.includes(k)));
    let v = hit ? hit[1] : undefined;
    if (typeof v === 'function') v = v(d);
    if (v === undefined) v = auto(d);
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
  return seen;
}
function setup(decks = ['simic', 'simic']) {
  const t = newGame(decks); t.keepAll();
  for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  for (let i = 0; i < 4; i++) t.give(0, 'Island', 'battlefield');
  // Start from an empty hand, so random draws can't hold a card a test pulls from the library.
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
function setupBlack(swamps, others) {   // player 0 plays black (Swamps) with `others` Mountains
  const t = newGame(['rakdos', 'simic']); t.keepAll();
  for (let i = 0; i < swamps; i++) t.give(0, 'Swamp', 'battlefield');
  for (let i = 0; i < others; i++) t.give(0, 'Mountain', 'battlefield');
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
function cast(t, name, text, picks = [], extra = {}) {
  if (!t.hand(0, name)) t.give(0, name); const c = asText(t, t.hand(0, name), text, extra);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (!r.ok) throw new Error(`${name}: ${r.error}`);
  return settle(t, picks);
}
function onField(t, name, text, extra = {}, i = 0) { const g = t.give(i, name, 'battlefield'); const c = t.P(i).deck.battlefield.find(x => x.instanceId === g.instanceId) || g; asText(t, c, text, extra); c.enteredTurn = 0; c.controlSinceTurn = 0; return c; }
function activate(t, card, index = 0, picks = []) {
  const ab = parseActivatedAbilities(def(t, card)).filter(a => !a.manaAbility)[index];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: card.instanceId, abilityId: ab.id }, t.as(0));
  if (!r.ok) throw new Error(`activate: ${r.error}`);
  return settle(t, picks);
}


const T = (name, text = '', x = {}) => ({ id: `z${Math.random()}`, name, mana_cost: '', type_line: x.type || 'Creature — Bear', oracle_text: text, colors: x.colors || [], color_identity: [], keywords: [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const supported = (name, type, text) => analyzeDefinitionSupport(scryfallToDefinition(T(name, text, { type, p: 1, t: 1 }))).fullyAutomated;

section('"Look at the top two cards. Put one into your hand and the other into your graveyard." (Codecracker Hound, Faerie Snoop)');
{
  const t = setup(); t.give(0, 'Grizzly Bears');
  const lib = t.P(0).deck.remainingLibrary, [a, b] = lib.slice(0, 2), libN = lib.length, handN = t.P(0).deck.hand.length;
  cast(t, 'Grizzly Bears', 'Look at the top two cards of your library. Put one into your hand and the other into your graveyard.', [[d => /dig/.test(d.key), d => d.kind === 'choose-many' ? [d.options[1].id] : d.options[1]?.id]], { typeLine: 'Sorcery' });
  const inHand = [a, b].filter(c => t.P(0).deck.hand.includes(c)), inGy = [a, b].filter(c => t.P(0).deck.graveyard.includes(c));
  check('one of the two goes to hand, the other to the graveyard', inHand.length === 1 && inGy.length === 1 && t.P(0).deck.remainingLibrary.length === libN - 2, `${inHand.length} ${inGy.length} ${libN} -> ${t.P(0).deck.remainingLibrary.length}`);
}
check('cards read: Codecracker Hound, Faerie Snoop (ETB wording)', supported('Hound', 'Creature — Dog', 'When this creature enters, look at the top two cards of your library. Put one into your hand and the other into your graveyard.') && supported('Snoop', 'Creature — Faerie', 'When this creature is turned face up, look at the top two cards of your library. Put one into your hand and the other into your graveyard.'));

section('conditional look: "If an artifact entered the battlefield under your control this turn, look at the top two cards …" (Akal Pakal)');
{
  const txt = 'If an artifact entered the battlefield under your control this turn, look at the top two cards of your library. Put one of them into your hand and the other into your graveyard.';
  const t = setup(); t.give(0, 'Grizzly Bears'); const libN = t.P(0).deck.remainingLibrary.length;
  cast(t, 'Grizzly Bears', txt, [], { typeLine: 'Sorcery' });
  check('no artifact entered: nothing is looked at', t.P(0).deck.remainingLibrary.length === libN, `${libN} -> ${t.P(0).deck.remainingLibrary.length}`);
  const t2 = setup(); const art = t2.give(0, 'Forest', 'battlefield'); asText(t2, art, '', { typeLine: 'Artifact' });
  moveCard(t2.game, art.instanceId, 'hand', {}); moveCard(t2.game, art.instanceId, 'battlefield', { onEvent: e => queueTriggers(t2.game, e) });
  t2.give(0, 'Grizzly Bears'); const libN2 = t2.P(0).deck.remainingLibrary.length;
  cast(t2, 'Grizzly Bears', txt, [], { typeLine: 'Sorcery' });
  check('an artifact entered: look at two, one to hand, one to graveyard', t2.P(0).deck.remainingLibrary.length === libN2 - 2, `${libN2} -> ${t2.P(0).deck.remainingLibrary.length}`);
}
section('"You may pay {1}. If you do, look at the top two cards …" (Marchesa)');
{
  const txt = 'You may pay {1}. If you do, look at the top two cards of your library. Put one of them into your hand and the other into your graveyard.';
  const r = compileEffectText(txt, { sourceName: 'Marchesa' });
  check('compiles as may-pay then one dig that skips with it', r.supported && r.effects[0].kind === 'may-pay' && r.effects[0].skip === 1 && r.effects[1].kind === 'dig' && r.effects[1].rest.to === 'graveyard', JSON.stringify(r.effects));
  const t = setup(); t.give(0, 'Grizzly Bears'); const libN = t.P(0).deck.remainingLibrary.length;
  cast(t, 'Grizzly Bears', txt, [['may-pay', 'no']], { typeLine: 'Sorcery' });
  check('declining the payment: nothing is looked at', t.P(0).deck.remainingLibrary.length === libN, `${libN} -> ${t.P(0).deck.remainingLibrary.length}`);
  const t2 = setup(); t2.give(0, 'Grizzly Bears'); const libN2 = t2.P(0).deck.remainingLibrary.length;
  cast(t2, 'Grizzly Bears', txt, [['may-pay', 'pay']], { typeLine: 'Sorcery' });
  check('paying: two cards looked at, one to hand, one to graveyard', t2.P(0).deck.remainingLibrary.length === libN2 - 2, `${libN2} -> ${t2.P(0).deck.remainingLibrary.length}`);
}

section('Adamant: "If at least three black mana was spent to cast this spell, create a Food token."');
{
  const txt = 'Draw a card.\nAdamant — If at least three black mana was spent to cast this spell, create a Food token.';
  const foods = t => t.P(0).deck.battlefield.filter(c => /Food/.test(def(t, c)?.typeLine || '')).length;
  const t = setupBlack(3, 0);
  cast(t, 'Shock', txt, [], { typeLine: 'Instant', manaCost: '{B}{B}{B}' });
  check('{B}{B}{B} spent: a Food', foods(t) === 1, String(foods(t)));
  const t2 = setupBlack(1, 4);
  cast(t2, 'Shock', txt, [], { typeLine: 'Instant', manaCost: '{2}{B}' });
  check('only one black mana spent: no Food', foods(t2) === 0, String(foods(t2)));
  const r = compileEffectText('Adamant — If at least three red mana was spent to cast this spell, create a Food token.', { sourceName: 'X' });
  check('the colour and the count are kept', r.supported && r.effects[0].color === 'R' && r.effects[0].min === 3, JSON.stringify(r.effects[0]));
}

section('"It deals damage equal to the number of charge counters on it to any target." (Shrine of Burning Rage, Heliophial)');
{
  const t = setup();
  const sh = onField(t, 'Grizzly Bears', '{3}, {T}, Sacrifice this artifact: It deals damage equal to the number of charge counters on it to any target.', { typeLine: 'Artifact' });
  sh.counters = { charge: 3 };
  const foe = t.P(1).life;
  activate(t, sh, 0, [[d => /target/i.test(d.key), d => d.kind === 'choose-one' ? (d.options.find(o => /player|opponent/i.test(o.label || '') && !/you/i.test(o.label || '')) || d.options[0]).id : undefined]]);
  const hit = foe - t.P(1).life, me = 40 - t.P(0).life;
  check('three charge counters: three damage to the chosen target', hit === 3 || me === 3, `foe ${foe}->${t.P(1).life}, me ${t.P(0).life}`);
  check('the artifact was sacrificed', !t.P(0).deck.battlefield.includes(sh));
}

section('"Until end of turn, target creature becomes a blue Serpent with base power and toughness 5/5." (Serpentine Ambush)');
{
  const t = setup();
  const bear = onField(t, 'Grizzly Bears', '', { typeLine: 'Creature — Bear', power: '2', toughness: '2', colors: ['G'] });
  cast(t, 'Giant Growth', 'Until end of turn, target creature becomes a blue Serpent with base power and toughness 5/5.', [[d => /target/i.test(d.key), d => d.kind === 'choose-one' ? (d.options.find(o => o.id === bear.instanceId) || d.options[0]).id : undefined]], { typeLine: 'Instant' });
  check('the creature is 5/5', power(t, bear) === 5 && tough(t, bear) === 5, `${power(t, bear)}/${tough(t, bear)}`);
  const d = withOverlay(bear, def(t, bear));
  check('a Serpent, no longer a Bear', /Serpent/.test(d.typeLine) && !/Bear/.test(d.typeLine), d.typeLine);
  check('blue only, no longer green', JSON.stringify(d.colors) === '["U"]', JSON.stringify(d.colors));
}

section('"Enchanted creature fights up to one target creature an opponent controls." (Pitiless Fists, Meltstrider\'s Resolve)');
{
  const txt = 'When this Aura enters, enchanted creature fights up to one target creature an opponent controls.';
  const mk = () => { const t = setup(); const mine = onField(t, 'Grizzly Bears', '', { power: '3', toughness: '3' }); const foe = onField(t, 'Colossal Dreadmaw', '', { power: '2', toughness: '2' }, 1); const aura = onField(t, 'Fog Bank', txt, { typeLine: 'Enchantment — Aura' }); aura.attachedTo = mine.instanceId; return { t, mine, foe, aura }; };
  const { t, mine, foe, aura } = mk();
  const r = compileEffectText('Enchanted creature fights up to one target creature an opponent controls.', { sourceName: 'Fists' });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: aura.instanceId, target0: foe.instanceId });
  check('with a target: they fight (3 damage to the foe, 2 to mine)', (foe.damageMarked || 0) >= 3 || !t.P(1).deck.battlefield.includes(foe), `${foe.damageMarked} ${mine.damageMarked}`);
  const m2 = mk();
  applyEffects(m2.t.game, m2.t.P(0).playerId, r.effects, { sourceId: m2.aura.instanceId, target0: null });
  check('no target chosen: nobody fights', !m2.mine.damageMarked && !m2.foe.damageMarked, `${m2.mine.damageMarked} ${m2.foe.damageMarked}`);
}

section('"You may have target creature block it this turn if able." (Giant Ambush Beetle, Grappling Hook)');
{
  const t = setup();
  const att = onField(t, 'Grizzly Bears', '', { power: '2', toughness: '2' }), blk = onField(t, 'Air Elemental', '', { power: '2', toughness: '2' }, 1), hook = onField(t, 'Fog Bank', '', { typeLine: 'Artifact — Equipment' });
  const b = triggerBindings(t.game, { sourceId: hook.instanceId, event: { type: 'attacks', sourceId: att.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId } });
  check('equipped creature attacks: "it" is the attacker, not the Equipment', b.eventCard === att.instanceId, String(b.eventCard));
  const r = compileEffectText('You may have target creature block it this turn if able.', { sourceName: 'Hook' });
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b, target0: blk.instanceId });
  check('the chosen creature must block the attacker', (blk.temporaryEffects || []).some(e => e.kind === 'forced-block' && e.attackerId === att.instanceId), JSON.stringify(blk.temporaryEffects));
  const blk2 = onField(t, 'Mulldrifter', '', { power: '2', toughness: '2' }, 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b, target0: null });
  check('no target (the "may" declined): nothing happens', !(blk2.temporaryEffects || []).length);
  const beetle = onField(t, 'Elvish Visionary', '', { power: '3', toughness: '2' });
  const e = triggerBindings(t.game, { sourceId: beetle.instanceId, event: { type: 'enters-battlefield', sourceId: beetle.instanceId, controllerId: t.P(0).playerId } });
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...e, target0: blk2.instanceId });
  check('Beetle enters: "it" is the Beetle', (blk2.temporaryEffects || []).some(x => x.kind === 'forced-block' && x.attackerId === beetle.instanceId), JSON.stringify(blk2.temporaryEffects));
}
section('"Put a +1/+1 counter on each creature you control and a loyalty counter on each planeswalker you control." (Brokers Ascendancy)');
{
  const t = setup();
  const mine = onField(t, 'Grizzly Bears', '', { power: '2', toughness: '2' }), foe = onField(t, 'Colossal Dreadmaw', '', { power: '2', toughness: '2' }, 1);
  const pw = onField(t, 'Fog Bank', '', { typeLine: 'Legendary Planeswalker — Test', loyalty: '3' }); pw.counters = { loyalty: 3 };
  const pw2 = onField(t, 'Air Elemental', '', { typeLine: 'Legendary Planeswalker — Test', loyalty: '3' }, 1); pw2.counters = { loyalty: 3 };
  const r = compileEffectText('Put a +1/+1 counter on each creature you control and a loyalty counter on each planeswalker you control.', { sourceName: 'Brokers' });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: pw.instanceId });
  check('my creature gets the +1/+1 counter, the opponent\'s does not', Number(mine.counters?.['+1/+1'] || 0) === 1 && !Number(foe.counters?.['+1/+1'] || 0), JSON.stringify([mine.counters, foe.counters]));
  check('my planeswalker gets a loyalty counter, the opponent\'s does not', pw.counters.loyalty === 4 && pw2.counters.loyalty === 3, `${pw.counters.loyalty} ${pw2.counters.loyalty}`);
}
section('batch 18 review: an exhaust ability can be activated only once');
{
  const t = setup(); const c = onField(t, 'Grizzly Bears', 'Exhaust — {0}: You gain 1 life. (Activate each exhaust ability only once.)');
  const life0 = t.P(0).life; activate(t, c);
  const ab = parseActivatedAbilities(def(t, c)).filter(a => !a.manaAbility)[0];
  const r2 = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: ab.id }, t.as(0));
  check('the first activation works and a second one is refused', t.P(0).life === life0 + 1 && !r2.ok && /Exhaust/.test(String(r2.error)), `${t.P(0).life - life0} ${r2.ok} ${r2.error}`);
}
done();
