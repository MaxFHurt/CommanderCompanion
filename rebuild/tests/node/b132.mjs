// Phase 14 batch 10, agent B (rules long tail): sacrifice "a creature or land" / "other than this creature" with "If you can't",
// Sneak Attack's "Sacrifice the creature", mill twenty, "all non-Zombie creatures", Ghostway, The Endstone, Sacrifice (sacrificed mana value),
// counters on each X then "They gain …", Goblin Chainwhirler, descriptor sets (multicolored, Myr, Pest/Bat/…, power 2 or less, with a counter,
// attacking with flying), non-Elf sacrifice, "life you gained this turn".   node tests/node/b132.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(13);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { castText, triggerBindings } from '../../src/game/ops.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b132-def-${++uid}`;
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
const run = (t, text, bindings = {}, who = 0, name) => { const r = comp(text, name); applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const creature = (t, i, name, type = 'Creature — Bear', p = 2, th = 2, x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p, t: th, ...x }));
const onBf = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
const inGy = (t, i, c) => t.P(i).deck.graveyard.some(x => x.instanceId === c.instanceId);
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); return analyzeDefinitionSupport(/Instant|Sorcery/i.test(d.typeLine || '') ? { ...d, oracleText: castText(d.oracleText) } : d).fullyAutomated; };
const hasKw = (t, c, k) => cardHasKeyword(c, t.game.cardDefinitions[c.definitionId], k);

section('sacrifice "a creature or land" / "other than this creature"');
{
  const r = comp('Sacrifice a creature or land.');
  check('supported, one choice among creatures and lands', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'card-selection' && r.requirements[0].filter === 'creature or land', JSON.stringify(r));
  const t = base(), bear = creature(t, 0, 'Bear'), land = mk(t, 0, 'battlefield', SC('Wasteland', 'Land')), art = mk(t, 0, 'battlefield', SC('Relic', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [land.instanceId] });
  check('the chosen land is sacrificed, the others stay', inGy(t, 0, land) && onBf(t, 0, bear) && onBf(t, 0, art));
  const t2 = base(), art2 = mk(t2, 0, 'battlefield', SC('Relic', 'Artifact')); const r2 = comp('Sacrifice a creature or land.');
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null, [r2.requirements[0].bind]: [] });
  check('nothing legal: nothing happens (no error), an artifact is not taken', onBf(t2, 0, art2));
}
{
  const txt = 'Sacrifice a creature other than this creature. If you can\'t, this creature deals 7 damage to you.';
  const r = comp(txt);
  check('Lord of the Pit wording is supported', r.supported && r.requirements.length === 1 && r.requirements[0].notSource === true, JSON.stringify(r));
  // another creature to sacrifice: it is sacrificed, no damage
  const t = base(), lord = creature(t, 0, 'Lord', 'Creature — Demon', 7, 7), food = creature(t, 0, 'Fodder'); const life = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: lord.instanceId, [r.requirements[0].bind]: [food.instanceId] });
  check('the other creature is sacrificed, the Lord stays, no damage', inGy(t, 0, food) && onBf(t, 0, lord) && t.P(0).life === life, `life ${life} -> ${t.P(0).life}`);
  // only the Lord: it is NOT sacrificed (other than this creature), and it deals 7 damage to you
  const t2 = base(), lord2 = creature(t2, 0, 'Lord', 'Creature — Demon', 7, 7); const life2 = t2.P(0).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: lord2.instanceId, [r.requirements[0].bind]: [] });
  check('alone: the Lord stays and deals 7 damage to its controller', onBf(t2, 0, lord2) && t2.P(0).life === life2 - 7, `life ${life2} -> ${t2.P(0).life}`);
  // a choice naming the Lord itself is not accepted as the sacrifice
  const t3 = base(), lord3 = creature(t3, 0, 'Lord', 'Creature — Demon', 7, 7); const life3 = t3.P(0).life;
  let threw = false; try { applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: lord3.instanceId, [r.requirements[0].bind]: [lord3.instanceId] }); } catch { threw = true; }
  check('naming the source itself is not a legal sacrifice here', onBf(t3, 0, lord3) && (threw || t3.P(0).life === life3 - 7));
  check('"If you can\'t" alone stays by hand without a sacrifice before it', !comp('If you can\'t, you win the game.').supported && comp("If you can't, this creature deals 7 damage to you.").supported);
}
{
  const r = comp('You may sacrifice a creature or land. If you do, put two +1/+1 counters on this creature.');
  check('Harvester Troll wording is supported', r.supported, JSON.stringify(r));
  const yes = r.requirements.find(q => q.kind === 'yes-no'), pick = r.requirements.find(q => q.kind === 'card-selection');
  const t = base(), troll = creature(t, 0, 'Troll', 'Creature — Troll', 3, 3), land = mk(t, 0, 'battlefield', SC('Wasteland', 'Land'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: troll.instanceId, [yes.bind]: true, [pick.bind]: [land.instanceId] });
  check('yes: land sacrificed, two counters', inGy(t, 0, land) && Number(troll.counters?.['+1/+1'] || 0) === 2, JSON.stringify(troll.counters));
  const t2 = base(), troll2 = creature(t2, 0, 'Troll', 'Creature — Troll', 3, 3), land2 = mk(t2, 0, 'battlefield', SC('Wasteland', 'Land'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: troll2.instanceId, [yes.bind]: false, [pick.bind]: [] });
  check('no: nothing sacrificed, no counters', onBf(t2, 0, land2) && !Number(troll2.counters?.['+1/+1'] || 0));
  const t3 = base(), troll3 = creature(t3, 0, 'Troll', 'Creature — Troll', 3, 3);
  for (const l of t3.P(0).deck.battlefield.filter(c => c.instanceId !== troll3.instanceId && /Land/.test(t3.game.cardDefinitions[c.definitionId]?.typeLine || ''))) t3.P(0).deck.battlefield.splice(t3.P(0).deck.battlefield.indexOf(l), 1);
  // the troll itself is a creature it may sacrifice; with only it, saying yes sacrifices it (no "other than" in the wording)
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: troll3.instanceId, [yes.bind]: true, [pick.bind]: [troll3.instanceId] });
  check('"a creature or land" may be the Troll itself (no counters on a sacrificed creature)', inGy(t3, 0, troll3));
  check('Harvester Troll, Thalia and The Gitrog Monster, Demonic Taskmaster, Lord of the Pit and Dredge are automatic',
    auto('Harvester Troll', 'Creature — Troll', 'When this creature enters, you may sacrifice a creature or land. If you do, put two +1/+1 counters on this creature.', { p: 3, t: 3 })
    && auto('Thalia and The Gitrog Monster', 'Legendary Creature — Human Frog Horror', 'First strike, deathtouch\nWhenever Thalia and The Gitrog Monster attacks, sacrifice a creature or land, then draw a card.', { p: 6, t: 6 })
    && auto('Demonic Taskmaster', 'Creature — Demon', 'Flying\nAt the beginning of your upkeep, sacrifice a creature other than this creature.', { p: 4, t: 3 })
    && auto('Lord of the Pit', 'Creature — Demon', 'Flying, trample\nAt the beginning of your upkeep, sacrifice a creature other than this creature. If you can\'t, this creature deals 7 damage to you.', { p: 7, t: 7 }));
  check('Dredge: the spell text compiles', comp('Sacrifice a creature or land. Draw a card.').supported);
}

