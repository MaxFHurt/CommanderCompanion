// Card rules batch 106 (agent B, seventh pass): by-hand cards from the popularity list. All code here; other files have only hook
// lines. Every reader matches its card's whole wording (and name), so none can take over another card's line. Choices made as the
// spell or ability resolves are asked by gatherB216B (hooked in ops.js).
//  Carom, Soul of Shandalar, Mistform Mask, Clay Champion, Goblin Flectomancer, Goblin Psychopath, Dismantle, Lava Burst,
//  Break Out, Oath of Ghouls, Elkin Lair, Thijarian Witness, Kianne // Imbraham, Wormfang Crab, Grime Gorger.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { cardHasKeyword } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\u2019/g, "'").replace(/\s+/g, ' ').trim().replace(/[."]+$/, '').toLowerCase();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const headOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const ctrlOf = h => h.card.controllerId || h.player.playerId;
const fieldOf = (game, pid) => (game.players || []).flatMap(p => (p.deck?.battlefield || []).map(c => ({ card: c, player: p }))).filter(h => !h.card.phasedOut && ctrlOf(h) === pid).map(h => h.card);
const mvOf = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const isCreatureCard = (game, c) => /\bCreature\b/.test(headOf(definitionFor(game, c)));
const opponentsOfId = (game, pid) => (game.players || []).filter(p => p.playerId !== pid && !p.eliminated);
const GORGER_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'];
const studyCards = player => (player?.deck?.exile || []).filter(c => Number(c.counters?.study || 0) > 0 && (c.ownerId ?? player.playerId) === player.playerId);
const creatureTarget = (bind, extra = {}) => ({ kind: 'target', bind, scope: 'target creature', label: 'target creature', ...extra });

