// Phase 14 batch 101 (agent B): wordings in effects-b211B.js, played through the real stack.   node tests/node/b406.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { applyEffects } from '../../src/engine/effects.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { defOf } from '../../src/game/helpers.js';
import { castText } from '../../src/game/ops.js';
import { castOptions, modeCost } from '../../src/game/casting.js';

const CARDS = {
  "Singularity Rupture": {"name":"Singularity Rupture","mana_cost":"{3}{U}{B}{B}","type_line":"Sorcery","oracle_text":"Destroy all creatures, then any number of target players each mill half their library, rounded down.","colors":["B","U"],"keywords":["Mill"],"cmc":6,"layout":"normal"},
  "Priest of Forgotten Gods": {"name":"Priest of Forgotten Gods","mana_cost":"{1}{B}","type_line":"Creature — Human Cleric","oracle_text":"{T}, Sacrifice two other creatures: Any number of target players each lose 2 life and sacrifice a creature of their choice. You add {B}{B} and draw a card. (Activate only as an instant.)","colors":["B"],"keywords":[],"cmc":2,"layout":"normal","power":"1","toughness":"2","produced_mana":["B"]},
  "Sepulchral Primordial": {"name":"Sepulchral Primordial","mana_cost":"{5}{B}{B}","type_line":"Creature — Avatar","oracle_text":"Intimidate (This creature can't be blocked except by artifact creatures and/or creatures that share a color with it.)\nWhen this creature enters, for each opponent, you may put up to one target creature card from that player's graveyard onto the battlefield under your control.","colors":["B"],"keywords":["Intimidate"],"cmc":7,"layout":"normal","power":"5","toughness":"4"},
  "Ugin, the Spirit Dragon": {"name":"Ugin, the Spirit Dragon","mana_cost":"{8}","type_line":"Legendary Planeswalker — Ugin","oracle_text":"+2: Ugin deals 3 damage to any target.\n−X: Exile each permanent with mana value X or less that's one or more colors.\n−10: You gain 7 life, draw seven cards, then put up to seven permanent cards from your hand onto the battlefield.","colors":[],"keywords":[],"cmc":8,"layout":"normal","loyalty":"7"},
  "Zack Fair": {"name":"Zack Fair","mana_cost":"{W}","type_line":"Legendary Creature — Human Soldier","oracle_text":"Zack Fair enters with a +1/+1 counter on it.\n{1}, Sacrifice Zack Fair: Target creature you control gains indestructible until end of turn. Put Zack Fair's counters on that creature and attach an Equipment that was attached to Zack Fair to that creature.","colors":["W"],"keywords":[],"cmc":1,"layout":"normal","power":"0","toughness":"1"},
  "Party Thrasher": {"name":"Party Thrasher","mana_cost":"{1}{R}","type_line":"Creature — Lizard Wizard","oracle_text":"Noncreature spells you cast from exile have convoke. (Each creature you tap while casting a noncreature spell from exile pays for {1} or one mana of that creature's color.)\nAt the beginning of your first main phase, you may discard a card. If you do, exile the top two cards of your library, then choose one of them. You may play that card this turn.","colors":["R"],"keywords":[],"cmc":2,"layout":"normal","power":"1","toughness":"4"},
  "Pain for All": {"name":"Pain for All","mana_cost":"{2}{R}","type_line":"Enchantment — Aura","oracle_text":"Enchant creature you control\nWhen this Aura enters, enchanted creature deals damage equal to its power to any other target.\nWhenever enchanted creature is dealt damage, it deals that much damage to each opponent.","colors":["R"],"keywords":["Enchant"],"cmc":3,"layout":"normal"},
  "Halvar, God of Battle // Sword of the Realms": {"name":"Halvar, God of Battle // Sword of the Realms","type_line":"Legendary Creature — God // Legendary Artifact — Equipment","keywords":["Equip"],"cmc":4,"layout":"modal_dfc","card_faces":[{"object":"card_face","name":"Halvar, God of Battle","mana_cost":"{2}{W}{W}","type_line":"Legendary Creature — God","oracle_text":"Creatures you control that are enchanted or equipped have double strike.\nAt the beginning of each combat, you may attach target Aura or Equipment attached to a creature you control to target creature you control.","colors":["W"],"power":"4","toughness":"4","artist":"Lie Setiawan","artist_id":"6f771d3f-310e-4aa4-841f-5ba4ba9f025a","illustration_id":"a57ddc45-4a21-447f-a2f8-ddc93407b12a","image_uris":{"small":"https://cards.scryfall.io/small/front/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.jpg?1783928291","normal":"https://cards.scryfall.io/normal/front/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.jpg?1783928291","large":"https://cards.scryfall.io/large/front/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.jpg?1783928291","png":"https://cards.scryfall.io/png/front/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.png?1783928291","art_crop":"https://cards.scryfall.io/art_crop/front/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.jpg?1783928291","border_crop":"https://cards.scryfall.io/border_crop/front/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.jpg?1783928291","thumb":"https://cards.scryfall.io/thumb/front/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.webp?1783928291","grid":"https://cards.scryfall.io/grid/front/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.webp?1783928291","display":"https://cards.scryfall.io/display/front/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.webp?1783928291","art":"https://cards.scryfall.io/art/front/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.webp?1783928291","crop":"https://cards.scryfall.io/crop/front/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.webp?1783928291","jpeg":"https://cards.scryfall.io/normal/front/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.jpg?1783928291"}},{"object":"card_face","name":"Sword of the Realms","mana_cost":"{1}{W}","type_line":"Legendary Artifact — Equipment","oracle_text":"Equipped creature gets +2/+0 and has vigilance.\nWhenever equipped creature dies, return it to its owner's hand.\nEquip {1}{W}","colors":["W"],"flavor_text":"It cuts through the Cosmos itself, carving new Omenpaths between the realms.","artist":"Lie Setiawan","artist_id":"6f771d3f-310e-4aa4-841f-5ba4ba9f025a","illustration_id":"140e740b-72b7-49fa-a407-7c41a9245124","image_uris":{"small":"https://cards.scryfall.io/small/back/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.jpg?1783928291","normal":"https://cards.scryfall.io/normal/back/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.jpg?1783928291","large":"https://cards.scryfall.io/large/back/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.jpg?1783928291","png":"https://cards.scryfall.io/png/back/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.png?1783928291","art_crop":"https://cards.scryfall.io/art_crop/back/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.jpg?1783928291","border_crop":"https://cards.scryfall.io/border_crop/back/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.jpg?1783928291","thumb":"https://cards.scryfall.io/thumb/back/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.webp?1783928291","grid":"https://cards.scryfall.io/grid/back/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.webp?1783928291","display":"https://cards.scryfall.io/display/back/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.webp?1783928291","art":"https://cards.scryfall.io/art/back/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.webp?1783928291","crop":"https://cards.scryfall.io/crop/back/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.webp?1783928291","jpeg":"https://cards.scryfall.io/normal/back/9/7/97502411-5c93-434c-b77b-ceb2c32feae7.jpg?1783928291"}}]},
  "Armored Skyhunter": {"name":"Armored Skyhunter","mana_cost":"{3}{W}","type_line":"Creature — Cat Knight","oracle_text":"Flying\nWhenever this creature attacks, look at the top six cards of your library. You may put an Aura or Equipment card from among them onto the battlefield. If an Equipment is put onto the battlefield this way, you may attach it to a creature you control. Put the rest of those cards on the bottom of your library in a random order.","colors":["W"],"keywords":["Flying"],"cmc":4,"layout":"normal","power":"3","toughness":"3"},
  "Aven Interrupter": {"name":"Aven Interrupter","mana_cost":"{1}{W}{W}","type_line":"Creature — Bird Rogue","oracle_text":"Flash\nFlying\nWhen this creature enters, exile target spell. It becomes plotted. (Its owner may cast it as a sorcery on a later turn without paying its mana cost.)\nSpells your opponents cast from graveyards or from exile cost {2} more to cast.","colors":["W"],"keywords":["Flying","Plot","Flash"],"cmc":3,"layout":"normal","power":"2","toughness":"2"},
  "Forge of Heroes": {"name":"Forge of Heroes","mana_cost":"","type_line":"Land","oracle_text":"{T}: Add {C}.\n{T}: Choose target commander that entered this turn. Put a +1/+1 counter on it if it's a creature and a loyalty counter on it if it's a planeswalker.","colors":[],"keywords":[],"cmc":0,"layout":"normal","produced_mana":["C"]},
  "Siren Stormtamer": {"name":"Siren Stormtamer","mana_cost":"{U}","type_line":"Creature — Siren Pirate Wizard","oracle_text":"Flying\n{U}, Sacrifice this creature: Counter target spell or ability that targets you or a creature you control.","colors":["U"],"keywords":["Flying"],"cmc":1,"layout":"normal","power":"1","toughness":"1"},
  "Lithoform Engine": {"name":"Lithoform Engine","mana_cost":"{4}","type_line":"Legendary Artifact","oracle_text":"{2}, {T}: Copy target activated or triggered ability you control. You may choose new targets for the copy.\n{3}, {T}: Copy target instant or sorcery spell you control. You may choose new targets for the copy.\n{4}, {T}: Copy target permanent spell you control. (The copy becomes a token.)","colors":[],"keywords":[],"cmc":4,"layout":"normal"},
  "Invert Polarity": {"name":"Invert Polarity","mana_cost":"{U}{U}{R}","type_line":"Instant","oracle_text":"Choose target spell, then flip a coin. If you win the flip, gain control of that spell and you may choose new targets for it. If you lose the flip, counter that spell.","colors":["R","U"],"keywords":[],"cmc":3,"layout":"normal"},
  "Ruthless Technomancer": {"name":"Ruthless Technomancer","mana_cost":"{3}{B}","type_line":"Creature — Human Wizard","oracle_text":"When this creature enters, you may sacrifice another creature you control. If you do, create a number of Treasure tokens equal to that creature's power.\n{2}{B}, Sacrifice X artifacts: Return target creature card with power X or less from your graveyard to the battlefield. X can't be 0.","colors":["B"],"keywords":["Treasure"],"cmc":4,"layout":"normal","power":"2","toughness":"4"},
  "Worldsoul's Rage": {"name":"Worldsoul's Rage","mana_cost":"{X}{R}{G}","type_line":"Sorcery","oracle_text":"Worldsoul's Rage deals X damage to any target. Put up to X land cards from your hand and/or graveyard onto the battlefield tapped.","colors":["G","R"],"keywords":[],"cmc":2,"layout":"normal"},
};

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b406-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', 'library'); c.definitionId = id;
  if (zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone });
  const z = zone === 'library' ? 'remainingLibrary' : zone;
  const got = t.P(i).deck[z].find(x => x.instanceId === c.instanceId); got.enteredTurn = 0; got.controlSinceTurn = 0;
  if (zone === 'library') { const lib = t.P(i).deck.remainingLibrary; lib.splice(lib.indexOf(got), 1); lib.unshift(got); }
  return got;
}
const card = (t, n, zone = 'hand', i = 0) => mk(t, i, zone, CARDS[n]);
const land = (t, i, extra = '') => mk(t, i, 'battlefield', SC(`Prism${++uid}`, 'Land', `{T}: Add one mana of any color.${extra}`));
function base(lands = 12) {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  for (let i = 0; i < lands; i++) land(t, 0);
  return t;
}
const bear = (t, i, n, p = 2, tough = p, x = {}) => mk(t, i, 'battlefield', SC(n, x.type || 'Creature — Bear', x.text || '', { p: String(p), t: String(tough), mv: 2, cost: '{2}', ...x }));
const def = (t, c) => defOf(t.game, c);
const pid = (t, i) => t.P(i).playerId;
const ZONES = ['battlefield', 'hand', 'graveyard', 'exile', 'remainingLibrary'];
const where = (t, c) => { for (const [i, p] of t.game.players.entries()) for (const z of ZONES) { const h = (p.deck[z] || []).find(x => x.instanceId === c.instanceId); if (h) return { zone: z === 'remainingLibrary' ? 'library' : z, i, card: h }; } return { zone: null }; };
const zone = (t, c) => where(t, c).zone;
const now = (t, c) => where(t, c).card;
/** Answer every decision with pick(decision) (undefined: the first / minimum choice) and pass until the stack is empty. */
function flow(t, pick = () => undefined, log = []) {
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) {
      log.push(d);
      let v = pick(d);
      if (v === undefined) v = d.kind === 'choose-many' ? d.options.slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.kind === 'text' ? 'Nothing' : d.options?.[0]?.id;
      const who = t.game.players.findIndex(p => p.playerId === d.playerId);
      const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, t.as(who));
      if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
      continue;
    }
    if (t.game.flow.priority?.holderId) {
      if (!t.game.stack.length && !(t.game.pendingTriggers || []).length) break;
      const r = t.ctl.dispatch({ type: 'pass' }, { playerId: t.game.flow.priority.holderId, isHost: false }); if (!r.ok) throw new Error(r.error); continue;
    }
    if ((t.game.pendingTriggers || []).length || t.game.stack.length) { t.edit({ kind: 'life', playerId: pid(t, 0), delta: 0 }); continue; }
    break;
  }
  return log;
}
const want = (...ids) => d => { if (!d.options) return undefined; const hit = ids.filter(id => d.options.some(o => o.id === id)); return d.kind === 'choose-many' ? (hit.length ? hit.slice(0, d.max) : undefined) : hit[0]; };
const say = (name, rest = () => undefined) => d => (d.kind === 'text' ? name : rest(d));
function cast(t, c, pick, log) { const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (!r.ok) throw new Error(`cast ${def(t, c).name}: ${r.error}`); return flow(t, pick, log); }
function activate(t, c, n, pick, log) { const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: parseActivatedAbilities(def(t, c))[n].id }, t.as(0)); if (!r.ok) return r.error; flow(t, pick, log); return ''; }
section('audit: the cards are read');
for (const n of Object.keys(CARDS)) {
  const p = scryfallToDefinition({ color_identity: [], ...CARDS[n] }), r = analyzeDefinitionSupport(/Instant|Sorcery/.test(p.typeLine) ? { ...p, oracleText: castText(p.oracleText) } : p);
  check(`${n}: nothing unread`, !(r.unsupported || []).some(x => /^(Spell|Trigger|Activated):/.test(x)), JSON.stringify(r.unsupported));
}
const life = (t, i) => t.P(i).life;
const run = (t, i, fx, b = {}) => applyEffects(t.game, pid(t, i), fx, b);
const field = (t, i) => t.P(i).deck.battlefield;
const treasures = t => field(t, 0).filter(c => def(t, c).name === 'Treasure').length;
const libn = (t, i) => t.P(i).deck.remainingLibrary.length;
const creature = (t, i, n, x = {}) => mk(t, i, x.zone || 'battlefield', SC(n, x.type || 'Creature — Bear', x.text || '', { p: String(x.p ?? 2), t: String(x.t ?? x.p ?? 2), mv: x.mv ?? 2, cost: '{2}', colors: x.colors || [] }));
const spell = (t, n = 'Bolt') => mk(t, 1, 'hand', SC(n, 'Instant', `${n} deals 3 damage to any target.`, { cost: '{R}', mv: 1, colors: ['R'] }));
/** Player 1 casts c (holding it on the stack): give priority to 1 first. */
function castOpp(t, c, pick) {
  for (let i = 0; i < 5; i++) land(t, 1);
  t.game.flow.priority = { ...(t.game.flow.priority || {}), holderId: pid(t, 1) };
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(1));
  if (!r.ok) throw new Error(`opp cast: ${r.error}`);
  for (let n = 0; n < 10; n++) { const d = t.decision(); if (!d) break; t.ctl.dispatch({ type: 'answer', key: d.key, value: pick(d) }, t.as(t.game.players.findIndex(p => p.playerId === d.playerId))); }
  t.ctl.dispatch({ type: 'pass' }, { playerId: pid(t, 1), isHost: false });
}