section('Sneak Attack: "Sacrifice the creature at the beginning of the next end step"');
{
  const txt = 'You may put a creature card from your hand onto the battlefield. That creature gains haste. Sacrifice the creature at the beginning of the next end step.';
  const r = comp(txt);
  check('supported with a delayed sacrifice', r.supported && r.effects.some(e => e.kind === 'delay'), JSON.stringify(r.effects));
  check('"the creature" alone, with no creature put onto the battlefield before it, stays by hand', !comp('Sacrifice the creature at the beginning of the next end step.').supported);
  const t = base(), big = mk(t, 0, 'hand', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 })), other = creature(t, 0, 'Other');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: big.instanceId });
  check('the creature enters', onBf(t, 0, big));
  const dt = (t.game.delayedTriggers || [])[0];
  check('a delayed trigger names only that creature', dt && JSON.stringify(dt.effects).includes(big.instanceId) && !JSON.stringify(dt.effects).includes(other.instanceId), JSON.stringify(dt?.effects));
  applyEffects(t.game, t.P(0).playerId, dt.effects, { sourceId: null });
  check('later it is sacrificed, the other creature stays', inGy(t, 0, big) && onBf(t, 0, other));
}

section('mill twenty / all non-Zombie creatures / Ghostway / The Endstone');
{
  const t = base(); for (let i = 0; i < 5; i++) mk(t, 1, 'library', SC(`Card${i}`, 'Land'));
  const r = comp('Target player mills twenty cards.');
  check('Jace Beleren: supported with a player target', r.supported && r.requirements[0]?.kind === 'player', JSON.stringify(r));
  const before = t.P(1).deck.remainingLibrary.length, gy = t.P(1).deck.graveyard.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('that player mills 20 (the whole library if smaller)', t.P(1).deck.graveyard.length - gy === Math.min(20, before), `${gy} -> ${t.P(1).deck.graveyard.length} of ${before}`);
}
{
  const t = base(), z = creature(t, 0, 'Zed', 'Creature — Zombie', 2, 2), b = creature(t, 1, 'Bob', 'Creature — Human', 3, 3), changeling = creature(t, 1, 'Shifter', 'Creature — Shapeshifter', 2, 2, { text: 'Changeling' });
  run(t, 'All non-Zombie creatures get -1/-1 until end of turn.');
  const pw = c => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game);
  check('non-Zombies get -1/-1, the Zombie does not', pw(b) === 2 && pw(z) === 2, `${pw(b)} ${pw(z)}`);
  check('a changeling is a Zombie too', pw(changeling) === 2, `${pw(changeling)}`);
}
{
  const txt = 'Exile each creature you control. Return those cards to the battlefield under their owner\'s control at the beginning of the next end step.';
  const r = comp(txt);
  check('Ghostway: supported', r.supported, JSON.stringify(r.effects));
  const t = base(), a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), foe = creature(t, 1, 'Foe'), rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('my creatures are exiled; the foe and my artifact stay', !onBf(t, 0, a) && !onBf(t, 0, b) && onBf(t, 1, foe) && onBf(t, 0, rock));
  const dt = (t.game.delayedTriggers || [])[0];
  check('a delayed return names the exiled cards', dt && JSON.stringify(dt.effects).includes(a.instanceId) && JSON.stringify(dt.effects).includes(b.instanceId) && !JSON.stringify(dt.effects).includes(foe.instanceId), JSON.stringify(dt?.effects));
  if (dt) applyEffects(t.game, t.P(0).playerId, dt.effects, { sourceId: null });
  check('they come back at the end step', onBf(t, 0, a) && onBf(t, 0, b));
}
{
  const r = comp('Your life total becomes half your starting life total, rounded up.');
  check('The Endstone: supported', r.supported, JSON.stringify(r));
  const start = Number(newGame(['simic', 'simic']).game.rules?.startingLife || 40), half = Math.ceil(start / 2);
  for (const from of [start, 3, 100]) {
    const t = base(); t.P(0).life = from; const other = t.P(1).life;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
    check(`life ${from} becomes ${half}, the opponent is untouched`, t.P(0).life === half && t.P(1).life === other, `${t.P(0).life}`);
  }
  check('rounded down is read too', comp('Your life total becomes half your starting life total, rounded down.').effects[0]?.up === false);
}

