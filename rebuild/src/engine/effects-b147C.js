// Phase 14 batch 147 (agent C): whole-text readers for wordings the engine left by hand. All code here; effects.js has only hook lines.
//  - "that opponent / that player discards a card" in a trigger (Zhang Liao): the DAMAGED/acting player chooses and discards from their own hand.
//  - "Sacrifice this creature unless you remove a +1/+1 counter from it." (Junk Golem): asked as a yes/no; no counter left means sacrifice.
//  - "Unless target player pays {N}, that player loses L life and you gain G life." (Rhystic Syphon) and "Target player … unless that player
//    pays {N}": the TARGET is the payer (the older reader asked the trigger's event player, who a spell does not have).
//  - "Reveal the top card … If it isn't a creature card, put it into your graveyard. Otherwise, put that card onto the battlefield. That
//    creature gains haste. Sacrifice it at the beginning of the next end step." (Impromptu Raid)
//  - "Put a creature you control on top of its owner's library." (Nulltread Gargantuan): a choice made on resolution, not a target.
//  - "Look at the top two cards of target player's library. Put one of them into their graveyard." (Wu Spy)
//  - "Put a +1/+1 counter on this creature for each card in your hand, then remove a +1/+1 counter from this creature for each card in
//    target opponent's hand." (Descendant of Masumaro)
//  - "If you control two or more nonland, nontoken permanents with the same name as one another, create a 4/4 … token." (Chrome Replicator)
//  - "If an opponent has no cards in hand, you may return this card from your graveyard to your hand." (Rekindled Flame)
//  - "You gain 2 life unless that creature's controller pays {2}." (Soul Charmer): the controller of the creature it dealt combat damage to.
//  - "Target land becomes a Plains or an Island until end of turn." (Tundra Kavu): one of the two, chosen on resolution.
//  - "Return enchanted creature and this Aura to their owners' hands." (Disappear)
//  - "Put a number of +1/+1 counters equal to that artifact's mana value on SELF." (Joven and Chandler): the artifact put into the graveyard.
//  - "Sacrifice this artifact. If you do, discard your hand, then put all cards exiled with this artifact into their owner's hand." (Knowledge Vault)
//  - "Strange new worlds — This spell costs {X} less to cast, where X is the number of differently named lands you control." (Cloak and Phaser):
//    the cost line is applied by casting.js (costLessB147C); the rest of the spell is read on its own.
import { locateCardInGame, definitionFor, moveCard, exiledWith } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };

export function wholeB147C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const self = `(?:${esc(sourceName)}|this (?:spell|creature|permanent|artifact|enchantment)|SELFNAME)`;

  // --- Zhang Liao: "that opponent discards a card." The discarding player makes the choice, from their own hand.
  if ((m = s.match(/^That (?:opponent|player) discards (a|an|one|two|three) cards?\.?$/i))) {
    const n = NUMW[m[1].toLowerCase()];
    return done([{ kind: 'discard', scope: 'you', amount: n, cardsBind: 'b147cDisc', forPlayerBind: 'eventPlayer' }],
      [{ kind: 'discard-cards', bind: 'b147cDisc', playerBind: 'eventPlayer', scope: 'you', amount: n }]);
  }

  // --- Junk Golem: "sacrifice this creature unless you remove a +1/+1 counter from it."
  if ((m = s.match(new RegExp(`^Sacrifice ${self} unless you remove (?:a|one) (\\+1/\\+1|[A-Za-z-]+) counter from (?:it|${self})\\.?$`, 'i')))) {
    return done([{ kind: 'b147C-sac-unless-counter', bind: 'b147cKeep', counter: m[1] }],
      [{ kind: 'yes-no', bind: 'b147cKeep', label: `Remove a ${m[1]} counter from ${sourceName === 'This card' ? 'it' : sourceName} to keep it? (No: sacrifice it.)` }]);
  }

  // --- Rhystic Syphon: "Unless target player pays {3}, that player loses 5 life and you gain 5 life."
  if ((m = s.match(/^Unless target (player|opponent) pays ((?:\{[^}]+\})+), that player loses (\d+) life and you gain (\d+) life\.?$/i))) {
    const a = compileFn(`Target ${m[1]} loses ${m[3]} life.`, { sourceName }), b = compileFn(`You gain ${m[4]} life.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.requirements.length !== 1 || a.requirements[0].kind !== 'player') return null;
    return done([{ kind: 'unless-pays', cost: m[2], xFromPower: false, payerBind: a.requirements[0].bind, skip: 2 }, a.effects[0], b.effects[0]], a.requirements);
  }

  // --- "Target player <effect> unless that player pays {N}.": the target pays (the old reading asked a player a spell does not have).
  if ((m = s.match(/^(Target (?:player|opponent) [^.]*?) unless that player pays ((?:\{[^}]+\})+)\.?$/i)) && !/\b(?:if|then|instead|and you|you)\b/i.test(m[1])) {
    const body = compileFn(`${m[1]}.`, { sourceName });
    const pq = (body?.requirements || []);
    if (!ok(body) || pq.length !== 1 || pq[0].kind !== 'player' || body.effects.some(e => !['life', 'draw', 'mill', 'discard', 'damage'].includes(e.kind) || (e.bind && e.bind !== pq[0].bind))) return null;
    return done([{ kind: 'unless-pays', cost: m[2], xFromPower: false, payerBind: pq[0].bind, skip: body.effects.length }, ...body.effects], pq.concat(body.requirements.filter(q => q !== pq[0])));
  }

  // --- Impromptu Raid
  if (/^Reveal the top card of your library\. If it isn't a creature card, put it into your graveyard\. Otherwise, put that card onto the battlefield\. That creature gains haste\. Sacrifice it at the beginning of the next end step\.$/i.test(s))
    return done([{ kind: 'b147C-raid' }]);

  // --- Nulltread Gargantuan
  if (/^Put a creature you control on top of its owner's library\.?$/i.test(s))
    return done([{ kind: 'b147C-top-library', bind: 'b147cPick' }], [{ kind: 'choose-permanent', bind: 'b147cPick', scope: 'creature you control', label: "a creature you control to put on top of its owner's library" }]);

  // --- Wu Spy
  if (/^Look at the top two cards of target player's library\. Put one of them into their graveyard\.?$/i.test(s)) {
    const base = compileFn("Look at the top two cards of target player's library.", { sourceName });
    const e = base?.effects?.[0], r = (base?.requirements || []).find(q => q.kind === 'dig');
    if (!ok(base) || base.effects.length !== 1 || e.kind !== 'dig' || !r || e.amount !== 2 || e.playerBind !== r.playerBind || !e.playerBind) return null;
    const picks = [{ min: 1, max: 1, filter: '', all: false, to: 'graveyard' }];
    return done([{ ...e, picks }], base.requirements.map(q => (q === r ? { ...q, picks } : q)));
  }

  // --- Descendant of Masumaro
  if (new RegExp(`^Put a \\+1/\\+1 counter on ${self} for each card in your hand, then remove a \\+1/\\+1 counter from ${self} for each card in target opponent's hand\\.?$`, 'i').test(s)) {
    const t = compileFn('Target opponent loses 1 life.', { sourceName });
    if (!ok(t) || t.requirements.length !== 1 || t.requirements[0].kind !== 'player') return null;
    return done([{ kind: 'b147C-masumaro', bind: t.requirements[0].bind }], t.requirements);
  }

  // --- Chrome Replicator (an intervening "if": checked as the trigger would go on the stack, and again as it resolves)
  if ((m = s.match(/^If you control two or more nonland, nontoken permanents with the same name as one another, (create (?:a|an) [^.]+? token)\.?$/i))) {
    const tok = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(tok) || tok.effects.length !== 1 || tok.effects[0].kind !== 'create-token') return null;
    return done([{ kind: 'condition', test: 'b147C-same-name', iv: true, skip: 1 }, tok.effects[0]], tok.requirements);
  }

  // --- Rekindled Flame
  if (/^If an opponent has no cards in hand, you may return this card from your graveyard to your hand\.?$/i.test(s)) {
    const inner = compileFn('You may return this card from your graveyard to your hand.', { sourceName });
    if (!ok(inner)) return null;
    return done([{ kind: 'condition', test: 'b147C-opp-hand-empty', iv: true, skip: inner.effects.length }, ...inner.effects], inner.requirements);
  }

  // --- Soul Charmer: "you gain 2 life unless that creature's controller pays {2}." The creature that was dealt combat damage (its controller as it was dealt).
  if ((m = s.match(/^You gain (\d+) life unless that creature's controller pays ((?:\{[^}]+\})+)\.?$/i))) {
    const g = compileFn(`You gain ${m[1]} life.`, { sourceName });
    if (!ok(g) || g.effects.length !== 1 || g.requirements.length) return null;
    return done([{ kind: 'unless-pays', cost: m[2], xFromPower: false, payerBind: 'b147cTargetController', skip: 1 }, g.effects[0]]);
  }

  // --- Tundra Kavu: "Target land becomes a Plains or an Island until end of turn." (the controller picks one of the two)
  if ((m = s.match(/^(Target land) becomes an? (Plains|Island|Swamp|Mountain|Forest) or an? (Plains|Island|Swamp|Mountain|Forest) until end of turn\.?$/i)) && m[2].toLowerCase() !== m[3].toLowerCase()) {
    const base = compileFn(`Target land becomes a ${m[2]} until end of turn.`, { sourceName });
    const e = base?.effects?.[0];
    if (!ok(base) || base.effects.length !== 1 || e.kind !== 'b110-land-type' || !e.until || e.add || base.requirements.length !== 1) return null;
    const cap = w => w[0].toUpperCase() + w.slice(1).toLowerCase();
    const { types, ...rest } = e;
    return done([{ ...rest, choiceBind: 'b147cLandType' }], [...base.requirements, { kind: 'choose-text', bind: 'b147cLandType', options: [cap(m[2]), cap(m[3])], label: `Choose one: ${cap(m[2])} or ${cap(m[3])}` }]);
  }

  // --- Disappear
  if (/^Return enchanted creature and this Aura to their owners' hands\.?$/i.test(s)) return done([{ kind: 'b147C-bounce-host-and-self' }]);

  // --- Joven and Chandler (the artifact that was put into the graveyard is the event card; a token never reaches the graveyard)
  if ((m = s.match(new RegExp(`^Put a number of (\\+1/\\+1) counters equal to that artifact's mana value on (?:${esc(sourceName)}|this (?:creature|artifact|permanent)|SELFNAME)\\.?$`, 'i'))))
    return done([{ kind: 'b147C-counters-event-mv', counter: m[1] }]);

  // --- Knowledge Vault
  if (new RegExp(`^Sacrifice (?:this artifact|${esc(sourceName)}|SELFNAME)\\. If you do, discard your hand, then put all cards exiled with (?:this artifact|it|${esc(sourceName)}|SELFNAME) into their owner's hand\\.?$`, 'i').test(s))
    return done([{ kind: 'b147C-vault' }]);

  // --- Cloak and Phaser: "<Flavor> — This spell costs {X} less to cast, where X is the number of differently named lands you control.\n<rest>"
  if (/^[A-Za-z' ]+ — This spell costs \{X\} less to cast, where X is the number of differently named lands you control\.\s*\n/.test(String(text).replace(/\s*\([^()]*\)/g, '').trim())) {
    const rest = compileFn(String(text).trim().replace(/^[^\n]*\n/, ''), { sourceName });
    return ok(rest) ? rest : null;
  }
  return null;
}

/** parseCondition-free conditions (effect.test starts with 'b147C-'); undefined for anything else. */
export function conditionHoldsB147C(game, controllerId, effect, bindings) {
  if (typeof effect.test !== 'string' || !effect.test.startsWith('b147C-')) return undefined;
  if (effect.test === 'b147C-opp-hand-empty') return (game.players || []).some(p => !p.eliminated && p.playerId !== controllerId && !(p.deck?.hand || []).length);
  if (effect.test === 'b147C-same-name') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const seen = new Map();
    for (const c of me?.deck?.battlefield || []) {
      if (c.token || (c.controllerId && c.controllerId !== controllerId)) continue;
      const d = definitionFor(game, c);
      if (!d || /\bLand\b/.test(d.typeLine || '')) continue;
      seen.set(d.name, (seen.get(d.name) || 0) + 1);
    }
    return [...seen.values()].some(n => n >= 2);
  }
  return false;
}

const COST_LANDS = /(?:^|\n)\s*(?:[A-Za-z' ]+ — )?This spell costs \{X\} less to cast, where X is the number of differently named lands you control\.?(?=\n|$)/i;
/** casting.js: how much less this spell costs (Cloak and Phaser): the differently named lands you control. */
export function costLessB147C(game, player, def) {
  if (!game || !player || !COST_LANDS.test(String(def?.oracleText || '').replace(/\s*\([^()]*\)/g, ''))) return 0;
  return new Set((player.deck?.battlefield || []).filter(c => (c.controllerId || player.playerId) === player.playerId && /\bLand\b/.test(definitionFor(game, c)?.typeLine || '')).map(c => definitionFor(game, c)?.name)).size;
}

const typeOf = (game, c) => definitionFor(game, c)?.typeLine || '';

export function applyB147C(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b147C-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);

  if (k === 'b147C-sac-unless-counter') {
    const hit = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    if (!hit || hit.zone !== 'battlefield') return true;
    const has = Number(hit.card.counters?.[effect.counter] || 0) > 0;
    if (bindings[effect.bind] === true && has) { notes.push(...run([{ kind: 'remove-counter', bind: 'sourceId', counter: effect.counter, amount: 1 }])); return true; }
    notes.push(...run([{ kind: 'sacrifice', bind: 'sourceId' }]));
    return true;
  }

  if (k === 'b147C-raid') {
    const top = me?.deck?.remainingLibrary?.[0];
    if (!top) { notes.push('The library is empty.'); bindings.__notDone = true; return true; }
    const name = definitionFor(game, top)?.name || 'A card';
    const creature = /\bCreature\b/.test(typeOf(game, top));
    notes.push(`${name} is revealed.`);
    emit({ type: 'reveal', playerId: controllerId, sourceId: top.instanceId });
    if (!creature) { moveCard(game, top.instanceId, 'graveyard', { onEvent: emit }); notes.push(`${name} is put into the graveyard.`); return true; }
    moveCard(game, top.instanceId, 'battlefield', { controllerId, onEvent: emit });
    bindings.lastMoved = [top.instanceId];
    bindings.b147cRaid = top.instanceId;
    notes.push(...run([{ kind: 'grant-keyword', bind: 'b147cRaid', keyword: 'haste', enabled: true, expires: 'cleanup' },
      { kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'sacrifice-ids', ids: [top.instanceId] }], requirements: [] }]));
    return true;
  }

  if (k === 'b147C-top-library') {
    const id = bindings[effect.bind];
    const hit = id ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'battlefield' || !/\bCreature\b/.test(typeOf(game, hit.card)) || (hit.card.controllerId || hit.player?.playerId) !== controllerId) { notes.push('No creature was put on top of a library.'); return true; }
    const name = definitionFor(game, hit.card)?.name || 'A creature';
    moveCard(game, id, 'library', { position: 'top', onEvent: emit });
    notes.push(`${name} is put on top of its owner's library.`);
    return true;
  }


  if (k === 'b147C-bounce-host-and-self') {
    const aura = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    if (!aura || aura.zone !== 'battlefield') return true;
    const hostId = aura.card.attachedTo, host = hostId ? locateCardInGame(game, hostId) : null;
    if (host && host.zone === 'battlefield') { moveCard(game, hostId, 'hand', { onEvent: emit }); notes.push(`${definitionFor(game, host.card)?.name || 'The creature'} returns to its owner's hand.`); }
    if (locateCardInGame(game, bindings.sourceId)?.zone === 'battlefield') { moveCard(game, bindings.sourceId, 'hand', { onEvent: emit }); notes.push('The Aura returns to its owner\'s hand.'); }
    return true;
  }

  if (k === 'b147C-counters-event-mv') {
    const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    const ev = bindings.eventCard ? locateCardInGame(game, bindings.eventCard) : null;
    if (!src || src.zone !== 'battlefield' || !ev || ev.card.token) return true;
    const d = definitionFor(game, ev.card);
    const n = Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0));
    if (n) notes.push(...run([{ kind: 'counter', bind: 'sourceId', counter: effect.counter, amount: n }]));
    return true;
  }

  if (k === 'b147C-vault') {
    const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    if (!src || src.zone !== 'battlefield') { bindings.__notDone = true; notes.push('It is no longer on the battlefield, so nothing is sacrificed.'); return true; }
    const exiled = exiledWith(game, bindings.sourceId).map(c => c.instanceId);   // read before the sacrifice: it forgets them
    notes.push(...run([{ kind: 'sacrifice', bind: 'sourceId' }]));
    notes.push(...run([{ kind: 'discard-hand', scope: 'you', countBind: 'thatMany' }]));
    for (const id of exiled) { if (locateCardInGame(game, id)?.zone === 'exile') moveCard(game, id, 'hand', { onEvent: emit }); }
    notes.push(`${exiled.length} exiled card${exiled.length === 1 ? '' : 's'} go to their owners' hands.`);
    return true;
  }

  if (k === 'b147C-masumaro') {
    const hit = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    const foe = (game.players || []).find(p => p.playerId === bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') return true;
    const add = (me?.deck?.hand || []).length;
    if (add) notes.push(...run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: add }]));
    const have = Number(locateCardInGame(game, bindings.sourceId)?.card?.counters?.['+1/+1'] || 0);
    const take = Math.min(have, foe ? (foe.deck?.hand || []).length : 0);
    if (take) notes.push(...run([{ kind: 'remove-counter', bind: 'sourceId', counter: '+1/+1', amount: take }]));
    return true;
  }
  return false;
}