section('Singularity Rupture');
{
  const t = base(), c = card(t, 'Singularity Rupture'), a = bear(t, 1, 'A'), n1 = libn(t, 1), n0 = libn(t, 0), log = [];
  cast(t, c, d => (d.kind === 'choose-many' ? [pid(t, 1)] : undefined), log);
  check('all destroyed, only the chosen player mills half', zone(t, a) === 'graveyard' && libn(t, 1) === n1 - Math.floor(n1 / 2) && libn(t, 0) === n0, `${zone(t, a)} ${libn(t, 1)}/${n1} ${libn(t, 0)}/${n0}`);
}

section('Priest of Forgotten Gods');
for (const chosen of [true, false]) {
  const t = base(), p = card(t, 'Priest of Forgotten Gods', 'battlefield'), a = creature(t, 0, 'Fod1'), b = creature(t, 0, 'Fod2'), v = creature(t, 1, 'Victim'), w = creature(t, 1, 'Other');
  const l1 = life(t, 1), hand = t.P(0).deck.hand.length, l0 = life(t, 0);
  
  const err = activate(t, p, 0, d => (/target players/i.test(d.prompt || '') ? (chosen ? [pid(t, 1)] : []) : d.playerId === pid(t, 1) && d.options?.some(o => o.id === w.instanceId) ? w.instanceId : d.kind === "choose-many" ? [a.instanceId, b.instanceId].filter(id => d.options.some(o => o.id === id)) : undefined));

  check(`${chosen ? 'targeted' : 'nobody'}: cost paid, card drawn`, !err && zone(t, a) === 'graveyard' && zone(t, b) === 'graveyard' && t.P(0).deck.hand.length === hand + 1, `${err} ${t.P(0).deck.hand.length - hand} ${zone(t, a)} ${zone(t, b)}`);
  if (chosen) check('two black mana added', Number(t.P(0).mana.floating?.B || 0) === 2, JSON.stringify(t.P(0).mana));
  if (chosen) check('victim picks the creature, loses 2; you lose nothing', zone(t, w) === 'graveyard' && zone(t, v) === 'battlefield' && life(t, 1) === l1 - 2 && life(t, 0) === l0, `${zone(t, w)} ${zone(t, v)} ${life(t, 1)}`);
  else check('nobody targeted: no loss', zone(t, w) === 'battlefield' && life(t, 1) === l1);
}

