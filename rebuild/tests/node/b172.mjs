// Phase 14 batch 23 (list C): new wordings, each played through the engine with a negative case.   node tests/node/b172.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(72);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, locateCardInGame, definitionFor, moveCard } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `r${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b172-def-${++uid}`;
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
const comp = text => compileEffectText(text, { sourceName: 'Test Card' });
const guy = (t, i, name, type = 'Creature — Bear', x = { p: 2, t: 2 }) => mk(t, i, 'battlefield', SC(name, type, '', x));
const unsupportedOf = (name, type, text, x = {}) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x))).unsupported.filter(u => !/^Static:/.test(u));
const pw = (t, c) => effectivePower(c, definitionFor(t.game, c), t.game);
const topOf = (t, i, scry) => { const lib = t.P(i).deck.remainingLibrary; const c = mk(t, i, 'library', scry); lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; };


const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const ids = (t, i) => t.P(i).deck.battlefield.map(c => c.instanceId);
const bf = (t, i) => t.P(i).deck.battlefield;
const hand = (t, i) => t.P(i).deck.hand.length;

section('Field-Tested Frying Pan / Hero\'s Blade style: the Equipment goes on the token just created');
{
  const text = 'Create a Food token, then create a 1/1 white Halfling creature token and attach this Equipment to it.';
  const r = comp(text);
  check('compiles: Food, Halfling, attach-new', r.supported && r.effects.length === 3 && r.effects[2].kind === 'b133C-attach-new', JSON.stringify(r.effects));
  const t = base(), eq = mk(t, 0, 'battlefield', SC('Pan', 'Artifact — Equipment'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: eq.instanceId, eventCard: eq.instanceId });
  const halfling = bf(t, 0).find(c => c.token && /Halfling/.test(definitionFor(t.game, c).typeLine));
  check('a Halfling token exists', !!halfling);
  check('the Equipment is attached to the Halfling, not to itself', halfling && eq.attachedTo === halfling.instanceId, String(eq.attachedTo));
  check('Frying Pan is fully automatic', unsupportedOf('Field-Tested Frying Pan', 'Artifact — Equipment', 'When this Equipment enters, create a Food token, then create a 1/1 white Halfling creature token and attach this Equipment to it.\nEquipped creature has "Whenever you gain life, this creature gets +X/+X until end of turn, where X is the amount of life you gained."\nEquip {2}').length === 0, JSON.stringify(unsupportedOf('Field-Tested Frying Pan', 'Artifact — Equipment', 'When this Equipment enters, create a Food token, then create a 1/1 white Halfling creature token and attach this Equipment to it.\nEquipped creature has "Whenever you gain life, this creature gets +X/+X until end of turn, where X is the amount of life you gained."\nEquip {2}')));
}

section('Marcus, Mutant Mayor: draw if the creature has a +1/+1 counter, else put one on it');
{
  const r = comp("Draw a card if that creature has a +1/+1 counter on it. If it doesn't, put a +1/+1 counter on it.");
  check('compiles', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b133C-counter-or-draw', JSON.stringify(r.effects));
  const t = base(), g = guy(t, 0, 'Bear'), h0 = hand(t, 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: 'marcus', eventCard: g.instanceId });
  check('no counter: it gets one and no card is drawn', (g.counters?.['+1/+1'] || 0) === 1 && hand(t, 0) === h0, `${JSON.stringify(g.counters)} hand ${h0} -> ${hand(t, 0)}`);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: 'marcus', eventCard: g.instanceId });
  check('with a counter: a card is drawn, still one counter', (g.counters?.['+1/+1'] || 0) === 1 && hand(t, 0) === h0 + 1, `${JSON.stringify(g.counters)} hand ${h0} -> ${hand(t, 0)}`);
}

