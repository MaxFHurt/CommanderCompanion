// Card rules batch 106 (agent C): each new wording played through the real game.   node tests/node/b422.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { abilityRows, playCheck } from '../../src/game/legal.js';
import { defOf } from '../../src/game/helpers.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: x.cost || (/Land/.test(type) ? '' : '{0}'), type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: x.faces ? 'transform' : x.layout || 'normal', ...(x.faces ? { card_faces: x.faces } : {}) });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b422-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(n === 3 ? ['simic', 'simic', 'simic'] : ['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const zoneOf = (t, id) => { for (const p of t.game.players) for (const z of ['hand', 'battlefield', 'graveyard', 'exile', 'remainingLibrary']) { const c = (p.deck[z] || []).find(x => x.instanceId === id); if (c) return { z, c, p }; } return null; };
/** Answer every question with pick(decision) (default: the first option) and pass until the stack is empty. */
function drive(t, pick = () => undefined) {
  const asked = [];
  for (let n = 0; n < 40; n++) {
    if (!t.decision()) flowSettle(t.game);
    const d = t.decision();
    if (d) {
      asked.push(d);
      let v = pick(d);
      if (v === undefined) v = d.kind === 'choose-many' ? d.options.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? d.min : d.options?.[0]?.id;
      t.answer(v);
      continue;
    }
    if (!(t.game.stack || []).length) break;
    const before = t.game.stack.length; t.passAll();
    if (!t.decision()) flowSettle(t.game);
    if (!t.decision() && t.game.stack.length === before) break;
  }
  return asked;
}
const toMain = t => { for (let i = 0; i < 10 && t.game.phase !== 'precombat-main'; i++) t.do(0, { type: 'next-phase' }); };
const supported = (scry) => {
  const r = analyzeDefinitionSupport(scryfallToDefinition(scry));
  if (/Instant|Sorcery/.test(scry.type_line)) return { ...r, fullyAutomated: r.spell?.supported === true && r.unsupported.every(u => /^Static: /.test(u)) };
  return { ...r, fullyAutomated: r.unsupported.every(u => /^Static: Enchant /.test(u)) };
};
const trigger = (t, ev) => { queueTriggers(t.game, ev); };

const BANDITS = 'Vigilance\nMenace\n{2}, Exile this card from your hand: Target land gains "{T}: Add {B}, {R}, or {G}" until this card is cast from exile. You may cast this card for as long as it remains exiled.';
const DIRGE = 'All damage that would be dealt this turn to target creature you control by a source of your choice is dealt to another target creature instead.';

section('Masked Bandits: the ability of the card in hand');
{
  const t = base(); toMain(t);
  const bandits = mk(t, 0, 'hand', SC('Masked Bandits', 'Creature — Raccoon Rogue', BANDITS, { p: '5', t: '5', cost: '{1}' }));
  const land = mk(t, 0, 'battlefield', SC('Wastes', 'Basic Land', '{T}: Add {C}.'));
  t.give(0, 'Forest', 'battlefield'); t.give(0, 'Forest', 'battlefield');
  const rows = abilityRows(t.game, t.P(0), bandits);
  check('offered from hand', rows.length === 1 && rows[0].legal, JSON.stringify(rows.map(r => [r.ability.cost, r.legal, r.reasons])));
  t.do(0, { type: 'activate', instanceId: bandits.instanceId, abilityId: rows[0].ability.id });
  drive(t, d => (d.options?.some(o => o.id === land.instanceId) ? land.instanceId : undefined));
  check('the card is exiled as the cost', zoneOf(t, bandits.instanceId).z === 'exile');
  const text = () => defOf(t.game, zoneOf(t, land.instanceId).c).oracleText;
  check('the land has the granted mana ability', /Add \{B\}, \{R\}, or \{G\}/.test(text()), text());
  const colors = new Set(parseActivatedAbilities(defOf(t.game, zoneOf(t, land.instanceId).c)).flatMap(a => a.manaOptions || []));
  check('it can make B, R or G', ['B', 'R', 'G'].every(c => colors.has(c)), [...colors].join());
  const ex = zoneOf(t, bandits.instanceId).c;
  check('it may be cast from exile', ex.playPermission?.castOnly === true && playCheck(t.game, t.P(0), ex).legal === true, JSON.stringify(ex.playPermission));
  t.do(0, { type: 'play', instanceId: bandits.instanceId });
  check('casting it from exile ends the grant', !/Add \{B\}/.test(text()), text());
  drive(t);
  check('the creature arrives', zoneOf(t, bandits.instanceId).z === 'battlefield');
  check('supported', supported(SC('Masked Bandits', 'Creature — Raccoon Rogue', BANDITS, { p: '5', t: '5' })).fullyAutomated);
}