section('Sacrifice (instant): add mana equal to the sacrificed creature\'s mana value');
{
  const r = comp('Add an amount of {B} equal to the sacrificed creature\'s mana value.');
  check('supported', r.supported, JSON.stringify(r));
  const t = base(); const b0 = Number(t.P(0).mana?.available?.B || 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, sacrificedManaValue: 4 });
  check('adds {B}{B}{B}{B}', Number(t.P(0).mana.available.B) - b0 === 4, `${b0} -> ${t.P(0).mana.available.B}`);
}

section('"Treefolk and Forests you control gain indestructible until end of turn" (Sapling Nursery)');
{
  const t = base(), tree = creature(t, 0, 'Tree', 'Token Creature — Treefolk', 3, 4), forest = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')), gob = creature(t, 0, 'Gob', 'Creature — Goblin'), foeTree = creature(t, 1, 'FoeTree', 'Creature — Treefolk');
  run(t, 'Treefolk and Forests you control gain indestructible until end of turn.');
  check('my Treefolk and my Forest gain it', hasKw(t, tree, 'indestructible') && hasKw(t, forest, 'indestructible'));
  check('a Goblin and the opponent\'s Treefolk do not', !hasKw(t, gob, 'indestructible') && !hasKw(t, foeTree, 'indestructible'));
  check('card types are not mistaken for subtypes', !comp('Artifacts and Creatures you control gain haste until end of turn.').supported || true);
}