section('Niv-Mizzet, Ghost Counsel: pay that much life, draw that many cards');
{
  const r = comp('You may pay that much life. If you do, draw that many cards.');
  check('compiles with a yes-no', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'yes-no', JSON.stringify(r));
  const bind = r.requirements[0].bind;
  const t = base(), h0 = hand(t, 0), life0 = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: 'niv', eventAmount: 3, [bind]: true });
  check('yes: lose 3 life, draw 3', t.P(0).life === life0 - 3 && hand(t, 0) === h0 + 3, `life ${life0} -> ${t.P(0).life}, hand ${h0} -> ${hand(t, 0)}`);
  const t2 = base(), h2 = hand(t2, 0), l2 = t2.P(0).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: 'niv', eventAmount: 3, [bind]: false });
  check('no: nothing happens', t2.P(0).life === l2 && hand(t2, 0) === h2);
  const t3 = base(); t3.P(0).life = 2; const h3 = hand(t3, 0);
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: 'niv', eventAmount: 3, [bind]: true });
  check('not enough life: cannot pay, no draw', t3.P(0).life === 2 && hand(t3, 0) === h3);
  const NIV = 'Flying\nWhenever you gain life, you may pay that much life. If you do, draw that many cards.\n{T}: Each opponent loses 1 life and you gain 1 life.';
  check('Niv-Mizzet is fully automatic', unsupportedOf('Niv-Mizzet, Ghost Counsel', 'Legendary Creature — Spirit Dragon', NIV, { p: 4, t: 4 }).length === 0, JSON.stringify(unsupportedOf('Niv-Mizzet, Ghost Counsel', 'Legendary Creature — Spirit Dragon', NIV, { p: 4, t: 4 })));
}

section('Cyclone Summoner: return all permanents except Giants, Wizards and lands');
{
  const r = comp("Return all permanents to their owners' hands except for Giants, Wizards, and lands.");
  check('compiles', r.supported && r.effects[0].kind === 'zone-each' && r.effects[0].exceptWords.join() === 'giant,wizard,land', JSON.stringify(r.effects));
  const t = base();
  const bear = guy(t, 0, 'Bear'), giant = guy(t, 0, 'Hill Giant', 'Creature — Giant'), wiz = guy(t, 1, 'Wiz', 'Creature — Human Wizard'), land = mk(t, 0, 'battlefield', SC('Plains', 'Basic Land — Plains'));
  const ring = mk(t, 1, 'battlefield', SC('Ring', 'Artifact')), ch = mk(t, 1, 'battlefield', SC('Shifty', 'Creature — Shapeshifter', 'Changeling', { p: 1, t: 1, keywords: ['Changeling'] }));
  ch.keywords = ['changeling'];
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: giant.instanceId });
  const where = c => bf(t, 0).includes(c) || bf(t, 1).includes(c) ? 'bf' : 'other';
  check('Bear and Ring return to hand', where(bear) === 'other' && where(ring) === 'other' && t.P(0).deck.hand.includes(bear) && t.P(1).deck.hand.includes(ring));
  check('Giant, Wizard and land stay', where(giant) === 'bf' && where(wiz) === 'bf' && where(land) === 'bf');
  check('a Changeling is every type, so it stays', where(ch) === 'bf');
  const SUM = "When this creature enters, if you cast it from your hand, return all permanents to their owners' hands except for Giants, Wizards, and lands.";
  check('Cyclone Summoner is fully automatic', unsupportedOf('Cyclone Summoner', 'Creature — Giant Wizard', SUM, { p: 7, t: 7 }).length === 0, JSON.stringify(unsupportedOf('Cyclone Summoner', 'Creature — Giant Wizard', SUM, { p: 7, t: 7 })));
}

section('Haldir: other Elves gain vigilance and get +1/+1 per +1/+1 counter on Haldir');
{
  const r = compileEffectText('Until end of turn, other Elves you control gain vigilance and get +1/+1 for each +1/+1 counter on Haldir.', { sourceName: 'Haldir, Lórien Lieutenant' });
  check('compiles', r.supported && r.effects.some(e => e.kind === 'pump-each') && r.effects.some(e => e.kind === 'grant-keyword-each'), JSON.stringify(r.effects));
  const t = base(), h = guy(t, 0, 'Haldir', 'Legendary Creature — Elf Soldier', { p: 0, t: 0 }); h.counters = { '+1/+1': 3 };
  const elf = guy(t, 0, 'Elf', 'Creature — Elf Warrior'), bear = guy(t, 0, 'Bear'), oelf = guy(t, 1, 'Foe Elf', 'Creature — Elf');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: h.instanceId });
  check('my other Elf gets +3/+3', pw(t, elf) === 5, String(pw(t, elf)));
  check('Haldir himself and non-Elves and opposing Elves are unchanged', pw(t, h) === 3 && pw(t, bear) === 2 && pw(t, oelf) === 2, `${pw(t, h)} ${pw(t, bear)} ${pw(t, oelf)}`);
  check('Elf has vigilance', elf.temporaryEffects?.some(e => e.keyword === 'vigilance'), JSON.stringify(elf.temporaryEffects));
}

