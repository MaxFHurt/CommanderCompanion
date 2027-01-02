// Phase 14 batch 104 (agent A): seventh-pass cards. Every reader takes ONE card's whole wording (never an optional name or
// condition), otherwise null and the card stays by hand.
//  - Tolsimir: "...target creature an opponent controls blocks that Wolf this combat if able."
//  - Maarika: "...if that creature was dealt excess damage this turn, that creature's controller sacrifices a noncreature, nonland permanent."
//  - From Father to Son: "If this spell was cast from a graveyard, put that card onto the battlefield instead."
//  - Mythos of Brokkos: {U}{B} search into the graveyard, then return up to two permanent cards (picked knowing the card searched).
//  - Willie Lumpkin: "If they do, that player can't attack you or permanents you control during their next turn."
//  - Chandra, Fire of Kaladesh: untap, the exile-and-return-transformed ping, and Roaring Flame's emblems.
//  - Saving Grace: all damage to you and your permanents is dealt to the enchanted creature instead.
//  - Impulsive Maneuvers: the next combat damage of the attacker is doubled or prevented.
//  - Depala: pay {X}, reveal X, all Dwarf and Vehicle cards to hand.
import { conditionHolds, definitionFor, locateCardInGame, moveCard } from './effects.js';
import { attackablePermanents } from '../game/helpers.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, card) => definitionFor(game, card)?.name || 'The card';

const FATHER = 'Search your library for a Vehicle card, reveal it, and put it into your hand. If this spell was cast from a graveyard, put that card onto the battlefield instead. Then shuffle.';
const MYTHOS = 'If {U}{B} was spent to cast this spell, search your library for a card, put that card into your graveyard, then shuffle.\nReturn up to two permanent cards from your graveyard to your hand.';
const CHANDRA_PING = 'Chandra deals 1 damage to target player or planeswalker. If Chandra has dealt 3 or more damage this turn, exile her, then return her to the battlefield transformed under her owner\'s control.';
const CHANDRA_EMBLEM = 'At the beginning of your upkeep, this emblem deals 3 damage to you.';
const CHANDRA_ULT = `Chandra deals 6 damage to each opponent. Each player dealt damage this way gets an emblem with "${CHANDRA_EMBLEM}"`;
const SPENT = { test: 'b133C-spent', need: { U: 1, B: 1 } };

