import { cardHasKeyword, effectivePower } from './combat.js';   // b188B, b189B
// Phase 14 batch 67 (agent C), third pass over by-hand cards. All code here; other files have only hook lines.
//  - Silent Assassin: "Destroy target blocking creature at end of combat." (the target is chosen now, destroyed in the end-of-combat step)
//  - Molten Firebird / Ivory Gargoyle: "... return it ... at the beginning of the next end step and you skip your next draw step."
//    (b177C-skip-draw sets player.skipNextDraw; flow.js leaves out the whole next draw step)
//  - Warden of the First Tree: "If this creature is a Warrior, it becomes a Human Spirit Warrior with trample and lifelink." (condition on the source's type, then a permanent type change)
//  - I'm a Doctor, Not a . . .: "<sentences>. Until end of turn, it gets +1/+1 and becomes a Doctor." (it = the one target; its other creature types are replaced)
//  - Recursive Recruitment: "Create N … tokens. If this spell was cast from a graveyard, put a +1/+1 counter on each of them for every three cards in your graveyard."
//  - Gaea's Liege: "Target land becomes a Forest until this creature leaves the battlefield." (the b164C land-while effect, no yes/no)
//  - Agency Coroner: "Draw a card. If the sacrificed creature was suspected, draw two cards instead." (bindings.sacrificedSuspected, set where the sacrifice is read)
//  - Crown of Vigor: "Enchanted creature and other creatures that share a creature type with it get +1/+1 until end of turn." (b177C-share-pump; every creature, any controller)
//  - Mirror Sheen: "Copy target instant or sorcery spell that targets you. You may choose new targets for the copy." (the plain copy reading, with the stack-target filter targetsFilter:'you')
//  - Landwalk granted until end of turn (Weatherseed Elf, River Merfolk, War Barge, Excavator …): landwalkReasonB177C (rules.js validateBlock) keeps a blocker
//    from blocking when the attacker has a granted <basic type>walk and the blocker's controller controls a land of that type
//  - Excavator: "Target creature gains landwalk of each of the land types of the sacrificed land until end of turn." (bindings.sacrificedTypeLine)
//  - War Barge: "Target creature gains islandwalk until end of turn. When this artifact leaves the battlefield this turn, destroy that creature. A creature
//    destroyed this way can't be regenerated." (the source remembers the creature; leaveWatchB177C, called from triggers.js when it leaves)
//  - Phantasmal Mount: "<target creature you control with toughness 2 or less gets +1/+1 and gains flying until end of turn>. When this creature leaves the
//    battlefield this turn, sacrifice that creature. When the creature leaves the battlefield this turn, sacrifice this creature." (both watchers, leaveWatchB177C)
//  - Kjeldoran Royal Guard: "All combat damage that would be dealt to you by unblocked creatures this turn is dealt to this creature instead." (the player
//    remembers the Guard for this turn; combat.js asks redirectIdB177C for each unblocked attacker that hits the player)
//  - Circle of Protection: Artifacts: "The next time an artifact source of your choice would deal damage to you this turn, prevent that damage." (the Circle of Protection reading, with the damage-source picker limited to artifacts: types:['artifact'])
//  - Swift Reckoning / Fated Clash / Scarring Memories: a leading "you may cast this spell as though it had flash if <state>" line.
//    The condition is checked when the spell is cast (selfFlashB177C, called from rules.js validatePlay); the rest of the text reads as before.
import { definitionFor, locateCardInGame, applyEffects } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const esc = x => String(x || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const selfWords = sourceName => { const n = String(sourceName || '').trim(), short = n.split(',')[0].trim(); return `(?:this creature|this permanent|this artifact|${[n, short].filter(Boolean).map(esc).join('|') || 'this creature'})`; };

// The conditional self-flash lines this module understands (key -> pattern). Anything else keeps the old reading in rules.js.
const FLASH_LINES = {
  // b191C: Hungering Yeti
  greenblue: /as long as you control a green or blue permanent, you may cast this spell as though it had flash\.?/i,
  // b189C: Lightning Reflexes, Parapet (the sacrifice at cleanup is in effects-b189C.js)
  mirage: /you may cast this spell as though it had flash\. if you cast it any time a sorcery couldn't have been cast, the controller of the permanent it becomes sacrifices it at the beginning of the next cleanup step\.?/i,
  // b185A: Rout, Harbinger of the Tides: the extra cost is its own way to cast (casting.js 'flash-paid'); the normal way keeps the old timing.
  paid: /you may cast this spell as though it had flash if you pay (?:\{[^}]+\})+ more to cast it\.?/i,
  mastery: /spell mastery — if there are two or more instant and\/or sorcery cards in your graveyard, you may cast this spell as though it had flash\.?/i,
  clash: /you may cast this spell as though it had flash if a creature is attacking and a creature is blocking\.?/i,
  legend: /you may cast this spell as though it had flash if you control an attacking legendary creature\.?/i,
  // b188A: Illusion Spinners, Crashing Tide, Supernatural Rescue, Bard's Company, Mutual Destruction, Graveyard Shift
  // b206A: Molten Exhale (behold: control a Dragon or reveal one from hand), Take for a Ride
  beholdDragon: /you may cast this spell as though it had flash if you behold a dragon as an additional cost to cast it\.?/i,
  crime: /take for a ride has flash as long as you've committed a crime this turn\.?/i,
  faerie: /you may cast this spell as though it had flash if you control a faerie\.?/i,
  human: /you may cast this spell as though it had flash if you control a human\.?/i,
  merfolk: /this spell has flash as long as you control a merfolk\.?/i,
  spirit: /this spell has flash as long as you control a spirit\.?/i,
  flashperm: /this spell has flash as long as you control a permanent with flash\.?/i,
  fivemv: /this spell has flash as long as there are five or more mana values among cards in your graveyard\.?/i,
  ferocious: /ferocious — if you control a creature with power 4 or greater, you may cast this spell as though it had flash\.?/i,   // b189B: Dragon Grip
  lesson: /if there are three or more lesson cards in your graveyard, you may cast this spell as though it had flash\.?/i,   // b186B: Serpent of the Pass
};