/** Whole-text readers. Returns a compile result or null. */
export function wholeB216B(text, compileFn, sourceName = '') {
  const s = norm(text);
  if (!s) return null;
  const me = String(sourceName || '');
  const c = t => compileFn(t, { sourceName });

  if (me === 'Carom' && s === 'the next 1 damage that would be dealt to target creature this turn is dealt to another target creature instead. draw a card')
    return done([{ kind: 'b179B-redirect', bind: 'target0', amount: 1, to: { bind: 'target1' } }, { kind: 'draw', scope: 'you', amount: 1 }],
      [creatureTarget('target0'), creatureTarget('target1', { excludeBind: 'target0', label: 'another target creature (it takes the damage)' })]);

  if (me === 'Soul of Shandalar' && /^(?:this creature|it) deals 3 damage to target player or planeswalker and 3 damage to up to one target creature that player or that planeswalker's controller controls$/.test(s))
    return done([{ kind: 'b216B-shandalar', bind: 'player0', creatureBind: 'target1', amount: 3, sourceName: me }],
      [{ kind: 'target', bind: 'player0', scope: 'target player or planeswalker', label: 'target player or planeswalker' },
        { kind: 'target', bind: 'target1', scope: 'target creature that player controls', label: 'up to one target creature that player controls', optional: true }]);

  if (me === 'Mistform Mask' && s === 'enchanted creature becomes the creature type of your choice until end of turn') {
    const a = c('This creature becomes the creature type of your choice until end of turn.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'animate' && a.requirements.length === 1
      ? done([{ kind: 'b216B-mask', inner: a.effects[0] }], a.requirements) : null;
  }

  if (me === 'Clay Champion' && s === 'choose up to two other target creatures you control. for each {w}{w} spent to cast this creature, put a +1/+1 counter on each of them') {
    const t = (bind, extra = {}) => ({ kind: 'target', bind, scope: 'target creature you control', label: 'up to two other target creatures you control', optional: true, notSource: true, ...extra });
    return done([{ kind: 'b216B-champion', binds: ['target0', 'target1'] }], [t('target0'), t('target1', { excludeBind: 'target0' })]);
  }

  if (me === 'Goblin Flectomancer' && /^(?:you may )?change the targets of target instant or sorcery spell$/.test(s))
    return done([{ kind: 'retarget-stack', stackBind: 'stack0', bind: 'retarget1' }],
      [{ kind: 'stack-target', bind: 'stack0', scope: 'spell', spellFilter: 'instant|sorcery', label: 'target instant or sorcery spell' },
        { kind: 'retarget-stack', bind: 'retarget1', stackBind: 'stack0', single: false, mustChange: false }]);

  if (me === 'Goblin Psychopath' && s === 'flip a coin. if you lose the flip, the next time it would deal combat damage this turn, it deals that damage to you instead')
    return done([{ kind: 'flip-coin' }, { kind: 'b216B-psychopath' }]);

  if (me === 'Dismantle' && s === 'destroy target artifact. if that artifact had counters on it, put that many +1/+1 counters or charge counters on an artifact you control') {
    const a = c('Destroy target artifact.');
    return ok(a) && a.effects.length === 1 && a.requirements.length === 1
      ? done([{ kind: 'b216B-dismantle', bind: a.requirements[0].bind, pickBind: 'pickB216B', kindBind: 'kindB216B' }], a.requirements) : null;
  }

  if (me === 'Lava Burst' && s === "lava burst deals x damage to any target. if lava burst would deal damage to a creature, that damage can't be prevented or dealt instead to another permanent or player") {
    const a = c('Lava Burst deals X damage to any target.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'damage' ? done([{ kind: 'b216B-lava', inner: a.effects[0] }], a.requirements) : null;
  }

  if (me === 'Break Out' && s === "look at the top six cards of your library. you may reveal a creature card from among them. if that card has mana value 2 or less, you may put it onto the battlefield and it gains haste until end of turn. if you didn't put the revealed card onto the battlefield this way, put it into your hand. put the rest on the bottom of your library in a random order")
    return done([{ kind: 'b216B-breakout', pickBind: 'pickB216B', toBind: 'toB216B' }]);

  if (me === 'Oath of Ghouls' && s === 'that player chooses target player whose graveyard has fewer creature cards in it than their graveyard does and is their opponent. the first player may return a creature card from their graveyard to their hand')
    return done([{ kind: 'b216B-oath', pickBind: 'pickB216B' }]);

  if (me === 'Elkin Lair' && s === "that player exiles a card at random from their hand. the player may play that card this turn. at the beginning of the next end step, if the player hasn't played the card, they put it into their graveyard")
    return done([{ kind: 'b216B-lair' }]);

  if (me === 'Thijarian Witness' && s === 'if it was attacking or blocking alone, exile it and investigate') {
    const a = c('Investigate.');
    return ok(a) ? done([{ kind: 'b216B-witness', investigate: a.effects }]) : null;
  }

  if (/^(?:Kianne|Imbraham), /.test(me)) {
    if (s === "exile the top card of your library. if it's a land card, put it into your hand. otherwise, put a study counter on it")
      return done([{ kind: 'b216B-study-one' }]);
    if (s === 'create a 0/0 green and blue fractal creature token. put a +1/+1 counter on it for each different mana value among nonland cards you own in exile with study counters on them') {
      const a = c('Create a 0/0 green and blue Fractal creature token.');
      return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'create-token' ? done([{ kind: 'b216B-fractal', token: a.effects[0] }]) : null;
    }
    if (s === 'exile the top x cards of your library and put a study counter on each of them. then you may put a card you own in exile with a study counter on it into your hand')
      return done([{ kind: 'b216B-study-x', pickBind: 'pickB216B' }]);
  }

  if (me === 'Wormfang Crab' && s === 'an opponent chooses a permanent you control other than this creature and exiles it')
    return done([{ kind: 'b216B-crab', pickBind: 'pickB216B' }]);

  if (me === 'Grime Gorger' && s === "exile up to one card of each card type from defending player's graveyard. put a +1/+1 counter on this creature for each card exiled this way")
    return done([{ kind: 'b216B-gorger', pickBind: 'pickB216B' }]);

  return null;
}

const defenderIdB216B = (game, bindings) => {
  const raw = bindings.defendingPlayer || bindings.eventDefender || (game.combatState?.attackers || []).find(a => a.instanceId === bindings.sourceId)?.defenderId || null;
  if (!raw || playerOf(game, raw)) return raw;
  const h = locateCardInGame(game, raw);
  return h ? ctrlOf(h) : null;
};
const oathOpen = (game, pid) => {
  const count = p => (p?.deck?.graveyard || []).filter(c => isCreatureCard(game, c)).length, mine = count(playerOf(game, pid));
  return opponentsOfId(game, pid).some(p => count(p) < mine);
};

/** Choices made while the spell or ability resolves (ops.js). */
export function gatherB216B(game, top, you, bindings, ask) {
  for (const e of (top.effects || top.compiled?.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b216B-'))) {
    const source = top.name || top.sourceName || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, prompt, options, extra = {}) => ask(`b216B:${key}`, () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    const NONE = label => ({ id: 'none', label });
    if (e.kind === 'b216B-dismantle') {
      const t = onField(game, bindings[e.bind]);
      const n = t ? Object.values(t.card.counters || {}).reduce((a, b) => a + Math.max(0, Number(b || 0)), 0) : 0;
      if (!n) continue;
      const stays = cardHasKeyword(t.card, definitionFor(game, t.card), 'indestructible', game);
      const rows = fieldOf(game, you.playerId).filter(c => /\bArtifact\b/.test(headOf(definitionFor(game, c))) && (stays || c.instanceId !== t.card.instanceId));
      if (!rows.length) continue;
      bindings[e.pickBind] = choose('dismantle', `Choose an artifact you control for ${n} counter${n === 1 ? '' : 's'}.`, rows.map(opt), { private: false });
      bindings[e.kindBind] = choose('dismantle-kind', 'Which counters?', [{ id: '+1/+1', label: '+1/+1 counters' }, { id: 'charge', label: 'Charge counters' }], { private: false });
    }
    if (e.kind === 'b216B-breakout') {
      const rows = (you.deck.remainingLibrary || []).slice(0, 6).filter(c => isCreatureCard(game, c));
      if (!rows.length) continue;
      const pick = choose('breakout', 'You may reveal a creature card from the top six.', [...rows.map(opt), NONE('Reveal nothing')]);
      bindings[e.pickBind] = pick;
      const card = rows.find(c => c.instanceId === pick);
      if (card && mvOf(definitionFor(game, card)) <= 2) bindings[e.toBind] = choose('breakout-to', `${nameOf(game, card)}: onto the battlefield with haste, or into your hand?`, [{ id: 'battlefield', label: 'Battlefield (haste)' }, { id: 'hand', label: 'Hand' }]);
    }
    if (e.kind === 'b216B-oath') {
      const them = playerOf(game, bindings.eventPlayer);
      if (!them || !oathOpen(game, them.playerId)) continue;
      const rows = (them.deck.graveyard || []).filter(c => isCreatureCard(game, c));
      bindings[e.pickBind] = choose('oath', 'You may return a creature card from your graveyard to your hand.', [...rows.map(opt), NONE('Return nothing')], { playerId: them.playerId, private: false });
    }
    if (e.kind === 'b216B-study-x') {
      const x = Math.max(0, Number(bindings.X || 0));
      const rows = [...studyCards(you), ...(you.deck.remainingLibrary || []).slice(0, x)];
      if (rows.length) bindings[e.pickBind] = choose('study', 'You may put a card with a study counter into your hand (the cards being exiled are listed too).', [...rows.map(opt), NONE('Take nothing')]);
    }
    if (e.kind === 'b216B-crab') {
      const rows = fieldOf(game, you.playerId).filter(c => c.instanceId !== bindings.sourceId && c.instanceId !== top.sourceId);
      const foes = opponentsOfId(game, you.playerId);
      if (!rows.length || !foes.length) continue;
      const who = foes.length === 1 ? foes[0].playerId : choose('crab-who', 'Which opponent chooses?', foes.map(p => ({ id: p.playerId, label: p.displayName })), { private: false });
      bindings[e.pickBind] = choose('crab', `Choose a permanent of ${you.displayName}'s to exile.`, rows.map(opt), { playerId: who, private: false });
    }
    if (e.kind === 'b216B-gorger') {
      const them = playerOf(game, defenderIdB216B(game, { ...bindings, sourceId: bindings.sourceId || top.sourceId }));
      const picked = [];
      for (const type of GORGER_TYPES) {
        const rows = (them?.deck?.graveyard || []).filter(c => !picked.includes(c.instanceId) && new RegExp(`\\b${type}\\b`).test(headOf(definitionFor(game, c))));
        if (!rows.length) continue;
        const id = choose(`gorger-${type}`, `You may exile a ${type.toLowerCase()} card from ${them.displayName}'s graveyard.`, [...rows.map(opt), NONE('None')], { private: false });
        if (id && id !== 'none') picked.push(id);
      }
      bindings[e.pickBind] = picked;
    }
  }
}

function addCounters(card, kind, n) {
  card.counters = card.counters || {};
  card.counters[kind] = Number(card.counters[kind] || 0) + n;
}
function toBottomRandom(player, ids) {
  const lib = player.deck.remainingLibrary || [];
  const rows = ids.map(id => lib.find(c => c.instanceId === id)).filter(Boolean);
  for (const c of rows) lib.splice(lib.indexOf(c), 1);
  while (rows.length) lib.push(...rows.splice(Math.floor(Math.random() * rows.length), 1));
}

/** Apply. run(effects, extraBindings, controllerId) applies further effects. */
export function applyB216B(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  switch (effect.kind) {
    case 'b216B-shandalar': {
      const first = bindings[effect.bind];
      const player = playerOf(game, first), walker = player ? null : onField(game, first);
      if (!player && !walker) { notes.push('The target is no longer there.'); return; }
      const pid = player ? player.playerId : ctrlOf(walker);
      const creature = onField(game, bindings[effect.creatureBind]);
      const hits = [effect.bind];
      if (creature && ctrlOf(creature) === pid) hits.push(effect.creatureBind);
      else if (creature) notes.push('That creature is not controlled by the chosen player, so it takes no damage.');
      for (const bind of hits) run([{ kind: 'damage', amount: effect.amount, bind, sourceName: effect.sourceName }]);
      return;
    }
    case 'b216B-mask': {
      const src = locateCardInGame(game, bindings.sourceId)?.card;
      const host = onField(game, src?.attachedTo);
      if (!host) { notes.push('No creature is enchanted.'); return; }
      run([{ ...effect.inner, bind: 'hostB216B' }], { hostB216B: host.card.instanceId });
      return;
    }
    case 'b216B-champion': {
      const src = locateCardInGame(game, bindings.sourceId)?.card;
      const n = Math.floor(Number(src?.colorCounts?.W || 0) / 2);
      if (!n) { notes.push('Not enough white mana was spent for any counters.'); return; }
      for (const bind of effect.binds) {
        const h = onField(game, bindings[bind]);
        if (h && ctrlOf(h) === controllerId) run([{ kind: 'counter', bind, counter: '+1/+1', amount: n }]);
      }
      return;
    }
    case 'b216B-psychopath': {
      const h = onField(game, bindings.sourceId);
      if (!bindings.coinWon && h) {
        h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'b216B-self-damage', to: controllerId, expires: 'cleanup' }];
        notes.push('The next combat damage it would deal this turn is dealt to its controller instead.');
      }
      return;
    }
    case 'b216B-dismantle': {
      const t = onField(game, bindings[effect.bind]);
      if (!t) { notes.push('The artifact is no longer on the battlefield.'); return; }
      const n = Object.values(t.card.counters || {}).reduce((a, b) => a + Math.max(0, Number(b || 0)), 0);
      run([{ kind: 'destroy', bind: effect.bind }]);
      const to = onField(game, bindings[effect.pickBind]);
      if (n && to && ctrlOf(to) === controllerId) run([{ kind: 'counter', bind: effect.pickBind, counter: bindings[effect.kindBind] === 'charge' ? 'charge' : '+1/+1', amount: n }]);
      return;
    }
    case 'b216B-lava': {
      const h = onField(game, bindings[effect.inner.bind]);
      const creature = h && /\bCreature\b/.test(headOf(definitionFor(game, h.card)));
      const was = game.unpreventableTurn;
      if (creature) game.unpreventableTurn = game.turnNumber;   // only this damage
      try { run([effect.inner]); } finally { if (creature) { if (was === undefined) delete game.unpreventableTurn; else game.unpreventableTurn = was; } }
      return;
    }
    case 'b216B-breakout': {
      const seen = (me?.deck?.remainingLibrary || []).slice(0, 6).map(c => c.instanceId);
      const id = bindings[effect.pickBind];
      if (id && seen.includes(id)) {
        const c = me.deck.remainingLibrary.find(x => x.instanceId === id), d = definitionFor(game, c);
        if (bindings[effect.toBind] === 'battlefield' && mvOf(d) <= 2) {
          moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
          run([{ kind: 'grant-keyword', bind: 'hasteB216B', keyword: 'haste', enabled: true, expires: 'cleanup' }], { hasteB216B: id });
          notes.push(`${d?.name || 'The creature'} enters with haste.`);
        } else { moveCard(game, id, 'hand', { onEvent: emit }); notes.push(`${d?.name || 'The card'} is revealed and put into your hand.`); }
      }
      toBottomRandom(me, seen.filter(x => x !== id));
      return;
    }
    case 'b216B-oath': {
      const them = playerOf(game, bindings.eventPlayer), id = bindings[effect.pickBind];
      if (!them || !oathOpen(game, them.playerId) || !id || !(them.deck.graveyard || []).some(c => c.instanceId === id)) return;
      notes.push(`${them.displayName} returns ${nameOf(game, them.deck.graveyard.find(c => c.instanceId === id))} to hand.`);
      moveCard(game, id, 'hand', { onEvent: emit });
      return;
    }
    case 'b216B-lair': {
      const them = playerOf(game, bindings.eventPlayer), hand = them?.deck?.hand || [];
      if (!hand.length) { notes.push('There is no card in that hand.'); return; }
      const id = hand[Math.floor(Math.random() * hand.length)].instanceId;
      moveCard(game, id, 'exile', { onEvent: emit });
      const card = locateCardInGame(game, id)?.card;
      if (!card || card.zone !== 'exile') return;
      const token = `${game.turnNumber}:${id}:${Math.random()}`;
      card.playPermission = { playerId: them.playerId, until: 'turn', grantedTurn: game.turnNumber, castOnly: false, free: false, b216B: token };
      notes.push(`${them.displayName} exiles ${nameOf(game, card)} at random and may play it this turn.`);
      run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b216B-bury', id, token }], requirements: [] }]);
      return;
    }
    case 'b216B-bury': {
      const h = locateCardInGame(game, effect.id);
      if (h?.zone !== 'exile' || h.card.playPermission?.b216B !== effect.token) return;
      delete h.card.playPermission;
      notes.push(`${nameOf(game, h.card)} was not played and goes to the graveyard.`);
      moveCard(game, effect.id, 'graveyard', { onEvent: emit });
      return;
    }
    case 'b216B-witness': {
      if (!bindings.eventLast?.aloneB216B) return;
      if (locateCardInGame(game, bindings.eventCard)?.zone === 'graveyard') moveCard(game, bindings.eventCard, 'exile', { onEvent: emit });
      run(effect.investigate);
      return;
    }
    case 'b216B-study-one': {
      const top = (me?.deck?.remainingLibrary || [])[0];
      if (!top) return;
      const d = definitionFor(game, top), id = top.instanceId;
      moveCard(game, id, 'exile', { onEvent: emit });
      if (/\bLand\b/.test(headOf(d))) { moveCard(game, id, 'hand', { onEvent: emit }); notes.push(`${d?.name || 'A land'} goes into your hand.`); return; }
      const card = locateCardInGame(game, id)?.card;
      if (card?.zone === 'exile') { addCounters(card, 'study', 1); notes.push(`${d?.name || 'A card'} is exiled with a study counter.`); }
      return;
    }
    case 'b216B-study-x': {
      const x = Math.max(0, Number(bindings.X || 0));
      for (const id of (me?.deck?.remainingLibrary || []).slice(0, x).map(c => c.instanceId)) {
        moveCard(game, id, 'exile', { onEvent: emit });
        const card = locateCardInGame(game, id)?.card;
        if (card?.zone === 'exile') addCounters(card, 'study', 1);
      }
      const id = bindings[effect.pickBind];
      if (id && studyCards(me).some(c => c.instanceId === id)) { notes.push(`${nameOf(game, studyCards(me).find(c => c.instanceId === id))} goes into your hand.`); moveCard(game, id, 'hand', { onEvent: emit }); }
      return;
    }
    case 'b216B-fractal': {
      const values = new Set(studyCards(me).map(c => definitionFor(game, c)).filter(d => !/\bLand\b/.test(headOf(d))).map(mvOf));
      bindings.lastCreated = [];
      run([effect.token]);
      for (const id of bindings.lastCreated || []) if (values.size) run([{ kind: 'counter', bind: 'fractalB216B', counter: '+1/+1', amount: values.size }], { fractalB216B: id });
      return;
    }
    case 'b216B-crab': {
      const h = onField(game, bindings[effect.pickBind]);
      if (!h || ctrlOf(h) !== controllerId || h.card.instanceId === bindings.sourceId) return;
      const id = h.card.instanceId, name = nameOf(game, h.card), src = onField(game, bindings.sourceId);
      moveCard(game, id, 'exile', { onEvent: emit });
      const card = locateCardInGame(game, id)?.card;
      if (src && card?.zone === 'exile') { card.exiledBy = src.card.instanceId; src.card.linkedExile = [...new Set([...(src.card.linkedExile || []), id])]; }
      notes.push(`${name} is exiled.`);
      return;
    }
    case 'b216B-gorger': {
      const them = playerOf(game, defenderIdB216B(game, bindings));
      let n = 0;
      for (const id of bindings[effect.pickBind] || []) {
        if (!(them?.deck?.graveyard || []).some(c => c.instanceId === id)) continue;
        moveCard(game, id, 'exile', { onEvent: emit });
        n++;
      }
      notes.push(`${n} card${n === 1 ? ' is' : 's are'} exiled.`);
      if (n && onField(game, bindings.sourceId)) run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: n }]);
      return;
    }
  }
}

