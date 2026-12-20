// Phase 15 batch 44 (agent A, second pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Liberty Prime: reminder text left " ." behind ("pay {E}{E} ."): rewriteB154A closes the gap, then the older "sacrifice it unless you pay" reads.
//  - Dreadhorde Arcanist: "you may cast target instant or sorcery card with mana value less than or equal to this creature's power from your
//    graveyard without paying its mana cost. If that spell would be put into your graveyard, exile it instead." (the power is read when the
//    target is chosen: requirements.js limit; the cast itself is the older cast-from-graveyard effect)
//  - Gryff's Boon: "Return this card from your graveyard to the battlefield attached to target creature."
//  - Hive of the Eye Tyrant: "Until end of turn, this land becomes a 3/3 black Beholder creature with menace and "<ability>" It's still a land."
//  - Great Hall of the Biblioplex: "If this land isn't a creature, it becomes a 2/4 Wizard creature with "<ability>" It's still a land." (no duration)
//  - Pumpkin Bombs: "Draw three cards, then put a fuse counter on this artifact. It deals damage equal to the number of fuse counters on it to
//    target opponent. They gain control of this artifact." ("they" is the opponent that was targeted)
//  - Beatrix, Loyal General / Battlefield Improvisation: "(you may) attach any number of Equipment you control to target creature you control" /
//    "Target creature gets +2/+2 until end of turn. If that creature is attacking, you may attach any number of Equipment you control to it."
//    (the Equipment are chosen as it resolves; the choice is only asked when the creature is attacking, for the second card)
//  - Confiscation Coup: "Choose target artifact or creature. You get {E}{E}{E}{E}, then you may pay an amount of {E} equal to that permanent's mana value.
//    If you do, gain control of it." (asked as it resolves: the four new energy counts, the mana value is the target's as it resolves)
//  - Yennett, Cryptic Sovereign: "Reveal the top card of your library. You may cast it without paying its mana cost if its mana value is odd.
//    If you don't cast it, draw a card." (the choice is asked at resolution, after the card is shown)
import { locateCardInGame, definitionFor, moveCard, cardMatchesFilter } from './effects.js';
import { applyReturnAttachedB114 } from './effects-b114.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelf = (w, sourceName) => /^(?:this creature|this permanent|SELFNAME)$/i.test(w) || (!!sourceName && String(w).toLowerCase() === String(sourceName).toLowerCase());
const mvOf = (game, card) => { const d = definitionFor(game, card); return Number(d?.manaValue ?? d?.cmc ?? 0); };

