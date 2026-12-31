// Phase 14 batch 93 (agent A: popular by-hand cards). All code here; other files have only hook lines.
//  - Mind Grind (reveal until X lands), Dream Harvest, Fevered Suspicion, Kotis, Arvinox (cards of other libraries you may cast).
//  - Gatta and Luzzu (prevention into counters), Sorin −X (Vampire), Nissa −6 (emblem), Life of the Party (goaded copies).
//  - Hex Magic, Reverse the Polarity (counter all), Cyber Conversion.
//  - Zoyowa's Justice, Progenitor's Icon, "Spend only <color> mana on X" (Crypt Rats).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { turnFaceDown } from '../game/as-enters.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").trim();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const opponents = (game, id) => (game.players || []).filter(p => p.playerId !== id && !p.eliminated && !p.lost);
const typeLine = (game, c) => String(definitionFor(game, c)?.typeLine || '');
const manaValue = (game, c) => Number(definitionFor(game, c)?.manaValue ?? definitionFor(game, c)?.cmc ?? 0);
const isLandOnly = (game, c) => /\bLand\b/.test(typeLine(game, c).split('\u2014')[0]) && !/\b(?:Instant|Sorcery|Creature|Artifact|Enchantment|Planeswalker|Battle)\b/.test(typeLine(game, c).split('\u2014')[0]);
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const COLORS = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };

/** "Spend only black mana on X.": the colour letter, or null. ops.js pays X with that colour. */
export function xColorB203A(text) {
  const m = String(text || '').match(/(?:^|[.\n:]\s*)Spend only (white|blue|black|red|green) mana on X\./i);
  return m ? COLORS[m[1].toLowerCase()] : null;
}

/** "The next spell of the chosen type you cast this turn can be cast as though it had flash." */
const hasCreatureType = (def, type) => new RegExp(`\\b${type}\\b`, 'i').test(String(def?.typeLine || '').split('\u2014')[1] || '')
  || /(?:^|\n)\s*Changeling\b/.test(String(def?.oracleText || ''));
export function flashNextB203A(player, def) {
  return (player?.temporaryPermissions || []).some(x => x?.kind === 'b203A-flash-next' && hasCreatureType(def, x.type));
}
/** Called by ops.js once a spell is cast: it was "the next spell of the chosen type". */
export function spellCastB203A(player, def) {
  if (!player?.temporaryPermissions?.length) return;
  player.temporaryPermissions = player.temporaryPermissions.filter(x => !(x?.kind === 'b203A-flash-next' && hasCreatureType(def, x.type)));
}