section('Sepulchral Primordial');
{
  const t = base(), s = card(t, 'Sepulchral Primordial'), a = creature(t, 1, 'Dead', { zone: 'graveyard' }), mine = creature(t, 0, 'Mine', { zone: 'graveyard' }), log = [];
  cast(t, s, want(a.instanceId), log);
  check("takes an opponent's creature card under your control", where(t, a).zone === 'battlefield' && where(t, a).i === 0 && zone(t, mine) === 'graveyard', `${zone(t, a)} ${where(t, a).i}`);
}

section('Ugin');
{
  const t = base(), u = card(t, 'Ugin, the Spirit Dragon', 'battlefield');
  now(t, u).counters = { loyalty: 20 };
  const red = creature(t, 1, 'Red', { colors: ['R'], mv: 2 }), big = creature(t, 1, 'Big', { colors: ['R'], mv: 5 }), grey = creature(t, 1, 'Grey', { mv: 1 }), my = creature(t, 0, 'Green', { colors: ['G'], mv: 3 });
  const err = activate(t, u, 1, d => (d.kind === 'number' ? 3 : undefined));
  check('-X exiles coloured permanents with mana value X or less, both sides', !err && zone(t, red) === 'exile' && zone(t, my) === 'exile' && zone(t, big) === 'battlefield' && zone(t, grey) === 'battlefield' && now(t, u).counters.loyalty === 17, `${err} ${zone(t, red)} ${zone(t, my)} ${now(t, u).counters.loyalty}`);
}
{
  const t = base(), u = card(t, 'Ugin, the Spirit Dragon', 'battlefield');
  now(t, u).counters = { loyalty: 20 };
  const host = creature(t, 0, 'Host'), aura = mk(t, 0, 'hand', SC('Wings', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature has flying.', { cost: '{1}', mv: 1 })), bolt = mk(t, 0, 'hand', SC('Zap', 'Instant', 'Draw a card.', {}));
  const top = mk(t, 0, 'library', SC('Drawn', 'Creature — Bear', '', { p: '1', t: '1' })), l = life(t, 0), log = [];
  const err = activate(t, u, 2, d => (/Put up to seven/.test(d.prompt || '') ? [aura.instanceId, top.instanceId] : /enchant/.test(d.prompt || '') ? host.instanceId : d.kind === 'choose-many' ? [] : undefined), log);
  const offered = log.find(d => /Put up to seven/.test(d.prompt || ''));
  check('-10: 7 life, draws 7, puts permanents (also one just drawn), Aura attached', !err && life(t, 0) === l + 7 && zone(t, top) === 'battlefield' && now(t, aura).attachedTo === host.instanceId && zone(t, bolt) === 'hand', `${err} ${zone(t, top)} ${zone(t, aura)}`);
  check('instants are not offered', offered && !offered.options.some(o => o.id === bolt.instanceId));
}

section('Zack Fair');
{
  const t = base(), z = card(t, 'Zack Fair', 'battlefield'), a = creature(t, 0, 'Heir'), sword = mk(t, 0, 'battlefield', SC('Blade', 'Artifact — Equipment', 'Equipped creature gets +1/+1.\nEquip {1}', { mv: 1 }));
  now(t, z).counters = { '+1/+1': 2 }; now(t, sword).attachedTo = z.instanceId;
  const err = activate(t, z, 0, want(a.instanceId));
  check('counters and Equipment move, indestructible', !err && now(t, a).counters['+1/+1'] === 2 && now(t, sword).attachedTo === a.instanceId && hasKeyword(now(t, a), def(t, a), 'indestructible', t.game), `${err} ${JSON.stringify(now(t, a)?.counters)} ${now(t, sword).attachedTo}`);
}

section('Party Thrasher');
for (const yes of [true, false]) {
  const t = base(), p = card(t, 'Party Thrasher', 'battlefield'), d1 = mk(t, 0, 'hand', SC('Junk', 'Sorcery', 'Draw a card.'));
  const y = mk(t, 0, 'library', SC('Second', 'Sorcery', 'Draw a card.', { cost: '{1}', mv: 1 })), x = mk(t, 0, 'library', SC('First', 'Sorcery', 'Draw a card.', { cost: '{1}', mv: 1 }));
  queueTriggers(t.game, { type: 'precombat-main-start', playerId: pid(t, 0), controllerId: pid(t, 0) });
  if (!(t.game.pendingTriggers || []).length) queueTriggers(t.game, { type: 'main-start', playerId: pid(t, 0), controllerId: pid(t, 0) });
  flow(t, d => (d.kind === 'confirm' || d.options?.some(o => o.id === 'yes') ? (yes ? (d.kind === 'confirm' ? true : 'yes') : (d.kind === 'confirm' ? false : 'no')) : d.options?.some(o => o.id === x.instanceId) ? (d.kind === 'choose-many' ? [x.instanceId] : x.instanceId) : undefined));
  if (yes) check('discard, two exiled, one playable', zone(t, d1) === 'graveyard' && zone(t, x) === 'exile' && zone(t, y) === 'exile' && !!now(t, x).playPermission && !now(t, y).playPermission, `${zone(t, d1)} ${zone(t, x)} ${zone(t, y)} ${JSON.stringify(now(t, x).playPermission)}`);
  else check('declined: nothing happens', zone(t, d1) === 'hand' && zone(t, x) === 'library', `${zone(t, d1)} ${zone(t, x)}`);
  if (yes) { const conv = c => modeCost(t.game, t.P(0), c, def(t, c), { id: 'normal', cost: '{1}' }).convoke.length; const inHand = mk(t, 0, 'hand', SC('Third', 'Sorcery', 'Draw a card.')), beast = mk(t, 0, 'exile', SC('Beast', 'Creature — Beast', '', { p: '1', t: '1' })); check('convoke: noncreature spells from exile only', conv(now(t, x)) === 1 && conv(inHand) === 0 && conv(beast) === 0, [conv(now(t, x)), conv(inHand), conv(beast)].join()); }
}

section('Pain for All');
{
  const t = base(), host = creature(t, 0, 'Brute', { p: 4 }), aura = card(t, 'Pain for All'), v = creature(t, 1, 'Wall', { p: 1, t: 9 }), log = [];
  cast(t, aura, d => (/other target/.test(d.prompt || '') ? v.instanceId : d.options?.some(o => o.id === host.instanceId) ? host.instanceId : undefined), log);
  const pick = log.find(d => /other target/.test(d.prompt || ''));
  check('enchanted creature deals its power to another target', now(t, v).damageMarked === 4, JSON.stringify(now(t, v)));
  check('the enchanted creature is not offered', pick && !pick.options.some(o => o.id === host.instanceId));
}

{
  const t = base(), host = creature(t, 0, 'Brute', { p: 4, t: 9 }), aura = card(t, 'Pain for All'), v = creature(t, 1, 'Wall', { p: 1, t: 9 });
  cast(t, aura, d => (/other target/.test(d.prompt || '') ? v.instanceId : d.options?.some(o => o.id === host.instanceId) ? host.instanceId : undefined));
  const l = life(t, 1), mine = life(t, 0);
  const b = mk(t, 1, 'hand', SC('Jab', 'Instant', 'Jab deals 2 damage to target creature.', { cost: '{R}', mv: 1, colors: ['R'] }));
  castOpp(t, b, d => (d.options?.some(o => o.id === host.instanceId) ? host.instanceId : d.options?.[0]?.id));
  flow(t);
  check('damage to the enchanted creature is dealt to each opponent', life(t, 1) === l - 2 && life(t, 0) === mine, `${life(t, 1)}/${l} ${zone(t, b)} ${now(t, host).damageMarked}`);
}

section('Halvar');
{
  const t = base(), h = card(t, 'Halvar, God of Battle // Sword of the Realms', 'battlefield'), a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), foe = creature(t, 1, 'Foe');
  const sword = mk(t, 0, 'battlefield', SC('Blade', 'Artifact — Equipment', 'Equipped creature gets +1/+1.\nEquip {1}', { mv: 1 }));
  now(t, sword).attachedTo = a.instanceId;
  queueTriggers(t.game, { type: 'combat-start', playerId: pid(t, 0), controllerId: pid(t, 0) });
  if (!(t.game.pendingTriggers || []).length) queueTriggers(t.game, { type: 'begin-combat', playerId: pid(t, 0), controllerId: pid(t, 0) });
  const log = [];
  flow(t, want(sword.instanceId, b.instanceId), log);
  check('moves the Equipment to your other creature', now(t, sword).attachedTo === b.instanceId, `${now(t, sword).attachedTo} ${log.map(d => d.prompt)}`);
  check('equipped creature has double strike', hasKeyword(now(t, b), def(t, b), 'double strike', t.game));
}

section('Armored Skyhunter');
{
  const t = base(), s = card(t, 'Armored Skyhunter', 'battlefield'), a = creature(t, 0, 'A');
  const sword = mk(t, 0, 'library', SC('Blade', 'Artifact — Equipment', 'Equipped creature gets +1/+1.\nEquip {1}', { mv: 1 })), n = libn(t, 0);
  queueTriggers(t.game, { type: 'attacks', sourceId: s.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1) });
  flow(t, want(sword.instanceId, a.instanceId));
  check('Equipment enters and is attached; library shrinks by one', zone(t, sword) === 'battlefield' && now(t, sword).attachedTo === a.instanceId && libn(t, 0) === n - 1, `${zone(t, sword)} ${now(t, sword).attachedTo} ${libn(t, 0)}/${n}`);
}

