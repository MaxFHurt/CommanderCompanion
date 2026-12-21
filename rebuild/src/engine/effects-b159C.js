// Phase 15 batch 49 (agent C): by-hand cards from the popularity list. All code here; other files have only small hook lines.
//  - Day of the Dragons: "Exile all creatures you control. Then create that many 5/5 red Dragon creature tokens with flying." (the exile links the
//    cards to the source, the token count is the number exiled, tokens included) and "Sacrifice all Dragons you control. Then return the exiled
//    cards to the battlefield under your control." (sacrifice every Dragon you control, then the ordinary linked return).
//  - Hired Giant: "Each other player may search their library for a land card and put that card onto the battlefield. Then each player who searched
//    their library this way shuffles." (their-search for every other player, any land card; a player who declines does not search or shuffle).
//  - Necromancer's Stockpile / Transwarp Hub: small readers in effects-b110.js (discarded Zombie card) and effects-catalog.js ("up to two" cards
//    from among the milled cards).
import { CREATURE_TYPES } from '../data/creature-types.js';
import { definitionFor, locateCardInGame, moveCard, exiledWith } from './effects.js';
import { effectivePower, cardHasKeyword } from './combat.js';
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const isSelf = (w, sourceName) => {
  const x = String(w || '').toLowerCase(), n = String(sourceName || '').toLowerCase();
  if (/^(?:this (?:spell|card)|selfname)$/.test(x)) return true;
  return !!n && (x === n || x === n.split(',')[0].trim() || x === n.split(' // ')[0].trim());
};
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