/** Text rewrite: a closing reminder leaves "{E}{E} ." behind; close the gap so the sentence reads as before. */
export function rewriteB154A(text) {
  if (typeof text !== 'string') return text;
  const t = text.replace(/\} +\([^()]*\)(?=\.|\s|$)/g, '}');   // a reminder right after a cost symbol ("pay {E}{E} (two energy counters).")
  return /\} +\.(?:\s|$)/.test(t) ? t.replace(/\} +\.(?=\s|$)/g, '}.') : t;
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB154A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!s) return null;
  // Liberty Prime: the cost is energy, not mana: ops.js asks "pay N energy?" for may-pay { energy } and effects.js takes the counters
  if ((m = s.match(/^sacrifice (it|this creature|.+?) unless you pay ((?:\{E\})+)\.?$/i)) && (isSelf(m[1], sourceName) || (/^it$/i.test(m[1]) && /^Liberty Prime, Recharged$/i.test(sourceName))))
    return done([{ kind: 'may-pay', cost: '', lifeCost: 0, energy: (m[2].match(/\{E\}/gi) || []).length, skip: 1, invert: true }, { kind: 'sacrifice', bind: 'sourceId' }]);
  // Gryff's Boon (an Aura card that comes back attached to the chosen creature)
  if (/^return this card from your graveyard to the battlefield attached to target creature\.?(?: activate only as a sorcery\.?)?$/i.test(s))
    return done([{ kind: 'b154A-return-attached', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);
  // Dreadhorde Arcanist
  if ((m = s.match(/^you may cast target (instant or sorcery) card with mana value less than or equal to (this creature|.+?)'s power from your graveyard without paying its mana cost\. if that spell would be put into your graveyard, exile it instead\.?$/i)) && isSelf(m[2], sourceName))
    return done([{ kind: 'condition', test: 'chosen', bind: 'mayDo0', skip: 1 }, { kind: 'cast-from-graveyard', bind: 'grave0', free: true, thisTurn: false, exileInstead: true }], [
      { kind: 'yes-no', bind: 'mayDo0', label: 'cast an instant or sorcery card from your graveyard without paying its mana cost?' },
      { kind: 'graveyard-target', bind: 'grave0', scope: "target instant or sorcery card in your graveyard with mana value less than or equal to this creature's power", label: "target instant or sorcery card in your graveyard with mana value less than or equal to this creature's power" },
    ]);
  // Hive of the Eye Tyrant: the animation (read through the plain keyword wording) plus a quoted ability the land has until end of turn
  if (compileFn && (m = s.match(/^(until end of turn, this land becomes an? [^"]*?) with ([a-z ]+?) and "([^"]+)"( it's still an? [a-z]+\.?)?\.?$/i))) {
    const a = compileFn(`${m[1]} with ${m[2]}.${m[4] ? ` ${m[4].trim()}` : ''}`.replace(/\.\.$/, '.'), { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'animate' || a.effects[0].bind !== 'sourceId' || a.requirements.length || a.effects[0].keywords?.length !== 1) return null;
    return done([a.effects[0], { kind: 'grant-text', bind: 'sourceId', texts: [m[3]], until: 'turn' }]);
  }
  // Great Hall of the Biblioplex: not "until end of turn": the land stays a creature
  if (compileFn && (m = s.match(/^if this land isn't a creature, it becomes (an? \d+\/\d+ [A-Z][a-z]+ creature) with "([^"]+)"( it's still an? [a-z]+\.?)?\.?$/i))) {
    const a = compileFn(`If this land isn't a creature, it becomes ${m[1]}.${m[3] ? ` ${m[3].trim()}` : ''}`.replace(/\.\.$/, '.'), { sourceName });
    const [c0, an] = a.effects || [];
    if (!ok(a) || a.effects.length !== 2 || c0.kind !== 'condition' || c0.test !== 'b114-src-creature' || !c0.not || an.kind !== 'animate' || an.expires || a.requirements.length || an.keywords?.length) return null;
    return done([{ ...c0, skip: 2 }, { ...an, bind: 'sourceId' }, { kind: 'grant-text', bind: 'sourceId', texts: [m[2]], until: 'permanent' }]);
  }
  // Pumpkin Bombs
  if (compileFn && (m = s.match(/^(draw three cards, then put a fuse counter on this artifact\.) it deals (damage equal to the number of fuse counters on it to target opponent\.) they gain control of this artifact\.?$/i))) {
    const a = compileFn(`${m[1]} This artifact deals ${m[2]}`, { sourceName });
    const dmg = (a.effects || [])[3];
    if (!ok(a) || a.effects.length !== 4 || a.effects[0].kind !== 'draw' || a.effects[1].kind !== 'counter' || dmg.kind !== 'damage' || a.requirements.length !== 1 || a.requirements[0].scope !== 'target opponent') return null;
    return done([...a.effects, { kind: 'b101-give-control', playerBind: dmg.bind }], a.requirements);
  }
  // Confiscation Coup
  if ((m = s.match(/^choose target (artifact or creature)\. you get ((?:\{E\})+), then you may pay an amount of \{E\} equal to that permanent's mana value\. if you do, gain control of it\.?$/i))) {
    const n = (m[2].match(/\{E\}/gi) || []).length;
    return done([{ kind: 'player-counter', counter: 'energy', amount: n }, { kind: 'b154A-energy-control', bind: 'target0', pay: 'energyPay0' }], [
      { kind: 'target', bind: 'target0', scope: 'target artifact or creature', label: 'target artifact or creature' },
      { kind: 'b154A-energy-pay', bind: 'energyPay0', targetBind: 'target0', gain: n },
    ]);
  }
  // Beatrix, Loyal General
  if (/^(?:you may )?attach any number of equipment you control to target creature you control\.?$/i.test(s))
    return done([{ kind: 'b154A-attach-many', bind: 'target0', pick: 'equipPick0' }], [
      { kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control' },
      { kind: 'b154A-pick-equipment', bind: 'equipPick0' },
    ]);
  // Battlefield Improvisation
  if (compileFn && (m = s.match(/^(target creature gets [+-]\d+\/[+-]\d+ until end of turn\.) if that creature is attacking, you may attach any number of equipment you control to it\.?$/i))) {
    const a = compileFn(m[1], { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'pump' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || a.requirements[0].bind !== a.effects[0].bind) return null;
    return done([a.effects[0], { kind: 'b154A-attach-many', bind: a.effects[0].bind, pick: 'equipPick0', onlyAttacking: true }], [...a.requirements, { kind: 'b154A-pick-equipment', bind: 'equipPick0', onlyAttackingBind: a.effects[0].bind }]);
  }
  // Yennett, Cryptic Sovereign
  if (/^reveal the top card of your library\. you may cast it without paying its mana cost if its mana value is odd\. if you don't cast it, draw a card\.?$/i.test(s))
    return done([{ kind: 'b154A-reveal-cast', bind: 'revealCast0' }], [{ kind: 'b154A-reveal-cast', bind: 'revealCast0', parity: 'odd' }]);
  return null;
}

/** Effects made here (effects.js dispatches every kind that starts with "b154A-" to this function). Returns true when handled. */
export function applyB154A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b154A-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  if (k === 'b154A-return-attached') {
    applyReturnAttachedB114(game, controllerId, { ...bindings, eventCard: bindings[effect.bind] }, notes, emit);
    return true;
  }
  if (k === 'b154A-attach-many') {
    const host = locateCardInGame(game, bindings[effect.bind]);
    const ids = [].concat(bindings[effect.pick] || []);
    if (!host || host.zone !== 'battlefield' || !cardMatchesFilter(game, host.card, 'creature')) { if (ids.length) notes.push('That creature is no longer on the battlefield, so nothing is attached.'); return true; }
    if (effect.onlyAttacking && !(game.combatState?.attackers || []).some(a => a.instanceId === host.card.instanceId)) { notes.push('That creature is not attacking, so nothing is attached.'); return true; }
    for (const id of ids) {
      const eq = locateCardInGame(game, id);
      if (!eq || eq.zone !== 'battlefield' || !cardMatchesFilter(game, eq.card, 'equipment') || (eq.card.controllerId || eq.player?.playerId) !== controllerId || eq.card.instanceId === host.card.instanceId) continue;
      applyFx([{ kind: 'attach', equipmentId: eq.card.instanceId, creatureId: host.card.instanceId }]);
    }
    return true;
  }
  if (k === 'b154A-energy-control') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (bindings[effect.pay] !== 'pay') { notes.push('No energy was paid.'); return true; }
    if (!hit || hit.zone !== 'battlefield') { notes.push('That permanent is gone, so nothing is paid.'); return true; }
    const mv = mvOf(game, hit.card);
    me.counters = me.counters || {};
    if (Number(me.counters.energy || 0) < mv) { notes.push('Not enough energy to pay.'); return true; }
    me.counters.energy = Number(me.counters.energy || 0) - mv;
    notes.push(`${me.displayName} pays ${mv} energy.`);
    applyFx([{ kind: 'gain-control', bind: effect.bind, untilEndOfTurn: false }]);
    return true;
  }
  if (k === 'b154A-reveal-cast') {
    const r = bindings[effect.bind] || {};
    const hit = r.hit ? locateCardInGame(game, r.hit) : null;
    if (!hit || hit.zone !== 'remainingLibrary') { notes.push(`${me?.displayName || 'You'} reveal no card.`); return true; }
    const name = definitionFor(game, hit.card)?.name || 'the card';
    if (r.cast) {
      moveCard(game, hit.card.instanceId, 'exile', { onEvent: emit });   // a stop on the way: the free cast starts from exile
      game.flow = game.flow || {};
      game.flow.freeCast = { playerId: controllerId, instanceId: hit.card.instanceId };
      bindings.lastMoved = [hit.card.instanceId];
      notes.push(`${me?.displayName || 'You'} reveal ${name} and cast it without paying its mana cost.`);
    } else {
      notes.push(`${me?.displayName || 'You'} reveal ${name} and don't cast it.`);
      applyFx([{ kind: 'draw', scope: 'you', amount: 1 }]);
    }
    return true;
  }
  return false;
}

/** Questions asked while the effect resolves (effects-catalog.js passes every unknown requirement kind through here). */
export function gatherB154A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind === 'b154A-pick-equipment') {
    const me = ctx?.player;
    if (req.onlyAttackingBind && !(game.combatState?.attackers || []).some(a => a.instanceId === bindings[req.onlyAttackingBind])) { bindings[req.bind] = []; return true; }   // "if that creature is attacking": nothing to ask
    const hostId = bindings[req.onlyAttackingBind] || bindings.target0;
    const rows = (me?.deck?.battlefield || []).filter(c => (c.controllerId || me.playerId) === me.playerId && c.instanceId !== hostId && /\bEquipment\b/.test(String(util.defOf(game, c)?.typeLine || '')));
    if (!rows.length) { bindings[req.bind] = []; return true; }
    bindings[req.bind] = [].concat(ask(key, () => ({ ...base, cancellable: false, kind: 'choose-many', title, prompt: 'Choose any number of Equipment you control to attach (or none).', options: rows.map(c => util.cardOption(game, c, me, 'Equipment you control')), min: 0, max: rows.length })) || []);
    return true;
  }
  if (req.kind === 'b154A-energy-pay') {
    const me = ctx?.player, hit = locateCardInGame(game, bindings[req.targetBind]);
    if (!hit || hit.zone !== 'battlefield') { bindings[req.bind] = 'no'; return true; }
    const d = util.defOf(game, hit.card), mv = Number(d?.manaValue ?? d?.cmc ?? 0), have = Number(me?.counters?.energy || 0) + Number(req.gain || 0);
    if (mv > have) { bindings[req.bind] = 'no'; return true; }   // cannot pay: nothing to ask
    bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: `${ctx.sourceName} — ${d?.name}`, prompt: `Pay ${mv} energy (you will have ${have}) to gain control of ${d?.name}?`, options: [{ id: 'pay', label: `Pay ${mv} energy` }, { id: 'no', label: 'Don\u2019t pay' }] })) === 'pay' ? 'pay' : 'no';
    return true;
  }
  if (req.kind !== 'b154A-reveal-cast') return false;
  const player = ctx?.player;
  const top = (player?.deck?.remainingLibrary || [])[0];
  if (!top) { bindings[req.bind] = { hit: null, cast: false }; return true; }
  const d = util.defOf(game, top), mv = Number(d?.manaValue ?? d?.cmc ?? 0);
  const isLand = /\bLand\b/.test(String(d?.typeLine || ''));
  const allowed = !isLand && (req.parity === 'odd' ? mv % 2 === 1 : true);
  const cast = allowed ? ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: `${ctx.sourceName} — ${d?.name}`, definitionId: top.definitionId, prompt: `You reveal ${d?.name} (mana value ${mv}). Cast it without paying its mana cost?`, options: [{ id: 'cast', label: `Cast ${d?.name} free` }, { id: 'no', label: 'Don\u2019t cast it' }] })) === 'cast' : false;
  bindings[req.bind] = { hit: top.instanceId, cast };
  return true;
}
