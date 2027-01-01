// Card rules batch 102 (agent C): by-hand cards from the popularity list (tests/node/b410.mjs).
// Xolatoyac, Phoenix Chick, Rot Hulk, Myrkul's Edict, Disorder in the Court, Golden Argosy,
// Case of the Uneaten Feast, Calix (−3), Chandra, Legacy of Fire (0), Aberrant Return,
// Oath of Nissa, Tamiyo, the Moon Sage (−8), Arcbond.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as a spell or ability
// resolves are asked by gatherB212C (hooked in ops.js).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { candidatesFor } from '../game/requirements.js';
import { applyB128C } from './effects-b128C.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\u2019/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const head = d => String(d?.typeLine || '').split(' // ')[0].split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const END_STEP = { event: 'end-step', whose: 'any', sameTurn: true };
const returnLater = (ids) => ({ kind: 'delay', when: END_STEP, effects: [{ kind: 'b212C-return', ids }], requirements: [] });

export function wholeB212C(text, c) {
  const s = norm(text), l = s.toLowerCase();
  // Xolatoyac (the same lasting Island type as Aquitect's Will, effects-b182C.js)
  if (l === 'put a flood counter on target land. that land is an island in addition to its other types for as long as it has a flood counter on it') {
    const a = c('Put a flood counter on target land.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'counter' || a.requirements.length !== 1) return null;
    return done([a.effects[0], { kind: 'b182C-flood', bind: a.effects[0].bind }], a.requirements);
  }
  // Phoenix Chick
  if (l === 'you may pay {r}{r}. if you do, return this card from your graveyard to the battlefield tapped and attacking with a +1/+1 counter on it') {
    const a = c('You may pay {R}{R}. If you do, draw a card.');
    if (!ok(a) || a.effects[0]?.kind !== 'may-pay') return null;
    return done([a.effects[0], { kind: 'b160A-return-self-attacking' }, { kind: 'b212C-counter-self' }]);
  }
  // Rot Hulk
  if (l === 'return up to x target zombie cards from your graveyard to the battlefield, where x is the number of opponents you have')
    return done([{ kind: 'graveyard-to-battlefield-many', bind: 'graveMulti212C', tapped: false }], [{ kind: 'graveyard-multi', bind: 'graveMulti212C', filter: 'Zombie', maxExpr: { kind: 'opponents' }, max: 0, min: 0, label: 'up to one Zombie card for each opponent in your graveyard' }]);
  // Myrkul's Edict
  if (/^roll a d20\.?¦1-9¦choose an opponent\. that player sacrifices a creature of their choice\.¦10-19¦each opponent sacrifices a creature of their choice\.¦20(?:-20)?¦each opponent sacrifices a creature with the greatest power among creatures that player controls$/.test(l))
    return done([{ kind: 'b212C-edict', bind: 'edict212C' }]);
  // Disorder in the Court
  if (l === "exile x target creatures, then investigate x times. return the exiled cards to the battlefield tapped under their owners' control at the beginning of the next end step") {
    const a = c('Exile X target creatures, then investigate X times.');
    if (!ok(a) || a.effects[0]?.kind !== 'exile-many' || a.effects.length !== 2) return null;
    return done([...a.effects, { kind: 'b212C-exiled-return', bind: a.effects[0].bind }], a.requirements);
  }
  // Golden Argosy
  if (l === "exile each creature that crewed it this turn. return them to the battlefield tapped under their owner's control at the beginning of the next end step")
    return done([{ kind: 'b212C-argosy' }]);
  // Case of the Uneaten Feast
  if (/^creature cards in your graveyard gain "you may cast (?:this card|it) from your graveyard" until end of turn$/.test(l))
    return done([{ kind: 'b212C-gy-permit' }]);
  // Calix, Destiny's Hand
  if (l === "exile target creature or enchantment you don't control until target enchantment you control leaves the battlefield")
    return done([{ kind: 'b212C-calix', bind: 'target0', anchor: 'target1' }], [
      { kind: 'target', bind: 'target0', scope: "target creature or enchantment you don't control", label: "target creature or enchantment you don't control" },
      { kind: 'target', bind: 'target1', scope: 'target enchantment you control', label: 'target enchantment you control (the exile lasts while it stays)' }]);
  // Chandra, Legacy of Fire
  if (l === 'remove a loyalty counter from each of any number of permanents you control. exile that many cards from the top of your library. you may play them this turn')
    return done([{ kind: 'b212C-chandra', bind: 'chandra212C' }]);
  // Aberrant Return
  if (l === 'put one, two, or three target creature cards from graveyards onto the battlefield under your control. each of them enters with an additional -1/-1 counter on it')
    return done([{ kind: 'b212C-aberrant', bind: 'aberrant212C' }], [{ kind: 'b101-gy-cards', b212C: true, bind: 'aberrant212C', label: 'one, two, or three target creature cards from graveyards' }]);
  // Oath of Nissa (the second line is a permission: casting.js anyColorB212C)
  if (/^look at the top three cards of your library\. you may reveal a creature, land, or planeswalker card from among them and put it into your hand\. put the rest on the bottom of your library in any order\. you may spend mana as though it were mana of any color to cast planeswalker spells$/.test(l)) {
    const a = c(s.replace(/\. You may spend mana as though it were mana of any color to cast planeswalker spells$/i, '.'));
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'dig') return null;
    return done(a.effects, a.requirements);
  }
  // Tamiyo, the Moon Sage
  if (l === 'you get an emblem with "you have no maximum hand size" and "whenever a card is put into your graveyard from anywhere, you may return it to your hand."' || l === 'you get an emblem with "you have no maximum hand size" and "whenever a card is put into your graveyard from anywhere, you may return it to your hand"')
    return done([{ kind: 'no-max-hand-size' }, { kind: 'emblem', text: 'Whenever a card is put into your graveyard from anywhere, you may return it to your hand.' }]);
  // Arcbond
  if (l === 'choose target creature. whenever that creature is dealt damage this turn, it deals that much damage to each other creature and each player')
    return done([{ kind: 'b212C-arcbond', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);
  return null;
}

// --- Oath of Nissa ------------------------------------------------------------------------------------------------------
/** casting.js castModes: with Oath of Nissa, mana of any kind pays the coloured symbols of planeswalker spells. */
export function anyColorB212C(game, player, def) {
  if (!/\bPlaneswalker\b/.test(head(def))) return false;
  return (player.deck?.battlefield || []).some(c => /^You may spend mana as though it were mana of any color to cast planeswalker spells\.?\s*$/m.test(String(definitionFor(game, c)?.oracleText || '')));
}

// --- Choices made as it resolves ----------------------------------------------------------------------------------------
// The die is not Math.random here: the choices replay this step, so the roll is taken from the stack object's own id.
function rollB212C(game, top) {
  const s = `${top.id || ''}|${top.card?.instanceId || ''}|${game.turnNumber}|${(game.log || []).length}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return 1 + ((h >>> 0) % 20);
}
const creaturesOf = (game, p) => (p.deck?.battlefield || []).filter(c => /\bCreature\b/.test(head(definitionFor(game, c))));

export function gatherB212C(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b212C-'))) {
    const source = top.name || top.sourceName || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: nameOf(game, c), sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, who, prompt, options, extra = {}) => ask(`b212C:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt, options, ...extra }));
    if (e.kind === 'b212C-edict') {
      const roll = bindings.d20B212C = bindings.forceD20B212C || rollB212C(game, top);
      const opponents = (game.players || []).filter(p => !p.eliminated && p.playerId !== you.playerId);
      let hit = opponents;
      if (roll <= 9) {
        const id = opponents.length === 1 ? opponents[0].playerId : choose('who', you, `You rolled ${roll}. Choose an opponent to sacrifice a creature.`, opponents.map(p => ({ id: p.playerId, label: p.displayName })));
        hit = opponents.filter(p => p.playerId === id);
      }
      const picks = [];
      for (const p of hit) {
        let rows = creaturesOf(game, p);
        if (roll === 20 && rows.length) { const pw = c => effectivePower(c, definitionFor(game, c), game), top_ = Math.max(...rows.map(pw)); rows = rows.filter(c => pw(c) === top_); }
        if (!rows.length) continue;
        const id = rows.length === 1 ? rows[0].instanceId : choose(`sac:${p.playerId}`, p, `You rolled ${roll}: ${p.displayName}, choose a creature to sacrifice.`, rows.map(opt));
        if (rows.some(c => c.instanceId === id)) picks.push(id);
      }
      bindings[e.bind] = picks;
    }
    if (e.kind === 'b212C-chandra') {
      const rows = (you.deck.battlefield || []).filter(c => Number(c.counters?.loyalty || 0) > 0);
      const got = rows.length ? ask('b212C:loyalty', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-many', source, title: source, prompt: 'Remove a loyalty counter from any number of your permanents.', options: rows.map(opt), min: 0, max: rows.length })) : [];
      bindings[e.bind] = [].concat(got || []).filter(id => rows.some(c => c.instanceId === id));
    }
  }
}

