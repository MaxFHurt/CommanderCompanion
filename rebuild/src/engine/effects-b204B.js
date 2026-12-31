// Phase 14 batch 94, agent B (card rules long tail). Whole-text readers for single popular cards, hooked from effects.js:
//  Ertai's Scorn, Silver Scrutiny, From Under the Floorboards, Kozilek's Return, Bloodlord of Vaasgoth, Spiders-Man (Heroic Horde),
//  Momentum Breaker, Twisted Sewer-Witch, Bygone Marvels, Suppressor Skyguard, Taigam (Ojutai Master), Vulpine Harvester,
//  Legolas (Master Archer), Diviner's Portent, Tawnos (the Toymaker), Decode Transmissions, Panoptic Projektor.
// A wording that is not read exactly returns null and stays by hand.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { applyRoleB116B } from './effects-b116B.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const subs = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[1] || '';
const hasSub = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(subs(d)) || /(?:^|\n)Changeling\b/.test(d?.oracleText || '');
const controlled = (game, id) => living(game).flatMap(p => (p.deck?.battlefield || []).filter(c => (c.controllerId || p.playerId) === id && !c.phasedOut));

const STRIP_SCORN = /^This spell costs \{U\} less to cast if an opponent cast two or more spells this turn\.\s*/i;
/** casting.js: Ertai's Scorn. */
export function colorLessB204B(game, player, def, cost) {
  if (!STRIP_SCORN.test(String(def?.oracleText || ''))) return cost;
  if (!living(game).some(q => q.playerId !== player.playerId && (q.counters?.castThisTurn || []).length >= 2)) return cost;
  return String(cost).replace('{U}', '');
}

const FLASHX = /(?:^|\n)You may cast this spell as though it had flash if X is 3 or less\./i;
/** abilities.js: the conditional flash line casting.js offers as its own way to cast. */
export const flashKnownB204B = text => FLASHX.test(String(text || ''));
/** casting.js castModes: Silver Scrutiny (flash, X at most 3) and web-slinging. */
export function castModesB204B(game, player, card, def, text, keywordCost) {
  const out = [], zone = card.zone;
  if (zone !== 'hand' && !(zone === 'command' && !card.companion)) return out;
  const sorceryTime = game.activePlayerId === player.playerId && ['precombat-main', 'postcombat-main'].includes(game.phase) && !(game.stack || []).length;
  if (def?.manaCost && FLASHX.test(String(text || '')) && !sorceryTime) out.push({ id: 'b204B-flashx', cost: def.manaCost, flash: true, maxX: 3, altLabel: 'Cast as though it had flash (X is 3 or less)' });
  const web = keywordCost(text, 'Web-slinging');
  if (web) out.push({ id: 'b204B-web', cost: web, returnCreature: true, tappedOnly: true, altLabel: 'Web-slinging (return a tapped creature you control)' });
  return out;
}

/** casting.js modeCost: Panoptic Projektor, "The next face-down creature spell you cast this turn costs {3} less to cast." */
export const faceDownLessB204B = player => (player?.temporaryPermissions || []).reduce((n, x) => n + (x?.kind === 'b204B-facedown-less' || x?.kind === 'b208B-facedown-less' /* b208B: Goblin Maskmaker, every face-down spell this turn */ ? Number(x.amount || 0) : 0), 0);
/** ops.js: a face-down spell was cast, so the reduction is used up. */
export function useFaceDownLessB204B(player) {
  if (player?.temporaryPermissions?.some(x => x?.kind === 'b204B-facedown-less')) player.temporaryPermissions = player.temporaryPermissions.filter(x => x?.kind !== 'b204B-facedown-less');
}

