// Phase 14 batch 64 (agent C), third pass over by-hand cards. All code here; other files have only hook lines.
//  - Search Warrant: "Target player reveals their hand. You gain life equal to the number of cards in that player's hand."
//  - Gutsplitter Gang: "You may blight N. If you don't, you lose M life."  (b174C-blight-or-lose)
//  - Arzakon: "Create a Black Lotus token."  (a {0} artifact token: "{T}, Sacrifice this token: Add three mana of any one color.")
//  - Gruesome Encore: "Put target creature card from an opponent's graveyard onto the battlefield under your control. It gains haste. Exile it at the
//    beginning of the next end step. If that creature would leave the battlefield, exile it instead of putting it anywhere else."
//  - Luminescent Rain: "Choose a creature type. You gain N life for each permanent you control of that type."
//  - Peace in Our Time: "That player may draw a card. If they do, they can't attack this turn and you put a peace counter on this enchantment."
//    (game.b174CNoAttack[playerId] = turn, read by validateAttack in rules.js; "twelve" is now a number word in effects-b49.js)
//  - Heirloom Mirror: "<steps ending with a counter on this>. Then if it has N or more X counters on it, remove them and transform it."
//  - Torment of Venom: "<one effect on target creature>. Its controller loses N life unless they sacrifice another nonland permanent of their choice or
//    discard a card." (the target's controller is remembered before the effect; asked through the b174C-unless gather hook in effects-catalog.js)
//  - Bellowing Mauler: "each player loses N life unless they sacrifice a nontoken creature of their choice." (each player is asked)
//  - Merfolk Spy: "that player reveals a card at random from their hand." (the reveal is a public log line, b174C-reveal-random)
//  - Eager Construct: "each player may scry N." / "each opponent may scry N." (every player chooses for their own library: b174C-each-scry)
//  - Chisei, Heart of Oceans: "sacrifice <this> unless you remove a counter from a permanent you control." (b174C-chisei: you pick the permanent, and the kind of counter)
//  - T'Chaka: "Mill N cards, then you may put an artifact or land card from among the milled cards into your hand." (read as the "milled this way" wording)
//  - Munda, Ambush Leader: "you may look at the top four cards ... reveal any number of Ally cards from among them, then put those cards on top in any order and the rest on the bottom in any order."
//  - Renegade Doppelganger: "You may have this creature become a copy of that creature until end of turn." ("that creature" = the creature the
//    trigger is about, the event card)
import { cardMatchesFilter, definitionFor, locateCardInGame, moveCard, copyableDef } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const num = w => /^\d+$/.test(w) ? Number(w) : NUM[String(w).toLowerCase()];

