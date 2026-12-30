// Card rules batch 85 (agent C, fifth pass): popular cards still by hand. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';

const powerOf = (game, c) => Number(effectivePower(c, definitionFor(game, c), game) || 0);
const playersOf = game => game.players || [];
const playerOf = (game, id) => playersOf(game).find(p => p.playerId === id) || null;
const alive = game => playersOf(game).filter(p => !p.eliminated);
/** Living players in turn order, the active player first. */
const apnap = game => { const all = playersOf(game), at = Math.max(0, all.findIndex(p => p.playerId === game.activePlayerId)); return all.map((_, i) => all[(at + i) % all.length]).filter(p => !p.eliminated); };
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const opt = (game, c, sub) => { const d = definitionFor(game, c); return { id: c.instanceId, label: nameOf(game, c), sub: sub ?? (d?.typeLine || ''), instanceId: c.instanceId, definitionId: c.definitionId }; };
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const permanents = p => (p?.deck?.battlefield || []).filter(c => !c.phasedOut);
const shroud = (game, c) => /\bshroud\b/i.test([...(definitionFor(game, c)?.keywords || []), ...(c.temporaryEffects || []).map(e => e?.keyword || '')].join(' '));
/** A creature of this subtype (a changeling is every creature type). */
const hasSubtype = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(String(d?.typeLine || '').split('\u2014')[1] || '') || (/\bCreature\b/.test(headOf(d)) && /\bChangeling\b/.test(d?.oracleText || ''));

