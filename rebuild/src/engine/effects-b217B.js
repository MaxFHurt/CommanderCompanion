// Card rules batch 107 (agent B, seventh pass, last rows). All code here; other files have only hook lines. Every reader matches
// its whole wording. Choices made as the spell or ability resolves are asked by gatherB217B (hooked in ops.js).
//  Cloudform, Lightform, Rageform; Devouring Rage; Inquisitor's Snare; Rhystic Circle; Echo Chamber; Ley Line; Temporal
//  Firestorm; Sword of the Ages (the "any number of creatures" cost is paid in ops.js); Anthropede; Evershrike; Carry Away;
//  Traveling Plague.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { manifestInto } from './effects-b142A.js';
import { attach } from '../game/attachments.js';
import { candidatesFor } from '../game/requirements.js';
import { cardHasKeyword } from './combat.js';
import { enchantTarget } from '../game/attachments.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.$/, '').toLowerCase();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const front = d => String(d?.typeLine || '').split('//')[0];
const typesOf = d => front(d).split('\u2014')[0];
const nameOf = (game, c) => definitionFor(game, c)?.name || 'Card';

const AURA_MANIFEST = /^it becomes an aura with enchant creature\. manifest the top card of your library and attach (?:this enchantment|this aura|it) to it$/;
const RAGE = /^(?:as an additional cost to cast this spell, you may sacrifice any number of spirits\.\n)?target creature gets \+3\/\+0 until end of turn\. for each spirit sacrificed this way, that creature gets an additional \+3\/\+0 until end of turn$/;
const SNARE = 'prevent all damage target attacking or blocking creature would deal this turn. if that creature is black or red, destroy it';
const CIRCLE = 'any player may pay {1}. if no one does, the next time a source of your choice would deal damage to you this turn, prevent that damage';
const ECHO = /^an opponent chooses target creature they control\. create a token that's a copy of that creature\. that token gains haste until end of turn\. exile the token at the beginning of the next end step(?:\. activate only as a sorcery)?$/;
const LEY = 'that player may put a +1/+1 counter on target creature of their choice';
const FIRESTORM = /^(?:kicker [^\n]*\n)?choose up to x creatures and\/or planeswalkers you control, where x is the number of times this spell was kicked\. those permanents phase out\.\s*temporal firestorm deals 5 damage to each creature and each planeswalker$/;
const AGES = /^this artifact deals x damage to any target, where x is the total power of the creatures sacrificed (?:as a cost|this way), then exile this artifact and those creature cards$/;

const ANTHROPEDE = 'you may discard a card or pay {2}. when you do, destroy target room';
const EVERSHRIKE = /^return this card from your graveyard to the battlefield\. you may put an aura card with mana value x or less from your hand onto the battlefield attached to it\. if you don't, exile this creature$/;
const CARRY = 'unattach enchanted equipment';
const PLAGUE = /^that creature's controller returns this aura from its owner's graveyard to the battlefield$/;

