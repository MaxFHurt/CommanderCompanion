// Phase 15 batch 151 (agent C): whole-text readers. All code here; effects.js has only hook lines.
//  - Winota, Joiner of Forces: "Look at the top six cards … You may put a Human creature card from among them onto the battlefield tapped and attacking.
//    It gains indestructible until end of turn. Put the rest … on the bottom … in a random order." (the card put in gets the keyword, not the attacker)
//  - Xu-Ifit, Osteoharmonist: "Return target creature card from your graveyard to the battlefield. It's a Skeleton in addition to its other types and has no abilities."
//  - Rydia, Summoner of Mist: "Return target Saga card with mana value X from your graveyard to the battlefield with a finality counter on it. It gains haste until end of turn."
//  - Dauntless Dismantler: "Destroy each artifact with mana value X." (b123B-mass with mvEquals, edit in effects-b123B.js)
//  - Nightmare Shepherd: "You may exile it. If you do, create a token that's a copy of that creature, except it's 1/1 and it's a Nightmare in addition to its other types."
//  - Angelic Skirmisher: "Choose first strike, vigilance, or lifelink. Creatures you control gain that ability until end of turn." (rewritten to a modal trigger)
import { locateCardInGame, definitionFor, makeTokenB116B, enterAttackingB130C, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const typeSubs = d => String(d?.typeLine || '').split('—').slice(1).join(' ').trim().split(/\s+/).filter(Boolean).filter(w => w !== '//');   // creature types (after the dash)
const isChangeling = d => /\bchangeling\b/i.test(String(d?.oracleText || '')) || (d?.keywords || []).some(k => /changeling/i.test(k));
const esc = x => String(x || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Every way the card's text can name itself (full name, either face, the short name before a comma). */
function selfNames(sourceName) {
  const out = new Set();
  for (const n of String(sourceName || '').split(' // ')) { const f = n.trim(); if (f) { out.add(f); out.add(f.split(',')[0].trim()); } }
  return [...out].filter(Boolean).map(esc);
}
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20 };
const norm = t => { const x = String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' '); return x.charAt(0).toUpperCase() + x.slice(1); };   // a trigger's effect starts lowercase

