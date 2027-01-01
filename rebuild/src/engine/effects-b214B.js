// Card rules batch 104 (agent B, seventh pass): by-hand cards from the popularity list. All code here; other files have only hook
// lines. Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability
// resolves are asked by gatherB214B (hooked in ops.js).
//  War Cadence, Blim, Fumble, Jocasta, Delirium, The Master (Gallifrey's End), Kellan (Planar Trailblazer),
//  Overclocked Electromancer, Aegar, The Beamtown Bullies, Rhino's Rampage, Chaotic Transformation, Web of Inertia,
//  Liege of the Tangle, Captain Marvel (Apex Avenger), Rowan (Scholar of Sparks).
import { definitionFor, locateCardInGame, moveCard, changeControl, enterAttackingB130C } from './effects.js';
import { attach, enchantTarget } from '../game/attachments.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.(?=["']?$)/, '').toLowerCase();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const headOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const subOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014').slice(1).join(' ');
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const ctrlOf = h => h.card.controllerId || h.player.playerId;
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const inOrder = (game, id) => { const all = game.players || [], at = all.findIndex(p => p.playerId === id); return all.map((_, i) => all[(at + i) % all.length]).filter(p => p && !p.eliminated); };
const fieldOf = (game, pid) => (game.players || []).flatMap(p => (p.deck?.battlefield || []).map(c => ({ card: c, player: p }))).filter(h => ctrlOf(h) === pid).map(h => h.card);
const creatures = game => (game.players || []).filter(p => !p.eliminated).flatMap(p => p.deck.battlefield || []).filter(c => isType(definitionFor(game, c), 'Creature'));

const ROWAN_EMBLEM = 'Whenever you cast an instant or sorcery spell, you may pay {2}. If you do, copy that spell. You may choose new targets for the copy.';

