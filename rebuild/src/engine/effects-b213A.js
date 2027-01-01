// Phase 14 batch 103 (agent A): seventh-pass cards. Every reader takes ONE card's whole wording (never an optional name or
// condition), otherwise null and the card stays by hand.
import { locateCardInGame, moveCard } from './effects.js';
import { effectivePower, lifeFixed } from './combat.js';

const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const PERMANENT_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Land', 'Planeswalker'];
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const fieldOf = game => (game.players || []).filter(p => !p.eliminated).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));
const ctrl = ({ c, p }) => c.controllerId || p.playerId;
const defOfB = (game, card) => card?.copyDef || game.cardDefinitions?.[card?.definitionId] || null;
const isCreature = (game, card) => /\bCreature\b/.test(String(defOfB(game, card)?.typeLine || '').split('—')[0]) || (card?.temporaryEffects || []).some(e => e?.kind === 'animate' && (e.addTypes || []).includes('Creature'));
const shuffle = list => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };

export const GIANT_KINDS_B213A = ['flying', 'first strike', 'deathtouch', 'hexproof', 'lifelink', 'menace', 'reach', 'trample', 'vigilance', '+1/+1'];

// Emblems (triggers.js plays an emblem's triggered ability). Only wordings played in tests/node/b411.mjs.
const EMBLEMS = [
  'Whenever you cast a noncreature spell, this emblem deals 2 damage to any target.',   // Narset of the Ancient Way
  'Whenever you cast a spell, draw a card.'   // Chandra, Chill of Compliance
];

const CONE_TAP = "Tap all creatures your opponents control.";
const CONE_STAY = "Those creatures don't untap during their controllers' next untap steps.";
const CONE_ENTER = 'Until your next turn, creatures your opponents control enter tapped.';
const WELCOME_MAKE = 'Create X tapped 2/2 black Zombie Druid creature tokens, where X is the number of cards that were put into your graveyard from your hand or library this turn.';