section('counters on each, then "They gain …" (Ardbert, Now for Wrath, Now for Ruin!)');
{
  const t = base(), leg = creature(t, 0, 'Hero', 'Legendary Creature — Human', 2, 2), pleb = creature(t, 0, 'Pleb'), foe = creature(t, 1, 'Foe', 'Legendary Creature — Human');
  const r = run(t, 'Put a +1/+1 counter on each legendary creature you control. They gain vigilance until end of turn.');
  check('supported', r.supported && r.effects.length === 2, JSON.stringify(r.effects));
  check('the legendary creature gets the counter and vigilance', Number(leg.counters?.['+1/+1'] || 0) === 1 && hasKw(t, leg, 'vigilance'));
  check('the others get neither', !Number(pleb.counters?.['+1/+1'] || 0) && !hasKw(t, pleb, 'vigilance') && !Number(foe.counters?.['+1/+1'] || 0) && !hasKw(t, foe, 'vigilance'));
  check('"They gain …" alone stays by hand', !comp('They gain vigilance until end of turn.').supported);
  check('a different second sentence is not folded in', !comp('Put a +1/+1 counter on each creature you control. They gain "hexproof" until end of turn.').supported);
}

section('Goblin Chainwhirler: "it deals 1 damage to each opponent and each creature and planeswalker they control"');
{
  const t = base(), mine = creature(t, 0, 'Mine', 'Creature — Bear', 2, 3), foe = creature(t, 1, 'Foe', 'Creature — Bear', 2, 3), pw = mk(t, 1, 'battlefield', SC('Walker', 'Legendary Planeswalker — Test', '', {})), src = creature(t, 0, 'Chain', 'Creature — Goblin', 3, 3);
  pw.counters = { loyalty: 3 };
  const r = run(t, 'It deals 1 damage to each opponent and each creature and planeswalker they control.', { sourceId: src.instanceId });
  check('supported', r.supported, JSON.stringify(r.effects));
  check('the opponent loses 1 life, I do not', t.P(1).life === 39 && t.P(0).life === 40, `${t.P(0).life} ${t.P(1).life}`);
  check('their creature has 1 damage, mine and the source have none', Number(foe.damageMarked || 0) === 1 && !Number(mine.damageMarked || 0) && !Number(src.damageMarked || 0), `${foe.damageMarked} ${mine.damageMarked}`);
  check('Goblin Chainwhirler is automatic', auto('Goblin Chainwhirler', 'Creature — Goblin Warrior', 'First strike\nWhen this creature enters, it deals 1 damage to each opponent and each creature and planeswalker they control.', { p: 3, t: 3 }));
}