section('Aven Interrupter');
{
  const t = base(), av = card(t, 'Aven Interrupter'), b = spell(t), mine = creature(t, 0, 'Mine', { p: 1 });
  castOpp(t, b, d => (d.options?.some(o => o.id === mine.instanceId) ? mine.instanceId : d.options?.[0]?.id));
  const log = [];
  cast(t, av, d => (d.options?.find(o => /Bolt/.test(o.label))?.id), log);
  const got = now(t, b);
  check('the spell is exiled, plotted, and does nothing', zone(t, b) === 'exile' && got.plotted === true && zone(t, mine) === 'battlefield', `${zone(t, b)} ${zone(t, mine)} ${t.game.stack.length}`);
  const opt = () => castOptions(t.game, t.P(1), now(t, b), def(t, b)).find(o => o.id === 'plot');
  t.game.turnNumber += 1;
  const c = opt();
  check('its owner pays {2} more to cast it from exile', c?.fullCost === '{2}', JSON.stringify(c?.fullCost));
}

section('Forge of Heroes');
{
  const t = base(), f = card(t, 'Forge of Heroes', 'battlefield'), a = creature(t, 0, 'Boss'), old = creature(t, 0, 'Old');
  now(t, a).isCommander = true; now(t, old).isCommander = true; now(t, a).enteredTurn = t.game.turnNumber;
  const log = [], err = activate(t, f, 1, want(a.instanceId), log);
  check('+1/+1 counter on the commander that entered this turn only', now(t, a).counters?.['+1/+1'] === 1 && !log.some(d => d.options?.some(o => o.id === old.instanceId)), `${err} ${JSON.stringify(now(t, a).counters)}`);
}

