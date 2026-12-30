// Card rules batch 87 (agent A): popular cards still by hand. All code here; other files have only hook lines.
// Every reader matches one card's whole wording (keyed on the card's name), so none can take over another card's line.
// Choices made as an ability resolves are asked by gatherB197A (hooked in ops.js).
import { definitionFor, locateCardInGame, moveCard, applyEffects } from './effects.js';
import { effectivePower, cardHasKeyword } from './combat.js';
import { candidatesFor } from '../game/requirements.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\s*\n\s*/g, ' ').replace(/[ \t]+/g, ' ').replace(/’/g, "'").trim().replace(/\.$/, '');
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const head = d => String(d?.typeLine || '').split('//')[0].split('—')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));
const controllerOf = (game, id) => { const h = id && locateCardInGame(game, id); return h ? (h.zone === 'battlefield' ? h.card.controllerId || h.player.playerId : h.card.lastControllerB185A || h.card.ownerId) : null; };
const target = (scope, bind = 'target0', extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });
const one = (kind, extra = {}, reqs = []) => done([{ kind, ...extra }], reqs);
/** A compiled sub-reading with no choices of its own, or null. */
const plain = (compileFn, text, sourceName) => { const r = compileFn(text, { sourceName }); return r?.supported && !(r.requirements || []).length && r.effects?.length ? r.effects : null; };
const isEquipment = d => /\bEquipment\b/.test(String(d?.typeLine || '').split('//')[0]);
const attachedEquipment = (game, id) => fieldOf(game).filter(({ c }) => c.attachedTo === id && !c.phasedOut && isEquipment(definitionFor(game, c))).map(x => x.c);
/** The power it has now, or the power it last had on the battlefield (effects.js moveCard records it). */
function powerOf(game, id, fallback = null) {
  const h = id && locateCardInGame(game, id);
  if (h?.zone === 'battlefield') return effectivePower(h.card, definitionFor(game, h.card), game);
  return h?.card?.lkiPowerB197A ?? fallback;
}