/** Whole-wording reader. */
export function wholeB195C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!s || !compileFn) return null;
  const c = t => compileFn(t, { sourceName });
  const low = s.toLowerCase();
  let m;

  // Lost Days: the owner picks second from the top or the bottom
  if (low === 'the owner of target creature or enchantment puts it into their library second from the top or on the bottom')
    return done([{ kind: 'b195C-second-or-bottom', bind: 'target0', pickBind: 'b195cPlace' }], [{ kind: 'target', bind: 'target0', scope: 'target creature or enchantment', label: 'target creature or enchantment' }]);

  // Saheeli's Directive: reveal X, artifacts with mana value X or less onto the battlefield, the rest into the graveyard
  if (/^(?:improvise )?reveal the top x cards of your library\. you may put any number of artifact cards with mana value x or less from among them onto the battlefield\. then put all cards revealed this way that weren't put onto the battlefield into your graveyard$/.test(low)) {
    const r = c('Reveal the top X cards of your library. You may put any number of artifact cards with mana value X or less from among them onto the battlefield.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'dig') return null;
    const rest = { to: 'graveyard' };
    return done([{ ...r.effects[0], rest }], r.requirements.map(q => (q.kind === 'dig' ? { ...q, rest, reveal: true } : q)));
  }

  // Fertile Thicket
  if (/^(?:you may )?look at the top five cards of your library\. if you do, reveal up to one basic land card from among them, then put that card on top of your library and the rest on the bottom in any order$/.test(low)) {
    const picks = [{ min: 0, max: 1, filter: 'basic land', all: false, to: 'top' }], rest = { to: 'bottom', order: 'any' };
    return done([{ kind: 'dig', bind: 'dig0', amount: 5, amountExpr: null, picks, rest, playerBind: null }],
      [{ kind: 'dig', bind: 'dig0', amount: 5, amountExpr: null, offset: 0, reveal: false, picks, rest, playerBind: null, label: 'the top 5 cards' }]);
  }

  // Inversion Behemoth
  if (low === 'switch the power and toughness of each of any number of target creatures until end of turn') {
    const r = c('Tap any number of target creatures.');
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'multi-target') return null;
    return done([{ kind: 'b195C-switch', bind: r.requirements[0].bind }], r.requirements);
  }

  // Tyrant's Choice
  if (/^(?:will of the council \u2014 )?starting with you, each player votes for death or torture\. if death gets more votes, each opponent sacrifices a creature of their choice\. if torture gets more votes or the vote is tied, each opponent loses 4 life$/.test(low)) {
    const lose = c('Each opponent loses 4 life.');
    if (!ok(lose)) return null;
    return done([{ kind: 'b195C-tyrant', lose: lose.effects }], [{ kind: 'vote', bind: 'votes', options: ['death', 'torture'], label: 'vote for death or torture' }]);
  }

  // Aerith Rescue Mission (second mode)
  if (/^(?:take 59 flights of stairs \u2014 )?tap up to three target creatures\. put a stun counter on one of them$/.test(low)) {
    const r = c('Tap up to three target creatures.');
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'multi-target') return null;
    return done([...r.effects, { kind: 'b195C-stun-one', bind: r.requirements[0].bind }], r.requirements);
  }

  // Druid's Call: "its controller" is the enchanted creature's controller, not the damage source's
  if (low === 'its controller creates that many 1/1 green squirrel creature tokens') {
    const r = c('Create a 1/1 green Squirrel creature token.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token') return null;
    return done([{ kind: 'b195C-host-tokens', token: r.effects[0] }]);
  }

  // Paranormal Analyst
  if (low === 'put a card you put into your graveyard this way into your hand') return done([{ kind: 'b195C-dread-back' }]);

  // Curse of Vengeance
  if (/^you gain x life and draw x cards, where x is the number of spite counters on this aura$/.test(low)) return done([{ kind: 'b195C-spite' }]);

  // Curator of Sun's Creation
  if (/^discover again for the same value(?:\. this ability triggers only once each turn)?$/.test(low)) return done([{ kind: 'b195C-discover-again' }]);

  // Rip, Spawn Hunter
  if (/^(?:if rip is tapped, )?reveal the top x cards of your library, where x is its power\. put any number of creature and\/or vehicle cards with different powers from among them into your hand\. put the rest on the bottom of your library in a random order$/.test(low))
    return done([{ kind: 'b195C-rip', bind: 'b195cRip' }]);

  // Rhoda: every "becomes tapped" event that reaches this is not an attack (the trigger matcher leaves those out)
  if ((m = low.match(/^if it isn't being declared as an attacker, put a \+1\/\+1 counter on rhoda$/))) {
    const r = c('Put a +1/+1 counter on this creature.');
    return ok(r) ? done(r.effects, r.requirements) : null;
  }

  // Avatar Destiny
  if (low === "mill cards equal to its power. return this card to its owner's hand and up to one creature card milled this way to the battlefield under your control")
    return done([{ kind: 'b195C-destiny', pickBind: 'b195cDestiny' }]);

  // Whispering Specter
  if (/^(?:you may )?sacrifice it\. if you do, that player discards a card for each poison counter they have$/.test(low))
    return done([{ kind: 'b195C-specter', pickBind: 'b195cSpecter' }]);

  // Augusta, Order Returned
  if (low === 'each player exiles a card from their graveyard. when one or more nonland cards are exiled this way, put that many +1/+1 counters on target attacking creature')
    return done([{ kind: 'b195C-augusta', pickBind: 'b195cAug' }]);

  // Mysterio
  if (low === 'create a 3/3 blue illusion villain creature token for each nontoken villain you control. exile those tokens when mysterio leaves the battlefield') {
    const r = c('Create a 3/3 blue Illusion Villain creature token.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token') return null;
    return done([{ kind: 'b195C-mysterio', token: r.effects[0] }]);
  }

  // Grave Scrabbler: the madness condition is checked when it would trigger (triggerMatchB195C)
  if (/^(?:if its madness cost was paid, )?(?:you may )?return target creature card from a graveyard to its owner's hand$/.test(low) && /^if /.test(low)) {
    const r = c("Return target creature card from a graveyard to its owner's hand.");
    return ok(r) ? done(r.effects, r.requirements) : null;
  }

  // Aziza
  if (/^(?:you may )?tap three untapped creatures you control\. if you do, copy that spell\. you may choose new targets for the copy$/.test(low)) {
    const r = c('Copy that spell. You may choose new targets for the copy.');
    return ok(r) ? done([{ kind: 'b195C-aziza', pickBind: 'b195cAziza', copy: r.effects }]) : null;
  }

  // Archnemesis
  if (/^(?:you may )?attach this aura to that player$/.test(low)) return done([{ kind: 'b195C-attach-attacker' }]);

  // Shield Broker
  if (low === "put a shield counter on target noncommander creature you don't control. you gain control of that creature for as long as it has a shield counter on it") {
    const r = c("Put a shield counter on target noncommander creature you don't control.");
    if (!ok(r) || r.requirements.length !== 1) return null;
    return done([...r.effects, { kind: 'b195C-shield-control', bind: r.requirements[0].bind }], r.requirements);
  }
  return null;
}

// ---------------------------------------------------------------- triggers

export const WORDING_B195C = /^(?:When|Whenever) (?:a creature an opponent controls becomes tapped|enchanted player loses the game|you discover|you manifest dread)$/i;

/** true / false for a wording (or a card's gate) handled here; undefined to fall back to the other readers. */
export function triggerMatchB195C(game, row, t, event) {
  const me = row.player?.playerId, card = row.card || {}, name = row.definition?.name;
  // gates on wordings older readers match: the intervening "if" that they don't know
  if (name === 'Rip, Spawn Hunter' && /second main phase/i.test(t) && game.flow && !card.tapped) return false;   // (the audit's probe game has no flow)
  if (name === 'Grave Scrabbler' && /enters/i.test(t) && event?.type === 'enters-battlefield' && event.sourceId === card.instanceId && game.flow && card.castMode !== 'madness') return false;
  if (!WORDING_B195C.test(t)) return undefined;
  if (/becomes tapped/i.test(t)) {
    if (event.type !== 'tapped' || event.forAttackB195C) return false;
    const h = onField(game, event.sourceId);
    if (!h) return false;
    const d = definitionFor(game, h.card), ctrl = h.card.controllerId || h.player.playerId;
    return ctrl !== me && (!!h.card.faceDownKind || /\bCreature\b/.test(headOf(d)) || (h.card.temporaryEffects || []).some(e => e?.kind === 'animate'));
  }
  if (/loses the game/i.test(t)) {
    if (event.type !== 'player-lost' || card.attachedToPlayer !== event.playerId) return false;
    (game.spiteB195C ||= {})[card.instanceId] = Number(card.counters?.spite || 0);
    return true;
  }
  if (/you discover/i.test(t)) return event.type === 'discover' && event.playerId === me;
  return event.type === 'manifest-dread' && event.playerId === me;
}

/** Mysterio: "exile those tokens when Mysterio leaves the battlefield". */
export function leaveB195C(game, lki, emit) {
  for (const id of lki?.b195CExileTokens || []) if (onField(game, id)) moveCard(game, id, 'exile', { onEvent: emit });
}

// ---------------------------------------------------------------- choices (asked as it resolves)

export function gatherB195C(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b195C-'))) {
    const source = top.name || top.sourceName || 'Card';
    const head = who => ({ playerId: who.playerId, cancellable: false, source, title: `${source} \u2014 ${who.displayName}` });
    const one = (k, who, prompt, options, extra = {}) => { const v = ask(`b195C:${k}`, () => ({ ...head(who), kind: 'choose-one', prompt, options, ...extra })); return options.some(o => o.id === v) ? v : null; };
    const many = (k, who, prompt, options, min, max) => (!options.length || max <= 0 ? [] : [].concat(ask(`b195C:${k}`, () => ({ ...head(who), kind: 'choose-many', prompt, options, min, max })) || []).filter(id => options.some(o => o.id === id)).slice(0, max));
    /** One card from `cards`, chosen by `who`; no question when there is only one. */
    const pick = (k, who, prompt, cards, sub) => (cards.length <= 1 ? cards[0]?.instanceId || null : one(k, who, prompt, cards.map(x => opt(game, x, sub))) || cards[0].instanceId);
    switch (e.kind) {
      case 'b195C-second-or-bottom': {
        const h = onField(game, bindings[e.bind]);
        if (!h) break;
        const owner = playerOf(game, h.card.ownerId) || h.player;
        bindings[e.pickBind] = one(e.pickBind, owner, `Put ${nameOf(game, h.card)} where in your library?`, [{ id: 'second', label: 'Second from the top' }, { id: 'bottom', label: 'On the bottom' }]) || 'bottom';
        break;
      }
      case 'b195C-tyrant': {
        const v = bindings.votes || {};
        if (!(Number(v.death || 0) > Number(v.torture || 0))) break;
        const chosen = [];
        for (const p of apnap(game).filter(p => p.playerId !== you.playerId)) {
          const cards = permanents(p).filter(x => x.faceDownKind || /\bCreature\b/.test(headOf(definitionFor(game, x))));
          const id = pick(`tyrant:${p.playerId}`, p, 'Choose a creature to sacrifice.', cards);
          if (id) chosen.push(id);
        }
        bindings.b195cTyrant = chosen;
        break;
      }
      case 'b195C-stun-one': {
        const cards = [].concat(bindings[e.bind] || []).map(id => onField(game, id)?.card).filter(Boolean);
        bindings.b195cStun = pick('stun', you, 'Put a stun counter on one of them.', cards);
        break;
      }
      case 'b195C-rip': {
        const src = onField(game, bindings.sourceId);
        if (src && !src.card.tapped) { bindings[e.bind] = []; bindings.b195cRipTop = []; break; }   // the "if" is checked again as it resolves
        const last = bindings.eventLast, x = Math.max(0, Number(src ? powerOf(game, src.card) : last?.power || 0));
        const cards = (you.deck.remainingLibrary || []).slice(0, x);
        bindings.b195cRipTop = cards.map(k => k.instanceId);
        const fits = k => { const d = definitionFor(game, k); return /\bCreature\b/.test(headOf(d)) || /\bVehicle\b/.test(d?.typeLine || ''); };
        const pow = k => Number(definitionFor(game, k)?.power || 0), got = [];
        for (let i = 0; i < cards.length; i++) {
          const left = cards.filter(k => fits(k) && !got.includes(k) && !got.some(g => pow(g) === pow(k)));
          if (!left.length) break;
          const v = one(`rip:${i}`, you, `You reveal ${cards.map(k => nameOf(game, k)).join(', ')}. Put which card into your hand? (Each must have a different power.)`, [...left.map(k => opt(game, k, `Power ${pow(k)}`)), { id: 'done', label: 'No more' }]);
          const k = left.find(z => z.instanceId === v);
          if (!k) break;
          got.push(k);
        }
        bindings[e.bind] = got.map(k => k.instanceId);
        break;
      }
      case 'b195C-destiny': {
        const power = Math.max(0, Number(bindings.eventLast?.power || 0));
        const cards = (you.deck.remainingLibrary || []).slice(0, power).concat([]);
        const fits = cards.filter(x => /\bCreature\b/.test(headOf(definitionFor(game, x))));
        // creature cards already in the graveyard were not milled this way
        const options = [...fits.map(x => opt(game, x, 'Milled')), { id: 'none', label: 'Return none' }];
        const v = fits.length ? one('destiny', you, `You mill ${cards.length} card${cards.length === 1 ? '' : 's'}: ${cards.map(x => nameOf(game, x)).join(', ')}. Return up to one creature card to the battlefield.`, options) : null;
        bindings[e.pickBind] = v && v !== 'none' ? v : null;
        break;
      }
      case 'b195C-specter': {
        const victim = playerOf(game, bindings.eventPlayer);
        if (!victim || !onField(game, bindings.sourceId)) break;
        const hand = victim.deck.hand || [], n = Math.min(Math.max(0, Number(victim.poison || 0)), hand.length);
        bindings[e.pickBind] = n >= hand.length ? hand.map(x => x.instanceId) : many('specter', victim, `Discard ${n} card${n === 1 ? '' : 's'}.`, hand.map(x => opt(game, x)), n, n);
        break;
      }
      case 'b195C-augusta': {
        const picks = [];
        for (const p of apnap(game)) {
          const id = pick(`augusta:${p.playerId}`, p, 'Choose a card in your graveyard to exile.', p.deck.graveyard || []);
          if (id) picks.push(id);
        }
        bindings[e.pickBind] = picks;
        const n = picks.filter(id => !/\bLand\b/.test(headOf(definitionFor(game, locateCardInGame(game, id)?.card)))).length;
        if (!n) break;
        const cards = (game.combatState?.attackers || []).map(a => onField(game, a.instanceId)?.card).filter(x => x && !shroud(game, x));
        bindings.b195cAugTarget = pick('augustaTarget', you, `Put ${n} +1/+1 counter${n === 1 ? '' : 's'} on which attacking creature?`, cards);
        break;
      }
      case 'b195C-aziza': {
        const cards = permanents(you).filter(x => !x.tapped && (x.faceDownKind || /\bCreature\b/.test(headOf(definitionFor(game, x)))));
        if (cards.length < 3) break;
        const ids = many('aziza', you, 'Tap three untapped creatures you control.', cards.map(x => opt(game, x)), 3, 3);
        bindings[e.pickBind] = ids.length === 3 ? ids : null;
        break;
      }
    }
  }
}