section('Spara\'s Adjudicators: its enters line');
{
  const r = compileEffectText("Target creature an opponent controls can't attack or block until your next turn.", { sourceName: "Spara's Adjudicators" });
  check('combat restriction until your next turn, no ability lock', r.supported && r.effects.length === 1 && r.effects[0].restriction === 'cant-attack-or-block' && r.effects[0].expires === 'your-next-turn', JSON.stringify(r.effects));
}

section('Kor Dirge: damage from the chosen source goes to the other creature');
{
  const t = base(); toMain(t);
  const mine = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: '2', t: '2' }));
  const other = mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: '0', t: '9' }));
  const src = mk(t, 1, 'battlefield', SC('Pinger', 'Creature — Wizard', '', { p: '1', t: '1' }));
  const src2 = mk(t, 1, 'battlefield', SC('Pinger Two', 'Creature — Wizard', '', { p: '1', t: '1' }));
  const spell = mk(t, 0, 'hand', SC('Kor Dirge', 'Instant', DIRGE));
  t.do(0, { type: 'play', instanceId: spell.instanceId });
  drive(t, d => [mine, other, src].map(c => c.instanceId).find((id, k) => d.options?.some(o => o.id === id) && (k === 0 ? /you control/i.test(d.prompt + d.title) : k === 1 ? /another|goes there/i.test(d.prompt + d.title) : /source/i.test(d.prompt + d.title))));
  const hit = (from, n) => applyEffects(t.game, t.P(1).playerId, [{ kind: 'damage', amount: n, bind: 'x' }], { sourceId: from.instanceId, x: mine.instanceId });
  hit(src, 1);
  check('chosen source: my creature is unharmed', !zoneOf(t, mine.instanceId).c.damageMarked, String(zoneOf(t, mine.instanceId).c.damageMarked));
  check('chosen source: the other creature takes it', Number(zoneOf(t, other.instanceId).c.damageMarked) === 1, String(zoneOf(t, other.instanceId).c.damageMarked));
  hit(src, 2);
  check('it keeps redirecting all turn', !zoneOf(t, mine.instanceId).c.damageMarked && Number(zoneOf(t, other.instanceId).c.damageMarked) === 3);
  hit(src2, 1);
  check('another source is not redirected', Number(zoneOf(t, mine.instanceId).c.damageMarked) === 1);
  check('supported', supported(SC('Kor Dirge', 'Instant', DIRGE)).fullyAutomated && supported(SC('Kor Chant', 'Instant', DIRGE)).fullyAutomated);
}