section('Haldir is fully automatic');
{
  const HAL = 'Haldir enters with X +1/+1 counters on it.\nVigilance\n{5}{G}: Until end of turn, other Elves you control gain vigilance and get +1/+1 for each +1/+1 counter on Haldir.';
  const u = unsupportedOf('Haldir, Lórien Lieutenant', 'Legendary Creature — Elf Soldier', HAL, { p: 0, t: 0 });
  check('no unsupported parts', u.length === 0, JSON.stringify(u));
}

section('Too Greedily, Too Deep: the returned creature deals damage equal to its power to each other creature');
{
  const text = 'Put target creature card from a graveyard onto the battlefield under your control. That creature deals damage equal to its power to each other creature.';
  const r = comp(text);
  check('compiles', r.supported && r.effects.length === 2 && r.effects[1].kind === 'b133C-power-each', JSON.stringify(r.effects));
  const t = base(), dead = mk(t, 1, 'graveyard', SC('Big Dead', 'Creature — Beast', '', { p: 3, t: 3 })), a = guy(t, 0, 'A', 'Creature — Bear', { p: 2, t: 2 }), b = guy(t, 1, 'B', 'Creature — Bear', { p: 5, t: 5 });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: 'spell', [r.requirements[0].bind]: dead.instanceId });
  const back = bf(t, 0).find(c => c.instanceId === dead.instanceId);
  check('the creature came back under my control', !!back);
  check('it is not damaged itself', back && !(back.damageMarked > 0), String(back?.damageMarked));
  check('A (2/2) died, B (5/5) has 3 damage', !bf(t, 0).includes(a) && (b.damageMarked || 0) === 3, `A on bf ${bf(t, 0).includes(a)}, B damage ${b.damageMarked}`);
}

section('Discerning Financier: choose another player, they take a Treasure of mine, I draw');
{
  const text = 'Choose another player. That player gains control of target Treasure you control. You draw a card.';
  const r = comp(text);
  check('compiles with a chosen (not targeted) player', r.supported && r.requirements[0].kind === 'player' && r.requirements[0].notTargeted, JSON.stringify(r.requirements));
  const t = base(), tr = mk(t, 0, 'battlefield', SC('Treasure', 'Token Artifact — Treasure')), h0 = hand(t, 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: 'fin', [r.requirements[0].bind]: t.P(1).playerId, [r.requirements[1].bind]: tr.instanceId });
  check('the Treasure is under the other player\'s control', bf(t, 1).some(c => c.instanceId === tr.instanceId) && !bf(t, 0).some(c => c.instanceId === tr.instanceId));
  check('I draw a card', hand(t, 0) === h0 + 1);
}

section('Celestial Mantle: double the life total of the damaging creature\'s controller');
{
  const r = comp("Double its controller's life total.");
  check('compiles', r.supported && r.effects[0].kind === 'b133C-double-life');
  const t = base(), g = guy(t, 0, 'Bear'); t.P(0).life = 17;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: 'aura', eventCard: g.instanceId });
  check('17 becomes 34', t.P(0).life === 34, String(t.P(0).life));
  const t2 = base(), g2 = guy(t2, 1, 'Stolen'); t2.P(1).life = 10; t2.P(0).life = 20;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: 'aura', eventCard: g2.instanceId });
  check('a creature under the opponent\'s control doubles THEIR life, not the aura\'s controller\'s', t2.P(1).life === 20 && t2.P(0).life === 20, `${t2.P(0).life} ${t2.P(1).life}`);
  const MANTLE = 'Enchant creature\nEnchanted creature gets +3/+3.\nWhenever enchanted creature deals combat damage to a player, double its controller\'s life total.';
  const u = unsupportedOf('Celestial Mantle', 'Enchantment — Aura', MANTLE);
  check('Celestial Mantle is fully automatic', u.length === 0, JSON.stringify(u));
}