/** Whole-text readers. Returns a compile result or null. */
export function wholeB217B(text, compileFn, sourceName = '') {
  const s = norm(text), name = String(sourceName || '');
  if (!s) return null;
  if (AURA_MANIFEST.test(s)) return done([{ kind: 'b217B-aura-manifest' }]);
  if (name === 'Devouring Rage' && RAGE.test(s)) {
    const r = compileFn('Target creature gets +3/+0 until end of turn.');
    return ok(r) && r.requirements.length === 1 && r.requirements[0].kind === 'target' ? done([{ kind: 'b217B-rage', bind: r.requirements[0].bind }], r.requirements) : null;
  }
  if (s === SNARE) {
    const r = compileFn('Prevent all damage target creature would deal this turn.');
    if (!ok(r) || r.requirements.length !== 1 || r.effects[0].kind !== 'b115B-shield') return null;
    const q = { ...r.requirements[0], scope: 'target attacking or blocking creature', label: 'target attacking or blocking creature' };
    return done([r.effects[0], { kind: 'b217B-snare', bind: q.bind }], [q]);
  }
  if (s === CIRCLE) {
    const r = compileFn('The next time a source of your choice would deal damage to you this turn, prevent that damage.');
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'b110-prevent-from'
      ? done([{ kind: 'b190C-anypay', bind: 'b190C-anypay', cost: '{1}', skip: 1 }, r.effects[0]], [...r.requirements, { kind: 'b190C-anypay', bind: 'b190C-anypay', cost: '{1}' }]) : null;
  }
  if (ECHO.test(s)) {
    return done([{ kind: 'b217B-echo', bind: 'oppPick0' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'The opponent who chooses' }, { kind: 'b164B-opp-creature', bind: 'oppPick0', playerBind: 'player0' }]);
  }
  if (s === LEY) return done([{ kind: 'b217B-ley', bind: 'leyB217B' }]);
  if (name === 'Temporal Firestorm' && FIRESTORM.test(s)) {
    const r = compileFn('This spell deals 5 damage to each creature and each planeswalker.');
    return ok(r) && !r.requirements.length ? done([{ kind: 'b217B-phase-mine', bind: 'phaseB217B' }, ...r.effects]) : null;
  }
  if (name === 'Sword of the Ages' && AGES.test(s)) {
    const r = compileFn('This artifact deals 2 damage to any target.');
    return ok(r) && r.requirements.length === 1 && r.requirements[0].kind === 'target' ? done([{ kind: 'b217B-ages', bind: r.requirements[0].bind }], r.requirements) : null;
  }
  if (name === 'Anthropede' && s === ANTHROPEDE) return done([{ kind: 'b217B-anthropede', bind: 'roomB217B' }]);
  if (name === 'Evershrike' && EVERSHRIKE.test(s)) return done([{ kind: 'b217B-evershrike', bind: 'auraB217B' }]);
  if (name === 'Carry Away' && s === CARRY) return done([{ kind: 'b217B-unattach' }]);
  if (name === 'Traveling Plague' && PLAGUE.test(s)) return done([{ kind: 'b217B-plague', bind: 'hostB217B' }]);
  return null;
}

/** ops.js: choices made as the spell or ability resolves. */
export function gatherB217B(game, top, you, bindings, ask, pay) {
  for (const e of top.effects || []) {
    const source = top.name || top.sourceName || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    if (e?.kind === 'b217B-ley') {
      bindings[e.bind] = null;
      const who = playerOf(game, bindings.eventPlayer);
      if (!who || who.eliminated) continue;
      const src = onField(game, bindings.sourceId)?.card || null;
      const rows = candidatesFor(game, { kind: 'target', bind: e.bind, scope: 'target creature', label: 'target creature' }, { player: who, card: src, source: src })
        .map(x => onField(game, x.id || x.instanceId || x)?.card).filter(Boolean);
      if (!rows.length) continue;
      const pick = ask('b217B:ley', () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt: 'You may put a +1/+1 counter on target creature of your choice.', options: [{ id: 'none', label: 'No counter' }, ...rows.map(opt)] }));
      bindings[e.bind] = rows.some(c => c.instanceId === pick) ? pick : null;
    } else if (e?.kind === 'b217B-anthropede') {
      bindings[e.bind] = null;
      const plan = pay.plan(you, '{2}');
      const how = ask('b217B:anthropede', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt: 'You may discard a card or pay {2}. When you do, destroy target Room.', options: [{ id: 'none', label: 'Neither' }, ...(plan.ok ? [{ id: 'pay', label: 'Pay {2}' }] : []), ...(you.deck.hand || []).map(c => ({ ...opt(c), label: `Discard ${nameOf(game, c)}` }))] }));
      const card = (you.deck.hand || []).find(c => c.instanceId === how);
      if (how === 'pay' && plan.ok) pay.commit(you, pay.plan(you, '{2}'), `${you.displayName} pays {2} (${source}).`);
      else if (card) bindings.discardB217B = card.instanceId;
      else continue;
      const rooms = (game.players || []).flatMap(p => (p.deck.battlefield || []).filter(c => {
        const d = definitionFor(game, c);
        return /\bRoom\b/.test(String(d?.typeLine || '')) && !c.phasedOut && !cardHasKeyword(c, d, 'Shroud', game) && !(p.playerId !== you.playerId && cardHasKeyword(c, d, 'Hexproof', game));
      }));
      if (!rooms.length) continue;
      const pick = rooms.length === 1 ? rooms[0].instanceId : ask('b217B:room', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt: 'Destroy target Room.', options: rooms.map(opt) }));
      bindings[e.bind] = rooms.some(c => c.instanceId === pick) ? pick : rooms[0].instanceId;
    } else if (e?.kind === 'b217B-evershrike') {
      bindings[e.bind] = null;
      const x = Number(bindings.X || 0);
      if (locateCardInGame(game, bindings.sourceId)?.zone !== 'graveyard') continue;
      const rows = (you.deck.hand || []).filter(c => {
        const d = definitionFor(game, c);
        return /^(?:creature|creature you control|permanent)$/.test(enchantTarget(d) || '') && Number(d?.manaValue ?? d?.cmc ?? 0) <= x;
      });
      if (!rows.length) continue;
      const pick = ask('b217B:shrike', () => ({ playerId: you.playerId, cancellable: false, private: true, kind: 'choose-one', source, title: source, prompt: `You may put an Aura card with mana value ${x} or less from your hand onto the battlefield attached to it. If you don't, it is exiled.`, options: [{ id: 'none', label: 'No Aura' }, ...rows.map(opt)] }));
      bindings[e.bind] = rows.some(c => c.instanceId === pick) ? pick : null;
    } else if (e?.kind === 'b217B-plague') {
      bindings[e.bind] = null;
      const who = playerOf(game, bindings.eventPlayer);
      if (!who || who.eliminated || locateCardInGame(game, bindings.sourceId)?.zone !== 'graveyard') continue;
      const rows = (game.players || []).flatMap(p => p.deck.battlefield || []).filter(c => !c.phasedOut && /\bCreature\b/.test(typesOf(definitionFor(game, c))));
      if (!rows.length) continue;
      const pick = rows.length === 1 ? rows[0].instanceId : ask('b217B:plague', () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt: 'Choose the creature the returning Aura enchants.', options: rows.map(opt) }));
      bindings[e.bind] = rows.some(c => c.instanceId === pick) ? pick : rows[0].instanceId;
    } else if (e?.kind === 'b217B-phase-mine') {
      bindings[e.bind] = [];
      const max = Number(top.kickCount || 0);
      const rows = (you.deck.battlefield || []).filter(c => !c.phasedOut && /\b(?:Creature|Planeswalker)\b/.test(typesOf(definitionFor(game, c))));
      if (!max || !rows.length) continue;
      const picks = [].concat(ask('b217B:phase', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-many', source, title: source, prompt: `Choose up to ${max} creature${max === 1 ? '' : 's'} and/or planeswalkers you control to phase out.`, min: 0, max: Math.min(max, rows.length), options: rows.map(opt) })) || []);
      bindings[e.bind] = picks.filter(id => rows.some(c => c.instanceId === id)).slice(0, max);
    }
  }
}

