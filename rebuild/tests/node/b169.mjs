// Phase 14 batch 22 (list C): new wordings, each played through the engine with a negative case.   node tests/node/b169.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(69);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, locateCardInGame, definitionFor } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { triggerBindings } from '../../src/game/ops.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `q${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b169-def-${++uid}`;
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

section('Kari Zev: the named token enters tapped and attacking, and is exiled at end of combat');
{
  const text = 'Create Ragavan, a legendary 2/1 red Monkey creature token. Ragavan enters tapped and attacking. Exile that token at end of combat.';
  const r = comp(text);
  check('compiles with an attacking tapped token and the delayed exile', r.supported && r.effects[0].kind === 'create-token' && r.effects[0].attacking && r.effects[0].tapped && r.effects[1]?.kind === 'delay', JSON.stringify(r.effects));
  check('Kari Zev is fully automatic', unsupportedOf('Kari Zev, Skyship Raider', 'Legendary Creature — Human Warrior', 'First strike, menace\nWhenever Kari Zev attacks, ' + text.replace(/^C/, 'c'), { p: 1, t: 3 }).length === 0);
  const t = base(), kari = guy(t, 0, 'Kari', 'Legendary Creature — Human Warrior', { p: 1, t: 3 });
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: kari.instanceId, defenderId: t.P(1).playerId }], blocks: {} };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: kari.instanceId, eventCard: kari.instanceId });
  const rag = t.P(0).deck.battlefield.find(c => (t.game.cardDefinitions[c.definitionId]?.name || c.name) === 'Ragavan');
  check('Ragavan exists, tapped', !!rag && rag.tapped === true);
  check('Ragavan is attacking the same player', !!t.game.combatState.attackers.find(a => a.instanceId === rag?.instanceId && a.defenderId === t.P(1).playerId));
}

section('Sanctum of Fruitful Harvest: X mana of one colour, X = Shrines you control');
{
  const text = 'add X mana of any one color, where X is the number of Shrines you control.';
  const r = comp(text);
  check('compiles with one colour choice', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'color', JSON.stringify(r));
  check('card is automatic', unsupportedOf('Sanctum of Fruitful Harvest', 'Legendary Enchantment — Shrine', 'At the beginning of your first main phase, ' + text).length === 0);
  const t = base(); guy(t, 0, 'Shrine A', 'Enchantment — Shrine', {}); guy(t, 0, 'Shrine B', 'Enchantment — Shrine', {}); guy(t, 1, 'Their Shrine', 'Enchantment — Shrine', {});
  t.P(0).mana.available = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }; t.P(0).mana.floating = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, manaColor0: 'U' });
  check('two blue mana (their Shrine not counted)', t.P(0).mana.available.U === 2 && t.P(0).mana.available.G === 0, JSON.stringify(t.P(0).mana.available));
  const t2 = base(); applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, manaColor0: 'G' });
  check('no Shrines: no mana', !(t2.P(0).mana.available.G > 0));
}