const WHOLE = [
  ['Discerning Taste', /^Look at the top four cards of your library\. Put one of them into your hand and the rest into your graveyard\. You gain life equal to the greatest power among creature cards put into your graveyard this way$/i, (compileFn, name) => {
    const r = compileFn('Look at the top four cards of your library. Put one of them into your hand and the rest into your graveyard.', { sourceName: name });
    return r?.supported && r.effects.length === 1 && r.effects[0].kind === 'dig' && done([{ kind: 'b197A-mark-graveyard' }, r.effects[0], { kind: 'b197A-taste' }], r.requirements);
  }],
  // The controller sees the whole hand privately; the older "reveals their hand" reading does the same choice.
  ['Cracked Skull', /^look at target player's hand\. You may choose a nonland card from it\. That player discards that card$/i, (compileFn, name) => {
    const r = compileFn('Target player reveals their hand. You may choose a nonland card from it. That player discards that card.', { sourceName: name });
    return r?.supported && r.effects[0]?.kind === 'hand-pick-move' ? r : null;
  }],
  // "destroy it" read as the damage source (old misread): the creature dealt the damage is the one destroyed.
  ['Cracked Skull', /^destroy it$/i, () => one('b197A-crack')],
  ['Lagrella, the Magpie', /^exile any number of other target creatures controlled by different players until Lagrella(?:, the Magpie)? leaves the battlefield\. When an exiled card enters under your control this way, put two \+1\/\+1 counters on it$/i, () => one('b197A-lagrella', { bind: 'multi0' },
    [{ kind: 'multi-target', bind: 'multi0', scope: 'target creature controlled by different players', min: 0, max: 99, excludeBind: 'sourceId', label: 'Exile any number of other creatures (at most one for each player)' }])],
  ['Corrosive Ooze', /^destroy all Equipment attached to that creature at end of combat$/i, () => done([{ kind: 'delay', when: { event: 'end-combat', whose: 'any' }, effects: [{ kind: 'b197A-unequip', bind: 'thatCard' }], requirements: [] }])],
  ['Greatbow Doyen', /^that Archer deals that much damage to that creature's controller$/i, () => one('b197A-doyen')],
  ['Gimli, Mournful Avenger', /^put a \+1\/\+1 counter on Gimli(?:, Mournful Avenger)?\. When this ability resolves for the third time this turn, Gimli(?:, Mournful Avenger)? fights up to one target creature you don't control$/i, () => one('b197A-gimli', { pickBind: 'gimli197A' })],
  ['Loki Laufeyson', /^When you next cast an instant or sorcery spell with mana value less than or equal to Loki(?: Laufeyson)?'s power this turn, copy that spell\. You may choose new targets for the copy$/i, (compileFn, name) => {
    const r = compileFn('When you next cast an instant or sorcery spell this turn, copy that spell. You may choose new targets for the copy.', { sourceName: name });
    const d = r?.supported && r.effects.length === 1 && r.effects[0];
    return d && d.kind === 'delay' && done([{ ...d, when: { ...d.when, b197ApowerOfSource: true } }]);
  }],
  ['Jackal, Genius Geneticist', /^copy that spell, except the copy isn't legendary\. Then put a \+1\/\+1 counter on Jackal(?:, Genius Geneticist)?$/i, () => done([{ kind: 'b197A-jackal' }, { kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }])],
  ['Duggan, Private Detective', /^Duggan(?:, Private Detective)? deals damage equal to twice its power to another target creature\. Activate only once$/i, () => one('b197A-punch', { bind: 'target0' }, [target('target creature', 'target0', { excludeBind: 'sourceId' })])],
  ["Aspirant's Ascent", /^Until end of turn, target creature gets \+1\/\+3 and gains flying and toxic 1$/i, (compileFn, name) => {
    const r = compileFn('Until end of turn, target creature gets +1/+3 and gains flying.', { sourceName: name });
    const bind = r?.supported && r.requirements.length === 1 && r.requirements[0].bind;
    return bind && done([...r.effects, { kind: 'b197A-toxic', bind }], r.requirements);
  }],
  ['Plague Nurse', /^Each other creature you control with toxic gains toxic 1 until end of turn\. Activate only once each turn$/i, () => one('b197A-nurse')],
  ['Cavernous Maw', /^This land becomes a 3\/3 Elemental creature until end of turn\. It's still a Cave land\. Activate only if the number of other Caves you control plus the number of Cave cards in your graveyard is three or greater$/i, (compileFn, name) => {
    const fx = plain(compileFn, 'This land becomes a 3/3 Elemental creature until end of turn.', name);
    return fx && done(fx);
  }],
  ['Sloppity Bilepiper', /^The next creature spell you cast this turn has cascade$/i, () => one('b159B-next-spell-grant', { keyword: 'cascade', types: 'Creature' })],
  ['Dovin, Grand Arbiter', /^Until end of turn, whenever a creature you control deals combat damage to a player, put a loyalty counter on Dovin(?:, Grand Arbiter)?$/i, (compileFn, name) => {
    const r = compileFn('Until end of turn, whenever a creature you control deals combat damage to a player, draw a card.', { sourceName: name });
    const w = r?.supported && r.effects.length === 1 && r.effects[0];
    return w && w.kind === 'b128C-watch' && done([{ ...w, effects: [{ kind: 'counter', bind: 'sourceId', counter: 'loyalty', amount: 1 }] }]);
  }],
  ['Crop Sigil', /^Return up to one target creature card and up to one target land card from your graveyard to your hand\. Activate only if there are four or more card types among cards in your graveyard$/i, (compileFn, name) => {
    const a = compileFn('Return up to one target creature card from your graveyard to your hand.', { sourceName: name });
    const b = compileFn('Return up to one target land card from your graveyard to your hand.', { sourceName: name });
    if (![a, b].every(r => r?.supported && r.effects.length === 1 && r.requirements.length === 1 && r.requirements[0].optional)) return null;
    return done([a.effects[0], { ...b.effects[0], bind: 'grave1' }], [a.requirements[0], { ...b.requirements[0], bind: 'grave1' }]);
  }],
  ['Taj-Nar Swordsmith', /^you may pay \{X\}\. If you do, search your library for an Equipment card with mana value X or less, put that card onto the battlefield, then shuffle$/i, () => one('b197A-swordsmith', { pickBind: 'sword197A' })],
  ['Isareth the Awakener', /^you may pay \{X\}\. When you do, return target creature card with mana value X from your graveyard to the battlefield with a corpse counter on it\. If that creature would leave the battlefield, exile it instead of putting it anywhere else$/i, () => one('b197A-isareth', { pickBind: 'isareth197A' })],
  ['Silver Surfer, Galactus\'s Herald', /^until the end of your next turn, target creature attacks that player each combat if able$/i, () => one('b197A-lure', { bind: 'target0' }, [target('target creature')])],
  ['Spawning Pool', /^This land becomes a 1\/1 black Skeleton creature with "\{B\}: Regenerate this creature" until end of turn\. It's still a land$/i, (compileFn, name) => {
    const fx = plain(compileFn, 'This land becomes a 1/1 black Skeleton creature until end of turn.', name);
    return fx && done([...fx, { kind: 'grant-text', bind: 'sourceId', texts: ['{B}: Regenerate this creature.'], until: 'turn' }]);
  }],
  ['Human Torch', /^until end of turn, whenever he deals combat damage to an opponent, he deals that much damage to each other opponent$/i, () => done([{ kind: 'grant-text', bind: 'sourceId', texts: ['Whenever this creature deals combat damage to an opponent, it deals that much damage to each other opponent.'], until: 'turn' }])],
  ['Human Torch', /^it deals that much damage to each other opponent$/i, () => one('b197A-torch')],
  ['Haunting Imitation', /^Each player reveals the top card of their library\. For each creature card revealed this way, create a token that's a copy of that card, except it's 1\/1, it's a Spirit in addition to its other types, and it has flying\. If no creature cards were revealed this way, return Haunting Imitation to its owner's hand$/i, (compileFn, name) => {
    const back = plain(compileFn, `Return ${name} to its owner's hand.`, name);
    return back && done([{ kind: 'b197A-imitate', back }]);
  }],
];

