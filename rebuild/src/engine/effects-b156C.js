// Phase 15 batch 46 (agent C): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Wasitora, Nekoru Queen: "That player sacrifices a creature of their choice. If the player can't, you create a 3/3 … token." (sacrifice with requireDone, then the "could not" branch)
//  - Grub's Command (mode): "Target player mills five cards, then puts each Goblin card milled this way into their hand." (b156C-milled-to-hand, the milled player's own cards)
//  - Jinxed Choker: "Target opponent gains control of this artifact and puts a charge counter on it." / "This artifact deals damage to you equal to the number of
//    charge counters on it." / "Put a charge counter on this artifact or remove one from it." (the player chooses which)
//  - Pyxis of Pandemonium: "Each player exiles the top card of their library face down." / "Each player turns face up all cards they own exiled with this artifact, then puts all
//    permanent cards among them onto the battlefield." (exiled with the source: the cards stay linked after the cost sacrifices it)
//  - Luminate Primordial: "for each opponent, exile up to one target creature that player controls and that player gains life equal to its power." (per-opponent-up-to-one picks;
//    each controller gains the power the creature had)
//  - Vexing Devil: "any opponent may have it deal 4 damage to them. If a player does, sacrifice this creature." (each opponent in turn order is asked on their own device until one agrees)
//  - Wernog, Rider's Chaplain: "each opponent may investigate. Each opponent who doesn't loses 1 life. You investigate X times, where X is one plus the number of opponents who
//    investigated this way." (each opponent is asked on their own device)
//  - Dakra Mystic: "Each player reveals the top card of their library. You may put the revealed cards into their owners' graveyards. If you don't, each player draws a card."
//    (the revealed cards are shown in the question; yes = all of them go to their owners' graveyards, no = each player draws)
//  - Kyodai, Soul of Kamigawa: "another target permanent gains indestructible for as long as you control Kyodai." (a keyword that ends when the source leaves or changes controller:
//    temporaryEffects.whileSource, pruned in combat.js)
//  - Intet, the Dreamer: "You may pay {2}{U}. If you do, exile the top card of your library face down. You may look at that card … You may play that card without paying
//    its mana cost for as long as Intet remains on the battlefield." (face-down exile, free play permission that ends when the source leaves)
import { definitionFor, locateCardInGame, moveCard, applyEffects } from './effects.js';
import { parseDescB113, fitsTypeLineB113 } from './effects-b113.js';
import { linkedIds } from './effects-linked.js';
import { effectivePower, cardHasKeyword } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const cap = x => x[0].toUpperCase() + x.slice(1);
const isSelf = (w, sourceName) => {
  const s = String(w || '').toLowerCase(), n = String(sourceName || '').toLowerCase();
  if (/^(?:this (?:creature|permanent|artifact|enchantment|land)|selfname)$/.test(s)) return true;
  return !!n && (s === n || s === n.split(',')[0].trim() || s === n.split(' // ')[0].trim());
};
const NUMW = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const TYPEWORDS = /^(?:creature|land|artifact|enchantment|instant|sorcery|planeswalker)$/i;

