// Phase 15 batch 44 (agent B): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Matter Reshaper (dies): "Reveal the top card of your library. You may put that card onto the battlefield if it's a permanent card with mana value 3 or less. Otherwise, put that card into your hand."
//  - Mirko, Obsessive Theorist: "return target creature card with power less than Mirko's from your graveyard …" (the short name stands for its power)
//  - Dáin Ironfoot: "Create a colorless Equipment artifact token named Axe with "…" and equip {2}. When you do, attach it to target creature you control." (the NEW token is attached)
//  - Diviner of Mist: "You may cast an instant or sorcery spell from your graveyard with mana value 4 or less without paying its mana cost." (word order)
//  - Demonic Covenant: "Create a 5/5 … Demon …, then mill two cards. If two cards that share all their card types were milled this way, sacrifice this enchantment."
//  - Rampaging Aetherhood / Localized Destruction: "You get {E} …. Then you may pay one or more {E}. If you do, …" (the player says how many {E} to pay)
//  - Venerable Warsinger / Astelli Reclaimer: "return target … card with mana value X or less from your graveyard …, where X is the damage dealt / the mana spent to cast it"
//  - Gonti, Canny Acquisitor (casting.js): "Spells you cast but don't own cost {1} less to cast."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => { const x = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'"); return x.charAt(0).toUpperCase() + x.slice(1); };
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const PERMANENT = /\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/;
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const SUPERTYPES = new Set(['Legendary', 'Basic', 'Snow', 'World', 'Ongoing', 'Elite', 'Host']);
const cardTypesOf = typeLine => new Set(String(typeLine || '').split('—')[0].split(/\s+/).filter(w => w && !SUPERTYPES.has(w)));

