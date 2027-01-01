// Phase 14 batch 103 (agent A): seventh-pass cards. Every reader takes ONE card's whole wording (never an optional name or
// condition), otherwise null and the card stays by hand.
import { locateCardInGame, moveCard, cardMatchesFilter } from './effects.js';

const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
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
  return null;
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
    default:
  }
}