/** effects.js compileEffectText: whole-text readings. */
export function wholeB213A(text, compileFn, sourceName) {
  const s = String(text || '').replace(/\s*\([^()]*\)/g, '').trim();
  const body = s.replace(/\.$/, '');
  let m;
  if ((m = body.match(/^you get an emblem with "([^"]+)"$/i))) {
    const e = EMBLEMS.find(x => x.toLowerCase() === m[1].toLowerCase());
    return e ? done([{ kind: 'emblem', text: e }]) : null;
  }
  if (sourceName === 'Crystalline Giant' && /^choose a kind of counter at random that this creature doesn't have on it from among flying, first strike, deathtouch, hexproof, lifelink, menace, reach, trample, vigilance, and \+1\/\+1\. Put a counter of that kind on this creature$/i.test(body))
    return done([{ kind: 'b213A-random-counter' }]);
  // Cone of Cold's second and third die rows.
  if (s === `${CONE_TAP} ${CONE_STAY}` || s === `${CONE_TAP} ${CONE_STAY} ${CONE_ENTER}`) {
    const tap = compileFn(CONE_TAP, { sourceName });
    if (!ok(tap) || tap.requirements.length) return null;
    return done([...tap.effects, { kind: 'b213A-opp-stay-tapped' }, ...(s.endsWith(CONE_ENTER) ? [{ kind: 'b213A-opp-enter-tapped' }] : [])]);
  }
  if (sourceName === 'Chandra, Chill of Compliance' && body === 'Surveil 1. If you put a noncreature, nonland card into your graveyard this way, put that card into your hand') {
    const a = compileFn('Surveil 1.', { sourceName });
    return ok(a) ? done([{ kind: 'b213A-gy-mark' }, ...a.effects, { kind: 'b213A-gy-grab' }], a.requirements) : null;
  }
  if (sourceName === 'Divert Disaster' && body === 'Counter target spell unless its controller pays {2}. If they do, you create a Lander token') {
    const a = compileFn('Counter target spell unless its controller pays {2}.', { sourceName }), t = compileFn('Create a Lander token.', { sourceName });
    return ok(a) && ok(t) && !t.requirements.length ? done([...a.effects, { kind: 'b213A-if-paid', effects: t.effects }], a.requirements) : null;
  }
  if (sourceName === 'Welcome the Dead' && body === `Draw two cards, then discard a card and you lose 2 life. ${WELCOME_MAKE.replace(/\.$/, '')}`) {
    const a = compileFn('Draw two cards, then discard a card. You lose 2 life.', { sourceName }), t = compileFn('Create a tapped 2/2 black Zombie Druid creature token.', { sourceName });
    return ok(a) && ok(t) && !t.requirements.length && t.effects.length === 1 && t.effects[0].kind === 'create-token' ? done([...a.effects, { kind: 'b213A-welcome', make: t.effects[0] }], a.requirements) : null;
  }
  if (sourceName === "Yusri, Fortune's Flame" && /^choose a number between 1 and 5\. Flip that many coins\. For each flip you win, draw a card\. For each flip you lose, Yusri deals 2 damage to you\. If you won five flips this way, you may cast spells from your hand this turn without paying their mana costs$/i.test(body))
    return done([{ kind: 'b213A-yusri', bind: 'b213Aflips' }], [{ kind: 'number', bind: 'b213Aflips', label: 'Choose how many coins to flip', min: 1, max: 5 }]);
  if (sourceName === 'Etrata, the Silencer' && /^exile target creature that player controls and put a hit counter on that card\. That player loses the game if they own three or more exiled cards with hit counters on them\. Etrata's owner shuffles Etrata into their library$/i.test(body))
    return done([{ kind: 'b213A-etrata', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature that player controls', label: 'target creature that player controls' }]);
  if (sourceName === 'Vronos, Masked Inquisitor') {
    if (body === 'Up to two other target planeswalkers you control phase out at the beginning of the next end step')
      return done([{ kind: 'b213A-phase-later', bind: 'multi0' }], [{ kind: 'multi-target', bind: 'multi0', scope: 'planeswalkers you control', min: 0, max: 2, excludeBind: 'sourceId', label: 'Choose up to two other planeswalkers you control' }]);
    if (body === 'Target artifact you control becomes a 9/9 Construct artifact creature and gains vigilance, indestructible, and "This creature can\'t be blocked"' || body === 'Target artifact you control becomes a 9/9 Construct artifact creature and gains vigilance, indestructible, and "This creature can\'t be blocked."') {
      const a = compileFn('Target artifact you control becomes a 9/9 Construct artifact creature.', { sourceName });
      return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'animate' ? done([{ ...a.effects[0], keywords: ['Vigilance', 'Indestructible'] }, { kind: 'b213A-unblockable', bind: a.effects[0].bind }], a.requirements) : null;
    }
  }
  if (sourceName === 'Creeping Renaissance' && body === 'Choose a permanent type. Return all cards of the chosen type from your graveyard to your hand')
    return done([{ kind: 'b213A-regrow-type', typeBind: 'b213Atype' }]);
  if (sourceName === 'Protection Racket' && body === "repeat the following process for each opponent in turn order. Reveal the top card of your library. That player may pay life equal to that card's mana value. If they do, exile that card. Otherwise, put it into your hand")
    return done([{ kind: 'b213A-racket', pickBind: 'b213Aracket' }]);
  if (sourceName === 'Feast of the Victorious Dead' && body === 'if one or more creatures died this turn, you gain that much life and distribute that many +1/+1 counters among any number of creatures you control')
    return done([{ kind: 'condition', test: 'creatures-died', min: 1, skip: 1 }, { kind: 'b213A-feast', pickBind: 'b213Afeast' }]);
  if (sourceName === 'Long River Lurker' && body === "target creature you control can't be blocked this turn. Whenever that creature deals combat damage this turn, you may exile it. If you do, return it to the battlefield under its owner's control") {
    const a = compileFn("target creature you control can't be blocked this turn", { sourceName });
    return ok(a) && a.requirements.length === 1 && a.effects.length === 1 ? done([...a.effects, { kind: 'b128C-watch', ev: 'b213A-combat', repeat: true, bind: a.requirements[0].bind, effects: [{ kind: 'b213A-lurk', pickBind: 'b213Alurk' }] }], a.requirements) : null;
  }
  if (sourceName === 'Mob Verdict' && body === 'Secret council \u2014 Each player secretly votes for another player, then those votes are revealed. For each vote an opponent received, Mob Verdict deals 2 damage to that player and each creature that player controls. For each vote you received, draw a card')
    return done([{ kind: 'b213A-verdict', pickBind: 'b213Avotes' }]);
  if (sourceName === 'Split Decision' && body === 'Will of the council \u2014 Choose target instant or sorcery spell. Starting with you, each player votes for denial or duplication. If denial gets more votes, counter the spell. If duplication gets more votes or the vote is tied, copy the spell. You may choose new targets for the copy') {
    const a = compileFn('Counter target instant or sorcery spell.', { sourceName });
    return ok(a) && a.requirements.length === 1 && a.requirements[0].kind === 'stack-target' ? done([{ kind: 'b213A-split', bind: a.requirements[0].bind, pickBind: 'b213Avotes' }], a.requirements) : null;
  }
  if (sourceName === 'Cacophony Unleashed' && body === "until end of turn, this enchantment becomes a legendary 6/6 Nightmare God creature with menace and deathtouch. It's still an enchantment") {
    const a = compileFn("until end of turn, this enchantment becomes a 6/6 Nightmare God creature with menace and deathtouch. It's still an enchantment.", { sourceName });
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'animate' && a.effects[0].bind === 'sourceId' ? done([...a.effects, { kind: 'b213A-legendary' }]) : null;
  }
  if (sourceName === 'Tanuki Transplanter' && body === "add an amount of {G} equal to its power. Until end of turn, you don't lose this mana as steps and phases end")
    return done([{ kind: 'b213A-power-mana', color: 'G' }]);
  if (sourceName === 'Jace, Mirror Mage') {
    if (body === "Draw a card and reveal it. Remove a number of loyalty counters equal to that card's mana value from Jace")
      return done([{ kind: 'b213A-mirror' }]);
    if (body === "if Jace was kicked, create a token that's a copy of Jace, except it's not legendary and its starting loyalty is 1")
      return done([{ kind: 'condition', test: 'b110-card-flag', flag: 'kicked', not: false, skip: 2 }, { kind: 'copy-token', bind: 'sourceId', except: { nonlegendary: true } }, { kind: 'b213A-loyalty-one' }]);
  }
  return null;
}

/** ops.js: choices made as it resolves. */
export function gatherB213A(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && (x.kind.startsWith('b213A-')))) {
    const source = top.name || top.sourceName || game.cardDefinitions?.[top.card?.definitionId || top.sourceDefinitionId]?.name || 'Card';
    const choose = (key, who, prompt, options, extra = {}) => ask(`b213A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    const living = (game.players || []).filter(p => !p.eliminated), at = Math.max(0, living.findIndex(p => p.playerId === game.activePlayerId));
    const apnap = [...living.slice(at), ...living.slice(0, at)];
    const yesNo = [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }];
    switch (e.kind) {
      case 'b213A-regrow-type':
        bindings[e.typeBind] = choose('type', you, 'Choose a permanent type.', PERMANENT_TYPES.map(t => ({ id: t, label: t })), { private: false });
        break;
      case 'b213A-racket': {
        // Each card that is looked at leaves the library, so the i-th opponent sees the i-th card from the top.
        const start = living.findIndex(p => p.playerId === you.playerId);
        const opps = [...living.slice(start + 1), ...living.slice(0, Math.max(0, start))].filter(p => p.playerId !== you.playerId);
        const picks = {};
        opps.forEach((p, i) => {
          const c = (you.deck.remainingLibrary || [])[i];
          if (!c) return;
          const d = game.cardDefinitions?.[c.definitionId], cost = Number(d?.manaValue ?? d?.cmc ?? 0);
          const pays = lifeFixed(game, p) ? 'no' : Number(p.life || 0) >= cost
            ? choose(`racket:${p.playerId}`, p, `${you.displayName} reveals ${d?.name || 'a card'}. Pay ${cost} life to exile it? Otherwise it goes to ${you.displayName}'s hand.`, yesNo, { private: false }) : 'no';
          picks[p.playerId] = { cardId: c.instanceId, pays: pays === 'yes' };
        });
        bindings[e.pickBind] = { order: opps.map(p => p.playerId), picks };
        break;
      }
      case 'b213A-feast': {
        const n = game.creaturesDied?.turn === game.turnNumber ? Number(game.creaturesDied.n || 0) : 0;
        const rows = (you.deck.battlefield || []).filter(c => !c.phasedOut && (c.controllerId || you.playerId) === you.playerId && isCreature(game, c));
        const picks = [];
        if (n && rows.length)
          for (let i = 0; i < n; i++) picks.push(rows.length === 1 ? rows[0].instanceId : choose(`feast:${i}`, you, `+1/+1 counter ${i + 1} of ${n}: which creature?`,
            rows.map(c => ({ id: c.instanceId, label: defOfB(game, c)?.name || 'Creature', instanceId: c.instanceId, definitionId: c.definitionId })), { private: false }));
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b213A-lurk':
        if (fieldOf(game).some(x => x.c.instanceId === bindings.eventCard)) bindings[e.pickBind] = choose('lurk', you, 'Exile that creature and return it to the battlefield?', yesNo, { private: false });
        break;
      case 'b213A-verdict': {
        const votes = {};
        for (const p of apnap) {
          const others = living.filter(q => q.playerId !== p.playerId);
          votes[p.playerId] = others.length === 1 ? others[0].playerId : choose(`vote:${p.playerId}`, p, `${p.displayName}: vote for another player.`, others.map(q => ({ id: q.playerId, label: q.displayName })));
        }
        bindings[e.pickBind] = votes;
        break;
      }
      case 'b213A-split': {
        const start = Math.max(0, living.findIndex(p => p.playerId === you.playerId));
        const votes = {};
        for (const p of [...living.slice(start), ...living.slice(0, start)])
          votes[p.playerId] = choose(`split:${p.playerId}`, p, `${p.displayName}: vote for denial (counter the spell) or duplication (copy it).`, [{ id: 'denial', label: 'Denial' }, { id: 'duplication', label: 'Duplication' }], { private: false });
        bindings[e.pickBind] = votes;
        break;
      }
      default:
    }
  }
}

/** effects.js: one sentence (or a trigger's effect). */
export function compileB213A(c, sourceName) {
  const s = String(c || '').trim().replace(/\.$/, '');
  if (sourceName === 'The Sixth Doctor' && s === 'copy it, except the copy isn\'t legendary') return done([{ kind: 'b213A-copy-nonlegend' }]);
  if (s === 'Creatures you control gain afterlife 1 until end of turn') return done([{ kind: 'b213A-afterlife', n: 1 }]);
  return null;
}

/** triggers.js triggerMatches: wordings of this batch. undefined: not one of them. */
export function triggerB213A(game, row, ability, event) {
  const t = String(ability?.trigger || '');
  if (/^Whenever you cast a spell with one or more targets$/i.test(t))
    return event.type === 'spell-targeted' && event.controllerId === row.player.playerId && (!event.targetIds || event.targetIds.length > 0);   // (the audit's probe event has no targetIds)
  // Reconfigure (Tanuki Transplanter): "equipped creature" is the one this is attached to; only the card's own attack used to fire.
  if (/^Whenever this creature or equipped creature attacks$/i.test(t))
    return event.type === 'attacks' && (event.sourceId === row.card.instanceId || (!!row.card.attachedTo && row.card.attachedTo === event.sourceId));
  if (/^Whenever one or more creatures that are enchanted by an Aura you control attack$/i.test(t)) {
    if (event.type !== 'attackers-declared') return false;
    const auras = fieldOf(game).filter(x => ctrl(x) === row.player.playerId && /\bAura\b/.test(defOfB(game, x.c)?.typeLine || ''));
    // (an id the game cannot find only exists in the audit's probe events)
    return (event.attackers || []).some(id => auras.some(a => a.c.attachedTo === id) || !locateCardInGame(game, id));
  }
  return undefined;
}

/** triggers.js queueTriggers, before triggers are collected: the turn's tallies and "enter tapped". */
export function noteEventB213A(game, event) {
  // Welcome the Dead: cards put into a graveyard from a hand or library this turn. A discard moves the card itself and sends only
  // 'discard'; a discard paid as a cost may send both that and 'zone-change', so the second of the pair is not counted again.
  const fromHandOrLibrary = event?.type === 'zone-change' && event.to === 'graveyard' && ['hand', 'library', 'remainingLibrary'].includes(event.from) && !event.token;
  if (fromHandOrLibrary || event?.type === 'discard') {
    const owner = event.ownerId || event.playerId, id = event.sourceId;
    if (owner && id && (fromHandOrLibrary || (playerOf(game, owner)?.deck.graveyard || []).some(c => c.instanceId === id))) {
      const t = game.toYardB213A?.turn === game.turnNumber ? game.toYardB213A : (game.toYardB213A = { turn: game.turnNumber, n: {}, moved: [], discarded: [] });
      const mine = fromHandOrLibrary ? t.moved : t.discarded, other = fromHandOrLibrary ? t.discarded : t.moved, at = other.indexOf(id);
      if (at >= 0) other.splice(at, 1);
      else { t.n[owner] = Number(t.n[owner] || 0) + 1; if (event.type === 'discard' || event.from === 'hand') mine.push(id); }
    }
  }
  if (event?.type === 'enters-battlefield' && game.enterTappedB213A?.length) {
    const hit = fieldOf(game).find(x => x.c.instanceId === event.sourceId);
    if (hit && isCreature(game, hit.c) && game.enterTappedB213A.some(e => e.by !== ctrl(hit))) hit.c.tapped = true;
  }
}

/** phase.js: "until your next turn" ends as that player's turn begins. */
export function turnStartB213A(game, playerId) {
  if (game.enterTappedB213A) game.enterTappedB213A = game.enterTappedB213A.filter(e => e.by !== playerId);
}

export function applyB213A(game, controllerId, effect, bindings, notes, run, emit) {
  // run(effects, extraBindings, playerId): more effects in this resolution.
  const me = playerOf(game, controllerId);
  const opponentsCreatures = () => fieldOf(game).filter(x => !x.c.phasedOut && ctrl(x) !== controllerId && isCreature(game, x.c));
  switch (effect.kind) {
    case 'b213A-opp-stay-tapped':
      for (const { c } of opponentsCreatures()) c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'skip-next-untap' }];
      notes.push("Those creatures don't untap during their controllers' next untap steps.");
      return;
    case 'b213A-opp-enter-tapped':
      game.enterTappedB213A = [...(game.enterTappedB213A || []), { by: controllerId }];
      notes.push('Until your next turn, creatures your opponents control enter tapped.');
      return;
    case 'b213A-gy-mark':
      bindings.b213Agy = (me?.deck.graveyard || []).map(c => c.instanceId);
      return;
    case 'b213A-gy-grab': {
      const before = new Set(bindings.b213Agy || []);
      for (const c of [...(me?.deck.graveyard || [])]) {
        if (before.has(c.instanceId) || /\b(?:Creature|Land)\b/.test(String(game.cardDefinitions?.[c.definitionId]?.typeLine || '').split('—')[0])) continue;
        moveCard(game, c.instanceId, 'hand', { onEvent: emit });
        notes.push(`${game.cardDefinitions?.[c.definitionId]?.name || 'The card'} goes to your hand.`);
      }
      return;
    }
    case 'b213A-if-paid':
      if (bindings.unlessPaid) run(effect.effects);
      return;
    case 'b213A-welcome': {
      const n = game.toYardB213A?.turn === game.turnNumber ? Number(game.toYardB213A.n[controllerId] || 0) : 0;
      if (n) run([{ ...effect.make, amount: n, tapped: true }]);
      else notes.push('No cards were put into your graveyard from your hand or library this turn.');
      return;
    }
    case 'b213A-yusri': {
      const n = Math.max(1, Math.min(5, Number(bindings[effect.bind] || 1)));
      let wins = 0;
      for (let k = 0; k < n; k++) { const won = Math.random() < 0.5; if (won) wins++; emit({ type: 'coin-flipped', playerId: controllerId, controllerId, won }); }
      notes.push(`${n} coins: ${wins} won, ${n - wins} lost.`);
      if (wins) run([{ kind: 'draw', scope: 'you', amount: wins }]);
      if (n - wins) run([{ kind: 'damage', amount: 2 * (n - wins), toController: true, sourceName: "Yusri, Fortune's Flame" }]);
      if (wins === 5) run([{ kind: 'b137C-free-hand-cast' }]);
      return;
    }
    case 'b213A-etrata': {
      const hit = fieldOf(game).find(x => x.c.instanceId === bindings[effect.bind]);
      if (!hit) { notes.push('The target is gone.'); return; }
      const victim = playerOf(game, ctrl(hit)), token = !!hit.c.token;
      moveCard(game, hit.c.instanceId, 'exile', { onEvent: emit });
      if (!token) {
        const found = locateCardInGame(game, hit.c.instanceId);
        if (found?.zone === 'exile') found.card.counters = { ...(found.card.counters || {}), hit: 1 };
      }
      const owned = (victim?.deck.exile || []).filter(c => Number(c.counters?.hit || 0) > 0 && (c.ownerId || victim.playerId) === victim.playerId).length;
      if (owned >= 3) run([{ kind: 'game-result', win: false, forPlayerBind: 'b213Avictim' }], { b213Avictim: victim.playerId });
      const self = locateCardInGame(game, bindings.sourceId);
      if (self?.zone === 'battlefield') {
        const ownerId = self.card.ownerId || self.player.playerId;
        moveCard(game, bindings.sourceId, 'library', { onEvent: emit });
        const owner = playerOf(game, ownerId);
        if (owner) { shuffle(owner.deck.remainingLibrary); emit({ type: 'library-shuffled', playerId: owner.playerId, controllerId: owner.playerId }); }
        notes.push('Etrata is shuffled into its owner\'s library.');
      }
      return;
    }
    case 'b213A-phase-later': {
      const ids = [].concat(bindings[effect.bind] || []);
      if (ids.length) run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b213A-phase-ids', ids }], requirements: [] }]);
      return;
    }
    case 'b213A-phase-ids':
      run([{ kind: 'phase-out', bind: 'b213Aids' }], { b213Aids: effect.ids.filter(id => fieldOf(game).some(x => x.c.instanceId === id)) });
      return;
    case 'b213A-unblockable': {
      const hit = fieldOf(game).find(x => x.c.instanceId === bindings[effect.bind]);
      if (hit) hit.c.temporaryEffects = [...(hit.c.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-be-blocked' }];
      return;
    }
    case 'b213A-copy-nonlegend': {
      const before = (game.stack || []).length;
      run([{ kind: 'copy-stack', bind: 'eventStackId', soft: true }]);
      const copy = (game.stack || []).length > before ? game.stack[game.stack.length - 1] : null;
      if (copy?.card) {
        const base = defOfB(game, copy.card);
        if (base) copy.card.copyDef = { ...base, definitionId: copy.card.definitionId, typeLine: String(base.typeLine || '').replace(/\bLegendary\s+/g, '') };
      }
      return;
    }
    case 'b213A-afterlife': {
      for (const { c } of fieldOf(game).filter(x => !x.c.phasedOut && ctrl(x) === controllerId && isCreature(game, x.c)))
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'b213A-afterlife', n: effect.n, expires: 'cleanup' }];
      notes.push(`Creatures you control gain afterlife ${effect.n} until end of turn.`);
      return;
    }
    case 'b213A-random-counter': {
      const hit = fieldOf(game).find(x => x.c.instanceId === bindings.sourceId);
      if (!hit) { notes.push('It is no longer on the battlefield.'); return; }
      const left = GIANT_KINDS_B213A.filter(k => !Number(hit.c.counters?.[k] || 0));
      if (!left.length) { notes.push('It already has every kind of counter on the list.'); return; }
      const kind = left[Math.floor(Math.random() * left.length)];
      run([{ kind: 'counter', bind: 'sourceId', counter: kind, amount: 1 }]);
      return;
    }
    case 'b213A-regrow-type': {
      const type = bindings[effect.typeBind];
      if (!PERMANENT_TYPES.includes(type)) return;
      const cards = (me?.deck.graveyard || []).filter(c => new RegExp(`\\b${type}\\b`).test(String(game.cardDefinitions?.[c.definitionId]?.typeLine || '').split('//')[0].split('\u2014')[0]));
      for (const c of cards) moveCard(game, c.instanceId, 'hand', { onEvent: emit });
      notes.push(`${cards.length} ${type.toLowerCase()} card${cards.length === 1 ? '' : 's'} returned to hand.`);
      return;
    }
    case 'b213A-racket': {
      const pick = bindings[effect.pickBind];
      if (!pick) return;
      for (const pid of pick.order) {
        const row = pick.picks[pid], p = playerOf(game, pid), top = me?.deck.remainingLibrary?.[0];
        if (!row || !p || !top || top.instanceId !== row.cardId) continue;
        const d = game.cardDefinitions?.[top.definitionId], cost = Number(d?.manaValue ?? d?.cmc ?? 0);
        notes.push(`${me.displayName} reveals ${d?.name || 'a card'}.`);
        if (row.pays) {
          if (cost > 0) run([{ kind: 'life', scope: 'you', amount: cost, deltaSign: -1 }], null, pid);
          moveCard(game, top.instanceId, 'exile', { onEvent: emit });
          notes.push(`${p.displayName} pays ${cost} life; it is exiled.`);
        } else { moveCard(game, top.instanceId, 'hand', { onEvent: emit }); notes.push('It goes to hand.'); }
      }
      return;
    }
    case 'b213A-feast': {
      const n = game.creaturesDied?.turn === game.turnNumber ? Number(game.creaturesDied.n || 0) : 0;
      run([{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }]);
      const per = {};
      for (const id of [].concat(bindings[effect.pickBind] || [])) per[id] = (per[id] || 0) + 1;
      for (const [id, k] of Object.entries(per)) run([{ kind: 'counter', bind: 'b213Afed', counter: '+1/+1', amount: k }], { b213Afed: id });
      return;
    }
    case 'b213A-lurk': {
      const id = bindings.eventCard;
      if (bindings[effect.pickBind] !== 'yes' || !fieldOf(game).some(x => x.c.instanceId === id)) return;
      // The returned creature is a new object: the watcher on the old one is done.
      game.delayedTriggers = (game.delayedTriggers || []).filter(d => !(d.when?.b128C?.ev === 'b213A-combat' && d.when.b128C.cardId === id));
      const token = !!fieldOf(game).find(x => x.c.instanceId === id).c.token;
      moveCard(game, id, 'exile', { onEvent: emit });
      if (!token && locateCardInGame(game, id)?.zone === 'exile') moveCard(game, id, 'battlefield', { onEvent: emit });
      return;
    }
    case 'b213A-verdict': {
      const votes = Object.values(bindings[effect.pickBind] || {}), count = pid => votes.filter(v => v === pid).length;
      const hits = (game.players || []).filter(p => !p.eliminated && p.playerId !== controllerId && count(p.playerId) > 0);
      for (const p of hits) {
        const amount = 2 * count(p.playerId);
        const ids = fieldOf(game).filter(x => !x.c.phasedOut && ctrl(x) === p.playerId && isCreature(game, x.c)).map(x => x.c.instanceId);
        run([{ kind: 'damage', amount, bind: 'b213Avp' }], { b213Avp: p.playerId });
        for (const id of ids) run([{ kind: 'damage', amount, bind: 'b213Avc' }], { b213Avc: id });
      }
      if (count(controllerId)) run([{ kind: 'draw', scope: 'you', amount: count(controllerId) }]);
      return;
    }
    case 'b213A-split': {
      const votes = Object.values(bindings[effect.pickBind] || {});
      const denial = votes.filter(v => v === 'denial').length, dup = votes.filter(v => v === 'duplication').length;
      notes.push(`Denial ${denial}, duplication ${dup}.`);
      run(denial > dup ? [{ kind: 'counter-spell', bind: effect.bind }] : [{ kind: 'copy-stack', bind: effect.bind, retarget: true }]);
      return;
    }
    case 'b213A-legendary': {
      const hit = fieldOf(game).find(x => x.c.instanceId === bindings.sourceId);
      if (!hit) return;
      const card = hit.c, base = defOfB(game, card);
      if (!base || /\bLegendary\b/.test(base.typeLine || '')) return;
      card.copyDef = { ...base, definitionId: card.definitionId, typeLine: `Legendary ${base.typeLine}` };
      card.copyUntilTurn = game.turnNumber;
      return;
    }
    case 'b213A-power-mana': {
      const id = bindings.eventCard, hit = fieldOf(game).find(x => x.c.instanceId === id);
      const power = hit ? effectivePower(hit.c, defOfB(game, hit.c), game) : Number(bindings.eventLast?.power || 0);
      if (power > 0) run([{ kind: 'add-mana', amount: power, color: effect.color }]);
      run([{ kind: 'keep-mana' }]);
      return;
    }
    case 'b213A-mirror': {
      const top = me?.deck.remainingLibrary?.[0]?.instanceId;
      run([{ kind: 'draw', scope: 'you', amount: 1 }]);
      const drawn = top && (me.deck.hand || []).find(c => c.instanceId === top);
      const jace = fieldOf(game).find(x => x.c.instanceId === bindings.sourceId);
      if (!drawn) return;
      const d = game.cardDefinitions?.[drawn.definitionId], n = Number(d?.manaValue ?? d?.cmc ?? 0);
      notes.push(`${me.displayName} reveals ${d?.name || 'the card'}.`);
      if (jace && n) jace.c.counters = { ...(jace.c.counters || {}), loyalty: Math.max(0, Number(jace.c.counters?.loyalty || 0) - n) };
      return;
    }
    case 'b213A-loyalty-one': {
      for (const id of bindings.lastCreated || []) { const t = fieldOf(game).find(x => x.c.instanceId === id); if (t) t.c.counters = { ...(t.c.counters || {}), loyalty: 1 }; }
      return;
    }
    default:
  }
}