section('Crime // Punishment');
{
  const t = base(); toMain(t);
  const crime = "Put target creature or enchantment card from an opponent's graveyard onto the battlefield under your control.";
  const host = mk(t, 1, 'battlefield', SC('Host', 'Creature — Ox', '', { p: '1', t: '3' }));
  const aura = mk(t, 1, 'graveyard', SC('Weight', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets -1/-0.'));
  mk(t, 0, 'graveyard', SC('Mine', 'Creature — Bear', '', { p: '2', t: '2' }));
  const spell = mk(t, 0, 'hand', SC('Crime', 'Sorcery', crime));
  t.do(0, { type: 'play', instanceId: spell.instanceId });
  const asked = drive(t);
  const a = zoneOf(t, aura.instanceId);
  check('an Aura enters under my control attached to a creature', a.z === 'battlefield' && a.p === t.P(0) && a.c.attachedTo === host.instanceId, `${a.z} ${a.c.attachedTo} ${asked.map(d => d.title)}`);
  check('only the opponent\'s graveyard is offered', asked.every(d => !d.options?.some(o => o.label === 'Mine')));
  const r = compileEffectText('Destroy each artifact, creature, and enchantment with mana value X.', { sourceName: 'Crime // Punishment' });
  const t2 = base();
  const two = mk(t2, 1, 'battlefield', SC('Relic', 'Artifact', '', { cmc: 2 })), three = mk(t2, 1, 'battlefield', SC('Big', 'Creature — Ox', '', { p: '1', t: '3', cmc: 3 })), ench = mk(t2, 0, 'battlefield', SC('Charm', 'Enchantment', '', { cmc: 2 }));
  const pw = mk(t2, 1, 'battlefield', SC('Walker', 'Legendary Planeswalker — Jace', '', { cmc: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { X: 2, sourceId: null });
  check('Punishment: mana value X artifacts and enchantments go; others stay', zoneOf(t2, two.instanceId).z === 'graveyard' && zoneOf(t2, ench.instanceId).z === 'graveyard' && zoneOf(t2, three.instanceId).z === 'battlefield' && zoneOf(t2, pw.instanceId).z === 'battlefield');
}

section('Soul Seizer: transform and attach');
{
  const faces = [
    { name: 'Soul Seizer', mana_cost: '{3}{U}{U}', type_line: 'Creature — Spirit', power: '1', toughness: '3', oracle_text: 'Flying\nWhen this creature deals combat damage to a player, you may transform it. If you do, attach it to target creature that player controls.' },
    { name: 'Ghastly Haunting', mana_cost: '', type_line: 'Enchantment — Aura', oracle_text: 'Enchant creature\nYou control enchanted creature.' }
  ];
  const card = SC('Soul Seizer // Ghastly Haunting', 'Creature — Spirit // Enchantment — Aura', '', { faces, p: '1', t: '3' });
  for (const yes of [true, false]) {
    const t = base(); toMain(t);
    const me = mk(t, 0, 'battlefield', card);
    const theirs = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: '2', t: '2' }));
    mk(t, 0, 'battlefield', SC('Own', 'Creature — Bear', '', { p: '2', t: '2' }));
    trigger(t, { type: 'combat-damage-player', sourceId: me.instanceId, playerId: t.P(1).playerId, controllerId: t.P(0).playerId, amount: 1, targetType: 'player' });
    const asked = drive(t, d => (d.options?.some(o => o.id === theirs.instanceId) ? theirs.instanceId : d.kind === 'confirm' ? yes : d.options?.some(o => o.id === 'yes') ? (yes ? 'yes' : 'no') : undefined));
    const s = zoneOf(t, me.instanceId), b = zoneOf(t, theirs.instanceId);
    if (yes) check('yes: it becomes Ghastly Haunting on their creature, which I now control', s.z === 'battlefield' && s.c.attachedTo === theirs.instanceId && /Haunting/.test(defOf(t.game, s.c).name) && b.p === t.P(0), `${s.z} ${s.c.attachedTo} ${b.p.displayName} ${asked.map(d => d.title)}`);
    else check('no: it stays a creature', s.z === 'battlefield' && !s.c.attachedTo && b.p === t.P(1), `${s.z} ${s.c.attachedTo}`);
  }
  check('supported', supported(card).fullyAutomated, JSON.stringify(supported(card).unsupported));
}

section('Demonic Hordes');
{
  const text = "{T}: Destroy target land.\nAt the beginning of your upkeep, unless you pay {B}{B}{B}, tap this creature and sacrifice a land of an opponent's choice.";
  const card = SC('Demonic Hordes', 'Creature — Demon', text, { p: '5', t: '5' });
  const fx = compileEffectText("Unless you pay {B}{B}{B}, tap this creature and sacrifice a land of an opponent's choice.", { sourceName: 'Demonic Hordes' });
  for (const pay of [true, false]) {
    const t = base(3); toMain(t);
    const me = mk(t, 0, 'battlefield', card);
    const swamps = [1, 2, 3].map(() => mk(t, 0, 'battlefield', SC('Bog', 'Basic Land — Swamp', '{T}: Add {B}.')));
    const other = mk(t, 0, 'battlefield', SC('Waste', 'Land', '{T}: Add {C}.'));
    t.edit({ kind: 'mana', playerId: t.P(0).playerId, color: 'B', delta: 3, amount: 3 });
    trigger(t, { type: 'upkeep', playerId: t.P(0).playerId });
    drive(t, d => (d.options?.some(o => o.id === 'pay') ? (pay ? 'pay' : 'no') : d.options?.some(o => o.id === t.P(2).playerId) ? t.P(2).playerId : d.options?.some(o => o.id === other.instanceId) ? (check('the chosen opponent picks the land', d.playerId === t.P(2).playerId), other.instanceId) : undefined));
    const lands = t.P(0).deck.battlefield.filter(c => /Land/.test(defOf(t.game, c).typeLine)).length;
    if (pay) check('paid: nothing lost, untapped', lands === 4 && !zoneOf(t, me.instanceId).c.tapped, `${lands} ${zoneOf(t, me.instanceId).c.tapped}`);
    else check('not paid: tapped, and the opponent\'s pick is sacrificed', lands === 3 && zoneOf(t, other.instanceId).z === 'graveyard' && zoneOf(t, me.instanceId).c.tapped, `${lands} ${zoneOf(t, other.instanceId).z} ${zoneOf(t, me.instanceId).c.tapped}`);
  }
  check('supported', fx.supported && supported(card).fullyAutomated);
}

section('Serum-Core Chimera');
{
  const text = 'Flying\nWhenever you cast a noncreature spell, put an oil counter on this creature.\nRemove three oil counters from this creature: Draw a card. Then you may discard a nonland card. When you discard a card this way, this creature deals 3 damage to target creature or planeswalker. Activate only as a sorcery.';
  const card = SC('Serum-Core Chimera', 'Creature — Phyrexian Chimera', text, { p: '2', t: '4' });
  for (const yes of [true, false]) {
    const t = base(); toMain(t);
    const me = mk(t, 0, 'battlefield', card); me.counters = { oil: 4 };
    const foe = mk(t, 1, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: '1', t: '9' }));
    mk(t, 1, 'battlefield', SC('Shy', 'Creature — Ox', 'Hexproof', { p: '1', t: '9', keywords: ['Hexproof'] }));
    mk(t, 0, 'hand', SC('Extra Land', 'Land', ''));
    mk(t, 0, 'library', SC('Filler', 'Creature — Ox', '', { p: '1', t: '1' }));
    const lib = t.P(0).deck.remainingLibrary; const top = mk(t, 0, 'library', SC('Topper', 'Instant', 'Draw a card.')); lib.splice(lib.findIndex(c => c.instanceId === top.instanceId), 1); lib.unshift(top);
    const row = abilityRows(t.game, t.P(0), me)[0];
    t.do(0, { type: 'activate', instanceId: me.instanceId, abilityId: row.ability.id });
    const asked = drive(t, d => (d.options?.some(o => o.id === 'keep') ? (yes ? top.instanceId : 'keep') : d.options?.some(o => o.id === foe.instanceId) ? (check('hexproof creature is not offered', !d.options.some(o => o.label === 'Shy')), foe.instanceId) : undefined));
    check('three oil counters paid', Number(zoneOf(t, me.instanceId).c.counters.oil) === 1);
    check('lands are not offered to discard', asked.every(d => !d.options?.some(o => o.label === 'Extra Land')));
    if (yes) check('discarded the drawn card: 3 damage', zoneOf(t, top.instanceId).z === 'graveyard' && Number(zoneOf(t, foe.instanceId).c.damageMarked) === 3, `${zoneOf(t, top.instanceId).z} ${zoneOf(t, foe.instanceId).c.damageMarked}`);
    else check('kept: no discard, no damage', zoneOf(t, top.instanceId).z === 'hand' && !zoneOf(t, foe.instanceId).c.damageMarked);
  }
  check('supported', supported(card).fullyAutomated);
}