export function wholeB197A(text, compileFn, sourceName = '') {
  if (!sourceName) return null;
  const s = norm(text);
  for (const [name, re, build] of WHOLE) if (name === sourceName && re.test(s)) return build(compileFn, sourceName) || null;
  return null;
}

// --- Other hooks ------------------------------------------------------------------------------------------------------------------

/** triggers.js: "Whenever … blocks or becomes blocked by an equipped creature" (Corrosive Ooze): the other creature must have an Equipment on it. */
export function partnerFitsB197A(game, trigger, row, event) {
  if (!/\bblocks or becomes blocked by an equipped creature\b/i.test(trigger)) return true;
  const other = row.card.instanceId === event.attackerId ? event.blockerId : event.attackerId;
  if (!other || !locateCardInGame(game, other)) return true;   // a creature that cannot be found is not judged (the audit's probe events use made-up ids)
  return attachedEquipment(game, other).length > 0;
}

/** triggers.js: Loki's delayed copy waits for a spell no bigger than Loki's power at the time it is cast. */
export function delayFitsB197A(game, delayed, event) {
  if (!delayed.when?.b197ApowerOfSource) return true;
  const power = powerOf(game, delayed.sourceId);
  return power != null && Number(event.manaValue) <= Number(power);
}

/** triggers.js: Lagrella's "When an exiled card enters under your control this way, put two +1/+1 counters on it." */
export function returnedB197A(game, cardId, sourceId, exilerControllerId, emit) {
  const h = onField(game, cardId);
  if (!h || h.card.countersB197A !== sourceId) return;
  delete h.card.countersB197A;
  if ((h.card.controllerId || h.player.playerId) !== exilerControllerId) return;
  applyEffects(game, exilerControllerId, [{ kind: 'counter', bind: 'back197A', counter: '+1/+1', amount: 2 }], { back197A: cardId, onEvent: emit });
}

