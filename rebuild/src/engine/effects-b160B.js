// Phase 15 batch 50 (agent B): by-hand cards from the popularity list. All code here; shared files have only hook lines.
//  - Necrotic Wound: "Undergrowth — Target creature gets -X/-X …, where X is the number of creature cards in your graveyard. If that creature would die
//    this turn, exile it instead." (Undergrowth is an ability word: the rest reads as the ordinary pump)
//  - Crazed Firecat: "Flip a coin until you lose a flip. Put a +1/+1 counter on this creature for each flip you won."
//  - Consulate Crackdown: "exile all artifacts your opponents control until this enchantment leaves the battlefield" (untilLeavesExile, triggers.js)
//  - Kav Landseeker: "Create a Lander token. At the beginning of the end step on your next turn, sacrifice that token."
//  - Will Riker, First in the Field: "Reveal cards … until you reveal two land cards. Put those land cards onto the battlefield and the rest on the bottom
//    of your library in a random order. Sacrifice those lands at the beginning of your next end step."
//  - Tatsumasa, the Dragon's Fang: "Create a 5/5 … Dragon Spirit creature token with flying. Return Tatsumasa to the battlefield under its owner's control
//    when that token dies." (the token remembers it; triggers.js asks returnOnDeathB160B when a token dies)
//  - Bilbo, Unexpected Adventurer: "put up to one target nonland permanent card with mana value 3 or less from a graveyard onto the battlefield under its owner's control"
//  - Grim Reaper, Lethal Legionnaire: "you may pay {3}{B}. When you do, return target creature card from your graveyard to the battlefield tapped and attacking
//    with a finality counter on it."
//  - Sarkhan the Mad: "0: Reveal the top card of your library and put it into your hand. Sarkhan deals damage to himself equal to that card's mana value." and
//    "−2: Target creature's controller sacrifices it, then that player creates a 5/5 red Dragon creature token with flying."
//  - Skyship Weatherlight: "Choose a card at random that was exiled with Skyship Weatherlight. Put that card into its owner's hand."
//  - The Spot, Living Portal: "exile up to one target nonland permanent and up to one target nonland permanent card from a graveyard" (both optional)
//  - Mondo Gecko: "Until end of turn, Mondo Gecko becomes the color of your choice and gains hexproof from that color."
import { definitionFor, locateCardInGame, moveCard, exiledWith, applyEffects } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const escRx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const COLOR_NAME = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB160B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const nm = String(sourceName || '').trim();
  const short = nm.split(',')[0].trim();
  const SELF = `(?:this (?:creature|permanent|card|enchantment|artifact)|test card${nm ? `|${escRx(nm.toLowerCase())}` : ''}${short && short !== nm ? `|${escRx(short.toLowerCase())}` : ''})`;
  const sl = s.toLowerCase();
  const rx = src => new RegExp(src, 'i');

  // --- Necrotic Wound: the ability word changes nothing.
  if ((m = s.match(/^undergrowth [—-] (target creature gets -x\/-x until end of turn, where x is the number of creature cards in your graveyard\. if that creature would die this turn, exile it instead\.?)$/i))) {
    const r = compileFn(m[1], { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'pump' || !r.effects[1].exileIfDies || r.requirements.length !== 1) return null;
    return done(r.effects, r.requirements);
  }

  // --- Crazed Firecat
  if (rx(`^flip a coin until you lose a flip\\. put a \\+1/\\+1 counter on ${SELF} for each flip you won\\.?$`).test(sl))
    return done([{ kind: 'flip-coin', untilLose: true }, { kind: 'b160B-flip-counters', counter: '+1/+1' }]);

  // --- Consulate Crackdown
  if (/^exile all artifacts your opponents control until this (?:enchantment|permanent|artifact|creature) leaves the battlefield\.?$/i.test(s))
    return done([{ kind: 'b160B-exile-opp-until', type: 'artifact' }]);

  // --- Kav Landseeker: "that token" is the one just created.
  if ((m = s.match(/^(create an? [^.]+? token[^.]*?)\. at the beginning of the end step on your next turn, sacrifice that token\.?$/i)) && !/\b(?:two|three|x|that many|each|for each)\b/i.test(m[1])) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].amount !== 1 || r.requirements.length) return null;
    return done([r.effects[0], { kind: 'b160B-delay-sac', from: 'created', when: { event: 'end-step', whose: 'owner' } }]);
  }

  // --- Will Riker: sacrifice exactly the lands that were put onto the battlefield.
  if ((m = s.match(/^(reveal cards from the top of your library until you reveal two land cards\. put those land cards onto the battlefield and the rest on the bottom of your library in a random order)\. sacrifice those lands at the beginning of your next end step\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'b128A-reveal-until' || e.count !== 2 || e.filter !== 'land' || e.dest?.to !== 'battlefield' || e.dest.tapped || e.rest !== 'bottom') return null;
    return done([e, { kind: 'b160B-delay-sac', from: 'moved', when: { event: 'end-step', whose: 'owner', sameTurn: true } }]);
  }

  // --- Tatsumasa
  if ((m = s.match(rx(`^(create an? 5/5 blue dragon spirit creature token with flying)\\. return ${SELF} to the battlefield under its owner'?s control when that token dies\\.?$`)))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].amount !== 1 || r.requirements.length) return null;
    return done([r.effects[0], { kind: 'b160B-return-on-death' }]);
  }

  // --- Bilbo: not an Aura (an Aura put onto the battlefield needs something to enchant; those picks are not offered).
  if ((m = s.match(/^put up to one target nonland permanent card with mana value (\d+) or less from a graveyard onto the battlefield under its owner'?s control\.?$/i)))
    return done([{ kind: 'b160B-gy-to-bf-owner', bind: 'grave0' }],
      [{ kind: 'graveyard-target', bind: 'grave0', optional: true, scope: `target nonaura nonland permanent card with mana value ${m[1]} or less`, label: `up to one target nonland permanent card with mana value ${m[1]} or less in a graveyard (not an Aura)` }]);

  // --- Grim Reaper: the finality counter goes on the card that came back.
  if ((m = s.match(/^you may pay (\{[^}]+\}(?:\{[^}]+\})*)\. when you do, return target creature card from your graveyard to the battlefield tapped and attacking with a finality counter on it\.?$/i))) {
    const r = compileFn(`You may pay ${m[1]}. When you do, return target creature card from your graveyard to the battlefield tapped and attacking.`, { sourceName });
    const [pay, ret] = r?.effects || [];
    if (!ok(r) || r.effects.length !== 2 || pay.kind !== 'may-pay' || pay.skip !== 1 || ret.kind !== 'return-from-graveyard' || !ret.attacking || r.requirements.length !== 1) return null;
    return done([{ ...pay, skip: 2 }, ret, { kind: 'counter', bind: ret.bind, counter: 'finality', amount: 1 }], r.requirements);
  }

  // --- Mondo Gecko
  if ((m = s.match(rx(`^until end of turn, ${SELF} becomes the colou?r of your choice and gains hexproof from that colou?r\\.?$`)))) {
    const r = compileFn('Until end of turn, this creature becomes the color of your choice.', { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'b101-set-color' || e.bind !== 'sourceId' || r.requirements.length !== 1 || r.requirements[0].kind !== 'color') return null;
    return done([e, { kind: 'b160B-hexproof-from-chosen', bind: 'sourceId', colorBind: e.colorBind }], r.requirements);
  }

  // --- Sarkhan the Mad, 0
  if (rx(`^reveal the top card of your library and put it into your hand\\. ${SELF} deals damage to (?:himself|herself|itself) equal to that card'?s mana value\\.?$`).test(sl))
    return done([{ kind: 'b160B-reveal-top-self-damage' }]);

  // --- Sarkhan the Mad, -2: the creature's controller sacrifices it, then THAT player makes the token.
  if ((m = s.match(/^target creature'?s controller sacrifices it, then that player creates (an? [^.,]+? token[^.,]*)\.?$/i)) && !/\b(?:two|three|x|that many|each|for each|where)\b/i.test(m[1])) {
    const r = compileFn(`Create ${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].amount !== 1 || r.requirements.length || r.effects[0].forPlayerBind) return null;
    return done([{ kind: 'b160B-sac-target-then-token', bind: 'target0', token: r.effects[0] }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);
  }

  // --- Skyship Weatherlight
  if (rx(`^choose a card at random that was exiled with ${SELF}\\. put that card into its owner'?s hand\\.?$`).test(sl))
    return done([{ kind: 'b160B-random-linked-to-hand' }]);

  // --- The Spot: two optional targets (a permanent, and a card in a graveyard); the cards are "exiled with" The Spot (linked exile).
  if (/^exile up to one target nonland permanent and up to one target nonland permanent card from a graveyard\.?$/i.test(s)) {
    const a = compileFn('Exile up to one target nonland permanent.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'exile' || !a.effects[0].optionalTarget || a.requirements.length !== 1 || !a.requirements[0].optional) return null;
    return done([a.effects[0], { kind: 'move-zone', bind: 'grave1', to: 'exile', fromZone: 'graveyard' }],
      [a.requirements[0], { kind: 'graveyard-target', bind: 'grave1', optional: true, scope: 'target nonland permanent card', label: 'up to one target nonland permanent card in a graveyard' }]);
  }
  return null;
}

/** Effects of this module. Returns true when handled. */
export function applyB160B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const nameOf = id => definitionFor(game, locateCardInGame(game, id)?.card)?.name || 'A card';
  switch (effect.kind) {
    case 'b160B-flip-counters': {
      const n = Number(bindings.flipsWon || 0);
      if (n > 0) applyFx([{ kind: 'counter', bind: 'sourceId', counter: effect.counter, amount: n }]);
      else notes.push('No flips were won, so no counters are added.');
      return true;
    }
    case 'b160B-exile-opp-until': {
      const src = locateCardInGame(game, bindings.sourceId);
      if (!src || src.zone !== 'battlefield') { notes.push('This permanent already left the battlefield, so nothing is exiled.'); return true; }
      const ids = [];
      for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
        const d = definitionFor(game, c), front = String(d?.typeLine || '').split('—')[0];
        if ((c.controllerId || p.playerId) === controllerId || c.instanceId === bindings.sourceId) continue;
        if (new RegExp(`\\b${effect.type}\\b`, 'i').test(front)) ids.push(c.instanceId);
      }
      for (const id of ids) {
        moveCard(game, id, 'exile', { onEvent: emit });
        src.card.untilLeavesExile = [...(src.card.untilLeavesExile || []), id];
      }
      notes.push(`${ids.length} ${effect.type}${ids.length === 1 ? ' is' : 's are'} exiled until this leaves the battlefield.`);
      return true;
    }
    case 'b160B-delay-sac': {
      const ids = (effect.from === 'created' ? bindings.lastCreated : bindings.lastMoved) || [];
      if (!ids.length) { notes.push('There is nothing to sacrifice later.'); return true; }
      applyFx([{ kind: 'delay', when: effect.when, effects: [{ kind: 'sacrifice-ids', ids: [...ids] }], requirements: [] }]);
      return true;
    }
    case 'b160B-return-on-death': {
      const tok = locateCardInGame(game, (bindings.lastCreated || [])[0]);
      const me = locateCardInGame(game, bindings.sourceId);
      if (!tok || tok.zone !== 'battlefield') return true;
      if (me?.zone !== 'exile') { notes.push('The source is not in exile, so nothing will come back.'); return true; }
      tok.card.b160BReturn = [...(tok.card.b160BReturn || []), bindings.sourceId];
      notes.push(`${nameOf(bindings.sourceId)} will return when that token dies.`);
      return true;
    }
    case 'b160B-gy-to-bf-owner': {
      const id = bindings[effect.bind];
      if (!id || typeof id !== 'string') { notes.push('No card was chosen.'); return true; }
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'graveyard') { notes.push('That card is no longer in a graveyard.'); return true; }
      const ownerId = hit.card.ownerId || hit.player?.playerId || controllerId;
      const n = nameOf(id);
      moveCard(game, id, 'battlefield', { controllerId: ownerId, tapped: false, onEvent: emit });
      bindings.lastMoved = [id];
      notes.push(`${n} is put onto the battlefield under its owner's control.`);
      return true;
    }
    case 'b160B-hexproof-from-chosen': {
      const col = bindings[effect.colorBind];
      if (!COLOR_NAME[col]) return true;
      applyFx([{ kind: 'grant-keyword', bind: effect.bind, keyword: `hexproof from ${COLOR_NAME[col]}`, enabled: true, expires: 'cleanup' }]);
      return true;
    }
    case 'b160B-reveal-top-self-damage': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const card = (me?.deck?.remainingLibrary || [])[0];
      if (!card) { notes.push('The library is empty: nothing is revealed.'); return true; }
      const d = definitionFor(game, card), mv = Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0));
      moveCard(game, card.instanceId, 'hand', { onEvent: emit });
      notes.push(`${d?.name || 'The top card'} is revealed and put into ${me.displayName}'s hand.`);
      if (mv > 0) applyFx([{ kind: 'damage', bind: 'sourceId', amount: mv }]);
      return true;
    }
    case 'b160B-sac-target-then-token': {
      const id = bindings[effect.bind], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      const who = hit.card.controllerId || hit.player?.playerId;
      const n = nameOf(id);
      moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      notes.push(`${n} is sacrificed.`);
      applyEffects(game, who, [{ ...effect.token }], { sourceId: bindings.sourceId });
      return true;
    }
    case 'b160B-random-linked-to-hand': {
      const cards = exiledWith(game, bindings.sourceId);
      if (!cards.length) { notes.push('Nothing is exiled with this permanent.'); return true; }
      const pick = cards[Math.floor(Math.random() * cards.length)];
      const n = nameOf(pick.instanceId);
      moveCard(game, pick.instanceId, 'hand', { onEvent: emit });
      bindings.lastMoved = [pick.instanceId];
      notes.push(`${n} is chosen at random and put into its owner's hand.`);
      return true;
    }
    default: return false;
  }
}

/** triggers.js, when a creature token dies: "Return Tatsumasa to the battlefield under its owner's control when that token dies." */
export function returnOnDeathB160B(game, event, emit) {
  if (event?.type !== 'dies' || !event.last?.b160BReturn?.length) return;
  for (const id of event.last.b160BReturn) {
    const owner = (game.players || []).find(p => (p.deck?.exile || []).some(c => c.instanceId === id));
    if (owner) moveCard(game, id, 'battlefield', { controllerId: owner.playerId, onEvent: emit });
  }
}