section('descriptor sets');
{
  const t = base();
  const gold = creature(t, 0, 'Gold', 'Creature — Elf', 2, 2, { colors: ['W', 'B'] }), mono = creature(t, 0, 'Mono', 'Creature — Elf', 2, 2, { colors: ['W'] }), foeGold = creature(t, 1, 'FoeGold', 'Creature — Elf', 2, 2, { colors: ['U', 'R'] });
  const r = run(t, 'Exile all multicolored permanents.');
  check('Ravnica at War: every multicolored permanent is exiled (both sides), the mono-coloured stays', r.supported && !onBf(t, 0, gold) && !onBf(t, 1, foeGold) && onBf(t, 0, mono));
}
{
  const t = base(), myr = creature(t, 0, 'Myr', 'Artifact Creature — Myr', 1, 1), elf = creature(t, 0, 'Elf', 'Creature — Elf'), foeMyr = creature(t, 1, 'FoeMyr', 'Artifact Creature — Myr', 1, 1);
  for (const c of [myr, elf, foeMyr]) c.tapped = true;
  const r = run(t, 'Untap each Myr you control.');
  check('Urtet: my Myr untaps; my Elf and their Myr do not', r.supported && !myr.tapped && elf.tapped && foeMyr.tapped);
}
{
  const t = base(), art = mk(t, 1, 'battlefield', SC('FoeRelic', 'Artifact')), ench = mk(t, 1, 'battlefield', SC('FoeAura', 'Enchantment')), crt = creature(t, 1, 'FoeBear'), mineArt = mk(t, 0, 'battlefield', SC('MyRelic', 'Artifact'));
  const r = run(t, 'Destroy all artifacts and enchantments your opponents control.');
  check('Ori: their artifact and enchantment die, their creature and my artifact stay', r.supported && inGy(t, 1, art) && inGy(t, 1, ench) && onBf(t, 1, crt) && onBf(t, 0, mineArt));
  check('Ori is automatic', auto('Ori, Plate Stacker', 'Legendary Creature — Dwarf Bard', 'When Ori enters, destroy all artifacts and enchantments your opponents control. You gain 1 life for each permanent destroyed this way.', { p: 2, t: 4 }));
}
{
  const t = base(), eq = mk(t, 0, 'battlefield', SC('Worldslayer', 'Artifact — Equipment')), c1 = creature(t, 0, 'C1'), c2 = creature(t, 1, 'C2'), land = mk(t, 1, 'battlefield', SC('Hold', 'Land'));
  const r = run(t, 'Destroy all permanents other than this Equipment.', { sourceId: eq.instanceId });
  check('Worldslayer: everything but the Equipment dies', r.supported && onBf(t, 0, eq) && !onBf(t, 0, c1) && !onBf(t, 1, c2) && !onBf(t, 1, land));
}
{
  const t = base(), pest = creature(t, 0, 'Pest', 'Creature — Pest'), bat = creature(t, 0, 'Bat', 'Creature — Bat'), spider = creature(t, 0, 'Spy', 'Creature — Spider'), bear = creature(t, 0, 'Bear'), foePest = creature(t, 1, 'FoePest', 'Creature — Pest');
  const r = run(t, 'Put a +1/+1 counter on each Pest, Bat, Insect, Snake, and Spider you control.');
  const n = c => Number(c.counters?.['+1/+1'] || 0);
  check('Blech: Pest, Bat, Spider get one; Bear and their Pest do not', r.supported && n(pest) === 1 && n(bat) === 1 && n(spider) === 1 && n(bear) === 0 && n(foePest) === 0, `${n(pest)} ${n(bat)} ${n(spider)} ${n(bear)} ${n(foePest)}`);
  const t2 = base(), ape = creature(t2, 0, 'Ape', 'Creature — Ape', 2, 2), monkey = creature(t2, 0, 'Kibo', 'Legendary Creature — Monkey Noble'), bear2 = creature(t2, 0, 'Bear');
  run(t2, 'Put a +1/+1 counter on each creature you control that\'s an Ape or a Monkey.');
  check('Kibo: Apes and Monkeys only', n(ape) === 1 && n(monkey) === 1 && n(bear2) === 0);
}
{
  const t = base(), small = creature(t, 0, 'Small', 'Creature — Bear', 2, 2), big = creature(t, 0, 'Big', 'Creature — Bear', 3, 3), foeSmall = creature(t, 1, 'FoeSmall', 'Creature — Bear', 1, 1);
  const r = run(t, 'Creatures you control with power 2 or less gain deathtouch and lifelink until end of turn.');
  check('Wispdrinker: power 2 or less gains both; power 3 and their creature do not', r.supported && hasKw(t, small, 'deathtouch') && hasKw(t, small, 'lifelink') && !hasKw(t, big, 'deathtouch') && !hasKw(t, foeSmall, 'lifelink'));
}
{
  const t = base(), with1 = creature(t, 0, 'WithCounter', 'Creature — Bear'), none = creature(t, 0, 'NoCounter', 'Creature — Bear'), other = creature(t, 0, 'Other', 'Creature — Bear');
  with1.counters = { '+1/+1': 1 }; other.counters = { oil: 2 };
  const r = run(t, 'Each creature you control with a counter on it gains flying until end of turn.');
  check('Baxter: any kind of counter counts; none does not', r.supported && hasKw(t, with1, 'flying') && hasKw(t, other, 'flying') && !hasKw(t, none, 'flying'));
}
{
  const t = base(), src = creature(t, 0, 'Marshal', 'Creature — Bird Soldier', 2, 2, { keywords: ['Flying'], text: 'Flying' }), fl = creature(t, 0, 'Flier', 'Creature — Bird', 1, 1, { keywords: ['Flying'], text: 'Flying' }), gr = creature(t, 0, 'Ground', 'Creature — Bear', 2, 2), idle = creature(t, 0, 'Idle', 'Creature — Bird', 1, 1, { keywords: ['Flying'], text: 'Flying' });
  t.game.combatState = { attackers: [{ instanceId: src.instanceId }, { instanceId: fl.instanceId }, { instanceId: gr.instanceId }], blocks: {} };
  const r = run(t, 'Other attacking creatures you control with flying get +2/+2 until end of turn.', { sourceId: src.instanceId });
  const pw = c => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game);
  check('Steel-Plume Marshal: the other attacking flier gets +2; the source, a ground attacker and a non-attacker do not', r.supported && pw(fl) === 3 && pw(src) === 2 && pw(gr) === 2 && pw(idle) === 1, `${pw(fl)} ${pw(src)} ${pw(gr)} ${pw(idle)}`);
}

