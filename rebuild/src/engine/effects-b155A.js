// Phase 15 batch 45 (agent A, second pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Tainted Indulgence: "Draw two cards. Then discard a card unless there are five or more mana values among cards in your graveyard."
//  - Dream Cache: "Draw three cards, then put two cards from your hand both on top of your library or both on the bottom of your library."
//  - Fishing Gear: "Exile the top card of that player's library. If it's a permanent card, you may put it onto the battlefield under your control. If you don't, create a 1/1 blue Fish creature token."
//  - Fisher's Talent: "Look at the top card of your library. You may reveal it if it's a land card. Create a 1/1 blue Fish creature token if you revealed it this way. Then draw a card."
//  - Squee's Revenge: "Choose a number. Flip a coin that many times or until you lose a flip, whichever comes first. If you win all the flips, draw two cards for each flip."
//  - Azog, Moria's Ruin: "Destroy up to one other target creature. Its controller amasses Goblins X, where X is that creature's power. If you controlled that creature, draw a card."
//  - Sin, Spira's Punishment: "Exile a permanent card from your graveyard at random, then create a tapped token that's a copy of that card. If the exiled card is a land card, repeat this process."
//  - Convert to Slime / Urgent Necropsy: "Destroy up to one target artifact, up to one target creature, and up to one target enchantment" is N separate optional targets
//    (read as one target before). The same list of graveyard returns (Reconstruct History, Rise from the Wreck) goes back to by hand: "up to one" can't be declined there.
import { definitionFor, locateCardInGame, moveCard, applyEffects } from './effects.js';
import { effectivePower } from './combat.js';
import { lifeGainedB116A } from './effects-b116A.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => { const x = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'"); return x.charAt(0).toUpperCase() + x.slice(1); };
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const typeOf = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('—')[0];
const isPermanentCard = (game, c) => !/\b(?:Instant|Sorcery)\b/.test(typeOf(game, c));
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);

const MULTI_UP_TO = /\bup to one target [^.,;]+?, (?:and )?up to one target /i;
const SIMPLE_TYPES = ['artifact', 'creature', 'enchantment', 'land', 'planeswalker', 'instant', 'sorcery'];
/** "Destroy up to one target A, up to one target B, and up to one target C." becomes one sentence per target (each gets its own optional target).
 *  Only simple, distinct card/permanent types; anything else is left for the guard in wholeB155A. */
