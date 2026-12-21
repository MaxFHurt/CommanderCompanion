// Phase 15 batch 53 (agent C): by-hand cards from the popularity list. All code here; other files have only small hook lines.
//  - Pendelhaven Elder: "Each 1/1 creature you control gets +1/+2 until end of turn."            (filter tag b163c-pt:P/T)
//  - Tattermunge Witch: "Each blocked creature gets +1/+0 and gains trample until end of turn."   (filter tag b163c-blocked)
//  - Kytheon's Tactics: "Creatures you control get +2/+1 … Spell mastery — … those creatures also gain vigilance …"
//  - Razorgrass Invoker: "This creature and up to one other target creature each get +3/+3 until end of turn."
//  - Wall of Dust: "that creature can't attack during its controller's next turn."                  (b163C-no-attack-next, phase.js hook)
//  - Somnophore: "tap target creature that player controls. That creature doesn't untap … for as long as this creature remains on the battlefield."
//  - Keldon Twilight: "if no creatures attacked this turn, that player sacrifices a creature of their choice that they controlled since the beginning of the turn."
//  - Antagonism: "… deals 2 damage to that player unless one of their opponents was dealt damage this turn."
//  - Greener Pastures: "…, the player creates a 1/1 green Saproling creature token."
//  - Inflame: "Inflame deals 2 damage to each creature dealt damage this turn."
//  - Quarry Colossus: "put target creature into its owner's library just beneath the top X cards of that library, where X is the number of Plains you control."
//  - Void Stalker: "Put this creature and target creature on top of their owners' libraries, then those players shuffle their libraries."
//  - Transgress the Mind: "Target player reveals their hand. You choose a card from it with mana value 3 or greater and exile that card."
//  - Forcemage Advocate: "Return target card from an opponent's graveyard to their hand. Put a +1/+1 counter on target creature."
//  - Exert Influence: "Converge — Gain control of target creature if its power is less than or equal to the number of colors of mana spent to cast this spell."
//  - Heretic's Punishment: "Choose any target, then mill three cards. This enchantment deals damage to that permanent or player equal to the greatest mana value among the milled cards."
//  - Curzon Dax: "you may put a creature card with mana value 3 or less from your hand onto the battlefield."
//  - Mark for Death: "Target creature an opponent controls blocks this turn if able. Untap that creature. Other creatures that player controls can't block this turn."
//  - Avalanche Tusker: "target creature defending player controls blocks it this combat if able."
//  - Bioplasm: "exile the top card of your library. If it's a creature card, this creature gets +X/+Y until end of turn, where X is the exiled creature card's power and Y is its toughness."
//  - Fell Shepherd: "you may return to your hand all creature cards that were put into your graveyard from the battlefield this turn."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelf = (w, sourceName) => { const x = String(w || '').toLowerCase(), n = String(sourceName || '').toLowerCase(); return /^this (?:creature|permanent|card|enchantment|artifact|spell)$/.test(x) || (!!n && (x === n || x === n.split(',')[0].trim())); };
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const typeOf = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0];
const turnOf = game => Number(game.turnNumber || 0);

// ---------------------------------------------------------------------------------------------
// Filter tags read by cardMatchesFilter (effects.js hook): b163c-pt:P/T, b163c-blocked, b163c-damaged, b163c-held
/** true/false for our tags, undefined for any other tag. */
export function filterB163C(game, card, c) {
  if (c.startsWith('b163c-pt:')) {
    const d = definitionFor(game, card), [p, t] = c.slice(9).split('/').map(Number);
    return !!d && effectivePower(card, d, game) === p && effectiveToughness(card, d, game) === t;
  }
  if (c === 'b163c-blocked')   // an attacking creature that has been blocked (blockers still assigned, or removed from combat)
    return (game.combatState?.attackers || []).some(a => a.instanceId === card.instanceId) && Object.values(game.combatState?.blocks || {}).some(b => (b?.assignments || []).some(a => a.attackerId === card.instanceId));
  if (c === 'b163c-damaged') return !!game.b120Damage && game.b120Damage.turn === turnOf(game) && !!game.b120Damage.by[card.instanceId];   // dealt damage this turn (effects-b120C.js keeps the list)
  if (c === 'b163c-held') return Number(card.controlSinceTurn ?? card.enteredTurn ?? -1) < turnOf(game);   // controlled continuously since the turn began
  return undefined;
}

