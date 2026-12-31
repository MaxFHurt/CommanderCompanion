// Card rules batch 78 (agent C, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices that depend on the game as the spell
// or ability resolves are custom requirement kinds (b188C-…).
//  Mild-Mannered Librarian, Loxodon Peacekeeper, Steer Clear, Lethal Exploit, Unruly Krasis, Watchers of the Dead, Global Ruin,
//  Eye of Doom, Denying Wind, Supreme Inquisitor, Nightmare Incursion, Sins of the Past, Darigaaz, Fickle Efreet, Nether Shadow,
//  Skirk Drill Sergeant, 70,000 Light-Years from Home, Riptide Replicator, Twist Allegiance, Breaking Wave, Spiteful Shadows,
//  Fractured Loyalty, Dispense Justice, Urza's Tome, Reckoner Shakedown, Murmurs from Beyond, Psychic Intrusion, Mire's Toll,
//  Advice from the Fae, Chief Magistrate of Mercadia, Frontline Strategist, Swift Warkite, Ardent Dustspeaker, Auntie's Snitch.
import { definitionFor, locateCardInGame, moveCard, changeControl } from './effects.js';
import { effectivePower } from './combat.js';
import { shuffleLibrary } from './deck.js';
import { isModifiedB125B } from './effects-b125B.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const head = d => String(d?.typeLine || '').split('—')[0];
const subs = d => String(d?.typeLine || '').split('—')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const changeling = d => /\bChangeling\b/i.test(String(d?.oracleText || '')) || (d?.keywords || []).some(k => /^changeling$/i.test(k));
const hasSubCard = (d, t) => new RegExp(`(^|\\s)${t}(\\s|$)`, 'i').test(subs(d).trim()) || changeling(d);
const hasSub = (d, t) => new RegExp(`(^|\\s)${t}(\\s|$)`, 'i').test(subs(d).trim()) || (isType(d, 'Creature') && changeling(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const ctrlOf = h => h.card.controllerId || h.player.playerId;
const fieldOf = (game, pid) => (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => (c.controllerId || p.playerId) === pid));
const inOrder = (game, controllerId) => { const all = (game.players || []).filter(x => !x.eliminated); const at = Math.max(0, all.findIndex(x => x.playerId === controllerId)); return [...all.slice(at), ...all.slice(0, at)]; };
const oppsOf = (game, id) => inOrder(game, id).filter(p => p.playerId !== id);
const esc = s => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const BASICS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];
const COLORS = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
const WORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const isHistoric = d => /\b(?:Artifact|Legendary)\b/.test(head(d)) || /\bSaga\b/.test(subs(d));