/** Whole-text reader: returns a compiled result or null. */
export function wholeB159C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // ---- Day of the Dragons: exile all your creatures, then that many tokens ----
  if ((m = s.match(/^exile all creatures you control\. then create that many (.+)$/i))) {
    const ex = compileFn('Exile all creatures you control.', { sourceName }), tk = compileFn(`Create that many ${m[1]}`, { sourceName });
    if (!ok(ex) || !ok(tk) || ex.requirements.length || tk.requirements.length || ex.effects.length !== 1 || ex.effects[0].kind !== 'zone-each' || ex.effects[0].to !== 'exile') return null;
    if (tk.effects.length !== 1 || tk.effects[0].kind !== 'create-token' || tk.effects[0].amount?.bind !== 'thatMany') return null;
    return done([ex.effects[0], { ...tk.effects[0], amount: { kind: 'binding', bind: 'movedThisWay' } }]);   // zone-each counts the cards it moved in bindings.movedThisWay
  }
  // ---- Day of the Dragons: sacrifice every Dragon, then return the exiled cards ----
  if ((m = s.match(/^sacrifice all ([a-z]+)s you control\. then return the exiled cards to the battlefield under your control\.?$/i))) {
    m[1] = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
    if (!CREATURE_TYPES.includes(m[1])) return null;
    const back = compileFn('Return the exiled cards to the battlefield under your control.', { sourceName });
    if (!ok(back) || back.requirements.length || back.effects.length !== 1 || back.effects[0].kind !== 'linked-move' || back.effects[0].select !== 'all' || back.effects[0].owner) return null;
    return done([{ kind: 'zone-each', scope: 'you', filter: `creature|anysub:${m[1]}`, to: 'graveyard', sacrifice: true }, back.effects[0]]);
  }
  // ---- Hired Giant ----
  if (/^each (?:other player|opponent) may search their library for a land card and put (?:that card|it) onto the battlefield\. then each player who searched their library this way shuffles\.?$/i.test(s))
    return done([{ kind: 'their-search', each: true, others: true, filter: 'land', tapped: false, optional: true, b159Cdecline: true }]);
  // ---- Dulcet Sirens: "Target creature attacks target opponent this turn if able." (the Encore-style must-attack with a named player) ----
  if (/^target creature attacks target opponent this turn if able\.?$/i.test(s))
    return done([{ kind: 'b159C-must-attack-player', bind: 'target0', playerBind: 'player0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }, { kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }]);
  // ---- Knight Rampager: "Choose an opponent at random. This creature attacks that player this combat if able." ----
  if (/^choose an opponent at random\. (?:this creature|it) attacks that player this combat if able\.?$/i.test(s)) return done([{ kind: 'b159C-must-attack-random' }]);
  // ---- Knight Rampager: "it deals 4 damage to target opponent chosen at random" is a random pick, not a target the player chooses ----
  if ((m = s.match(/^(?:it|this creature|this permanent|selfname|([^.,]+?)) deals (\d+) damage to target opponent chosen at random\.?$/i)) && (!m[1] || isSelf(m[1], sourceName)))
    return done([{ kind: 'b159C-random-opponent-damage', amount: Number(m[2]), sourceName }]);
  // ---- Speed, Young Avenger: "you may pay {1}. When you do, target creature with haste can't be blocked this turn except by creatures with haste." ----
  if ((m = s.match(/^(?:you may )?pay (\{[^}]+\})\. (?:when|if) you do, target creature with haste can'?t be blocked this turn except by creatures with haste\.?$/i)))
    return done([{ kind: 'may-pay', cost: m[1], lifeCost: 0, skip: 1 }, { kind: 'combat-restriction', bind: 'target0', restriction: 'cant-be-blocked-except-haste', expires: 'cleanup' }], [{ kind: 'target', bind: 'target0', scope: 'target creature with haste', label: 'target creature with haste' }]);
  // ---- Pinnacle Starcage ----
  if ((m = s.match(/^exile all artifacts and creatures with mana value (\w+) or less until this (?:artifact|permanent|enchantment|creature) leaves the battlefield\.?$/i)) && (NUM[m[1].toLowerCase()] ?? (/^\d+$/.test(m[1]) ? Number(m[1]) : null)) != null)
    return done([{ kind: 'b159C-exile-all-until', max: NUM[m[1].toLowerCase()] ?? Number(m[1]) }]);
  if (/^put each card exiled with this (?:artifact|permanent) into its owner'?s graveyard, then create a 2\/2 colorless Robot artifact creature token for each card put into a graveyard this way\. sacrifice this (?:artifact|permanent)\.?$/i.test(s))
    return done([{ kind: 'b159C-starcage-sweep' }]);
  // ---- The Kingpin of Crime: "You may pay 2 life. If you do, until end of turn, creatures you control with toughness greater than their power assign combat damage equal to their toughness rather than their power." ----
  if ((m = s.match(/^you may pay (\d+) life\. if you do, until end of turn, creatures you control with toughness greater than their power assign combat damage equal to their toughness rather than their power\.?$/i)))
    return done([{ kind: 'may-pay', cost: '', lifeCost: Number(m[1]), skip: 1 }, { kind: 'b159C-by-toughness-turn' }]);
  // ---- Furystoke Giant: "Other creatures you control gain "{T}: This creature deals 2 damage to any target" until end of turn." (the creatures-you-control reading without the source) ----
  if ((m = s.match(/^other creatures you control (gain "[^"]+"(?: and "[^"]+")*) until end of turn\.?$/i))) {
    const r = compileFn(`Creatures you control ${m[1]} until end of turn.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'grant-text-each' || r.effects[0].filter !== 'creature') return null;
    return done([{ ...r.effects[0], exceptSource: true }]);
  }
  // ---- Chromium, the Mutable: "Until end of turn, Chromium becomes a Human with base power and toughness 1/1, loses all abilities, and gains hexproof. It can't be blocked this turn." (the b143B reading, with the card named) ----
  if ((m = s.match(/^until end of turn, ([^.,]+?) becomes (an? [^.]+?)\. it can'?t be blocked this turn\.?$/i)) && isSelf(m[1], sourceName) && !/^this (?:creature|permanent)$/i.test(m[1])) {
    const a = compileFn(`Until end of turn, this creature becomes ${m[2]}.`, { sourceName }), b = compileFn("This creature can't be blocked this turn.", { sourceName });
    if (!ok(a) || !ok(b) || a.requirements.length || b.requirements.length || a.effects.length !== 1 || a.effects[0].kind !== 'b143B-becomes' || a.effects[0].bind !== 'sourceId' || b.effects.length !== 1 || b.effects[0].restriction !== 'cant-be-blocked' || b.effects[0].bind !== 'sourceId') return null;
    return done([a.effects[0], b.effects[0]]);
  }
  // ---- Kaust, Eyes of the Glade: "Turn target face-down attacking creature you control face up." (b157B-turn-face-up does nothing to a face-up target; the target menu does not filter "face-down") ----
  if (/^turn target face-down attacking creature you control face up\.?$/i.test(s))
    return done([{ kind: 'b157B-turn-face-up', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target attacking creature you control', label: 'target face-down attacking creature you control' }]);
  // ---- Sita Varma, Masked Racer: "Put X +1/+1 counters on Sita Varma. Then you may have the base power and toughness of each other creature you control become equal to Sita Varma's power until end of turn." ----
  if ((m = s.match(/^(put x \+1\/\+1 counters on [^.]+?)\. then you may have the base power and toughness of each other creature you control become equal to ([^.]+?)'s power until end of turn\.?$/i)) && isSelf(m[2], sourceName)) {
    const first = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(first) || first.effects.length !== 1 || first.effects[0].kind !== 'counter' || first.effects[0].bind !== 'sourceId') return null;
    const bind = 'mayBasePtB159C';
    return done([first.effects[0], { kind: 'condition', test: 'chosen', bind, skip: 1 }, { kind: 'b159C-base-pt-source-power' }], [...first.requirements, { kind: 'yes-no', bind, label: "Set the base power and toughness of each other creature you control to this creature's power until end of turn?" }]);
  }
  // ---- Melira, the Living Cure: "Choose another target creature or artifact. When it's put into a graveyard this turn, return that card to the battlefield under its owner's control." ----
  if (/^choose another target creature or artifact\. when it'?s put into a graveyard this turn, return that card to the battlefield under its owner'?s control\.?$/i.test(s))
    return done([{ kind: 'b128C-watch', ev: 'b159C-graveyard', bind: 'target0', effects: [{ kind: 'return-ids', fromBind: '__recent', yours: false, tapped: false }] }], [{ kind: 'target', bind: 'target0', scope: 'target creature or artifact', label: 'target creature or artifact', notSource: true }]);
  // ---- Mega Flare: one chosen creature per opponent, each takes the greatest power among your creatures ----
  if ((m = s.match(/^(.*?)\s*for each opponent, choose up to one target creature that player controls\. ([^.]+?) deals damage equal to the greatest power among creatures you control to each of the chosen creatures\.?$/i)) && isSelf(m[2], sourceName)) {
    let lead = [];
    if (m[1].trim()) {   // "If this spell was kicked, create a 6/6 red Dragon …" arrives as its own sentence ahead of the damage (castText keeps it only when kicked)
      const r = compileFn(m[1].trim(), { sourceName });
      if (!ok(r) || r.requirements.length || r.effects.some(e => e.kind !== 'create-token')) return null;
      lead = r.effects;
    }
    return done([...lead, { kind: 'b159C-damage-greatest-power', bind: 'perOpponentB159C', sourceName }], [{ kind: 'per-opponent-up-to-one', bind: 'perOpponentB159C', filter: 'creature', label: 'Up to one creature for each opponent' }]);
  }
  return null;
}

/** effects-b128C.js fits(): the watcher "When it's put into a graveyard this turn" (Melira) sees its permanent go from the battlefield to a graveyard (any card type). undefined = not mine. */
export function fitsB159C(w, ev) {
  if (w?.ev !== 'b159C-graveyard') return undefined;
  return ev?.type === 'zone-change' && ev.from === 'battlefield' && ev.to === 'graveyard' && !!w.cardId && ev.sourceId === w.cardId;
}

/** Applies a b159C-* effect. Returns true if handled. */
export function applyB159C(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b159C-')) return false;
  if (k === 'b159C-damage-greatest-power') {
    // The amount is worked out once, as the spell resolves: the greatest power among creatures you control right now.
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const mine = (me?.deck?.battlefield || []).filter(c => /\bCreature\b/.test(definitionFor(game, c)?.typeLine || ''));
    const amount = Math.max(0, ...mine.map(c => Number(effectivePower(c, definitionFor(game, c), game) || 0)));
    const raw = bindings[effect.bind], ids = (raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.values(raw) : [].concat(raw || [])).filter(id => id && id !== 'none');
    let n = 0;
    for (const id of ids) {
      const h = locateCardInGame(game, id);
      if (!h || h.zone !== 'battlefield') continue;
      const d = definitionFor(game, h.card);
      if (cardHasKeyword(h.card, d, 'hexproof', game) || cardHasKeyword(h.card, d, 'shroud', game)) { notes.push(`${d?.name || 'That creature'} can't be targeted.`); continue; }
      if (amount <= 0) continue;
      bindings.__b159Cvictim = id;
      run([{ kind: 'damage', amount, bind: '__b159Cvictim', sourceName: effect.sourceName }]);
      n++;
    }
    notes.push(n ? `${effect.sourceName || 'The spell'} deals ${amount} damage to ${n} chosen creature${n === 1 ? '' : 's'}.` : 'No chosen creature takes damage.');
    return true;
  }
  if (k === 'b159C-exile-all-until') {
    // Every artifact and creature (any player's, tokens too) with low mana value, except this permanent; they come back when it leaves (triggers.js, untilLeavesExile).
    const src = locateCardInGame(game, bindings.sourceId);
    const ids = (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => {
      const d = definitionFor(game, c);
      return c.instanceId !== bindings.sourceId && /\b(?:Artifact|Creature)\b/.test(String(d?.typeLine || '').split('—')[0]) && Number(d?.manaValue ?? d?.cmc ?? 0) <= effect.max;
    }).map(c => c.instanceId));
    for (const id of ids) {
      moveCard(game, id, 'exile', { onEvent: emitFx });
      if (src && src.zone === 'battlefield') src.card.untilLeavesExile = [...(src.card.untilLeavesExile || []), id];
    }
    notes.push(`${ids.length} permanent${ids.length === 1 ? ' is' : 's are'} exiled until this leaves the battlefield.`);
    return true;
  }
  if (k === 'b159C-starcage-sweep') {
    // The cards still exiled with this permanent go to their owners' graveyards; one Robot for each card that really went there; then it is sacrificed.
    const cards = exiledWith(game, bindings.sourceId).map(c => c.instanceId);
    let n = 0;
    for (const id of cards) {
      const before = locateCardInGame(game, id);
      if (!before || before.zone !== 'exile') continue;
      moveCard(game, id, 'graveyard', { onEvent: emitFx });
      if (locateCardInGame(game, id)?.zone === 'graveyard') n++;
    }
    notes.push(`${n} exiled card${n === 1 ? '' : 's'} put into graveyards.`);
    if (n) run([{ kind: 'create-token', amount: n, power: 2, toughness: 2, name: 'Robot', typeLine: 'Token Artifact Creature — Robot', keywords: [], colors: [] }]);
    run([{ kind: 'sacrifice', bind: 'sourceId' }]);
    return true;
  }
  if (k === 'b159C-by-toughness-turn') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    if (me) { me.byToughnessTurnB159C = game.turnNumber; notes.push('Until end of turn, your creatures with toughness greater than their power assign combat damage equal to their toughness.'); }
    return true;
  }
  if (k === 'b159C-base-pt-source-power') {
    // "each other creature you control": base power and toughness both become the source's power as it is now (counters already put on it).
    const src = locateCardInGame(game, bindings.sourceId);
    if (!src || src.zone !== 'battlefield') { notes.push('The source is gone, so nothing changes.'); return true; }
    const power = Math.max(0, Number(effectivePower(src.card, definitionFor(game, src.card), game) || 0));
    let n = 0;
    for (const p of game.players || []) {
      if (p.eliminated) continue;
      for (const card of p.deck?.battlefield || []) {
        if (card.instanceId === bindings.sourceId || (card.controllerId || p.playerId) !== controllerId || !/\bCreature\b/.test(String(definitionFor(game, card)?.typeLine || ''))) continue;
        card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, power, toughness: power, expires: 'cleanup' }];
        n++;
      }
    }
    notes.push(`${n} other creature${n === 1 ? ' has' : 's have'} base power and toughness ${power}/${power} until end of turn.`);
    return true;
  }
  if (k === 'b159C-must-attack-player' || k === 'b159C-must-attack-random') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    let pid, cid;
    if (k === 'b159C-must-attack-random') {
      cid = bindings.sourceId;
      const opps = (game.players || []).filter(p => p.playerId !== controllerId && !p.eliminated);
      if (!opps.length) return true;
      const o = opps[Math.floor(Math.random() * opps.length)];
      pid = o.playerId;
      notes.push(`${o.displayName} is chosen at random.`);
    } else { cid = bindings[effect.bind]; pid = bindings[effect.playerBind]; }
    const hit = cid && locateCardInGame(game, cid), tp = (game.players || []).find(p => p.playerId === pid);
    if (!hit || hit.zone !== 'battlefield' || !/\bCreature\b/.test(definitionFor(game, hit.card)?.typeLine || '') || !tp || tp.eliminated) { notes.push('That creature or player is no longer legal.'); return true; }
    if ((hit.card.controllerId || hit.player?.playerId) === pid) { notes.push('It cannot attack its own controller, so nothing is required.'); return true; }
    // Encore-style restriction (rules.js / legal.js read playerId): it must attack that player this turn if able.
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'must-attack', playerId: pid, expires: 'cleanup' }];
    notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} attacks ${tp.displayName} this turn if able.`);
    return true;
  }
  if (k === 'b159C-random-opponent-damage') {
    const opps = (game.players || []).filter(p => p.playerId !== controllerId && !p.eliminated);
    if (!opps.length) return true;
    const o = opps[Math.floor(Math.random() * opps.length)];
    notes.push(`${o.displayName} is chosen at random.`);
    bindings.__b159Cvictim = o.playerId;
    run([{ kind: 'damage', amount: effect.amount, bind: '__b159Cvictim', sourceName: effect.sourceName }]);
    return true;
  }
  return false;
}

// ---- Kaust, Eyes of the Glade: "Whenever a creature you control that was turned face up this turn deals combat damage to a player, draw a card." ----
export const WORDING_B159C = /^Whenever a creature you control that was turned face up this turn deals combat damage to a player$/i;
export const PROBE_EVENTS_B159C = ['combat-damage-player'];
export const PROBE_VARIANTS_B159C = [{ cardFlags: { faceUpTurnB159C: 3 } }];   // triggers.js probeTrigger runs in turn 3
/** triggers.js queueTriggers: remember on the card the turn it was turned face up. */
export function noteB159C(game, event) {
  if (event?.type !== 'turned-face-up' || !event.sourceId) return;
  for (const p of game?.players || []) { const c = (p.deck?.battlefield || []).find(x => x.instanceId === event.sourceId); if (c) c.faceUpTurnB159C = game.turnNumber; }
}
/** triggers.js triggerMatches: true / false for this wording, undefined for any other. */
export function b159cTriggerMatch(game, row, t, event) {
  if (!WORDING_B159C.test(String(t || '').trim())) return undefined;
  if (event?.type !== 'combat-damage-player' || event.controllerId !== row.player?.playerId || !(Number(event.amount ?? 1) > 0)) return false;
  for (const p of game?.players || []) { const c = (p.deck?.battlefield || []).find(x => x.instanceId === event.sourceId); if (c) return c.faceUpTurnB159C === game.turnNumber && (c.controllerId || p.playerId) === row.player.playerId; }
  return false;
}