section('Pact Weapon: draw and reveal, the creature gets +X/+X and you lose X life (X = its mana value)');
{
  const text = 'draw a card and reveal it. The creature gets +X/+X until end of turn and you lose X life, where X is that card\'s mana value.';
  const r = comp(text);
  check('compiles', r.supported && r.effects[0].kind === 'b132C-draw-reveal', JSON.stringify(r.effects));
  check('card is automatic', unsupportedOf('Pact Weapon', 'Artifact — Equipment', 'As long as this Equipment is attached to a creature, you don\'t lose the game for having 0 or less life.\nWhenever equipped creature attacks, ' + text + '\nEquip—Discard a card.').filter(u => !/lose the game/.test(u)).length === 0, JSON.stringify(unsupportedOf('Pact Weapon', 'Artifact — Equipment', 'Whenever equipped creature attacks, ' + text)));
  const t = base(), bear = guy(t, 0, 'Bear'), h0 = t.P(0).deck.hand.length, life0 = t.P(0).life;
  topOf(t, 0, SC('Fatty', 'Creature — Beast', '', { p: 4, t: 4, cmc: 4 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: bear.instanceId, thatCard: bear.instanceId });
  check('drew one card', t.P(0).deck.hand.length === h0 + 1);
  check('creature is 6/6', pw(t, bear) === 6, `power ${pw(t, bear)}`);
  check('lost 4 life', t.P(0).life === life0 - 4, `${life0} -> ${t.P(0).life}`);
  const t2 = base(), bear2 = guy(t2, 0, 'Bear'), l2 = t2.P(0).life;
  topOf(t2, 0, SC('Plains', 'Basic Land — Plains'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, eventCard: bear2.instanceId, thatCard: bear2.instanceId });
  check('a land (mana value 0): no change, no life lost', pw(t2, bear2) === 2 && t2.P(0).life === l2);
}

section('Strength-Testing Hammer: roll d6, +X/+0, draw if greatest power');
{
  const text = 'roll a six-sided die. That creature gets +X/+0 until end of turn, where X is the result. Then if it has the greatest power or is tied for greatest power among creatures on the battlefield, draw a card.';
  const r = comp(text);
  check('compiles', r.supported && r.effects.some(e => e.kind === 'b132C-greatest-draw'), JSON.stringify(r.effects));
  check('card is automatic', unsupportedOf('Strength-Testing Hammer', 'Artifact — Equipment', 'Whenever equipped creature attacks, ' + text + '\nEquip {3}').length === 0);
  const t = base(), bear = guy(t, 0, 'Bear'), big = guy(t, 1, 'Titan', 'Creature — Giant', { p: 20, t: 20 }), h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: bear.instanceId, thatCard: bear.instanceId });
  check('a 20-power creature elsewhere: pumped by the roll but no draw', pw(t, bear) >= 3 && pw(t, bear) <= 8 && t.P(0).deck.hand.length === h0, `power ${pw(t, bear)}`);
  const t2 = base(), bear2 = guy(t2, 0, 'Bear'), g2 = t2.P(0).deck.hand.length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, eventCard: bear2.instanceId, thatCard: bear2.instanceId });
  check('alone on the battlefield: draws', t2.P(0).deck.hand.length === g2 + 1 && pw(t2, bear2) >= 3);
}

section('Minion of the Mighty: Dragon from hand enters tapped and attacking when attackers total 6+ power');
{
  const text = 'if you attacked with creatures with total power 6 or greater this combat, you may put a Dragon creature card from your hand onto the battlefield tapped and attacking.';
  const r = comp(text);
  check('compiles with the hand-card choice', r.supported && r.requirements.some(q => q.kind === 'hand-card' && /Dragon/.test(q.fitsWords)), JSON.stringify(r));
  check('Minion is fully automatic', unsupportedOf('Minion of the Mighty', 'Creature — Dragon Warrior', 'Menace\nPack tactics — Whenever this creature attacks, ' + text, { p: 4, t: 4 }).length === 0);
  const go = (power, ids) => {
    const t = base(), minion = guy(t, 0, 'Minion', 'Creature — Dragon', { p: power, t: 4 }), drake = mk(t, 0, 'hand', SC('Drake', 'Creature — Dragon', '', { p: 3, t: 3 })), bear = mk(t, 0, 'hand', SC('Bear Cub', 'Creature — Bear', '', { p: 2, t: 2 }));
    t.game.phase = 'declare-attackers';
    t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: minion.instanceId, defenderId: t.P(1).playerId }], blocks: {} };
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: minion.instanceId, eventCard: minion.instanceId, handCard0: ids(drake, bear) });
    return { t, drake, bear };
  };
  const a = go(6, d => d.instanceId);
  const d1 = a.t.P(0).deck.battlefield.find(c => c.instanceId === a.drake.instanceId);
  check('6 power: the Dragon is on the battlefield, tapped and attacking', !!d1 && d1.tapped && !!a.t.game.combatState.attackers.find(x => x.instanceId === a.drake.instanceId));
  const b = go(5, d => d.instanceId);
  check('5 power: nothing enters', !b.t.P(0).deck.battlefield.find(c => c.instanceId === b.drake.instanceId));
  const t3 = base(), drake3 = mk(t3, 0, 'hand', SC('Drake', 'Creature — Dragon', '', { p: 3, t: 3 })), bear3 = mk(t3, 0, 'hand', SC('Bear Cub', 'Creature — Bear', '', { p: 2, t: 2 }));
  const fw = r.requirements.find(q => q.kind === 'hand-card').fitsWords, dd = c => t3.game.cardDefinitions[c.definitionId];
  check('the hand choice fits the Dragon card only (the choice is optional, made as it resolves)', cardFitsWords(dd(drake3), fw) && !cardFitsWords(dd(bear3), fw), fw);
}