/** effects-b101.js b101-gy-cards: Aberrant Return's one to three creature cards, from any graveyards. */
export function gatherGyB212C(game, ctx, req, bindings, ask, key, title, base, util) {
  const rows = (game.players || []).filter(p => !p.eliminated).flatMap(p => (p.deck.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature')).map(c => ({ c, p })));
  const got = rows.length ? ask(key, () => ({ ...base, kind: 'choose-many', title, prompt: `Choose ${req.label}.`, targeting: true, min: 1, max: Math.min(3, rows.length), options: rows.map(({ c, p }) => util.cardOption(game, c, p, `${p.displayName}'s graveyard`)) })) : [];
  bindings[req.bind] = [].concat(got || []).filter(id => rows.some(r => r.c.instanceId === id)).slice(0, 3);
  return true;
}

export function applyB212C(game, controllerId, effect, bindings, notes, applyFx, emit) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b212C-counter-self': {
      if (onField(game, bindings.sourceId)) applyFx([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }]);
      break;
    }
    case 'b212C-edict': {
      const roll = bindings.d20B212C;
      emit({ type: 'die-rolled', playerId: controllerId, controllerId, result: roll, amount: roll, sides: 20 });
      notes.push(`${me?.displayName} rolls a d20: ${roll}.`);
      if ((bindings[effect.bind] || []).length) applyFx([{ kind: 'sacrifice-chosen', bind: effect.bind }]);
      else notes.push('No creature is sacrificed.');
      break;
    }
    case 'b212C-exiled-return': {
      const ids = [].concat(bindings[effect.bind] || []).filter(id => locateCardInGame(game, id)?.zone === 'exile');
      if (ids.length) applyFx([returnLater(ids)]);
      break;
    }
    case 'b212C-return': {
      for (const id of effect.ids || []) {
        const h = locateCardInGame(game, id);
        if (!h || h.zone !== 'exile') continue;
        moveCard(game, id, 'battlefield', { controllerId: h.card.ownerId, tapped: true, onEvent: emit });
        notes.push(`${nameOf(game, h.card)} returns to the battlefield tapped.`);
      }
      break;
    }
    case 'b212C-argosy': {
      const src = locateCardInGame(game, bindings.sourceId)?.card;
      const crew = src?.crewedBy?.turn === game.turnNumber ? src.crewedBy.ids || [] : [];
      const out = [];
      for (const id of crew) {
        const h = onField(game, id);
        if (!h || !/\bCreature\b/.test(head(definitionFor(game, h.card)))) continue;
        const name = nameOf(game, h.card);
        moveCard(game, id, 'exile', { onEvent: emit });
        notes.push(`${name} is exiled.`);
        if (locateCardInGame(game, id)?.zone === 'exile') out.push(id);
      }
      if (out.length) applyFx([returnLater(out)]);
      break;
    }
    case 'b212C-gy-permit': {
      const rows = (me?.deck.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature'));
      for (const c of rows) c.graveyardCastPermission = { turn: game.turnNumber, playerId: controllerId };
      notes.push(`${me?.displayName} may cast ${rows.length} creature card(s) from their graveyard this turn.`);
      break;
    }
    case 'b212C-calix': {
      const target = bindings[effect.bind], anchor = onField(game, bindings[effect.anchor]);
      if (!anchor || (anchor.card.controllerId || anchor.player.playerId) !== controllerId || !isType(definitionFor(game, anchor.card), 'Enchantment')) { notes.push('The enchantment has left the battlefield: nothing is exiled.'); break; }
      const h = onField(game, target);
      if (!h) { notes.push('The target is no longer on the battlefield.'); break; }
      const name = nameOf(game, h.card);
      moveCard(game, target, 'exile', { onEvent: emit });
      const gone = locateCardInGame(game, target);
      if (gone?.zone !== 'exile') break;
      gone.card.exiledBy = anchor.card.instanceId;   // triggers.js returns it when the enchantment leaves
      anchor.card.untilLeavesExile = [...(anchor.card.untilLeavesExile || []), target];
      notes.push(`${name} is exiled until ${nameOf(game, anchor.card)} leaves the battlefield.`);
      break;
    }
    case 'b212C-chandra': {
      let n = 0;
      for (const id of [].concat(bindings[effect.bind] || [])) {
        const h = onField(game, id);
        if (!h || !(Number(h.card.counters?.loyalty || 0) > 0)) continue;
        h.card.counters.loyalty -= 1; n++;
      }
      notes.push(`${me?.displayName} removes ${n} loyalty counter(s).`);
      if (n) applyFx([{ kind: 'impulse', amount: n, until: 'turn', castOnly: false, free: false, chooseBind: null, libPlayer: null }]);
      break;
    }
    case 'b212C-aberrant': {
      for (const id of [].concat(bindings[effect.bind] || [])) {
        const h = locateCardInGame(game, id);
        if (!h || h.zone !== 'graveyard' || !isType(definitionFor(game, h.card), 'Creature')) continue;
        moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
        if (!onField(game, id)) continue;
        applyFx([{ kind: 'counter', bind: 'aberrantOne212C', counter: '-1/-1', amount: 1 }], { aberrantOne212C: id });
        notes.push(`${nameOf(game, h.card)} returns to the battlefield with a -1/-1 counter.`);
      }
      break;
    }
    case 'b212C-arcbond': {
      const id = bindings[effect.bind];
      if (!onField(game, id)) { notes.push('No creature to watch.'); break; }
      applyB128C(game, controllerId, { kind: 'b128C-watch', ev: 'b212C-dealt', bind: effect.bind, repeat: true, effects: [{ kind: 'b212C-arcbond-hit', cardId: id }] }, bindings, notes);
      break;
    }
    case 'b212C-arcbond-hit': {
      const n = Number(bindings.eventAmount || 0);
      if (n > 0) applyFx([{ kind: 'damage-each', amount: n, creatures: 'all', filter: 'creature', players: 'all', exceptId: effect.cardId, srcId: effect.cardId }]);
      break;
    }
    default: break;
  }
}