/** Whole-text reader: returns a compiled result or null. */
export function wholeB174C(text, compileFn, sourceName) {
  const s = norm(text);
  let m;

  // ---- Search Warrant: reveal a player's hand, then gain life equal to that hand's size.
  if (/^target player reveals their hand\. you gain life equal to the number of cards in that player's hand\.?$/i.test(s)) {
    const r = compileFn('Target player reveals their hand.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'reveal-hand' || !r.effects[0].playerBind || r.requirements.length !== 1 || r.requirements[0].kind !== 'player') return null;
    return done([r.effects[0], { kind: 'b174C-gain-hand-size', playerBind: r.effects[0].playerBind }], r.requirements);
  }

  // ---- Gutsplitter Gang: "You may blight 2. If you don't, you lose 3 life."
  if ((m = s.match(/^you may blight (\d+)\. if you don't, you lose (\d+|one|two|three|four|five|six|seven|eight|nine|ten) life\.?$/i))) {
    const n = Number(m[1]), life = num(m[2]);
    if (!(n >= 1) || !(life >= 1)) return null;
    return done([{ kind: 'b174C-blight-or-lose', bind: 'blightSelC', mayBind: 'mayBlightC', amount: n, life }],
      [{ kind: 'yes-no', bind: 'mayBlightC', label: `Blight ${n}? (If you don't, you lose ${life} life.)` },
        { kind: 'card-selection', bind: 'blightSelC', scope: 'you', filter: 'creature', amount: 1, label: `a creature you control to put ${n === 1 ? 'a -1/-1 counter' : `${n} -1/-1 counters`} on (blight ${n})`, onlyIf: { test: 'chosen', bind: 'mayBlightC' } }]);
  }

  // ---- Arzakon: "Create a Black Lotus token."
  if (/^create (?:a|one) black lotus token\.?$/i.test(s))
    return done([{ kind: 'create-token', amount: 1, name: 'Black Lotus', typeLine: 'Token Artifact', oracleText: '{T}, Sacrifice this token: Add three mana of any one color.', tapped: false }]);

  // ---- Gruesome Encore: the opponent's creature card returns under your control with haste, and is exiled at the end step or if it would leave.
  if ((m = s.match(/^put target creature card from an opponent's graveyard onto the battlefield under your control\. (it gains haste\. exile it at the beginning of the next end step\. if that creature would leave the battlefield, exile it instead of putting it anywhere else)\.?$/i))) {
    const r = compileFn(`Return target creature card from your graveyard to the battlefield. ${m[1].replace(/^it/, 'It')}.`, { sourceName });
    const q = r?.requirements?.[0];
    if (!ok(r) || r.requirements.length !== 1 || q.kind !== 'graveyard-target' || r.effects.length !== 4
      || r.effects[0].kind !== 'return-from-graveyard' || r.effects[0].to !== 'battlefield' || r.effects[0].tapped
      || r.effects[1].kind !== 'grant-keyword-recent' || r.effects[1].keyword !== 'Haste'
      || r.effects[2].kind !== 'delay' || r.effects[3].kind !== 'mark-exile-if-leaves') return null;
    return done(r.effects, [{ ...q, scope: "target creature card in an opponent's graveyard", label: "target creature card in an opponent's graveyard" }]);
  }

  // ---- Luminescent Rain: choose a creature type, gain life for each permanent you control of that type.
  if ((m = s.match(/^choose a creature type\. you gain (\d+) life for each permanent you control of that type\.?$/i))) {
    return done([{ kind: 'b174C-life-per-type', bind: 'creatureTypeC', perEach: Number(m[1]) }],
      [{ kind: 'creature-type-choice', bind: 'creatureTypeC', label: 'Choose a creature type' }]);
  }

  // ---- Peace in Our Time: that player (the one whose combat it is) may draw; if they do they can't attack this turn and a peace counter goes on the source.
  if ((m = s.match(/^that player may draw a card\. if they do, they can't attack this turn and you put a peace counter on (?:this enchantment|selfname)\.?$/i)) || (sourceName && s.toLowerCase() === `that player may draw a card. if they do, they can't attack this turn and you put a peace counter on ${String(sourceName).toLowerCase()}.`)) {
    const d = compileFn('That player may draw a card.', { sourceName }), c = compileFn('Put a peace counter on this enchantment.', { sourceName });
    if (!ok(d) || d.effects.length !== 2 || d.effects[0].test !== 'chosen' || d.effects[1].kind !== 'draw' || d.effects[1].forPlayerBind !== 'eventPlayer' || d.requirements.length !== 1 || d.requirements[0].playerBind !== 'eventPlayer'
      || !ok(c) || c.effects.length !== 1 || c.effects[0].kind !== 'counter' || c.effects[0].bind !== 'sourceId' || c.effects[0].counter !== 'peace') return null;
    return done([{ ...d.effects[0], skip: 3 }, d.effects[1], { kind: 'b174C-no-attack', playerBind: 'eventPlayer' }, c.effects[0]], d.requirements);
  }

  // ---- Heirloom Mirror: "<steps>, then put a ritual counter on this artifact. Then if it has three or more ritual counters on it, remove them and transform it."
  if ((m = s.match(/^(.+?\. )?(.+?)\. then if it has (\w+) or more ([a-z]+) counters on it, remove them and transform it\.?(?: activate only as a sorcery\.?)?$/i)) || (m = s.match(/^()(.+?)\. then if it has (\w+) or more ([a-z]+) counters on it, remove them and transform it\.?(?: activate only as a sorcery\.?)?$/i))) {
    const first = ((m[1] || '') + m[2]).trim(), kind = m[4].toLowerCase(), n = num(m[3]);
    if (!(n >= 2) || /\b(?:target|that|each|all|another|opponent|any number)\b/i.test(first)) return null;
    const a = compileFn(`${first.replace(/\.?$/, '.')}`, { sourceName });
    const b = compileFn(`If this artifact has ${n} or more ${kind} counters on it, remove all ${kind} counters from this artifact and transform it.`, { sourceName });
    if (!ok(a) || a.requirements.length || !ok(b) || b.requirements.length || b.effects.length !== 3
      || b.effects[0].test !== 'b49-self-counters' || b.effects[0].min !== n || b.effects[0].counter !== kind || b.effects[0].skip !== 2
      || b.effects[1].kind !== 'remove-counter' || b.effects[1].bind !== 'sourceId' || b.effects[2].kind !== 'transform' || b.effects[2].bind !== 'sourceId') return null;
    const last = a.effects[a.effects.length - 1];
    if (last.kind !== 'counter' || last.bind !== 'sourceId' || last.counter !== kind || last.amount !== 1 || a.effects.some(e => e.kind === 'condition' && e.skip)) return null;
    return done([...a.effects, ...b.effects]);
  }

  // ---- Torment of Venom: the target's controller (remembered before it dies) loses life unless they sacrifice another nonland permanent or discard.
  if ((m = s.match(/^(.+?\.) its controller loses (\d+) life unless they sacrifice another nonland permanent of their choice or discard a card\.?$/i))) {
    const a = compileFn(m[1], { sourceName });
    const q = a?.requirements?.[0];
    if (!ok(a) || a.effects.length !== 1 || a.requirements.length !== 1 || q.kind !== 'target' || !/creature/i.test(q.scope || '') || /\b(?:planeswalker|player|opponent|any)\b/i.test(q.scope || '') || a.effects[0].bind !== q.bind) return null;
    const req = { kind: 'b174C-unless', mode: 'controller', bind: 'unlessC', targetBind: q.bind, amount: Number(m[2]) };
    return done([{ kind: 'b174C-note-controller', targetBind: q.bind }, a.effects[0], { kind: 'b174C-unless', mode: 'controller', bind: 'unlessC', targetBind: q.bind, amount: Number(m[2]) }], [q, req]);
  }

  // ---- Bellowing Mauler: each player loses life unless they sacrifice a nontoken creature of their choice.
  if ((m = s.match(/^each player loses (\d+) life unless they sacrifice a nontoken creature of their choice\.?$/i))) {
    const req = { kind: 'b174C-unless', mode: 'each', bind: 'unlessC', amount: Number(m[1]) };
    return done([{ kind: 'b174C-unless', mode: 'each', bind: 'unlessC', amount: Number(m[1]) }], [req]);
  }

  // ---- Merfolk Spy: the damaged player reveals a random card from their hand.
  if (/^that player reveals a card at random from their hand\.?$/i.test(s))
    return done([{ kind: 'b174C-reveal-random', playerBind: 'eventPlayer' }]);

  // ---- Eager Construct: each player (or each opponent) may scry N.
  if ((m = s.match(/^each (player|opponent) (?:may )?scr(?:y|ies) (\d+|one|two|three)\.?$/i)) && num(m[2]) >= 1 && num(m[2]) <= 4) {
    const n = num(m[2]), scope = /^player$/i.test(m[1]) ? 'all' : 'opponents';
    return done([{ kind: 'b174C-each-scry', bind: 'scryAllC', amount: n, scope }], [{ kind: 'b174C-each-scry', bind: 'scryAllC', amount: n, scope }]);
  }

  // ---- Chisei: sacrifice this unless you remove a counter from a permanent you control.
  if ((m = s.match(/^sacrifice (this creature|this permanent|selfname|[^,.]+?) unless you remove a counter from a permanent you control\.?$/i)) && (/^this /i.test(m[1]) || /^selfname$/i.test(m[1]) || (sourceName && m[1].toLowerCase() === String(sourceName).toLowerCase()) || (sourceName && String(sourceName).toLowerCase().startsWith(m[1].toLowerCase() + ',')))) {
    const req = { kind: 'b174C-chisei', bind: 'chiseiC' };
    return done([{ kind: 'b174C-chisei', bind: 'chiseiC' }], [req]);
  }

  // ---- T'Chaka: mill, then put a card of a kind from among the milled cards into your hand.
  // (T'Chaka's other ability, "Activate only if you control your commander", is not enforced by legal.js activationRules, so the card stays by hand.)
  if ((m = s.match(/^mill (\w+) cards?, then you may put (an? [a-z]+(?: or [a-z]+)?) card from among the milled cards into your hand\.?$/i)) && num(m[1]) >= 1 && !/^T'Chaka/i.test(String(sourceName || ''))) {
    const r = compileFn(`Mill ${m[1]} cards. You may put ${m[2]} card from among the cards milled this way into your hand.`, { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'dig' || e.picks?.length !== 1 || e.picks[0].to !== 'hand' || e.picks[0].min !== 0 || e.picks[0].max !== 1 || r.requirements.length !== 1) return null;
    return r;
  }

  // ---- Munda: look at the top N, reveal any number of <Type> cards and put them on top (any order), the rest on the bottom (any order).
  if ((m = s.match(/^(?:you may )?look at the top (\w+) cards of your library\. if you do, reveal any number of ([A-Z][a-z]+) cards from among them, then put those cards on top of your library in any order and the rest on the bottom in any order\.?$/i)) && num(m[1]) >= 2) {
    const r = compileFn(`Look at the top ${m[1]} cards of your library. Put any number of ${m[2]} cards from among them on top of your library and the rest on the bottom of your library in any order.`, { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'dig' || e.picks?.length !== 1 || e.picks[0].to !== 'top' || e.picks[0].min !== 0 || e.rest?.to !== 'bottom' || r.requirements.length !== 1) return null;
    return r;
  }

  // ---- Renegade Doppelganger: "You may have this creature become a copy of that creature until end of turn."
  if (/^you may have (?:this creature|selfname) become a copy of that creature until end of turn\.?$/i.test(s) || (sourceName && s.toLowerCase() === `you may have ${String(sourceName).toLowerCase()} become a copy of that creature until end of turn.`)) {
    return done([{ kind: 'condition', test: 'chosen', bind: 'mayCopyC', skip: 1 }, { kind: 'b174C-become-copy-event' }],
      [{ kind: 'yes-no', bind: 'mayCopyC', label: 'Have this creature become a copy of that creature until end of turn?' }]);
  }
  return null;
}

const turnOrder = (game, firstId) => { const ps = game.players || [], at = Math.max(0, ps.findIndex(p => p.playerId === firstId)); return ps.map((_, i) => ps[(at + i) % ps.length]).filter(p => p && !p.eliminated); };
const typeHead = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('—')[0];
/** The permanents a player may sacrifice for the "unless" choice: Torment of Venom: another nonland permanent (not the target); Bellowing Mauler: a nontoken creature. */
function unlessCanSac(game, req, bindings, c) {
  if (req.mode === 'each') return /\bCreature\b/.test(typeHead(game, c)) && !c.token;
  return !/\bLand\b/.test(typeHead(game, c)) && c.instanceId !== [].concat(bindings[req.targetBind] || [])[0];
}

/** Apply a b174C-* effect; returns true when handled. */
export function applyB174C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b174C-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const nm = c => definitionFor(game, c)?.name || 'a card';

  if (k === 'b174C-reveal-random') {
    const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind]);
    if (!p) { notes.push('No player to reveal a card.'); return true; }
    const hand = p.deck.hand || [];
    if (!hand.length) { notes.push(`${p.displayName} has no cards in hand to reveal.`); return true; }
    const c = hand[Math.floor(Math.random() * hand.length)];
    notes.push(`${p.displayName} reveals ${nm(c)} from their hand at random.`);
    return true;
  }

  if (k === 'b174C-each-scry') {
    const raw = bindings[effect.bind] || {};
    for (const p of effect.scope === 'all' ? turnOrder(game, controllerId) : turnOrder(game, controllerId).filter(x => x.playerId !== controllerId)) {
      const a = raw[p.playerId];
      if (!a) continue;
      bindings[`__scryC${p.playerId}`] = a;
      run([{ kind: 'scry', scope: 'you', playerId: p.playerId, amount: effect.amount, bind: `__scryC${p.playerId}` }]);
    }
    return true;
  }

  if (k === 'b174C-chisei') {
    const pick = bindings[effect.bind];   // { id, counter } or null
    const hit = pick?.id ? locateCardInGame(game, pick.id) : null;
    if (hit && hit.zone === 'battlefield' && (hit.card.controllerId || hit.player?.playerId) === controllerId && Number(hit.card.counters?.[pick.counter] || 0) > 0) {
      bindings.__chiC = pick.id;
      run([{ kind: 'remove-counter', bind: '__chiC', counter: pick.counter, amount: 1 }]);
      notes.push(`${me.displayName} removes a ${pick.counter} counter from ${nm(hit.card)}, so ${nm(locateCardInGame(game, bindings.sourceId)?.card || {})} is not sacrificed.`);
    } else {
      const src = locateCardInGame(game, bindings.sourceId);
      if (src && src.zone === 'battlefield') run([{ kind: 'sacrifice', bind: 'sourceId' }]);
      else notes.push('It is already gone.');
    }
    return true;
  }

  if (k === 'b174C-note-controller') {
    const hit = locateCardInGame(game, [].concat(bindings[effect.targetBind] || [])[0]);
    if (hit && hit.zone === 'battlefield') bindings.__ctrlC = hit.card.controllerId || hit.player?.playerId;
    return true;
  }

  if (k === 'b174C-unless') {
    const raw = bindings[effect.bind] || {};
    const who = effect.mode === 'each' ? turnOrder(game, controllerId) : [(game.players || []).find(p => p.playerId === bindings.__ctrlC)].filter(Boolean);
    if (!who.length) notes.push('There is no player to choose.');
    for (const p of who) {
      const a = raw[p.playerId] || { mode: 'life' };
      const bf = p.deck.battlefield || [];
      if (a.mode === 'sacrifice' && bf.some(c => c.instanceId === a.id && unlessCanSac(game, effect, bindings, c))) {
        const n = definitionFor(game, bf.find(c => c.instanceId === a.id))?.name || 'a permanent';
        moveCard(game, a.id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
        notes.push(`${p.displayName} sacrifices ${n}.`);
      } else if (a.mode === 'discard' && effect.mode !== 'each' && p.deck.hand.some(c => c.instanceId === a.id)) {
        run([{ kind: 'discard', playerId: p.playerId, amount: 1, cardIds: [a.id] }]);
      } else {
        bindings.__b174Cw = p.playerId;
        run([{ kind: 'life', scope: 'you', amount: effect.amount, deltaSign: -1, forPlayerBind: '__b174Cw' }]);
        notes.push(`${p.displayName} loses ${effect.amount} life.`);
      }
    }
    return true;
  }

  if (k === 'b174C-no-attack') {
    const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind]);
    if (!p) { notes.push('No player to stop from attacking.'); return true; }
    game.b174CNoAttack = { ...(game.b174CNoAttack || {}), [p.playerId]: game.turnNumber };
    notes.push(`${p.displayName} can't attack this turn.`);
    return true;
  }

  if (k === 'b174C-gain-hand-size') {
    const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind]);
    if (!p) { notes.push('No player to count cards for.'); return true; }
    const n = (p.deck?.hand || []).length;
    notes.push(`${p.displayName} has ${n} card${n === 1 ? '' : 's'} in hand.`);
    if (n > 0) run([{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }]);
    return true;
  }

  if (k === 'b174C-blight-or-lose') {
    const mine = (me?.deck?.battlefield || []).filter(c => /\bCreature\b/.test(definitionFor(game, c)?.typeLine || ''));
    let pick = null;
    if (bindings[effect.mayBind] === true) {
      const ids = [].concat(bindings[effect.bind] || []);
      pick = ids.find(id => mine.some(c => c.instanceId === id)) || (mine.length === 1 ? mine[0].instanceId : null);
      if (!pick && mine.length) throw new Error('Choose a creature you control to put -1/-1 counters on (blight).');
    }
    if (pick) {
      bindings.__blightC = pick;
      run([{ kind: 'counter', bind: '__blightC', counter: '-1/-1', amount: effect.amount }]);
      notes.push(`${me.displayName} blights ${effect.amount}.`);
    } else {
      notes.push(`${me.displayName} doesn't blight${bindings[effect.mayBind] === true ? ' (no creature)' : ''}.`);
      run([{ kind: 'life', scope: 'you', amount: effect.life, deltaSign: -1 }]);
    }
    return true;
  }

  if (k === 'b174C-life-per-type') {
    const ty = String(bindings[effect.bind] || '').trim();
    if (!ty) { notes.push('No creature type was chosen.'); return true; }
    const n = (me?.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, `permanent|subtype:${ty.toLowerCase()}`)).length;
    notes.push(`${me.displayName} controls ${n} ${ty} permanent${n === 1 ? '' : 's'}.`);
    if (n > 0) run([{ kind: 'life', scope: 'you', amount: n * effect.perEach, deltaSign: 1 }]);
    return true;
  }

  if (k === 'b174C-become-copy-event') {
    const src = locateCardInGame(game, bindings.sourceId), t = locateCardInGame(game, bindings.eventCard);
    if (!src || src.zone !== 'battlefield' || !t || t.card.instanceId === src.card.instanceId) { notes.push('Nothing is copied.'); return true; }
    const baseDef = copyableDef(game, t.card);
    if (!baseDef || !/\bCreature\b/.test(baseDef.typeLine || '')) { notes.push('That is not a creature: nothing is copied.'); return true; }
    const card = src.card, before = nm(card);
    card.copyDef = { ...baseDef, definitionId: card.definitionId, keywords: [...(baseDef.keywords || [])], oracleText: baseDef.oracleText };
    card.copyUntilTurn = game.turnNumber;
    notes.push(`${before} becomes a copy of ${baseDef.name} until end of turn.`);
    return true;
  }
  return false;
}

/** Questions asked while the effect resolves (hooked from effects-catalog.js gatherRequirement). */
export function gatherB174C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind === 'b174C-each-scry') {
    const name = ctx?.sourceName || 'Effect', out = {};
    for (const q of req.scope === 'all' ? turnOrder(game, ctx?.player?.playerId) : turnOrder(game, ctx?.player?.playerId).filter(x => x.playerId !== ctx?.player?.playerId)) {
      const top = (q.deck.remainingLibrary || []).slice(0, req.amount);
      if (!top.length) continue;
      const answer = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'arrange', private: true, title: `${name} — Scry ${req.amount}`, prompt: `${q.displayName}: look at the top ${top.length === 1 ? 'card' : `${top.length} cards`} of your library. Keep cards on top in the order shown, or send them to the bottom.`, cards: top.map(c => util.cardOption(game, c, q, 'Top of library')), otherLabel: 'Bottom of library' }));
      out[q.playerId] = { top: answer.top || [], bottom: answer.other || [] };
    }
    bindings[req.bind] = out;
    return true;
  }
  if (req.kind === 'b174C-chisei') {
    const me = ctx?.player, name = ctx?.sourceName || 'Effect';
    const rows = (me?.deck?.battlefield || []).filter(c => Object.values(c.counters || {}).some(v => Number(v) > 0));
    if (!rows.length) { bindings[req.bind] = null; return true; }
    const pickId = ask(key, () => ({ ...base, playerId: me.playerId, cancellable: false, kind: 'choose-one', title: `${name} — remove a counter?`, prompt: `Remove a counter from a permanent you control, or ${name} is sacrificed.`, options: [{ id: 'none', label: `Don't remove a counter (sacrifice ${name})` }, ...rows.map(c => util.cardOption(game, c, me, 'Your battlefield'))] }));
    const card = rows.find(c => c.instanceId === pickId);
    if (!card) { bindings[req.bind] = null; return true; }
    const kinds = Object.entries(card.counters || {}).filter(([, v]) => Number(v) > 0).map(([k2]) => k2);
    const counter = kinds.length === 1 ? kinds[0] : ask(`${key}:kind`, () => ({ ...base, playerId: me.playerId, cancellable: false, kind: 'choose-one', title: `${name} — which counter?`, prompt: 'Choose the kind of counter to remove.', options: kinds.map(k2 => ({ id: k2, label: `${k2} (${card.counters[k2]})` })) }));
    bindings[req.bind] = { id: card.instanceId, counter };
    return true;
  }
  if (req.kind !== 'b174C-unless') return false;
  const name = ctx?.sourceName || 'Effect';
  const each = req.mode === 'each';
  let askers;
  if (each) askers = turnOrder(game, ctx?.player?.playerId);
  else {
    const hit = locateCardInGame(game, [].concat(bindings[req.targetBind] || [])[0]);
    const ctrl = hit && hit.zone === 'battlefield' ? (hit.card.controllerId || hit.player?.playerId) : null;
    if (ctrl) bindings.__ctrlC = ctrl;
    askers = [(game.players || []).find(p => p.playerId === bindings.__ctrlC)].filter(Boolean);
  }
  const out = {};
  for (const q of askers) {
    const perms = (q.deck.battlefield || []).filter(c => unlessCanSac(game, req, bindings, c));
    const hand = each ? [] : (q.deck.hand || []);
    const options = [{ id: 'life', label: `Lose ${req.amount} life` }];
    if (perms.length) options.push({ id: 'sacrifice', label: each ? 'Sacrifice a nontoken creature' : 'Sacrifice another nonland permanent' });
    if (hand.length) options.push({ id: 'discard', label: 'Discard a card' });
    let mode = 'life', id = null;
    const what = each ? 'sacrifice a nontoken creature' : 'sacrifice another nonland permanent or discard a card';
    if (options.length > 1) mode = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `${q.displayName}: you lose ${req.amount} life unless you ${what}.`, options }));
    if (mode === 'sacrifice') id = ask(`${key}:${q.playerId}:sac`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: each ? 'Choose a nontoken creature to sacrifice.' : 'Choose another nonland permanent to sacrifice.', options: perms.map(c => util.cardOption(game, c, q, 'Your battlefield')) }));
    else if (mode === 'discard') id = hand.length === 1 ? hand[0].instanceId : ask(`${key}:${q.playerId}:disc`, () => ({ ...base, playerId: q.playerId, cancellable: false, private: true, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: 'Choose a card to discard.', options: hand.map(c => util.cardOption(game, c, q, 'Your hand')) }));
    else mode = 'life';
    out[q.playerId] = { mode, id };
  }
  bindings[req.bind] = out;
  return true;
}