/** Whole-text reader: a compiled result or null. */
export function wholeB203A(text, compileFn, sourceName = 'This card') {
  const l = norm(text).replace(/\.$/, '').toLowerCase();
  if (!compileFn || !l) return null;
  const is = n => String(sourceName || '') === n;
  const c = t => compileFn(t, { sourceName });

  // "Spend only <color> mana on X." is a payment rule (ops.js pays X with that colour); the rest is read as usual.
  if (xColorB203A(norm(text))) {
    const rest = norm(text).replace(/\s*Spend only (?:white|blue|black|red|green) mana on X\./i, '').trim();
    const r = rest ? c(rest) : null;
    return ok(r) ? r : null;
  }
  if (is('Mind Grind') && l === "each opponent reveals cards from the top of their library until they reveal x land cards, then puts all cards revealed this way into their graveyard. x can't be 0")
    return done([{ kind: 'b203A-mind-grind' }], [{ kind: 'number', bind: 'X', label: 'Choose X', min: 1, max: 99 }]);
  if (is('Dream Harvest') && l === 'each opponent exiles cards from the top of their library until they have exiled cards with total mana value 5 or greater this way. until end of turn, you may cast cards exiled this way without paying their mana costs')
    return done([{ kind: 'b203A-dream-harvest' }]);
  if (is('Fevered Suspicion') && /^each opponent exiles cards from the top of their library until they exile a nonland card\. you may cast any number of spells from among those nonland cards without paying their mana costs(\. rebound)?$/.test(l))
    return done([{ kind: 'b203A-suspicion' }]);
  if (is('Kotis, the Fangkeeper') && l === 'exile the top x cards of their library, where x is the amount of damage dealt. you may cast any number of spells with mana value x or less from among them without paying their mana costs')
    return done([{ kind: 'b203A-kotis' }]);
  if (is('Arvinox, the Mind Flail') && l === "exile the bottom card of each opponent's library face down. for as long as those cards remain exiled, you may look at them, you may cast permanent spells from among them, and you may spend mana as though it were mana of any color to cast those spells")
    return done([{ kind: 'b203A-arvinox' }]);
  if (is('Gatta and Luzzu') && l === 'choose target creature you control. if damage would be dealt to that creature this turn, prevent that damage and put that many +1/+1 counters on it')
    return done([{ kind: 'b203A-gatta', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control' }]);
  if (is('Sorin, Vengeful Bloodlord') && l === 'return target creature card with mana value x from your graveyard to the battlefield. that creature is a vampire in addition to its other types') {
    const r = c('Return target creature card with mana value X from your graveyard to the battlefield.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.requirements.length !== 1) return null;
    return done([...r.effects, { kind: 'animate', bind: '__lastMade', power: null, toughness: null, addTypes: [], subtypes: ['Vampire'], keywords: [], colors: null, expires: null, typeOnly: true, subtypeOnly: true }], r.requirements);
  }
  if (is('Nissa, Vital Force') && l === 'you get an emblem with "whenever a land you control enters, you may draw a card."')
    return done([{ kind: 'emblem', text: 'Whenever a land you control enters, you may draw a card.' }]);
  if (is('Life of the Party') && /^(if it's not a token, )?each opponent creates a token that's a copy of it\. the tokens are goaded for the rest of the game$/.test(l))
    return done([{ kind: 'b203A-party' }]);
  if (is("Zoyowa's Justice") && /^the owner of target artifact or creature with mana value 1 or greater shuffles it into their library\. then that player discovers x, where x is its mana value$/.test(l))
    return done([{ kind: 'b203A-justice', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target artifact or creature with mana value 1 or greater', label: 'target artifact or creature with mana value 1 or greater' }]);
  if (is("Progenitor's Icon") && l === 'the next spell of the chosen type you cast this turn can be cast as though it had flash')
    return done([{ kind: 'b203A-icon' }]);
  if (is('Hex Magic') && l === 'exile all the cards from your hand, then draw that many cards. until the end of your next turn, you may play cards exiled this way')
    return done([{ kind: 'b203A-hex' }]);
  if (is('Reverse the Polarity') && l === 'counter all other spells') return done([{ kind: 'b203A-counter-all' }]);
  if (is('Cyber Conversion') && l === "turn target creature face down. it's a 2/2 cyberman artifact creature")
    return done([{ kind: 'b203A-cyber', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);
  return null;
}

export function applyB203A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  if (!me) return;
  const exile = id => moveCard(game, id, 'exile', { onEvent: emit });
  // A card from another player's library is kept with your exiled cards while you may cast it (it stays theirs).
  const keep = id => {
    const h = locateCardInGame(game, id);
    if (!h || h.zone !== 'exile') return null;
    if (h.player && h.player.playerId !== controllerId) {
      const at = h.player.deck.exile.indexOf(h.card);
      if (at >= 0) { h.player.deck.exile.splice(at, 1); me.deck.exile.push(h.card); }
    }
    return h.card;
  };
  const castNow = ids => {
    const names = [];
    for (const id of ids) {
      const card = keep(id);
      if (!card) continue;
      game.flow = game.flow || {}; game.flow.freeCastQueue = game.flow.freeCastQueue || [];
      game.flow.freeCastQueue.push({ playerId: controllerId, instanceId: id });
      names.push(nameOf(game, card));
    }
    notes.push(names.length ? `${me.displayName} may cast ${names.join(', ')} without paying mana costs.` : 'There is no spell to cast.');
  };
  // Cards from the top of a library, into exile, until the test says stop. Returns their ids.
  const exileUntil = (p, stop) => {
    const ids = [];
    while (p.deck.remainingLibrary.length) {
      const top = p.deck.remainingLibrary[0];
      exile(top.instanceId);
      ids.push(top.instanceId);
      const h = locateCardInGame(game, top.instanceId);
      if (h && stop(h.card)) break;
    }
    return ids;
  };

  switch (effect.kind) {
    case 'b203A-mind-grind': {
      const want = Math.max(0, Number(bindings.X || 0));
      if (!want) return;
      for (const p of opponents(game, controllerId)) {
        let lands = 0, n = 0;
        while (lands < want && p.deck.remainingLibrary.length) {
          const top = p.deck.remainingLibrary[0];
          if (/\bLand\b/.test(typeLine(game, top).split('\u2014')[0])) lands++;
          moveCard(game, top.instanceId, 'graveyard', { onEvent: emit });
          n++;
        }
        notes.push(`${p.displayName} reveals ${n} card${n === 1 ? '' : 's'} (${lands} land${lands === 1 ? '' : 's'}) and puts them into their graveyard.`);
      }
      return;
    }
    case 'b203A-dream-harvest': {
      const all = [];
      for (const p of opponents(game, controllerId)) {
        let total = 0;
        const ids = exileUntil(p, card => (total += manaValue(game, card)) >= 5);
        all.push(...ids);
      }
      const names = [];
      for (const id of all) {
        const card = keep(id);
        if (!card || isLandOnly(game, card)) continue;   // a land is not cast
        card.playPermission = { playerId: controllerId, until: 'turn', grantedTurn: game.turnNumber, castOnly: true, free: true };
        names.push(nameOf(game, card));
      }
      notes.push(names.length ? `${me.displayName} may cast ${names.join(', ')} this turn without paying mana costs.` : 'No spell was exiled.');
      return;
    }
    case 'b203A-suspicion': {
      const hits = [];
      for (const p of opponents(game, controllerId)) {
        const ids = exileUntil(p, card => !isLandOnly(game, card));
        const last = ids.length ? locateCardInGame(game, ids[ids.length - 1]) : null;
        if (last && !isLandOnly(game, last.card)) hits.push(last.card.instanceId);
      }
      castNow(hits);
      return;
    }
    case 'b203A-kotis': {
      const p = playerOf(game, bindings.eventPlayer), x = Math.max(0, Number(bindings.eventAmount || 0));
      if (!p || !x) return;
      let n = 0;
      const ids = exileUntil(p, () => ++n >= x);
      castNow(ids.filter(id => { const h = locateCardInGame(game, id); return h && !isLandOnly(game, h.card) && manaValue(game, h.card) <= x; }));
      return;
    }
    case 'b203A-arvinox': {
      for (const p of opponents(game, controllerId)) {
        const lib = p.deck.remainingLibrary;
        if (!lib.length) { notes.push(`${p.displayName}'s library is empty.`); continue; }
        const id = lib[lib.length - 1].instanceId;
        exile(id);
        const card = keep(id);
        if (!card) continue;
        card.hiddenExile = true;   // face down: you may look at it
        const t = typeLine(game, card).split('\u2014')[0];
        if (/\b(?:Creature|Artifact|Enchantment|Planeswalker|Battle)\b/.test(t))   // permanent spells only
          card.playPermission = { playerId: controllerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: true, free: false, anyMana: true };
        notes.push(`${me.displayName} exiles the bottom card of ${p.displayName}'s library face down.`);
      }
      return;
    }
    case 'b203A-gatta': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The creature is gone.'); return; }
      game.damagePrevention = [...(game.damagePrevention || []), { targetId: hit.card.instanceId, amount: 1000000, expires: 'cleanup', countersB190A: '+1/+1' }];
      notes.push(`Damage to ${nameOf(game, hit.card)} this turn is prevented and becomes +1/+1 counters.`);
      return;
    }
    case 'b203A-party': {
      const src = locateCardInGame(game, bindings.sourceId);
      if (!src || src.card.token) return;
      for (const p of opponents(game, controllerId)) {
        const before = new Set((p.deck.battlefield || []).map(x => x.instanceId));
        run([{ kind: 'copy-token', targetId: src.card.instanceId, anyZone: true }], p.playerId);
        for (const t of p.deck.battlefield || []) if (!before.has(t.instanceId) && t.token) t.temporaryEffects = [...(t.temporaryEffects || []), { kind: 'goad', by: controllerId, expires: 'forever' }];
      }
      return;
    }
    case 'b203A-justice': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is gone.'); return; }
      const mv = manaValue(game, hit.card), ownerId = hit.card.ownerId || hit.player?.playerId, owner = playerOf(game, ownerId);
      if (!owner) return;
      notes.push(`${owner.displayName} shuffles ${nameOf(game, hit.card)} into their library.`);
      moveCard(game, hit.card.instanceId, 'library', { onEvent: emit });
      const lib = owner.deck.remainingLibrary;
      for (let i = lib.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [lib[i], lib[j]] = [lib[j], lib[i]]; }
      run([{ kind: 'request-special', special: 'discover', amount: mv }], ownerId);
      return;
    }
    case 'b203A-hex': {
      const ids = (me.deck.hand || []).map(x => x.instanceId);
      for (const id of ids) {
        exile(id);
        const h = locateCardInGame(game, id);
        if (h && h.zone === 'exile') h.card.playPermission = { playerId: controllerId, until: 'next-turn', grantedTurn: game.turnNumber, castOnly: false, free: false };
      }
      notes.push(`${me.displayName} exiles ${ids.length} card${ids.length === 1 ? '' : 's'} from their hand and may play them until the end of their next turn.`);
      if (ids.length) run([{ kind: 'draw', scope: 'you', amount: ids.length }]);
      return;
    }
    case 'b203A-counter-all': {
      const others = (game.stack || []).filter(x => (x.kind === 'spell' || x.kind === 'spell-copy') && !(x.card?.instanceId && x.card.instanceId === bindings.sourceId && x.kind === 'spell'));
      for (const x of others) run([{ kind: 'counter-spell', stackId: x.id }]);
      if (!others.length) notes.push('There is no other spell to counter.');
      return;
    }
    case 'b203A-cyber': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The creature is gone.'); return; }
      const card = hit.card, d = definitionFor(game, card);
      if (card.faceDownKind || card.realDefinitionId) { notes.push('It is already face down.'); }
      else if (/transform|modal_dfc|meld/i.test(String(d?.layout || ''))) { notes.push(`${d?.name || 'A double-faced card'} can't be turned face down.`); return; }
      else turnFaceDown(game, card);
      // "It's a 2/2 Cyberman artifact creature.": until it is turned face up again (transactions.js drops the effect then).
      card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', power: null, toughness: null, addTypes: ['Artifact'], subtypes: ['Cyberman'], keywords: [], colors: null, expires: null, typeOnly: true, subtypeOnly: true, b203A: true }];
      notes.push('It is turned face down: a 2/2 Cyberman artifact creature.');
      return;
    }
    case 'b203A-icon': {
      const src = locateCardInGame(game, bindings.sourceId), type = String(src?.card?.chosenCreatureType || '');
      if (!type) { notes.push('No creature type was chosen.'); return; }
      me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b203A-flash-next', type, expires: 'cleanup' }];
      notes.push(`${me.displayName}'s next ${type} spell this turn can be cast as though it had flash.`);
      return;
    }
  }
}