/** Whole-text reader: returns a compiled result or null. */
export function wholeB156C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Wasitora: the damaged player sacrifices a creature of their choice; if they can't, the rest happens
  if ((m = s.match(/^that player sacrifices a creature of their choice\. if the player can't, (you create [^.]+)\.?$/i))) {
    const a = compileFn('That player sacrifices a creature of their choice.', { sourceName }), b = compileFn(`${cap(m[1])}.`, { sourceName });
    const sac = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || sac.kind !== 'sacrifice-many' || sac.playerBind !== 'eventPlayer' || Number(sac.amount) !== 1 || a.requirements.length !== 1) return null;
    if (!ok(b) || b.requirements.length || b.effects.some(e => e.kind === 'condition')) return null;
    return done([{ kind: 'b156C-reset-done' }, { ...sac, requireDone: true }, { kind: 'condition', test: 'b120B-notdone', skip: b.effects.length }, ...b.effects], a.requirements);
  }
  // --- Grub's Command (fourth mode)
  if ((m = s.match(/^target player mills (a|one|two|three|four|five|six|seven|eight|nine|ten|\d+) cards?, then puts each ([A-Za-z]+) cards? milled this way into their hand\.?$/i))) {
    const n = NUMW[m[1].toLowerCase()] || Number(m[1]);
    const a = compileFn(`Target player mills ${n === 1 ? 'a card' : `${n} cards`}.`, { sourceName });
    const mill = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || mill.kind !== 'mill' || !mill.bind || a.requirements.length !== 1 || a.requirements[0].kind !== 'player' || a.requirements[0].bind !== mill.bind) return null;
    const alts = parseDescB113(TYPEWORDS.test(m[2]) ? m[2].toLowerCase() : m[2]);
    if (!alts) return null;
    return done([mill, { kind: 'b156C-milled-to-hand', alts, playerBind: mill.bind }], a.requirements);
  }
  // --- Jinxed Choker: "Target opponent gains control of this artifact and puts a charge counter on it."
  if ((m = s.match(/^target opponent gains control of (this artifact|this creature|selfname|[^.,]+?) and puts an? ([a-z]+) counter on it\.?$/i)) && isSelf(m[1], sourceName)) {
    const a = compileFn('Target opponent gains control of this artifact.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'b101-give-control' || a.requirements.length !== 1) return null;
    return done([a.effects[0], { kind: 'counter', bind: 'sourceId', counter: m[2].toLowerCase(), amount: 1 }], a.requirements);
  }
  // --- Jinxed Choker: damage to you equal to the counters on this permanent
  if ((m = s.match(/^(this artifact|this creature|this enchantment|selfname|[^.,]+?) deals damage to you equal to the number of ([a-z]+) counters on (?:it|this (?:artifact|creature|enchantment))\.?$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'damage', amount: { kind: 'b101-source-counters', counter: m[2].toLowerCase() }, toController: true, sourceName }]);
  // --- Jinxed Choker: "Put a charge counter on this artifact or remove one from it." (the player chooses)
  if ((m = s.match(/^put an? ([a-z]+) counter on (this artifact|this creature|this enchantment|selfname|[^.,]+?) or remove one from it\.?$/i)) && isSelf(m[2], sourceName)) {
    const c = m[1].toLowerCase(), bind = 'putCounterB156C';
    return done([{ kind: 'condition', test: 'chosen', bind, skip: 1 }, { kind: 'counter', bind: 'sourceId', counter: c, amount: 1 },
      { kind: 'condition', test: 'chosen', bind, negate: true, skip: 1 }, { kind: 'remove-counter', bind: 'sourceId', counter: c, amount: 1 }],
    [{ kind: 'yes-no', bind, label: `Put a ${c} counter on it? (No: remove one instead)` }]);
  }
  // --- Pyxis of Pandemonium
  if (/^each player exiles the top card of their library face down\.?$/i.test(s)) return done([{ kind: 'b156C-each-exile-top' }]);
  if (/^each player turns face up all cards they own exiled with (?:this artifact|this permanent|selfname),? then puts all permanent cards among them onto the battlefield\.?$/i.test(s)) return done([{ kind: 'b156C-linked-to-battlefield' }]);
  // --- Luminate Primordial
  if (/^for each opponent, exile up to one target creature that player controls and that player gains life equal to its power\.?$/i.test(s))
    return done([{ kind: 'b156C-exile-gain-power', bind: 'perOpponentB156C' }], [{ kind: 'per-opponent-up-to-one', bind: 'perOpponentB156C', filter: 'creature', label: 'Up to one creature for each opponent' }]);
  // --- Vexing Devil
  if ((m = s.match(/^any opponent may have (it|this creature|selfname|[^.,]+?) deal (\d+) damage to them\. if a player does, sacrifice (it|this creature|selfname|[^.,]+?)\.?$/i)) && (/^(?:it|this creature)$/i.test(m[1]) || isSelf(m[1], sourceName)) && (/^(?:it|this creature)$/i.test(m[3]) || isSelf(m[3], sourceName)))
    return done([{ kind: 'b156C-opponent-damage-or-sac', bind: 'devilB156C', amount: Number(m[2]), sourceName }], [{ kind: 'b156C-any-opponent-takes', bind: 'devilB156C', amount: Number(m[2]) }]);
  // --- Wernog, Rider's Chaplain
  if (/^each opponent may investigate\. each opponent who doesn't loses 1 life\. you investigate x times, where x is one plus the number of opponents who investigated this way\.?$/i.test(s))
    return done([{ kind: 'b156C-wernog', bind: 'wernogB156C' }], [{ kind: 'b156C-each-opponent-yes-no', bind: 'wernogB156C', label: 'Investigate? (If you don\u2019t, you lose 1 life.)' }]);
  // --- Dakra Mystic
  if (/^each player reveals the top card of their library\. you may put the revealed cards into their owners' graveyards\. if you don't, each player draws a card\.?$/i.test(s)) {
    const d = compileFn('Each player draws a card.', { sourceName });
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'draw' || d.effects[0].scope !== 'each-player' || d.requirements.length) return null;
    return done([{ kind: 'b156C-reveal-tops', bind: 'revealB156C' }, { kind: 'condition', test: 'chosen', bind: 'revealB156C', negate: true, skip: 1 }, d.effects[0]], [{ kind: 'b156C-reveal-tops-choice', bind: 'revealB156C' }]);
  }
  // --- Kyodai, Soul of Kamigawa
  if ((m = s.match(/^another target (permanent|creature|artifact|enchantment|land) gains (indestructible|hexproof|lifelink|vigilance|flying|reach|trample|haste|deathtouch|first strike|menace) for as long as you control ([^.]+?)\.?$/i)) && isSelf(m[3], sourceName)) {
    const a = compileFn(`Another target ${m[1]} gains ${m[2]} until end of turn.`, { sourceName });
    const g = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || g.kind !== 'grant-keyword' || g.expires !== 'cleanup' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || !a.requirements[0].notSource) return null;
    return done([{ kind: 'b156C-grant-while', bind: g.bind, keyword: g.keyword }], a.requirements);
  }
  // --- Intet, the Dreamer
  if ((m = s.match(/^you may pay ((?:\{[^}]+\})+)\. if you do, exile the top card of your library face down\. you may look at that card for as long as it remains exiled\. you may play that card without paying its mana cost for as long as ([^.]+?) remains on the battlefield\.?$/i)) && isSelf(m[2], sourceName))
    return done([{ kind: 'may-pay', cost: m[1], lifeCost: 0, skip: 1 }, { kind: 'b156C-exile-free-while' }]);
  return null;
}