/** Whole-text readers. Returns a compile result or null. */
export function wholeB214B(text, compileFn, sourceName = '') {
  const s = norm(text);
  if (!s) return null;
  const me = String(sourceName || '');
  const c = t => compileFn(t, { sourceName });
  const t0 = (bind, scope, extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });

  if (s === "this turn, creatures can't block unless their controller pays {x} for each blocking creature they control")
    return done([{ kind: 'b214B-block-tax', sourceName: me }]);

  if (s === "that player gains control of target permanent you control. then each player loses life and discards cards equal to the number of permanents they control but don't own")
    return done([{ kind: 'b214B-blim', bind: 'target0' }], [t0('target0', 'target permanent you control')]);

  if (s === "return target creature to its owner's hand. gain control of all auras and equipment that were attached to it, then attach them to another creature")
    return done([{ kind: 'b214B-fumble', bind: 'target0', destBind: 'destB214B' }], [t0('target0', 'target creature')]);

  if ((s === 'return it to the battlefield tapped and attacking' || s === 'you may return it to the battlefield tapped and attacking') && me === 'Jocasta, Automaton Avenger')
    return done([{ kind: 'b214B-jocasta', bind: 'atkB214B' }]);

  const delirium = "tap target creature that player controls. that creature deals damage equal to its power to the player. prevent all combat damage that would be dealt to and dealt by the creature this turn";
  if (s === delirium || s === `cast this spell only during an opponent's turn.\n${delirium}`) {
    const a = c('Prevent all combat damage that would be dealt by target creature this turn.'), b = c('Prevent all combat damage that would be dealt to target creature this turn.');
    return ok(a) && ok(b) && a.effects[0].kind === 'prevent-combat' && b.effects[0].kind === 'prevent-combat'
      ? done([{ kind: 'b214B-delirium', bind: 'target0' }, { ...a.effects[0], bind: 'target0' }, { ...b.effects[0], bind: 'target0' }], [t0('target0', 'target creature that player controls')]) : null;
  }

  if (/^(?:you may )?exile it\. if you do, choose an opponent with the most life among your opponents\. that player faces a villainous choice \u2014 they lose 4 life, or you create a token that's a copy of that card$/.test(s) && me === "The Master, Gallifrey's End")
    return done([{ kind: 'b214B-master', bind: 'choiceB214B' }]);

  if (me === 'Kellan, Planar Trailblazer') {
    if (s === 'if kellan is a scout, it becomes a human faerie detective and gains "whenever kellan deals combat damage to a player, exile the top card of your library. you may play that card this turn."' || s === 'if kellan is a scout, it becomes a human faerie detective and gains "whenever kellan deals combat damage to a player, exile the top card of your library. you may play that card this turn"')
      return done([{ kind: 'b214B-kellan', was: 'Scout', subtypes: ['Human', 'Faerie', 'Detective'], text: 'Whenever Kellan deals combat damage to a player, exile the top card of your library. You may play that card this turn.' }]);
    if (s === 'if kellan is a detective, it becomes a 3/2 human faerie rogue and gains double strike')
      return done([{ kind: 'b214B-kellan', was: 'Detective', subtypes: ['Human', 'Faerie', 'Rogue'], power: '3', toughness: '2', keywords: ['Double strike'] }]);
  }

  if (s === 'if that creature was dealt excess damage this turn, you get x {e}, where x is that excess damage')
    return done([{ kind: 'b214B-excess-energy' }]);

  if (s === 'if a giant, wizard, or spell you controlled dealt damage to it this turn, draw a card' && me === 'Aegar, the Freezing Flame') {
    const a = c('Draw a card.');
    return ok(a) ? done([{ kind: 'b214B-aegar' }, ...a.effects]) : null;
  }

  if (s === 'target opponent whose turn it is puts target nonlegendary creature card from your graveyard onto the battlefield under their control. it gains haste. goad it. at the beginning of the next end step, exile it')
    return done([{ kind: 'b214B-bullies', bind: 'grave0' }], [{ kind: 'graveyard-target', bind: 'grave0', scope: 'target nonlegendary creature card in your graveyard', label: 'target nonlegendary creature card in your graveyard' }]);

  if (s === 'target creature you control gets +1/+0 until end of turn. it fights target creature an opponent controls. when excess damage is dealt to the creature an opponent controls this way, destroy up to one target noncreature artifact with mana value 3 or less') {
    const a = c('Target creature you control gets +1/+0 until end of turn. It fights target creature an opponent controls.');
    return ok(a) && a.effects.length === 2 && a.effects[1].kind === 'fight'
      ? done([...a.effects, { kind: 'b214B-rampage', victimBind: a.effects[1].targetBind, bind: 'rampB214B' }], a.requirements) : null;
  }

  if (s === 'exile up to one target artifact, up to one target creature, up to one target enchantment, up to one target planeswalker, and/or up to one target land. for each permanent exiled this way, its controller reveals cards from the top of their library until they reveal a card that shares a card type with it, puts that card onto the battlefield, then shuffles') {
    const kinds = ['artifact', 'creature', 'enchantment', 'planeswalker', 'land'];
    return done([{ kind: 'b214B-chaos', binds: kinds.map((_, i) => `chaos${i}`) }], kinds.map((k, i) => t0(`chaos${i}`, `target ${k}`, { optional: true })));
  }

  if (s === "that player may exile a card from their graveyard. if the player doesn't, creatures they control can't attack you this turn")
    return done([{ kind: 'b214B-web', bind: 'webB214B' }]);

  if (s === "you may choose any number of target lands you control and put an awakening counter on each of them. each of those lands is an 8/8 green elemental creature for as long as it has an awakening counter on it. they're still lands" || (s === "choose any number of target lands you control and put an awakening counter on each of them. each of those lands is an 8/8 green elemental creature for as long as it has an awakening counter on it. they're still lands"))
    return done([{ kind: 'b214B-awaken', bind: 'multi0' }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target land you control', min: 0, max: 99, label: 'any number of target lands you control' }]);

  if (/^(?:if it's not a kree, )?(?:you may )?put the same number and kind of counters on captain marvel$/.test(s) && me === 'Captain Marvel, Apex Avenger')
    return done([{ kind: 'b214B-mirror' }]);

  if (s === 'you get an emblem with "whenever you cast an instant or sorcery spell, you may pay {2}. if you do, copy that spell. you may choose new targets for the copy."' || s === 'you get an emblem with "whenever you cast an instant or sorcery spell, you may pay {2}. if you do, copy that spell. you may choose new targets for the copy"')
    return done([{ kind: 'emblem', text: ROWAN_EMBLEM }]);

  return null;
}

/** Choices made as it resolves (ops.js). */
export function gatherB214B(game, top, you, bindings, ask, gatherReqs) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b214B-'))) {
    const source = top.name || top.sourceName || 'Card', me = you.playerId;
    const opt = (c, sub) => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: sub || d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, who, prompt, options, extra = {}) => ask(`b214B:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt, options, ...extra }));

    if (e.kind === 'b214B-blim') {
      const to = playerOf(game, bindings.eventPlayer), hit = onField(game, bindings[e.bind]);
      const moving = to && hit && ctrlOf(hit) === me ? hit.card : null;
      const picks = {};
      for (const p of inOrder(game, game.activePlayerId || me)) {
        let mine = fieldOf(game, p.playerId);
        if (moving) { mine = mine.filter(c => c !== moving); if (p.playerId === to.playerId) mine.push(moving); }
        const n = mine.filter(c => c.ownerId !== p.playerId).length, need = Math.min(n, p.deck.hand.length);
        picks[p.playerId] = !need ? [] : need === p.deck.hand.length ? p.deck.hand.map(c => c.instanceId)
          : ask(`b214B:discard:${p.playerId}`, () => ({ playerId: p.playerId, cancellable: false, kind: 'choose-many', private: true, source, title: source, prompt: `${p.displayName}: discard ${need} card${need === 1 ? '' : 's'}.`, options: p.deck.hand.map(c => opt(c, 'Your hand')), min: need, max: need }));
      }
      bindings.blimB214B = picks;
    } else if (e.kind === 'b214B-fumble') {
      const hit = onField(game, bindings[e.bind]);
      bindings[e.destBind] = null;
      if (!hit || !fieldOf2(game).some(c => c.attachedTo === hit.card.instanceId)) continue;
      const rows = creatures(game).filter(c => c !== hit.card).map(c => opt(c, playerOf(game, c.controllerId)?.displayName));
      bindings[e.destBind] = rows.length > 1 ? choose('fumble', you, 'Attach the Auras and Equipment to which other creature?', rows) : rows[0]?.id || null;
    } else if (e.kind === 'b214B-jocasta') {
      const rows = (game.players || []).filter(p => !p.eliminated && p.playerId !== me).map(p => ({ id: p.playerId, label: p.displayName }));
      bindings[e.bind] = rows.length > 1 && /combat|attackers|blockers|damage/.test(String(game.phase)) ? choose('attack', you, 'It attacks which player?', rows) : rows[0]?.id || null;
    } else if (e.kind === 'b214B-master') {
      const opps = (game.players || []).filter(p => !p.eliminated && p.playerId !== me);
      const most = Math.max(...opps.map(p => Number(p.life || 0))), tied = opps.filter(p => Number(p.life || 0) === most);
      if (!tied.length) { bindings[e.bind] = null; continue; }
      const who = tied.length > 1 ? playerOf(game, choose('opponent', you, 'Choose an opponent with the most life.', tied.map(p => ({ id: p.playerId, label: p.displayName })))) : tied[0];
      const dead = bindings.eventCard && locateCardInGame(game, bindings.eventCard);
      const copy = dead && (dead.zone === 'graveyard') ? choose('villain', who, `${who.displayName}: lose 4 life, or ${you.displayName} creates a token copy of ${nameOf(game, dead.card)}?`,
        [{ id: 'life', label: 'Lose 4 life' }, { id: 'copy', label: `${you.displayName} creates the copy` }]) : null;
      bindings[e.bind] = { who: who.playerId, choice: copy };
    } else if (e.kind === 'b214B-rampage') {
      const mine = onField(game, bindings.target0), theirs = onField(game, bindings[e.victimBind]);
      bindings[e.bind] = null;
      if (!mine || !theirs) continue;
      const power = Math.max(0, effectivePower(mine.card, definitionFor(game, mine.card), game) + 1);
      if (power <= lethalLeft(game, theirs.card, mine.card)) continue;
      const rows = (game.players || []).flatMap(p => p.deck.battlefield || []).filter(c => { const d = definitionFor(game, c); return isType(d, 'Artifact') && !isType(d, 'Creature') && Number(d?.manaValue ?? d?.cmc ?? 0) <= 3; });
      if (!rows.length) continue;
      const picked = choose('destroy', you, 'Excess damage: destroy up to one noncreature artifact with mana value 3 or less.', rows.map(c => opt(c, playerOf(game, c.controllerId)?.displayName)), { allowNone: true, noneLabel: 'None' });
      bindings[e.bind] = picked || null;
    } else if (e.kind === 'b214B-chaos') {
      const hosts = {};
      for (const { pid, card } of chaosPlan(game, e.binds.map(b => bindings[b]))) {
        if (!card || !/\bAura\b/.test(subOf(definitionFor(game, card)))) continue;
        const rows = auraRows(game, card, pid, e.binds.map(b => bindings[b]));
        hosts[card.instanceId] = rows.length > 1 ? choose(`aura:${card.instanceId}`, playerOf(game, pid), `${nameOf(game, card)} enchants what?`, rows.map(c => opt(c))) : rows[0]?.instanceId || null;
      }
      bindings.chaosHostsB214B = hosts;
    } else if (e.kind === 'b214B-web') {
      const who = playerOf(game, bindings.eventPlayer);
      bindings[e.bind] = null;
      if (!who || !(who.deck.graveyard || []).length) continue;
      bindings[e.bind] = choose('web', who, `${who.displayName}: exile a card from your graveyard? If you don't, your creatures can't attack ${you.displayName} this turn.`, who.deck.graveyard.map(c => opt(c, 'Your graveyard')), { allowNone: true, noneLabel: "Don't exile" }) || null;
    }
  }
}
const fieldOf2 = game => (game.players || []).flatMap(p => p.deck.battlefield || []);
const lethalLeft = (game, card, source) => {
  const d = definitionFor(game, card);
  const left = Math.max(0, effectiveToughness(card, d, game) - Number(card.damageMarked || 0));
  return source && cardHasKeyword(source, definitionFor(game, source), 'Deathtouch', game) ? Math.min(left, 1) : left;
};

const CARD_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Kindred', 'Land', 'Planeswalker'];
/** Chaotic Transformation: which card each exiled permanent's controller will turn up (nothing is moved here). */
function chaosPlan(game, ids) {
  const plan = [], used = new Set();
  for (const id of [...new Set(ids.filter(Boolean))]) {
    const hit = onField(game, id); if (!hit) continue;
    const types = CARD_TYPES.filter(t => isType(definitionFor(game, hit.card), t));
    const pid = ctrlOf(hit), p = playerOf(game, pid);
    const card = (p.deck.remainingLibrary || []).find(c => !used.has(c.instanceId) && types.some(t => isType(definitionFor(game, c), t))) || null;
    if (card) used.add(card.instanceId);
    plan.push({ id, pid, types, card });
  }
  return plan;
}
const auraRows = (game, card, pid, leaving) => {
  const phrase = String(enchantTarget(definitionFor(game, card)) || '').toLowerCase();
  const m = phrase.match(/^(creature|land|artifact|enchantment|permanent|planeswalker)( you control)?$/);
  if (!m) return [];
  return fieldOf2(game).filter(c => !leaving.includes(c.instanceId) && (m[1] === 'permanent' || isType(definitionFor(game, c), m[1][0].toUpperCase() + m[1].slice(1))) && (!m[2] || (c.controllerId || pid) === pid));
};

export function applyB214B(game, controllerId, effect, bindings, notes, run, emitFx) {
  const me = playerOf(game, controllerId), opts = { onEvent: emitFx };
  const k = effect.kind;

  if (k === 'b214B-block-tax') {
    const x = Math.max(0, Number(bindings.X || 0));
    if (!x) { notes.push('The block tax is {0}.'); return; }
    (game.b198CTax = game.b198CTax || []).push({ block: true, scope: 'none', generic: x, life: 0, turnOnly: game.turnNumber, name: effect.sourceName || 'War Cadence', madeTurn: game.turnNumber });
    notes.push(`This turn, creatures can't block unless their controller pays {${x}} for each of them.`);
    return;
  }

  if (k === 'b214B-blim') {
    const to = playerOf(game, bindings.eventPlayer), hit = onField(game, bindings[effect.bind]);
    if (!hit || ctrlOf(hit) !== controllerId) { notes.push('The target is gone.'); return; }
    if (to && to.playerId !== controllerId) { changeControl(game, hit.card.instanceId, to.playerId, { bindings }); notes.push(`${to.displayName} gains control of ${nameOf(game, hit.card)}.`); }
    const rows = inOrder(game, game.activePlayerId || controllerId).map(p => ({ p, n: fieldOf(game, p.playerId).filter(c => c.ownerId !== p.playerId).length }));
    for (const { p, n } of rows) if (n) run([{ kind: 'life', scope: 'you', deltaSign: -1, playerId: p.playerId, amount: n }]);
    for (const { p, n } of rows) {
      const need = Math.min(n, p.deck.hand.length);
      if (need) run([{ kind: 'discard', playerId: p.playerId, cardIds: bindings.blimB214B?.[p.playerId] || [], amount: need }]);
    }
    return;
  }

  if (k === 'b214B-fumble') {
    const hit = onField(game, bindings[effect.bind]);
    if (!hit) { notes.push('The target is gone.'); return; }
    const id = hit.card.instanceId, n = nameOf(game, hit.card);
    const worn = fieldOf2(game).filter(c => c.attachedTo === id && /\b(?:Aura|Equipment)\b/.test(subOf(definitionFor(game, c)))).map(c => c.instanceId);
    const dest = onField(game, bindings[effect.destBind]);
    // Moved across before the creature leaves (the Auras would be put away with it); one that can't enchant the new creature is not moved.
    for (const a of worn) {
      const h = onField(game, a); if (!h) continue;
      changeControl(game, a, controllerId, { bindings });
      if (!dest || dest.card.instanceId === id) continue;
      if (/\bAura\b/.test(subOf(definitionFor(game, h.card))) && !auraRows(game, h.card, controllerId, [id]).some(c => c.instanceId === dest.card.instanceId)) continue;
      attach(game, a, dest.card.instanceId);
      notes.push(`${nameOf(game, h.card)} is attached to ${nameOf(game, dest.card)}.`);
    }
    moveCard(game, id, 'hand', opts);
    notes.push(`${n} returns to its owner's hand.`);
    return;
  }

  if (k === 'b214B-jocasta') {
    const hit = locateCardInGame(game, bindings.sourceId);
    if (!hit || hit.zone !== 'graveyard') { notes.push('It is no longer in the graveyard.'); return; }
    const moved = moveCard(game, hit.card.instanceId, 'battlefield', { controllerId, tapped: true, ...opts });
    const card = moved?.card || onField(game, bindings.sourceId)?.card;
    if (card) { card.tapped = true; enterAttackingB130C(game, controllerId, card, { defendingPlayer: bindings[effect.bind] }); notes.push(`${nameOf(game, card)} returns tapped and attacking.`); }
    return;
  }

  if (k === 'b214B-delirium') {
    const hit = onField(game, bindings[effect.bind]);
    if (!hit || ctrlOf(hit) !== game.activePlayerId || ctrlOf(hit) === controllerId) { notes.push('That creature is not a legal target.'); bindings.skipEffects = 2; return; }
    hit.card.tapped = true;
    const power = Math.max(0, effectivePower(hit.card, definitionFor(game, hit.card), game));
    if (power) run([{ kind: 'damage', bind: 'whoB214B', amount: power, sourceName: nameOf(game, hit.card) }], { whoB214B: ctrlOf(hit), sourceId: hit.card.instanceId });
    return;
  }

  if (k === 'b214B-master') {
    const pick = bindings[effect.bind], dead = bindings.eventCard && locateCardInGame(game, bindings.eventCard);
    if (!pick || !dead || dead.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard.'); return; }
    const id = dead.card.instanceId, who = playerOf(game, pick.who), n = nameOf(game, dead.card);
    moveCard(game, id, 'exile', opts);
    notes.push(`${n} is exiled. ${who.displayName} faces a villainous choice.`);
    if (pick.choice === 'copy') run([{ kind: 'copy-token', bind: 'cardB214B', anyZone: true }], { cardB214B: id });
    else run([{ kind: 'life', scope: 'you', deltaSign: -1, playerId: who.playerId, amount: 4 }]);
    return;
  }

  if (k === 'b214B-kellan') {
    const hit = onField(game, bindings.sourceId);
    if (!hit || !new RegExp(`\\b${effect.was}\\b`).test(subOf(definitionFor(game, hit.card)))) { notes.push(`It isn't a ${effect.was}.`); return; }
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: effect.subtypes, replaceSubtypes: true, power: effect.power ?? null, toughness: effect.toughness ?? null, keywords: effect.keywords || [], colors: null, expires: null }];
    if (effect.text) {
      hit.card.temporaryGrants = [...(hit.card.temporaryGrants || []), { text: effect.text, until: null, turn: game.turnNumber }];
      hit.card.grantedText = [...(hit.card.grantedText || []), effect.text];
    }
    notes.push(`${nameOf(game, hit.card)} becomes a ${effect.subtypes.join(' ')}.`);
    return;
  }

  if (k === 'b214B-excess-energy') {
    const row = game.b214Bdmg?.[bindings.damagedB188C], n = row && row.turn === game.turnNumber ? row.excess : 0;
    if (n > 0) run([{ kind: 'player-counter', counter: 'energy', amount: n }]);
    else notes.push('No excess damage.');
    return;
  }

  if (k === 'b214B-aegar') {
    const row = game.b214Bdmg?.[bindings.damagedB188C];
    const fits = row && row.turn === game.turnNumber && row.by.some(b => b.controllerId === controllerId && b.fits);
    if (!fits) { notes.push('No Giant, Wizard, or spell of yours damaged it.'); bindings.skipEffects = 1; }
    return;
  }

  if (k === 'b214B-bullies') {
    const who = playerOf(game, game.activePlayerId), hit = bindings[effect.bind] && locateCardInGame(game, bindings[effect.bind]);
    if (!who || who.playerId === controllerId || who.eliminated || !hit || hit.zone !== 'graveyard') { notes.push('There is no legal target.'); return; }
    const id = hit.card.instanceId, n = nameOf(game, hit.card);
    moveCard(game, id, 'battlefield', { controllerId: who.playerId, ...opts });
    if (!onField(game, id)) return;
    notes.push(`${n} enters under ${who.displayName}'s control with haste.`);
    run([{ kind: 'grant-keyword', bind: 'cardB214B', keyword: 'Haste', enabled: true, expires: null }, { kind: 'goad', bind: 'cardB214B' },
      { kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'exile', bind: 'eventCard' }], requirements: [] }], { cardB214B: id, eventCard: id });
    return;
  }

  if (k === 'b214B-rampage') {
    const id = bindings[effect.victimBind], row = game.b214Bdmg?.[id];
    if (!(row && row.turn === game.turnNumber && row.excess > 0)) return;
    const hit = onField(game, bindings[effect.bind]);
    if (hit) run([{ kind: 'destroy', bind: 'artB214B' }], { artB214B: hit.card.instanceId });
    return;
  }

  if (k === 'b214B-chaos') {
    const ids = effect.binds.map(b => bindings[b]), plan = chaosPlan(game, ids);
    for (const row of plan) { const n = nameOf(game, onField(game, row.id)?.card); moveCard(game, row.id, 'exile', opts); notes.push(`${n} is exiled.`); }
    for (const { pid, types } of plan) {
      const p = playerOf(game, pid), lib = p.deck.remainingLibrary || [];
      const card = lib.find(c => types.some(t => isType(definitionFor(game, c), t)));
      if (card) {
        const d = definitionFor(game, card), aura = /\bAura\b/.test(subOf(d));
        const host = aura ? bindings.chaosHostsB214B?.[card.instanceId] || auraRows(game, card, pid, ids)[0]?.instanceId : null;
        notes.push(`${p.displayName} reveals ${d?.name}.`);
        if (!aura || onField(game, host)) {
          moveCard(game, card.instanceId, 'battlefield', { controllerId: pid, ...opts });
          const now = onField(game, card.instanceId)?.card;
          if (now && isType(d, 'Planeswalker') && !Number(now.counters?.loyalty || 0) && Number(d?.loyalty)) now.counters = { ...(now.counters || {}), loyalty: Number(d.loyalty) };
          if (aura && now) attach(game, card.instanceId, host);
        }
      }
      shuffle(p.deck.remainingLibrary);
    }
    return;
  }

  if (k === 'b214B-web') {
    const who = playerOf(game, bindings.eventPlayer);
    if (!who) return;
    const card = (who.deck.graveyard || []).find(c => c.instanceId === bindings[effect.bind]);
    if (card) { const n = nameOf(game, card); moveCard(game, card.instanceId, 'exile', opts); notes.push(`${who.displayName} exiles ${n}.`); return; }
    (game.b214Bban = game.b214Bban || []).push({ turn: game.turnNumber, attacker: who.playerId, defender: controllerId });
    notes.push(`${who.displayName}'s creatures can't attack ${me.displayName} this turn.`);
    return;
  }

  if (k === 'b214B-awaken') {
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const hit = onField(game, id);
      if (!hit || ctrlOf(hit) !== controllerId || !isType(definitionFor(game, hit.card), 'Land')) continue;
      hit.card.awakenB214B = true;
      run([{ kind: 'counter', bind: 'landB214B', counter: 'awakening', amount: 1 }], { landB214B: id });
    }
    return;
  }

  if (k === 'b214B-mirror') {
    const hit = onField(game, bindings.sourceId);
    if (!hit || !bindings.counterB214B || !(bindings.eventAmount > 0)) { notes.push('Nothing to copy.'); return; }
    run([{ kind: 'counter', bind: 'sourceId', counter: bindings.counterB214B, amount: bindings.eventAmount }]);
  }
}
function shuffle(lib) { for (let i = lib.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [lib[i], lib[j]] = [lib[j], lib[i]]; } }