section('Oath of Mages and Oath of Scholars');
{
  const mages = "At the beginning of each player's upkeep, that player chooses target player who has more life than they do and is their opponent. The first player may have this enchantment deal 1 damage to the second player.";
  const scholars = "At the beginning of each player's upkeep, that player chooses target player who has more cards in hand than they do and is their opponent. The first player may discard their hand and draw three cards.";
  const run = (text, name, set, pick) => {
    const t = base(3); toMain(t);
    mk(t, 0, 'battlefield', SC(name, 'Enchantment', text));
    set(t);
    trigger(t, { type: 'upkeep', playerId: t.P(1).playerId });
    const asked = drive(t, d => pick(t, d));
    return { t, asked };
  };
  {
    const { t, asked } = run(mages, 'Oath of Mages', t => { t.P(1).life = 20; t.P(0).life = 30; t.P(2).life = 10; }, (t, d) => (d.options?.some(o => o.id === 'yes') ? 'yes' : undefined));
    check('Mages: the upkeep player pings the opponent with more life', t.P(0).life === 29 && t.P(2).life === 10 && t.P(1).life === 20, `${t.P(0).life} ${t.P(1).life} ${t.P(2).life}`);
    check('Mages: the upkeep player decides', asked.length && asked.every(d => d.playerId === t.P(1).playerId), asked.map(d => d.title).join());
  }
  {
    const { t, asked } = run(mages, 'Oath of Mages', t => { t.P(1).life = 30; t.P(0).life = 20; t.P(2).life = 30; }, () => undefined);
    check('Mages: nobody has more life, nothing happens', !asked.length && t.P(0).life === 20 && t.P(2).life === 30);
  }
  {
    let old;
    const { t } = run(scholars, 'Oath of Scholars', t => { mk(t, 0, 'hand', SC('A', 'Instant', '')); mk(t, 0, 'hand', SC('B', 'Instant', '')); old = mk(t, 1, 'hand', SC('C', 'Instant', '')); }, (t, d) => (d.options?.some(o => o.id === 'yes') ? 'yes' : undefined));
    check('Scholars: the upkeep player discards and draws three', t.P(1).deck.hand.length === 3 && zoneOf(t, old.instanceId).z === 'graveyard' && t.P(0).deck.hand.length === 2, `${t.P(1).deck.hand.length} ${t.P(0).deck.hand.length}`);
  }
  check('supported', supported(SC('Oath of Mages', 'Enchantment', mages)).fullyAutomated && supported(SC('Oath of Scholars', 'Enchantment', scholars)).fullyAutomated);
}