export function wholeB151C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // --- Winota: dig for a creature of a type, tapped and attacking, with indestructible until end of turn.
  if ((m = s.match(/^Look at the top (one|two|three|four|five|six|seven|eight|nine|ten) cards? of your library\. You may put an? ([A-Z][a-z]+) creature card from among them onto the battlefield tapped and attacking\. It gains indestructible until end of turn\. Put the rest (?:of the cards )?on the bottom of your library in a random order\.?$/)) && CREATURE_TYPES.includes(m[2])) {
    const a = compileFn(`Look at the top ${m[1]} cards of your library. You may put a ${m[2]} creature card from among them onto the battlefield tapped. Put the rest on the bottom of your library in a random order.`, { sourceName });
    const d = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || d.kind !== 'dig' || a.requirements.length !== 1 || a.requirements[0].kind !== 'dig' || d.picks?.length !== 1 || d.picks[0].to !== 'battlefield' || !d.picks[0].tapped || d.picks[0].min !== 0 || d.rest?.to !== 'bottom' || d.rest?.order !== 'random') return null;
    return done([d, { kind: 'b151C-dig-attack', indestructible: true }], a.requirements);
  }

  // --- Xu-Ifit: the returned card is a Skeleton in addition to its other types and has no abilities (it stays that way).
  if ((m = s.match(/^(Return target creature card from your graveyard to the battlefield)\. It'?s an? ([A-Z][a-z]+) in addition to its other types and has no abilities\.?(?: Activate only as a sorcery\.)?$/)) && CREATURE_TYPES.includes(m[2])) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'return-from-graveyard' || a.effects[0].to !== 'battlefield' || a.effects[0].tapped || a.requirements.length !== 1 || a.requirements[0].kind !== 'graveyard-target') return null;
    return done([a.effects[0], { kind: 'b151C-become', bind: a.effects[0].bind, subtype: m[2], loseAbilities: true }], a.requirements);
  }

  // --- Rydia: "Return target Saga card with mana value X from your graveyard to the battlefield with a finality counter on it. It gains haste until end of turn."
  if ((m = s.match(/^(Return target [A-Za-z]+ card with mana value X from your graveyard to the battlefield) with a finality counter on it\. It gains haste until end of turn\.?(?: Activate only as a sorcery\.)?$/))) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'return-from-graveyard' || a.effects[0].to !== 'battlefield' || a.effects[0].tapped || a.requirements.length !== 1 || a.requirements[0].kind !== 'graveyard-target') return null;
    const bind = a.effects[0].bind;
    return done([a.effects[0], { kind: 'counter', bind, counter: 'finality', amount: 1 }, { kind: 'grant-keyword', bind, keyword: 'haste', enabled: true, expires: 'cleanup' }], a.requirements);
  }

  // --- Dauntless Dismantler: "Destroy each artifact with mana value X." (exactly X, unlike "X or less")
  if ((m = s.match(/^Destroy (?:each|all) (artifact|creature|enchantment|land|planeswalker)s? with mana value (X|\d+)\.?$/i))) {
    const a = compileFn(`Destroy all ${m[1].toLowerCase()}s with mana value ${/^x$/i.test(m[2]) ? 'X' : m[2]} or less.`, { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'b123B-mass' || e.verb !== 'destroy' || e.mvAtMost == null || a.requirements.some(q => q.kind !== 'number' || q.bind !== 'X')) return null;
    const { mvAtMost, ...rest } = e;
    return done([{ ...rest, mvEquals: mvAtMost }], a.requirements);   // the X choice stays when it is a spell; an {X} ability binds X from its cost
  }

  // --- Nightmare Shepherd: the exiled card's token copy is 1/1 and gains a creature type.
  if ((m = s.match(/^(You may exile it)\. If you do, create a token that'?s a copy of that creature, except it'?s (\d+)\/(\d+) and it'?s an? ([A-Z][a-z]+) in addition to its other types\.?$/)) && CREATURE_TYPES.includes(m[4])) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'condition' || a.effects[0].test !== 'chosen' || a.effects[0].skip !== 1 || a.effects[1].kind !== 'exile-event-card' || a.requirements.length !== 1 || a.requirements[0].kind !== 'yes-no') return null;
    return done([{ ...a.effects[0], skip: 2 }, a.effects[1], { kind: 'b151C-exiled-copy', power: m[2], toughness: m[3], subtype: m[4] }], a.requirements);
  }

  // --- Walking Bulwark: haste, may attack despite defender, and its toughness is its combat damage (the same target for all three).
  if (/^Until end of turn, target creature with defender gains haste, can attack as though it didn'?t have defender, and assigns combat damage equal to its toughness rather than its power\.?(?: Activate only as a sorcery\.)?$/i.test(s)) {
    const a = compileFn('Target creature with defender gains haste until end of turn.', { sourceName });
    const g = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || g.kind !== 'grant-keyword' || !/^haste$/i.test(g.keyword) || g.enabled === false || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || !/with defender/.test(a.requirements[0].scope)) return null;
    return done([g, { kind: 'grant-keyword', bind: g.bind, keyword: 'defender', enabled: false, expires: 'cleanup' }, { kind: 'b134C-by-toughness', bind: g.bind }], a.requirements);
  }

  // --- Garnet, Princess of Alexandria: remove a lore counter from each of any number of Sagas you control; a +1/+1 counter on this creature for each.
  if (new RegExp(`^(?:You may )?remove a lore counter from each of any number of Sagas you control\\. Put a \\+1/\\+1 counter on (?:this creature|${selfNames(sourceName).join('|') || 'SELFNAME'}|SELFNAME) for each lore counter removed this way\\.?$`, 'i').test(s))
    return done([{ kind: 'b151C-saga-lore-to-counters', bind: 'b151Csagas' }], [{ kind: 'b151C-choose-sagas', bind: 'b151Csagas', label: 'any number of Sagas you control' }]);

  // --- Descendants' Fury: "You may sacrifice one of them. If you do, reveal cards from the top of your library until you reveal a creature card that shares a creature type with the sacrificed creature. Put that card onto the battlefield and the rest on the bottom of your library in a random order."
  if (DAMAGE_BATCH_RX.test(s)) return done([{ kind: 'b151C-sac-reveal-share', bind: 'b151Csac' }], [{ kind: 'b151C-batch-sacrifice', bind: 'b151Csac', label: 'one of the creatures that dealt combat damage' }]);

  // --- Celes, Rune Knight: "(Whenever one or more other creatures you control enter,) if one or more of them entered from a graveyard or was cast from a graveyard, <effect>."
  // The batch's creatures are collected by triggers.js (batchIdsB151C); the condition looks at all of them.
  if ((m = s.match(/^If one or more of them entered from a graveyard or was cast from a graveyard, (.+)$/))) {
    const a = compileFn(m[1].charAt(0).toUpperCase() + m[1].slice(1), { sourceName });
    if (!ok(a) || a.effects.some(e => e.kind === 'condition') || a.effects.some(e => /eventCard|thatCard/.test(JSON.stringify(e)))) return null;
    return done([{ kind: 'condition', test: 'b151C-batch-from-graveyard', skip: a.effects.length }, ...a.effects], a.requirements);
  }

  // --- Kaya, Geist Hunter -2
  if (/^Until end of turn, if one or more tokens would be created under your control, twice that many of those tokens are created instead\.?$/i.test(s))
    return done([{ kind: 'b151C-token-double' }]);

  // --- Jeska, Thrice Reborn 0: "Choose target creature. Until your next turn, if that creature would deal combat damage to one of your opponents, it deals triple that damage to that player instead."
  if (/^Choose target creature\. Until your next turn, if that creature would deal combat damage to one of your opponents, it deals triple that damage to that player instead\.?$/i.test(s)) {
    const a = compileFn('Target creature gains flying until end of turn.', { sourceName });
    if (!ok(a) || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || a.requirements[0].scope !== 'target creature') return null;
    return done([{ kind: 'b151C-temp-damage', bind: a.requirements[0].bind, effect: 'b151C-triple-damage', until: 'your-next-turn' }], a.requirements);
  }

  // --- Sokrates, Athenian Teacher: the creature's combat damage to a player is prevented and the two players draw half that many cards.
  if ((m = s.match(/^Until end of turn, target creature gains "If this creature would deal combat damage to a player, prevent that damage\. This creature'?s controller and that player each draw half that many cards, rounded down\."$/i))) {
    const a = compileFn('Target creature gains flying until end of turn.', { sourceName });
    if (!ok(a) || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || a.requirements[0].scope !== 'target creature') return null;
    return done([{ kind: 'b151C-temp-damage', bind: a.requirements[0].bind, effect: 'b151C-sokrates', until: 'end-of-turn' }], a.requirements);
  }

  // --- Gilraen, Dúnedain Protector: blink; if you don't return it now, it returns at the next end step with a vigilance and a lifelink counter.
  if ((m = s.match(/^(Exile another target creature you control)\. You may return that card to the battlefield under its owner'?s control\. If you don'?t, at the beginning of the next end step, return that card to the battlefield under its owner'?s control with an? ([a-z]+) counter and an? ([a-z]+) counter on it\.?(?: Activate only [a-z ]+\.)?$/i))) {
    const a = compileFn(`${m[1]}. You may return that card to the battlefield under its owner's control.`, { sourceName });
    const d = compileFn(`${m[1]}. At the beginning of the next end step, return that card to the battlefield under its owner's control.`, { sourceName });
    if (!ok(a) || a.effects.length !== 3 || a.effects[0].kind !== 'exile' || a.effects[1].kind !== 'condition' || a.effects[1].test !== 'chosen' || a.effects[1].skip !== 1 || a.effects[2].kind !== 'return-ids' || a.requirements.length !== 2 || a.requirements[1].kind !== 'yes-no') return null;
    const delay = d?.effects?.[1];
    if (!ok(d) || d.effects.length !== 2 || delay.kind !== 'delay' || delay.effects?.length !== 1 || delay.effects[0].kind !== 'return-ids' || delay.effects[0].yours || delay.effects[0].tapped) return null;
    const counters = [m[2], m[3]].map(x => ({ kind: 'counter', bind: '__returned', counter: x.toLowerCase(), amount: 1 }));
    if (!['vigilance', 'lifelink', 'flying', 'deathtouch', 'trample', 'menace', 'reach', 'haste', 'first strike', 'double strike', 'hexproof', 'indestructible'].includes(m[2].toLowerCase()) || !['vigilance', 'lifelink', 'flying', 'deathtouch', 'trample', 'menace', 'reach', 'haste', 'hexproof', 'indestructible'].includes(m[3].toLowerCase())) return null;
    return done([...a.effects, { kind: 'condition', test: 'chosen', bind: a.requirements[1].bind, negate: true, skip: 1 }, { ...delay, effects: [delay.effects[0], ...counters] }], a.requirements);
  }

  // --- Strixhaven Stadium: "Put a point counter on this artifact. Then if it has ten or more point counters on it, remove them all and that player loses the game."
  if ((m = s.match(/^(Put an? ([a-z]+) counter on this (?:artifact|enchantment|creature|permanent|land))\. Then if it has (\w+) or more \2 counters on it, remove them all and (that player|they) loses? the game\.?$/i)) && (NUMW[m[3].toLowerCase()] || /^\d+$/.test(m[3]))) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    const l = compileFn('That player loses the game.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'counter' || a.effects[0].bind !== 'sourceId' || a.effects[0].amount !== 1 || a.requirements.length) return null;
    if (!ok(l) || l.effects.length !== 1 || l.effects[0].kind !== 'game-result' || l.effects[0].win !== false || l.effects[0].forPlayerBind !== 'eventPlayer') return null;
    return done([a.effects[0], { kind: 'condition', test: 'b151C-source-counters', counter: m[2].toLowerCase(), min: NUMW[m[3].toLowerCase()] || Number(m[3]), skip: 2 }, { kind: 'b151C-remove-all-counters', counter: m[2].toLowerCase() }, l.effects[0]]);
  }
  return null;
}

const DAMAGE_BATCH_RX = /^You may sacrifice one of them\. If you do, reveal cards from the top of your library until you reveal a creature card that shares a creature type with the sacrificed creature\. Put that card onto the battlefield and the rest on the bottom of your library in a random order\.?$/;
/** triggers.js: an effect that needs the creatures of a "one or more creatures you control deal combat damage to a player" batch (Descendants' Fury). */
export const batchDamageB151C = effectText => DAMAGE_BATCH_RX.test(norm(effectText));

/** requirements gathering (effects-catalog.js): which creature of the damage batch to sacrifice (or none). */
export function gatherB151C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind === 'b151C-choose-sagas') {
    const me = ctx?.player;
    const rows = (me?.deck?.battlefield || []).filter(c => (c.controllerId || me.playerId) === me.playerId && /\bSaga\b/.test(String(util.defOf(game, c)?.typeLine || '')) && Number(c.counters?.lore || 0) > 0);
    if (!rows.length) { bindings[req.bind] = []; return true; }
    bindings[req.bind] = [].concat(ask(key, () => ({ ...base, cancellable: false, kind: 'choose-many', title, prompt: 'Choose any number of Sagas to remove a lore counter from.', options: rows.map(c => util.cardOption(game, c, me, `${c.counters.lore} lore counter${c.counters.lore === 1 ? '' : 's'}`)), min: 0, max: rows.length })) || []);
    return true;
  }
  if (req.kind !== 'b151C-batch-sacrifice') return false;
  const me = ctx?.player?.playerId;
  const ids = [...new Set(bindings.eventCardIds || (bindings.eventCard ? [bindings.eventCard] : []))];
  const rows = ids.map(id => locateCardInGame(game, id)).filter(h => h && h.zone === 'battlefield' && (h.card.controllerId || h.player?.playerId) === me);
  if (!rows.length) { bindings[req.bind] = 'none'; return true; }
  const options = [...rows.map(h => util.cardOption(game, h.card, h.player, 'Sacrifice it')), { id: 'none', label: 'Do not sacrifice a creature' }];
  bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title, prompt: 'You may sacrifice one of the creatures that dealt combat damage.', options }));
  return true;
}

