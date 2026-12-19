// Phase 14 batch 28 (agent C): popular by-hand cards read automatically (effects-b138C.js).   node tests/node/b187.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { effectivePower } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b187-def-${++uid}`;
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
const go = (t, r, bindings = {}) => applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
const names = (t, i, zone) => (t.P(i).deck[zone] || []).map(c => t.game.cardDefinitions[c.definitionId]?.name);

const KW = "Destroy all creatures. They can't be regenerated.\nThreshold — If there are seven or more cards in your graveyard, instead destroy all creatures, then create two 1/1 white Spirit creature tokens with flying. Creatures destroyed this way can't be regenerated.";
section("Kirtar's Wrath: Threshold instead");
{
  const r = comp(KW, "Kirtar's Wrath");
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  for (const gy of [0, 7]) {
    const t = base();
    mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 1, 'battlefield', SC('Wolf', 'Creature — Wolf', '', { p: 2, t: 2 }));
    for (let i = 0; i < gy; i++) mk(t, 0, 'graveyard', SC('Junk' + i, 'Sorcery'));
    go(t, r);
    const left = t.P(0).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.typeLine?.includes('Creature'));
    check(`graveyard ${gy}: creatures destroyed`, !names(t, 1, 'battlefield').includes('Wolf') && !names(t, 0, 'battlefield').includes('Bear'));
    check(`graveyard ${gy}: spirits ${gy >= 7 ? 'created' : 'not created'}`, gy >= 7 ? left.length === 2 && left.every(c => c.token) : left.length === 0, String(left.length));
  }
}

section('Unravel: draw only when less mana was spent than the mana value');
{
  const r = comp('Counter target spell. If the amount of mana spent to cast that spell was less than its mana value, you draw a card.', 'Unravel');
  check('compiles', r.supported && !r.unsupported.length);
  for (const [spent, drew] of [[3, true], [5, false], [7, false]]) {
    const t = base(); const spell = mk(t, 1, 'hand', SC('Fatty', 'Creature — Giant', '', { cmc: 5, cost: '{3}{G}{G}', p: 5, t: 5 }));
    t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(spell), 1);
    t.game.stack = [{ id: 'stk1', kind: 'spell', controllerId: t.P(1).playerId, ownerId: t.P(1).playerId, card: spell, manaSpentCount: spent, effects: [], effectBindings: {} }];
    const h0 = t.P(0).deck.hand.length; go(t, r, { stack0: 'stk1' });
    check(`spent ${spent} of 5: spell countered`, t.game.stack.length === 0 && names(t, 1, 'graveyard').includes('Fatty'));
    check(`spent ${spent} of 5: ${drew ? 'draws' : 'no draw'}`, t.P(0).deck.hand.length === h0 + (drew ? 1 : 0), `${h0} -> ${t.P(0).deck.hand.length}`);
  }
}

section('Prismatic Ending: Converge');
{
  const r = comp('Converge — Exile target nonland permanent if its mana value is less than or equal to the number of colors of mana spent to cast this spell.', 'Prismatic Ending');
  check('compiles with a plain nonland target', r.supported && r.requirements.length === 1 && r.requirements[0].scope === 'target nonland permanent', JSON.stringify(r.requirements));
  for (const [colors, mv, exiled] of [[['W', 'U'], 2, true], [['W', 'U'], 3, false], [['W'], 1, true], [[], 0, true]]) {
    const t = base(); const src = mk(t, 0, 'hand', SC('Prismatic Ending', 'Sorcery'));
    t.P(0).deck.hand.splice(t.P(0).deck.hand.indexOf(src), 1);
    const tg = mk(t, 1, 'battlefield', SC('Target', 'Artifact', '', { cmc: mv }));
    t.game.stack = [{ id: 'stk2', kind: 'spell', controllerId: t.P(0).playerId, card: src, colorsSpent: colors, effects: [], effectBindings: {} }];
    go(t, r, { sourceId: src.instanceId, target0: tg.instanceId });
    check(`${colors.length} colors vs mana value ${mv}: ${exiled ? 'exiled' : 'stays'}`, names(t, 1, 'exile').includes('Target') === exiled && names(t, 1, 'battlefield').includes('Target') === !exiled);
  }
}

section("Pyretic Rebirth: damage equal to the returned card's mana value");
{
  const r = comp("Return target artifact or creature card from your graveyard to your hand. Pyretic Rebirth deals damage equal to that card's mana value to up to one target creature or planeswalker.", 'Pyretic Rebirth');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const dead = mk(t, 0, 'graveyard', SC('Big Guy', 'Creature — Giant', '', { cmc: 4, p: 4, t: 4 })); const victim = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Elf', '', { p: 4, t: 4 }));
  go(t, r, { grave0: dead.instanceId, target0: victim.instanceId });
  check('card returned to hand', names(t, 0, 'hand').includes('Big Guy'));
  check('4 damage marked', Number(t.P(1).deck.battlefield.find(c => c.instanceId === victim.instanceId)?.damage ?? 0) === 4 || !names(t, 1, 'battlefield').includes('Victim'), JSON.stringify(victim.damage));
}