section('Siren Stormtamer');
{
  const t = base(), s = card(t, 'Siren Stormtamer', 'battlefield'), mine = creature(t, 0, 'Mine', { p: 1 }), b = spell(t);
  castOpp(t, b, d => (d.options?.some(o => o.id === mine.instanceId) ? mine.instanceId : d.options?.[0]?.id));
  const log = [], err = activate(t, s, 0, d => d.options?.find(o => /Bolt/.test(o.label))?.id, log);
  check('counters the spell aimed at your creature', !err && zone(t, mine) === 'battlefield' && zone(t, b) === 'graveyard', `${err} ${zone(t, mine)} ${zone(t, b)}`);
}
{
  const t = base(), s = card(t, 'Siren Stormtamer', 'battlefield'), theirs = creature(t, 1, 'Theirs', { p: 1 }), b = spell(t);
  castOpp(t, b, d => (d.options?.some(o => o.id === theirs.instanceId) ? theirs.instanceId : d.options?.[0]?.id));
  const log = [];
  const refused = activate(t, s, 0, undefined, log); flow(t);
  check('a spell aimed at their own creature is not offered and resolves', !!refused && !log.some(d => d.options?.some(o => /Bolt/.test(o.label))) && zone(t, theirs) === 'graveyard', `${zone(t, theirs)}`);
}