section('Oblivion Stone: "each nonland permanent without a fate counter on it", then all fate counters go');
{
  const text = 'Destroy each nonland permanent without a fate counter on it, then remove all fate counters from all permanents.';
  const r = comp(text);
  check('compiles', r.supported && r.effects[0].kind === 'zone-each' && /nctrk:fate/.test(r.effects[0].filter), JSON.stringify(r.effects));
  check('card is automatic', unsupportedOf('Oblivion Stone', 'Artifact', '{4}, {T}: Put a fate counter on target permanent.\n{5}, {T}, Sacrifice this artifact: ' + text).length === 0, JSON.stringify(unsupportedOf('Oblivion Stone', 'Artifact', '{4}, {T}: Put a fate counter on target permanent.\n{5}, {T}, Sacrifice this artifact: ' + text)));
  const t = base(), a = guy(t, 0, 'Marked Bear'), b = guy(t, 1, 'Plain Bear'), c = guy(t, 1, 'Relic', 'Artifact', {}), land = guy(t, 1, 'Home', 'Land', {});
  a.counters = { fate: 1 };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const on = (i, x) => t.P(i).deck.battlefield.some(q => q.instanceId === x.instanceId);
  check('the fate-countered creature survives and loses its counter', on(0, a) && !(a.counters?.fate > 0), JSON.stringify(a.counters));
  check('other nonland permanents are destroyed, the land stays', !on(1, b) && !on(1, c) && on(1, land));
  const r2 = comp('Destroy all creatures without flying.');
  const t2 = base(), f = guy(t2, 0, 'Bird', 'Creature — Bird', { p: 1, t: 1 }), g = guy(t2, 1, 'Cat', 'Creature — Cat', { p: 1, t: 1 });
  f.keywords = ['Flying']; t2.game.cardDefinitions[f.definitionId].keywords = ['Flying'];
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null });
  check('"without flying": the flier lives, the Cat dies', t2.P(0).deck.battlefield.some(q => q.instanceId === f.instanceId) && !t2.P(1).deck.battlefield.some(q => q.instanceId === g.instanceId));
}

section('Through the Forest Gate: look at twenty, any number of lands tapped, shuffle, gain 8');
{
  const text = 'Look at the top twenty cards of your library, put any number of land cards from among them onto the battlefield tapped, then shuffle. You gain 8 life.';
  const r = comp(text);
  check('compiles as a 20-card dig with any number of lands', r.supported && r.effects[0].kind === 'dig' && r.effects[0].amount === 20 && r.effects[0].picks[0].max === 99 && r.effects[0].picks[0].tapped, JSON.stringify(r.effects));
  check('the spell is automatic', unsupportedOf('Through the Forest Gate', 'Sorcery', text).length === 0);
  const t = base(), l1 = topOf(t, 0, SC('Forest', 'Basic Land — Forest')), l2 = topOf(t, 0, SC('Plains', 'Basic Land — Plains')), life0 = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[l1.instanceId, l2.instanceId]], rest: [] } });
  const on = x => t.P(0).deck.battlefield.find(c => c.instanceId === x.instanceId);
  check('both lands enter tapped', on(l1)?.tapped && on(l2)?.tapped);
  check('8 life gained', t.P(0).life === life0 + 8);
}

section('Scale Up: "becomes a green Wurm with base power and toughness 6/4" (and the overloaded "each" form)');
{
  const r = comp('Until end of turn, target creature you control becomes a green Wurm with base power and toughness 6/4.');
  check('target form keeps "you control"', r.supported && r.requirements[0].scope === 'target creature you control' && (r.effects[0].replaceSubtypes || r.effects[0].kind === 'b143B-becomes' /* batch 33: creature types replaced there */), JSON.stringify(r));
  const t = base(), mine = guy(t, 0, 'Bear', 'Creature — Bear', { p: 2, t: 2 }), other = guy(t, 0, 'Cub', 'Creature — Bear', { p: 1, t: 1 }), theirs = guy(t, 1, 'Foe', 'Creature — Bear', { p: 2, t: 2 });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: mine.instanceId });
  check('target becomes 6/4 Wurm', pw(t, mine) === 6 && /Wurm/.test(definitionFor(t.game, mine).typeLine) && !/Bear/.test(definitionFor(t.game, mine).typeLine) && pw(t, other) === 1);
  const r2 = comp('Until end of turn, each creature you control becomes a green Wurm with base power and toughness 6/4.');
  check('overloaded form compiles', r2.supported && r2.effects[0].kind === 'b132C-animate-each', JSON.stringify(r2));
  applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: null });
  check('each of mine is 6 power, theirs untouched', pw(t, other) === 6 && pw(t, mine) === 6 && pw(t, theirs) === 2);
}

