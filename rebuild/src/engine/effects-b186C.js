// Card rules batch 76 (agent C, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices that depend on the game as the spell
// or ability resolves are custom requirement kinds (b186C-…).
//  Blightning, Caught in the Crossfire, Doom Foretold, Sontaran General, Impetuous Devils, Unyielding Gatekeeper,
//  Profane Procession, Assimilate Essence, Demonfire, Sadistic Sacrament, Surge Engine, The Biblioplex, Dragonrage, Echo Mage,
//  Tazri, Mordor on the March.
import { uncounterableB198B } from './effects-b198B.js';   // b198B
import { definitionFor, locateCardInGame, moveCard, exiledWith, makeTokenB116B, copyableDef } from './effects.js';
import { canTarget } from '../game/requirements.js';
import { cardHasKeyword } from './combat.js';
import { shuffleLibrary } from './deck.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const head = d => String(d?.typeLine || '').split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const NOT_OUTLAW = 'creature|nonsub:assassin|nonsub:mercenary|nonsub:pirate|nonsub:rogue|nonsub:warlock';
const OUTLAW = 'creature|anysub:assassin,mercenary,pirate,rogue,warlock';
const picked = chosen => Object.entries(chosen || {}).filter(([, id]) => id);

/** Whole-text reader: returns a compiled result or null. */
export function wholeB186C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const l = s.toLowerCase();
  const c = t => compileFn(t, { sourceName });

  if ((m = l.match(/^.+? deals (\d+) damage to target player or planeswalker\. that player or that planeswalker's controller discards (two) cards$/))) {
    const a = c(`Blightning deals ${m[1]} damage to target player or planeswalker.`);
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'damage') return null;
    return done([{ ...a.effects[0], sourceName }, { kind: 'b186C-their-discard', bind: 'b186Cdisc' }],
      [...a.requirements, { kind: 'b186C-their-discard', bind: 'b186Cdisc', targetBind: a.effects[0].bind, amount: 2 }]);
  }
  if (l === "that player sacrifices a nonland, nontoken permanent of their choice. if that player can't, they discard a card, they lose 2 life, you draw a card, you gain 2 life, you create a 2/2 white knight creature token with vigilance, then you sacrifice this enchantment")
    return done([{ kind: 'b186C-doom', bind: 'b186Cdoom' }], [{ kind: 'b186C-doom', bind: 'b186Cdoom' }]);
  if (l === "for each opponent, goad up to one target creature that player controls. those creatures can't block this turn")
    return done([{ kind: 'b186C-goad-opp', bind: 'perOppB186C' }], [{ kind: 'per-opponent-up-to-one', bind: 'perOppB186C', filter: 'creature', label: 'Goad up to one creature of each opponent' }]);
  if (l === 'up to one target creature defending player controls blocks it this combat if able') {
    const a = c('Target creature defending player controls blocks it this combat if able.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'force-block') return null;
    return done([{ kind: 'b186C-may-block', effect: a.effects[0] }], a.requirements.map(r => ({ ...r, optional: true, label: 'up to one creature defending player controls' })));
  }
  if (l === 'exile another target nonland permanent. if you controlled it, return it to the battlefield tapped. otherwise, its controller creates a 2/2 white and blue detective creature token')
    return done([{ kind: 'b186C-gatekeeper', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'another target nonland permanent', label: 'another target nonland permanent', notSource: true }]);
  if (/^exile target creature\. then if there are three or more cards exiled with profane procession, transform (?:it|profane procession)$/.test(l)) {
    const a = c('Exile target creature.');
    if (!ok(a) || a.effects.length !== 1) return null;
    return done([...a.effects, { kind: 'b186C-procession' }], a.requirements);
  }
  if (/^counter target creature or battle spell unless its controller pays \{4\}\. if they do, you incubate 2$/.test(l)) {
    const a = c('Counter target creature or battle spell unless its controller pays {4}.'), b = c('Incubate 2.');
    if (!ok(a) || !ok(b)) return null;
    return done([...a.effects, { kind: 'b186C-if-paid', effects: b.effects }], a.requirements);
  }
  if ((m = s.match(/^(.+?) deals X damage to any target\. If a creature dealt damage this way would die this turn, exile it instead\. Hellbent \u2014 If you have no cards in hand, this spell can't be countered and the damage can't be prevented$/i))) {
    const a = c(`${m[1]} deals X damage to any target. If a creature dealt damage this way would die this turn, exile it instead.`);
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'damage') return null;
    return done([{ kind: 'b186C-hellbent-damage', effect: a.effects[0] }], a.requirements);
  }
  // Sadistic Sacrament: ops.js castText drops the kicked sentence unless the spell was kicked.
  if ((m = l.match(/^search target player's library for up to three cards, exile them, then that player shuffles(\. if this spell was kicked, instead search that player's library for up to fifteen cards, exile them, then that player shuffles)?$/))) {
    const max = m[1] ? 15 : 3;
    return done([{ kind: 'b186C-sacrament', bind: 'b186Csac', max }],
      [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' }, { kind: 'b186C-sacrament', bind: 'b186Csac', max }]);
  }
  if (l === 'add {r} for each attacking creature you control. until end of turn, attacking creatures you control gain "{r}: this creature gets +1/+0 until end of turn."' || l === 'add {r} for each attacking creature you control. until end of turn, attacking creatures you control gain "{r}: this creature gets +1/+0 until end of turn"') {
    const a = c('Add {R} for each attacking creature you control.'), b = c('Until end of turn, creatures you control gain "{R}: This creature gets +1/+0 until end of turn."');
    if (!ok(a) || !ok(b) || b.effects.length !== 1 || b.effects[0].kind !== 'grant-text-each') return null;
    return done([...a.effects, { kind: 'b186C-grant-attackers', texts: b.effects[0].texts }]);
  }
  if (l === 'copy target instant or sorcery spell twice. you may choose new targets for the copies') {
    const a = c('Copy target instant or sorcery spell. You may choose new targets for the copy.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'copy-stack') return null;
    return done([a.effects[0], a.effects[0]], a.requirements);
  }
  if (l === 'look at the top six cards of your library. you may reveal up to two cleric, rogue, warrior, wizard, and/or ally cards from among them and put them into your hand. put the rest on the bottom of your library in a random order') {
    const a = c('Look at the top six cards of your library. You may reveal up to two creature cards from among them and put them into your hand. Put the rest on the bottom of your library in a random order.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'dig') return null;
    const fix = x => ({ ...x, picks: x.picks.map(p => ({ ...p, filter: 'cleric or rogue or warrior or wizard or ally' })) });
    return done(a.effects.map(fix), a.requirements.map(r => (r.kind === 'dig' ? fix(r) : r)));
  }
  if (l === "exile a creature card from your graveyard. create a token that's a copy of it. it gains haste until end of turn. exile it at the beginning of the next end step")
    return done([{ kind: 'b186C-mordor', bind: 'b186Cmordor' }], [{ kind: 'b186C-mordor', bind: 'b186Cmordor' }]);
  return null;
}

/** Clause reader (the clause may sit among other sentences, or be one mode). */
export function compileB186C(clause, sourceName = 'This card') {
  const s = norm(clause), l = s.toLowerCase();
  let m;
  if ((m = l.match(/^(.+?) deals (\d+) damage to each (non-)?outlaw creature$/)) && (m[1] === 'it' || m[1] === String(sourceName).toLowerCase()))
    return { effects: [{ kind: 'damage-each', amount: Number(m[2]), filter: m[3] ? NOT_OUTLAW : OUTLAW, creatures: 'all', players: null, sourceName }], requirements: [] };
  if (l === 'this creature loses defender and gains "this creature can\'t be blocked."' || l === 'this creature loses defender and gains "this creature can\'t be blocked"')
    return { effects: [{ kind: 'grant-keyword', bind: 'sourceId', keyword: 'defender', enabled: false, expires: 'permanent' }, { kind: 'combat-restriction', bind: 'sourceId', restriction: 'cant-be-blocked', expires: 'permanent' }], requirements: [] };
  if (l === 'this creature becomes blue and has base power and toughness 5/4')
    return { effects: [{ kind: 'animate', bind: 'sourceId', power: '5', toughness: '4', addTypes: [], subtypes: [], keywords: [], colors: ['U'], expires: null }], requirements: [] };
  return null;
}

/** "Activate only if …" parts (activation-b64r.js): a check, or null when the words are not these. */
export function activationPartB186C(s) {
  const t = String(s).toLowerCase().replace(/\u2019/g, "'");
  if (t === 'if you have exactly zero or seven cards in hand') return (g, pl) => [0, 7].includes((pl.deck?.hand || []).length) ? null : 'Only if you have exactly zero or seven cards in hand.';
  if (t === "if this creature doesn't have defender") return (g, pl, c) => cardHasKeyword(c, definitionFor(g, c), 'defender') ? 'Only if this creature doesn\'t have defender.' : null;
  if (t === 'if this creature is blue') return (g, pl, c) => (definitionFor(g, c)?.colors || []).includes('U') ? null : 'Only if this creature is blue.';
  return null;
}

/** Demonfire with hellbent can't be countered (effects.js counter-spell). */
export function uncounterableB186C(game, obj) {
  const text = String(definitionFor(game, obj?.card)?.oracleText || '');
  if (uncounterableB198B(obj, text)) return true;   // b198B
  if (/Hellbent \u2014 If you have no cards in hand, this spell can[\u2019']t be countered/i.test(text) && !(playerOf(game, obj.controllerId)?.deck?.hand || []).length) return true;
  // batch 76 review: Banefire "If X is 5 or more, this spell can't be countered" (was never counterable at any X); Exquisite Firecraft's spell mastery.
  const bx = text.match(/\bIf X is (\d+) or more, this spell can[\u2019']t be countered/i);
  if (bx && Number(obj?.effectBindings?.X ?? obj?.x ?? 0) >= Number(bx[1])) return true;
  if (/Spell mastery \u2014 If there are two or more instant and\/or sorcery cards in your graveyard, this spell can[\u2019']t be countered/i.test(text)
    && (playerOf(game, obj.controllerId)?.deck?.graveyard || []).filter(c => /\b(?:Instant|Sorcery)\b/.test(String(definitionFor(game, c)?.typeLine || ''))).length >= 2) return true;
  return false;
}

// ---------------------------------------------------------------- choices (gathered just before it resolves)

export function gatherB186C(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b186C-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const set = v => { bindings[req.bind] = v; return true; };
  const row = (c, q, sub) => util.cardOption(game, c, q, sub);
  const one = (sub, q, rows, prompt, extra = {}) => ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: name, prompt, options: rows, ...extra }));
  const many = (sub, q, rows, min, max, prompt, extra = {}) => (rows.length && max > 0 ? [].concat(ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', title: name, prompt, options: rows, min, max, ...extra })) || []) : []);

  if (k === 'b186C-their-discard') {
    const t = bindings[req.targetBind];
    const who = playerOf(game, t) || playerOf(game, locateCardInGame(game, t)?.card?.controllerId);
    if (!who) return set(null);
    const rows = (who.deck.hand || []).map(c => row(c, who, 'Your hand')), need = Math.min(req.amount, rows.length);
    const ids = need === rows.length ? rows.map(r => r.id) : many('discard', who, rows, need, need, `Choose ${need} cards to discard.`, { private: true });
    return set({ who: who.playerId, ids });
  }
  if (k === 'b186C-doom') {
    const who = playerOf(game, bindings.eventPlayer);
    if (!who || who.eliminated) return set(null);
    const perms = (who.deck.battlefield || []).filter(c => !c.token && !isType(definitionFor(game, c), 'Land')).map(c => row(c, who));
    if (perms.length) return set({ who: who.playerId, sac: perms.length === 1 ? perms[0].id : one('sac', who, perms, 'Sacrifice which nonland, nontoken permanent?') });
    const hand = (who.deck.hand || []).map(c => row(c, who, 'Your hand'));
    return set({ who: who.playerId, sac: null, discard: hand.length <= 1 ? hand[0]?.id || null : one('discard', who, hand, 'Choose a card to discard.', { private: true }) });
  }
  if (k === 'b186C-sacrament') {
    const who = playerOf(game, bindings.player0);
    if (!who) return set([]);
    const rows = (who.deck.remainingLibrary || []).map(c => row(c, who, 'Their library'));
    if (!rows.length) return set([]);
    return set(many('search', me, rows, 0, Math.min(req.max, rows.length), `Exile up to ${req.max} cards from ${who.displayName}'s library.`, { private: true, searchable: true }));
  }
  if (k === 'b186C-mordor') {
    const rows = (me.deck.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature')).map(c => row(c, me, 'Your graveyard'));
    return set(rows.length ? (rows.length === 1 ? rows[0].id : one('grave', me, rows, 'Exile which creature card from your graveyard?')) : null);
  }
  return false;
}

// ---------------------------------------------------------------- effects

export function applyB186C(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  const me = playerOf(game, controllerId);
  const chosen = bindings[effect.bind];
  const toZone = (id, zone, opts = {}) => moveCard(game, id, zone, { ...opts, onEvent: emitFx });
  const source = () => onField(game, bindings.sourceId);
  const discard = (who, ids) => { if (ids.length) run([{ kind: 'discard', scope: 'target', playerId: who, cardIds: ids, amount: ids.length }]); };

  if (k === 'b186C-their-discard') {
    if (chosen) discard(chosen.who, [].concat(chosen.ids || []).filter(id => (playerOf(game, chosen.who)?.deck?.hand || []).some(c => c.instanceId === id)));
    return true;
  }
  if (k === 'b186C-doom') {
    if (!chosen) return true;
    const who = playerOf(game, chosen.who), hit = onField(game, chosen.sac);
    if (hit && hit.player.playerId === chosen.who) {
      notes.push(`${who.displayName} sacrifices ${nameOf(game, hit.card)}.`);
      toZone(chosen.sac, 'graveyard', { moveReason: 'sacrifice' });
      return true;
    }
    discard(chosen.who, (who.deck.hand || []).some(c => c.instanceId === chosen.discard) ? [chosen.discard] : []);
    run([{ kind: 'life', scope: 'you', bind: 'b186Cwho', amount: 2, deltaSign: -1 }], { b186Cwho: chosen.who });
    run([{ kind: 'draw', scope: 'you', amount: 1 }, { kind: 'life', scope: 'you', amount: 2, deltaSign: 1 }]);
    run([{ kind: 'create-token', amount: 1, power: 2, toughness: 2, name: 'Knight', typeLine: 'Token Creature \u2014 Knight', keywords: ['vigilance'], colors: ['W'] }]);
    if (source()) toZone(bindings.sourceId, 'graveyard', { moveReason: 'sacrifice' });
    return true;
  }
  if (k === 'b186C-grant-attackers') {
    const ids = (game.combatState?.attackers || []).map(a => a.instanceId).filter(id => onField(game, id)?.player.playerId === controllerId);
    for (const id of ids) run([{ kind: 'grant-text', bind: 'b186Cg', texts: effect.texts, until: 'turn' }], { b186Cg: id });
    return true;
  }
  if (k === 'b186C-goad-opp') {
    const ids = picked(chosen).filter(([pid, id]) => { const h = onField(game, id); return h && h.player.playerId === pid && isType(definitionFor(game, h.card), 'Creature') && canTarget(game, h.card, me, null); }).map(([, id]) => id);
    for (const id of ids) run([{ kind: 'goad', bind: 'b186Cg' }, { kind: 'combat-restriction', bind: 'b186Cg', restriction: 'cant-block', expires: 'cleanup' }], { b186Cg: id });
    return true;
  }
  if (k === 'b186C-may-block') {
    const e = effect.effect;
    if (onField(game, bindings[e.blockerBind]) && onField(game, bindings[e.attackerBind])) run([e]);
    return true;
  }
  if (k === 'b186C-gatekeeper') {
    const hit = onField(game, chosen);
    if (!hit) return true;
    const { ownerId, token } = hit.card, controller = hit.player.playerId;
    toZone(chosen, 'exile');
    if (controller === controllerId) {
      if (!token && locateCardInGame(game, chosen)?.zone === 'exile') toZone(chosen, 'battlefield', { controllerId: ownerId || controller, tapped: true });
    } else {
      run([{ kind: 'create-token', amount: 1, power: 2, toughness: 2, name: 'Detective', typeLine: 'Token Creature \u2014 Detective', keywords: [], colors: ['W', 'U'] }], {}, controller);
    }
    return true;
  }
  if (k === 'b186C-procession') {
    if (source() && exiledWith(game, bindings.sourceId).length >= 3) run([{ kind: 'transform', bind: 'sourceId' }]);
    return true;
  }
  if (k === 'b186C-if-paid') { if (bindings.unlessPaid) run(effect.effects); return true; }
  if (k === 'b186C-hellbent-damage') {
    const hellbent = !(me?.deck?.hand || []).length, was = game.unpreventableTurn;
    if (hellbent) game.unpreventableTurn = game.turnNumber;
    try { run([effect.effect]); } finally { if (hellbent) { if (was === undefined) delete game.unpreventableTurn; else game.unpreventableTurn = was; } }
    return true;
  }
  if (k === 'b186C-sacrament') {
    const who = playerOf(game, bindings.player0);
    if (!who) return true;
    let n = 0;
    for (const id of [].concat(chosen || []).slice(0, effect.max)) if ((who.deck.remainingLibrary || []).some(c => c.instanceId === id)) { toZone(id, 'exile'); n++; }
    shuffleLibrary(who.deck);
    notes.push(`${me.displayName} exiles ${n} card${n === 1 ? '' : 's'} from ${who.displayName}'s library. ${who.displayName} shuffles.`);
    return true;
  }
  if (k === 'b186C-mordor') {
    if (!chosen || !(me.deck.graveyard || []).some(c => c.instanceId === chosen)) return true;
    toZone(chosen, 'exile');
    const card = locateCardInGame(game, chosen)?.card, d = card && copyableDef(game, card);
    if (!d) return true;
    // a token copy of the card in exile (copy-token only copies permanents)
    const token = makeTokenB116B(game, me, { name: d.name, typeLine: d.typeLine, oracleText: d.oracleText || '', power: d.power, toughness: d.toughness, keywords: d.keywords || [], colors: d.colors || [] }, 0);
    me.deck.battlefield.push(token);
    emitFx({ type: 'token-created', sourceId: token.instanceId, definitionId: token.definitionId, controllerId });
    emitFx({ type: 'enters-battlefield', sourceId: token.instanceId, definitionId: token.definitionId, controllerId, typeLine: d.typeLine || '', token: true });
    notes.push(`${me.displayName} creates a token copy of ${d.name}.`);
    run([{ kind: 'grant-keyword', bind: 'b186Ct', keyword: 'haste', enabled: true, expires: 'cleanup' }], { b186Ct: token.instanceId });
    bindings.lastCreated = [token.instanceId];
    run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'exile-ids', fromBind: '__recent' }], requirements: [] }]);
    return true;
  }
  return false;
}