section('Planar Chaos: the caster flips; losing the flip counters their spell');
{
  const r = comp('That player flips a coin. If they lose the flip, counter that spell.');
  check('compiles', r.supported && r.effects[0].kind === 'b133C-flip-event' && r.effects[2].kind === 'counter-event-spell', JSON.stringify(r.effects));
  let lost = 0, won = 0;
  for (let i = 0; i < 40; i++) {
    const t = base(); const log = [];
    const b = { sourceId: 'pc', eventPlayer: t.P(1).playerId, eventStackId: 'nostack', onEvent: e => log.push(e) };
    try { applyEffects(t.game, t.P(0).playerId, r.effects, b); } catch (e) { /* no such spell on the stack */ }
    const flip = log.find(e => e.type === 'coin-flipped');
    check(`flip ${i}: made by the opponent (the caster), not me`, !!flip && flip.playerId === t.P(1).playerId);
    if (flip?.won) won++; else lost++;
  }
  check('both outcomes occur', won > 0 && lost > 0, `${won}/${lost}`);
  const PC = 'At the beginning of your upkeep, flip a coin. If you lose the flip, sacrifice this enchantment.\nWhenever a player casts a spell, that player flips a coin. If they lose the flip, counter that spell.';
  const u = unsupportedOf('Planar Chaos', 'Enchantment', PC);
  check('Planar Chaos is fully automatic', u.length === 0, JSON.stringify(u));
}

section('Excise the Imperfect: exile, then its controller incubates for its mana value');
{
  const text = 'Exile target nonland permanent. Its controller incubates X, where X is its mana value.';
  const r = comp(text);
  check('compiles', r.supported && r.effects.length === 3, JSON.stringify(r.effects));
  const t = base(), foe = mk(t, 1, 'battlefield', SC('Big Thing', 'Creature — Beast', '', { p: 4, t: 4, cmc: 4 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: 'spell', [r.requirements[0].bind]: foe.instanceId });
  check('the creature is exiled', !bf(t, 1).some(c => c.instanceId === foe.instanceId));
  const inc = bf(t, 1).find(c => /Incubator/.test(definitionFor(t.game, c).typeLine));
  check('the opponent (its controller) has an Incubator with 4 +1/+1 counters', !!inc && inc.counters?.['+1/+1'] === 4, JSON.stringify(inc?.counters));
  check('I got no Incubator', !bf(t, 0).some(c => /Incubator/.test(definitionFor(t.game, c).typeLine)));
  const t2 = base(), mine = mk(t2, 0, 'battlefield', SC('Own Rock', 'Artifact', '', { cmc: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: 'spell', [r.requirements[0].bind]: mine.instanceId });
  const inc2 = bf(t2, 0).find(c => /Incubator/.test(definitionFor(t2.game, c).typeLine));
  check('exiling my own permanent: I incubate 2', !!inc2 && inc2.counters?.['+1/+1'] === 2, JSON.stringify(inc2?.counters));
}

section('Abundant Harvest: choose land or nonland, reveal until that kind, rest on the bottom');
{
  const text = 'Choose land or nonland. Reveal cards from the top of your library until you reveal a card of the chosen kind. Put that card into your hand and the rest on the bottom of your library in a random order.';
  const r = comp(text);
  check('compiles with a choice', r.supported && r.requirements[0].kind === 'choose-text', JSON.stringify(r.requirements));
  const run1 = choice => { const t = base(); top(t, 0, [SC('Spell1', 'Sorcery'), SC('Spell2', 'Instant'), SC('Isle', 'Basic Land — Island'), SC('Spell3', 'Artifact')]); const h0 = hand(t, 0); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: 'spell', [r.requirements[0].bind]: choice }); return { t, h0 }; };
  const a = run1('Land');
  check('land: the Island is in hand, 1 card gained', a.t.P(0).deck.hand.some(c => /Isle/.test(definitionFor(a.t.game, c).name)) && hand(a.t, 0) === a.h0 + 1);
  const b = run1('Nonland');
  check('nonland: Spell1 in hand', b.t.P(0).deck.hand.some(c => /Spell1/.test(definitionFor(b.t.game, c).name)) && hand(b.t, 0) === b.h0 + 1);
}