section('Mind into Matter: draw X, then may put a permanent card with mana value X or less from hand onto the battlefield tapped');
{
  const text = 'Draw X cards. Then you may put a permanent card with mana value X or less from your hand onto the battlefield tapped.';
  const r = comp(text);
  check('compiles, offering the cards about to be drawn', r.supported && r.requirements.some(q => q.kind === 'hand-card' && q.plusDrawAmount === 'X'), JSON.stringify(r));
  const fw = r.requirements.find(q => q.kind === 'hand-card').fitsWords;
  const t = base(), cheap = mk(t, 0, 'hand', SC('Cheap', 'Artifact', '', { cmc: 2 })), dear = mk(t, 0, 'hand', SC('Dear', 'Artifact', '', { cmc: 5 })), spell = mk(t, 0, 'hand', SC('Bolt', 'Instant', '', { cmc: 1 })), land = mk(t, 0, 'hand', SC('Plains', 'Basic Land — Plains'));
  const f = (c, x) => cardFitsWords(t.game.cardDefinitions[c.definitionId], fw.replace(/\bX\b/, String(x)));
  check('fits: permanent cards of mana value 3 or less (a land too), not an instant, not a 5', f(cheap, 3) && f(land, 3) && !f(spell, 3) && !f(dear, 3));
  const h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 3, handCard1: cheap.instanceId });
  check('drew 3 and put the chosen card onto the battlefield tapped', t.P(0).deck.hand.length === h0 - 1 + 3 && t.P(0).deck.battlefield.find(c => c.instanceId === cheap.instanceId)?.tapped === true);
  const t2 = base(), x1 = topOf(t2, 0, SC('Drawn Relic', 'Artifact', '', { cmc: 1 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, X: 1, handCard1: x1.instanceId });
  check('a card drawn by the spell itself can be the one put onto the battlefield', t2.P(0).deck.battlefield.some(c => c.instanceId === x1.instanceId));
}

section('Nameless Inversion: +3/-3 and loses all creature types (land types stay)');
{
  const r = comp('Target creature gets +3/-3 and loses all creature types until end of turn.');
  check('compiles to the pump and the type loss on one target', r.supported && r.effects.length === 2 && r.effects[0].bind === r.effects[1].bind, JSON.stringify(r.effects));
  const t = base(), elf = guy(t, 1, 'Elf', 'Creature — Elf Druid', { p: 2, t: 5 }), dryad = guy(t, 1, 'Dryad', 'Land Creature — Forest Dryad', { p: 1, t: 5 });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: elf.instanceId });
  check('the Elf is 5/2 with no creature types', pw(t, elf) === 5 && definitionFor(t.game, elf).typeLine === 'Creature', definitionFor(t.game, elf).typeLine);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: dryad.instanceId });
  check('a Forest Dryad keeps its land type Forest', definitionFor(t.game, dryad).typeLine === 'Land Creature — Forest', definitionFor(t.game, dryad).typeLine);
}

section('Broadside Bombardiers: damage equal to 2 plus the sacrificed permanent\'s mana value');
{
  const r = comp("This creature deals damage equal to 2 plus the sacrificed permanent's mana value to any target.");
  check('compiles with an any-target', r.supported && r.requirements.length === 1 && r.requirements[0].scope === 'any target', JSON.stringify(r));
  check('the card reads (its Boast cost sacrifices a creature or artifact)', unsupportedOf('Broadside Bombardiers', 'Creature — Goblin Pirate', "Menace, haste\nBoast — Sacrifice another creature or artifact: This creature deals damage equal to 2 plus the sacrificed permanent's mana value to any target. (Activate only if this creature attacked this turn and only once each turn.)", { p: 3, t: 3 }).every(u => /^Static: Boast/.test(u)));
  const t = base(), bomb = guy(t, 0, 'Bombardiers', 'Creature — Goblin Pirate', { p: 3, t: 3 }), life0 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: bomb.instanceId, sacrificedManaValue: 3, target0: t.P(1).playerId });
  check('a mana value 3 permanent: 5 damage to the opponent', t.P(1).life === life0 - 5, `${life0} -> ${t.P(1).life}`);
  const t2 = base(), b2 = guy(t2, 0, 'Bombardiers', 'Creature — Goblin Pirate', { p: 3, t: 3 }), l2 = t2.P(1).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: b2.instanceId, sacrificedManaValue: 0, target0: t2.P(1).playerId });
  check('a token (mana value 0): still 2 damage', t2.P(1).life === l2 - 2, `${l2} -> ${t2.P(1).life}`);
}