section('Lithoform Engine');
{
  const t = base(), e = card(t, 'Lithoform Engine', 'battlefield');
  const bearCard = mk(t, 0, 'hand', SC('Cub', 'Creature — Bear', '', { p: '2', t: '2', cost: '{2}', mv: 2 }));

  const r = t.ctl.dispatch({ type: 'play', instanceId: bearCard.instanceId }, t.as(0));

  const err = activate(t, e, 2, d => d.options?.find(o => /Cub/.test(o.label))?.id);
  check('the permanent spell is copied into a token', r.ok && !err && field(t, 0).filter(c => def(t, c).name === 'Cub').length === 2, `${r.error} ${err} ${field(t, 0).filter(c => def(t, c).name === 'Cub').length}`);
}

section('Invert Polarity');
{
  let won = 0, lost = 0;
  for (let i = 0; i < 12 && !(won && lost); i++) {
    seedRandom(100 + i);
    const t = base(), inv = card(t, 'Invert Polarity'), b = spell(t), mine = creature(t, 0, 'Mine', { p: 1 }), theirs = creature(t, 1, 'Theirs', { p: 1 });
    castOpp(t, b, d => (d.options?.some(o => o.id === mine.instanceId) ? mine.instanceId : d.options?.[0]?.id));
    cast(t, inv, d => d.options?.find(o => /Bolt/.test(o.label))?.id ?? (d.kind === 'confirm' ? true : d.options?.some(o => o.id === theirs.instanceId) ? theirs.instanceId : undefined));
    if (zone(t, theirs) === 'graveyard') { won++; check('won: you control the spell and aimed it anew', zone(t, mine) === 'battlefield' && zone(t, b) === 'graveyard' && where(t, b).i === 1, `${zone(t, mine)} ${zone(t, b)}`); }
    else { lost++; check('lost: the spell is countered', zone(t, mine) === 'battlefield' && zone(t, theirs) === 'battlefield' && zone(t, b) === 'graveyard', `${zone(t, mine)} ${zone(t, theirs)} ${zone(t, b)}`); }
  }
  check('both flip results seen', won && lost, `${won} ${lost}`);
  seedRandom(11);
}
{
  let seen = false;
  for (let i = 0; i < 12 && !seen; i++) {
    seedRandom(200 + i);
    const t = base(), inv = card(t, 'Invert Polarity'), b = mk(t, 1, 'hand', SC('Cub', 'Creature — Bear', '', { p: '2', t: '2', cost: '{2}', mv: 2 }));
    t.game.activePlayerId = pid(t, 1);
    castOpp(t, b, d => d.options?.[0]?.id);
    cast(t, inv, d => d.options?.find(o => /Cub/.test(o.label))?.id);
    if (zone(t, b) === 'battlefield') { seen = true; check('won on a creature spell: it enters under your control', (now(t, b).controllerId || pid(t, where(t, b).i)) === pid(t, 0), `${where(t, b).i} ${now(t, b).controllerId}`); }
  }
  check('a won flip on a creature spell seen', seen);
  seedRandom(11);
}