/** effects.js compileEffectText: whole-text readings. */
export function wholeB214A(text, compileFn, sourceName) {
  const s = String(text || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+\n/g, '\n').trim();
  const body = s.replace(/\.$/, '');
  const is = (name, wording) => sourceName === name && body.toLowerCase() === wording.replace(/\.$/, '').toLowerCase();

  if (is("Tolsimir, Midnight's Light", 'if Tolsimir attacked this combat, target creature an opponent controls blocks that Wolf this combat if able'))
    return done([{ kind: 'b214A-wolf-block', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature an opponent controls', label: 'target creature an opponent controls' }]);

  if (is('Maarika, Brutal Gladiator', "if that creature was dealt excess damage this turn, that creature's controller sacrifices a noncreature, nonland permanent"))
    return done([{ kind: 'b214A-maarika' }, { kind: 'sacrifice-many', scope: 'you', amount: 1, filter: 'permanent|non:creature|non:land', playerBind: 'eventPlayer', bind: 'b214Asac' }],
      [{ kind: 'card-selection', bind: 'b214Asac', scope: 'target', filter: 'permanent|non:creature|non:land', amount: 1, playerBind: 'eventPlayer', label: 'Choose a noncreature, nonland permanent to sacrifice' }]);

  if (is('From Father to Son', FATHER)) {
    const hand = compileFn('Search your library for a Vehicle card, reveal it, and put it into your hand.', { sourceName });
    const field = compileFn('Search your library for a Vehicle card and put it onto the battlefield.', { sourceName });
    const a = hand?.effects?.find(e => e.kind === 'library-search'), b = field?.effects?.find(e => e.kind === 'library-search');
    if (!a || !b || (hand.unsupported || []).length || (field.unsupported || []).length) return null;
    const cond = { kind: 'condition', test: 'b113-cast-from', zone: 'graveyard', iv: false, skip: 1 };
    return done([cond, { ...b, bind: 'search0' }, { ...cond, negate: true }, { ...a, bind: 'search0' }, { kind: 'shuffle' }], hand.requirements);
  }

  if (is('Mythos of Brokkos', MYTHOS))
    return done([{ kind: 'b214A-mythos', bind: 'b214Amythos' }], [{ kind: 'b181C-pick', bind: 'b214Amythos', mode: 'b214A-mythos' }]);

  if (is('Willie Lumpkin, Postman', "you draw a card and that player may draw a card. If they do, that player can't attack you or permanents you control during their next turn")) {
    const a = compileFn('you draw a card and that player may draw a card.', { sourceName });
    if (!ok(a)) return null;
    const at = a.effects.findIndex(e => e.kind === 'condition' && e.test === 'chosen');
    if (at < 0 || a.effects[at].skip !== 1 || a.effects.length !== at + 2) return null;
    const effects = a.effects.map((e, i) => (i === at ? { ...e, skip: 2 } : e));
    return done([...effects, { kind: 'b214A-no-attack' }], a.requirements);
  }

  if (sourceName === 'Chandra, Fire of Kaladesh // Chandra, Roaring Flame' || sourceName === 'Chandra, Fire of Kaladesh' || sourceName === 'Chandra, Roaring Flame') {
    if (body === 'untap Chandra') return done([{ kind: 'b214A-untap-self' }]);
    if (body.toLowerCase() === CHANDRA_PING.replace(/\.$/, '').toLowerCase()) {
      const a = compileFn('Chandra deals 1 damage to target player or planeswalker.', { sourceName });
      return ok(a) ? done([{ kind: 'b214A-chandra-mark' }, ...a.effects, { kind: 'b214A-chandra-flip' }], a.requirements) : null;
    }
    if (body.toLowerCase() === CHANDRA_ULT.replace(/\.$/, '').toLowerCase()) {
      const a = compileFn('Chandra deals 6 damage to each opponent.', { sourceName });
      return ok(a) ? done([...a.effects, { kind: 'b214A-chandra-emblems', text: CHANDRA_EMBLEM }], a.requirements) : null;
    }
  }
  if (is('Chandra, Roaring Flame', 'this emblem deals 3 damage to you') || (body.toLowerCase() === 'this emblem deals 3 damage to you'))
    return done([{ kind: 'b214A-emblem-burn' }]);

  if (is('Saving Grace', 'all damage that would be dealt this turn to you and permanents you control is dealt to enchanted creature instead'))
    return done([{ kind: 'b214A-saving-grace' }]);

  if (is('Impulsive Maneuvers', 'flip a coin. If you win the flip, the next time that creature would deal combat damage this turn, it deals double that damage instead. If you lose the flip, the next time that creature would deal combat damage this turn, prevent that damage'))
    return done([{ kind: 'b214A-maneuvers' }]);

  if (is('Depala, Pilot Exemplar', 'you may pay {X}. If you do, reveal the top X cards of your library, put all Dwarf and Vehicle cards from among them into your hand, then put the rest on the bottom of your library in a random order'))
    return done([{ kind: 'may-pay', cost: '{X}', lifeCost: 0, skip: 1 }, { kind: 'b214A-depala' }], [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }]);

  if (is('Donal, Herald of Wings', 'you may copy it, except the copy is a 1/1 Spirit in addition to its other types') || is('Donal, Herald of Wings', 'you may copy it, except the copy is a 1/1 Spirit in addition to its other types. Do this only once each turn'))
    return done([{ kind: 'b214A-donal', bind: 'b214Ayes' }], [{ kind: 'yes-no', bind: 'b214Ayes', label: 'Copy that creature spell (the copy is a 1/1 Spirit; once each turn)?', title: 'Copy that creature spell (a 1/1 Spirit; once each turn)?' }]);

  if (is('Mizzix, Replica Rider', 'you may pay {1}{U/R}. If you do, copy that spell and you may choose new targets for the copy. If the copy is a permanent spell, it gains haste and "At the beginning of your end step, sacrifice this permanent."')) {
    const a = compileFn('You may pay {1}{U/R}. If you do, copy that spell and you may choose new targets for the copy.', { sourceName });
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'may-pay' || a.effects[1].kind !== 'copy-stack') return null;
    return done([{ ...a.effects[0], skip: 2 }, a.effects[1], { kind: 'b214A-mizzix' }], a.requirements);
  }

  if (is("Alchemist's Gambit", "Take an extra turn after this one. During that turn, damage can't be prevented. At the beginning of that turn's end step, you lose the game.\nExile Alchemist's Gambit")
    || is("Alchemist's Gambit", "Take an extra turn after this one. During that turn, damage can't be prevented.\nExile Alchemist's Gambit")) {
    const a = compileFn(/lose the game/i.test(body) ? "Take an extra turn after this one. At the beginning of that turn's end step, you lose the game." : 'Take an extra turn after this one.', { sourceName });
    const x = compileFn("Exile Alchemist's Gambit.", { sourceName });
    return ok(a) && ok(x) && !x.requirements.length ? done([...a.effects, { kind: 'b214A-no-prevention' }, ...x.effects], a.requirements) : null;
  }

  if (is("Avacyn's Judgment", "Avacyn's Judgment deals 2 damage divided as you choose among any number of targets. If this spell's madness cost was paid, it deals X damage divided as you choose among those permanents and/or players instead")) {
    const a = compileFn('Test Card deals X damage divided as you choose among any number of targets.', { sourceName: 'Test Card' });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'distribute') return null;
    return done([{ ...a.effects[0], sourceName }], a.requirements.filter(r => r.kind !== 'number'));   // X: 2, or the madness X (ops.js)
  }

  if (is('Mindleecher', "exile the top card of each opponent's library face down. You may look at and play those cards for as long as they remain exiled"))
    return done([{ kind: 'b214A-leech' }]);

  if (is('Portal Mage', 'you may reselect which player or permanent target attacking creature is attacking'))
    return done([{ kind: 'b214A-reselect', bind: 'target0', toBind: 'b214Ato' }], [{ kind: 'target', bind: 'target0', scope: 'target attacking creature', label: 'target attacking creature' }, { kind: 'b181C-pick', bind: 'b214Ato', mode: 'b214A-portal', target: 'target0' }]);

  return null;
}

