// Card rules batch 103 (agent B, seventh pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability resolves
// are asked by gatherB213B (hooked in ops.js).
//  Dispelling Exhale, Swallowed by Leviathan, Burning Curiosity, Confounding Conundrum, Nalia de'Arnise, Aurora Awakener,
//  Rejoin the Fight, Grave Endeavor, Thorin, Kellan Joins Up, Eumidian Wastewaker.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { attach } from '../game/attachments.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.$/, '').toLowerCase();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const headOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const isPermanentCard = d => /\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/.test(headOf(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const ctrlOf = h => h.card.controllerId || h.player.playerId;
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const mvOf = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const living = game => (game.players || []).filter(p => !p.eliminated);
/** The players still in the game in turn order, starting after `id`; `withSelf` puts `id` first. */
const inOrder = (game, id, withSelf = false) => {
  const all = game.players || [], at = all.findIndex(p => p.playerId === id);
  const rows = all.map((_, i) => all[(at + i) % all.length]);
  return (withSelf ? rows : rows.slice(1)).filter(p => p && !p.eliminated);
};

/** Whole-text readers. Returns a compile result or null. */
export function wholeB213B(text, compileFn, sourceName = '') {
  const s = norm(text);
  if (!s) return null;
  const me = String(sourceName || '');
  const c = t => compileFn(t, { sourceName });

  // --- Dispelling Exhale (the cost line is read by effects-b198B.js revealDragonB198B; the cast text may or may not still hold it)
  const exhale = 'counter target spell unless its controller pays {2}. if a dragon was beheld, counter that spell unless its controller pays {4} instead';
  if (s === exhale || s === `as an additional cost to cast this spell, you may behold a dragon.\n${exhale}`) {
    const a = c('Counter target spell unless its controller pays {2}.');
    return ok(a) && a.effects[0].kind === 'unless-pays' ? done([{ ...a.effects[0], b213Bdragon: '{4}' }, ...a.effects.slice(1)], a.requirements) : null;
  }

  // --- Swallowed by Leviathan: surveil first, then the payment counts the graveyard as it stands then
  if (s === 'choose target spell. surveil 2, then counter the chosen spell unless its controller pays {1} for each card in your graveyard') {
    const a = c('Surveil 2.'), b = c('Counter target spell unless its controller pays {2}.');
    return ok(a) && ok(b) && b.effects[0].kind === 'unless-pays'
      ? done([...a.effects, { ...b.effects[0], cost: 'X', b213Bgraveyard: a.requirements[0].bind }, ...b.effects.slice(1)], [...a.requirements, ...b.requirements]) : null;
  }

  // --- Burning Curiosity
  const curiosity = "exile the top two cards of your library. if this spell's additional cost was paid, exile the top three cards instead. until the end of your next turn, you may play those cards";
  if (s === curiosity || s === `as an additional cost to cast this spell, you may blight 1.\n${curiosity}`) {
    const two = c('Exile the top two cards of your library. Until the end of your next turn, you may play those cards.');
    const three = c('Exile the top three cards of your library. Until the end of your next turn, you may play those cards.');
    return ok(two) && ok(three) ? done([{ kind: 'b213B-curiosity', plain: two.effects, paid: three.effects }]) : null;
  }

  // --- Confounding Conundrum
  if (s === "if that player had another land enter the battlefield under their control this turn, they return a land they control to its owner's hand" && me === 'Confounding Conundrum')
    return done([{ kind: 'b213B-conundrum', bind: 'landB213B' }]);

  // --- Nalia de'Arnise ("those creatures" are the ones that just got the counter: every creature you control)
  if (s === 'if you have a full party, put a +1/+1 counter on each creature you control and those creatures gain deathtouch until end of turn' && me === "Nalia de'Arnise") {
    const cond = c('If you have a full party, draw a card.'), a = c('Put a +1/+1 counter on each creature you control.'), b = c('Creatures you control gain deathtouch until end of turn.');
    return ok(cond) && ok(a) && ok(b) && cond.effects[0].kind === 'condition' ? done([{ ...cond.effects[0], skip: a.effects.length + b.effects.length }, ...a.effects, ...b.effects]) : null;
  }

  // --- Aurora Awakener
  if (s === 'reveal cards from the top of your library until you reveal x permanent cards, where x is the number of colors among permanents you control. put any number of those permanent cards onto the battlefield, then put the rest of the revealed cards on the bottom of your library in a random order')
    return done([{ kind: 'b213B-awaken', bind: 'pickB213B' }]);

  // --- Rejoin the Fight
  if (s === "mill three cards. then starting with the next opponent in turn order, each opponent chooses a creature card in your graveyard that hasn't been chosen. return each card chosen this way to the battlefield under your control") {
    const a = c('Mill three cards.');
    return ok(a) ? done([...a.effects, { kind: 'b213B-rejoin', bind: 'pickB213B' }]) : null;
  }

  // --- Grave Endeavor
  if (s === 'roll two d10 and choose one result. return a creature card from your graveyard to the battlefield with a number of +1/+1 counters on it equal to that result. then each opponent loses x life and you gain x life, where x is the other result')
    return done([{ kind: 'b213B-endeavor', bind: 'pickB213B' }]);

  // --- Thorin, Mountain-king
  if (s === 'attach any number of target equipment you control to target creature you control. when one or more equipment become attached to that creature this way, that creature deals damage equal to its power to up to one target creature' && me === 'Thorin, Mountain-king')
    return done([{ kind: 'b213B-arm', equipBind: 'equipB213B', hostBind: 'target0', hitBind: 'target1' }], [
      { kind: 'multi-target', bind: 'equipB213B', scope: 'target equipment you control', min: 0, max: 99, label: 'Any number of Equipment you control' },
      { kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control' },
      { kind: 'target', bind: 'target1', scope: 'target creature', label: 'up to one target creature to damage', optional: true }]);

  // --- Kellan Joins Up
  if (s === 'you may exile a nonland card with mana value 3 or less from your hand. if you do, it becomes plotted' && me === 'Kellan Joins Up')
    return done([{ kind: 'b213B-plot', bind: 'pickB213B' }]);

  // --- Eumidian Wastewaker
  if (s === 'you and defending player each discard a card or sacrifice a permanent. you draw a card for each land card put into a graveyard this way')
    return done([{ kind: 'b213B-waste', bind: 'pickB213B' }]);

  return null;
}

// ---- lands that entered this turn, by controller (effects-b114.js tallyB114 calls this for every event) ----
export function tallyB213B(game, event) {
  if (event?.type !== 'enters-battlefield' || !event.controllerId || !/\bLand\b/.test(String(event.typeLine || ''))) return;
  const turn = game.turnNumber;
  if (game.landsB213B?.turn !== turn) game.landsB213B = { turn, by: {} };
  game.landsB213B.by[event.controllerId] = Number(game.landsB213B.by[event.controllerId] || 0) + 1;
}
const landsEntered = (game, id) => (game.landsB213B?.turn === game.turnNumber ? Number(game.landsB213B.by[id] || 0) : 0);

/** The mana a b213B "unless its controller pays" asks for (ops.js). */
export function costB213B(game, unless, bindings, controllerId) {
  if (unless.b213Bdragon) return bindings.revealedDragonB198B || bindings.dragonB206B ? unless.b213Bdragon : unless.cost;
  const surveilled = bindings[unless.b213Bgraveyard]?.graveyard?.length || 0;
  return `{${(playerOf(game, controllerId)?.deck.graveyard || []).length + surveilled}}`;
}

// ---- choices made as it resolves (ops.js) ----
const landsOf = (game, id) => (game.players || []).flatMap(p => p.deck.battlefield || []).filter(c => {
  const h = onField(game, c.instanceId);
  return h && ctrlOf(h) === id && !c.phasedOut && isType(definitionFor(game, c), 'Land');
});
const permanentsOf = (game, id) => (game.players || []).flatMap(p => p.deck.battlefield || []).filter(c => { const h = onField(game, c.instanceId); return h && ctrlOf(h) === id && !c.phasedOut; });
/** Aurora Awakener: the cards revealed (up to the Xth permanent card) and the permanent cards among them. */
function revealB213B(game, you) {
  const colors = new Set(permanentsOf(game, you.playerId).flatMap(c => definitionFor(game, c)?.colors || []));
  const shown = [], found = [];
  for (const card of you.deck.remainingLibrary || []) {
    if (found.length >= colors.size) break;
    shown.push(card);
    if (isPermanentCard(definitionFor(game, card))) found.push(card);
  }
  return { x: colors.size, shown, found };
}
// The dice are not Math.random: the choices replay this step, so the rolls are taken from the stack object's own id.
function rollB213B(game, top, salt) {
  const s = `${salt}|${top.id || ''}|${top.card?.instanceId || ''}|${game.turnNumber}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return 1 + ((h >>> 0) % 10);
}

export function gatherB213B(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b213B-'))) {
    const source = top.name || top.sourceName || 'Card', me = you.playerId;
    const opt = (c, sub) => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: sub || d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, who, prompt, options, extra = {}) => ask(`b213B:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt, options, ...extra }));

    if (e.kind === 'b213B-conundrum') {
      const who = playerOf(game, bindings.eventPlayer);
      if (!who || landsEntered(game, who.playerId) < 2) { bindings[e.bind] = null; continue; }
      const rows = landsOf(game, who.playerId).map(c => opt(c));
      bindings[e.bind] = rows.length > 1 ? choose('land', who, `${who.displayName}: return a land you control to its owner's hand.`, rows) : rows[0]?.id || null;
    } else if (e.kind === 'b213B-awaken') {
      const { shown, found } = revealB213B(game, you);
      const rows = found.map(c => opt(c, 'Revealed'));
      bindings[e.bind] = rows.length ? ask('b213B:awaken', () => ({ playerId: me, cancellable: false, kind: 'choose-many', source, title: source, prompt: `Revealed: ${shown.map(c => nameOf(game, c)).join(', ')}. Put any number of the permanent cards onto the battlefield.`, options: rows, min: 0, max: rows.length })) : [];
    } else if (e.kind === 'b213B-rejoin') {
      // The three cards about to be milled are among the choices.
      const mine = [...(you.deck.graveyard || []), ...(you.deck.remainingLibrary || []).slice(0, 3)].filter(c => isType(definitionFor(game, c), 'Creature'));
      const picks = [];
      for (const p of inOrder(game, me)) {
        const rows = mine.filter(c => !picks.includes(c.instanceId)).map(c => opt(c, `${you.displayName}'s graveyard`));
        if (!rows.length) break;
        picks.push(rows.length > 1 ? choose(`rejoin:${p.playerId}`, p, `${p.displayName}: choose a creature card in ${you.displayName}'s graveyard. It returns under their control.`, rows) : rows[0].id);
      }
      bindings[e.bind] = picks;
    } else if (e.kind === 'b213B-endeavor') {
      const a = rollB213B(game, top, 'a'), b = rollB213B(game, top, 'b');
      const first = a === b || choose('roll', you, `You rolled ${a} and ${b}. Choose the number of +1/+1 counters; each opponent loses the other result.`,
        [{ id: 'a', label: `${a} counters, ${b} life` }, { id: 'b', label: `${b} counters, ${a} life` }]) === 'a';
      const rows = (you.deck.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature')).map(c => opt(c, 'Your graveyard'));
      const card = rows.length > 1 ? choose('return', you, 'Return a creature card from your graveyard to the battlefield.', rows) : rows[0]?.id || null;
      bindings[e.bind] = { rolls: [a, b], counters: first ? a : b, drain: first ? b : a, card };
    } else if (e.kind === 'b213B-plot') {
      const rows = (you.deck.hand || []).filter(c => { const d = definitionFor(game, c); return !isType(d, 'Land') && mvOf(d) <= 3; }).map(c => opt(c, 'Your hand'));
      bindings[e.bind] = rows.length ? choose('plot', you, 'You may exile a nonland card with mana value 3 or less from your hand. It becomes plotted.', rows, { private: true, allowNone: true, noneLabel: 'None' }) : null;
    } else if (e.kind === 'b213B-waste') {
      const picks = {};
      const defender = playerOf(game, bindings.defendingPlayer);
      for (const p of [you, defender].filter(q => q && !q.eliminated)) {
        const rows = [...(p.deck.hand || []).map(c => opt(c, `Discard: ${definitionFor(game, c)?.typeLine || ''}`)), ...permanentsOf(game, p.playerId).map(c => opt(c, `Sacrifice: ${definitionFor(game, c)?.typeLine || ''}`))];
        picks[p.playerId] = rows.length > 1 ? choose(`waste:${p.playerId}`, p, `${p.displayName}: discard a card or sacrifice a permanent.`, rows, { private: true }) : rows[0]?.id || null;
      }
      bindings[e.bind] = picks;
    }
  }
}