/** Whole-text reader: returns a compiled result or null. */
export function wholeB177C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const SELF = selfWords(sourceName);

  // ---- Silent Assassin
  if ((m = s.match(/^destroy target (blocking|attacking) creature at end of combat\.?$/i))) {
    const r = c(`Destroy target ${m[1].toLowerCase()} creature.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.effects[0].bind !== 'target0' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'delay', when: { event: 'end-combat', whose: 'any' }, effects: [{ ...r.effects[0], soft: true }], requirements: [] }], r.requirements);
  }

  // ---- Molten Firebird / Ivory Gargoyle
  if ((m = s.match(/^(return it to the battlefield under its owner's control at the beginning of the next end step) and you skip your next draw step\.?$/i))) {
    const r = c(`${m[1]}.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'delay' || r.requirements.length) return null;
    return done([...r.effects, { kind: 'b177C-skip-draw' }]);
  }
  if (/^you skip your next draw step\.?$/i.test(s)) return done([{ kind: 'b177C-skip-draw' }]);

  // ---- Warden of the First Tree: "If this creature is a Warrior, it becomes a Human Spirit Warrior with trample and lifelink."
  if ((m = s.match(/^[Ii]f (?:this creature|[A-Z][\w' ,-]*?) is an? ([A-Z][a-z]+), (?:it|this creature) becomes an? ((?:[A-Z][a-z]+ )+)with (trample|lifelink|flying|vigilance|haste|deathtouch|reach|menace|indestructible|hexproof|first strike|double strike)(?: and (trample|lifelink|flying|vigilance|haste|deathtouch|reach|menace|indestructible|hexproof|first strike|double strike))?\.?$/))) {
    const known = new Set(CREATURE_TYPES.map(x => String(x).toLowerCase()));
    const subs = m[2].trim().split(' ');
    if (![m[1], ...subs].every(w => known.has(w.toLowerCase()))) return null;
    const cond = c(`If this creature is a ${m[1]}, put a +1/+1 counter on it.`);
    if (!ok(cond) || cond.effects.length !== 2 || cond.effects[0].kind !== 'condition' || cond.effects[0].skip !== 1 || cond.requirements.length) return null;
    return done([cond.effects[0], { kind: 'animate', bind: 'sourceId', power: null, toughness: null, addTypes: [], subtypes: subs, replaceSubtypes: true, keywords: [m[3], m[4]].filter(Boolean).map(x => x.toLowerCase()), colors: null, expires: null }]);
  }

  // ---- Gaea's Liege: "Target land becomes a Forest until this creature leaves the battlefield."
  if ((m = s.match(/^target land becomes an? (Plains|Island|Swamp|Mountain|Forest) until (?:this creature|this permanent) leaves the battlefield\.?$/i)))
    return done([{ kind: 'b164C-land-while', bind: 'target0', landType: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() }],
      [{ kind: 'target', bind: 'target0', scope: 'target land', label: 'Target land' }]);

  // ---- I'm a Doctor, Not a . . .: "<plain sentences about one target>. Until end of turn, it gets +1/+1 and becomes a Doctor."
  if ((m = s.match(/^(.+?\.) until end of turn, it gets ([+-]\d+)\/([+-]\d+) and becomes an? ([A-Z][a-z]+)\.?$/i))) {
    if (!CREATURE_TYPES.some(x => String(x).toLowerCase() === m[4].toLowerCase())) return null;
    const r = c(m[1]);
    const reqs = (r && r.requirements) || [];
    if (!ok(r) || reqs.length !== 1 || reqs[0].kind !== 'target' || reqs[0].bind !== 'target0' || !/^target creature\b/i.test(String(reqs[0].scope || ''))
      || r.effects.some(e => e.bind && e.bind !== 'target0') || r.effects.some(e => e.kind === 'delay' || e.kind === 'condition')) return null;
    return done([...r.effects,
      { kind: 'pump', bind: 'target0', power: Number(m[2]), toughness: Number(m[3]), expires: 'cleanup' },
      { kind: 'animate', bind: 'target0', power: null, toughness: null, addTypes: [], subtypes: [m[4]], replaceSubtypes: true, keywords: [], colors: null, expires: 'cleanup' }], reqs);
  }

  // ---- Recursive Recruitment
  if ((m = s.match(/^(create .+ tokens?[^.]*\.) if this spell was cast from a graveyard, put a \+1\/\+1 counter on each of them for every three cards in your graveyard\.?$/i))) {
    const r = c(m[1]), cond = c('If this spell was cast from a graveyard, draw a card.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length || !ok(cond) || cond.effects[0]?.kind !== 'condition' || cond.effects[0].skip !== 1) return null;
    return done([{ kind: 'b177C-recruit', create: r.effects[0], cond: cond.effects[0] }]);
  }

  // ---- Agency Coroner: "Draw a card. If the sacrificed creature was suspected, draw two cards instead."
  if ((m = s.match(/^draw (a card|one card|two cards|three cards)\. if the sacrificed (?:creature|permanent) was suspected, draw (a card|one card|two cards|three cards|four cards) instead\.?$/i))) {
    const N = { 'a card': 1, 'one card': 1, 'two cards': 2, 'three cards': 3, 'four cards': 4 };
    return done([{ kind: 'b177C-draw-if-suspected', base: N[m[1].toLowerCase()], more: N[m[2].toLowerCase()] }]);
  }

  // ---- Crown of Vigor: "Enchanted creature and other creatures that share a creature type with it get +1/+1 until end of turn."
  if ((m = s.match(/^enchanted creature and other creatures that share a creature type with it get ([+-]\d+)\/([+-]\d+) until end of turn\.?$/i)))
    return done([{ kind: 'b177C-share-pump', power: Number(m[1]), toughness: Number(m[2]) }]);

  // ---- Mirror Sheen: "Copy target instant or sorcery spell that targets you. You may choose new targets for the copy."
  if (/^copy target instant or sorcery spell that targets you\. you may choose new targets for the copy\.?$/i.test(s)) {
    const r = c('Copy target instant or sorcery spell. You may choose new targets for the copy.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'copy-stack' || r.requirements.length !== 1 || r.requirements[0].kind !== 'stack-target' || r.requirements[0].yours) return null;
    return done(r.effects, [{ ...r.requirements[0], targetsFilter: 'you', label: 'target instant or sorcery spell that targets you' }]);
  }

  // ---- Excavator: "Target creature gains landwalk of each of the land types of the sacrificed land until end of turn."
  if (/^target creature gains landwalk of each of the land types of the sacrificed land until end of turn\.?$/i.test(s)) {
    const r = c('Target creature gains flying until end of turn.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'grant-keyword' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'b177C-landwalk-sacrificed', bind: r.effects[0].bind }], r.requirements);
  }

  // ---- War Barge: "Target creature gains islandwalk until end of turn. When this artifact leaves the battlefield this turn, destroy that creature. A creature destroyed this way can't be regenerated."
  if ((m = s.match(/^(target creature gains (?:plains|island|swamp|mountain|forest)walk until end of turn\.) when (?:this artifact|this permanent) leaves the battlefield this turn, destroy that creature\. a creature destroyed this way can't be regenerated\.?$/i))) {
    const r = c(m[1]);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'grant-keyword' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([...r.effects, { kind: 'b177C-leave-destroy', bind: r.effects[0].bind }], r.requirements);
  }

  // ---- Phantasmal Mount
  if ((m = s.match(new RegExp(`^(target creature you control with toughness 2 or less gets \\+1/\\+1 and gains flying until end of turn\\.) when ${SELF} leaves the battlefield this turn, sacrifice that creature\\. when the creature leaves the battlefield this turn, sacrifice ${SELF}\\.?$`, 'i')))) {
    const r = c(m[1]);
    if (!ok(r) || r.effects.length !== 2 || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.effects.some(e => e.bind !== 'target0')) return null;
    return done([...r.effects, { kind: 'b177C-leave-link', bind: 'target0' }], r.requirements);
  }

  // ---- Kjeldoran Royal Guard
  if (new RegExp(`^all combat damage that would be dealt to you by unblocked creatures this turn is dealt to ${SELF} instead\\.?$`, 'i').test(s))
    return done([{ kind: 'b177C-redirect-unblocked' }]);

  // ---- Circle of Protection: Artifacts
  if ((m = s.match(/^the next time an? (artifact|creature) source of your choice would deal damage to you this turn, prevent that damage\.?$/i))) {
    const r = c('The next time a red source of your choice would deal damage to you this turn, prevent that damage.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b110-prevent-from' || r.requirements.length !== 1 || r.requirements[0].kind !== 'b110-pick-source') return null;
    return done(r.effects, [{ ...r.requirements[0], colors: [], types: [m[1].toLowerCase()], label: `${/^a/i.test(m[1]) ? 'an' : 'a'} ${m[1].toLowerCase()} source of damage` }]);
  }

  // ---- conditional self-flash line in front of a spell's own text
  for (const re of Object.values(FLASH_LINES)) {
    if ((m = s.match(new RegExp(`^${re.source} (.+)$`, 'i')))) {
      const r = c(m[1]);
      return ok(r) ? r : null;
    }
  }
  return null;
}

/** rules.js validatePlay: null when the card has no conditional self-flash line this module reads (old behaviour stays), else whether the condition holds now. */
/** batch 67 review: is this card's own "cast this spell as though it had flash …" line one selfFlashB177C reads? */
export function selfFlashKnownB177C(text) { const t = String(text || '').replace(/\s*\([^()]*\)/g, ''); return Object.values(FLASH_LINES).some(re => new RegExp(`(?:^|\\n)\\s*${re.source}`, 'i').test(t)); }
export function selfFlashB177C(game, player, definition) {
  const text = String(definition?.oracleText || '').replace(/\s*\([^()]*\)/g, '');
  const key = Object.keys(FLASH_LINES).find(k => new RegExp(`(?:^|\\n)\\s*${FLASH_LINES[k].source}`, 'i').test(text));
  if (!key) return null;
  const all = (game?.players || []).flatMap(p => (p.deck?.battlefield || []).map(card => ({ card, p })));
  const typeOf = card => String(definitionFor(game, card)?.typeLine || '');
  const isCreature = card => /\bCreature\b/.test(typeOf(card).split('—')[0]);
  // b188A: the newer conditions
  const mine = (player?.deck?.battlefield || []);
  if (['faerie', 'human', 'merfolk', 'spirit'].includes(key)) return mine.some(card => new RegExp(`\\b${key}\\b`, 'i').test(typeOf(card).split('—').slice(1).join(' ')) || /(?:^|\n)Changeling\b/.test(String(definitionFor(game, card)?.oracleText || '')));
  if (key === 'crime') return game.b114Tally?.turn === game.turnNumber && Number(game.b114Tally.crimes?.[player?.playerId] || 0) > 0;   // b206A
  if (key === 'beholdDragon') return [...mine.filter(card => !card.phasedOut), ...(player?.deck?.hand || [])].some(card => /\bDragon\b/.test(typeOf(card).split('—').slice(1).join(' ')) || /(?:^|\n)Changeling\b/.test(String(definitionFor(game, card)?.oracleText || '')));   // b206A
  if (key === 'greenblue') return all.some(x => (x.card.controllerId || x.p.playerId) === player?.playerId && !x.card.phasedOut && (definitionFor(game, x.card)?.colors || []).some(c => c === 'G' || c === 'U'));   // b191C
  if (key === 'flashperm') return all.some(x => (x.card.controllerId || x.p.playerId) === player?.playerId && !x.card.phasedOut && cardHasKeyword(x.card, definitionFor(game, x.card), 'flash', game));   // b188B's check (granted flash counts)
  if (key === 'ferocious') return mine.some(card => !card.phasedOut && isCreature(card) && Number(effectivePower(card, definitionFor(game, card), game)) >= 4);   // b189B
  if (key === 'fivemv') return new Set((player?.deck?.graveyard || []).map(card => { const d = definitionFor(game, card); return Number(d?.manaValue ?? d?.cmc ?? 0); })).size >= 5;
  if (key === 'lesson') return (player?.deck?.graveyard || []).filter(card => /\bLesson\b/.test(typeOf(card))).length >= 3;   // b186B
  if (key === 'mirage') return true;   // b189C
  if (key === 'mastery') return (player?.deck?.graveyard || []).filter(card => /\b(?:Instant|Sorcery)\b/.test(typeOf(card).split('—')[0])).length >= 2;
  if (key === 'clash') return all.some(x => isCreature(x.card) && x.card.attacking) && all.some(x => isCreature(x.card) && x.card.blocking);
  if (key === 'legend') return all.some(x => isCreature(x.card) && x.card.attacking && (x.card.controllerId || x.p.playerId) === player?.playerId && /\bLegendary\b/.test(typeOf(x.card).split('—')[0]));
  return null;
}

/** Apply a b177C-* effect; returns true when handled. */
export function applyB177C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b177C-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  if (k === 'b177C-skip-draw') {
    if (me) { me.skipNextDraw = Number(me.skipNextDraw || 0) + 1; notes.push(`${me.displayName} will skip their next draw step.`); }
    return true;
  }
  if (k === 'b177C-draw-if-suspected') {
    const n = bindings.sacrificedSuspected ? effect.more : effect.base;
    const r = run([{ kind: 'draw', scope: 'you', amount: n }]); if (Array.isArray(r)) notes.push(...r);
    return true;
  }
  if (k === 'b177C-share-pump') {
    // the enchanted creature is read as the ability resolves (__attached); creatures are compared by type, a changeling shares with every creature
    const hostId = bindings.__attached || locateCardInGame(game, bindings.sourceId)?.card?.attachedTo || null;
    const host = hostId && locateCardInGame(game, hostId);
    if (!host || host.zone !== 'battlefield') { notes.push('The enchanted creature is no longer on the battlefield.'); return true; }
    const typesOf = c => { const d = definitionFor(game, c); const tl = String(d?.typeLine || ''); return { all: /\bChangeling\b/i.test(String(d?.oracleText || '')) || (d?.keywords || []).some(x => /^changeling$/i.test(x)), list: tl.includes('—') ? tl.split('—').slice(1).join(' ').split(/\s+/).filter(Boolean) : [] }; };
    const isCreature = c => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]);
    const ht = typesOf(host.card), ids = [];
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      if (!isCreature(c)) continue;
      if (c.instanceId === host.card.instanceId) { ids.push(c.instanceId); continue; }
      const ct = typesOf(c);
      if (ht.all || ct.all || ct.list.some(x => ht.list.includes(x))) ids.push(c.instanceId);
    }
    const fx = ids.map((id, i) => { bindings[`b177Cs${i}`] = id; return { kind: 'pump', bind: `b177Cs${i}`, power: effect.power, toughness: effect.toughness, expires: 'cleanup' }; });
    const r = run(fx); if (Array.isArray(r)) notes.push(...r);
    return true;
  }
  if (k === 'b177C-landwalk-sacrificed') {
    const types = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].filter(t => new RegExp(`\\b${t}\\b`).test(String(bindings.sacrificedTypeLine || '').split('—').slice(1).join(' ')));
    if (!types.length) { notes.push('The sacrificed land has no basic land type: no landwalk.'); return true; }
    const r = run(types.map(t => ({ kind: 'grant-keyword', bind: effect.bind, keyword: `${t.toLowerCase()}walk`, enabled: true, expires: 'cleanup' }))); if (Array.isArray(r)) notes.push(...r);
    return true;
  }
  if (k === 'b177C-leave-destroy') {
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId), id = bindings[effect.bind];
    if (!src || src.zone !== 'battlefield' || !id) { notes.push('The source is no longer on the battlefield: nothing waits for it to leave.'); return true; }
    src.card.leaveDestroyB177C = [...(src.card.leaveDestroyB177C || []), { id, turn: game.turnNumber, act: 'destroy' }];
    notes.push('If it leaves the battlefield this turn, that creature will be destroyed.');
    return true;
  }
  if (k === 'b177C-leave-link') {   // Phantasmal Mount: each of the two leaving first sacrifices the other (both must still be here as this resolves)
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId), tid = bindings[effect.bind], tgt = tid && locateCardInGame(game, tid);
    if (!src || src.zone !== 'battlefield' || !tgt || tgt.zone !== 'battlefield' || src.card.instanceId === tgt.card.instanceId) { notes.push('Nothing waits for the creatures to leave.'); return true; }
    src.card.leaveDestroyB177C = [...(src.card.leaveDestroyB177C || []), { id: tid, turn: game.turnNumber, act: 'sacrifice', controllerId }];
    tgt.card.leaveDestroyB177C = [...(tgt.card.leaveDestroyB177C || []), { id: src.card.instanceId, turn: game.turnNumber, act: 'sacrifice', controllerId }];
    notes.push('If either leaves the battlefield this turn, the other is sacrificed.');
    return true;
  }
  if (k === 'b177C-redirect-unblocked') {
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    if (!me || !src || src.zone !== 'battlefield') { notes.push('The source is no longer on the battlefield: nothing is redirected.'); return true; }
    me.combatRedirectB177C = [...(me.combatRedirectB177C || []).filter(x => x.turn === game.turnNumber), { cardId: src.card.instanceId, turn: game.turnNumber }];
    notes.push(`Combat damage dealt to ${me.displayName} by unblocked creatures this turn is dealt to ${definitionFor(game, src.card)?.name || 'the creature'} instead.`);
    return true;
  }
  if (k === 'b177C-recruit') {
    const before = (bindings.lastCreated || []).length;
    const r1 = run([effect.create]); if (Array.isArray(r1)) notes.push(...r1);
    const ids = (bindings.lastCreated || []).slice(before);
    const r2 = run([effect.cond, { kind: 'b177C-thirds', ids }]); if (Array.isArray(r2)) notes.push(...r2);
    return true;
  }
  if (k === 'b177C-thirds') {   // one +1/+1 counter on each of the made tokens for every three cards in your graveyard (counted now)
    const n = Math.floor(((me?.deck?.graveyard || []).length) / 3);
    if (!n || !effect.ids?.length) { notes.push('There are fewer than three cards in the graveyard: no counters.'); return true; }
    const fx = effect.ids.map((id, i) => { bindings[`b177Cc${i}`] = id; return { kind: 'counter', bind: `b177Cc${i}`, counter: '+1/+1', amount: n }; });
    const r = run(fx); if (Array.isArray(r)) notes.push(...r);
    return true;
  }
  return false;
}

/** triggers.js, when a permanent leaves the battlefield: War Barge destroys the creatures it was waiting for (last-known info `lki` read before the zone change). */
export function leaveWatchB177C(game, event, lki, onEvent) {
  for (const w of lki?.leaveDestroyB177C || []) {
    if (w.turn !== game.turnNumber) continue;
    const hit = locateCardInGame(game, w.id);
    if (!hit || hit.zone !== 'battlefield') continue;
    if (w.act === 'sacrifice') {   // only its controller (the player who made this) can sacrifice it
      if ((hit.card.controllerId || hit.player?.playerId) !== w.controllerId) continue;
      applyEffects(game, w.controllerId, [{ kind: 'sacrifice', bind: 'b177Cw', soft: true }], { sourceId: event.sourceId, b177Cw: w.id, onEvent });
    } else applyEffects(game, event.controllerId, [{ kind: 'destroy', bind: 'b177Cw', noRegen: true, soft: true }], { sourceId: event.sourceId, b177Cw: w.id, onEvent });
  }
}

const WALK_TYPES = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Desert', 'Gate', 'Lair', 'Locus', 'Mine', 'Power-Plant', 'Sphere', 'Tower', "Urza's", 'Cave', 'Town', 'Planet'];   // the nonbasic ones: Traveler's Cloak (entry.js)
/** rules.js validateBlock: an attacker that was GRANTED <basic type>walk (a temporary keyword) can't be blocked by a creature whose controller controls a land of that type.
 *  (A card with the word in its own text is handled when it attacks, flow.js.) */
export function landwalkReasonB177C(game, attacker, blocker) {
  const granted = (attacker?.temporaryEffects || []).filter(e => e?.kind === 'keyword' && e.enabled !== false).map(e => String(e.keyword || '').toLowerCase());
  if (!granted.length || !game || !blocker) return null;
  const holder = (game.players || []).find(p => (p.deck?.battlefield || []).some(c => c.instanceId === blocker.instanceId));
  if (!holder) return null;
  for (const t of WALK_TYPES) {
    const snow = !granted.includes(`${t.toLowerCase()}walk`);   // b217C: "snow swampwalk" (Barbarian Guides) needs a snow land of the type
    if (snow && !granted.includes(`snow ${t.toLowerCase()}walk`)) continue;
    if ((holder.deck?.battlefield || []).some(c => { const tl = String(definitionFor(game, c)?.typeLine || ''); return (!snow || /\bSnow\b/.test(tl)) && /\bLand\b/.test(tl.split('—')[0]) && new RegExp(`\\b${t}\\b`).test(tl.split('—').slice(1).join(' ')); }))
      return `${t}walk: this attacker can't be blocked while the defending player controls ${t === 'Island' ? 'an' : 'a'} ${t}.`;
  }
  return null;
}

/** combat.js: the creature that takes the combat damage an unblocked attacker would deal to `defender` (a player), or null. */
export function redirectIdB177C(game, defender) {
  for (const r of defender?.combatRedirectB177C || []) {
    if (r.turn !== game.turnNumber) continue;
    if ((defender.deck?.battlefield || []).some(c => c.instanceId === r.cardId)) return r.cardId;   // it must still be here to take the damage
  }
  return null;
}