/** triggers.js: an effect that needs every creature of a "one or more creatures enter" batch (Celes). */
export const batchIdsB151C = effectText => /^if one or more of them entered from a graveyard or was cast from a graveyard, /i.test(norm(effectText));

/** triggers.js: "At the beginning of each combat, choose first strike, vigilance, or lifelink. Creatures you control gain that ability until end of turn." */
export function rewriteTriggerEffectB151C(trigger, effect) {
  const m = String(effect || '').trim().match(/^choose ([a-z ]+?), ([a-z ]+?), or ([a-z ]+?)\. Creatures you control gain that ability until end of turn\.?$/i);
  if (!m) return effect;
  const kws = [m[1], m[2], m[3]].map(x => x.trim().toLowerCase());
  if (!kws.every(k => ['first strike', 'vigilance', 'lifelink', 'flying', 'deathtouch', 'trample', 'haste', 'menace', 'reach', 'indestructible', 'double strike'].includes(k))) return effect;
  return `Choose one —\n${kws.map(k => `• Creatures you control gain ${k} until end of turn.`).join('\n')}`;
}

export function conditionHoldsB151C(game, controllerId, effect, bindings) {
  if (typeof effect.test !== 'string' || !effect.test.startsWith('b151C-')) return undefined;
  if (effect.test === 'b151C-batch-from-graveyard') {
    const ids = (bindings.eventCardIds && bindings.eventCardIds.length ? bindings.eventCardIds : [bindings.eventCard]).filter(Boolean);
    return ids.some(id => { const c = locateCardInGame(game, id)?.card; return !!c && (c.enteredFrom === 'graveyard' || c.castFromZone === 'graveyard'); });
  }
  if (effect.test === 'b151C-source-counters') { const c = locateCardInGame(game, bindings.sourceId)?.card; return !!c && Number(c.counters?.[effect.counter] || 0) >= effect.min; }
  return undefined;
}