section('Ruthless Technomancer');
for (const yes of [true, false]) {
  const t = base(), f = creature(t, 0, 'Fat', { p: 3 }), r = card(t, 'Ruthless Technomancer');
  cast(t, r, d => (d.options?.some(o => o.id === f.instanceId) ? (yes ? f.instanceId : null) : d.kind === 'confirm' ? true : undefined));
  check(yes ? 'sacrifices another creature for that many Treasures' : 'declined: nothing', yes ? zone(t, f) === 'graveyard' && treasures(t) === 3 : zone(t, f) === 'battlefield' && treasures(t) === 0, `${zone(t, f)} ${treasures(t)}`);
}
{
  const t = base(), r = card(t, 'Ruthless Technomancer', 'battlefield'), small = creature(t, 0, 'Small', { p: 2, zone: 'graveyard' }), large = creature(t, 0, 'Large', { p: 5, zone: 'graveyard' });
  const arts = [1, 2].map(i => mk(t, 0, 'battlefield', SC(`Cog${i}`, 'Artifact', '', {})));
  const log = [], err = activate(t, r, 0, d => (d.kind === 'number' ? 2 : d.options?.some(o => o.id === small.instanceId) ? small.instanceId : undefined), log);
  const pick = log.find(d => d.options?.some(o => o.id === small.instanceId));
  check('returns a creature card with power X or less, X artifacts paid', !err && zone(t, small) === 'battlefield' && arts.every(a => zone(t, a) === 'graveyard') && !pick.options.some(o => o.id === large.instanceId), `${err} ${zone(t, small)} ${arts.map(a => zone(t, a))}`);
}