// ---- effects ----
/** Applies a b213B-* effect. `run(effects, extraBindings, controllerId)` applies further effects; `emitFx` emits events. */
export function applyB213B(game, controllerId, effect, bindings, notes, run, emitFx) {
  const me = playerOf(game, controllerId), opts = { onEvent: emitFx };
  const inZone = (id, zone) => { const h = id && locateCardInGame(game, id); return h && h.zone === zone ? h : null; };
  const k = effect.kind;

  if (k === 'b213B-curiosity') { run(bindings.blightedB207B ? effect.paid : effect.plain); return; }

  if (k === 'b213B-conundrum') {
    const who = playerOf(game, bindings.eventPlayer);
    if (!who || landsEntered(game, who.playerId) < 2) { notes.push('That player had no other land enter this turn.'); return; }
    const lands = landsOf(game, who.playerId), land = lands.find(c => c.instanceId === bindings[effect.bind]) || lands[0];
    if (!land) return;
    const n = nameOf(game, land);
    moveCard(game, land.instanceId, 'hand', opts);
    notes.push(`${who.displayName} returns ${n} to its owner's hand.`);
    return;
  }

  if (k === 'b213B-awaken') {
    const { x, shown } = revealB213B(game, me);
    notes.push(shown.length ? `${me.displayName} reveals ${shown.map(c => nameOf(game, c)).join(', ')}.` : `${me.displayName} reveals no cards (X is ${x}).`);
    const picked = new Set(bindings[effect.bind] || []), rest = [];
    const going = shown.filter(c => picked.has(c.instanceId) && isPermanentCard(definitionFor(game, c)));
    for (const card of shown) if (!going.includes(card)) rest.push(card.instanceId);
    for (const card of going) { const n = nameOf(game, card); moveCard(game, card.instanceId, 'battlefield', { controllerId, ...opts }); notes.push(`${n} enters the battlefield.`); }
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    for (const id of rest) moveCard(game, id, 'library', { position: 'bottom', ...opts });
    return;
  }

  if (k === 'b213B-rejoin') {
    // only creature cards that are in your graveyard now (a milled card may have gone elsewhere)
    for (const id of bindings[effect.bind] || []) {
      const h = inZone(id, 'graveyard');
      if (!h || !me.deck.graveyard.some(c => c.instanceId === id)) continue;
      const n = nameOf(game, h.card);
      moveCard(game, id, 'battlefield', { controllerId, ...opts });
      notes.push(`${n} returns to the battlefield under your control.`);
    }
    return;
  }

  if (k === 'b213B-endeavor') {
    const pick = bindings[effect.bind];
    if (!pick) return;
    for (const r of pick.rolls) emitFx({ type: 'die-rolled', playerId: controllerId, controllerId, result: r, amount: r, sides: 10 });
    notes.push(`${me.displayName} rolls ${pick.rolls.join(' and ')}.`);
    if (pick.card && me.deck.graveyard.some(c => c.instanceId === pick.card)) {
      const n = nameOf(game, locateCardInGame(game, pick.card).card);
      moveCard(game, pick.card, 'battlefield', { controllerId, ...opts });
      if (onField(game, pick.card)) run([{ kind: 'counter', bind: 'backB213B', counter: '+1/+1', amount: pick.counters }], { backB213B: pick.card });
      notes.push(`${n} returns with ${pick.counters} +1/+1 counter${pick.counters === 1 ? '' : 's'}.`);
    }
    run([{ kind: 'life', scope: 'each-opponent', amount: pick.drain, deltaSign: -1 }, { kind: 'life', scope: 'you', amount: pick.drain, deltaSign: 1 }]);
    return;
  }

  if (k === 'b213B-arm') {
    const host = onField(game, bindings[effect.hostBind]);
    if (!host || !isType(definitionFor(game, host.card), 'Creature') || ctrlOf(host) !== controllerId) { notes.push('No creature to attach to.'); return; }
    let attached = 0;
    for (const id of bindings[effect.equipBind] || []) {
      const h = onField(game, id);
      if (!h || ctrlOf(h) !== controllerId || !/\bEquipment\b/.test(definitionFor(game, h.card)?.typeLine || '') || h.card.attachedTo === host.card.instanceId || id === host.card.instanceId) continue;
      attach(game, id, host.card.instanceId);
      if (onField(game, id)?.card.attachedTo !== host.card.instanceId) continue;
      attached++;
      emitFx({ type: 'attached', sourceId: id, targetId: host.card.instanceId, controllerId });
      notes.push(`${nameOf(game, h.card)} is attached to ${nameOf(game, host.card)}.`);
    }
    const hit = bindings[effect.hitBind];
    if (attached && hit && onField(game, hit)) run([{ kind: 'damage-from-selected-creature', sourceBind: 'hostB213B', targetBind: 'hitB213B', amount: { kind: 'source-power' } }], { hostB213B: host.card.instanceId, hitB213B: hit });
    return;
  }

  if (k === 'b213B-plot') {
    const id = bindings[effect.bind];
    if (!id || !me.deck.hand.some(c => c.instanceId === id)) return;
    const n = nameOf(game, locateCardInGame(game, id).card);
    moveCard(game, id, 'exile', opts);
    const h = inZone(id, 'exile');
    if (!h) return;
    h.card.plotted = true; h.card.plottedTurn = game.turnNumber;
    emitFx({ type: 'plotted', sourceId: id, controllerId: h.player.playerId, playerId: h.player.playerId });
    notes.push(`${n} is exiled and becomes plotted.`);
    return;
  }

  if (k === 'b213B-waste') {
    const picks = bindings[effect.bind] || {};
    // both choices are made first, then the cards move
    let lands = 0;
    for (const [pid, id] of Object.entries(picks)) {
      const p = playerOf(game, pid), inHand = p?.deck.hand.some(c => c.instanceId === id), fielded = onField(game, id);
      if (!id || !p || (!inHand && !(fielded && ctrlOf(fielded) === pid))) continue;
      const card = locateCardInGame(game, id).card, n = nameOf(game, card), land = !card.token && isType(definitionFor(game, card), 'Land');
      moveCard(game, id, 'graveyard', { moveReason: inHand ? 'discard' : 'sacrifice', ...opts });
      notes.push(`${p.displayName} ${inHand ? 'discards' : 'sacrifices'} ${n}.`);
      if (land && inZone(id, 'graveyard')) lands++;
    }
    if (lands) run([{ kind: 'draw', scope: 'you', amount: lands }]);
  }
}