/** triggers.js: Portal Mage's "When this creature enters during the declare attackers step". */
export function triggerB214A(game, row, ability, event) {
  if (event?.type !== 'enters-battlefield' || !/^When this creature enters during the declare attackers step$/i.test(String(ability?.trigger || ''))) return undefined;
  return event.sourceId === row.card.instanceId && game.phase === 'declare-attackers';
}

/** triggers.js: Donal's "Whenever you cast a nonlegendary creature spell with flying". */
export const DONAL_TRIGGER_B214A = /^Whenever you cast a nonlegendary creature spell with flying$/i;
export function donalFitsB214A(def, event) {
  const type = String(event.typeLine || def?.typeLine || '').split('—')[0];
  const flies = (def?.keywords || []).some(k => /^flying$/i.test(k)) || String(def?.oracleText || '').split('\n').some(l => /^(?:[a-z ,]+, )?flying\b(?:,|\s*\(|$)/i.test(l.trim()));
  return /\bCreature\b/.test(type) && !/\bLegendary\b/.test(type) && flies;
}

/** effects-b181C.js gatherB181C: Mythos of Brokkos' picks, asked as it resolves. */
export function gatherB214A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.mode === 'b214A-portal') return gatherPortal(game, ctx, req, bindings, ask, key, base);
  const { player } = ctx, name = ctx.sourceName || 'Mythos of Brokkos';
  const option = (c, where) => util.cardOption(game, c, player, where);
  const pick = { search: null, back: [] };
  if (conditionHolds(game, player.playerId, { kind: 'condition', ...SPENT }, { ...bindings, sourceId: bindings.selfStackId })) {
    const rows = (player.deck.remainingLibrary || []).map(c => option(c, 'Your library'));
    if (rows.length) pick.search = ask(`${key}:search`, () => ({ ...base, cancellable: false, kind: 'choose-one', private: true, title: name, prompt: 'Search your library for a card to put into your graveyard.', options: rows, allowNone: true, noneLabel: 'None' }));
    if (!(player.deck.remainingLibrary || []).some(c => c.instanceId === pick.search)) pick.search = null;
  }
  const searched = (player.deck.remainingLibrary || []).find(c => c.instanceId === pick.search);
  const cards = [...(player.deck.graveyard || []), ...(searched ? [searched] : [])].filter(c => /\b(?:Artifact|Battle|Creature|Enchantment|Land|Planeswalker)\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]));
  if (cards.length) pick.back = [].concat(ask(`${key}:back`, () => ({ ...base, cancellable: false, kind: 'choose-many', title: name, prompt: 'Return up to two permanent cards from your graveyard to your hand.', options: cards.map(c => option(c, c === searched ? 'The card you search for' : 'Your graveyard')), min: 0, max: Math.min(2, cards.length) })) || []).slice(0, 2);
  bindings[req.bind] = pick;
  return true;
}

