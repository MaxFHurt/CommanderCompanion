// Phase 14 batch 36 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Leeches: "Target player loses all poison counters. SELF deals that much damage to that player."
//  - Break of Day: "Creatures you control get +1/+1 until end of turn. Fateful hour — If you have 5 or less life, those creatures gain indestructible …"
//  - Dwarven Catapult: "SELF deals X damage divided evenly, rounded down, among all creatures target opponent controls."
//  - Pitchstone Wall: "… If you do, return the discarded card from your graveyard to your hand." (discard trigger: eventCard is the discarded card)
//  - First Contact: "If this spell is the first spell you've cast this game, <effect>."
//  - Landslide: "Sacrifice any number of Mountains. SELF deals that much damage to target player or planeswalker."
//  - Plow Under: "Put two target lands on top of their owners' libraries."
//  - Murderous Spoils: "Destroy target nonblack creature. It can't be regenerated. You gain control of all Equipment that were attached to it."
//  - Contempt: "When enchanted creature attacks, return it and this Aura to their owners' hands at end of combat."
//  - Time Elemental: "At end of combat, sacrifice it and it deals 5 damage to you."
//  - Chaos Lord: "Target opponent gains control of this creature if the number of permanents is even."
//  - Word of Undoing: "Return target creature and all white Auras you own attached to it to their owners' hands."
import { definitionFor, locateCardInGame, moveCard, catalogHelpers as H } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const alive = game => (game.players || []).filter(p => !p.eliminated);
const playerById = (game, id) => alive(game).find(p => p.playerId === id) || null;
const isSelf = (w, sourceName) => /^(?:this (?:creature|card|permanent|artifact|enchantment|spell|equipment|aura))$/i.test(w) || (!!sourceName && (w === sourceName || w === String(sourceName).split(',')[0].trim()));
const tl = (game, c) => String(definitionFor(game, c)?.typeLine || '');
const isCreature = (game, c) => /\bCreature\b/.test(tl(game, c));
const KW = new Set(['flying', 'first strike', 'trample', 'haste', 'vigilance', 'reach', 'lifelink', 'deathtouch', 'menace', 'double strike', 'hexproof', 'indestructible']);
const BASIC_TYPES = new Set(['Forest', 'Island', 'Swamp', 'Mountain', 'Plains']);
const controls = (c, p) => (c.controllerId || p.playerId) === p.playerId;