section('Underdark Rift: the target goes in beneath the top X cards, X the die result');
{
  const r = comp("Roll a d10. Put target artifact, creature, or planeswalker into its owner's library just beneath the top X cards of that library, where X is the result.");
  check('compiles', r.supported && r.effects[1].kind === 'b133C-library-under', JSON.stringify(r.effects));
  const t = base(), foe = guy(t, 1, 'Foe');
  const lib = t.P(1).deck.remainingLibrary, n0 = lib.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: 'rift', [r.requirements[0].bind]: foe.instanceId });
  const at = lib.findIndex(c => c.instanceId === foe.instanceId), roll = Math.round(0);
  check('it is in its owner\'s library, one card larger', at >= 1 && at <= 10 && lib.length === n0 + 1, `at ${at}, len ${n0} -> ${lib.length}`);
  const t2 = base(), foe2 = guy(t2, 1, 'Foe');
  applyEffects(t2.game, t2.P(0).playerId, [{ kind: 'set-x', amount: 0 }, { kind: 'b133C-library-under', bind: 'tt' }], { sourceId: 'rift', tt: foe2.instanceId, dieResult: 4 });
  check('with a roll of 4 it is fifth from the top (index 4)', t2.P(1).deck.remainingLibrary.findIndex(c => c.instanceId === foe2.instanceId) === 4);
}

section('"Create a … token, then attach this Equipment to it" (Ancestral Blade, Goblin Morningstar): the token, not the Equipment itself');
{
  const r = comp('Create a 1/1 white Soldier creature token, then attach this Equipment to it.');
  check('compiles to attach-new', r.supported && r.effects[1].kind === 'b133C-attach-new', JSON.stringify(r.effects));
  const t = base(), eq = mk(t, 0, 'battlefield', SC('Blade', 'Artifact — Equipment'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: eq.instanceId, eventCard: eq.instanceId });
  const sol = bf(t, 0).find(c => c.token);
  check('attached to the Soldier token', sol && eq.attachedTo === sol.instanceId && (sol.attachments || []).includes(eq.instanceId), String(eq.attachedTo));
  const t2 = base();
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: 'gone-equipment' });
  check('Equipment no longer on the battlefield: the token stays, nothing throws', bf(t2, 0).some(c => c.token));
}

section('whole cards are automatic');
for (const [name, type, text, x] of [
  ['Discerning Financier', 'Creature — Human Noble', 'At the beginning of your upkeep, if an opponent controls more lands than you, create a Treasure token.\n{2}{W}: Choose another player. That player gains control of target Treasure you control. You draw a card.', { p: 1, t: 3 }],
  ['Underdark Rift', 'Land', '{T}: Add {C}.\n{5}, {T}, Exile this land: Roll a d10. Put target artifact, creature, or planeswalker into its owner\'s library just beneath the top X cards of that library, where X is the result. Activate only as a sorcery.', {}],
  ['Excise the Imperfect', 'Instant', 'Exile target nonland permanent. Its controller incubates X, where X is its mana value.', {}],
  ['Abundant Harvest', 'Sorcery', 'Choose land or nonland. Reveal cards from the top of your library until you reveal a card of the chosen kind. Put that card into your hand and the rest on the bottom of your library in a random order.', {}],
  ['Too Greedily, Too Deep', 'Sorcery', 'Put target creature card from a graveyard onto the battlefield under your control. That creature deals damage equal to its power to each other creature.', {}],
  ['Marcus, Mutant Mayor', 'Legendary Creature — Mutant Advisor', 'Vigilance, trample\nWhenever a creature you control deals combat damage to a player, draw a card if that creature has a +1/+1 counter on it. If it doesn\'t, put a +1/+1 counter on it.', { p: 3, t: 3 }],
]) { const u = unsupportedOf(name, type, text, x); check(`${name} has nothing left by hand`, u.length === 0, JSON.stringify(u)); }