section('Flourishing Grapple');
{
  const text = "Target creature or planeswalker an opponent controls that's red or white loses all abilities until end of turn. Target creature you control deals damage equal to its power to that permanent.";
  const t = base(); toMain(t);
  const mine = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: '3', t: '3' }));
  const red = mk(t, 1, 'battlefield', SC('Red Ox', 'Creature — Ox', 'Indestructible', { p: '1', t: '3', colors: ['R'], keywords: ['Indestructible'] }));
  mk(t, 1, 'battlefield', SC('Green Ox', 'Creature — Ox', '', { p: '1', t: '3', colors: ['G'] }));
  const spell = mk(t, 0, 'hand', SC('Flourishing Grapple', 'Instant', text));
  t.do(0, { type: 'play', instanceId: spell.instanceId });
  const asked = drive(t);
  check('only the red one can be targeted', asked.every(d => !d.options?.some(o => o.label === 'Green Ox')));
  check('it loses indestructible and my creature kills it', zoneOf(t, red.instanceId).z === 'graveyard' && !zoneOf(t, mine.instanceId).c.damageMarked, `${zoneOf(t, red.instanceId).z}`);
  check('supported', supported(SC('Flourishing Grapple', 'Instant', text)).fullyAutomated);
}

section('Pick Up the Pace');
{
  const text = 'Whenever a creature you control that entered this turn attacks, exile the top card of your library.\nYou may play cards exiled with this enchantment as long as you attacked this turn.';
  const t = base(); toMain(t);
  const ench = mk(t, 0, 'battlefield', SC('Pick Up the Pace', 'Enchantment', text));
  const fresh = mk(t, 0, 'battlefield', SC('Fresh', 'Creature — Bear', 'Haste', { p: '2', t: '2', keywords: ['Haste'] })); fresh.enteredTurn = t.game.turnNumber;
  const old = mk(t, 0, 'battlefield', SC('Old', 'Creature — Bear', '', { p: '2', t: '2' })); old.enteredTurn = 0;
  const lib = t.P(0).deck.remainingLibrary; const top = mk(t, 0, 'library', SC('Topper', 'Instant', 'Draw a card.')); lib.splice(lib.findIndex(c => c.instanceId === top.instanceId), 1); lib.unshift(top);
  const attack = who => { queueTriggers(t.game, { type: 'attacks', sourceId: who.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId }); };
  attack(old); drive(t);
  check('a creature that was already here does not trigger it', zoneOf(t, top.instanceId).z === 'remainingLibrary');
  attack(fresh); drive(t);
  const x = zoneOf(t, top.instanceId);
  check('a new attacker exiles the top card', x.z === 'exile' && x.c.exiledBy === ench.instanceId, `${x.z} ${x.c.exiledBy}`);
  const may = () => playCheck(t.game, t.P(0), zoneOf(t, top.instanceId).c);
  check('playable on a turn I attacked', may().legal === true, JSON.stringify(may()));
  t.game.turnNumber += 2;
  check('not playable on a turn I have not attacked', may().legal === false, JSON.stringify(may()));
  check('supported', supported(SC('Pick Up the Pace', 'Enchantment', text)).fullyAutomated);
}