/** Copy the spell that triggered this (copy-stack), and hand back the new stack object. */
function copyStackB214A(game, bindings, run) {
  const before = (game.stack || []).length;
  run([{ kind: 'copy-stack', bind: 'eventStackId', soft: true, times: 1 }]);
  const made = (game.stack || []).length > before ? game.stack.at(-1) : null;
  return made?.card ? made : null;
}

/** Portal Mage: whom the chosen attacker attacks now (a player, planeswalker or battle; never its controller or theirs). */
function gatherPortal(game, ctx, req, bindings, ask, key, base) {
  const a = (game.combatState?.attackers || []).find(x => x.instanceId === bindings[req.target]);
  bindings[req.bind] = null;
  if (!a) return true;
  const options = [];
  for (const q of (game.players || []).filter(p => !p.eliminated && p.playerId !== a.playerId)) {
    if (a.targetId || a.defenderId !== q.playerId) options.push({ id: `${q.playerId}|`, label: q.displayName });
    for (const t of attackablePermanents(game, q)) {
      const owner = t.controller.playerId;
      if (owner !== a.playerId && t.card.instanceId !== a.targetId && t.card.instanceId !== a.instanceId) options.push({ id: `${q.playerId}|${t.card.instanceId}`, label: `${definitionFor(game, t.card)?.name || t.kind} (${t.controller.displayName}'s ${t.kind})` });
    }
  }
  if (options.length) bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: ctx.sourceName || 'Portal Mage', prompt: 'You may reselect what that attacking creature is attacking.', options, allowNone: true, noneLabel: 'Leave it' }));
  return true;
}

const dealtBy = (game, id) => (game.turnTally?.turn === Number(game.turnNumber || 0) ? Object.entries(game.turnTally.damagePairs || {}) : [])
  .reduce((n, [k, v]) => n + (k.startsWith(`${id}>`) ? Number(v || 0) : 0), 0);