/** Whole-text reader: returns a compiled result or null. */
export function wholeB154B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // Volcanic Salvo: the cost line changes what the spell costs (casting.js); the rest of the spell is read on its own.
  if (/^this spell costs \{X\} less to cast, where X is the total power of creatures you control\.?\s*\n\s*\S/i.test(String(text).replace(/\s*\([^()]*\)/g, '').trim())) {
    const r = compileFn(String(text).trim().replace(/^[^\n]*\n/, ''), { sourceName });
    return ok(r) ? r : null;
  }
  const SELF = String(sourceName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // --- Matter Reshaper: reveal; a cheap permanent may enter (declining or anything else: into your hand)
  if ((m = s.match(/^Reveal the top card of your library\. You may put that card onto the battlefield if it'?s a permanent card with mana value (\d+) or less\. Otherwise, put that card into your hand\.?$/i))) {
    return done([{ kind: 'b154B-reveal-put', maxMv: Number(m[1]), bind: 'b154Bmay' }],
      [{ kind: 'yes-no', bind: 'b154Bmay', label: `Put the revealed card onto the battlefield if it is a permanent card with mana value ${m[1]} or less? (otherwise it goes to your hand)` }]);
  }

  // --- Mirko: "power less than Mirko's" (the card's own current power, written with its short name)
  if ((m = s.match(/^((?:You may )?return target creature card with power less than )([A-Z][\w'-]*(?:,? [A-Z][\w'-]*)*)'s( from your graveyard to the battlefield with a finality counter on it\.?)$/)) && String(sourceName).startsWith(m[2].split(/[ ,]/)[0])) {
    const r = compileFn(`${m[1]}${m[2]}'s power${m[3]}`, { sourceName });
    const g = (r?.requirements || []).find(q => q.kind === 'graveyard-target');
    if (!ok(r) || !g || !/power less than [a-z' ,-]*'s power/.test(g.scope || '') || !r.effects.some(e => e.kind === 'return-from-graveyard') || !r.effects.some(e => e.kind === 'counter' && e.counter === 'finality')) return null;
    return done(r.effects, r.requirements);
  }

  // --- Dáin Ironfoot: the Equipment token just created is the thing attached
  if ((m = s.match(/^(Create a colorless Equipment artifact token named [A-Z][A-Za-z' ]+? with "[^"]+" and equip \{[^}]+\}(?:\{[^}]+\})*)\. When you do, attach it to target (creature you control)\.?$/i))) {
    const t = compileFn(`${m[1]}.`, { sourceName });
    const a = compileFn(`Attach it to target ${m[2]}.`, { sourceName });
    const te = t?.effects?.[0], ae = a?.effects?.[0];
    if (!ok(t) || t.effects.length !== 1 || te.kind !== 'create-token' || !/Equipment/.test(te.typeLine || '') || !ok(a) || a.effects.length !== 1 || ae.kind !== 'attach' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || a.requirements[0].bind !== ae.creatureBind) return null;
    return done([te, { kind: 'b154B-attach-new-token', creatureBind: ae.creatureBind }], a.requirements);
  }

  // --- Diviner of Mist: "an instant or sorcery spell from your graveyard with mana value 4 or less" is read in the order the older reader knows
  if ((m = s.match(/^(.*?)(\b(?:an? )?[a-z ]+? spell) from your graveyard (with mana value \d+ or less)( without paying its mana cost.*)$/i)) && /^(?:mill [a-z0-9]+ cards?\. )?you may cast /i.test(s)) {
    const r = compileFn(`${m[1]}${m[2]} ${m[3]} from your graveyard${m[4]}`, { sourceName });
    if (!ok(r) || !r.effects.some(e => e.kind === 'cast-from-graveyard' && e.free && e.exileInstead) || !/If that spell would be put into your graveyard, exile it instead/i.test(s)) return null;
    return done(r.effects, r.requirements);
  }

  // --- Demonic Covenant: mill two; two cards with the very same card types milled -> sacrifice it
  if ((m = s.match(new RegExp(`^(Create (?:a|an) [^.]*?\\btokens?\\b[^.]*?), then mill two cards\\. If two cards that share all their card types were milled this way, sacrifice (?:this [a-z]+|${SELF})\\.?$`, 'i')))) {
    const t = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(t) || t.effects.length !== 1 || t.effects[0].kind !== 'create-token' || t.requirements.length) return null;
    return done([t.effects[0], { kind: 'b154B-mill-share-sac', amount: 2 }]);
  }

  // --- Rampaging Aetherhood: energy equal to its power, then pay some of it for counters on it
  if ((m = s.match(new RegExp(`^You get an amount of \\{E\\} equal to (?:this [a-z]+|${SELF})'?s power\\. Then you may pay one or more \\{E\\}\\. If you do, put that many \\+1/\\+1 counters on (?:this [a-z]+|${SELF})\\.?$`, 'i')))) {
    return done([{ kind: 'b154B-energy-power-counters', bind: 'b154Bpay' }], [{ kind: 'number', bind: 'b154Bpay', label: 'How many {E} do you pay? (0 = none; you get {E} equal to its power first)', min: 0, max: 99 }]);
  }

  // --- Localized Destruction: energy, then pay any for indestructible on the creatures with exactly that power (and the sweep follows)
  if ((m = s.match(/^You get ((?:\{E\})+), then you may pay one or more \{E\}\. If you do, each creature you control with power equal to the amount of \{E\} paid this way gains indestructible until end of turn\.( Destroy all creatures\.)?$/i))) {
    const sweep = m[2] ? compileFn('Destroy all creatures.', { sourceName }) : null;
    if (m[2] && (!ok(sweep) || sweep.requirements.length)) return null;
    return done([{ kind: 'b154B-energy-power-indestructible', gain: m[1].length / 3, bind: 'b154Bpay' }, ...(sweep ? sweep.effects : [])],
      [{ kind: 'number', bind: 'b154Bpay', label: `How many {E} do you pay? (0 = none; you get ${m[1].length / 3} {E} first)`, min: 0, max: 99 }]);
  }

  // --- Venerable Warsinger: the mana value limit is the damage this creature just dealt (counted as the target is chosen)
  if ((m = s.match(/^((?:You may )?return target creature card with mana value X or less from your graveyard to the battlefield), where X is the amount of damage this creature dealt to that player\.?$/i))) {
    return xLimit(compileFn, sourceName, m[1], { kind: 'binding', bind: 'eventAmount' }, 'the damage dealt');
  }

  // --- Astelli Reclaimer: the mana value limit is the mana spent to cast it
  if ((m = s.match(/^(Return target noncreature, nonland permanent card with mana value X or less from your graveyard to the battlefield), where X is the amount of mana spent to cast this creature\.?$/i))) {
    return xLimit(compileFn, sourceName, m[1], { kind: 'b101-mana-spent' }, 'the mana spent to cast it');
  }

  // --- Tellah, Great Sage: Hero token; draw at four mana spent; at eight, sacrifice it and it deals the mana spent to each opponent
  if ((m = s.match(/^(Create a 1\/1 colorless Hero creature token)\. If (\w+) or more mana was spent to cast that spell, draw two cards\. If (\w+) or more mana was spent to cast that spell, sacrifice (?:this creature|SELFNAME|[A-Z][\w'-]*) and it deals that much damage to each opponent\.?$/i)) && NUM[m[2].toLowerCase()] && NUM[m[3].toLowerCase()]) {
    const t = compileFn(`${m[1]}.`, { sourceName });
    const d = compileFn(`If ${m[2]} or more mana was spent to cast that spell, draw two cards.`, { sourceName });
    const c = d?.effects?.[0];
    if (!ok(t) || t.effects.length !== 1 || t.effects[0].kind !== 'create-token' || !ok(d) || d.effects.length !== 2 || c.kind !== 'condition' || c.test !== 'b113-mana-spent' || c.which !== 'event' || d.effects[1].kind !== 'draw') return null;
    return done([t.effects[0], c, d.effects[1], { ...c, min: NUM[m[3].toLowerCase()], skip: 2 }, { kind: 'sacrifice', bind: 'sourceId' },
      { kind: 'damage-each', amount: { kind: 'binding', bind: 'eventManaSpent' }, creatures: null, players: 'opponents', sourceName }]);
  }

  // --- Yuna's Whistle: reveal until a creature card (to hand, rest on the bottom at random); +1/+1 counters equal to its mana value on a creature you control
  if (/^Reveal cards from the top of your library until you reveal a creature card\. Put that card into your hand and the rest on the bottom of your library in a random order\. When you reveal a creature card this way, put X \+1\/\+1 counters on target creature you control, where X is the mana value of that card\.?$/i.test(s)) {
    const r = compileFn('Reveal cards from the top of your library until you reveal a creature card. Put that card into your hand and the rest on the bottom of your library in a random order.', { sourceName });
    const c = compileFn('Put a +1/+1 counter on up to one target creature you control.', { sourceName });
    const ce = c?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'reveal-until' || r.effects[0].filter !== 'creature' || r.effects[0].dest?.to !== 'hand' || r.effects[0].rest !== 'bottom' || r.requirements.length
      || !ok(c) || c.effects.length !== 1 || ce.kind !== 'counter' || !ce.optional || c.requirements.length !== 1 || c.requirements[0].bind !== ce.bind) return null;
    return done([r.effects[0], { kind: 'b154B-counters-by-revealed-mv', bind: ce.bind }], c.requirements);
  }

  // --- Winding Way: choose creature or land; of the top four, those cards go to hand and the rest to the graveyard
  if (/^Choose creature or land\. Reveal the top four cards of your library\. Put all cards of the chosen type revealed this way into your hand and the rest into your graveyard\.?$/i.test(s)) {
    return done([{ kind: 'b154B-sort-top', amount: 4, bind: 'b154Btype' }], [{ kind: 'choose-text', bind: 'b154Btype', options: ['Creature', 'Land'], label: 'Choose creature or land' }]);
  }

  // --- Zimone's Hypothesis: a counter on a creature (may), then bounce every creature whose power is odd (or even; zero is even)
  if (/^You may put a \+1\/\+1 counter on a creature\. Then choose odd or even\. Return each creature with power of the chosen quality to its owner'?s hand\.?$/i.test(s)) {
    return done([{ kind: 'b154B-odd-even-bounce', pick: 'b154Bpick', bind: 'b154Bparity' }],
      [{ kind: 'choose-permanent', bind: 'b154Bpick', scope: 'creature', label: 'a creature to put a +1/+1 counter on (or none)', optional: true },
        { kind: 'choose-text', bind: 'b154Bparity', options: ['Odd', 'Even'], label: 'Choose odd or even (zero is even): each creature with power of that quality returns to its owner\'s hand' }]);
  }

  // --- Ran and Shaw: "if you cast them and there are three or more … cards in your graveyard, create a token that's a copy of Ran and Shaw, except it's not legendary"
  if ((m = s.match(/^If you cast them and (there are [^,]+? in your graveyard, create a token that'?s a copy of [^,]+, except it'?s not legendary)\.?$/i)) && / and /.test(sourceName)) {
    const r = compileFn(`If you cast it and ${m[1]}.`, { sourceName });
    const c = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 2 || c.kind !== 'condition' || c.test !== 'b114-and' || !(c.parts || []).some(q => q.test === 'source-cast') || !(c.parts || []).some(q => q.test === 'b113-gy-desc') || r.effects[1].kind !== 'copy-of' || r.effects[1].bind !== 'sourceId' || !r.effects[1].nonlegendary) return null;
    return done(r.effects, r.requirements);
  }
  return null;
}

/** "<return target … with mana value X or less from your graveyard to the battlefield>" with X counted as the target is chosen. */
function xLimit(compileFn, sourceName, base, expr, what) {
  const r = compileFn(`${base}.`, { sourceName });
  const g = (r?.requirements || [])[r?.requirements?.length - 1];
  if (!ok(r) || !g || g.kind !== 'graveyard-target' || !/mana value x or less/i.test(g.scope || '') || !r.effects.some(e => e.kind === 'return-from-graveyard' && e.to === 'battlefield')) return null;
  g.xExpr = expr; g.label = `${g.label} (X: ${what})`;
  return done([{ kind: 'set-x', amount: expr }, ...r.effects], r.requirements);
}

// ---- cost line: "This spell costs {X} less to cast, where X is the total power of creatures you control." (Volcanic Salvo; casting.js applies it) ----
const COST_POWER = /(?:^|\n)\s*This spell costs \{X\} less to cast, where X is the total power of creatures you control\.?(?=\n|$)/i;
export function costLessB154B(game, player, def) {
  if (!COST_POWER.test(String(def?.oracleText || '').replace(/\s*\([^()]*\)/g, '')) || !game || !player) return 0;
  let n = 0;
  for (const c of player.deck?.battlefield || []) {
    const d = definitionFor(game, c);
    if (/\bCreature\b/.test(d?.typeLine || '') && (c.controllerId || player.playerId) === player.playerId) n += Math.max(0, Number(effectivePower(c, d, game)) || 0);
  }
  return n;
}

const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);

/** Effects. Returns true when handled. */
export function applyB154B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b154B-')) return false;
  const me = playerOf(game, controllerId);

  if (k === 'b154B-reveal-put') {
    const top = me?.deck?.remainingLibrary?.[0];
    if (!top) { notes.push('The library is empty: nothing to reveal.'); bindings.__notDone = true; return true; }
    const d = definitionFor(game, top), name = d?.name || 'a card', mv = Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0));
    notes.push(`${me.displayName} reveals ${name}.`);
    if (PERMANENT.test(d?.typeLine || '') && mv <= effect.maxMv && bindings[effect.bind]) { moveCard(game, top.instanceId, 'battlefield', { controllerId, onEvent: emit }); notes.push(`${name} enters the battlefield.`); }
    else { moveCard(game, top.instanceId, 'hand', { onEvent: emit }); notes.push(`${name} goes to ${me.displayName}'s hand.`); }
    return true;
  }


  if (k === 'b154B-counters-by-revealed-mv') {
    const id = [].concat(bindings.lastMoved || [])[0], hit = id && locateCardInGame(game, id);
    if (!hit) { notes.push('No creature card was revealed: no counters.'); return true; }
    const d = definitionFor(game, hit.card), mv = Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0));
    const tid = [].concat(bindings[effect.bind] || [])[0], target = tid && locateCardInGame(game, tid);
    if (!target || target.zone !== 'battlefield') { notes.push('No creature was chosen: no counters.'); return true; }
    notes.push(`${d?.name || 'The creature card'} has mana value ${mv}.`);
    if (mv > 0) applyFx([{ kind: 'counter', bind: effect.bind, counter: '+1/+1', amount: mv }]);
    return true;
  }


  if (k === 'b154B-sort-top') {
    const chosen = String(bindings[effect.bind] || '').toLowerCase();
    if (!me || !/^(?:creature|land)$/.test(chosen)) { notes.push('No type was chosen.'); return true; }
    const cards = (me.deck?.remainingLibrary || []).slice(0, effect.amount);
    const rx = chosen === 'creature' ? /\bCreature\b/ : /\bLand\b/;
    let hand = 0, yard = 0;
    for (const c of cards) {
      const d = definitionFor(game, c);
      if (rx.test(d?.typeLine || '')) { moveCard(game, c.instanceId, 'hand', { onEvent: emit }); hand++; } else { moveCard(game, c.instanceId, 'graveyard', { onEvent: emit }); yard++; }
    }
    notes.push(`${me.displayName} reveals ${cards.length} card${cards.length === 1 ? '' : 's'}: ${hand} ${chosen} card${hand === 1 ? '' : 's'} go to hand, ${yard} to the graveyard.`);
    return true;
  }

  if (k === 'b154B-odd-even-bounce') {
    const pid = bindings[effect.pick], hit = pid && locateCardInGame(game, pid);
    if (hit && hit.zone === 'battlefield' && /\bCreature\b/.test(definitionFor(game, hit.card)?.typeLine || '')) applyFx([{ kind: 'counter', bind: effect.pick, counter: '+1/+1', amount: 1 }]);
    const parity = String(bindings[effect.bind] || '').toLowerCase();
    if (parity !== 'odd' && parity !== 'even') { notes.push('Neither odd nor even was chosen.'); return true; }
    const ids = [];
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      const d = definitionFor(game, c);
      if (!/\bCreature\b/.test(d?.typeLine || '')) continue;
      const pw = Math.floor(Number(effectivePower(c, d, game)) || 0);
      if ((Math.abs(pw) % 2 === 1) === (parity === 'odd')) ids.push(c.instanceId);
    }
    for (const id of ids) { const h = locateCardInGame(game, id); if (h && h.zone === 'battlefield') moveCard(game, id, 'hand', { onEvent: emit }); }
    notes.push(`${ids.length} creature${ids.length === 1 ? '' : 's'} with ${parity} power return${ids.length === 1 ? 's' : ''} to ${ids.length === 1 ? 'its' : 'their'} owner${ids.length === 1 ? "'s" : "s'"} hand.`);
    return true;
  }

  if (k === 'b154B-attach-new-token') {
    const id = [].concat(bindings.lastCreated || []).pop(), host = bindings[effect.creatureBind];
    if (!id || !host || !locateCardInGame(game, id) || locateCardInGame(game, id).zone !== 'battlefield') { notes.push('There is nothing to attach.'); return true; }
    if (locateCardInGame(game, host)?.zone !== 'battlefield') { notes.push('The creature is no longer there: the Equipment stays unattached.'); return true; }
    bindings.__b154Beq = id;
    applyFx([{ kind: 'attach', equipmentBind: '__b154Beq', creatureBind: effect.creatureBind }]);
    return true;
  }

  if (k === 'b154B-mill-share-sac') {
    const before = (me?.deck?.remainingLibrary || []).slice(0, effect.amount || 2).map(c => c.instanceId);
    applyFx([{ kind: 'mill', scope: 'you', amount: effect.amount || 2 }]);
    const milled = before.filter(id => locateCardInGame(game, id)?.zone === 'graveyard');
    if (milled.length !== 2) { notes.push('Fewer than two cards were milled: nothing is sacrificed.'); return true; }
    const [a, b] = milled.map(id => cardTypesOf(definitionFor(game, locateCardInGame(game, id).card)?.typeLine));
    const same = a.size > 0 && a.size === b.size && [...a].every(t => b.has(t));
    notes.push(same ? 'The two milled cards share all their card types.' : 'The two milled cards do not share all their card types.');
    if (same) applyFx([{ kind: 'sacrifice', bind: 'sourceId' }]);
    return true;
  }

  if (k === 'b154B-energy-power-counters') {
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    if (!me || !src || src.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield.'); return true; }
    const gain = Math.max(0, Number(effectivePower(src.card, definitionFor(game, src.card), game) || 0));
    me.counters = me.counters || {};
    me.counters.energy = Number(me.counters.energy || 0) + gain;
    notes.push(`${me.displayName} gets ${gain} {E}.`);
    const pay = Math.min(Math.max(0, Math.floor(Number(bindings[effect.bind]) || 0)), Number(me.counters.energy));
    if (pay < 1) { notes.push('No {E} is paid.'); bindings.__notDone = true; return true; }
    me.counters.energy -= pay;
    notes.push(`${me.displayName} pays ${pay} {E}.`);
    bindings.__notDone = false;
    applyFx([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: pay }]);
    return true;
  }

  if (k === 'b154B-energy-power-indestructible') {
    if (!me) return true;
    me.counters = me.counters || {};
    me.counters.energy = Number(me.counters.energy || 0) + effect.gain;
    notes.push(`${me.displayName} gets ${effect.gain} {E}.`);
    const pay = Math.min(Math.max(0, Math.floor(Number(bindings[effect.bind]) || 0)), Number(me.counters.energy));
    if (pay < 1) { notes.push('No {E} is paid.'); return true; }
    me.counters.energy -= pay;
    notes.push(`${me.displayName} pays ${pay} {E}.`);
    let n = 0;
    for (const c of [...(me.deck?.battlefield || [])]) {
      const d = definitionFor(game, c);
      if (!/\bCreature\b/.test(d?.typeLine || '') || (c.controllerId || me.playerId) !== controllerId) continue;
      if (Number(effectivePower(c, d, game)) !== pay) continue;
      bindings.__b154Bc = c.instanceId;
      applyFx([{ kind: 'grant-keyword', bind: '__b154Bc', keyword: 'indestructible', enabled: true, expires: 'cleanup' }]);
      n++;
    }
    notes.push(`${n} creature${n === 1 ? '' : 's'} with power ${pay} gain${n === 1 ? 's' : ''} indestructible until end of turn.`);
    return true;
  }
  return false;
}