section('Rona, Disciple of Gix');
{
  const text = 'When Rona enters, you may exile target historic card from your graveyard.\nYou may cast spells from among cards exiled with Rona.\n{4}, {T}: Exile the top card of your library.';
  const card = SC('Rona, Disciple of Gix', 'Legendary Creature — Human Artificer', text, { p: '2', t: '2' });
  const t = base(); toMain(t);
  const relic = mk(t, 0, 'graveyard', SC('Relic', 'Artifact', ''));
  mk(t, 0, 'graveyard', SC('Shock', 'Instant', 'Draw a card.'));
  const rona = mk(t, 0, 'hand', card);
  t.do(0, { type: 'play', instanceId: rona.instanceId });
  const asked = drive(t);
  const x = zoneOf(t, relic.instanceId);
  check('exiles the historic card', x.z === 'exile' && x.c.exiledBy === rona.instanceId, `${x.z} ${asked.map(d => d.title)}`);
  check('it may be cast while Rona is there', playCheck(t.game, t.P(0), x.c).legal === true, JSON.stringify(playCheck(t.game, t.P(0), x.c)));
  const lib = t.P(0).deck.remainingLibrary; const land = mk(t, 0, 'library', SC('Deep Land', 'Land', '')); lib.splice(lib.findIndex(c => c.instanceId === land.instanceId), 1); lib.unshift(land);
  for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  zoneOf(t, rona.instanceId).c.enteredTurn = 0; zoneOf(t, rona.instanceId).c.controlSinceTurn = 0;
  const row = abilityRows(t.game, t.P(0), zoneOf(t, rona.instanceId).c)[0];
  t.do(0, { type: 'activate', instanceId: rona.instanceId, abilityId: row.ability.id }); drive(t);
  const l = zoneOf(t, land.instanceId);
  check('her ability exiles with her; a land there can\'t be played (spells only)', l.z === 'exile' && l.c.exiledBy === rona.instanceId && playCheck(t.game, t.P(0), l.c).legal === false, `${l.z} ${JSON.stringify(playCheck(t.game, t.P(0), l.c))}`);
  moveCard(t.game, rona.instanceId, 'graveyard');
  check('gone with Rona', playCheck(t.game, t.P(0), zoneOf(t, relic.instanceId).c).legal === false);
  check('supported', supported(card).fullyAutomated, JSON.stringify(supported(card).unsupported));
}

section('Genju of the Spires');
{
  const text = "Enchant Mountain\n{2}: Enchanted Mountain becomes a 6/1 red Spirit creature until end of turn. It's still a land.\nWhen enchanted Mountain is put into a graveyard, you may return this card from your graveyard to your hand.";
  const card = SC('Genju of the Spires', 'Enchantment — Aura', text);
  const t = base(); toMain(t);
  const mtn = mk(t, 0, 'battlefield', SC('Hill', 'Basic Land — Mountain', '{T}: Add {R}.'));
  const genju = mk(t, 0, 'battlefield', card); genju.attachedTo = mtn.instanceId;
  t.give(0, 'Forest', 'battlefield'); t.give(0, 'Forest', 'battlefield');
  const row = abilityRows(t.game, t.P(0), genju)[0];
  t.do(0, { type: 'activate', instanceId: genju.instanceId, abilityId: row.ability.id }); drive(t);
  const m = zoneOf(t, mtn.instanceId).c;
  check('the Mountain is a 6/1 Spirit creature', /Creature/.test(defOf(t.game, m).typeLine) && effectivePower(m, defOf(t.game, m), t.game) === 6, defOf(t.game, m).typeLine);
  const events = []; moveCard(t.game, mtn.instanceId, 'graveyard', { onEvent: e => events.push(e) }); for (const e of events) queueTriggers(t.game, e);
  drive(t);
  check('the Genju returns to hand', zoneOf(t, genju.instanceId).z === 'hand', zoneOf(t, genju.instanceId).z);
  check('supported', supported(card).fullyAutomated, JSON.stringify(supported(card).unsupported));
}

done();