export function applyB214A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const source = () => (bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null);
  switch (effect.kind) {
    case 'b214A-wolf-block': {
      const src = source(), wolf = locateCardInGame(game, bindings.eventCard), blocker = locateCardInGame(game, bindings[effect.bind]);
      const attacking = id => (game.combatState?.attackers || []).some(a => a.instanceId === id);
      if (!attacking(bindings.sourceId) && !(src && Number(src.card.attackedTurn) === Number(game.turnNumber))) { notes.push('Tolsimir did not attack this combat.'); return; }
      if (wolf?.zone !== 'battlefield' || !attacking(bindings.eventCard) || blocker?.zone !== 'battlefield') { notes.push('Nothing can be forced to block.'); return; }
      blocker.card.temporaryEffects = [...(blocker.card.temporaryEffects || []), { kind: 'forced-block', attackerId: bindings.eventCard, expires: 'end-combat' }];
      notes.push(`${nameOf(game, blocker.card)} blocks ${nameOf(game, wolf.card)} this combat if able.`);
      return;
    }
    case 'b214A-maarika':
      if (!(game.turnTally?.turn === Number(game.turnNumber || 0) && (game.turnTally.excessIdsB214A || []).includes(bindings.b214Athat))) { notes.push('It was not dealt excess damage this turn.'); bindings.skipEffects = 1; }
      return;
    case 'b214A-mythos': {
      const pick = bindings[effect.bind] || {};
      if (conditionHolds(game, controllerId, { kind: 'condition', ...SPENT }, bindings)) {
        if (pick.search && (me?.deck.remainingLibrary || []).some(c => c.instanceId === pick.search)) {
          notes.push(`${me.displayName} puts ${nameOf(game, locateCardInGame(game, pick.search).card)} into their graveyard.`);
          moveCard(game, pick.search, 'graveyard', { onEvent: emit });
        }
        run([{ kind: 'shuffle' }]);
      }
      for (const id of pick.back || []) {
        const hit = locateCardInGame(game, id);
        if (hit?.zone !== 'graveyard' || hit.player?.playerId !== controllerId) continue;
        notes.push(`${nameOf(game, hit.card)} returns to ${me.displayName}'s hand.`);
        moveCard(game, id, 'hand', { onEvent: emit });
      }
      return;
    }
    case 'b214A-no-attack': {
      const who = playerOf(game, bindings.eventPlayer);
      if (!who) return;
      game.noAttackB214A = [...(game.noAttackB214A || []), { by: who.playerId, protect: controllerId, after: Number(game.turnNumber || 0), turn: null }];
      notes.push(`${who.displayName} can't attack ${me?.displayName || 'that player'} or their permanents during their next turn.`);
      return;
    }
    case 'b214A-untap-self': {
      const hit = source();
      if (hit?.zone === 'battlefield' && hit.card.tapped) { hit.card.tapped = false; notes.push(`${nameOf(game, hit.card)} untaps.`); }
      return;
    }
    case 'b214A-chandra-mark':
      bindings.b214Apre = dealtBy(game, bindings.sourceId);
      return;
    case 'b214A-chandra-flip': {
      const now = (bindings.__log || []).filter(e => /^damage-(?:player|permanent)$/.test(e.type) && e.sourceId === bindings.sourceId).reduce((n, e) => n + Number(e.amount || 0), 0);
      const hit = source();
      if (hit?.zone !== 'battlefield' || Number(bindings.b214Apre || 0) + now < 3) return;
      const owner = hit.card.ownerId || hit.player?.playerId, token = !!hit.card.token;
      moveCard(game, bindings.sourceId, 'exile', { onEvent: emit });
      notes.push('Chandra is exiled.');
      const back = locateCardInGame(game, bindings.sourceId);
      if (token || back?.zone !== 'exile') return;
      const faces = game.cardDefinitions?.[back.card.definitionId]?.cardFaces || [];
      if (faces.length < 2) return;   // a copy that is not double-faced stays exiled
      back.card.activeFaceIndex = 1;
      moveCard(game, bindings.sourceId, 'battlefield', { controllerId: owner, onEvent: e => emit(e.type === 'enters-battlefield' ? { ...e, transformed: true } : e) });
      const now2 = locateCardInGame(game, bindings.sourceId);
      if (now2) { now2.card.counters = { ...(now2.card.counters || {}), loyalty: Number(faces[1].loyalty || 4 /* card data keeps no loyalty on faces; Roaring Flame's is 4 */) }; now2.card.enteredTurn = game.turnNumber; }
      notes.push('Chandra returns to the battlefield transformed.');
      return;
    }
    case 'b214A-chandra-emblems': {
      const hurt = [...new Set((bindings.__log || []).filter(e => e.type === 'damage-player' && e.sourceId === bindings.sourceId && Number(e.amount) > 0).map(e => e.playerId))];
      for (const id of hurt) run([{ kind: 'emblem', text: effect.text }], null, id);
      return;
    }
    case 'b214A-emblem-burn':
      run([{ kind: 'damage', amount: 3, targetId: controllerId, sourceName: 'Chandra emblem' }]);
      return;
    case 'b214A-saving-grace': {
      const src = source();
      const hostId = src?.zone === 'battlefield' ? src.card.attachedTo : bindings.eventLast?.attachedTo;
      const host = hostId && locateCardInGame(game, hostId);
      if (host?.zone !== 'battlefield') { notes.push('There is no enchanted creature, so nothing is redirected.'); return; }
      (game.damagePrevention = game.damagePrevention || []).push({ anyTarget: true, amount: 99999, expires: 'cleanup', b127A: { ownerId: controllerId, exceptId: hostId }, b179B: { to: hostId, controllerId } });
      notes.push(`Damage to ${me?.displayName || 'you'} and their permanents this turn is dealt to ${nameOf(game, host.card)} instead.`);
      return;
    }
    case 'b214A-maneuvers': {
      const hit = locateCardInGame(game, bindings.eventCard);
      const win = Math.random() < 0.5;
      notes.push(`${me?.displayName || 'The player'} ${win ? 'wins' : 'loses'} the coin flip.`);
      emit({ type: 'coin-flipped', playerId: controllerId, win, controllerId, sourceId: bindings.sourceId || null });
      if (hit?.zone !== 'battlefield') return;
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'b214A-next-combat', double: win, expires: 'cleanup' }];
      notes.push(win ? `The next combat damage ${nameOf(game, hit.card)} would deal this turn is doubled.` : `The next combat damage ${nameOf(game, hit.card)} would deal this turn is prevented.`);
      return;
    }
    case 'b214A-depala': {
      const x = Math.max(0, Number(bindings.X || 0)), lib = me?.deck.remainingLibrary || [];
      const seen = lib.slice(0, x);
      const takes = seen.filter(c => /\b(?:Dwarf|Vehicle)\b/.test(String(definitionFor(game, c)?.typeLine || '')) || /changeling/i.test(String(definitionFor(game, c)?.oracleText || '')));
      notes.push(seen.length ? `${me.displayName} reveals ${seen.map(c => nameOf(game, c)).join(', ')}.` : 'No cards are revealed.');
      for (const c of takes) moveCard(game, c.instanceId, 'hand', { onEvent: emit });
      const rest = seen.filter(c => !takes.includes(c));
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      for (const c of rest) { const at = lib.indexOf(c); if (at >= 0) { lib.splice(at, 1); lib.push(c); } }
      if (takes.length) notes.push(`${takes.map(c => nameOf(game, c)).join(', ')} ${takes.length === 1 ? 'goes' : 'go'} to ${me.displayName}'s hand.`);
      return;
    }
    case 'b214A-donal': {
      if (!bindings[effect.bind]) return;
      const src = source();
      if (src && src.card.b214Adonal === game.turnNumber) { notes.push('A spell was already copied this way this turn.'); return; }
      const made = copyStackB214A(game, bindings, run);
      if (!made) return;
      if (src) src.card.b214Adonal = game.turnNumber;
      const def = definitionFor(game, made.card), [head, subs] = String(def.typeLine).split(/\s+—\s+/);
      made.card.copyDef = { ...def, power: '1', toughness: '1', typeLine: `${head} — ${[...new Set([...(subs ? subs.split(/\s+/) : []), 'Spirit'])].join(' ')}` };
      notes.push('The copy is a 1/1 Spirit in addition to its other types.');
      return;
    }
    case 'b214A-mizzix': {
      const made = (game.stack || []).at(-1);
      if (!made?.isCopy || made.kind !== 'spell-copy' || !made.card) return;
      const def = definitionFor(game, made.card);
      if (/\b(?:Instant|Sorcery)\b/.test(String(def?.typeLine || ''))) return;
      made.card.copyDef = { ...def, keywords: [...new Set([...(def.keywords || []), 'Haste'])], oracleText: `${def.oracleText || ''}\nHaste\nAt the beginning of your end step, sacrifice this permanent.` };
      notes.push('The copy has haste and is sacrificed at the beginning of your end step.');
      return;
    }
    case 'b214A-leech': {
      const ids = [];
      for (const p of (game.players || []).filter(q => !q.eliminated && q.playerId !== controllerId)) {
        const top = p.deck.remainingLibrary?.[0];
        if (!top) continue;
        moveCard(game, top.instanceId, 'exile', { onEvent: emit });
        const hit = locateCardInGame(game, top.instanceId);
        if (hit?.zone !== 'exile') continue;
        // Kept with your exiled cards (it still belongs to its owner), face down: only you may look at it.
        hit.player.deck.exile.splice(hit.player.deck.exile.indexOf(hit.card), 1);
        me.deck.exile.push(hit.card);
        hit.card.hiddenExile = true;
        hit.card.playPermission = { playerId: controllerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: false, free: false, anyMana: false };
        ids.push(top.instanceId);
      }
      notes.push(ids.length ? `The top card of each opponent's library is exiled face down; ${me.displayName} may look at and play ${ids.length === 1 ? 'it' : 'them'}.` : 'No cards are exiled.');
      return;
    }
    case 'b214A-reselect': {
      const a = (game.combatState?.attackers || []).find(x => x.instanceId === bindings[effect.bind]), pick = bindings[effect.toBind];
      if (!a || !pick) { notes.push('What it attacks does not change.'); return; }
      const [defenderId, targetId] = String(pick).split('|');
      if (!playerOf(game, defenderId) || defenderId === a.playerId) return;
      a.defenderId = defenderId; a.targetId = targetId || null;
      const hit = locateCardInGame(game, a.instanceId);
      notes.push(`${hit ? nameOf(game, hit.card) : 'The creature'} now attacks ${targetId ? nameOf(game, locateCardInGame(game, targetId)?.card) : playerOf(game, defenderId).displayName}.`);
      return;
    }
    case 'b214A-no-prevention':
      game.noPreventB214A = [...(game.noPreventB214A || []), { who: controllerId, after: Number(game.turnNumber || 0) }];
      notes.push("During that extra turn, damage can't be prevented.");
      return;
    default:
      return;
  }
}