export const QUICK_B146B = /^(?:.+ deals X damage divided evenly, rounded down, among all creatures target opponent controls|return the discarded card from your graveyard to your hand|if this spell is the first spell you've cast this game, .+|at end of combat, sacrifice it and it deals \d+ damage to you|return it and this aura to their owners' hands at end of combat|target opponent gains control of this creature if the number of permanents is even|target creature loses your choice of [a-z, ]+ until end of turn|tap all untapped [A-Za-z]+ that player controls and .+ deals X damage to the player, where X is the number of [A-Za-z]+ tapped this way|return all auras attached to target permanent you own to their owners' hands)\.?$/i;

/** One clause (compileSingleClauseRaw hook). reqCount numbers the binds of new requirements. */
export function compileB146B(c, reqCount = 0, sourceName = 'This card', compileFn = null) {
  const t = norm(c).replace(/\.$/, '');
  let m;
  // --- Dwarven Catapult
  if ((m = t.match(/^(.+?) deals X damage divided evenly, rounded down, among all creatures target opponent controls$/i)) && isSelf(m[1], sourceName)) {
    const bind = `player${reqCount}`;
    return { effects: [{ kind: 'b146B-split-damage', amount: 'X', playerBind: bind, sourceName }], requirements: [{ kind: 'player', bind, scope: 'opponent', label: 'Target opponent' }] };
  }
  // --- Pitchstone Wall: the discard trigger's event card is the discarded card
  if (/^return the discarded card from your graveyard to your hand$/i.test(t)) return { effects: [{ kind: 'b146B-return-event-card' }], requirements: [] };
  // --- First Contact
  if ((m = t.match(/^if this spell is the first spell you've cast this game, (.+)$/i)) && compileFn) {
    const r = compileFn(m[1].charAt(0).toUpperCase() + m[1].slice(1) + '.', { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.some(e => e.kind === 'condition' || e.kind === 'delay' || e.kind === 'b114-permit')) return null;   // batch 36 review: Once Upon a Time's free cast is a casting option, not a resolution effect
    return { effects: [{ kind: 'b146B-if-first-spell', then: r.effects }], requirements: [] };
  }
  // --- Time Elemental ("it" is this creature, the one whose trigger this is)
  if ((m = t.match(/^at end of combat, sacrifice it and it deals (\d+) damage to you$/i)) && sourceName === 'Time Elemental')
    return { effects: [{ kind: 'delay', when: { event: 'end-combat', whose: 'any' }, effects: [{ kind: 'sacrifice', bind: 'sourceId', soft: true }, { kind: 'damage', amount: Number(m[1]), toController: true, sourceName }], requirements: [] }], requirements: [] };
  // --- Contempt ("it" is the attacking enchanted creature, this Aura the trigger's source)
  if (/^return it and this aura to their owners' hands at end of combat$/i.test(t) && sourceName === 'Contempt')
    return { effects: [{ kind: 'delay', when: { event: 'end-combat', whose: 'any' }, effects: [{ kind: 'bounce', bind: 'eventCard', soft: true }, { kind: 'bounce', bind: 'sourceId', soft: true }], requirements: [] }], requirements: [] };
  // --- Chaos Lord
  if (/^target opponent gains control of this creature if the number of permanents is even$/i.test(t)) {
    const bind = `player${reqCount}`;
    return { effects: [{ kind: 'b146B-chaos-lord', playerBind: bind }], requirements: [{ kind: 'player', bind, scope: 'opponent', label: 'Target opponent' }] };
  }
  // --- Walking Sponge: one of the listed keywords is lost, picked as it resolves
  if ((m = t.match(/^target creature loses your choice of ([a-z ,]+?) until end of turn$/i)) && compileFn) {
    const opts = m[1].split(/,\s*(?:or\s+)?|\s+or\s+/).map(x => x.trim().toLowerCase()).filter(Boolean);
    if (opts.length < 2 || !opts.every(k => KW.has(k))) return null;
    const r = compileFn('Target creature loses flying until end of turn.', { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'grant-keyword' || e.enabled !== false || r.requirements.length !== 1) return null;
    const pick = `kwLose${reqCount}`, cap = w => w.charAt(0).toUpperCase() + w.slice(1);
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b146B-lose-choice', bind, pick }], requirements: [{ ...r.requirements[0], bind }, { kind: 'choose-text', bind: pick, options: opts.map(cap), label: `Choose one: ${opts.join(', ')}` }] };
  }
  // --- Monsoon: "that player" is the player whose step it is (the step event's player)
  if ((m = t.match(/^tap all untapped ([A-Za-z]+) that player controls and (.+?) deals X damage to the player, where X is the number of ([A-Za-z]+) tapped this way$/i)) && isSelf(m[2], sourceName) && m[1].toLowerCase() === m[3].toLowerCase()) {
    const type = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase().replace(/s$/, '');
    if (!BASIC_TYPES.has(type)) return null;
    return { effects: [{ kind: 'b146B-tap-lands-damage', subtype: type, sourceName }], requirements: [] };
  }
  // --- Scarab of the Unseen
  if (/^return all auras attached to target permanent you own to their owners' hands$/i.test(t) && compileFn) {
    const r = compileFn('Tap target permanent you own.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'tap' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b146B-bounce-auras', bind }], requirements: [{ ...r.requirements[0], bind }] };
  }
  return null;
}

/** Whole texts (compileEffectText hook): several sentences read together. */
export function wholeB146B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Leeches
  if ((m = s.match(/^target player loses all poison counters\. (.+?) deals that much damage to that player\.?$/i)) && isSelf(m[1], sourceName)) {
    const r = compileFn('Target player loses all poison counters.', { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'b127A-lose-poison' || r.requirements.length !== 1) return null;
    return { effects: [e, { kind: 'b146B-poison-damage', playerBind: e.playerBind, sourceName }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Break of Day: "those creatures" are the creatures you control that just got +1/+1
  if ((m = s.match(/^(creatures you control get [+-]\d+\/[+-]\d+ until end of turn\.) fateful hour — if you have (\d+) or less life, those creatures gain ([a-z ]+) until end of turn\.?$/i))) {
    const a = compileFn(m[1].charAt(0).toUpperCase() + m[1].slice(1), { sourceName });
    const b = compileFn(`If you have ${m[2]} or less life, creatures you control gain ${m[3]} until end of turn.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'pump-each' || a.effects[0].scope !== 'you' || a.effects[0].filter !== 'creature' || a.requirements.length) return null;
    if (!ok(b) || b.effects.length !== 2 || b.effects[0].kind !== 'condition' || b.effects[0].test !== 'b113-life' || b.effects[0].op !== 'le' || b.effects[1].kind !== 'grant-keyword-each' || b.effects[1].scope !== 'you' || b.effects[1].filter !== 'creature' || b.requirements.length) return null;
    return { effects: [a.effects[0], ...b.effects], requirements: [], unsupported: [], supported: true };
  }
  // --- Landslide
  if ((m = s.match(/^sacrifice any number of (Mountains|Forests|Islands|Swamps|Plains)\. (.+?) deals that much damage to target player or planeswalker\.?$/i)) && isSelf(m[2], sourceName)) {
    const r = compileFn('This spell deals 3 damage to target player or planeswalker.', { sourceName });
    const d = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || d.kind !== 'damage' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const filter = `permanent|subtype:${m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase().replace(/s$/, '')}`;
    return { effects: [{ kind: 'b146B-sacrifice-any', bind: 'cards0' }, { ...d, amount: { kind: 'binding', bind: 'b146Count' }, sourceName }], requirements: [{ kind: 'card-selection', bind: 'cards0', scope: 'you', filter, amount: 99, upTo: true, label: `Choose any number of ${m[1]} to sacrifice` }, ...r.requirements.map(q => ({ ...q, bind: d.bind }))], unsupported: [], supported: true };
  }
  // --- Plow Under
  if (/^put two target lands on top of their owners' libraries\.?$/i.test(s))
    return { effects: [{ kind: 'b146B-top-many', bind: 'multi0' }], requirements: [{ kind: 'multi-target', bind: 'multi0', scope: 'target land', min: 2, max: 2, label: 'Choose two lands' }], unsupported: [], supported: true };
  // --- Murderous Spoils: the Equipment is read before the creature dies (it falls off then)
  if ((m = s.match(/^(destroy target nonblack creature\. it can't be regenerated\.) you gain control of all Equipment that were attached to it\.?$/i))) {
    const r = compileFn(m[1], { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'destroy' || !e.noRegen || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b146B-note-equipment', bind: e.bind }, e, { kind: 'b146B-take-equipment' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Memoricide / Infinite Obliteration (and the other "choose a card name, search …, exile them" cards): every copy found is exiled ("any number" = all of them)
  if ((m = s.match(/^(?:this spell can't be countered\. )?choose an? (nonland|creature) card name\. search target (player|opponent)'s graveyard, hand, and library for (?:any number of|all) cards with that name and exile them\. then that player shuffles\.?$/i))) {
    return { effects: [{ kind: 'b146B-exile-named', nameBind: 'b146Name', playerBind: 'player0', only: m[1].toLowerCase() }],
      requirements: [{ kind: 'text-choice', bind: 'b146Name', label: `Name a ${m[1].toLowerCase()} card` }, { kind: 'player', bind: 'player0', scope: m[2].toLowerCase() === 'opponent' ? 'opponent' : 'player', label: `Target ${m[2].toLowerCase()}` }], unsupported: [], supported: true };
  }
  // --- Counterbore
  if (/^counter target spell\. search its controller's graveyard, hand, and library for all cards with the same name as that spell and exile them\. then that player shuffles\.?$/i.test(s)) {
    const r = compileFn('Counter target spell.', { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'counter-spell' || r.requirements.length !== 1 || r.requirements[0].kind !== 'stack-target') return null;
    return { effects: [{ kind: 'b146B-note-spell', bind: e.bind }, e, { kind: 'b146B-exile-named', nameBind: 'b146Name', playerBind: 'b146Who' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Deicide: only a God card sets the search off; the cards searched belong to the exiled card's controller
  if (/^exile target enchantment\. if the exiled card is a God card, search its controller's graveyard, hand, and library for any number of cards with the same name as that card and exile them\. then that player shuffles\.?$/i.test(s)) {
    const r = compileFn('Exile target enchantment.', { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'exile' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b146B-note-permanent', bind: e.bind }, e, { kind: 'b146B-exile-named', nameBind: 'b146Name', playerBind: 'b146Who', needBind: 'b146God' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // --- Renewing Touch
  if (/^shuffle any number of target creature cards from your graveyard into your library\.?$/i.test(s))
    return { effects: [{ kind: 'b146B-gy-shuffle-in', bind: 'graveMulti0' }], requirements: [{ kind: 'graveyard-multi', bind: 'graveMulti0', filter: 'creature', max: 99, min: 0, label: 'any number of creature cards in your graveyard' }], unsupported: [], supported: true };
  // --- Word of Undoing
  if ((m = s.match(/^return target creature and all (white) Auras you own attached to it to their owners' hands\.?$/i))) {
    const r = compileFn("Return target creature to its owner's hand.", { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'bounce' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b146B-bounce-with-auras', bind: e.bind, color: 'W' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  return null;
}

export function applyB146B(game, controllerId, effect, bindings, notes, emit) {
  const fx = (list, extra = {}) => H.applyEffectsUnsafe(game, controllerId, list, { ...bindings, ...extra });
  switch (effect.kind) {
    case 'b146B-split-damage': {
      const foe = playerById(game, bindings[effect.playerBind]);
      const x = Math.max(0, Number(bindings.X || 0));
      const ids = foe ? (foe.deck?.battlefield || []).filter(c => controls(c, foe) && isCreature(game, c)).map(c => c.instanceId) : [];
      const each = ids.length ? Math.floor(x / ids.length) : 0;
      if (!ids.length || !each) { notes.push(`${x} damage divided among ${ids.length} creature${ids.length === 1 ? '' : 's'}: none of them is dealt damage.`); return true; }
      for (const id of ids) notes.push(...fx([{ kind: 'damage', amount: each, bind: 'b146Hit', sourceName: effect.sourceName }], { b146Hit: id }));
      return true;
    }
    case 'b146B-poison-damage': {   // Leeches: b127A-lose-poison leaves the number of counters removed in bindings.eventAmount
      const n = Math.max(0, Number(bindings.eventAmount || 0));
      if (!n) { notes.push('No poison counters were removed, so no damage is dealt.'); return true; }
      notes.push(...fx([{ kind: 'damage', amount: n, bind: 'b146Hit', sourceName: effect.sourceName }], { b146Hit: bindings[effect.playerBind] }));
      return true;
    }
    case 'b146B-lose-choice': {
      const keyword = String(bindings[effect.pick] || '').toLowerCase();
      if (!keyword) { notes.push('No ability was chosen.'); return true; }
      notes.push(...fx([{ kind: 'grant-keyword', bind: effect.bind, keyword, enabled: false, expires: 'cleanup' }]));
      return true;
    }
    case 'b146B-tap-lands-damage': {
      const p = playerById(game, bindings.eventPlayer);
      if (!p) { notes.push('That player is gone.'); return true; }
      let n = 0;
      for (const c of p.deck?.battlefield || []) {
        if (!controls(c, p) || c.tapped || !/\bLand\b/.test(tl(game, c)) || !new RegExp(`\\b${effect.subtype}\\b`).test(tl(game, c).split('—')[1] || '')) continue;
        if (H.setTapped(c, true)) n++;
      }
      notes.push(`${n} untapped ${effect.subtype}${n === 1 ? '' : 's'} tapped.`);
      if (n) notes.push(...fx([{ kind: 'damage', amount: n, bind: 'b146Hit', sourceName: effect.sourceName }], { b146Hit: p.playerId }));
      return true;
    }
    case 'b146B-bounce-auras': {
      const id = bindings[effect.bind], hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The permanent is no longer on the battlefield.'); return true; }
      const ids = [];
      for (const p of alive(game)) for (const c of p.deck?.battlefield || []) if (c.attachedTo === id && /\bAura\b/.test(tl(game, c))) ids.push(c.instanceId);
      for (const a of ids) moveCard(game, a, 'hand', { onEvent: emit });
      notes.push(`${ids.length} Aura${ids.length === 1 ? '' : 's'} return to their owners' hands.`);
      return true;
    }
    case 'b146B-note-spell': {
      const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]);
      bindings.b146Name = obj ? definitionFor(game, obj.card)?.name || null : null; bindings.b146Who = obj ? obj.controllerId : null;
      return true;
    }
    case 'b146B-note-permanent': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      bindings.b146Name = hit ? definitionFor(game, hit.card)?.name || null : null;
      bindings.b146Who = hit ? (hit.card.controllerId || hit.player?.playerId || null) : null;
      bindings.b146God = !!hit && !hit.card.token && /\bGod\b/.test(tl(game, hit.card));
      return true;
    }
    case 'b146B-exile-named': {
      if (effect.needBind && !bindings[effect.needBind]) { notes.push('It is not a God card, so nothing is searched for.'); return true; }
      const p = playerById(game, bindings[effect.playerBind]), name = String(bindings[effect.nameBind] || '').trim().toLowerCase();
      if (!p || !name) { notes.push('No card name or no player: nothing is exiled.'); return true; }
      const faces = d => [String(d?.name || ''), ...String(d?.name || '').split(' // ')].map(x => x.trim().toLowerCase());
      const fits = c => { const d = definitionFor(game, c); if (!d || !faces(d).includes(name)) return false; return effect.only === 'nonland' ? !/\bLand\b/.test(String(d.typeLine || '')) : effect.only === 'creature' ? /\bCreature\b/.test(String(d.typeLine || '')) : true; };
      let n = 0;
      for (const z of ['graveyard', 'hand', 'remainingLibrary']) for (const c of [...(p.deck?.[z] || [])]) if (fits(c)) { moveCard(game, c.instanceId, 'exile', { onEvent: emit }); n++; }
      const lib = p.deck.remainingLibrary; for (let j = lib.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [lib[j], lib[k]] = [lib[k], lib[j]]; }
      notes.push(`${n} card${n === 1 ? '' : 's'} named ${bindings[effect.nameBind]} exiled from ${p.displayName}'s graveyard, hand and library. The library is shuffled.`);
      return true;
    }
    case 'b146B-gy-shuffle-in': {
      const me = playerById(game, controllerId);
      const ids = [].concat(bindings[effect.bind] || []);
      let n = 0;
      for (const id of [...new Set(ids)]) { if (!(me?.deck?.graveyard || []).some(c => c.instanceId === id)) continue; moveCard(game, id, 'library', { onEvent: emit }); n++; }
      if (me) { const lib = me.deck.remainingLibrary; for (let j = lib.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [lib[j], lib[k]] = [lib[k], lib[j]]; } }
      notes.push(`${n} creature card${n === 1 ? '' : 's'} shuffled into the library.`);
      return true;
    }
    case 'b146B-return-event-card': {
      const hit = locateCardInGame(game, bindings.eventCard);
      if (!hit || hit.zone !== 'graveyard') { notes.push('The discarded card is no longer in the graveyard.'); return true; }
      moveCard(game, hit.card.instanceId, 'hand', { onEvent: emit });
      notes.push(`${definitionFor(game, hit.card)?.name || 'The discarded card'} returns to its owner's hand.`);
      return true;
    }
    case 'b146B-if-first-spell': {
      const me = playerById(game, controllerId);
      if ((me?.castNamesGame || []).length !== 1) { notes.push("This isn't the first spell you've cast this game."); return true; }
      notes.push(...fx(effect.then));
      return true;
    }
    case 'b146B-sacrifice-any': {
      const me = playerById(game, controllerId);
      const raw = bindings[effect.bind];
      const ids = Array.isArray(raw) ? raw : (raw?.[controllerId] || []);
      let n = 0;
      for (const id of [...new Set(ids)]) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield' || !me || !controls(hit.card, me)) continue;
        moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
        notes.push(`${me.displayName} sacrifices ${definitionFor(game, hit.card)?.name || 'a permanent'}.`); n++;
      }
      bindings.b146Count = n;
      return true;
    }
    case 'b146B-top-many': {
      const ids = [].concat(bindings[effect.bind] || []);
      let n = 0;
      for (const id of [...new Set(ids)]) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') continue;
        notes.push(...fx([{ kind: 'to-library', bind: 'b146Hit', position: 'top' }], { b146Hit: id })); n++;
      }
      if (!n) notes.push('Neither land is on the battlefield any more.');
      return true;
    }
    case 'b146B-note-equipment': {
      const id = bindings[effect.bind];
      const ids = [];
      for (const p of alive(game)) for (const c of p.deck?.battlefield || []) if (c.attachedTo === id && /\bEquipment\b/.test(tl(game, c))) ids.push(c.instanceId);
      bindings.b146Equip = ids;
      return true;
    }
    case 'b146B-take-equipment': {
      const ids = bindings.b146Equip || [];
      let n = 0;
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') continue;
        notes.push(...fx([{ kind: 'gain-control', bind: 'b146Hit', untilEndOfTurn: false }], { b146Hit: id })); n++;
      }
      notes.push(`You gain control of ${n} Equipment.`);
      return true;
    }
    case 'b146B-chaos-lord': {
      const to = playerById(game, bindings[effect.playerBind]);
      const n = alive(game).reduce((a, p) => a + (p.deck?.battlefield || []).length, 0);
      if (n % 2 !== 0) { notes.push(`There are ${n} permanents: an odd number, so nothing happens.`); return true; }
      if (!to) { notes.push('The target opponent is gone.'); return true; }
      notes.push(...fx([{ kind: 'b101-give-control', playerBind: effect.playerBind }]));
      return true;
    }
    case 'b146B-bounce-with-auras': {
      const id = bindings[effect.bind], hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield.'); return true; }
      const me = playerById(game, controllerId);
      const auras = (me?.deck?.battlefield || []).filter(c => c.attachedTo === id && /\bAura\b/.test(tl(game, c)) && (definitionFor(game, c)?.colors || []).includes(effect.color)).map(c => c.instanceId);
      for (const a of auras) moveCard(game, a, 'hand', { onEvent: emit });
      moveCard(game, id, 'hand', { onEvent: emit });
      notes.push(`The creature${auras.length ? ` and ${auras.length} white Aura${auras.length === 1 ? '' : 's'}` : ''} return${auras.length ? '' : 's'} to their owners' hands.`);
      return true;
    }
    default: return false;
  }
}