export function applyB151C(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b151C-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);

  if (k === 'b151C-dig-attack') {
    const ids = [...(bindings.digMoved || [])];
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') continue;
      enterAttackingB130C(game, controllerId, hit.card, bindings);
      if (effect.indestructible) hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'keyword', keyword: 'indestructible', enabled: true, expires: 'cleanup' }];
      notes.push(`${definitionFor(game, hit.card)?.name || 'It'} enters attacking${effect.indestructible ? ' and gains indestructible until end of turn' : ''}.`);
    }
    if (!ids.length) notes.push('No card was put onto the battlefield.');
    return true;
  }

  if (k === 'b151C-remove-all-counters') {
    const c = locateCardInGame(game, bindings.sourceId)?.card;
    const n = Number(c?.counters?.[effect.counter] || 0);
    if (c && n) { delete c.counters[effect.counter]; notes.push(`All ${n} ${effect.counter} counters are removed.`); }
    return true;
  }

  if (k === 'b151C-token-double') {
    const prev = game.b151CTokenDouble?.[controllerId];
    game.b151CTokenDouble = { ...(game.b151CTokenDouble || {}), [controllerId]: { turn: game.turnNumber, times: prev && prev.turn === game.turnNumber ? prev.times + 1 : 1 } };
    notes.push('Until end of turn, tokens created under your control are created twice over.');
    return true;
  }

  if (k === 'b151C-temp-damage') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield.'); return true; }
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: effect.effect, ownerId: controllerId, expires: effect.until === 'your-next-turn' ? `turn-start:${controllerId}` : 'cleanup' }];
    notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} ${effect.effect === 'b151C-sokrates' ? 'will have its combat damage to players prevented (both players draw half that many cards) this turn' : 'will deal triple combat damage to your opponents until your next turn'}.`);
    return true;
  }

  if (k === 'b151C-sac-reveal-share') {
    const id = bindings[effect.bind];
    const hit = id && id !== 'none' ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player?.playerId) !== controllerId) { bindings.__notDone = true; notes.push('No creature is sacrificed.'); return true; }
    bindings.__notDone = false;
    const d = definitionFor(game, hit.card);
    const subs = typeSubs(d), changeling = isChangeling(d);
    const nm = d?.name || 'The creature';
    moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
    notes.push(`${nm} is sacrificed.`);
    const lib = me?.deck?.remainingLibrary || [];
    const at = lib.findIndex(c => { const cd = definitionFor(game, c); return /\bCreature\b/.test(String(cd?.typeLine || '').split('—')[0]) && (changeling || isChangeling(cd) || typeSubs(cd).some(x => subs.includes(x))); });
    const revealed = at < 0 ? [...lib] : lib.slice(0, at + 1), found = at < 0 ? null : lib[at];
    if (found) moveCard(game, found.instanceId, 'battlefield', { controllerId, onEvent: emit });
    const rest = revealed.filter(c => c !== found);
    for (const c of rest) { const k2 = lib.indexOf(c); if (k2 >= 0) lib.splice(k2, 1); }
    for (let j = rest.length - 1; j > 0; j--) { const k2 = Math.floor(Math.random() * (j + 1)); [rest[j], rest[k2]] = [rest[k2], rest[j]]; }
    lib.push(...rest);
    bindings.lastMoved = found ? [found.instanceId] : [];
    notes.push(found ? `${me.displayName} reveals ${revealed.length} card${revealed.length === 1 ? '' : 's'} and puts ${definitionFor(game, found)?.name || 'a creature'} onto the battlefield.` : `${me?.displayName || 'You'} reveal${me ? 's' : ''} the whole library and find${me ? 's' : ''} no creature that shares a type with ${nm}.`);
    return true;
  }

  if (k === 'b151C-saga-lore-to-counters') {
    let n = 0;
    for (const id of [...new Set([].concat(bindings[effect.bind] || []))]) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player?.playerId) !== controllerId || !/\bSaga\b/.test(String(definitionFor(game, hit.card)?.typeLine || '')) || Number(hit.card.counters?.lore || 0) < 1) continue;
      hit.card.counters.lore -= 1; if (hit.card.counters.lore <= 0) delete hit.card.counters.lore;
      n++;
    }
    notes.push(n ? `${n} lore counter${n === 1 ? ' is' : 's are'} removed.` : 'No lore counters are removed.');
    if (n) run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: n }]);
    return true;
  }

  if (k === 'b151C-become') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The returned card is not on the battlefield.'); return true; }
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', loseAbilities: !!effect.loseAbilities, addTypes: [], subtypes: [effect.subtype], keywords: [], colors: null }];
    notes.push(`${definitionFor(game, hit.card)?.name || 'It'} is ${/^[AEIOU]/.test(effect.subtype) ? 'an' : 'a'} ${effect.subtype} in addition to its other types${effect.loseAbilities ? ' and has no abilities' : ''}.`);
    return true;
  }

  if (k === 'b151C-exiled-copy') {
    // The card was just exiled from the graveyard (eventCard); the token copies it as it last was.
    const id = bindings.eventCard;
    const hit = id ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'exile') { notes.push('The creature was not exiled, so no token is created.'); return true; }
    const d = definitionFor(game, hit.card);
    if (!d || !me) return true;
    const [front, back] = String(d.typeLine || 'Creature').split('—');
    const subs = String(back || '').trim().split(/\s+/).filter(Boolean);
    if (!subs.includes(effect.subtype)) subs.push(effect.subtype);
    const types = front.trim().replace(/^Token\s+/i, '');
    const token = makeTokenB116B(game, me, { name: d.name, typeLine: `Token ${types} — ${subs.join(' ')}`, oracleText: d.oracleText || '', power: String(effect.power), toughness: String(effect.toughness), keywords: [...(d.keywords || [])], colors: [...(d.colors || [])] }, 0);
    me.deck.battlefield.push(token);
    bindings.lastCreated = [...(bindings.lastCreated || []), token.instanceId];
    emit({ type: 'token-created', sourceId: token.instanceId, definitionId: token.definitionId, controllerId });
    emit({ type: 'enters-battlefield', sourceId: token.instanceId, definitionId: token.definitionId, controllerId, typeLine: definitionFor(game, token)?.typeLine || '', token: true });
    notes.push(`${me.displayName} creates a ${effect.power}/${effect.toughness} token that's a copy of ${d.name}, and it is a ${effect.subtype} in addition to its other types.`);
    return true;
  }
  return false;
}