section('Surgical Extraction');
{
  const r = comp("Choose target card in a graveyard other than a basic land card. Search its owner's graveyard, hand, and library for any number of cards with the same name as that card and exile them. Then that player shuffles.", 'Surgical Extraction');
  check('compiles', r.supported && !r.unsupported.length);
  const t = base(); const a = mk(t, 1, 'graveyard', SC('Dupe', 'Creature — Elf', '', { p: 1, t: 1 }));
  mk(t, 1, 'hand', SC('Dupe', 'Creature — Elf', '', { p: 1, t: 1 })); mk(t, 1, 'library', SC('Dupe', 'Creature — Elf', '', { p: 1, t: 1 })); mk(t, 1, 'library', SC('Other', 'Creature — Elf'));
  mk(t, 0, 'hand', SC('Dupe', 'Creature — Elf', '', { p: 1, t: 1 }));
  go(t, r, { grave0: a.instanceId });
  check('three Dupes exiled from its owner', names(t, 1, 'exile').filter(n => n === 'Dupe').length === 3 && !names(t, 1, 'graveyard').includes('Dupe') && !names(t, 1, 'hand').includes('Dupe') && !names(t, 1, 'remainingLibrary').includes('Dupe'));
  check('the other player keeps their copy', names(t, 0, 'hand').includes('Dupe'));
  check('other cards stay', names(t, 1, 'remainingLibrary').includes('Other'));
}

section('Unexpectedly Absent: beneath the top X cards');
{
  const r = comp("Put target nonland permanent into its owner's library just beneath the top X cards of that library.", 'Unexpectedly Absent');
  check('compiles', r.supported && !r.unsupported.length);
  for (const x of [0, 3]) {
    const t = base(); const tg = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
    go(t, r, { target0: tg.instanceId, X: x });
    const lib = t.P(1).deck.remainingLibrary;
    check(`X=${x}: ${x} cards above it`, lib.findIndex(c => c.instanceId === tg.instanceId) === x, String(lib.findIndex(c => c.instanceId === tg.instanceId)));
  }
}

section('Duskmantle Seer');
{
  const r = comp("Each player reveals the top card of their library, loses life equal to that card's mana value, then puts it into their hand.", 'Duskmantle Seer');
  check('compiles', r.supported && !r.unsupported.length);
  const t = base(); top(t, 0, [SC('Cheap', 'Instant', '', { cmc: 2 })]); top(t, 1, [SC('Pricey', 'Sorcery', '', { cmc: 5 })]);
  const l0 = t.P(0).life, l1 = t.P(1).life; go(t, r);
  check('each player loses life equal to their own top card', t.P(0).life === l0 - 2 && t.P(1).life === l1 - 5, `${l0}->${t.P(0).life}, ${l1}->${t.P(1).life}`);
  check('each player puts it into hand', names(t, 0, 'hand').includes('Cheap') && names(t, 1, 'hand').includes('Pricey'));
}
function top(t, i, cards) { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } }

section('Gideon: loyalty counters for each creature target opponent controls');
{
  const r = comp('Put a loyalty counter on Gideon for each creature target opponent controls.', 'Gideon, Champion of Justice');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Gideon, Champion of Justice', 'Legendary Planeswalker — Gideon'));
  g.counters = { loyalty: 4 };
  for (let i = 0; i < 3; i++) mk(t, 1, 'battlefield', SC('Opp' + i, 'Creature — Elf', '', { p: 1, t: 1 }));
  mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', '', { p: 1, t: 1 }));
  const pr = r.requirements.find(q => q.kind === 'player');
  go(t, r, { sourceId: g.instanceId, [pr.bind]: t.P(1).playerId });
  check('4 + 3 = 7 loyalty', g.counters.loyalty === 7, JSON.stringify(g.counters));
}

section('Sokka: attach up to one target Equipment');
{
  const r = comp('Attach up to one target Equipment you control to Sokka.', 'Sokka, Swordmaster');
  check('compiles', r.supported && !r.unsupported.length);
  const t = base(); const s = mk(t, 0, 'battlefield', SC('Sokka, Swordmaster', 'Legendary Creature — Human', '', { p: 2, t: 2 })), eq = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment'));
  go(t, r, { sourceId: s.instanceId, target0: eq.instanceId });
  check('attached', eq.attachedTo === s.instanceId);
  const t2 = base(); const s2 = mk(t2, 0, 'battlefield', SC('Sokka, Swordmaster', 'Legendary Creature — Human', '', { p: 2, t: 2 })), eq2 = mk(t2, 0, 'battlefield', SC('Sword', 'Artifact — Equipment'));
  go(t2, r, { sourceId: s2.instanceId });
  check('no target chosen: nothing happens', !eq2.attachedTo);
}