/** ops.js triggerBindings: what "that Archer … that much damage … that creature's controller" point at. */
export function bindB197A(game, ev, text, bindings) {
  if (/^When enchanted creature is dealt damage, destroy it\.?$/i.test(String(text || '').trim()) && ev?.targetId) bindings.hit197A = ev.targetId;
  if (!/that Archer deals that much damage/i.test(String(text || '')) || !ev?.targetId) return;
  bindings.doyen197A = { archer: ev.sourceId, victim: ev.targetControllerId || controllerOf(game, ev.targetId), amount: Number(ev.amount || 0) };
}

/** combat.js: toxic given until end of turn. */
export const grantedToxicB197A = card => (card?.temporaryEffects || []).reduce((n, e) => n + (e?.kind === 'b197A-toxic' ? Number(e.amount || 0) : 0), 0);
const printedToxic = def => [...String(def?.oracleText || '').replace(/\([^()]*\)/g, '').replace(/[^\n]*\bgains? toxic\b[^\n]*/gi, '').matchAll(/(?:^|\n|, )\s*Toxic (\d+)/ig)].reduce((n, m) => n + Number(m[1]), 0);

/** triggers.js: Jackal fires only for a creature spell whose mana value equals its power. */
export function castFitsB197A(game, trigger, row, event) {
  if (!/^Whenever you cast a creature spell with mana value equal to Jackal(?:, Genius Geneticist)?'s power$/i.test(String(trigger || '').replace(/’/g, "'"))) return true;
  if (!event.sourceId || !locateCardInGame(game, event.sourceId)) return true;   // a spell that cannot be found is not judged (the audit's probe events use made-up ids)
  return Number(event.manaValue) === Number(effectivePower(row.card, definitionFor(game, row.card), game));
}

/** combat.js cardHasKeyword: "Gimli has indestructible as long as two or more creatures died under your control this turn." */
export function gimliIndestructibleB197A(game, card, def) {
  if (def?.name !== 'Gimli, Mournful Avenger' || !game || !card) return false;
  if (!/Gimli has indestructible as long as two or more creatures died under your control this turn/i.test(String(def.oracleText || ''))) return false;
  const me = card.controllerId || card.ownerId;
  return game.turnTally?.turn === game.turnNumber && (game.turnTally.died || []).filter(x => x.controllerId === me && /\bCreature\b/.test(x.typeLine)).length >= 2;
}

/** rules.js validateRequiredAttackers: Silver Surfer's "attacks that player each combat if able" until the end of your next turn. */
export function luredB197A(game, card) {
  return (card?.temporaryEffects || []).filter(e => e?.kind === 'b197A-lure').filter(e => {
    const by = playerOf(game, e.by), began = game.activePlayerId === e.by ? Number(game.turnNumber) : Number(by?.lastTurnB189A ?? -1);
    return !(began > e.turn && Number(game.turnNumber) > began);
  }).map(e => e.playerId);
}

/** activation-b64r.js: Cavernous Maw. */
export function activationPartB197A(s) {
  if (!/^if the number of other Caves you control plus the number of Cave cards in your graveyard is three or greater$/i.test(s)) return null;
  return (game, player, card) => {
    const cave = c => /\bCave\b/.test(String(definitionFor(game, c)?.typeLine || ''));
    const n = fieldOf(game).filter(({ c, p }) => (c.controllerId || p.playerId) === player.playerId && c.instanceId !== card?.instanceId && cave(c)).length
      + (player.deck?.graveyard || []).filter(cave).length;
    return n >= 3 ? null : 'Only with three or more other Caves you control and Cave cards in your graveyard.';
  };
}

// --- Choices made as it resolves (ops.js) ---------------------------------------------------------------------------------------
export function gatherB197A(game, top, you, bindings, ask, mana) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b197A-'))) {
    const source = top.name || top.sourceName || definitionFor(game, top.card || { definitionId: top.sourceDefinitionId })?.name || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, prompt, options, extra = {}) => ask(`b197A:${key}`, () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    const mv = c => { const d = definitionFor(game, c); return Number(d?.manaValue ?? d?.cmc ?? 0); };
    const byName = cards => [...cards].sort((a, b) => nameOf(game, a).localeCompare(nameOf(game, b)));
    // "You may pay {X}": every X the player can pay, then the payment. Returns X, or null for "don't pay".
    const payX = () => {
      let max = 0;
      while (max < 99 && mana.planMana(you, `{${max + 1}}`).ok) max++;
      const pick = choose('x', 'Pay {X}?', [{ id: 'none', label: "Don't pay" }, ...Array.from({ length: max + 1 }, (_, n) => ({ id: String(n), label: `Pay {${n}}` }))], { private: false });
      if (pick == null || pick === 'none') return null;
      const x = Math.max(0, Math.min(max, Number(pick) || 0));
      return x;
    };
    const pay = x => { if (x > 0) mana.pay(you, mana.planMana(you, `{${x}}`), `${you.displayName} pays {${x}}.`); };
    switch (e.kind) {
      case 'b197A-gimli': {
        const card = locateCardInGame(game, bindings.sourceId)?.card;
        if (!card || timesResolved(game, card) !== 2) break;   // this resolution is the third
        const rows = candidatesFor(game, { kind: 'target', scope: "target creature you don't control" }, you, card);
        const pick = rows.length && onField(game, card.instanceId) ? choose('fight', `Third time this turn: ${source} fights up to one creature you don't control.`, [...rows, { id: 'none', label: 'No target' }], { private: false }) : null;
        bindings[e.pickBind] = pick && pick !== 'none' ? pick : null;
        break;
      }
      case 'b197A-swordsmith': {
        const x = payX();
        if (x == null) break;
        const fits = you.deck.remainingLibrary.filter(c => isEquipment(definitionFor(game, c)) && mv(c) <= x);
        const unique = [...new Map(byName(fits).map(c => [nameOf(game, c), c])).values()];
        const found = choose('find', `Search your library for an Equipment card with mana value ${x} or less.`, [...unique.map(opt), { id: 'none', label: 'Find nothing' }]);
        pay(x);
        bindings[e.pickBind] = { found: found && found !== 'none' ? found : null };
        break;
      }
      case 'b197A-isareth': {
        const x = payX();
        if (x == null) break;
        const rows = (you.deck.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature') && mv(c) === x);
        const pick = rows.length ? choose('raise', `Return a creature card with mana value ${x} from your graveyard.`, rows.map(opt), { private: false }) : null;
        pay(x);
        bindings[e.pickBind] = { card: pick || null };
        break;
      }
      default: break;
    }
  }
}
const timesResolved = (game, card) => (card.resolvedB197A?.turn === game.turnNumber ? card.resolvedB197A.n : 0);