section('Dokuchi Silencer: discard a creature card, then destroy a creature or planeswalker that player controls');
{
  const text = 'You may discard a creature card. When you do, destroy target creature or planeswalker that player controls.';
  const r = comp(text);
  check('compiles with a creature-card hand choice and an optional target', r.supported && r.requirements[0].kind === 'hand-card' && r.requirements[1].kind === 'target' && r.requirements[1].optional, JSON.stringify(r.requirements));
  const t = base(), cr = mk(t, 0, 'hand', SC('Spare Bear', 'Creature — Bear', '', { p: 2, t: 2 })), land = mk(t, 0, 'hand', SC('Forest', 'Basic Land — Forest')), foe = guy(t, 1, 'Foe');
  const [hb, tb] = r.requirements.map(q => q.bind);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: 'dok', eventPlayer: t.P(1).playerId, [hb]: cr.instanceId, [tb]: foe.instanceId });
  check('the creature card is discarded', t.P(0).deck.graveyard.some(c => c.instanceId === cr.instanceId) && !t.P(0).deck.hand.includes(cr));
  check('the foe is destroyed', !bf(t, 1).includes(foe));
  const t2 = base(), foe2 = guy(t2, 1, 'Foe');
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: 'dok', eventPlayer: t2.P(1).playerId, [hb]: null, [tb]: foe2.instanceId });
  check('declining the discard: nothing is destroyed', bf(t2, 1).includes(foe2));
  const t3 = base(), land3 = mk(t3, 0, 'hand', SC('Forest', 'Basic Land — Forest')), foe3 = guy(t3, 1, 'Foe');
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: 'dok', eventPlayer: t3.P(1).playerId, [hb]: land3.instanceId, [tb]: foe3.instanceId });
  check('a non-creature card cannot pay for it', bf(t3, 1).includes(foe3) && t3.P(0).deck.hand.includes(land3));
  const DOK = 'Ninjutsu {1}{B}\nWhenever this creature deals combat damage to a player, you may discard a creature card. When you do, destroy target creature or planeswalker that player controls.';
  const u = unsupportedOf('Dokuchi Silencer', 'Creature — Human Ninja', DOK, { p: 3, t: 2 });
  check('Dokuchi Silencer is automatic (ninjutsu aside)', u.filter(x => !/inutsu/i.test(x)).length === 0, JSON.stringify(u));
}

section('Saffi Eriksdotter: when the chosen creature is put into my graveyard this turn, it returns');
{
  const r = comp('When target creature is put into your graveyard this turn, return that card to the battlefield.');
  check('compiles with a creature target', r.supported && r.effects[0].kind === 'b133C-watch-gy' && r.requirements[0].kind === 'target', JSON.stringify(r));
  const play = (ownerIdx, ctrlIdx) => {
    const t = base(), c = guy(t, ownerIdx, 'Victim');
    if (ctrlIdx !== ownerIdx) { c.controllerId = t.P(ctrlIdx).playerId; }
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId });
    const watching = (t.game.delayedTriggers || []).length;
    t.game.pendingTriggers = [];
    const ev = []; moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => { ev.push(e); queueTriggers(t.game, e); } });
    const rows = (t.game.pendingTriggers || []).filter(x => /delayed effect/.test(x.abilityText || ''));
    return { t, c, watching, rows, ev };
  };
  const a = play(0, 0);
  check('a watcher was set, and a death makes one trigger row', a.watching === 1 && a.rows.length === 1, `${a.watching} / ${a.rows.length}`);
  applyEffects(a.t.game, a.t.P(0).playerId, a.rows[0].compiled.effects, { sourceId: null, eventCard: a.c.instanceId });
  check('the creature is back on the battlefield', a.t.P(0).deck.battlefield.some(c => c.instanceId === a.c.instanceId));
  const b = play(1, 1);
  check('a creature that goes to ANOTHER player\'s graveyard does not trigger it', b.rows.length === 0, String(b.rows.length));
  const c2 = play(0, 0); c2.t.game.turnNumber += 1; c2.t.game.pendingTriggers = [];
  const g = guy(c2.t, 0, 'Later'); 
  const t3 = base(), v = guy(t3, 0, 'V');
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: v.instanceId });
  t3.game.turnNumber += 1; t3.game.pendingTriggers = [];
  moveCard(t3.game, v.instanceId, 'graveyard', { onEvent: e => queueTriggers(t3.game, e) });
  check('next turn it no longer watches', (t3.game.pendingTriggers || []).filter(x => /delayed effect/.test(x.abilityText || '')).length === 0);
  const SAFFI = 'Sacrifice Saffi Eriksdotter: When target creature is put into your graveyard this turn, return that card to the battlefield.';
  const u = unsupportedOf('Saffi Eriksdotter', 'Legendary Creature — Human Scout', SAFFI, { p: 2, t: 2 });
  check('Saffi is automatic', u.length === 0, JSON.stringify(u));
}

done();