// ---------------------------------------------------------------------------------------------
// Events: who was dealt damage this turn, which cards were put into a graveyard from the battlefield this turn (triggers.js queueTriggers hook)
export function noteB163C(game, event) {
  if (!event) return;
  const turn = turnOf(game);
  if ((event.type === 'damage-player' || event.type === 'combat-damage-player') && Number(event.amount || 0) > 0 && event.playerId) {
    const m = game.b163C && game.b163C.turn === turn ? game.b163C : (game.b163C = { turn, dmg: {}, died: [] });
    m.dmg[event.playerId] = true;
    m.amt = m.amt || {}; m.amt[event.playerId] = Number(m.amt[event.playerId] || 0) + Number(event.amount || 0);   // b179C: Discordant Spirit "for each 1 damage dealt to you this turn"
  }
  if (event.type === 'dies' && event.sourceId) {
    const m = game.b163C && game.b163C.turn === turn ? game.b163C : (game.b163C = { turn, dmg: {}, died: [] });
    m.died.push({ id: event.sourceId, ownerId: event.ownerId || null });
  }
}
const damagedThisTurn = (game, pid) => !!game.b163C && game.b163C.turn === turnOf(game) && !!game.b163C.dmg[pid];

/** phase.js hook: a creature that "can't attack during its controller's next turn" gets the restriction as that turn begins. */
export function startOfTurnB163C(game, next) {
  const list = game.b163CPending;
  if (!Array.isArray(list) || !list.length) return;
  const keep = [];
  for (const e of list) {
    if (e.playerId !== next.playerId) { keep.push(e); continue; }
    const hit = locateCardInGame(game, e.cardId);
    if (hit && hit.zone === 'battlefield') hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-attack', expires: 'cleanup' }];
  }
  game.b163CPending = keep;
}

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB163C(text, compileFn, sourceName = 'This card') {
  const s = norm(String(text || '').replace(/^\s*Devoid\b[^\n]*\n/i, ''));   // Transgress the Mind: the Devoid line is only the card's colour
  let m;
  if (!compileFn || !s) return null;
  const c = (t) => compileFn(t, { sourceName });

  // ---- Pendelhaven Elder: "Each 1/1 creature you control gets +1/+2 until end of turn." ----
  if ((m = s.match(/^each (\d+)\/(\d+) creature you control gets ([+-]\d+)\/([+-]\d+) until end of turn\.?$/i)))
    return done([{ kind: 'pump-each', scope: 'you', filter: `creature|b163c-pt:${Number(m[1])}/${Number(m[2])}`, power: Number(m[3]), toughness: Number(m[4]), expires: 'cleanup' }]);

  // ---- Tattermunge Witch: "Each blocked creature gets +1/+0 and gains trample until end of turn." ----
  if ((m = s.match(/^each blocked creature (gets [+-]\d+\/[+-]\d+ and gains [a-z ]+ until end of turn)\.?$/i))) {
    const r = c(`Each creature ${m[1]}.`);
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'pump-each' || r.effects[1].kind !== 'grant-keyword-each' || r.effects.some(e => e.scope !== 'all' || e.filter !== 'creature')) return null;
    return done(r.effects.map(e => ({ ...e, filter: 'creature|b163c-blocked' })));
  }

  // ---- Kytheon's Tactics: spell mastery adds vigilance for the same creatures ----
  if ((m = s.match(/^creatures you control get ([+-]\d+\/[+-]\d+) until end of turn\. spell mastery [—-] if there are two or more instant and\/or sorcery cards in your graveyard, those creatures also gain ([a-z ]+?) until end of turn\.?$/i))) {
    const a = c(`Creatures you control get ${m[1]} until end of turn.`), b = c(`If there are two or more instant and/or sorcery cards in your graveyard, creatures you control gain ${m[2]} until end of turn.`);
    if (!ok(a) || !ok(b) || a.requirements.length || b.requirements.length || a.effects.length !== 1 || a.effects[0].kind !== 'pump-each' || a.effects[0].scope !== 'you' || a.effects[0].filter !== 'creature') return null;
    if (b.effects.length !== 2 || b.effects[0].kind !== 'condition' || b.effects[0].test !== 'grave-instants' || b.effects[0].min !== 2 || b.effects[1].kind !== 'grant-keyword-each' || b.effects[1].scope !== 'you' || b.effects[1].filter !== 'creature') return null;
    return done([...a.effects, ...b.effects]);
  }

  // ---- Razorgrass Invoker: this creature and up to one other target creature ----
  if ((m = s.match(/^(this creature|.+?) and up to one other target creature each get ([+-]\d+)\/([+-]\d+) until end of turn\.?$/i)) && isSelf(m[1], sourceName)) {
    const r = c(`Up to one other target creature gets ${m[2]}/${m[3]} until end of turn.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || !r.effects[0].optionalTarget || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || !r.requirements[0].optional || !r.requirements[0].notSource) return null;
    return done([{ kind: 'pump', bind: 'sourceId', power: Number(m[2]), toughness: Number(m[3]), expires: 'cleanup' }, ...r.effects], r.requirements);
  }

  // ---- Wall of Dust: the creature this blocked can't attack during its controller's next turn ----
  if (/^that creature can't attack during its controller's next turn\.?$/i.test(s))
    return done([{ kind: 'b163C-no-attack-next', bind: 'thatCard' }]);

  // ---- Somnophore: tap it; it stays tapped while this creature is on the battlefield ----
  if ((m = s.match(/^(tap target creature that player controls)\. that creature doesn't untap during its controller's untap step for as long as (this creature|.+?) remains on the battlefield\.?$/i)) && isSelf(m[2], sourceName)) {
    const r = c(`${m[1]}.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'tap' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.requirements[0].bind !== r.effects[0].bind) return null;
    return done([...r.effects, { kind: 'b110-lock-untap', bind: r.effects[0].bind, mode: 'present' }], r.requirements);
  }

  // ---- Keldon Twilight ----
  if (/^if no creatures attacked this turn, that player sacrifices a creature of their choice that they controlled since the beginning of the turn\.?$/i.test(s)) {
    const r = c('That player sacrifices a creature of their choice.');
    const e = r.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'sacrifice-many' || e.filter !== 'creature' || e.playerBind !== 'eventPlayer' || r.requirements.length !== 1 || r.requirements[0].kind !== 'card-selection' || r.requirements[0].filter !== 'creature' || r.requirements[0].playerBind !== 'eventPlayer') return null;
    return done([{ kind: 'condition', test: 'b163C-no-attackers', iv: true, skip: 1 }, { ...e, filter: 'creature|b163c-held' }], [{ ...r.requirements[0], filter: 'creature|b163c-held', label: 'Choose a creature you controlled since the beginning of the turn to sacrifice' }]);
  }

  // ---- Antagonism: "this enchantment deals N damage to that player unless one of their opponents was dealt damage this turn" ----
  if ((m = s.match(/^(this enchantment|.+?) deals (\d+) damage to that player unless one of their opponents was dealt damage this turn\.?$/i)) && isSelf(m[1], sourceName)) {
    const r = c(`This enchantment deals ${m[2]} damage to that player.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.effects[0].bind !== 'eventPlayer' || r.requirements.length) return null;
    return done([{ kind: 'condition', test: 'b163C-opps-undamaged', noIv: true, skip: 1 }, r.effects[0]]);
  }

  // ---- Greener Pastures: "the player creates" is "that player creates" ----
  if ((m = s.match(/^(if that player controls more lands than each other player), the player (creates .+)$/i))) {
    const r = c(`${m[1]}, that player ${m[2]}`);
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.effects[0].test !== 'b114-player-more-lands' || r.effects[1].kind !== 'create-token' || r.effects[1].forPlayerBind !== 'eventPlayer') return null;
    return r;
  }

  // ---- Inflame ----
  if ((m = s.match(/^(this spell|.+?) deals (\d+) damage to each creature dealt damage this turn\.?$/i)) && isSelf(m[1], sourceName)) {
    const r = c(`This spell deals ${m[2]} damage to each creature.`);
    const e = r.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'damage-each' || e.filter !== 'creature' || e.creatures !== 'all' || e.players || r.requirements.length) return null;
    return done([{ ...e, filter: 'creature|b163c-damaged' }]);
  }

  // ---- Quarry Colossus: just beneath the top X cards, X = the number of Plains you control ----
  if ((m = s.match(/^put target creature into its owner's library just beneath the top x cards of that library, where x is (the number of [a-z ]+? you control)\.?$/i))) {
    const x = c(`Draw X cards, where X is ${m[1]}.`);
    if (!ok(x) || x.requirements.length || x.effects[0]?.kind !== 'set-x' || x.effects.length !== 2 || x.effects[1].kind !== 'draw') return null;
    return done([x.effects[0], { kind: 'b138C-beneath-top', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);
  }

  // ---- Void Stalker ----
  if ((m = s.match(/^put (this creature|.+?) and target creature on top of their owners' libraries, then those players shuffle their libraries\.?$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b163C-void-stalker', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);

  // ---- Transgress the Mind ----
  if (/^target player reveals their hand\. you choose a card from it with mana value 3 or greater and exile that card\.?$/i.test(s)) {
    const r = c('Target player reveals their hand. You choose a card from it. Exile that card.');
    const e = r.effects?.find(x => x.kind === 'hand-pick-move'), q = r.requirements?.find(x => x.kind === 'hand-pick');
    if (!ok(r) || !e || !q || e.to !== 'exile' || e.untilLeaves || q.filter) return null;
    return done(r.effects, r.requirements.map(x => x === q ? { ...x, filter: 'with mana value 3 or greater', label: 'a card with mana value 3 or greater from their hand' } : x));
  }

  // ---- Forcemage Advocate: the graveyard target is offered by requirements.js (any graveyard); it is checked again as the ability resolves ----
  if (/^return target card from an opponent's graveyard to their hand\. put a \+1\/\+1 counter on target creature\.?$/i.test(s)) {
    const r = c('Put a +1/+1 counter on target creature.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const scope = "target card from an opponent's graveyard";
    return done([{ kind: 'b163C-gy-opp-to-hand', bind: 'grave0' }, { ...r.effects[0] }], [{ kind: 'graveyard-target', bind: 'grave0', scope, label: scope }, ...r.requirements]);
  }

  // ---- Exert Influence (Converge): gain control only if the power fits the colours spent ----
  if (/^(?:converge [—-] )?gain control of target creature if its power is less than or equal to the number of colors of mana spent to cast this spell\.?$/i.test(s))
    return done([{ kind: 'condition', test: 'b163C-converge-power', bind: 'target0', noIv: true, skip: 1 }, { kind: 'gain-control', bind: 'target0', untilEndOfTurn: false }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);

  // ---- Heretic's Punishment ----
  if ((m = s.match(/^choose any target, then mill three cards\. (this enchantment|.+?) deals damage to that permanent or player equal to the greatest mana value among the milled cards\.?$/i)) && isSelf(m[1], sourceName)) {
    const r = c('This enchantment deals 1 damage to any target.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.requirements[0].scope !== 'any target') return null;
    return done([{ kind: 'b163C-mill-damage', bind: r.effects[0].bind, amount: 3, sourceName: r.effects[0].sourceName }], r.requirements);
  }

  // ---- Curzon Dax: a creature card with mana value 3 or less from your hand onto the battlefield ----
  if ((m = s.match(/^(?:you may )?put a creature card with mana value (\d+) or less from your hand onto the battlefield\.?$/i))) {
    const r = c('You may put a creature card from your hand onto the battlefield.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'hand-to-battlefield-any' || r.requirements.length !== 1 || r.requirements[0].kind !== 'hand-card' || r.requirements[0].filter !== 'creature') return null;
    return done(r.effects, [{ ...r.requirements[0], filter: '', fitsWords: `creature with mana value ${m[1]} or less`, label: `a creature card with mana value ${m[1]} or less to put onto the battlefield` }]);
  }

  // ---- Mark for Death ----
  if (/^target creature an opponent controls blocks this turn if able\. untap that creature\. other creatures that player controls can't block this turn\.?$/i.test(s)) {
    const r = c('Target creature an opponent controls blocks this turn if able. Untap that creature.');
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'b101-temp' || r.effects[1].kind !== 'untap' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.effects[0].bind !== r.requirements[0].bind || r.effects[1].bind !== r.requirements[0].bind) return null;
    return done([...r.effects, { kind: 'b163C-others-cant-block', bind: r.requirements[0].bind }], r.requirements);
  }

  // ---- Avalanche Tusker: "blocks it this combat if able" (the attacker is this creature) ----
  if (/^target creature defending player controls blocks it this combat if able\.?$/i.test(s)) {
    const r = c('Target creature defending player controls blocks this creature this turn if able.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'force-block' || r.effects[0].attackerBind !== 'sourceId' || r.requirements.length !== 1) return null;
    return done([{ ...r.effects[0], expires: 'end-combat' }], r.requirements);
  }

  // ---- Bioplasm ----
  if ((m = s.match(/^exile the top card of your library\. if it's a creature card, (this creature|.+?) gets \+x\/\+y until end of turn, where x is the exiled creature card's power and y is its toughness\.?$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b163C-bioplasm' }]);

  // ---- Fell Shepherd ----
  if (/^(?:you may )?return to your hand all creature cards that were put into your graveyard from the battlefield this turn\.?$/i.test(s))
    return done([{ kind: 'b163C-return-died' }]);

  return null;
}

// ---------------------------------------------------------------------------------------------
/** conditionHolds hook: undefined when the test is not ours. */
export function conditionHoldsB163C(game, controllerId, effect, bindings = {}) {
  if (effect.test === 'b163C-no-attackers') {
    const t = game.turnTally;
    return !(t && t.turn === turnOf(game) && Object.values(t.attacked || {}).some(a => (a || []).length));
  }
  if (effect.test === 'b163C-opps-undamaged') {
    const who = bindings.eventPlayer;
    return !(game.players || []).some(p => p.playerId !== who && !p.eliminated && damagedThisTurn(game, p.playerId));
  }
  if (effect.test === 'b163C-converge-power') {
    const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') return false;
    const src = bindings.sourceId, onStack = (game.stack || []).find(x => x.card?.instanceId === src || x.id === src), card = locateCardInGame(game, src)?.card;
    const d = definitionFor(game, hit.card);
    return effectivePower(hit.card, d, game) <= (onStack?.colorsSpent || card?.colorsSpent || []).length;
  }
  return undefined;
}

// ---------------------------------------------------------------------------------------------
/** Apply a b163C-* effect; false when the kind is not ours. */
export function applyB163C(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b163C-')) return false;
  const nameOf = c => definitionFor(game, c)?.name || 'It';

  if (k === 'b163C-no-attack-next') {
    const id = [].concat(bindings[effect.bind] || [])[0];
    const hit = id && id !== bindings.sourceId ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
    const pid = hit.card.controllerId || hit.player.playerId;
    game.b163CPending = [...(game.b163CPending || []), { cardId: hit.card.instanceId, playerId: pid }];
    notes.push(`${nameOf(hit.card)} can't attack during its controller's next turn.`);
    return true;
  }

  if (k === 'b163C-others-cant-block') {
    const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
    const who = hit.card.controllerId || hit.player.playerId;
    let n = 0;
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      if (c.instanceId === hit.card.instanceId || (c.controllerId || p.playerId) !== who || !/\bCreature\b/.test(typeOf(game, c))) continue;
      c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-block', expires: 'cleanup' }];
      n++;
    }
    notes.push(`${n} other creature${n === 1 ? '' : 's'} can't block this turn.`);
    return true;
  }

  if (k === 'b163C-void-stalker') {
    const ids = [];
    const me = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    if (me && me.zone === 'battlefield') ids.push(me.card.instanceId);
    const tid = [].concat(bindings[effect.bind] || [])[0], tg = tid && locateCardInGame(game, tid);
    if (tg && tg.zone === 'battlefield' && !ids.includes(tg.card.instanceId)) ids.push(tg.card.instanceId);
    const owners = new Set();
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      owners.add(hit.card.ownerId);
      moveCard(game, id, 'library', { position: 'top', onEvent: emitFx });
    }
    for (const oid of owners) {
      const o = playerOf(game, oid);
      const lib = o?.deck?.remainingLibrary;
      if (lib) for (let i = lib.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [lib[i], lib[j]] = [lib[j], lib[i]]; }
    }
    notes.push(`${ids.length} creature${ids.length === 1 ? ' goes' : 's go'} on top of their owners' libraries; those libraries are shuffled.`);
    return true;
  }

  if (k === 'b163C-gy-opp-to-hand') {
    const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'graveyard') { notes.push('That card is no longer in a graveyard.'); return true; }
    if (hit.card.ownerId === controllerId || hit.player?.playerId === controllerId) { notes.push('That card is in your own graveyard: it is not a legal target.'); return true; }
    moveCard(game, id, 'hand', { onEvent: emitFx });
    notes.push(`${nameOf(hit.card)} returns to its owner's hand.`);
    return true;
  }

  if (k === 'b163C-mill-damage') {
    const me = playerOf(game, controllerId);
    const top = (me?.deck?.remainingLibrary || []).slice(0, effect.amount || 3);
    const best = top.reduce((m, c) => Math.max(m, Number(definitionFor(game, c)?.manaValue ?? definitionFor(game, c)?.cmc ?? 0)), 0);
    notes.push(...run([{ kind: 'mill', scope: 'you', amount: effect.amount || 3 }]));
    if (best > 0) notes.push(...run([{ kind: 'damage', amount: best, bind: effect.bind, sourceName: effect.sourceName }]));
    else notes.push('The greatest mana value among the milled cards is 0: no damage.');
    return true;
  }

  if (k === 'b163C-bioplasm') {
    const me = playerOf(game, controllerId), top = me?.deck?.remainingLibrary?.[0];
    if (!top) { notes.push('The library is empty.'); return true; }
    const d = definitionFor(game, top), creature = /\bCreature\b/.test(typeOf(game, top));
    const x = Math.max(0, Number(d?.power) || 0), y = Math.max(0, Number(d?.toughness) || 0);   // a "*" power or toughness counts as 0
    moveCard(game, top.instanceId, 'exile', { onEvent: emitFx });
    if (!creature) { notes.push(`${nameOf(top)} is exiled; it is not a creature card.`); return true; }
    notes.push(`${nameOf(top)} is exiled.`);
    notes.push(...run([{ kind: 'pump', bind: 'sourceId', power: x, toughness: y, expires: 'cleanup' }]));
    return true;
  }

  if (k === 'b163C-return-died') {
    const me = playerOf(game, controllerId), m = game.b163C && game.b163C.turn === turnOf(game) ? game.b163C : null;
    let n = 0;
    for (const e of m?.died || []) {
      if (e.ownerId !== controllerId) continue;
      const hit = locateCardInGame(game, e.id);
      if (!hit || hit.zone !== 'graveyard' || hit.card.ownerId !== controllerId || hit.card.token || !/\bCreature\b/.test(typeOf(game, hit.card))) continue;
      moveCard(game, e.id, 'hand', { onEvent: emitFx });
      n++;
    }
    notes.push(`${me?.displayName || 'You'} return${n === 1 ? 's' : ''} ${n} creature card${n === 1 ? '' : 's'} to hand.`);
    return true;
  }

  return false;
}