section('Stone by Sunlight (second mode)');
{
  const r = comp('Until end of turn, target creature becomes an artifact in addition to its other types and gains indestructible.', 'Stone by Sunlight');
  check('compiles', r.supported && !r.unsupported.length);
  const t = base(); const c = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  go(t, r, { target0: c.instanceId });
  const d = t.game.cardDefinitions[c.definitionId];
  check('the target now also has the artifact type and indestructible', JSON.stringify(c.temporaryEffects || []).includes('Artifact') && JSON.stringify(c.temporaryEffects || []).includes('indestructible'), JSON.stringify(c.temporaryEffects));
}

section('Ka-Zar: a named legendary token with its own landfall ability');
{
  const r = comp('Create Zabu, a legendary 2/2 green Cat creature token with "Landfall — Whenever a land you control enters, put a +1/+1 counter on Zabu."', 'Ka-Zar of the Savage Land');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); go(t, r);
  const z = t.P(0).deck.battlefield.find(c => c.token);
  const d = z && t.game.cardDefinitions[z.definitionId];
  check('Zabu is a legendary 2/2 Cat token', d?.name === 'Zabu' && /Legendary/.test(d.typeLine) && /Cat/.test(d.typeLine) && effectivePower(z, d, t.game) === 2, JSON.stringify(d));
  check('its text names itself as this creature', /put a \+1\/\+1 counter on this creature/.test(d?.oracleText || ''), d?.oracleText);
}

section('Vrestin: a +1/+1 counter on each attacking Insect');
{
  const t = base(); const v = mk(t, 0, 'battlefield', SC('Vrestin', 'Legendary Creature — Alien Insect Scout', 'Whenever you attack with one or more Insects, put a +1/+1 counter on each of them.', { p: 2, t: 2 }));
  const bug = mk(t, 0, 'battlefield', SC('Bug', 'Creature — Insect', '', { p: 1, t: 1 })), cat = mk(t, 0, 'battlefield', SC('Cat', 'Creature — Cat', '', { p: 1, t: 1 })), idle = mk(t, 0, 'battlefield', SC('Idle Bug', 'Creature — Insect', '', { p: 1, t: 1 }));
  queueTriggers(t.game, { type: 'attackers-declared', controllerId: t.P(0).playerId, attackers: [v.instanceId, bug.instanceId, cat.instanceId] });
  t.game.combatState = { attackers: [v, bug, cat].map(c => ({ instanceId: c.instanceId, defenderId: t.P(1).playerId })) };
  const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === v.instanceId); t.game.pendingTriggers = [];
  check('fires once', rows.length === 1, String(rows.length));
  resolveTrigger(t.game, rows[0], triggerBindings(t.game, rows[0]));
  const n = c => c.counters?.['+1/+1'] || 0;
  check('attacking Insects get a counter', n(v) === 1 && n(bug) === 1, `${n(v)} ${n(bug)}`);
  check('a non-Insect attacker and a non-attacking Insect get none', n(cat) === 0 && n(idle) === 0, `${n(cat)} ${n(idle)}`);
}

section('Ashling: the damaged player sacrifices the chosen creature');
{
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Ashling, the Extinguisher', 'Legendary Creature — Elemental Shaman', 'Whenever Ashling deals combat damage to a player, choose target creature that player controls. The player sacrifices that creature.', { p: 3, t: 3 }));
  const v1 = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Elf', '', { p: 1, t: 1 })), mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', '', { p: 1, t: 1 }));
  const r = comp('Choose target creature that player controls. The player sacrifices that creature.', 'Ashling, the Extinguisher');
  check('compiles with a target creature that player controls', r.supported && r.requirements.length === 1 && /that player controls/.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  go(t, r, { sourceId: a.instanceId, target0: v1.instanceId });
  check('the chosen creature goes to its owner graveyard', names(t, 1, 'graveyard').includes('Victim') && !names(t, 1, 'battlefield').includes('Victim') && names(t, 0, 'battlefield').includes('Mine'));
}