section("Worldsoul's Rage");
{
  const t = base(), w = card(t, "Worldsoul's Rage"), v = creature(t, 1, 'V', { p: 1, t: 9 });
  const h = mk(t, 0, 'hand', SC('HandLand', 'Land')), g = mk(t, 0, 'graveyard', SC('GyLand', 'Land')), g2 = mk(t, 0, 'graveyard', SC('GyLand2', 'Land'));
  const log = [];
  cast(t, w, d => (d.kind === 'number' ? 2 : /land cards/.test(d.prompt || '') ? [h.instanceId, g.instanceId] : d.options?.some(o => o.id === v.instanceId) ? v.instanceId : undefined), log);
  check('X damage and up to X lands tapped', now(t, v).damageMarked === 2 && zone(t, h) === 'battlefield' && now(t, h).tapped && zone(t, g) === 'battlefield' && zone(t, g2) === 'graveyard', `${JSON.stringify(now(t, v))} ${zone(t, h)} ${zone(t, g)}`);
}

section('no legal target');
{
  const t = base(), s = card(t, 'Siren Stormtamer', 'battlefield'), f = card(t, 'Forge of Heroes', 'battlefield');
  const e1 = activate(t, s, 0), e2 = activate(t, f, 1);
  check('Siren Stormtamer and Forge of Heroes cannot be activated with nothing to target, costs not paid', !!e1 && !!e2 && zone(t, s) === 'battlefield' && !now(t, f).tapped, `${e1} | ${e2}`);
  const av = card(t, 'Aven Interrupter');
  cast(t, av);
  check('Aven Interrupter with no spell to exile just enters', zone(t, av) === 'battlefield' && !t.game.stack.length && !(t.game.pendingTriggers || []).length && !t.decision(), `${zone(t, av)} ${t.game.stack.length} ${JSON.stringify(t.decision())}`);
}

done();