/** overlay.js: Liege of the Tangle's awakened lands are 8/8 green Elemental creatures while they have an awakening counter. */
export function awakenB214B(def, card) {
  if (!def || !card?.awakenB214B || !Number(card.counters?.awakening || 0)) return def;
  const [head, sub = ''] = String(def.typeLine || '').split('\u2014').map(x => x.trim());
  const types = /\bCreature\b/.test(head) ? head : `${head} Creature`, subs = [...new Set([...sub.split(/\s+/).filter(Boolean), 'Elemental'])];
  return { ...def, typeLine: `${types} \u2014 ${subs.join(' ')}`, power: '8', toughness: '8', colors: ['G'] };
}

// ---------------------------------------------------------------- damage, triggers

/** triggers.js queueTriggers: how much of this damage was excess, and who has damaged each permanent this turn. */
export function noteDamageB214B(game, event) {
  if (!event || (event.type !== 'damage-permanent' && event.type !== 'combat-damage-creature') || !(Number(event.amount) > 0) || !event.targetId) return;
  const hit = onField(game, event.targetId); if (!hit) return;
  const d = definitionFor(game, hit.card), amount = Number(event.amount);
  const src = event.sourceId ? locateCardInGame(game, event.sourceId) : null;
  const sd = src ? definitionFor(game, src.card) : (game.cardDefinitions?.[event.definitionId] || null);
  const deathtouch = !!src && src.zone === 'battlefield' && cardHasKeyword(src.card, sd, 'Deathtouch', game);
  let lethal = null;
  if (isType(d, 'Creature')) lethal = event.lethal != null ? Number(event.lethal) : Math.max(0, effectiveToughness(hit.card, d, game) - Math.max(0, Number(hit.card.damageMarked || 0) - amount));
  else if (isType(d, 'Planeswalker')) lethal = event.lethal != null ? Number(event.lethal) : Number(hit.card.lastCounterBefore ?? Infinity);
  if (lethal === null) return;
  if (deathtouch && isType(d, 'Creature')) lethal = Math.min(lethal, 1);
  const excess = Math.max(0, amount - lethal);
  event.excessB214B = excess;
  event.targetCtrlB214B = ctrlOf(hit);
  const all = game.b214Bdmg = game.b214Bdmg || {};
  const row = all[event.targetId]?.turn === game.turnNumber ? all[event.targetId] : (all[event.targetId] = { turn: game.turnNumber, excess: 0, by: [] });
  row.excess += excess;
  const spell = /\b(?:Instant|Sorcery)\b/.test(headOf(sd));
  const changeling = /(?:^|\n)\s*Changeling\b/i.test(String(sd?.oracleText || ''));
  row.by.push({ controllerId: src ? (src.card.controllerId || src.player.playerId) : event.controllerId, fits: spell || changeling || /\b(?:Giant|Wizard)\b/.test(subOf(sd)) });
}
const AEGAR = /^Whenever a creature or planeswalker an opponent controls is dealt excess damage$/i;
const MARVEL = /^Whenever you put one or more counters on another creature$/i;
export const triggerKnownB214B = t => AEGAR.test(String(t || '')) || MARVEL.test(String(t || ''));
export function triggerMatchB214B(game, row, t, event) {
  if (AEGAR.test(t)) {
    if ((event.type !== 'damage-permanent' && event.type !== 'combat-damage-creature') || !(event.excessB214B > 0) || event.targetCtrlB214B === row.player.playerId) return false;
    const hit = onField(game, event.targetId);
    if (event.type === 'combat-damage-creature' && hit) {   // once for all the simultaneous combat damage
      const key = `${game.turnNumber}:${game.phase}:${game.combatState?.damageStep ?? ''}:${row.card.instanceId}`;
      if (hit.card.excessB214B === key) return false;
      hit.card.excessB214B = key;
    }
    return true;
  }
  if (MARVEL.test(t)) {
    if (event.type !== 'counter-added' || !(Number(event.amount) > 0) || event.sourceControllerId !== row.player.playerId || event.targetId === row.card.instanceId) return false;
    const hit = onField(game, event.targetId);
    return !!hit && isType(definitionFor(game, hit.card), 'Creature') && !/\bKree\b/.test(subOf(definitionFor(game, hit.card)));
  }
  return undefined;
}
/** ops.js triggerBindings. */
export function bindingsB214B(ev, bindings) {
  if (ev.type === 'counter-added') bindings.counterB214B = ev.counter || '+1/+1';
}