/** moveCard (effects.js): was this creature the only attacking or the only blocking creature as it left? (Thijarian Witness) */
export function aloneB216B(game, id) {
  if (!/^(?:begin-combat|declare-attackers|declare-blockers|combat-damage|end-combat|combat)$/.test(String(game.phase || ''))) return false;   // the combat list is kept after combat ends
  const attackers = game.combatState?.attackers || [];
  if (attackers.length === 1 && attackers[0].instanceId === id) return true;
  const blockers = new Set(Object.values(game.combatState?.blocks || {}).flatMap(b => (b?.assignments || []).map(x => x.blockerId)));
  return blockers.size === 1 && blockers.has(id);
}

/** combat.js: Goblin Psychopath's lost flip — its combat damage this step is dealt to its controller instead. */
export function combatDamageB216B(game, sourceId, amount) {
  if (!(amount > 0) || !sourceId) return amount;
  const hit = locateCardInGame(game, sourceId);
  const list = (hit?.card?.temporaryEffects || []).filter(e => e?.kind === 'b216B-self-damage');
  if (!list.length) return amount;
  const step = `${game.turnNumber}:${Number(game.damageSeqB210B || 0)}`;
  list[0].step = list[0].step || step;   // one combat damage step is one "time"
  if (list[0].step !== step) { hit.card.temporaryEffects = hit.card.temporaryEffects.filter(e => e?.kind !== 'b216B-self-damage'); return amount; }
  (game.pendingRedirectB179B = game.pendingRedirectB179B || []).push({ amount, to: list[0].to, controllerId: list[0].to, sourceId });
  return 0;
}
