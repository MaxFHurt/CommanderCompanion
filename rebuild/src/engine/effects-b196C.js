// Card rules batch 86 (agent C): popular cards still by hand. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const norm = t => String(t || '').trim().replace(/\s*\((?![^()]*\bit's an artifact)[^()]*\)/g, '').replace(/\s+/g, ' ').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\.$/, '');
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const subsOf = d => String(d?.typeLine || '').split('\u2014')[1] || '';

/** Whole-wording reader. */
export function wholeB196C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!s || !compileFn) return null;
  const c = t => compileFn(t, { sourceName });
  const low = s.toLowerCase();

  // Veteran Ice Climber: "up to one target player" may be declined
  if (low === "up to one target player mills cards equal to this creature's power" || low === "up to one target player mills cards equal to its power")
    return done([{ kind: 'b196C-mill-power', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target player', label: 'target player', optional: true }]);

  // Restoration Specialist
  if (low === 'return up to one target artifact card and up to one target enchantment card from your graveyard to your hand')
    return done([{ kind: 'return-from-graveyard', bind: 'grave0', to: 'hand' }, { kind: 'return-from-graveyard', bind: 'grave1', to: 'hand' }], [
      { kind: 'graveyard-target', bind: 'grave0', scope: 'target artifact card in your graveyard', label: 'target artifact card in your graveyard', optional: true },
      { kind: 'graveyard-target', bind: 'grave1', scope: 'target enchantment card in your graveyard', label: 'target enchantment card in your graveyard', optional: true, excludeBind: 'grave0' }]);

  // Illicit Masquerade: the dying creature is exiled, then up to one OTHER creature card returns
  if (low === 'exile it. return up to one other target creature card from your graveyard to the battlefield')
    return done([{ kind: 'exile', bind: 'eventCard' }, { kind: 'return-from-graveyard', bind: 'grave0', to: 'battlefield', tapped: false }],
      [{ kind: 'graveyard-target', bind: 'grave0', scope: 'another target creature card in your graveyard', label: 'another target creature card in your graveyard', optional: true }]);

  // Deadeye Tracker: two cards from one opponent's graveyard, then explore
  if (low === "exile two target cards from an opponent's graveyard. this creature explores") {
    const explore = c('This creature explores.');
    if (!ok(explore)) return null;
    const scope = "target card in an opponent's graveyard";
    return done([{ kind: 'b196C-exile-one-yard', binds: ['grave0', 'grave1'] }, ...explore.effects], [...explore.requirements,
      { kind: 'graveyard-target', bind: 'grave0', scope, label: "target card in an opponent's graveyard" },
      { kind: 'graveyard-target', bind: 'grave1', scope, label: 'another target card in the same graveyard', excludeBind: 'grave0' }]);
  }

  // Laboratory Drudge
  if (low === "draw a card if you've cast a spell from a graveyard or activated an ability of a card in a graveyard this turn")
    return done([{ kind: 'b196C-gy-draw' }]);

  // Triumph of Saint Katherine
  if (low === 'exile it and the top six cards of your library in a face-down pile. if you do, shuffle that pile and put it back on top of your library')
    return done([{ kind: 'b196C-pile' }]);

  // Part in Friendship
  if (low === 'reveal cards from the top of your library until you reveal a creature card. if its mana value is less than or equal to the number of lands you control, put it onto the battlefield. otherwise, put it into your hand. put the rest on the bottom of your library in a random order' || low === 'reveal cards from the top of your library until you reveal a creature card. if its mana value is less than or equal to the number of lands you control, put it onto the battlefield. otherwise, put it into your hand. put the rest on the bottom of your library in a random order. this ability triggers only once each turn')
    return done([{ kind: 'b196C-friendship' }]);

  // Ms. Marvel: "Ms. Marvel's base power is equal to the number of cards in your hand." until end of turn
  { const m = s.match(/^draw a card\. until end of turn, (.+?) gains "(.+?)'s base power is equal to the number of cards in your hand\."?"?$/i);
    if (m && m[1] === m[2] && sourceName.startsWith(m[1])) {
      const draw = c('Draw a card.');
      if (!ok(draw)) return null;
      return done([...draw.effects, { kind: 'b196C-base-hand' }]);
    } }

  // Aven Mimeomancer
  if (/^(?:you may )?put a feather counter on target creature\. if you do, that creature has base power and toughness 3\/1 and has flying for as long as it has a feather counter on it$/.test(low))
    return done([{ kind: 'b196C-feather', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);

  // Llanowar Greenwidow (the Domain discount is applied to the cost in rules.js)
  if (/^return this card from your graveyard to the battlefield tapped\. it gains "if this permanent would leave the battlefield, exile it instead of putting it anywhere else\."(?: this ability costs \{1\} less to activate for each basic land type among lands you control)?$/.test(low))
    return done([{ kind: 'return-self-graveyard', tapped: true }, { kind: 'b196C-exile-if-leaves' }]);

  // Start the TARDIS: without planar cards there is nothing to planeswalk to
  if (low === 'you may planeswalk') return done([{ kind: 'b196C-no-planes' }]);

  // Mischievous Quanar
  if (low === 'copy target instant or sorcery spell. you may choose new targets for that copy') {
    const r = c('Copy target instant or sorcery spell.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'copy-stack') return null;
    return done([{ ...r.effects[0], retarget: true }], r.requirements);
  }

  // Homer, the Hermit
  if (low === 'any number of target players each mill x cards, where x is twice the number of crabs, lobsters, nautiluses, starfish, and/or trilobites you control')
    return done([{ kind: 'b196C-homer', bind: 'multi0' }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target player', min: 0, max: 99, label: 'Choose any number of players' }]);

  // Suspend Aggression
  if (low === 'exile target nonland permanent and the top card of your library. for each of those cards, its owner may play it until the end of their next turn')
    return done([{ kind: 'b196C-suspend-aggression', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target nonland permanent', label: 'target nonland permanent' }]);

  // Omnivorous Flytrap (the "four or more" intervening if is checked again as it resolves)
  { const four = 'if there are four or more card types among cards in your graveyard, ';
    const gated = low.startsWith(four), body = gated ? low.slice(four.length) : low;
    if (body === 'distribute two +1/+1 counters among one or two target creatures. then if there are six or more card types among cards in your graveyard, double the number of +1/+1 counters on those creatures') {
      const r = c('Distribute two +1/+1 counters among one or two target creatures.');
      const cond = c('If there are six or more card types among cards in your graveyard, draw a card.');
      if (!ok(r) || !ok(cond) || r.requirements[0]?.kind !== 'multi-target' || cond.effects[0]?.kind !== 'condition' || cond.effects[0].min !== 6) return null;
      const all = [...r.effects, { ...cond.effects[0], skip: 1 }, { kind: 'b196C-double-counters', bind: r.requirements[0].bind }];
      return done(gated ? [{ ...cond.effects[0], min: 4, skip: all.length }, ...all] : all, r.requirements);
    } }

  return null;
}

export function applyB196C(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...extra, onEvent: emit });
  const onField = id => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
  switch (effect.kind) {
    case 'b196C-mill-power': {
      if (!bindings[effect.bind]) { notes.push('No player was chosen.'); return; }
      run([{ kind: 'mill', scope: 'you', amount: { kind: 'source-power' }, bind: effect.bind }]);
      return;
    }
    case 'b196C-exile-one-yard': {
      let owner = null;
      for (const bind of effect.binds) {
        const h = bindings[bind] ? locateCardInGame(game, bindings[bind]) : null;
        if (!h || h.zone !== 'graveyard') { notes.push('A chosen card has left the graveyard.'); continue; }
        if (owner && h.player.playerId !== owner) { notes.push(`${nameOf(game, h.card)} is in another graveyard, so it stays there.`); continue; }
        owner = h.player.playerId;
        notes.push(`${nameOf(game, h.card)} is exiled.`);
        move(h.card.instanceId, 'exile');
      }
      return;
    }
    case 'b196C-gy-draw': {
      const cast = (me?.counters?.castThisTurn || []).some(x => x.fromZone === 'graveyard');
      if (cast || me?.gyAbilityTurnB196C === game.turnNumber) run([{ kind: 'draw', scope: 'you', amount: 1 }]);
      else notes.push('Nothing was cast or activated from a graveyard this turn.');
      return;
    }
    case 'b196C-pile': {
      const h = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
      if (!h || h.zone !== 'graveyard' || h.player.playerId !== controllerId) { notes.push('The card is no longer in your graveyard.'); return; }
      const src = h.card.instanceId, ids = [src, ...me.deck.remainingLibrary.slice(0, 6).map(x => x.instanceId)];
      for (const id of ids) move(id, 'exile');
      for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
      for (const id of ids) if (locateCardInGame(game, id)?.zone === 'exile') move(id, 'library', { position: 'top' });
      notes.push(`${ids.length} cards are shuffled and put on top of your library.`);
      return;
    }
    case 'b196C-friendship': {
      const lib = me.deck.remainingLibrary;
      const at = lib.findIndex(x => /\bCreature\b/.test(headOf(definitionFor(game, x))));
      const revealed = lib.slice(0, at < 0 ? lib.length : at + 1);
      if (!revealed.length) return;
      notes.push(`Revealed: ${revealed.map(x => nameOf(game, x)).join(', ')}.`);
      const rest = revealed.map(x => x.instanceId);
      if (at >= 0) {
        const id = rest.pop(), d = definitionFor(game, revealed[at]);
        const lands = me.deck.battlefield.filter(x => !x.phasedOut && /\bLand\b/.test(headOf(definitionFor(game, x)))).length;
        const toField = Number(d?.manaValue ?? d?.cmc ?? 0) <= lands;
        move(id, toField ? 'battlefield' : 'hand', { controllerId });
        notes.push(`${d?.name || 'The creature card'} goes ${toField ? 'onto the battlefield' : 'into your hand'}.`);
      }
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      for (const id of rest) move(id, 'library', { position: 'bottom' });
      return;
    }
    case 'b196C-base-hand': {
      const h = onField(bindings.sourceId);
      if (h) h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'b196C-base-hand', expires: 'cleanup' }];
      return;
    }
    case 'b196C-feather': {
      const h = onField(bindings[effect.bind]);
      if (!h) { notes.push('The creature is no longer on the battlefield.'); return; }
      run([{ kind: 'counter', bind: effect.bind, counter: 'feather', amount: 1 }]);
      const now = onField(bindings[effect.bind]);
      if (now && Number(now.card.counters?.feather || 0) > 0 && !(now.card.temporaryEffects || []).some(e => e?.kind === 'b196C-feather'))
        now.card.temporaryEffects = [...(now.card.temporaryEffects || []), { kind: 'b196C-feather', expires: null }];
      return;
    }
    case 'b196C-exile-if-leaves': {
      const h = onField(bindings.sourceId);
      if (h) h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'exile-if-leaves', expires: null }];
      return;
    }
    case 'b196C-no-planes':
      notes.push('There is no planar deck, so nothing happens when you planeswalk.');
      return;
    case 'b196C-homer': {
      const n = 2 * (me?.deck?.battlefield || []).filter(x => {
        if (x.phasedOut) return false;
        const d = definitionFor(game, x);
        return /\b(?:Crab|Lobster|Nautilus|Starfish|Trilobite)\b/.test(subsOf(d)) || (/\bCreature\b/.test(headOf(d)) && /\bChangeling\b/.test(d?.oracleText || ''));
      }).length;
      const chosen = [].concat(bindings[effect.bind] || []).filter(Boolean);
      if (!n || !chosen.length) { notes.push('No cards are milled.'); return; }
      for (const id of chosen) run([{ kind: 'mill', scope: 'you', amount: n, bind: 'b196cWho' }], { b196cWho: id });
      return;
    }
    case 'b196C-suspend-aggression': {
      const h = onField(bindings[effect.bind]);
      if (!h) { notes.push('The target is no longer on the battlefield, so nothing happens.'); return; }   // the only target: the spell does not resolve
      const top = me.deck.remainingLibrary[0];
      for (const id of [h.card.instanceId, top?.instanceId].filter(Boolean)) {
        move(id, 'exile');
        const x = locateCardInGame(game, id);
        if (x?.zone !== 'exile') continue;   // a token, or a commander its owner moved to the command zone
        x.card.playPermission = { playerId: x.card.ownerId, until: 'next-turn', grantedTurn: game.turnNumber, castOnly: false, free: false };
        notes.push(`${playerOf(game, x.card.ownerId)?.displayName || 'Its owner'} may play ${nameOf(game, x.card)} until the end of their next turn.`);
      }
      return;
    }
    case 'b196C-double-counters': {
      for (const id of [].concat(bindings[effect.bind] || [])) {
        const n = Number(onField(id)?.card.counters?.['+1/+1'] || 0);
        if (n > 0) run([{ kind: 'counter', bind: 'b196cCreature', counter: '+1/+1', amount: n }], { b196cCreature: id });
      }
      return;
    }
    default:
      return;
  }
}