export function applyB217B(game, controllerId, effect, bindings, notes, run, emit) {
  const you = playerOf(game, controllerId);
  if (effect.kind === 'b217B-aura-manifest') {
    const me = onField(game, bindings.sourceId);
    const id = you?.deck?.remainingLibrary?.[0]?.instanceId || null;
    if (me) (me.card.temporaryEffects = me.card.temporaryEffects || []).push({ kind: 'animate', power: null, toughness: null, addTypes: [], subtypes: ['Aura'], keywords: [], colors: null, expires: null });
    if (id) { manifestInto(game, you, id, emit, bindings); notes.push('The top card of the library is manifested.'); }
    if (!me) return;
    if (id && onField(game, id)) {
      attach(game, me.card.instanceId, id);
      emit({ type: 'attached', sourceId: me.card.instanceId, hostId: id, typeLine: definitionFor(game, me.card)?.typeLine || '', controllerId });
    } else {   // an Aura attached to nothing goes to its owner's graveyard
      moveCard(game, me.card.instanceId, 'graveyard', { onEvent: emit });
      notes.push(`${nameOf(game, me.card)} has nothing to enchant and goes to the graveyard.`);
    }
    return;
  }
  if (effect.kind === 'b217B-rage') {
    if (!onField(game, bindings[effect.bind])) return;
    const n = 1 + Number(bindings.sacCountB210A || 0);
    run([{ kind: 'pump', bind: effect.bind, power: 3 * n, toughness: 0, expires: 'cleanup' }]);
    return;
  }
  if (effect.kind === 'b217B-snare') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) return;
    const d = definitionFor(game, h.card);
    const colors = d?.colors || [];
    if (colors.includes('B') || colors.includes('R')) run([{ kind: 'destroy', bind: effect.bind }]);
    return;
  }
  if (effect.kind === 'b217B-echo') {
    if (!onField(game, bindings[effect.bind])) { notes.push('No creature was chosen.'); return; }
    bindings.lastCreated = [];
    run([{ kind: 'copy-token', bind: effect.bind }]);
    const made = [...(bindings.lastCreated || [])].filter(id => onField(game, id));
    if (!made.length) return;
    for (const id of made) { const c = onField(game, id).card; (c.temporaryEffects = c.temporaryEffects || []).push({ kind: 'keyword', keyword: 'Haste', enabled: true, expires: 'cleanup' }); }
    run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: String(game.phase) !== 'end-step' }, effects: [{ kind: 'exile-ids', fromBind: '__recent' }], requirements: [] }], { __recent: made });
    return;
  }
  if (effect.kind === 'b217B-ley') {
    if (onField(game, bindings[effect.bind])) run([{ kind: 'counter', bind: effect.bind, counter: '+1/+1', amount: 1 }]);
    return;
  }
  if (effect.kind === 'b217B-phase-mine') {
    for (const id of bindings[effect.bind] || []) if (onField(game, id)) run([{ kind: 'phase-out', single: 'b217Bphase' }], { b217Bphase: id });
    return;
  }
  if (effect.kind === 'b217B-anthropede') {
    if (bindings.discardB217B) run([{ kind: 'b217B-discard' }]);
    if (onField(game, bindings[effect.bind])) run([{ kind: 'destroy', bind: effect.bind }]);
    return;
  }
  if (effect.kind === 'b217B-discard') {
    const h = locateCardInGame(game, bindings.discardB217B);
    if (h?.zone === 'hand') { notes.push(`${nameOf(game, h.card)} is discarded.`); moveCard(game, h.card.instanceId, 'graveyard', { onEvent: emit }); emit({ type: 'discard', playerId: controllerId, sourceId: h.card.instanceId, definitionId: h.card.definitionId, typeLine: definitionFor(game, h.card)?.typeLine || '' }); }
    return;
  }
  if (effect.kind === 'b217B-evershrike') {
    const me = locateCardInGame(game, bindings.sourceId);
    if (me?.zone !== 'graveyard') return;
    moveCard(game, bindings.sourceId, 'battlefield', { controllerId, onEvent: emit });
    const aura = bindings[effect.bind];
    if (aura && locateCardInGame(game, aura)?.zone === 'hand' && onField(game, bindings.sourceId)) {
      moveCard(game, aura, 'battlefield', { controllerId, onEvent: emit });
      attach(game, aura, bindings.sourceId);
      emit({ type: 'attached', sourceId: aura, hostId: bindings.sourceId, typeLine: definitionFor(game, onField(game, aura).card)?.typeLine || '', controllerId });
      notes.push('It returns with the Aura attached.');
    } else if (onField(game, bindings.sourceId)) {
      moveCard(game, bindings.sourceId, 'exile', { onEvent: emit });
      notes.push('No Aura was put onto it, so it is exiled.');
    }
    return;
  }
  if (effect.kind === 'b217B-unattach') {
    const me = onField(game, bindings.sourceId), eq = me && onField(game, me.card.attachedTo);
    if (eq?.card.attachedTo) { attach(game, eq.card.instanceId, null); notes.push(`${nameOf(game, eq.card)} becomes unattached.`); }
    return;
  }
  if (effect.kind === 'b217B-plague') {
    const me = locateCardInGame(game, bindings.sourceId), host = bindings[effect.bind];
    if (me?.zone !== 'graveyard' || !onField(game, host)) return;
    moveCard(game, bindings.sourceId, 'battlefield', { controllerId: bindings.eventPlayer, onEvent: emit });
    attach(game, bindings.sourceId, host);
    emit({ type: 'attached', sourceId: bindings.sourceId, hostId: host, typeLine: definitionFor(game, onField(game, bindings.sourceId).card)?.typeLine || '', controllerId: bindings.eventPlayer });
    return;
  }
  if (effect.kind === 'b217B-ages') {
    const power = Math.max(0, Number(bindings.powerB217B || 0));
    if (power) run([{ kind: 'damage', amount: power, bind: effect.bind, sourceName: 'Sword of the Ages' }]);
    for (const id of [bindings.sourceId, ...(bindings.idsB217B || [])]) {
      const h = id && locateCardInGame(game, id);
      if (h?.zone === 'graveyard') moveCard(game, id, 'exile', { onEvent: emit });
    }
  }
}