/** Applies a b156C-* effect. Returns true if handled. */
export function applyB156C(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b156C-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const nm = c => definitionFor(game, c)?.name || 'a card';
  if (k === 'b156C-reset-done') { bindings.__notDone = false; return true; }
  if (k === 'b156C-milled-to-hand') {
    const who = bindings[effect.playerBind];
    const pid = [].concat(who || controllerId)[0];
    const ids = [...new Set((bindings.__log || []).filter(e => e.type === 'mill' && e.playerId === pid && e.sourceId).map(e => e.sourceId))];
    let n = 0;
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'graveyard' || hit.card.token) continue;
      const d = definitionFor(game, hit.card);
      if (!fitsTypeLineB113(d?.typeLine || '', false, effect.alts, d?.colors || [])) continue;
      moveCard(game, id, 'hand', { onEvent: emit });
      n++;
    }
    notes.push(`${n} milled card${n === 1 ? '' : 's'} put into hand.`);
    return true;
  }
  if (k === 'b156C-exile-gain-power') {
    const raw = bindings[effect.bind], ids = (raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.values(raw) : [].concat(raw || [])).filter(Boolean);
    for (const cid of ids) {
      const h = locateCardInGame(game, cid);
      if (!h || h.zone !== 'battlefield') continue;
      const d = definitionFor(game, h.card);
      if (cardHasKeyword(h.card, d, 'hexproof', game) || cardHasKeyword(h.card, d, 'shroud', game)) { notes.push(`${d?.name || 'That creature'} can't be targeted.`); continue; }
      const power = Math.max(0, Number(effectivePower(h.card, d, game) || 0)), who = h.card.controllerId || h.player?.playerId;
      moveCard(game, cid, 'exile', { onEvent: emit });
      notes.push(`${d?.name || 'A creature'} is exiled.`);
      if (power > 0 && who) { bindings.__b156Cwho = who; run([{ kind: 'life', scope: 'you', amount: power, deltaSign: 1, forPlayerBind: '__b156Cwho' }]); }
    }
    return true;
  }
  if (k === 'b156C-opponent-damage-or-sac') {
    const who = bindings[effect.bind];
    if (!who || who === 'none') { notes.push('No opponent took the damage.'); return true; }
    bindings.__b156Cvictim = who;
    run([{ kind: 'damage', amount: effect.amount, bind: '__b156Cvictim', sourceName: effect.sourceName }]);
    run([{ kind: 'sacrifice', bind: 'sourceId' }]);
    return true;
  }
  if (k === 'b156C-wernog') {
    const answers = bindings[effect.bind] || {};
    const CLUE = { kind: 'create-token', amount: 1, name: 'Clue', typeLine: 'Token Artifact — Clue', oracleText: '{2}, Sacrifice this artifact: Draw a card.' };
    let n = 0;
    for (const p of game.players || []) {
      if (p.playerId === controllerId || p.eliminated || !(p.playerId in answers)) continue;
      if (answers[p.playerId] === 'yes') { applyEffects(game, p.playerId, [CLUE], { sourceId: bindings.sourceId || null, onEvent: bindings.onEvent }); n++; notes.push(`${p.displayName} investigates.`); }
      else { bindings.__b156Cwho = p.playerId; run([{ kind: 'life', scope: 'you', amount: 1, deltaSign: -1, forPlayerBind: '__b156Cwho' }]); notes.push(`${p.displayName} doesn't investigate and loses 1 life.`); }
    }
    run([{ ...CLUE, amount: 1 + n }]);
    return true;
  }
  if (k === 'b156C-reveal-tops') {
    // the cards revealed (and shown in the question): each player's top card. Yes = they go to their owners' graveyards.
    const ids = [].concat(bindings.__b156Crevealed || []);
    if (bindings[effect.bind] === true || bindings[effect.bind] === 'yes') {
      for (const id of ids) { const h = locateCardInGame(game, id); if (h && h.zone === 'remainingLibrary') moveCard(game, id, 'graveyard', { onEvent: emit }); }
      notes.push('The revealed cards are put into their owners\u2019 graveyards.');
    } else notes.push('The revealed cards stay on top.');
    return true;
  }
  if (k === 'b156C-grant-while') {
    const tgt = locateCardInGame(game, bindings[effect.bind]), src = locateCardInGame(game, bindings.sourceId);
    if (!tgt || tgt.zone !== 'battlefield' || !src || src.zone !== 'battlefield' || (src.card.controllerId || src.player?.playerId) !== controllerId) { notes.push('Nothing gains the ability.'); return true; }
    tgt.card.temporaryEffects = [...(tgt.card.temporaryEffects || []), { kind: 'keyword', keyword: effect.keyword, enabled: true, expires: 'while-source', whileSource: src.card.instanceId, whileController: controllerId }];
    notes.push(`${definitionFor(game, tgt.card)?.name || 'It'} gains ${effect.keyword} for as long as you control ${definitionFor(game, src.card)?.name || 'the source'}.`);
    return true;
  }
  if (k === 'b156C-each-exile-top') {
    for (const p of game.players || []) {
      if (p.eliminated) continue;
      const top = p.deck?.remainingLibrary?.[0];
      if (!top) { notes.push(`${p.displayName}'s library is empty.`); continue; }
      const moved = moveCard(game, top.instanceId, 'exile', { onEvent: emit });
      moved.card.hiddenExile = true;
      notes.push(`${p.displayName} exiles the top card of their library face down.`);
    }
    return true;
  }
  if (k === 'b156C-linked-to-battlefield') {
    // every player's own cards exiled with the source, all at once: permanent cards come in under their owner's control, the rest stay (face up)
    const ids = linkedIds(game, bindings);
    let n = 0;
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'exile') continue;
      delete hit.card.hiddenExile;
      const d = definitionFor(game, hit.card), owner = hit.card.ownerId || hit.player?.playerId;
      if (/\b(?:Instant|Sorcery)\b/.test(d?.typeLine || '')) { notes.push(`${d?.name || 'A card'} is turned face up.`); continue; }
      moveCard(game, id, 'battlefield', { controllerId: owner, onEvent: emit });
      n++;
    }
    notes.push(`${n} permanent card${n === 1 ? '' : 's'} put onto the battlefield.`);
    return true;
  }
  if (k === 'b156C-exile-free-while') {
    const top = me?.deck?.remainingLibrary?.[0];
    if (!top) { notes.push('The library is empty: nothing is exiled.'); return true; }
    const moved = moveCard(game, top.instanceId, 'exile', { onEvent: emit });
    moved.card.hiddenExile = true;   // face down: its owner may look at it
    // playable without paying its mana cost only while the source is still on the battlefield (exilePlayPermission checks whileSourceId)
    moved.card.playPermission = { playerId: controllerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: false, free: true, whileSourceId: bindings.sourceId || null };
    bindings.lastMoved = [top.instanceId];
    notes.push(`${me.displayName} exiles ${nm(moved.card)} face down and may play it without paying its mana cost while the source stays on the battlefield.`);
    return true;
  }
  return false;
}