/** Whole-text reader: returns a compiled result or null. */
export function wholeB188C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase(), full = norm(sourceName).toLowerCase(), self = `(?:${esc(full)}|${esc(full.split(',')[0])})`;
  const c = t => compileFn(t, { sourceName });
  const is = n => String(sourceName || '') === n;
  const asked = kind => done([{ kind, bind: 'b188C' }], [{ kind, bind: 'b188C' }]);
  const playerReq = (opponent = false) => ({ kind: 'player', bind: 'player0', scope: opponent ? 'opponent' : 'player', label: opponent ? 'target opponent' : 'target player' });
  const targeted = (kind, opponent = false, extra = {}) => done([{ kind, bind: 'b188C' }], [playerReq(opponent), { kind, bind: 'b188C', playerBind: 'player0', ...extra }]);
  let m;

  if (/^this creature becomes a werewolf\. put two \+1\/\+1 counters on it and you draw a card(?:\. activate only once)?$/.test(l)) {
    const draw = c('Draw a card.');
    return ok(draw) ? done([{ kind: 'animate', bind: 'sourceId', power: null, toughness: null, addTypes: [], subtypes: ['Werewolf'], replaceSubtypes: true, keywords: [], colors: null, expires: null },
      { kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 2 }, ...draw.effects]) : null;
  }
  if (l === 'the player with the lowest life total gains control of this creature. if two or more players are tied for lowest life total, you choose one of them, and that player gains control of this creature')
    return asked('b188C-lowest');
  if (new RegExp(`^${self} deals 2 damage to target attacking or blocking creature\\. ${self} deals 4 damage to that creature instead if you controlled a mount as you cast this spell$`).test(l)) {
    const a = c(`${sourceName} deals 2 damage to target attacking or blocking creature.`);
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'damage' && a.requirements.length === 1 ? done([{ ...a.effects[0], amount: { kind: 'binding', bind: 'steerB188C' } }], a.requirements) : null;
  }
  if (l === 'target creature gets -2/-2 until end of turn. it gets an additional -1/-1 until end of turn for each modified creature you controlled as you cast this spell') {
    const a = c('Target creature gets -2/-2 until end of turn.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'pump' ? done([a.effects[0], { kind: 'b188C-exploit', bind: a.effects[0].bind }], a.requirements) : null;
  }
  if (l === "you may have the base power and toughness of another target creature you control become x/x until end of turn, where x is this creature's power") {
    const a = c('Another target creature you control gets +1/+1 until end of turn.');
    return ok(a) && a.requirements.length === 1 ? done([{ kind: 'b188C-krasis', bind: a.requirements[0].bind, mayBind: 'may188C' }],
      [...a.requirements, { kind: 'yes-no', bind: 'may188C', label: "Set its base power and toughness to this creature's power until end of turn?" }]) : null;
  }
  if (l === 'each opponent chooses two cards in their graveyard and exiles the rest') return asked('b188C-watchers');
  if (l === 'each player chooses from the lands they control a land of each basic land type, then sacrifices the rest') return asked('b188C-ruin');
  if (l === 'each player chooses a nonland permanent and puts a doom counter on it') return asked('b188C-doom');
  if ((m = l.match(/^search target player's library for up to (five|seven) cards and exile them\. then that player shuffles$/)))
    return targeted('b188C-search', false, { max: WORDS[m[1]] });
  if (l === "search target player's library for up to x cards, where x is the number of swamps you control, and exile them. then that player shuffles")
    return targeted('b188C-search', false, { max: 'swamps' });
  if (new RegExp(`^until end of turn, you may cast target instant or sorcery card from your graveyard without paying its mana cost\\. if that spell would be put into your graveyard, exile it instead\\. exile ${self}$`).test(l)) {
    const a = c('You may cast target instant or sorcery card from your graveyard without paying its mana cost. If that spell would be put into your graveyard, exile it instead.');
    const x = c('Draw a card. Exile this spell.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'cast-from-graveyard' && ok(x) && x.effects[1]?.kind === 'exile-self'
      ? done([{ ...a.effects[0], thisTurn: true }, x.effects[1]], a.requirements) : null;
  }
  if (is('Darigaaz, the Igniter') && new RegExp(`^choose a color, then that player reveals their hand and ${self} deals damage to the player equal to the number of cards of that color revealed this way$`).test(l))
    return asked('b188C-darigaaz');
  if (l === 'flip a coin at end of combat. if you lose the flip, an opponent gains control of this creature')
    return done([{ kind: 'delay', when: { event: 'end-combat' }, effects: [{ kind: 'b188C-efreet', bind: 'b188C' }], requirements: [{ kind: 'b188C-efreet', bind: 'b188C' }] }]);
  if (l === 'if this card is in your graveyard with three or more creature cards above it, you may put this card onto the battlefield')
    return asked('b188C-shadow');
  if (l === "you may pay {2}{r}. if you do, reveal the top card of your library. if it's a goblin permanent card, put it onto the battlefield. otherwise, put it into your graveyard")
    return done([{ kind: 'may-pay', cost: '{2}{R}', lifeCost: 0, skip: 1 }, { kind: 'b188C-top-type', subtype: 'Goblin' }]);
  if (l === 'exile target creature or spacecraft. its controller may search their library for a basic land card, reveal it, put it into their hand, then shuffle') {
    const a = c('Exile target creature or Spacecraft.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'exile' && a.requirements.length === 1
      ? done([a.effects[0], { kind: 'b188C-land-hand', bind: 'b188C' }], [...a.requirements, { kind: 'b188C-land-hand', bind: 'b188C', targetBind: a.effects[0].bind }]) : null;
  }
  if (l === 'create an x/x creature token of the chosen color and type, where x is the number of charge counters on this artifact') return done([{ kind: 'b188C-replicator' }]);
  if (l === 'you and target opponent each gain control of all creatures the other controls until end of turn. untap those creatures. those creatures gain haste until end of turn')
    return done([{ kind: 'b188C-allegiance', bind: 'player0' }], [playerReq(true)]);
  if (/^(?:you may cast this spell as though it had flash if you pay \{2\} more to cast it\. )?simultaneously untap all tapped creatures and tap all untapped creatures$/.test(l))
    return done([{ kind: 'b188C-wave' }]);
  if (is('Spiteful Shadows') && l === 'it deals that much damage to its controller') return done([{ kind: 'b188C-shadows' }]);
  if (l === "that spell or ability's controller gains control of that creature") return done([{ kind: 'b188C-loyalty' }]);
  if (l === 'target player sacrifices an attacking creature of their choice. metalcraft — that player sacrifices two attacking creatures of their choice instead if you control three or more artifacts')
    return targeted('b188C-justice');
  if (l === 'draw a card. then discard a card unless you exile a historic card from your graveyard') return asked('b188C-tome');
  if (l === "target opponent reveals their hand. you may choose a nonland card from it. if you do, that player discards that card. if you don't, put two +1/+1 counters on a creature or vehicle you control")
    return targeted('b188C-shakedown', true);
  if (l === 'reveal the top three cards of your library. an opponent chooses one of them. put that card into your graveyard and the rest into your hand') return asked('b188C-murmurs');
  if (l === "target opponent reveals their hand. you choose a nonland card from that player's graveyard or hand and exile it. you may cast that card for as long as it remains exiled, and you may spend mana as though it were mana of any color to cast that spell")
    return targeted('b188C-intrusion', true);
  if (l === 'target player reveals a number of cards from their hand equal to the number of swamps you control. you choose one of them. that player discards that card')
    return targeted('b188C-toll');
  if (l === 'look at the top five cards of your library. if you control more creatures than each other player, put two of those cards into your hand. otherwise, put one of them into your hand. then put the rest on the bottom of your library in any order')
    return asked('b188C-fae');
  if (l === "create a 2/1 red goblin creature token with haste. then if you're the monarch, for each creature token you control, create a token that's a copy of it") {
    const a = c('Create a 2/1 red Goblin creature token with haste.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'create-token' ? done([a.effects[0], { kind: 'b188C-magistrate' }]) : null;
  }
  if (l === 'prevent all combat damage non-soldier creatures would deal this turn') return done([{ kind: 'b188C-strategist' }]);
  if (l === 'you may put a creature card with mana value 3 or less from your hand or graveyard onto the battlefield. that creature gains haste. return it to your hand at the beginning of the next end step')
    return asked('b188C-warkite');
  if (l === 'you may put an instant or sorcery card from your graveyard on the bottom of your library. if you do, exile the top two cards of your library. you may play those cards this turn')
    return asked('b188C-dustspeaker');
  if (is("Auntie's Snitch") && (l === 'if this card is in your graveyard, you may return this card to your hand' || l === 'you may return this card to your hand'))
    return done([{ kind: 'return-self-hand', fromGraveyard: true }]);
  return null;
}

// ---------------------------------------------------------------------------------------------
// transactions.js / ops.js hooks: what the caster controlled as the spell was cast (Steer Clear, Lethal Exploit).
export function castStateB188C(game, player) {
  const mine = fieldOf(game, player.playerId);
  return {
    dragon: mine.some(c => hasSub(definitionFor(game, c), 'Dragon')),   // b198B: Dragonlord's Prerogative
    mount: mine.some(c => hasSub(definitionFor(game, c), 'Mount')),
    faerie: mine.some(c => hasSub(definitionFor(game, c), 'Faerie')),   // b204A: Faerie Fencing
    modified: mine.filter(c => isType(definitionFor(game, c), 'Creature') && isModifiedB125B(game, c)).length,
  };
}
export function castBindingsB188C(top, bindings) {
  const s = top.kind === 'spell' && !top.isCopy ? top.castStateB188C : null;
  bindings.steerB188C = s?.mount ? 4 : 2;
  bindings.faerieB204A = !!s?.faerie;   // b204A
  bindings.modifiedB188C = Number(s?.modified || 0);
}

// ---------------------------------------------------------------------------------------------
/** combat.js hook: Frontline Strategist. */
export function combatPreventsB188C(x, source, def) {
  return x.scope === 'b188C-nonsoldier' && !!source && !hasSub(def, 'Soldier');
}

/** flow.js cleanup: Cursed Rack sets the chosen player's maximum hand size to four. */
export function cursedRackB188C(game, player) {
  const racked = (game.players || []).some(q => (q.deck?.battlefield || []).some(c => c.chosenPlayerId === player.playerId && /^The chosen player's maximum hand size is four\.$/m.test(String(definitionFor(game, c)?.oracleText || ''))));
  return racked ? 4 : Infinity;
}

/** Creature cards above this card in its owner's graveyard (the newest card is last in the list). */
function creaturesAbove(game, player, id) {
  const gy = player.deck?.graveyard || [], i = gy.findIndex(c => c.instanceId === id);
  return i < 0 ? -1 : gy.slice(i + 1).filter(c => isType(definitionFor(game, c), 'Creature')).length;
}

// ---------------------------------------------------------------------------------------------
/** effects.js: applies a b188C effect. */
export function applyB188C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId), got = effect.bind ? bindings[effect.bind] : null;
  const emitFx = e => emit(e);
  const move = (id, zone, opts = {}) => moveCard(game, id, zone, { onEvent: emitFx, ...opts });
  const discard = id => {
    const h = locateCardInGame(game, id);
    if (!h || h.zone !== 'hand') return;
    const n = nameOf(game, h.card), pid = h.player.playerId, definitionId = h.card.definitionId;
    move(id, 'graveyard');
    emitFx({ type: 'discard', playerId: pid, sourceId: id, definitionId });
    notes.push(`${h.player.displayName} discards ${n}.`);
  };
  const sacrifice = id => {
    const h = onField(game, id);
    if (!h) return;
    const n = nameOf(game, h.card), who = playerOf(game, ctrlOf(h));
    move(id, 'graveyard', { moveReason: 'sacrifice' });
    notes.push(`${who?.displayName || 'A player'} sacrifices ${n}.`);
  };
  const toExile = (id, zone) => {
    const h = locateCardInGame(game, id);
    if (!h || h.zone !== zone) return null;
    move(id, 'exile');
    const after = locateCardInGame(game, id);
    return after?.zone === 'exile' ? after.card : null;
  };

  if (k === 'b188C-lowest') {
    const src = onField(game, bindings.sourceId), to = got?.playerId && playerOf(game, got.playerId);
    if (!src || !to) { notes.push('Control does not change.'); return true; }
    const n = nameOf(game, src.card);
    if (ctrlOf(src) !== to.playerId) changeControl(game, bindings.sourceId, to.playerId, { bindings });
    notes.push(`${to.displayName} controls ${n}.`);
    return true;
  }
  if (k === 'b188C-exploit') {
    const n = Number(bindings.modifiedB188C || 0);
    if (n && onField(game, bindings[effect.bind])) run([{ kind: 'pump', bind: effect.bind, power: -n, toughness: -n, expires: 'cleanup' }]);
    return true;
  }
  if (k === 'b188C-krasis') {
    if (!bindings[effect.mayBind] || bindings[effect.mayBind] === 'no') return true;
    if (!onField(game, bindings[effect.bind])) return true;
    const src = onField(game, bindings.sourceId);
    if (!src) { notes.push('The creature whose power it copies is gone.'); return true; }
    const x = String(effectivePower(src.card, definitionFor(game, src.card), game));
    run([{ kind: 'animate', bind: effect.bind, power: x, toughness: x, addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }]);
    return true;
  }
  if (k === 'b188C-watchers') {
    for (const id of got?.exile || []) toExile(id, 'graveyard');
    notes.push(`${(got?.exile || []).length} card${(got?.exile || []).length === 1 ? ' is' : 's are'} exiled.`);
    return true;
  }
  if (k === 'b188C-ruin') {
    for (const id of got?.sacrifice || []) sacrifice(id);
    return true;
  }
  if (k === 'b188C-doom') {
    for (const id of got?.ids || []) if (onField(game, id)) run([{ kind: 'counter', bind: '__b188Cd', counter: 'doom', amount: 1 }], { __b188Cd: id });
    return true;
  }
  if (k === 'b188C-search') {
    const their = got && playerOf(game, got.playerId);
    if (!their) { notes.push('Nothing is searched.'); return true; }
    let n = 0;
    for (const id of got.ids) if (toExile(id, 'remainingLibrary')) n++;
    emitFx({ type: 'library-searched', playerId: controllerId, controllerId });
    shuffleLibrary(their.deck);
    notes.push(`${n} card${n === 1 ? ' is' : 's are'} exiled. ${their.displayName} shuffles.`);
    return true;
  }
  if (k === 'b188C-darigaaz') {
    const them = playerOf(game, bindings.eventPlayer);
    if (!them || !got?.color) return true;
    const hand = them.deck?.hand || [];
    const n = hand.filter(c => (definitionFor(game, c)?.colors || []).includes(got.color)).length;
    notes.push(`${them.displayName} reveals ${hand.map(c => nameOf(game, c)).join(', ') || 'an empty hand'}: ${n} ${COLORS[got.color]} card${n === 1 ? '' : 's'}.`);
    if (n) run([{ kind: 'damage', amount: n, bind: '__b188Cp' }], { __b188Cp: them.playerId });
    return true;
  }
  if (k === 'b188C-efreet') {
    const src = onField(game, bindings.sourceId);
    const heads = Math.random() < 0.5;
    notes.push(`${me.displayName} flips a coin and ${heads ? 'wins' : 'loses'} the flip.`);
    const to = got?.playerId && playerOf(game, got.playerId);
    if (!heads && src && to) { const n = nameOf(game, src.card); changeControl(game, bindings.sourceId, to.playerId, { bindings }); notes.push(`${to.displayName} gains control of ${n}.`); }
    return true;
  }
  if (k === 'b188C-shadow') {
    if (!got?.yes || creaturesAbove(game, me, bindings.sourceId) < 3) return true;
    const card = me.deck.graveyard.find(c => c.instanceId === bindings.sourceId);
    const n = nameOf(game, card);
    move(bindings.sourceId, 'battlefield', { controllerId });
    notes.push(`${n} returns to the battlefield.`);
    return true;
  }
  if (k === 'b188C-top-type') {
    const top = (me.deck?.remainingLibrary || [])[0];
    if (!top) { notes.push('The library is empty.'); return true; }
    const d = definitionFor(game, top), hit = !/\b(?:Instant|Sorcery)\b/.test(head(d)) && hasSubCard(d, effect.subtype);
    const n = nameOf(game, top);
    move(top.instanceId, hit ? 'battlefield' : 'graveyard', hit ? { controllerId } : {});
    notes.push(`${me.displayName} reveals ${n}: it goes ${hit ? 'onto the battlefield' : 'to the graveyard'}.`);
    return true;
  }
  if (k === 'b188C-land-hand') {
    const them = got && playerOf(game, got.playerId);
    if (!them || !got.search) return true;
    if (got.pick && (them.deck?.remainingLibrary || []).some(c => c.instanceId === got.pick)) {
      const n = nameOf(game, locateCardInGame(game, got.pick).card);
      move(got.pick, 'hand');
      notes.push(`${them.displayName} reveals ${n} and puts it into their hand.`);
    }
    emitFx({ type: 'library-searched', playerId: them.playerId, controllerId: them.playerId });
    shuffleLibrary(them.deck);
    notes.push(`${them.displayName} shuffles.`);
    return true;
  }
  if (k === 'b188C-replicator') {
    const src = locateCardInGame(game, bindings.sourceId)?.card;
    const n = Math.max(0, Number(src?.counters?.charge || 0)), color = String(src?.chosenColor || ''), type = src?.chosenCreatureType;
    if (!type) { notes.push('No creature type was chosen: create the token by hand.'); return true; }
    const letter = COLORS[color] ? color : Object.keys(COLORS).find(x => COLORS[x] === color.toLowerCase());
    run([{ kind: 'create-token', amount: 1, power: n, toughness: n, name: type, typeLine: `Token Creature — ${type}`, colors: letter ? [letter] : [] }]);
    return true;
  }
  if (k === 'b188C-allegiance') {
    const them = playerOf(game, bindings[effect.bind]);
    if (!them) return true;
    const creatures = pid => fieldOf(game, pid).filter(c => isType(definitionFor(game, c), 'Creature')).map(c => c.instanceId);
    const mine = creatures(controllerId), theirs = creatures(them.playerId);
    for (const id of theirs) changeControl(game, id, controllerId, { untilEndOfTurn: true, bindings });
    for (const id of mine) changeControl(game, id, them.playerId, { untilEndOfTurn: true, bindings });
    for (const id of [...theirs, ...mine]) run([{ kind: 'untap', bind: '__b188Cu' }, { kind: 'grant-keyword', bind: '__b188Cu', keyword: 'haste', enabled: true, expires: 'cleanup' }], { __b188Cu: id });
    notes.push('Those creatures change control until end of turn.');
    return true;
  }
  if (k === 'b188C-wave') {
    const all = (game.players || []).flatMap(p => p.deck?.battlefield || []).filter(c => isType(definitionFor(game, c), 'Creature'));
    const up = all.filter(c => c.tapped).map(c => c.instanceId), down = all.filter(c => !c.tapped).map(c => c.instanceId);
    for (const id of up) run([{ kind: 'untap', bind: '__b188Cw' }], { __b188Cw: id });
    for (const id of down) run([{ kind: 'tap', bind: '__b188Cw' }], { __b188Cw: id });
    return true;
  }
  if (k === 'b188C-shadows') {
    // "it" is the enchanted creature that was dealt damage (not the event card, which is what dealt it); if it has left the
    // battlefield, the controller it had when the damage was dealt is used.
    const hit = locateCardInGame(game, bindings.damagedB188C);
    const pid = hit?.zone === 'battlefield' ? ctrlOf(hit) : bindings.damagedCtrlB188C || hit?.player?.playerId;
    const n = Number(bindings.eventAmount || 0);
    if (!playerOf(game, pid) || !n) return true;
    run([{ kind: 'damage', amount: n, bind: '__b188Cp' }], { __b188Cp: pid, sourceId: bindings.damagedB188C });
    return true;
  }
  if (k === 'b188C-loyalty') {
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId)?.card;
    const host = onField(game, src?.attachedTo), to = playerOf(game, bindings.byPlayerB188C || bindings.eventPlayer);
    if (!host || !to) { notes.push('Control does not change.'); return true; }
    if (ctrlOf(host) !== to.playerId) { const n = nameOf(game, host.card); changeControl(game, host.card.instanceId, to.playerId, { bindings }); notes.push(`${to.displayName} gains control of ${n}.`); }
    return true;
  }
  if (k === 'b188C-justice') {
    for (const id of got?.ids || []) sacrifice(id);
    return true;
  }
  if (k === 'b188C-tome') {
    run([{ kind: 'draw', scope: 'you', amount: 1 }]);
    if (got?.exile) toExile(got.exile, 'graveyard');
    else if (got?.discard) discard(got.discard);
    return true;
  }
  if (k === 'b188C-shakedown') {
    if (got?.discard) discard(got.discard);
    else if (got?.counter && onField(game, got.counter)) run([{ kind: 'counter', bind: '__b188Cc', counter: '+1/+1', amount: 2 }], { __b188Cc: got.counter });
    return true;
  }
  if (k === 'b188C-murmurs') {
    for (const id of got?.seen || []) {
      const h = locateCardInGame(game, id);
      if (!h || h.zone !== 'remainingLibrary') continue;
      const n = nameOf(game, h.card), zone = id === got.pick ? 'graveyard' : 'hand';
      move(id, zone);
      notes.push(zone === 'hand' ? `${me.displayName} puts ${n} into their hand.` : `${n} goes to the graveyard.`);
    }
    return true;
  }
  if (k === 'b188C-intrusion') {
    const h = got?.pick && locateCardInGame(game, got.pick);
    if (!h || !['hand', 'graveyard'].includes(h.zone)) return true;
    const card = toExile(got.pick, h.zone);
    // Another player's card is kept with your exiled cards so you can cast it (it still belongs to its owner), as in effects-b114.js.
    const owner = card && locateCardInGame(game, got.pick)?.player;
    if (owner && owner.playerId !== controllerId) { owner.deck.exile.splice(owner.deck.exile.indexOf(card), 1); me.deck.exile.push(card); }
    if (card) { card.playPermission = { playerId: controllerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: true, anyMana: true, free: false }; notes.push(`${me.displayName} exiles ${nameOf(game, card)} and may cast it.`); }
    return true;
  }
  if (k === 'b188C-toll') {
    if (got?.pick) discard(got.pick);
    return true;
  }
  if (k === 'b188C-fae') {
    for (const id of got?.take || []) if (locateCardInGame(game, id)?.zone === 'remainingLibrary') move(id, 'hand');
    const lib = me.deck?.remainingLibrary || [];
    for (const id of got?.bottom || []) { const i = lib.findIndex(c => c.instanceId === id); if (i >= 0) lib.push(...lib.splice(i, 1)); }
    notes.push(`${me.displayName} puts ${(got?.take || []).length} into their hand and the rest on the bottom.`);
    return true;
  }
  if (k === 'b188C-magistrate') {
    if (!(me.statuses || []).some(x => String(x).toLowerCase() === 'monarch')) return true;
    const ids = fieldOf(game, controllerId).filter(c => c.token && isType(definitionFor(game, c), 'Creature')).map(c => c.instanceId);
    for (const id of ids) run([{ kind: 'copy-of', targetId: id, amount: 1 }]);
    return true;
  }
  if (k === 'b188C-strategist') {
    game.combatPrevention = [...(game.combatPrevention || []), { turn: game.turnNumber, scope: 'b188C-nonsoldier' }];
    notes.push('Combat damage from non-Soldier creatures is prevented this turn.');
    return true;
  }
  if (k === 'b188C-warkite') {
    const h = got?.pick && locateCardInGame(game, got.pick);
    if (!h || !['hand', 'graveyard'].includes(h.zone)) return true;
    move(got.pick, 'battlefield', { controllerId });
    if (!onField(game, got.pick)) return true;
    run([{ kind: 'grant-keyword', bind: '__b188Cw', keyword: 'haste', enabled: true, expires: null }], { __b188Cw: got.pick });
    run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b188C-back', targetId: got.pick }] }]);
    return true;
  }
  if (k === 'b188C-back') {
    const h = onField(game, effect.targetId);
    if (!h) return true;
    const n = nameOf(game, h.card);
    move(effect.targetId, 'hand');
    notes.push(`${n} returns to its owner's hand.`);
    return true;
  }
  if (k === 'b188C-dustspeaker') {
    if (!got?.pick || !(me.deck?.graveyard || []).some(c => c.instanceId === got.pick)) return true;
    move(got.pick, 'remainingLibrary');
    const lib = me.deck.remainingLibrary, i = lib.findIndex(c => c.instanceId === got.pick);
    if (i >= 0) lib.push(...lib.splice(i, 1));
    for (const id of lib.slice(0, 2).map(c => c.instanceId)) {
      const card = toExile(id, 'remainingLibrary');
      if (card) { card.playPermission = { playerId: controllerId, until: 'turn', grantedTurn: game.turnNumber, castOnly: false, free: false }; notes.push(`${me.displayName} may play ${nameOf(game, card)} this turn.`); }
    }
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
/** Questions asked before the effect resolves (hooked from effects-catalog.js gatherRequirement). */
export function gatherB188C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (!String(req.kind).startsWith('b188C-')) return false;
  const me = ctx?.player, name = ctx?.sourceName || 'Effect';
  const opt = (c, p, sub) => util.cardOption(game, c, p, sub);
  const one = (k, player, options, prompt, { none = false, noneLabel = 'None' } = {}) => {
    if (!options.length) return null;
    const pick = ask(k, () => ({ ...base, playerId: player.playerId, cancellable: false, kind: 'choose-one', private: true, title: `${name} — ${player.displayName}`, prompt, options, ...(none ? { allowNone: true, noneLabel } : {}) }));
    if (options.some(o => o.id === pick)) return pick;
    return none ? null : options[0].id;
  };
  const many = (k, player, options, min, max, prompt) => {
    if (!options.length || max <= 0) return [];
    const got = [].concat(ask(k, () => ({ ...base, playerId: player.playerId, cancellable: false, kind: 'choose-many', private: true, title: `${name} — ${player.displayName}`, prompt, options, min, max })) || []).filter(id => options.some(o => o.id === id));
    return [...new Set(got)].slice(0, max);
  };
  const them = req.playerBind ? playerOf(game, bindings[req.playerBind]) : null;
  const set = v => { bindings[req.bind] = v; return true; };
  const opponentPick = (k, prompt) => {
    const opps = oppsOf(game, me.playerId);
    if (opps.length <= 1) return opps[0]?.playerId || null;
    return one(k, me, opps.map(q => ({ id: q.playerId, label: q.displayName, playerId: q.playerId })), prompt);
  };

  if (req.kind === 'b188C-lowest') {
    const alive = inOrder(game, me.playerId), low = Math.min(...alive.map(p => Number(p.life || 0))), tied = alive.filter(p => Number(p.life || 0) === low);
    return set({ playerId: tied.length === 1 ? tied[0].playerId : one(key, me, tied.map(q => ({ id: q.playerId, label: q.displayName, playerId: q.playerId })), 'Who gains control? (tied for lowest life)') });
  }
  if (req.kind === 'b188C-watchers') {
    const exile = [];
    for (const q of oppsOf(game, me.playerId)) {
      const gy = q.deck?.graveyard || [];
      if (gy.length <= 2) continue;
      let keep = many(`${key}:${q.playerId}`, q, gy.map(c => opt(c, q, 'In your graveyard')), 2, 2, 'Choose two cards to keep in your graveyard. The rest are exiled.');
      for (const c of gy) if (keep.length < 2 && !keep.includes(c.instanceId)) keep = [...keep, c.instanceId];
      exile.push(...gy.map(c => c.instanceId).filter(id => !keep.includes(id)));
    }
    return set({ exile });
  }
  if (req.kind === 'b188C-ruin') {
    const sacrifice = [];
    for (const q of inOrder(game, me.playerId)) {
      const lands = fieldOf(game, q.playerId).filter(c => isType(definitionFor(game, c), 'Land'));
      const keep = new Set();
      for (const type of BASICS) {
        const rows = lands.filter(c => hasSub(definitionFor(game, c), type));
        if (!rows.length) continue;
        keep.add(rows.length === 1 ? rows[0].instanceId : one(`${key}:${q.playerId}:${type}`, q, rows.map(c => opt(c, q, `${type} you control`)), `Choose a ${type} to keep.`));
      }
      sacrifice.push(...lands.map(c => c.instanceId).filter(id => !keep.has(id)));
    }
    return set({ sacrifice });
  }
  if (req.kind === 'b188C-doom') {
    const ids = [];
    for (const q of inOrder(game, me.playerId)) {
      const rows = (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => !isType(definitionFor(game, c), 'Land')).map(c => opt(c, p, `${p.displayName} controls it`)));
      const pick = one(`${key}:${q.playerId}`, q, rows, 'Choose a nonland permanent to get a doom counter.');
      if (pick) ids.push(pick);
    }
    return set({ ids });
  }
  if (req.kind === 'b188C-search') {
    if (!them) return set(null);
    const max = req.max === 'swamps' ? fieldOf(game, me.playerId).filter(c => hasSub(definitionFor(game, c), 'Swamp')).length : Number(req.max);
    const rows = (them.deck?.remainingLibrary || []).map(c => opt(c, them, 'In their library'));
    return set({ playerId: them.playerId, ids: many(key, me, rows, 0, Math.min(max, rows.length), `Search ${them.displayName}'s library: exile up to ${max} cards.`) });
  }
  if (req.kind === 'b188C-darigaaz') {
    const color = ask(key, () => ({ ...base, kind: 'choose-one', cancellable: false, title: `${name} — choose a color`, prompt: 'Choose a color.', options: Object.keys(COLORS).map(x => ({ id: x, label: COLORS[x].replace(/^./, y => y.toUpperCase()), mana: x })) }));
    return set({ color: COLORS[color] ? color : null });
  }
  if (req.kind === 'b188C-efreet') return set({ playerId: opponentPick(key, 'If you lose the flip, which opponent gains control?') });
  if (req.kind === 'b188C-shadow') {
    if (creaturesAbove(game, me, bindings.sourceId) < 3) return set({ yes: false });
    return set({ yes: ask(key, () => ({ ...base, kind: 'choose-one', cancellable: false, title: name, prompt: 'Put this card onto the battlefield?', options: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }] })) === 'yes' });
  }
  if (req.kind === 'b188C-land-hand') {
    const h = onField(game, bindings[req.targetBind]);
    if (!h) return set(null);
    const theirs = playerOf(game, ctrlOf(h));
    const yes = ask(`${key}:may`, () => ({ ...base, playerId: theirs.playerId, kind: 'choose-one', cancellable: false, title: `${name} — ${theirs.displayName}`, prompt: 'Search your library for a basic land card?', options: [{ id: 'yes', label: 'Search' }, { id: 'no', label: 'Don’t search' }] }));
    if (yes !== 'yes') return set({ playerId: theirs.playerId, search: false });
    const rows = (theirs.deck?.remainingLibrary || []).filter(c => /\bBasic\b/.test(head(definitionFor(game, c))) && isType(definitionFor(game, c), 'Land')).map(c => opt(c, theirs, 'In your library'));
    return set({ playerId: theirs.playerId, search: true, pick: one(`${key}:pick`, theirs, rows, 'Choose a basic land card to put into your hand.', { none: true }) });
  }
  if (req.kind === 'b188C-justice') {
    if (!them) return set({ ids: [] });
    const artifacts = fieldOf(game, me.playerId).filter(c => isType(definitionFor(game, c), 'Artifact')).length;
    const attacking = new Set((game.combatState?.attackers || []).map(a => a.instanceId));
    const rows = fieldOf(game, them.playerId).filter(c => attacking.has(c.instanceId) && isType(definitionFor(game, c), 'Creature')).map(c => opt(c, them, 'Attacking'));
    const n = Math.min(artifacts >= 3 ? 2 : 1, rows.length);
    return set({ ids: n === rows.length ? rows.map(o => o.id) : many(key, them, rows, n, n, `Sacrifice ${n} attacking creature${n === 1 ? '' : 's'}.`) });
  }
  if (req.kind === 'b188C-tome') {
    const hist = (me.deck?.graveyard || []).filter(c => isHistoric(definitionFor(game, c))).map(c => opt(c, me, 'In your graveyard'));
    const top = (me.deck?.remainingLibrary || [])[0];
    const shown = top ? `You draw ${nameOf(game, top)}. ` : '';
    const exile = one(`${key}:exile`, me, hist, `${shown}Exile a historic card from your graveyard so you don't discard?`, { none: true, noneLabel: 'Discard a card instead' });
    if (exile) return set({ exile });
    const rows = [...(me.deck?.hand || []), ...(top ? [top] : [])].map(c => opt(c, me, c === top ? 'The card you draw' : 'In your hand'));
    return set({ discard: one(`${key}:discard`, me, rows, `${shown}Discard a card.`) });
  }
  if (req.kind === 'b188C-shakedown') {
    if (!them) return set(null);
    const hand = them.deck?.hand || [];
    const rows = hand.filter(c => !isType(definitionFor(game, c), 'Land')).map(c => opt(c, them, 'In their hand'));
    const shown = hand.map(c => nameOf(game, c)).join(', ') || 'nothing';
    const pick = one(`${key}:card`, me, rows, `${them.displayName} reveals: ${shown}. You may choose a nonland card for them to discard.`, { none: true, noneLabel: 'None (put two counters instead)' });
    if (pick) return set({ discard: pick });
    const mine = fieldOf(game, me.playerId).filter(c => { const d = definitionFor(game, c); return isType(d, 'Creature') || hasSub(d, 'Vehicle'); }).map(c => opt(c, me, 'You control it'));
    return set({ counter: one(`${key}:counter`, me, mine, 'Put two +1/+1 counters on a creature or Vehicle you control.') });
  }
  if (req.kind === 'b188C-murmurs') {
    const top = (me.deck?.remainingLibrary || []).slice(0, 3);
    const chooser = playerOf(game, opponentPick(`${key}:opp`, 'Which opponent chooses a card?'));
    const rows = top.map(c => opt(c, me, 'Revealed'));
    const pick = chooser ? one(`${key}:pick`, chooser, rows, `Choose a card: it goes to ${me.displayName}'s graveyard, the rest to their hand.`) : null;
    return set({ seen: top.map(c => c.instanceId), pick });
  }
  if (req.kind === 'b188C-intrusion') {
    if (!them) return set(null);
    const rows = [...(them.deck?.hand || []).map(c => [c, 'In their hand']), ...(them.deck?.graveyard || []).map(c => [c, 'In their graveyard'])]
      .filter(([c]) => !isType(definitionFor(game, c), 'Land')).map(([c, sub]) => opt(c, them, sub));
    const shown = (them.deck?.hand || []).map(c => nameOf(game, c)).join(', ') || 'nothing';
    return set({ pick: one(key, me, rows, `${them.displayName} reveals: ${shown}. Choose a nonland card from their hand or graveyard to exile.`) });
  }
  if (req.kind === 'b188C-toll') {
    if (!them) return set(null);
    const n = fieldOf(game, me.playerId).filter(c => hasSub(definitionFor(game, c), 'Swamp')).length;
    const hand = (them.deck?.hand || []).map(c => opt(c, them, 'In your hand'));
    const count = Math.min(n, hand.length);
    let shown = count === hand.length ? hand.map(o => o.id) : many(`${key}:reveal`, them, hand, count, count, `Reveal ${count} card${count === 1 ? '' : 's'} from your hand.`);
    for (const o of hand) if (shown.length < count && !shown.includes(o.id)) shown = [...shown, o.id];
    return set({ pick: one(`${key}:pick`, me, hand.filter(o => shown.includes(o.id)), `${them.displayName} reveals these. Choose one to be discarded.`) });
  }
  if (req.kind === 'b188C-fae') {
    const top = (me.deck?.remainingLibrary || []).slice(0, 5);
    const count = pid => fieldOf(game, pid).filter(c => isType(definitionFor(game, c), 'Creature')).length;
    const n = Math.min(oppsOf(game, me.playerId).every(q => count(me.playerId) > count(q.playerId)) ? 2 : 1, top.length);
    const rows = top.map(c => opt(c, me, 'Top of your library'));
    let take = many(`${key}:take`, me, rows, n, n, `Put ${n === 2 ? 'two cards' : 'a card'} into your hand.`);
    for (const o of rows) if (take.length < n && !take.includes(o.id)) take = [...take, o.id];
    let left = rows.filter(o => !take.includes(o.id));
    const bottom = [];
    while (left.length > 1) {
      const next = one(`${key}:order:${bottom.length}`, me, left, 'Put the rest on the bottom of your library: which goes next? (The last one chosen is at the very bottom.)');
      bottom.push(next);
      left = left.filter(o => o.id !== next);
    }
    bottom.push(...left.map(o => o.id));
    return set({ take, bottom });
  }
  if (req.kind === 'b188C-warkite') {
    const fits = c => { const d = definitionFor(game, c); return isType(d, 'Creature') && Number(d?.manaValue ?? d?.cmc ?? 0) <= 3; };
    const rows = [...(me.deck?.hand || []).filter(fits).map(c => opt(c, me, 'In your hand')), ...(me.deck?.graveyard || []).filter(fits).map(c => opt(c, me, 'In your graveyard'))];
    return set({ pick: one(key, me, rows, 'You may put a creature card with mana value 3 or less onto the battlefield.', { none: true }) });
  }
  if (req.kind === 'b188C-dustspeaker') {
    const rows = (me.deck?.graveyard || []).filter(c => /\b(?:Instant|Sorcery)\b/.test(head(definitionFor(game, c)))).map(c => opt(c, me, 'In your graveyard'));
    return set({ pick: one(key, me, rows, 'You may put an instant or sorcery card from your graveyard on the bottom of your library.', { none: true }) });
  }
  return false;
}