/** triggers.js: "Whenever you cast a spell that targets a creature you don't control" (Legolas). It fired on every spell you cast. */
export function triggerMatchB204B(game, row, t, event) {
  if (!/^Whenever you cast a spell that targets a creature you don't control$/i.test(String(t).replace(/\u2019/g, "'"))) return undefined;
  if (event.type !== 'spell-targeted' || event.controllerId !== row.player.playerId) return false;
  return (event.targetIds || []).some(id => (game.players || []).some(p => (p.deck?.battlefield || []).some(c => c.instanceId === id && (c.controllerId || p.playerId) !== row.player.playerId && /\bCreature\b/.test(head(definitionFor(game, c))))));
}

/** effects.js counter: Taigam, Ojutai Master, "Instant, sorcery, and Dragon spells you control can't be countered." */
export function uncounterableB204B(game, obj) {
  const d = obj?.card ? definitionFor(game, obj.card) : null;
  if (!d || !(/\b(?:Instant|Sorcery)\b/.test(head(d)) || hasSub(d, 'Dragon'))) return false;
  return controlled(game, obj.controllerId).some(c => /(?:^|\n)Instant, sorcery, and Dragon spells you control can(?:'|\u2019)t be countered\./.test(String(definitionFor(game, c)?.oracleText || '')));
}

/** Whole-text readers. Returns a compile result or null. */
export function wholeB204B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!s || !compileFn) return null;
  const c = t => compileFn(t, { sourceName });
  const is = n => String(sourceName || '') === n;
  let m, r;

  if (STRIP_SCORN.test(String(text))) { r = c(String(text).replace(STRIP_SCORN, '')); return ok(r) ? r : null; }
  if (is('Silver Scrutiny') && /^you may cast this spell as though it had flash if X is 3 or less\.\s*draw X cards$/i.test(s.replace(/\n/g, ' '))) { r = c('Draw X cards.'); return ok(r) ? r : null; }
  if (is('From Under the Floorboards')) {
    if (/^create three tapped 2\/2 black Zombie creature tokens and you gain 3 life\.\s*if this spell's madness cost was paid, instead create X of those tokens and you gain X life$/i.test(s.replace(/\n/g, ' '))
      || /^if this spell's madness cost was paid, instead create X of those tokens and you gain X life$/i.test(s)) {
      r = c('Create three tapped 2/2 black Zombie creature tokens and you gain 3 life.');
      if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'create-token' || r.effects[1].kind !== 'life') return null;
      return done([{ kind: 'b204B-floorboards', token: r.effects[0], life: r.effects[1] }]);
    }
  }
  if (is("Kozilek's Return")) {
    const flat = s.replace(/\n/g, ' ');
    const trig = /\s*Whenever you cast an Eldrazi creature spell with mana value 7 or greater, you may exile this card from your graveyard\. If you do, this card deals 5 damage to each creature\.?$/i;
    if (trig.test(flat) && /deals 2 damage to each creature/i.test(flat)) { r = c(`${flat.replace(trig, '').replace(/\.?$/, '.')}`); return ok(r) ? r : null; }
    if (/^(?:you may )?exile this card from your graveyard\. if you do, (?:this card|Kozilek's Return|it) deals 5 damage to each creature$/i.test(s)) {
      r = c("Kozilek's Return deals 5 damage to each creature.");
      return ok(r) && !r.requirements.length ? done([{ kind: 'b204B-kozilek', effects: r.effects }], [{ kind: 'yes-no', bind: 'mayB204B', label: 'Exile Kozilek\u2019s Return to deal 5 damage to each creature?' }]) : null;
    }
  }
  if (is('Bloodlord of Vaasgoth') && /^it gains bloodthirst 3$/i.test(s)) return done([{ kind: 'b204B-bloodthirst', amount: 3 }]);
  if (is('Spiders-Man, Heroic Horde') && (m = s.match(/^(?:if (?:they were|it was|Spiders-Man was) cast using web-slinging, )(you gain 3 life and create two 2\/1 green Spider creature tokens with reach)$/i))) {
    r = c(`${m[1]}.`);
    return ok(r) && !r.requirements.length ? done([{ kind: 'b204B-if-web', effects: r.effects }]) : null;
  }
  if (is('Momentum Breaker')) {
    if (/^each opponent sacrifices a creature or Vehicle of their choice\. each opponent who can't discards a card$/i.test(s))
      return done([{ kind: 'b138B-note-cant-sacrifice', filter: 'creature or vehicle' }, { kind: 'sacrifice-many', scope: 'each-opponent', amount: 1, filter: 'creature or vehicle', bind: 'cards0' }, { kind: 'b204B-cant-discard' }],
        [{ kind: 'card-selection', bind: 'cards0', scope: 'each-opponent', filter: 'creature or vehicle', amount: 1, playerBind: null, label: 'Choose a creature or Vehicle to sacrifice' }]);
    if (/^you gain life equal to your speed$/i.test(s)) return done([{ kind: 'life', scope: 'you', amount: { kind: 'b152C-speed' }, deltaSign: 1 }]);
  }
  if (is('Twisted Sewer-Witch') && (m = s.match(/^(create a 1\/1 black Rat creature token with "This creature can't block\.?")\.? then for each Rat you control, create a Wicked Role token attached to that Rat$/i))) {
    r = c(`${m[1]}.`);
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'create-token' ? done([r.effects[0], { kind: 'b204B-rat-roles' }]) : null;
  }
  if (is('Bygone Marvels')) {
    const flat = s.replace(/\n/g, ' ');
    const trig = /^(?:Descend 8 \u2014 )?When you cast this spell, if there are eight or more permanent cards in your graveyard, copy this spell twice\. You may choose new targets for the copies\.\s*/i;
    if (/^(?:if there are eight or more permanent cards in your graveyard, )?copy this spell twice\. you may choose new targets for the copies$/i.test(flat)) return done([{ kind: 'copy-self', retarget: true }, { kind: 'copy-self', retarget: true }]);
    const rest = flat.replace(trig, '');
    if (/^return target permanent card from your graveyard to your hand\. exile Bygone Marvels$/i.test(rest)) {
      r = c('Return target permanent card from your graveyard to your hand.');
      return ok(r) ? done([...r.effects, { kind: 'b204B-exile-spell' }], r.requirements) : null;
    }
  }
  if (is('Suppressor Skyguard') && /^(?:if that player has another opponent who isn't being attacked, )prevent all combat damage that would be dealt to you this combat$/i.test(s)) return done([{ kind: 'b204B-skyguard' }]);
  if (is('Taigam, Ojutai Master') && /^(?:if Taigam attacked this turn, )that spell gains rebound$/i.test(s)) return done([{ kind: 'b204B-rebound' }]);
  if (is('Vulpine Harvester') && /^return target artifact card from your graveyard to the battlefield if its mana value is less than or equal to their total power$/i.test(s)) {
    r = c('Return target artifact card from your graveyard to the battlefield.');
    return ok(r) && r.effects.length === 1 && r.requirements.length === 1 ? done([{ kind: 'b204B-harvest', bind: r.requirements[0].bind }], r.requirements) : null;
  }
  if (is('Legolas, Master Archer') && /^(?:Legolas|SELF) deals damage equal to (?:his|its) power to up to one target creature$/i.test(s)) {
    r = c('This creature deals damage equal to its power to target creature.');
    if (!ok(r) || r.requirements.length !== 1) return null;
    return done(r.effects, [{ ...r.requirements[0], optional: true, label: 'up to one target creature' }]);
  }
  if (is("Diviner's Portent") && /^roll a d20 and add the number of cards in your hand\.?\s*1\u201414 \| draw X cards\.\s*15\+ \| scry X, then draw X cards$/i.test(s.replace(/\n/g, ' ')))
    return done([{ kind: 'b204B-portent' }], [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }]);
  if (is('Tawnos, the Toymaker') && /^(?:you may )?copy it, except the copy is an artifact in addition to its other types$/i.test(s))
    return done([{ kind: 'b204B-copy-spell' }], [{ kind: 'yes-no', bind: 'mayB204B', label: 'Copy that spell (the copy is also an artifact)?' }]);
  if (is('Decode Transmissions') && /^you draw two cards and lose 2 life\.\s*(?:Void \u2014 )?if a nonland permanent left the battlefield this turn or a spell was warped this turn, instead you draw two cards and each opponent loses 2 life$/i.test(s.replace(/\n/g, ' '))) {
    const a = c('You draw two cards and you lose 2 life.'), b = c('You draw two cards and each opponent loses 2 life.');
    return ok(a) && ok(b) && a.effects.length === 2 && b.effects.length === 2 ? done([a.effects[0], { kind: 'b204B-void', plain: [a.effects[1]], void: [b.effects[1]] }]) : null;
  }
  if (is('Panoptic Projektor') && /^the next face-down creature spell you cast this turn costs \{3\} less to cast$/i.test(s)) return done([{ kind: 'b204B-facedown-less', amount: 3 }]);
  return null;
}

/** ops.js runResolve: questions asked as a spell or ability resolves. */
export function gatherB204B(game, top, you, bindings, ask, gather) {
  for (const e of top.effects || []) {
    if (e?.kind === 'b204B-portent') {
      // The die is fixed by the spell's own id, so a replay of this step after a question rolls the same number.
      let h = 2166136261;
      for (const ch of `${top.id}|${game.turnNumber}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
      bindings.b204Broll = 1 + (h % 20);
      if (bindings.b204Broll + (you.deck.hand || []).length >= 15) gather([{ kind: 'scry', bind: 'b204Bscry', amount: Number(bindings.X || 0), label: 'Scry X' }]);
    }
    if (e?.kind === 'b204B-cant-discard') {
      const picks = {};
      for (const q of living(game)) {
        if (q.playerId === you.playerId || !(q.deck.hand || []).length) continue;
        if (controlled(game, q.playerId).some(x => { const d = definitionFor(game, x); return /\bCreature\b/.test(head(d)) || hasSub({ typeLine: d?.typeLine }, 'Vehicle'); })) continue;
        picks[q.playerId] = ask(`b204B:discard:${q.playerId}`, () => ({ playerId: q.playerId, cancellable: false, private: true, kind: 'choose-one', source: top.name || 'Momentum Breaker', title: `${top.name || 'Momentum Breaker'} \u2014 discard a card`, prompt: 'Discard a card.', options: q.deck.hand.map(x => ({ id: x.instanceId, label: nameOf(game, x), sub: definitionFor(game, x)?.typeLine || '', instanceId: x.instanceId, definitionId: x.definitionId })) }));
      }
      bindings.b204Bdiscards = picks;
    }
  }
}

export function applyB204B(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const spell = () => (game.stack || []).find(x => x.id === bindings.eventStackId && (x.kind === 'spell' || x.kind === 'spell-copy'));
  switch (effect.kind) {
    case 'b204B-floorboards': {
      const obj = game.__resolvingFull, mad = obj?.card?.instanceId === bindings.sourceId && obj.castMode === 'madness';
      const n = mad ? Number(bindings.X || 0) : 3;
      if (n > 0) run([{ ...effect.token, amount: n }, { ...effect.life, amount: n }]);
      return;
    }
    case 'b204B-kozilek': {
      const h = locateCardInGame(game, bindings.sourceId);
      if (bindings.mayB204B !== 'yes' && bindings.mayB204B !== true) { notes.push('Not exiled.'); return; }
      if (h?.zone !== 'graveyard') { notes.push('It is no longer in your graveyard.'); return; }
      moveCard(game, bindings.sourceId, 'exile', { onEvent: emit });
      run(effect.effects);
      return;
    }
    case 'b204B-bloodthirst': {
      const obj = spell();
      if (obj) { obj.bloodthirstB204B = (Number(obj.bloodthirstB204B) || 0) + effect.amount; notes.push(`It gains bloodthirst ${effect.amount}.`); }
      return;
    }
    case 'b204B-if-web': {
      const h = locateCardInGame(game, bindings.sourceId);
      // On the battlefield the permanent says how it was cast; once it has left, the note made as it entered does.
      const web = h?.zone === 'battlefield' ? h.card.castModeB143C === 'b204B-web' : game.b204Bweb?.[bindings.sourceId] === game.turnNumber;
      if (web) run(effect.effects); else notes.push('It was not cast using web-slinging.');
      return;
    }
    case 'b204B-cant-discard': {
      for (const [pid, id] of Object.entries(bindings.b204Bdiscards || {})) {
        const p = playerOf(game, pid), card = (p?.deck?.hand || []).find(x => x.instanceId === id);
        if (card) run([{ kind: 'discard', scope: 'you', amount: 1, cardIds: [id] }], null, pid);
      }
      return;
    }
    case 'b204B-rat-roles': {
      for (const card of controlled(game, controllerId).filter(x => hasSub(definitionFor(game, x), 'Rat') && /\b(?:Creature|Kindred)\b/.test(head(definitionFor(game, x))))) {
        applyRoleB116B(game, controllerId, { kind: 'b116B-role', role: 'wicked', hostBind: 'b204Bhost' }, { ...bindings, b204Bhost: card.instanceId }, notes, emit);
      }
      return;
    }
    case 'b204B-exile-spell': game.spellExileSelf = bindings.sourceId; return;
    case 'b204B-skyguard': {
      const attacker = bindings.eventController || bindings.eventPlayer;
      const attacked = new Set((game.combatState?.attackers || []).map(a => a.defenderId));
      if (!living(game).some(p => p.playerId !== attacker && p.playerId !== controllerId && !attacked.has(p.playerId))) { notes.push('Every other opponent of that player is being attacked: nothing is prevented.'); return; }
      game.combatPrevention = (game.combatPrevention || []).filter(x => x.turn === game.turnNumber);
      game.combatPrevention.push({ turn: game.turnNumber, scope: 'you', playerId: controllerId, cardId: null, combatB204B: Number(game.combatNumber || 1) });
      notes.push(`Combat damage to ${me?.displayName || 'you'} is prevented this combat.`);
      return;
    }
    case 'b204B-rebound': {
      const src = locateCardInGame(game, bindings.sourceId);
      if (!(src?.zone === 'battlefield' && src.card.attackedTurn === game.turnNumber) && !(bindings.eventLast && bindings.eventLast.attacking)) { notes.push('Taigam did not attack this turn.'); return; }
      const obj = spell();
      if (!obj || obj.kind !== 'spell' || obj.fromZone !== 'hand' || obj.to !== 'graveyard') { notes.push('Rebound makes no difference to that spell.'); return; }
      obj.to = 'exile';
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:b204B:${obj.id}`, controllerId: obj.controllerId, ownerId: obj.controllerId, when: { event: 'upkeep', whose: 'owner', afterTurn: game.turnNumber }, effects: [{ kind: 'request-special', special: 'rebound' }], requirements: [], sourceId: obj.card.instanceId, sourceDefinitionId: obj.card.definitionId, sourceName: nameOf(game, obj.card) }];
      notes.push(`${nameOf(game, obj.card)} gains rebound.`);
      return;
    }
    case 'b204B-harvest': {
      const id = bindings[effect.bind], h = id ? locateCardInGame(game, id) : null;
      if (h?.zone !== 'graveyard') return;
      const ids = new Set((game.combatState?.attackers || []).map(a => a.instanceId));
      const total = controlled(game, controllerId).filter(x => ids.has(x.instanceId) && hasSub(definitionFor(game, x), 'Phyrexian')).reduce((n, x) => n + Number(effectivePower(x, definitionFor(game, x), game) || 0), 0);
      const d = definitionFor(game, h.card);
      if (Number(d?.manaValue ?? d?.cmc ?? 0) > total) { notes.push(`${d?.name} has mana value greater than ${total}: it stays in the graveyard.`); return; }
      run([{ kind: 'return-from-graveyard', bind: effect.bind, to: 'battlefield', tapped: false }]);
      return;
    }
    case 'b204B-portent': {
      const roll = Number(bindings.b204Broll || 0), total = roll + (me?.deck?.hand || []).length, x = Number(bindings.X || 0);
      notes.push(`Rolled ${roll}, plus ${total - roll} card(s) in hand: ${total}.`);
      emit({ type: 'die-rolled', controllerId, playerId: controllerId, sides: 20, result: roll, sourceId: bindings.sourceId });
      if (total >= 15 && x > 0) run([{ kind: 'scry', scope: 'you', amount: x, bind: 'b204Bscry' }]);
      if (x > 0) run([{ kind: 'draw', scope: 'you', amount: x }]);
      return;
    }
    case 'b204B-copy-spell': {
      if (bindings.mayB204B !== 'yes' && bindings.mayB204B !== true) { notes.push('Not copied.'); return; }
      const before = (game.stack || []).length;
      run([{ kind: 'copy-stack', bind: 'eventStackId', soft: true }]);
      const copy = (game.stack || []).length > before ? game.stack[game.stack.length - 1] : null;
      if (!copy?.card) return;
      copy.card.temporaryEffects = [...(copy.card.temporaryEffects || []), { kind: 'animate', addTypes: ['Artifact'] }];
      return;
    }
    case 'b204B-void': run(game.b135C?.turn === Number(game.turnNumber || 0) && game.b135C.left ? effect.void : effect.plain); return;
    case 'b204B-facedown-less':
      if (me) me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b204B-facedown-less', amount: effect.amount, expires: 'cleanup' }];
      notes.push(`The next face-down creature spell you cast this turn costs {${effect.amount}} less.`);
      return;
    default:
  }
}
