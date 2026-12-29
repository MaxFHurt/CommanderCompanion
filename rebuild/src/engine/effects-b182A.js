// Card rules batch 72 (agent A, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
//  - Wash Out: return all permanents of the color of your choice.
//  - Silumgar, the Drifting Death: creatures defending player controls get -1/-1.
//  - Getaway Glamer: destroy target creature if no other creature has greater power.
//  - Ral Zarek +1: tap target permanent, then untap another target permanent.
//  - Molten Primordial: for each opponent, gain control of up to one target creature that player controls.
//  - Storm King's Thunder: copy your next instant or sorcery spell X times.
//  - Yuffie, Materia Hunter: gain control of a noncreature artifact while you control her, then attach an Equipment.
//  - Heartless Conscription: exile all creatures; you may play them for as long as they stay exiled.
//  - Ixhel, Scion of Atraxa: each opponent with three poison counters exiles their top card face down; you may play it.
//  - Cruel Ultimatum.
//  - Raph & Mikey / Owlbear Cub: a creature from the top cards, tapped and attacking.
//  - Djeru and Hazoret: exile a legendary creature from the top six, cast it free this turn.
//  - Nahiri, Forged in Fury: exile the top card, play it this turn; Equipment spells are free.
//  - Will, Scion of Peace: white and/or blue spells cost {X} less this turn.
//  - Grand Warlord Radha: mana in any combination of {R} and {G} for the attacking creatures.
//  - Fractured Powerstone: roll the planar die (no planar deck, so nothing happens).
import { definitionFor, locateCardInGame, moveCard, enterAttackingB130C } from './effects.js';
import { canTarget } from '../game/requirements.js';
import { effectivePower } from './combat.js';
import { shuffleLibrary } from './deck.js';
import { lifeGainedB116A } from './effects-b116A.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const COLOR = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB182A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const bare = s.replace(/\. activate only as a sorcery$/i, '');   // the restriction itself is checked on activation
  const c = t => compileFn(t, { sourceName });
  const full = String(sourceName || '').toLowerCase(), short = full.split(',')[0].split(' ')[0];
  const self = name => { const a = String(name || '').toLowerCase(); return a === full || a === full.split(',')[0] || a === short || /^(?:this creature|this artifact)$/.test(a); };

  if (/^return all permanents of the color of your choice to their owners' hands$/i.test(s))
    return done([{ kind: 'b182A-bounce-color', colorBind: 'colorB182A' }], [{ kind: 'color', bind: 'colorB182A', includeColorless: false, label: 'Choose a color' }]);

  if (/^creatures defending player controls get -1\/-1 until end of turn$/i.test(s)) {
    const a = c('Creatures you control get -1/-1 until end of turn.');
    return ok(a) && !a.requirements.length ? done([{ kind: 'b182A-as-defender', inner: a.effects }]) : null;
  }

  if (/^destroy target creature if no other creature has greater power$/i.test(s)) {
    const a = c('Destroy target creature.');
    return ok(a) && a.effects.length === 1 && a.requirements.length === 1 && a.requirements[0].kind === 'target'
      ? done([{ kind: 'b182A-if-greatest', bind: a.requirements[0].bind, inner: a.effects }], a.requirements) : null;
  }

  if (/^tap target permanent, then untap another target permanent$/i.test(s)) {
    const a = c('Tap target permanent.'), b = c('Untap target permanent.');
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.requirements.length !== 1 || b.requirements.length !== 1) return null;
    return done([a.effects[0], { ...b.effects[0], bind: 'target1' }], [a.requirements[0], { ...b.requirements[0], bind: 'target1', excludeBind: a.requirements[0].bind, label: 'another target permanent' }]);
  }

  if (/^for each opponent, gain control of up to one target creature that player controls until end of turn\. untap those creatures\. they gain haste until end of turn$/i.test(s))
    return done([{ kind: 'b182A-per-opp-steal', bind: 'perOppB182A' }], [{ kind: 'per-opponent-up-to-one', bind: 'perOppB182A', filter: 'creature', label: 'Up to one creature for each opponent' }]);

  if (/^when you next cast an instant or sorcery spell this turn, copy that spell x times\. you may choose new targets for the copies$/i.test(s))
    return done([{ kind: 'b182A-next-copies', types: 'Instant|Sorcery' }], [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }]);

  if ((m = s.match(/^gain control of target noncreature artifact for as long as you control (.+?)\. then you may attach an equipment you control to (.+?)$/i)) && self(m[1]) && self(m[2])) {
    const a = c('Gain control of target noncreature artifact for as long as you control this creature.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'b110-gain-control-while' && a.requirements.length === 1
      ? done([a.effects[0], { kind: 'b182A-attach-self', eqBind: 'eqB182A' }], [...a.requirements, { kind: 'choose-permanent', bind: 'eqB182A', scope: 'equipment you control', label: 'an Equipment you control to attach to this creature (or none)', optional: true }]) : null;
  }

  if ((m = s.match(/^exile all creatures\. for each card exiled this way, you may play that card for as long as it remains exiled, and mana of any type can be spent to cast that spell\. exile (.+?)$/i)) && (self(m[1]) || m[1].toLowerCase() === full)) {
    const a = c('Exile all creatures.');
    return ok(a) && a.effects.length === 1 && !a.requirements.length
      ? done([a.effects[0], { kind: 'b114-permit', until: 'forever', castOnly: false, free: false, anyMana: true, one: false }, { kind: 'exile-self' }]) : null;
  }

  if (/^each opponent who has three or more poison counters exiles the top card of their library face down\. you may look at and play those cards for as long as they remain exiled, and you may spend mana as though it were mana of any color to cast those spells$/i.test(s))
    return done([{ kind: 'b182A-poisoned-exile' }]);

  if (/^target opponent sacrifices a creature of their choice, discards three cards, then loses 5 life\. you return a creature card from your graveyard to your hand, draw three cards, then gain 5 life$/i.test(s)) {
    const sac = c('Target opponent sacrifices a creature of their choice.'), dis = c('Target opponent discards three cards.'), ret = c('Return a creature card from your graveyard to your hand.'), lose = c('Target opponent loses 5 life.');
    if (!ok(sac) || !ok(dis) || !ok(ret) || !ok(lose) || sac.effects[0].kind !== 'sacrifice-many' || dis.effects[0].kind !== 'discard' || ret.effects[0].kind !== 'graveyard-to-hand-many') return null;
    const player = sac.requirements[0], pick = sac.requirements[1], cards = dis.requirements[1], grave = ret.requirements[0];
    return done(
      [sac.effects[0], { ...dis.effects[0], bind: player.bind, cardsBind: cards.bind }, { ...lose.effects[0], bind: player.bind },
        ret.effects[0], { kind: 'draw', scope: 'you', amount: 3 }, { kind: 'life', scope: 'you', amount: 5, deltaSign: 1 }],
      [player, pick, { ...cards, playerBind: player.bind }, grave]);
  }

  if ((m = s.match(/^reveal cards from the top of your library until you reveal a creature card\. put that card onto the battlefield tapped and attacking and the rest on the bottom of your library in a random order$/i)))
    return done([{ kind: 'b182A-reveal-attacker' }]);

  if (/^look at the top eight cards of your library\. you may put a creature card from among them onto the battlefield tapped and attacking that player\. put the rest on the bottom of your library in a random order$/i.test(s)) {
    const picks = [{ min: 0, max: 1, filter: 'creature', to: 'battlefield', tapped: true }], rest = { to: 'bottom', order: 'random' };
    return done([{ kind: 'dig', bind: 'digB182A', amount: 8, amountExpr: null, picks, rest, playerBind: null }, { kind: 'b182A-dug-attack' }],
      [{ kind: 'dig', bind: 'digB182A', amount: 8, amountExpr: null, offset: 0, reveal: false, picks, rest, peek: false, playerBind: null, label: 'the top 8 cards' }]);
  }

  if (/^look at the top six cards of your library\. you may exile a legendary creature card from among them\. put the rest on the bottom of your library in a random order\. until end of turn, you may cast the exiled card without paying its mana cost$/i.test(s)) {
    const picks = [{ min: 0, max: 1, filter: 'legendary creature', to: 'exile' }], rest = { to: 'bottom', order: 'random' };
    return done([{ kind: 'dig', bind: 'digB182A', amount: 6, amountExpr: null, picks, rest, playerBind: null }, { kind: 'b182A-cast-dug', bind: 'digB182A' }],
      [{ kind: 'dig', bind: 'digB182A', amount: 6, amountExpr: null, offset: 0, reveal: false, picks, rest, peek: false, playerBind: null, label: 'the top 6 cards' }]);
  }

  if (/^exile the top card of your library\. you may play that card this turn\. you may cast equipment spells this way without paying their mana costs$/i.test(s))
    return done([{ kind: 'b182A-forge-exile' }]);

  if ((m = bare.match(/^spells you cast this turn that are (white|blue|black|red|green) and\/or (white|blue|black|red|green) cost \{x\} less to cast, where x is the amount of life you gained this turn$/i)))
    return done([{ kind: 'b182A-cost-less', colors: [COLOR[m[1].toLowerCase()], COLOR[m[2].toLowerCase()]] }]);

  if (/^add that much mana in any combination of \{r\} and\/or \{g\}\. until end of turn, you don't lose this mana as steps and phases end$/i.test(s))
    return done([{ kind: 'b182A-split-mana', first: 'R', second: 'G', bind: 'splitB182A' }, { kind: 'keep-mana' }],
      [{ kind: 'number', bind: 'splitB182A', label: 'How much of the mana is red? (the rest is green)', min: 0, max: 99 }]);

  if (/^roll the planar die$/i.test(bare)) return done([{ kind: 'b182A-planar-die' }]);

  return null;
}

/** "Spells you cast this turn that are white and/or blue cost {X} less" (Will, Scion of Peace): the generic discount for this spell. */
export function costLessB182A(game, player, def) {
  return (player?.temporaryPermissions || []).filter(x => x?.kind === 'b182A-cost-less' && (def?.colors || []).some(k => x.colors.includes(k))).reduce((n, x) => n + x.n, 0);
}

export function applyB182A(game, controllerId, effect, bindings, notes, apply, emit) {
  const k = effect.kind;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const onField = id => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
  const nameOf = card => definitionFor(game, card)?.name || 'a card';
  const permit = (moved, owner, extra) => {
    moved.card.playPermission = { playerId: controllerId, grantedTurn: game.turnNumber, castOnly: false, free: false, anyMana: false, ...extra };
    // Another player's card: kept with your exiled cards so you can cast it (it still belongs to its owner).
    if (owner.playerId !== controllerId) {
      const at = owner.deck.exile.indexOf(moved.card);
      if (at >= 0) { owner.deck.exile.splice(at, 1); me.deck.exile.push(moved.card); }
    }
  };
  const bottomRandom = cards => {
    const lib = me.deck.remainingLibrary;
    for (const c of cards) { const i = lib.indexOf(c); if (i >= 0) lib.splice(i, 1); }
    lib.push(...shuffleLibrary({ remainingLibrary: cards }).remainingLibrary);
  };

  if (k === 'b182A-bounce-color') {
    const color = bindings[effect.colorBind];
    if (!Object.values(COLOR).includes(color)) { notes.push('No color chosen: nothing happens.'); return; }
    apply([{ kind: 'zone-each', scope: 'all', filter: `permanent|color:${color}`, to: 'hand' }]);
    return;
  }

  if (k === 'b182A-as-defender') {
    const q = (game.players || []).find(p => p.playerId === bindings.defendingPlayer);
    if (!q) { notes.push('There is no defending player.'); return; }
    apply(effect.inner, null, q.playerId);
    return;
  }

  if (k === 'b182A-if-greatest') {
    const h = onField(bindings[effect.bind]);
    if (!h) return;
    const pow = (card) => Number(effectivePower(card, definitionFor(game, card), game)) || 0;
    const mine = pow(h.card);
    const bigger = (game.players || []).some(p => (p.deck.battlefield || []).some(c => c !== h.card && !c.phasedOut && isType(definitionFor(game, c), 'Creature') && pow(c) > mine));
    if (bigger) { notes.push(`Another creature has greater power: ${nameOf(h.card)} is not destroyed.`); return; }
    apply(effect.inner);
    return;
  }

  if (k === 'b182A-per-opp-steal') {
    const raw = bindings[effect.bind], picks = raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.entries(raw) : [];
    const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null, srcDef = src ? definitionFor(game, src.card) : null;
    for (const [pid, id] of picks) {
      const h = onField(id);
      if (!h || (h.card.controllerId || h.player.playerId) !== pid || !isType(definitionFor(game, h.card), 'Creature')) continue;
      if (!canTarget(game, h.card, controllerId, srcDef)) { notes.push(`${nameOf(h.card)} can't be targeted.`); continue; }
      apply([{ kind: 'gain-control', bind: 'stealB182A', untilEndOfTurn: true, untap: true, haste: true }], { stealB182A: id });
    }
    return;
  }

  if (k === 'b182A-next-copies') {
    const x = Math.max(0, Math.floor(Number(bindings.X) || 0));
    if (!me || !x) { notes.push('X is 0: no copies.'); return; }
    me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b159A-next-copy', types: effect.types, copies: x, expires: 'cleanup' }];
    notes.push(`The next instant or sorcery you cast this turn is copied ${x} time${x === 1 ? '' : 's'}.`);
    return;
  }

  if (k === 'b182A-attach-self') {
    if (bindings[effect.eqBind] && onField(bindings.sourceId)) apply([{ kind: 'b156B-attach-opt', host: 'bind', hostBind: 'sourceId', eqBind: effect.eqBind }]);
    return;
  }

  if (k === 'b182A-poisoned-exile') {
    if (!me) return;
    for (const q of (game.players || []).filter(p => !p.eliminated && p.playerId !== controllerId && Number(p.poison || 0) >= 3)) {
      const top = q.deck.remainingLibrary?.[0];
      if (!top) continue;
      const moved = moveCard(game, top.instanceId, 'exile', { onEvent: emit });
      moved.card.hiddenExile = true;
      permit(moved, q, { until: 'forever', anyMana: true });
      notes.push(`${q.displayName}'s top card is exiled face down; ${me.displayName} may play it.`);
    }
    return;
  }

  if (k === 'b182A-reveal-attacker') {
    if (!me) return;
    const lib = me.deck.remainingLibrary || [];
    const at = lib.findIndex(c => isType(definitionFor(game, c), 'Creature'));
    const seen = lib.slice(0, at < 0 ? lib.length : at), hit = at < 0 ? null : lib[at];
    if (hit) {
      const moved = moveCard(game, hit.instanceId, 'battlefield', { controllerId, onEvent: emit });
      moved.card.tapped = true;
      enterAttackingB130C(game, controllerId, moved.card, bindings);
      notes.push(`${me.displayName} reveals ${nameOf(moved.card)}: it enters tapped and attacking.`);
    } else notes.push('No creature card was found.');
    bottomRandom(seen);
    return;
  }

  if (k === 'b182A-dug-attack') {
    for (const id of bindings.digMoved || []) { const h = onField(id); if (h) enterAttackingB130C(game, controllerId, h.card, bindings); }
    return;
  }

  if (k === 'b182A-cast-dug') {
    const id = (bindings[effect.bind]?.groups || [])[0]?.[0];
    const h = id ? locateCardInGame(game, id) : null;
    if (!h || h.zone !== 'exile') return;
    h.card.playPermission = { playerId: controllerId, until: 'turn', grantedTurn: game.turnNumber, castOnly: true, free: true, anyMana: false };
    notes.push(`${me.displayName} may cast ${nameOf(h.card)} this turn without paying its mana cost.`);
    return;
  }

  if (k === 'b182A-forge-exile') {
    const top = me?.deck?.remainingLibrary?.[0];
    if (!top) return;
    const moved = moveCard(game, top.instanceId, 'exile', { onEvent: emit });
    const d = definitionFor(game, moved.card), free = /\bEquipment\b/.test(d?.typeLine || '');
    permit(moved, me, { until: 'turn', free });
    bindings.lastMoved = [top.instanceId];
    notes.push(`${me.displayName} exiles ${d?.name || 'a card'} and may play it this turn${free ? ' without paying its mana cost' : ''}.`);
    return;
  }

  if (k === 'b182A-cost-less') {
    const n = Math.max(0, Number(lifeGainedB116A(game, controllerId)) || 0);
    if (me && n) me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b182A-cost-less', colors: effect.colors, n, expires: 'cleanup' }];
    notes.push(n ? `Those spells cost {${n}} less this turn.` : 'No life gained this turn: no discount.');
    return;
  }

  if (k === 'b182A-split-mana') {
    // "that much": the creatures you attacked with
    const n = (game.combatState?.attackers || []).filter(a => a.playerId === controllerId).length;
    const first = Math.min(n, Math.max(0, Math.floor(Number(bindings[effect.bind]) || 0)));
    for (const [color, amount] of [[effect.first, first], [effect.second, n - first]]) if (amount) apply([{ kind: 'add-mana', amount, color, colorBind: null }]);
    return;
  }

  if (k === 'b182A-planar-die') { notes.push('The planar die is rolled. No plane is in this game, so nothing happens.'); }
}