section('Gold Rush: Treasure, then up to one target creature gets +2/+2 for each Treasure you control');
{
  const text = 'Create a Treasure token. Until end of turn, up to one target creature gets +2/+2 for each Treasure you control.';
  const r = comp(text);
  check('compiles with an optional target', r.supported && r.requirements[0].optional === true && r.effects.some(e => e.kind === 'b132C-x-times'), JSON.stringify(r));
  const t = base(), bear = guy(t, 0, 'Bear'), old = guy(t, 0, 'Old Treasure', 'Token Artifact — Treasure', {}), theirs = guy(t, 1, 'Their Treasure', 'Token Artifact — Treasure', {});
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: bear.instanceId });
  check('two Treasures of mine (one new): +4/+4, theirs not counted', pw(t, bear) === 6, `power ${pw(t, bear)}`);
  const t2 = base(), bear2 = guy(t2, 0, 'Bear');
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('no target chosen: nothing is pumped, the Treasure is still made', pw(t2, bear2) === 2 && t2.P(0).deck.battlefield.filter(c => /Treasure/.test(c.name || t2.game.cardDefinitions[c.definitionId]?.name || '')).length >= 1);
}

section('Balthor the Defiled: each player returns their black and red creature cards');
{
  const r = comp('Each player returns all black and all red creature cards from their graveyard to the battlefield.');
  check('compiles', r.supported && r.effects[0].kind === 'b132C-each-return' && r.effects[0].colors.join() === 'B,R', JSON.stringify(r.effects));
  const t = base(), mkg = (i, name, type, colors) => mk(t, i, 'graveyard', SC(name, type, '', { colors, p: 1, t: 1 }));
  const a = mkg(0, 'Black Mine', 'Creature — Zombie', ['B']), b = mkg(0, 'Green Mine', 'Creature — Elf', ['G']), c = mkg(1, 'Red Theirs', 'Creature — Goblin', ['R']), d = mkg(1, 'Black Aura', 'Enchantment — Aura', ['B']), e = mkg(1, 'Gold Theirs', 'Creature — Human', ['B', 'G']);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const on = (i, x) => t.P(i).deck.battlefield.some(q => q.instanceId === x.instanceId);
  check('black and red creatures return under their own player; a multicolour one counts', on(0, a) && on(1, c) && on(1, e));
  check('green creature and the non-creature stay', !on(0, b) && !on(1, d) && t.P(0).deck.graveyard.some(q => q.instanceId === b.instanceId));
}

section('Resolute Archangel: life total below the starting life total becomes the starting life total');
{
  const r = comp('if your life total is less than your starting life total, it becomes equal to your starting life total.');
  check('compiles with the condition', r.supported && r.effects[0].kind === 'condition' && r.effects[1].kind === 'b132C-start-life', JSON.stringify(r.effects));
  const t = base(), start = Number(t.game.rules?.startingLife || 40);
  t.P(0).life = 7; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('7 life becomes the starting life total', t.P(0).life === start, `${t.P(0).life} vs ${start}`);
  t.P(0).life = start + 15; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('life above the starting total is left alone', t.P(0).life === start + 15);
}

section('Fathom Fleet Swordjack: damage to the player it attacks equal to the number of artifacts you control');
{
  const r = comp("It deals damage to the player or planeswalker it's attacking equal to the number of artifacts you control.");
  check('compiles', r.supported && r.effects[0].kind === 'b114-attacked-damage' && typeof r.effects[0].amount === 'object', JSON.stringify(r.effects));
  check('the card reads', unsupportedOf('Fathom Fleet Swordjack', 'Creature — Human Pirate', "Whenever this creature attacks, it deals damage to the player or planeswalker it's attacking equal to the number of artifacts you control.", { p: 3, t: 3 }).length === 0);
  const t = base(), sj = guy(t, 0, 'Swordjack', 'Creature — Human Pirate', { p: 3, t: 3 }); guy(t, 0, 'Relic A', 'Artifact', {}); guy(t, 0, 'Relic B', 'Artifact', {}); guy(t, 1, 'Their Relic', 'Artifact', {});
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: sj.instanceId, defenderId: t.P(1).playerId }], blocks: {} };
  const life0 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sj.instanceId, eventCard: sj.instanceId });
  check('2 artifacts of mine: 2 damage to the defending player', t.P(1).life === life0 - 2, `${life0} -> ${t.P(1).life}`);
}

done();