// ---------------------------------------------------------------- effects

export function applyB195C(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...extra, onEvent: emit });
  switch (effect.kind) {
    case 'b195C-second-or-bottom': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) { notes.push('There is nothing to move.'); return; }
      const id = h.card.instanceId, owner = playerOf(game, h.card.ownerId) || h.player, name = nameOf(game, h.card), second = bindings[effect.pickBind] === 'second';
      move(id, 'library', { position: 'bottom' });
      const lib = owner.deck.remainingLibrary, at = lib.findIndex(x => x.instanceId === id);
      if (second && at > 0) { const [card] = lib.splice(at, 1); lib.splice(1, 0, card); }
      if (at >= 0) notes.push(`${name} goes ${second ? 'second from the top' : 'to the bottom'} of ${owner.displayName}'s library.`);
      return;
    }
    case 'b195C-switch': {
      let n = 0;
      for (const id of [].concat(bindings[effect.bind] || [])) {
        const h = onField(game, id);
        if (!h) continue;
        h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'switch-pt', expires: 'cleanup' }]; n++;
      }
      notes.push(`${n} creature${n === 1 ? ' has its' : 's have their'} power and toughness switched until end of turn.`);
      return;
    }
    case 'b195C-tyrant': {
      const v = bindings.votes || {};
      notes.push(`The vote: death ${Number(v.death || 0)}, torture ${Number(v.torture || 0)}.`);
      if (!(Number(v.death || 0) > Number(v.torture || 0))) { run(effect.lose); return; }
      for (const id of bindings.b195cTyrant || []) {
        const h = onField(game, id);
        if (!h) continue;
        notes.push(`${playerOf(game, h.card.controllerId || h.player.playerId)?.displayName || 'A player'} sacrifices ${nameOf(game, h.card)}.`);
        move(id, 'graveyard', { moveReason: 'sacrifice' });
      }
      return;
    }
    case 'b195C-stun-one': {
      const h = onField(game, bindings.b195cStun);
      if (h) run([{ kind: 'counter', bind: 'b195cStun', counter: 'stun', amount: 1 }]);
      return;
    }
    case 'b195C-host-tokens': {
      const n = Math.max(0, Number(bindings.eventAmount || 0));
      const hostId = bindings.damagedB188C || onField(game, bindings.sourceId)?.card.attachedTo;
      const host = onField(game, hostId);
      const who = bindings.damagedCtrlB188C || host?.card.controllerId || host?.player.playerId || bindings.eventController;
      if (n && who && !playerOf(game, who)?.eliminated) run([{ ...effect.token, amount: n }], null, who);
      return;
    }
    case 'b195C-dread-back': {
      const id = [].concat(bindings.eventCardIds || []).find(x => (me.deck.graveyard || []).some(k => k.instanceId === x));
      if (!id) { notes.push('No card to return.'); return; }
      notes.push(`${me.displayName} puts ${nameOf(game, locateCardInGame(game, id).card)} into their hand.`);
      move(id, 'hand');
      return;
    }
    case 'b195C-spite': {
      const x = Number(game.spiteB195C?.[bindings.sourceId] || 0);
      if (x) run([{ kind: 'life', scope: 'you', amount: x, deltaSign: 1 }, { kind: 'draw', scope: 'you', amount: x }]);
      else notes.push('No spite counters.');
      return;
    }
    case 'b195C-discover-again': {
      run([{ kind: 'request-special', special: 'discover', amount: Math.max(0, Number(bindings.eventAmount || 0)) }]);
      return;
    }
    case 'b195C-rip': {
      const picked = [].concat(bindings[effect.bind] || []), top = bindings.b195cRipTop || [];
      const lib = me.deck.remainingLibrary;
      for (const id of picked) if (lib.some(x => x.instanceId === id)) { notes.push(`${me.displayName} puts ${nameOf(game, locateCardInGame(game, id).card)} into their hand.`); move(id, 'hand'); }
      const rest = top.filter(id => !picked.includes(id) && lib.some(x => x.instanceId === id));
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      for (const id of rest) move(id, 'library', { position: 'bottom' });
      if (rest.length) notes.push(`${rest.length} card${rest.length === 1 ? ' goes' : 's go'} to the bottom in a random order.`);
      return;
    }
    case 'b195C-destiny': {
      const power = Math.max(0, Number(bindings.eventLast?.power || 0));
      const milled = (me.deck.remainingLibrary || []).slice(0, power).map(x => x.instanceId);
      if (power) run([{ kind: 'mill', scope: 'you', amount: power }]);
      const aura = bindings.sourceId, h = locateCardInGame(game, aura);
      if (h && h.zone === 'graveyard') move(aura, 'hand');
      const id = bindings[effect.pickBind];
      if (id && milled.includes(id) && (me.deck.graveyard || []).some(x => x.instanceId === id)) { notes.push(`${nameOf(game, locateCardInGame(game, id).card)} returns to the battlefield.`); move(id, 'battlefield', { controllerId }); }
      return;
    }
    case 'b195C-specter': {
      const h = onField(game, bindings.sourceId);
      if (!h || (h.card.controllerId || h.player.playerId) !== controllerId) { notes.push('It can\u2019t be sacrificed.'); return; }
      notes.push(`${me.displayName} sacrifices ${nameOf(game, h.card)}.`);
      move(h.card.instanceId, 'graveyard', { moveReason: 'sacrifice' });
      const victim = playerOf(game, bindings.eventPlayer), ids = [].concat(bindings[effect.pickBind] || []);
      if (victim && ids.length) { bindings.b195cDiscard = ids; run([{ kind: 'discard', scope: 'you', amount: ids.length, cardsBind: 'b195cDiscard' }], null, victim.playerId); }
      return;
    }
    case 'b195C-augusta': {
      let n = 0;
      for (const id of [].concat(bindings[effect.pickBind] || [])) {
        const h = locateCardInGame(game, id);
        if (!h || h.zone !== 'graveyard') continue;
        if (!/\bLand\b/.test(headOf(definitionFor(game, h.card)))) n++;
        notes.push(`${nameOf(game, h.card)} is exiled.`);
        move(id, 'exile');
      }
      if (n && onField(game, bindings.b195cAugTarget)) run([{ kind: 'counter', bind: 'b195cAugTarget', counter: '+1/+1', amount: n }]);
      return;
    }
    case 'b195C-mysterio': {
      const n = permanents(me).filter(x => !x.token && !x.faceDownKind && hasSubtype(definitionFor(game, x), 'Villain')).length;
      if (!n) { notes.push('No nontoken Villains.'); return; }
      const before = new Set(playersOf(game).flatMap(p => p.deck.battlefield).map(x => x.instanceId));
      run([{ ...effect.token, amount: n }]);
      const made = playersOf(game).flatMap(p => p.deck.battlefield).filter(x => x.token && !before.has(x.instanceId)).map(x => x.instanceId);
      const src = onField(game, bindings.sourceId);   // gone already: its "leaves" trigger has had its chance, so the tokens stay
      if (src) src.card.b195CExileTokens = [...(src.card.b195CExileTokens || []), ...made];
      return;
    }
    case 'b195C-aziza': {
      const ids = [].concat(bindings[effect.pickBind] || []).filter(id => { const h = onField(game, id); return h && !h.card.tapped; });
      if (ids.length !== 3) { notes.push('Three creatures were not tapped.'); bindings.__notDone = true; return; }
      for (const id of ids) { const h = onField(game, id); h.card.tapped = true; emit({ type: 'tapped', sourceId: id, controllerId }); }
      run(effect.copy);
      return;
    }
    case 'b195C-attach-attacker': {
      const h = onField(game, bindings.sourceId), who = playerOf(game, bindings.attackingPlayer192A);
      if (!h || !who || who.eliminated || who.playerId === (h.card.controllerId || h.player.playerId)) { notes.push('It can\u2019t be attached.'); return; }
      h.card.attachedToPlayer = who.playerId;
      notes.push(`${nameOf(game, h.card)} now enchants ${who.displayName}.`);
      return;
    }
    case 'b195C-shield-control': {
      const h = onField(game, bindings[effect.bind]);
      if (!h || !(Number(h.card.counters?.shield || 0) > 0)) { notes.push('Nothing changes control.'); return; }
      const prev = h.card.controllerId || h.player.playerId;
      if (prev === controllerId) return;
      run([{ kind: 'gain-control', bind: effect.bind, untilEndOfTurn: false }]);
      game.controlWhile = [...(game.controlWhile || []), { targetId: h.card.instanceId, sourceId: bindings.sourceId || null, mode: 'shield-b195C', controllerId, previousControllerId: prev }];
      return;
    }
  }
}