export function rewriteB155A(text) {
  const t = String(text || '');
  if (!MULTI_UP_TO.test(t)) return text;
  return t.replace(/\b(Destroy) (up to one target [^.]+?)(?: (from your graveyard to (?:your hand|the battlefield)))?\.(?=\s|$)/g, (all, verb, list, tail) => {
    if (!MULTI_UP_TO.test(all)) return all;
    if (tail) return all;   // graveyard returns: "up to one" can't be declined in the graveyard question (requirements.js), so those lists stay by hand
    const parts = list.split(/,\s*(?:and\s+)?|\s+and\s+/).map(x => x.trim()).filter(Boolean);
    const types = parts.map(x => (x.match(/^up to one target ([a-z]+?)(?: cards?)?$/i) || [])[1]?.toLowerCase());
    if (parts.length < 2 || types.some(x => !SIMPLE_TYPES.includes(x)) || new Set(types).size !== types.length) return all;
    if (verb === 'Destroy' && parts.some(x => /\bcards?$/i.test(x))) return all;
    return parts.map(x => `${verb} ${x}${tail ? ' ' + tail : ''}.`).join(' ');
  });
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB155A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // --- Convert to Slime: three optional destroys, then (delirium) an Ooze as big as the total mana value of what was destroyed
  if (/^Destroy up to one target artifact\. Destroy up to one target creature\. Destroy up to one target enchantment\. Delirium — Then if there are four or more card types among cards in your graveyard, create an X\/X green Ooze creature token, where X is the total mana value of permanents destroyed this way\.?$/i.test(s)) {
    const parts = ['artifact', 'creature', 'enchantment'].map(w => compileFn(`Destroy up to one target ${w}.`, { sourceName }));
    const dg = compileFn('If there are four or more card types among cards in your graveyard, draw a card.', { sourceName });
    const oz = compileFn('Create a 1/1 green Ooze creature token.', { sourceName });
    if (!parts.every(p => ok(p) && p.effects.length === 1 && p.effects[0].kind === 'destroy' && p.requirements.length === 1 && p.requirements[0].bind === p.effects[0].bind) || !ok(dg) || dg.effects[0].kind !== 'condition' || !ok(oz) || oz.effects[0].kind !== 'create-token') return null;
    const binds = parts.map((p, i) => `b155Aslime${i}`);
    return done([{ kind: 'b155A-snap-mv', binds, as: '__b155Amv' },
      ...parts.map((p, i) => ({ ...p.effects[0], bind: binds[i] })),
      { ...dg.effects[0], skip: 1 }, { kind: 'b155A-ooze', as: '__b155Amv', token: oz.effects[0] }],
    parts.map((p, i) => ({ ...p.requirements[0], bind: binds[i] })));
  }

  // --- a list of "up to one target" parts that rewriteB155A could not split stays by hand (it used to read as ONE target)
  if (MULTI_UP_TO.test(s) && /^(?:Destroy|Return|Exile|Tap|Untap) /i.test(s)) return { effects: [], requirements: [], unsupported: [s], supported: false };

  // --- Tainted Indulgence: the discard happens only while the graveyard has fewer than N different mana values
  if ((m = s.match(/^(Draw (?:a|one|two|three) cards?)\.? Then discard a card unless there are (one|two|three|four|five|six|seven|eight|nine|ten) or more mana values among cards in your graveyard\.?$/i))) {
    const a = compileFn(`${m[1]}, then discard a card.`, { sourceName });
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'draw' || a.effects[1].kind !== 'discard' || a.requirements.length !== 1 || a.requirements[0].kind !== 'discard-cards') return null;
    return done([a.effects[0], { kind: 'condition', test: 'b155A-gy-mv-lt', n: NUM[m[2].toLowerCase()], skip: 1 }, a.effects[1]], a.requirements);
  }

  // --- Dream Cache: pick two cards (the Brainstorm question), then ask top or bottom
  if ((m = s.match(/^Draw (a|one|two|three|four) cards?, then put two cards from your hand both on top of your library or both on the bottom of your library\.?$/i))) {
    const a = compileFn(`Draw ${m[1]} cards, then put two cards from your hand on top of your library in any order.`, { sourceName });
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'draw' || a.effects[1].kind !== 'hand-to-top' || a.requirements.length !== 1 || a.requirements[0].kind !== 'brainstorm' || a.requirements[0].put !== 2) return null;
    return done([a.effects[0], { kind: 'b155A-hand-to-library', bind: a.effects[1].bind, topBind: 'b155Atop' }],
      [a.requirements[0], { kind: 'yes-no', bind: 'b155Atop', label: 'Put both cards on top of your library? (No: both on the bottom)' }]);
  }

  // --- Fishing Gear: exile the damaged player's top card; a permanent may come to me, otherwise (or if I decline) a Fish
  if ((m = s.match(/^Exile the top card of that player's library\. If it's a permanent card, you may put it onto the battlefield under your control\. If you don't, (create a 1\/1 blue Fish creature token)\.?$/i))) {
    const t = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(t) || t.effects.length !== 1 || t.effects[0].kind !== 'create-token' || t.requirements.length) return null;
    return done([{ kind: 'b155A-exile-top-steal', bind: 'b155Aput', token: t.effects[0] }],
      [{ kind: 'yes-no', bind: 'b155Aput', label: "If it's a permanent card, put it onto the battlefield under your control? (If not, you get a Fish.)" }]);
  }

  // --- Fisher's Talent: look at my top card; reveal a land for a token; then draw
  if ((m = s.match(/^Look at the top card of your library\. You may reveal it if it's a land card\. (Create a 1\/1 blue Fish creature token) if you revealed it this way\. Then draw a card\.?$/i))) {
    const t = compileFn(`${m[1]}.`, { sourceName });
    const d = compileFn('Draw a card.', { sourceName });
    if (!ok(t) || !ok(d) || t.effects.length !== 1 || t.effects[0].kind !== 'create-token' || t.requirements.length || d.effects.length !== 1 || d.effects[0].kind !== 'draw') return null;
    return done([{ kind: 'b155A-reveal-land-token', bind: 'b155Arev', token: t.effects[0] }, d.effects[0]],
      [{ kind: 'yes-no', bind: 'b155Arev', label: "Reveal the top card of your library if it's a land card? (You get a Fish if you do.)" }]);
  }

  // --- Enlightened Confidant: surveil 1, and the card put into the graveyard comes to my hand if its mana value is at most the life I gained this turn
  if ((m = s.match(/^(If you gained life this turn, )?surveil 1\. If you put a card with mana value less than or equal to the amount of life you gained this turn into your graveyard this way, put that card into your hand\.?$/i))) {
    const a = compileFn(`${m[1] || ''}${m[1] ? 'surveil' : 'Surveil'} 1.`, { sourceName });
    const sv = a?.effects?.[a.effects.length - 1], cond = m[1] ? a?.effects?.[0] : null;
    if (!ok(a) || a.effects.length !== (m[1] ? 2 : 1) || sv.kind !== 'surveil' || !sv.bind || a.requirements.length !== 1 || a.requirements[0].kind !== 'surveil') return null;
    if (m[1] && (cond.kind !== 'condition' || cond.skip !== 1)) return null;
    return done([...(m[1] ? [{ ...cond, skip: 2 }] : []), sv, { kind: 'b155A-surveil-take', bind: sv.bind }], a.requirements);
  }

  // --- Celeborn the Wise: "Whenever you scry, SELF gets +1/+1 until end of turn for each card looked at while scrying this way."
  if (/^(?:This creature|SELFNAME|[A-Z][A-Za-z',-]*(?: [A-Za-z',-]+){0,4}) gets \+1\/\+1 until end of turn for each card looked at while scrying this way\.?$/i.test(s)) {
    const a = compileFn('This creature gets +1/+1 until end of turn for each card in your hand.', { sourceName });
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'set-x' || a.effects[1].kind !== 'pump' || a.effects[1].bind !== 'sourceId' || a.requirements.length) return null;
    return done([{ ...a.effects[0], amount: { kind: 'b155A-looked' } }, a.effects[1]]);
  }

  // --- Jason Bright: the power it had when it died (last known) against its printed (base) power
  if (/^If its power was different from its base power, draw a card\.?$/i.test(s)) {
    const d = compileFn('Draw a card.', { sourceName });
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'draw' || d.requirements.length) return null;
    return done([{ kind: 'condition', test: 'b155A-power-differs', skip: 1 }, d.effects[0]]);
  }

  // --- Tom, Bert, and William: "When they die, if they were a creature, return them to the battlefield. They're an artifact." (no longer a creature)
  if (/^If (?:they|it) (?:were|was) a creature, return (?:them|it) to the battlefield\. (?:They'?re|It'?s) an artifact\.?$/i.test(s)) {
    return done([{ kind: 'condition', test: 'b155A-was-creature', skip: 2 }, { kind: 'return-from-graveyard', bind: 'eventCard', to: 'battlefield', tapped: false }, { kind: 'b155A-become-artifact', bind: 'eventCard' }]);
  }

  // --- Cecil, Dark Knight: "You lose that much life. Then if your life total is at most half your starting life total, untap Cecil and transform it."
  if ((m = s.match(/^(.+?\.) Then if your life total is less than or equal to half your starting life total, untap (this creature|[A-Z][A-Za-z']*) and transform it\.?$/))) {
    if (m[2] !== 'this creature' && !String(sourceName).toLowerCase().startsWith(m[2].toLowerCase())) return null;
    const a = compileFn(m[1], { sourceName });
    const b = compileFn('Untap this creature and transform it.', { sourceName });
    if (!ok(a) || a.unsupported.length || !ok(b) || b.effects.length !== 2 || b.effects[0].kind !== 'untap' || b.effects[1].kind !== 'transform' || b.requirements.length || a.effects.some(e => e.kind === 'condition' && e.skip > 0)) return null;
    return done([...a.effects, { kind: 'condition', test: 'b155A-life-half-start', skip: 2 }, ...b.effects], a.requirements);
  }

  // --- Ethereal Valkyrie: draw, then exile a card from my hand face down; it becomes foretold, with a foretell cost of its mana cost reduced by {2}
  if (/^Draw a card, then exile a card from your hand face down\. It becomes foretold\. Its foretell cost is its mana cost reduced by \{2\}\.?$/i.test(s)) {
    const d = compileFn('Draw a card.', { sourceName });
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'draw') return null;
    return done([d.effects[0], { kind: 'b155A-foretell-hand', bind: 'b155Afor', reduce: 2 }], [{ kind: 'hand-card', bind: 'b155Afor', filter: '', plusDraw: 1, label: 'a card to exile face down (it becomes foretold)' }]);
  }

  // --- Scholar of the Lost Trove: free cast from the graveyard; only an instant or sorcery is exiled instead of going to the graveyard (an artifact stays a permanent)
  if (/^(?:You may )?cast target instant, sorcery, or artifact card from your graveyard without paying its mana cost\. If an instant or sorcery spell cast this way would be put into your graveyard, exile it instead\.?$/i.test(s)) {
    const a = compileFn('You may cast target instant, sorcery, or artifact card from your graveyard without paying its mana cost.', { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'cast-from-graveyard' || !e.free || e.exileInstead || a.requirements.length !== 1 || a.requirements[0].kind !== 'graveyard-multi' || a.requirements[0].bind !== e.bind) return null;
    return done([{ kind: 'b155A-cast-gy-exile-spells', inner: e }], a.requirements);
  }

  // --- Squee's Revenge
  if (/^Choose a number\. Flip a coin that many times or until you lose a flip, whichever comes first\. If you win all the flips, draw two cards for each flip\.?$/i.test(s)) {
    return done([{ kind: 'b155A-flip-draw', bind: 'b155Anum' }], [{ kind: 'number', bind: 'b155Anum', min: 0, max: 20, label: 'Choose a number (coin flips)' }]);
  }

  // --- Azog, Moria's Ruin: what the creature was (power, controller) is read before it is destroyed
  if ((m = s.match(/^Destroy up to one other target creature\. Its controller amasses Goblins X, where X is that creature'?s power\. If you controlled that creature, draw a card\.?$/i))) {
    const a = compileFn('Destroy up to one other target creature.', { sourceName });
    const d = compileFn('Draw a card.', { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || !ok(d) || a.effects.length !== 1 || e.kind !== 'destroy' || !e.bind || a.requirements.length !== 1 || a.requirements[0].bind !== e.bind || d.effects.length !== 1 || d.effects[0].kind !== 'draw') return null;
    return done([{ kind: 'b155A-snap', bind: e.bind, as: '__b155Asnap' }, e, { kind: 'b155A-amass-snap', as: '__b155Asnap', type: 'Goblins' }, { kind: 'condition', test: 'b155A-snap-mine', as: '__b155Asnap', skip: 1 }, d.effects[0]], a.requirements);
  }

  // --- Sin, Spira's Punishment
  if (/^Exile a permanent card from your graveyard at random, then create a tapped token that'?s a copy of that card\. If the exiled card is a land card, repeat this process\.?$/i.test(s)) {
    return done([{ kind: 'b155A-sin' }]);
  }
  return null;
}

/** Conditions. Returns true/false, or undefined when the test is not ours. */
export function conditionHoldsB155A(game, controllerId, effect, bindings) {
  if (effect.test === 'b155A-gy-mv-lt') {
    const me = playerOf(game, controllerId);
    const mvs = new Set((me?.deck?.graveyard || []).map(c => Math.max(0, Number(definitionFor(game, c)?.manaValue ?? definitionFor(game, c)?.cmc ?? 0))));
    return mvs.size < effect.n;   // true: fewer than N different mana values, so the discard happens
  }
  if (effect.test === 'b155A-power-differs') {
    // last known power (counters, pumps and all) against the printed power; a "*" power can't be compared, so it never counts as different
    const last = bindings.eventLast?.power;
    const hit = bindings.eventCard && locateCardInGame(game, bindings.eventCard);
    const base = hit ? Number(definitionFor(game, hit.card)?.power) : NaN;
    return last != null && Number.isFinite(Number(last)) && Number.isFinite(base) && Number(last) !== base;
  }
  if (effect.test === 'b155A-life-half-start') {
    const me = playerOf(game, controllerId);
    const start = Number(game.rules?.startingLife || me?.startingLife || 40);
    return !!me && Number(me.life) <= start / 2;
  }
  if (effect.test === 'b155A-was-creature') return bindings.eventLast?.power != null;   // the dies event keeps the last-known power only for a creature
  if (effect.test === 'b155A-snap-mine') return !!bindings[effect.as] && bindings[effect.as].controllerId === controllerId;
  return undefined;
}

/** Amounts. */
export function amountB155A(game, controllerId, amount, bindings = {}) {
  if (amount.kind === 'b155A-looked') return Math.max(0, Number(bindings.eventLooked ?? bindings.eventAmount ?? 0));   // the cards a scry really looked at
  return 0;
}

/** Effects. Returns true when handled. */
export function applyB155A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b155A-')) return false;
  const me = playerOf(game, controllerId);
  if (k === 'b155A-hand-to-library') {
    const ids = [...(bindings[effect.bind]?.top || [])];
    const onTop = !!bindings[effect.topBind];
    let n = 0;
    if (onTop) {
      for (const id of ids.slice().reverse()) {
        const i = me.deck.hand.findIndex(c => c.instanceId === id);
        if (i < 0) continue;
        const [card] = me.deck.hand.splice(i, 1);
        card.zone = 'library';
        me.deck.remainingLibrary.unshift(card);
        n++;
      }
    } else {
      for (const id of ids) {
        if (!me.deck.hand.some(c => c.instanceId === id)) continue;
        moveCard(game, id, 'library', { position: 'bottom', onEvent: emit });
        n++;
      }
    }
    notes.push(`${me.displayName} puts ${n} card${n === 1 ? '' : 's'} from their hand on the ${onTop ? 'top' : 'bottom'} of their library.`);
    return true;
  }
  if (k === 'b155A-exile-top-steal') {
    const p = playerOf(game, bindings.eventPlayer);
    const card = p && !p.eliminated ? (p.deck?.remainingLibrary || [])[0] : null;
    let took = false;
    if (card) {
      const id = card.instanceId, perm = isPermanentCard(game, card);
      moveCard(game, id, 'exile', { onEvent: emit });
      notes.push(`${definitionFor(game, card)?.name || 'A card'} is exiled from the top of ${p.displayName}'s library.`);
      if (perm && bindings[effect.bind]) {
        moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
        took = true;
        notes.push(`${me.displayName} puts it onto the battlefield under their control.`);
      }
    } else notes.push('There is no card to exile.');
    if (!took) applyFx([effect.token]);
    return true;
  }
  if (k === 'b155A-reveal-land-token') {
    const card = (me?.deck?.remainingLibrary || [])[0];
    const land = card && /\bLand\b/.test(typeOf(game, card));
    if (land && bindings[effect.bind]) { notes.push(`${me.displayName} reveals ${definitionFor(game, card)?.name || 'a land card'}.`); applyFx([effect.token]); }
    else notes.push(card ? 'The top card is not revealed.' : 'There is no top card.');
    return true;
  }
  if (k === 'b155A-flip-draw') {
    const n = Math.max(0, Math.floor(Number(bindings[effect.bind]) || 0));
    let flips = 0, lost = false;
    while (flips < n && !lost) {
      const won = Math.random() < 0.5;
      flips++;
      bindings.coinWon = won;
      emit({ type: 'coin-flipped', playerId: controllerId, controllerId, won });
      if (!won) lost = true;
    }
    notes.push(`${me.displayName} chose ${n} and flipped ${flips} coin${flips === 1 ? '' : 's'}${lost ? ' and lost a flip' : ''}.`);
    if (!lost && n > 0) applyFx([{ kind: 'draw', scope: 'you', amount: 2 * n }]);
    return true;
  }
  if (k === 'b155A-snap') {
    const id = [].concat(bindings[effect.bind] || [])[0];
    const hit = typeof id === 'string' && locateCardInGame(game, id);
    bindings[effect.as] = hit && hit.zone === 'battlefield' ? { power: Math.max(0, Number(effectivePower(hit.card, definitionFor(game, hit.card), game)) || 0), controllerId: hit.card.controllerId || hit.player.playerId } : null;
    return true;
  }
  if (k === 'b155A-amass-snap') {
    const snap = bindings[effect.as];
    if (!snap) { notes.push('No creature was chosen.'); return true; }
    applyEffects(game, snap.controllerId, [{ kind: 'amass', type: effect.type, amount: snap.power }], {});
    return true;
  }
  if (k === 'b155A-surveil-take') {
    const gained = Math.max(0, Number(lifeGainedB116A(game, controllerId) || 0));
    let n = 0;
    for (const id of [].concat(bindings[effect.bind]?.graveyard || [])) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'graveyard') continue;
      const d = definitionFor(game, hit.card), mv = Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0));
      if (mv > gained) continue;
      moveCard(game, id, 'hand', { onEvent: emit });
      notes.push(`${d?.name || 'The card'} (mana value ${mv}) goes to ${me.displayName}'s hand (life gained this turn: ${gained}).`);
      n++;
    }
    if (!n) notes.push('No card goes to the hand.');
    return true;
  }
  if (k === 'b155A-foretell-hand') {
    const id = bindings[effect.bind];
    const hit = id && locateCardInGame(game, id);
    if (!id) {
      if (me.deck.hand.length) throw new Error('Choose a card from your hand to exile face down.');
      notes.push('There is no card in your hand to exile.');
      return true;
    }
    if (!hit || hit.zone !== 'hand' || !me.deck.hand.some(c => c.instanceId === id)) throw new Error('The chosen card is no longer in your hand.');
    const d = definitionFor(game, hit.card);
    const cost = String(d?.manaCost || '');
    // "its mana cost reduced by {2}": only the generic part shrinks (never below 0); coloured, hybrid and X symbols stay
    const g = cost.match(/\{(\d+)\}/);
    const left = g ? Math.max(0, Number(g[1]) - Number(effect.reduce || 0)) : 0;
    const reduced = g ? cost.replace(g[0], left > 0 ? `{${left}}` : '') : cost;
    const card = hit.card;
    me.deck.hand.splice(me.deck.hand.indexOf(card), 1);
    card.zone = 'exile';
    card.foretold = true;
    card.foretoldTurn = game.turnNumber;   // a later turn is needed to cast it
    card.foretellCost = reduced;
    me.deck.exile.push(card);
    notes.push(`${me.displayName} exiles a card from their hand face down; it becomes foretold (foretell cost ${reduced || '{0}'}).`);
    return true;
  }
  if (k === 'b155A-cast-gy-exile-spells') {
    const id = [].concat(bindings[effect.inner.bind] || [])[0];
    const hit = id && locateCardInGame(game, id);
    const isSpell = hit && hit.zone === 'graveyard' && /\b(?:Instant|Sorcery)\b/.test(typeOf(game, hit.card));
    applyFx([isSpell ? { ...effect.inner, exileInstead: true } : effect.inner]);
    return true;
  }
  if (k === 'b155A-become-artifact') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('It did not return, so it does not become an artifact.'); return true; }
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', removeTypes: ['Creature'], addTypes: ['Artifact'], subtypes: [], keywords: [], expires: null }];
    notes.push(`${definitionFor(game, hit.card)?.name || 'It'} is an artifact, not a creature.`);
    return true;
  }
  if (k === 'b155A-snap-mv') {
    const seen = [];
    for (const b of effect.binds) {
      const id = [].concat(bindings[b] || [])[0];
      const hit = typeof id === 'string' && locateCardInGame(game, id);
      if (hit && hit.zone === 'battlefield') { const d = definitionFor(game, hit.card); seen.push({ id, mv: Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0)) }); }
    }
    bindings[effect.as] = seen;
    return true;
  }
  if (k === 'b155A-ooze') {
    // only what really left the battlefield counts as destroyed (an indestructible or regenerated permanent stays)
    const x = (bindings[effect.as] || []).filter(r => locateCardInGame(game, r.id)?.zone !== 'battlefield').reduce((n, r) => n + r.mv, 0);
    notes.push(`X is ${x} (total mana value of the permanents destroyed this way).`);
    applyFx([{ ...effect.token, name: 'Ooze', power: x, toughness: x }]);
    return true;
  }
  if (k === 'b155A-sin') {
    for (let guard = 0; guard < 60 && me; guard++) {
      const pool = (me.deck.graveyard || []).filter(c => isPermanentCard(game, c));
      if (!pool.length) { notes.push('There is no permanent card in the graveyard.'); break; }
      const card = pool[Math.floor(Math.random() * pool.length)];
      const land = /\bLand\b/.test(typeOf(game, card));
      moveCard(game, card.instanceId, 'exile', { onEvent: emit });
      notes.push(`${definitionFor(game, card)?.name || 'A card'} is exiled from the graveyard at random.`);
      bindings.__b155Asin = card.instanceId;
      applyFx([{ kind: 'copy-of', bind: '__b155Asin', amount: 1, tapped: true }]);
      if (!land) break;
    }
    return true;
  }
  return false;
}