/** Questions asked while the effect resolves (effects-catalog.js passes every unknown requirement kind through here). */
export function gatherB156C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind === 'b156C-each-opponent-yes-no') {
    const me = ctx?.player, order = game.players || [], at = order.findIndex(p => p.playerId === me?.playerId);
    const opps = order.map((_, i) => order[(at + 1 + i) % order.length]).filter(p => p && p.playerId !== me?.playerId && !p.eliminated);
    const out = {};
    for (const q of opps) out[q.playerId] = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${ctx?.sourceName || 'Effect'} — ${q.displayName}`, prompt: req.label, options: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }] })) === 'yes' ? 'yes' : 'no';
    bindings[req.bind] = out;
    return true;
  }
  if (req.kind === 'b156C-reveal-tops-choice') {
    const tops = (game.players || []).filter(p => !p.eliminated).map(p => ({ p, c: p.deck?.remainingLibrary?.[0] })).filter(x => x.c);
    bindings.__b156Crevealed = tops.map(x => x.c.instanceId);
    const shown = tops.map(x => `${x.p.displayName}: ${util.defOf(game, x.c)?.name || 'a card'}`).join('; ') || 'no cards';
    const yes = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title, prompt: `Revealed — ${shown}. Put the revealed cards into their owners\u2019 graveyards? (If you don\u2019t, each player draws a card.)`, options: [{ id: 'yes', label: 'Put them into graveyards' }, { id: 'no', label: 'Don\u2019t (each player draws)' }] }));
    bindings[req.bind] = yes === 'yes';
    return true;
  }
  if (req.kind !== 'b156C-any-opponent-takes') return false;
  const me = ctx?.player, src = ctx?.source;
  const order = game.players || [], at = order.findIndex(p => p.playerId === me?.playerId);
  const opps = order.map((_, i) => order[(at + 1 + i) % order.length]).filter(p => p && p.playerId !== me?.playerId && !p.eliminated);   // turn order, starting after you
  const name = (src && util.defOf(game, src)?.name) || ctx?.sourceName || 'the creature';
  bindings[req.bind] = 'none';
  for (const q of opps) {
    const pick = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${ctx?.sourceName || name} — ${q.displayName}`, prompt: `Have ${name} deal ${req.amount} damage to you? If so, it is sacrificed.`, options: [{ id: 'do', label: `Take ${req.amount} damage (${name} is sacrificed)` }, { id: 'no', label: 'Don\u2019t' }] }));
    if (pick === 'do') { bindings[req.bind] = q.playerId; break; }
  }
  return true;
}