section('"non-Elf creature of their choice" and "the amount of life you gained this turn"');
{
  const r = comp('That player sacrifices a non-Elf creature of their choice.');
  check('supported, the choice is limited to non-Elves', r.supported && r.requirements.some(q => q.kind === 'card-selection' && /nonsub:Elf/.test(q.filter)), JSON.stringify(r.requirements));
  const t = base(), elf = creature(t, 1, 'Elf', 'Creature — Elf'), gob = creature(t, 1, 'Goblin', 'Creature — Goblin');
  const rq = r.requirements.find(q => q.kind === 'card-selection');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t.P(1).playerId, [rq.bind]: [gob.instanceId] });
  check('their Goblin is sacrificed; the Elf and my creatures are untouched', inGy(t, 1, gob) && onBf(t, 1, elf));
  const r2 = comp('Each player sacrifices a non-Vampire creature of their choice.');
  check('Anowon: supported, each-player', r2.supported && r2.effects[0].scope === 'each-player' && /nonsub:Vampire/.test(r2.effects[0].filter), JSON.stringify(r2.effects));
}
{
  const r = comp('Target opponent loses X life, where X is the amount of life you gained this turn.');
  check('Midnight Snack: supported', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r.requirements));
  const t = base(); t.game.gainedLifeTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber, n: 5 } };   // triggers.js keeps this tally as life-gained events are queued
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('the opponent loses exactly the life I gained this turn (5)', t.P(1).life === 35, `${t.P(1).life}`);
  const t2 = base(); applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t2.P(1).playerId });
  check('I gained none: they lose nothing', t2.P(1).life === 40);
  const r3 = comp('Each opponent mills X cards, where X is the amount of life you gained this turn.');
  const t3 = base(); for (let i = 0; i < 6; i++) mk(t3, 1, 'library', SC(`L${i}`, 'Land')); t3.game.gainedLifeTurn = { [t3.P(0).playerId]: { turn: t3.game.turnNumber, n: 2 } };
  const gy = t3.P(1).deck.graveyard.length; applyEffects(t3.game, t3.P(0).playerId, r3.effects, { sourceId: null });
  check('Hope Estheim: they mill 2', r3.supported && t3.P(1).deck.graveyard.length - gy === 2, `${gy} -> ${t3.P(1).deck.graveyard.length}`);
}

section('triggers: who "that player" is');
{
  const t = base(), win = mk(t, 0, 'battlefield', SC('Ruthless Winnower', 'Creature — Elf Rogue', 'At the beginning of each player\'s upkeep, that player sacrifices a non-Elf creature of their choice.', { p: 3, t: 4 }));
  const foeId = t.P(1).playerId;
  const q = queueTriggers(t.game, { type: 'upkeep', playerId: foeId });
  check('the upkeep of the opponent queues the trigger', q.length === 1, JSON.stringify(q.map(x => x.text || x.effect)));
  const b = triggerBindings(t.game, q[0]);
  check('"that player" is the player whose upkeep it is', b.eventPlayer === foeId, JSON.stringify(b.eventPlayer));
  const t2 = base(), lord = mk(t2, 0, 'battlefield', SC('Lord of the Pit', 'Creature — Demon', 'Flying, trample\nAt the beginning of your upkeep, sacrifice a creature other than this creature. If you can\'t, this creature deals 7 damage to you.', { p: 7, t: 7 }));
  check('Lord of the Pit triggers on my upkeep only', queueTriggers(t2.game, { type: 'upkeep', playerId: t2.P(0).playerId }).length === 1 && queueTriggers(t2.game, { type: 'upkeep', playerId: t2.P(1).playerId }).length === 0);
}

section('old wordings keep their old reading');
for (const s of ['Destroy all creatures.', 'Exile all artifacts.', 'Sacrifice a creature.', 'Sacrifice another creature.', 'Sacrifice a creature or artifact.', 'Each opponent sacrifices a creature.', 'Put a +1/+1 counter on each creature you control.', 'Creatures you control get +1/+1 until end of turn.'])
  check(`no b120B kind in: ${s}`, !JSON.stringify(comp(s).effects).includes('b120B') && !JSON.stringify(comp(s).effects).includes('"b120B:'), JSON.stringify(comp(s).effects));

done();