section('Attentive Skywarden: transform up to one target Incubator token you control');
{
  const r = comp('Transform up to one target Incubator token you control.', 'Attentive Skywarden');
  check('compiles with an optional target', r.supported && r.requirements[0]?.optional === true, JSON.stringify(r.requirements));
  const t = base(); const inc = mk(t, 0, 'battlefield', SC('Incubator', 'Token Artifact — Incubator', '{2}: Transform this artifact.')); inc.token = true;
  const other = mk(t, 0, 'battlefield', SC('Treasure', 'Token Artifact — Treasure')); other.token = true;
  const theirs = mk(t, 1, 'battlefield', SC('Incubator', 'Token Artifact — Incubator')); theirs.token = true;
  const ids = candidatesFor(t.game, r.requirements[0], t.P(0), null).map(o => o.id);
  check('my artifact tokens can be chosen, an opponent\'s cannot', ids.includes(inc.instanceId) && !ids.includes(theirs.instanceId), JSON.stringify(ids));
  go(t, r, { target0: other.instanceId });
  check('a Treasure token does not transform', !other.incubatorTransformed && !inc.incubatorTransformed);
  go(t, r, { target0: inc.instanceId });
  check('it transformed', inc.incubatorTransformed === true);
  const t2 = base(); const inc2 = mk(t2, 0, 'battlefield', SC('Incubator', 'Token Artifact — Incubator')); inc2.token = true;
  go(t2, r);
  check('no target: nothing transforms', !inc2.incubatorTransformed);
  const sk = SC('Attentive Skywarden', 'Creature — Phyrexian Kor', 'Flying\nWhenever this creature deals combat damage to a player or battle, transform up to one target Incubator token you control.', { p: 3, t: 3 });
  const t3 = base(); const w = mk(t3, 0, 'battlefield', sk);
  queueTriggers(t3.game, { type: 'combat-damage-player', sourceId: w.instanceId, controllerId: t3.P(0).playerId, playerId: t3.P(1).playerId, amount: 3 });
  check('fires on combat damage to a player', (t3.game.pendingTriggers || []).some(x => x.sourceId === w.instanceId));
}

section('Shizuko: the player whose upkeep it is adds the mana and keeps it');
{
  const t = base(); const z = mk(t, 0, 'battlefield', SC('Shizuko, Caller of Autumn', 'Legendary Creature — Snake Shaman', "At the beginning of each player's upkeep, that player adds {G}{G}{G}. Until end of turn, they don't lose this mana as steps and phases end.", { p: 2, t: 2 }));
  queueTriggers(t.game, { type: 'upkeep', playerId: t.P(1).playerId });
  const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === z.instanceId); t.game.pendingTriggers = [];
  check('fires on an opponent\'s upkeep', rows.length === 1);
  resolveTrigger(t.game, rows[0], triggerBindings(t.game, rows[0]));
  check('the opponent got GGG and keeps it, I get nothing', t.P(1).mana.floating.G === 3 && t.P(1).keepManaTurn === t.game.turnNumber && !t.P(0).mana.floating.G && t.P(0).keepManaTurn !== t.game.turnNumber, JSON.stringify([t.P(1).mana.floating, t.P(0).mana.floating]));
}

section('Supplant Form: bounce, then a token copy of that creature');
{
  const r = comp("Return target creature to its owner's hand. You create a token that's a copy of that creature.", 'Supplant Form');
  check('compiles', r.supported && !r.unsupported.length);
  const t = base(); const c = mk(t, 1, 'battlefield', SC('Big Elf', 'Legendary Creature — Elf Druid', 'Vigilance', { p: 3, t: 4, keywords: ['Vigilance'], colors: ['G'] }));
  go(t, r, { target0: c.instanceId });
  check('the creature returned to its owner hand', names(t, 1, 'hand').includes('Big Elf') && !names(t, 1, 'battlefield').includes('Big Elf'));
  const tok = t.P(0).deck.battlefield.find(x => x.token);
  const d = tok && t.game.cardDefinitions[tok.definitionId];
  check('I control a token copy with its name, types and stats', d?.name === 'Big Elf' && /Elf Druid/.test(d.typeLine) && Number(d.power) === 3 && Number(d.toughness) === 4, JSON.stringify(d));
  const t2 = base(); const tk = mk(t2, 1, 'battlefield', SC('Soldier', 'Token Creature — Soldier', '', { p: 1, t: 1 })); tk.token = true;
  go(t2, r, { target0: tk.instanceId });
  check('a bounced token still leaves a copy', t2.P(0).deck.battlefield.some(x => x.token && t2.game.cardDefinitions[x.definitionId]?.name === 'Soldier'));
}

section('Magosi: skip your next turn');
{
  const r = comp('Put an eon counter on this land. Skip your next turn.', 'Magosi, the Waterveil');
  check('compiles', r.supported && !r.unsupported.length);
  const t = base(); const l = mk(t, 0, 'battlefield', SC('Magosi, the Waterveil', 'Land'));
  go(t, r, { sourceId: l.instanceId });
  check('an eon counter and one skipped turn', l.counters?.eon === 1 && t.P(0).skipTurns === 1 && !t.P(1).skipTurns, JSON.stringify([l.counters, t.P(0).skipTurns]));
}

done();