/** combat.js preventDamage (combat only): "the next time that creature would deal combat damage this turn" (Impulsive Maneuvers). */
export function combatDamageB214A(game, sourceId, amount) {
  if (!(amount > 0) || !sourceId) return amount;
  const hit = locateCardInGame(game, sourceId);
  const list = (hit?.card?.temporaryEffects || []).filter(e => e?.kind === 'b214A-next-combat');
  if (!list.length) return amount;
  const step = `${game.turnNumber}:${Number(game.damageSeqB210B || 0)}`;
  for (const e of list) e.step = e.step || step;
  const live = list.filter(e => e.step === step);   // one combat damage step is one "time": everything it deals then
  hit.card.temporaryEffects = hit.card.temporaryEffects.filter(e => !(e?.kind === 'b214A-next-combat' && e.step !== step));
  return live.reduce((n, e) => (e.double ? n * 2 : 0), amount);
}

/** flow.js: at the start of each turn, the "during their next turn" attack locks start or end. */
export function turnStartB214A(game) {
  const mine = (game.noPreventB214A || []).find(r => r.who === game.activePlayerId && Number(game.turnNumber || 0) > r.after);   // Alchemist's Gambit
  if (mine) { game.unpreventableTurn = game.turnNumber; game.noPreventB214A = game.noPreventB214A.filter(r => r !== mine); }
  if (!game.noAttackB214A?.length) return;
  const now = Number(game.turnNumber || 0);
  game.noAttackB214A = game.noAttackB214A.filter(r => r.turn == null || r.turn === now);
  for (const r of game.noAttackB214A) if (r.turn == null && game.activePlayerId === r.by && now > r.after) r.turn = now;
}

/** rules.js validateAttack. */
export function attackLockedB214A(game, attackerId, defenderId) {
  const now = Number(game.turnNumber || 0);
  return (game.noAttackB214A || []).some(r => r.by === attackerId && r.protect === defenderId && now > r.after && (r.turn == null || r.turn === now));
}

/** triggers.js turn tally: which creatures were dealt excess damage this turn. */
export function excessB214A(game, t, event, card, damageMarkedNow, toughness, deathtouch) {
  const lethal = Math.max(0, toughness - Math.max(0, damageMarkedNow - Number(event.amount)));
  if (Number(event.amount) > (deathtouch ? Math.min(1, lethal) : lethal)) (t.excessIdsB214A = t.excessIdsB214A || []).push(card.instanceId);
}