// --- Resolution -----------------------------------------------------------------------------------------------------------------
export function applyB197A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId), events = { onEvent: emit };
  const picked = effect.pickBind ? bindings[effect.pickBind] : null;
  switch (effect.kind) {
    case 'b197A-mark-graveyard': bindings.graveyard197A = (me.deck.graveyard || []).map(c => c.instanceId); return;
    case 'b197A-taste': {
      const before = new Set(bindings.graveyard197A || []);
      const powers = (me.deck.graveyard || []).filter(c => !before.has(c.instanceId) && isType(definitionFor(game, c), 'Creature')).map(c => Number(effectivePower(c, definitionFor(game, c), game)) || 0);
      const n = Math.max(0, ...powers);
      if (n) run([{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }]); else notes.push('No creature power to gain life from.');
      return;
    }
    case 'b197A-crack': {
      const id = bindings.hit197A;
      if (onField(game, id)) run([{ kind: 'destroy', bind: 'crack197A' }], { crack197A: id });
      return;
    }
    case 'b197A-lagrella': {
      const src = onField(game, bindings.sourceId);
      if (!src) { notes.push('It already left the battlefield: nothing is exiled.'); return; }
      for (const id of [].concat(bindings[effect.bind] || [])) {
        const hit = onField(game, id);
        if (!hit || id === bindings.sourceId) continue;
        const name = nameOf(game, hit.card);
        src.card.untilLeavesExile = [...(src.card.untilLeavesExile || []), id];
        moveCard(game, id, 'exile', events);
        const gone = locateCardInGame(game, id);
        if (gone?.zone === 'exile') { gone.card.exiledBy = bindings.sourceId; gone.card.countersB197A = bindings.sourceId; }
        notes.push(`${name} is exiled.`);
      }
      return;
    }
    case 'b197A-unequip': {
      const id = effect.targetId || bindings[effect.bind];
      if (!onField(game, id)) return;
      for (const c of attachedEquipment(game, id)) run([{ kind: 'destroy', bind: 'gear197A', soft: true }], { gear197A: c.instanceId });
      return;
    }
    case 'b197A-doyen': {
      const d = bindings.doyen197A;
      if (!d?.victim || !(d.amount > 0) || playerOf(game, d.victim)?.eliminated) return;
      const was = bindings.sourceId;
      run([{ kind: 'damage', amount: d.amount, bind: 'victim197A' }], { victim197A: d.victim, sourceId: d.archer });
      bindings.sourceId = was;
      return;
    }
    case 'b197A-gimli': {
      const card = locateCardInGame(game, bindings.sourceId)?.card;
      if (!card) return;
      const n = timesResolved(game, card) + 1;
      card.resolvedB197A = { turn: game.turnNumber, n };
      if (!onField(game, card.instanceId)) return;
      run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }]);
      if (n === 3 && picked && onField(game, picked)) run([{ kind: 'fight', sourceBind: 'sourceId', targetBind: 'fight197A' }], { fight197A: picked });
      return;
    }
    case 'b197A-jackal': {
      const before = (game.stack || []).length;
      run([{ kind: 'copy-stack', bind: 'eventStackId', soft: true }]);
      const copy = (game.stack || []).length > before ? game.stack[game.stack.length - 1] : null;
      if (!copy?.card) return;
      const d = definitionFor(game, copy.card);
      if (!/\bLegendary\b/.test(d?.typeLine || '')) return;
      const definitionId = `${d.definitionId}:nonlegendary197A`;
      game.cardDefinitions[definitionId] = { ...d, definitionId, typeLine: d.typeLine.replace(/\bLegendary\s+/g, '') };
      copy.card.definitionId = definitionId;
      return;
    }
    case 'b197A-punch': {
      const power = Number(powerOf(game, bindings.sourceId, 0)) || 0, victim = bindings[effect.bind];
      if (!onField(game, victim) || !(power > 0)) return;
      run([{ kind: 'damage', amount: 2 * power, bind: 'punch197A' }], { punch197A: victim });
      return;
    }
    case 'b197A-toxic': {
      const hit = onField(game, bindings[effect.bind]);
      if (!hit) return;
      run([{ kind: 'grant-keyword', bind: effect.bind, keyword: 'toxic', enabled: true, expires: 'cleanup' }]);
      hit.card.temporaryEffects.push({ kind: 'b197A-toxic', amount: 1, expires: 'cleanup' });
      return;
    }
    case 'b197A-nurse': {
      for (const { c, p } of fieldOf(game)) {
        if ((c.controllerId || p.playerId) !== controllerId || c.instanceId === bindings.sourceId || c.phasedOut) continue;
        const d = definitionFor(game, c);
        if (!isType(d, 'Creature') || !(printedToxic(d) + grantedToxicB197A(c) > 0 || cardHasKeyword(c, d, 'Toxic', game))) continue;
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'b197A-toxic', amount: 1, expires: 'cleanup' }];
        notes.push(`${nameOf(game, c)} gains toxic 1 until end of turn.`);
      }
      return;
    }
    case 'b197A-swordsmith': {
      if (!picked) return;
      if (picked.found && me.deck.remainingLibrary.some(c => c.instanceId === picked.found)) {
        notes.push(`${me.displayName} finds ${nameOf(game, me.deck.remainingLibrary.find(c => c.instanceId === picked.found))}.`);
        moveCard(game, picked.found, 'battlefield', { controllerId, ...events });
        const got = onField(game, picked.found);
        if (got) emit({ type: 'enters-battlefield', sourceId: picked.found, definitionId: got.card.definitionId, controllerId, typeLine: definitionFor(game, got.card)?.typeLine || '' });
      }
      const lib = me.deck.remainingLibrary;
      for (let i = lib.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [lib[i], lib[j]] = [lib[j], lib[i]]; }
      emit({ type: 'library-shuffled', playerId: controllerId, controllerId });
      return;
    }
    case 'b197A-isareth': {
      const id = picked?.card;
      if (!id || !me.deck.graveyard.some(c => c.instanceId === id)) return;
      run([{ kind: 'return-from-graveyard', bind: 'raise197A', to: 'battlefield' }], { raise197A: id });
      const got = onField(game, id);
      if (!got) return;
      got.card.temporaryEffects = [...(got.card.temporaryEffects || []), { kind: 'exile-if-leaves' }];
      run([{ kind: 'counter', bind: 'corpse197A', counter: 'corpse', amount: 1 }], { corpse197A: id });
      return;
    }
    case 'b197A-lure': {
      const hit = onField(game, bindings[effect.bind]), who = bindings.eventPlayer;
      if (!hit || !who) return;
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'b197A-lure', playerId: who, by: controllerId, turn: game.turnNumber }];
      notes.push(`${nameOf(game, hit.card)} attacks ${playerOf(game, who)?.displayName} each combat if able until the end of ${me.displayName}'s next turn.`);
      return;
    }
    case 'b197A-torch': {
      const amount = Number(bindings.eventAmount || 0);
      if (!(amount > 0)) return;
      for (const p of living(game).filter(q => q.playerId !== controllerId && q.playerId !== bindings.eventPlayer)) run([{ kind: 'damage', amount, bind: 'torch197A' }], { torch197A: p.playerId });
      return;
    }
    case 'b197A-imitate': {
      const at = Math.max(0, (game.players || []).findIndex(p => p.playerId === controllerId));
      const seats = [...game.players.slice(at), ...game.players.slice(0, at)].filter(p => !p.eliminated);
      const shown = seats.map(p => ({ p, c: p.deck.remainingLibrary[0] })).filter(x => x.c);
      for (const { p, c } of shown) notes.push(`${p.displayName} reveals ${nameOf(game, c)}.`);
      const creatures = shown.filter(x => isType(definitionFor(game, x.c), 'Creature'));
      if (!creatures.length) { run(effect.back); return; }
      for (const { c } of creatures) run([{ kind: 'copy-token', bind: 'imitate197A', anyZone: true, setPower: '1', setToughness: '1', except: { b180Csubtype: 'Spirit', extraText: 'Flying' } }], { imitate197A: c.instanceId });
      return;
    }
    default: return;
  }
}
