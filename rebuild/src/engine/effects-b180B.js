// Phase 14 batch 70 (agent B, fourth pass). All code here; other files have only hook lines.
//  - Anchor words ("As this enchantment enters, choose Khans or Dragons. • Khans — … • Dragons — …", the Sieges, Mirrodin Besieged):
//    the word is chosen as it enters (entry.js LINES / as-enters.js, kept as card.entry.anchor) and only that line's triggers fire.
//  - Mirrodin Besieged: "If there are fifteen or more artifact cards in your graveyard, target opponent loses the game."
//  - Crippling Fear / Bloodline Bidding / Kindred Summons (after "Choose a creature type.").
//  - Liliana of the Dark Realms −3: "+X/+X or -X/-X until end of turn, where X is the number of Swamps you control".
//  - Twinferno: "When you cast your next instant or sorcery spell this turn, copy that spell." (the "next cast" wording already read).
//  - Bow of Nylea: "Put up to four target cards from your graveyard on the bottom of your library in any order." (in the order picked)
//  - Kefka: "Each player discards a card. Then you draw a card for each card type among cards discarded this way."
//  - Turntimber Symbiosis: dig, then three +1/+1 counters if the creature put onto the battlefield has mana value 3 or less.
//  - Lair of the Hydra: "X can't be 0" (the X asked in ops.js starts at 1).
//  - Glimpse the Impossible: exile three, play this turn, at the next end step bin what is left and make that many Eldrazi Spawn.
//  - Volatile Stormdrake: exchange control, four {E}, sacrifice that creature unless you pay {E} equal to its mana value.
//  - Fighter Class: "up to one target creature blocks it this combat if able" (it = the attacking creature).
//  - Until-end-of-turn (and Likeness Looter's lasting) copies with exceptions: Sarkhan, Soul Aflame; Gogo, Mysterious Mime;
//    Saheeli, Sublime Artificer −2; Likeness Looter.
import { applyEffects, copyableDef, definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelf = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^(?:this (?:creature|card|permanent)|selfname)$/i.test(name) || name.toLowerCase() === full.toLowerCase() || name.toLowerCase() === short.toLowerCase()); };
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const CARD_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'];
const typeFront = d => String(d?.typeLine || '').split('—')[0];
const isCreatureDef = d => /\bCreature\b/.test(typeFront(d));
/** Is a card of this creature type (changeling: every type)? */
const ofType = (d, type) => !!type && (/\bChangeling\b/.test(String(d?.oracleText || '')) || new RegExp(`(?<![\\w-])${type.replace(/[^A-Za-z' -]/g, '')}(?![\\w-])`, 'i').test(String(d?.typeLine || '').split('—')[1] || ''));
const chosenType = (game, bindings) => String(bindings.chosenCreatureType || locateCardInGame(game, bindings.sourceId)?.card?.chosenCreatureType || '');
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const target = (bind, scope, extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });

/** Whole-text reader (effects.js compileEffectText): returns a compiled result or null. */
export function wholeB180B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/^convoke (?=choose a creature type\.)/i, '');   // the keyword line runs into the spell's text
  let m;
  if (!s || !compileFn) return null;
  // --- chosen creature type
  if ((m = s.match(/^(choose a creature type\. )?creatures that aren't of the chosen type get -(\d+)\/-(\d+) until end of turn$/i)))
    return withType(m[1], [{ kind: 'b180B-shrink-not-type', power: -Number(m[2]), toughness: -Number(m[3]) }]);
  if ((m = s.match(/^(choose a creature type\. )?return all creature cards of the chosen type from your graveyard to the battlefield$/i)))
    return withType(m[1], [{ kind: 'b180B-return-type' }]);
  if ((m = s.match(/^(choose a creature type\. )?reveal cards from the top of your library until you reveal x creature cards of the chosen type, where x is the number of creatures you control of that type\. put those cards onto the battlefield, then shuffle the rest of the revealed cards into your library$/i)))
    return withType(m[1], [{ kind: 'b180B-summon-type' }]);
  if (/^target creature gets \+x\/\+x or -x\/-x until end of turn, where x is the number of swamps you control$/i.test(s))
    return done([{ kind: 'b180B-swamp-pump', bind: 'target0', up: 'swampUp0' }], [target('target0', 'target creature'), { kind: 'yes-no', bind: 'swampUp0', label: 'Give +X/+X? (No gives −X/−X.)' }]);
  if ((m = s.match(/^when you cast your next instant or sorcery spell this turn, copy that spell(\. you may choose new targets for the copy)?$/i))) {
    const r = compileFn(`When you next cast an instant or sorcery spell this turn, copy that spell${m[1] || ''}.`, { sourceName });
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'delay' ? r : null;
  }
  if ((m = s.match(/^put up to (one|two|three|four|five) target cards? from your graveyard on the bottom of your library in any order$/i))) {
    const r = compileFn(`Return up to ${m[1]} target cards from your graveyard to your hand.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'graveyard-to-hand-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-multi' || r.requirements[0].filter) return null;
    return done([{ kind: 'b180B-gy-bottom', bind: r.effects[0].bind }], r.requirements);
  }
  if (/^each player discards a card\. then you draw a card for each card type among cards discarded this way$/i.test(s)) {
    const r = compileFn('Each player discards a card.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'discard' || !r.effects[0].cardsBind) return null;
    return done([r.effects[0], { kind: 'b180B-draw-types', bind: r.effects[0].cardsBind }], r.requirements);
  }
  if ((m = s.match(/^(look at the top \w+ cards of your library\. you may put a creature card from among them onto the battlefield\.) if that card has mana value (\d+) or less, it enters with (one|two|three) additional \+1\/\+1 counters? on it\. (put the rest on the bottom of your library in a random order)$/i))) {
    const r = compileFn(`${m[1]} ${m[4]}.`, { sourceName });
    const d = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || d.kind !== 'dig' || d.picks?.length !== 1 || d.picks[0].to !== 'battlefield' || d.picks[0].max !== 1) return null;
    return done([d, { kind: 'b180B-small-counters', bind: d.bind, mv: Number(m[2]), amount: NUM[m[3].toLowerCase()] }], r.requirements);
  }
  if ((m = s.match(/^exile the top (three|two|four) cards of your library\. you may play those cards this turn\. at the beginning of the next end step, if any of those cards remain exiled, put them into your graveyard, then create a 0\/1 colorless eldrazi spawn creature token for each card put into your graveyard this way\. those tokens have "sacrifice this token: add \{c\}\.?"$/i))) {
    const r = compileFn(`Exile the top ${m[1]} cards of your library. You may play those cards this turn.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'impulse' || r.effects[0].until !== 'turn' || r.requirements.length) return null;
    return done([r.effects[0], { kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b180B-sweep-spawn', fromBind: '__recent' }], requirements: [] }]);
  }
  // Lair of the Hydra: ops.js asks for at least 1 when the ability says so.
  if (/^until end of turn, this land becomes an x\/x green hydra creature\. it's still a land\. x can't be 0$/i.test(s)) return compileFn("Until end of turn, this land becomes an X/X green Hydra creature. It's still a land.", { sourceName });
  // Volatile Stormdrake
  if (/^exchange control of this creature and target creature an opponent controls\. if you do, you get \{e\}\{e\}\{e\}\{e\}, then sacrifice that creature unless you pay an amount of \{e\} equal to its mana value$/i.test(s))
    return done([{ kind: 'b134B-exchange-control', a: 'sourceId', b: 'target0' }, { kind: 'b180B-drake', bind: 'target0', pay: 'drakePay0', gain: 4 }],
      [target('target0', 'target creature an opponent controls'), { kind: 'yes-no', bind: 'drakePay0', label: 'Pay {E} equal to its mana value to keep the creature? (No sacrifices it.)' }]);
  if (/^(?:you may )?have up to one target creature block it this combat if able$|^up to one target creature blocks it this combat if able$/i.test(s))
    return done([{ kind: 'b180B-blocks-it', bind: 'target0', optionalTarget: true }], [target('target0', 'target creature', { optional: true })]);
  // --- copies
  if ((m = s.match(/^(you may )?have (.+?) become a copy of it until end of turn, except its name is (.+?) and it's legendary in addition to its other types$/i)) && isSelf(m[2], sourceName) && isSelf(m[3], sourceName))
    return maybe(!!m[1], [{ kind: 'b180B-copy', from: 'eventCard', keepName: true, legendary: true }], [], 'Become a copy of it until end of turn?');
  if ((m = s.match(/^(you may )?have (.+?) become a copy of another target creature you control until end of turn, except its name is (.+?)\. if you do, (.+?) and that creature each get \+(\d+)\/\+(\d+) and gain haste until end of turn and attack this turn if able$/i)) && isSelf(m[2], sourceName) && isSelf(m[3], sourceName) && isSelf(m[4], sourceName))
    return maybe(!!m[1], [{ kind: 'b180B-copy', bind: 'target0', keepName: true }, { kind: 'b180B-both-attack', bind: 'target0', power: Number(m[5]), toughness: Number(m[6]) }],
      [target('target0', 'target creature you control', { notSource: true })], 'Become a copy of that creature until end of turn?');
  if (/^target artifact you control becomes a copy of another target artifact or creature you control until end of turn, except it's an artifact in addition to its other types$/i.test(s))
    return done([{ kind: 'b180B-copy', on: 'target0', bind: 'target1', artifact: true }], [target('target0', 'target artifact you control'), target('target1', 'target artifact or creature you control', { excludeBind: 'target0' })]);
  if (/^this creature becomes a copy of target creature card in your graveyard with mana value x, except it has flying and this ability(\. activate only as a sorcery)?$/i.test(s))
    return done([{ kind: 'b180B-copy', bind: 'grave0', card: true, lasting: true, flying: true, keepAbility: '{X}: This creature becomes a copy of target creature card in your graveyard with mana value X, except it has flying and this ability. Activate only as a sorcery.' }],
      [{ kind: 'graveyard-target', bind: 'grave0', scope: 'target creature card in your graveyard with mana value X', label: 'target creature card in your graveyard with mana value X' }, { kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }]);
  return null;
}
const withType = (chooses, effects) => (chooses ? done([{ kind: 'choose-creature-type', bind: 'creatureType0' }, ...effects], [{ kind: 'creature-type-choice', bind: 'creatureType0', label: 'Choose a creature type' }]) : done(effects));
const maybe = (may, effects, requirements, label) => (may ? done([{ kind: 'condition', test: 'chosen', bind: 'b180Bmay', skip: effects.length }, ...effects], [{ kind: 'yes-no', bind: 'b180Bmay', label }, ...requirements]) : done(effects, requirements));

/** Single sentences (effects.js compileSingleClauseRaw). */
export function compileMoreB180B(c, at) {
  let m;
  if ((m = norm(c).match(/^if there are (fifteen) or more artifact cards in your graveyard, target opponent loses the game$/i))) {
    const bind = `player${at}`;
    return done([{ kind: 'b180B-lose-if-artifacts', bind, count: 15 }], [{ kind: 'player', bind, scope: 'opponent', label: 'target opponent' }]);
  }
  return null;
}

/** "becomes a copy of <def>" on the battlefield card `card` (the engine's copyDef overlay; phase.js ends it at cleanup unless lasting). */
function becomeCopy(game, card, base, effect, own) {
  const keywords = [...(base.keywords || [])];
  let oracleText = String(base.oracleText || ''), typeLine = String(base.typeLine || '');
  if (effect.flying && !keywords.some(k => /^flying$/i.test(k))) { keywords.push('Flying'); oracleText = ['Flying', oracleText].filter(Boolean).join('\n'); }
  if (effect.keepAbility) oracleText = [oracleText, effect.keepAbility].filter(Boolean).join('\n');
  if (effect.legendary && !/\bLegendary\b/.test(typeLine)) typeLine = `Legendary ${typeLine}`;
  if (effect.artifact && !/\bArtifact\b/.test(typeFront(base))) typeLine = /\bLegendary\b/.test(typeLine) ? typeLine.replace('Legendary', 'Legendary Artifact') : `Artifact ${typeLine}`;
  card.copyDef = { ...base, definitionId: card.definitionId, keywords, oracleText, typeLine, ...(effect.keepName ? { name: own.name } : {}) };
  if (effect.lasting) delete card.copyUntilTurn; else card.copyUntilTurn = game.turnNumber;
}

/** Effects made here (effects.js dispatches every kind that starts with "b180B-" to this function). */
export function applyB180B(game, controllerId, effect, bindings, notes, emit) {
  const k = effect.kind;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const nm = c => definitionFor(game, c)?.name || 'a card';
  const run = list => { notes.push(...(applyEffects(game, controllerId, list, { ...bindings, onEvent: emit, skipEffects: 0 }) || [])); };
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...extra, onEvent: emit });
  if (k === 'b180B-lose-if-artifacts') {
    const n = (me?.deck?.graveyard || []).filter(c => /\bArtifact\b/.test(typeFront(definitionFor(game, c)))).length;
    const p = (game.players || []).find(q => q.playerId === bindings[effect.bind]);
    if (n < effect.count) { notes.push(`Only ${n} artifact card${n === 1 ? '' : 's'} in your graveyard.`); return; }
    if (!p || p.eliminated) return;
    p.counters = p.counters || {}; p.counters.lostGame = 'Mirrodin Besieged';
    notes.push(`${p.displayName} loses the game.`);
    return;
  }
  if (k === 'b180B-shrink-not-type') {
    const type = chosenType(game, bindings);
    if (!type) { notes.push('No creature type was chosen.'); return; }
    let n = 0;
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      const d = definitionFor(game, c);
      if (!isCreatureNow(game, c, d) || ofType(d, type)) continue;
      c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'pt', power: effect.power, toughness: effect.toughness, expires: 'cleanup' }];
      n++;
    }
    notes.push(`${n} creature${n === 1 ? '' : 's'} that aren't ${type}s get ${effect.power}/${effect.toughness} until end of turn.`);
    return;
  }
  if (k === 'b180B-return-type') {
    const type = chosenType(game, bindings);
    const ids = (me?.deck?.graveyard || []).filter(c => { const d = definitionFor(game, c); return isCreatureDef(d) && ofType(d, type); }).map(c => c.instanceId);
    for (const id of ids) move(id, 'battlefield', { controllerId });
    notes.push(`${ids.length} ${type || ''} creature card${ids.length === 1 ? '' : 's'} return${ids.length === 1 ? 's' : ''} to the battlefield.`);
    return;
  }
  if (k === 'b180B-summon-type') {
    const type = chosenType(game, bindings);
    const x = (me?.deck?.battlefield || []).filter(c => { const d = definitionFor(game, c); return isCreatureNow(game, c, d) && ofType(d, type); }).length;
    const lib = me?.deck?.remainingLibrary || [], hits = [];
    if (x) for (const c of lib) { const d = definitionFor(game, c); if (isCreatureDef(d) && ofType(d, type)) hits.push(c.instanceId); if (hits.length === x) break; }
    for (const id of hits) move(id, 'battlefield', { controllerId });
    if (x) { const l = me.deck.remainingLibrary; for (let j = l.length - 1; j > 0; j--) { const r = Math.floor(Math.random() * (j + 1)); [l[j], l[r]] = [l[r], l[j]]; } emit({ type: 'library-shuffled', playerId: controllerId, controllerId }); }
    notes.push(x ? `${hits.length} ${type} creature card${hits.length === 1 ? '' : 's'} put onto the battlefield (X is ${x}); the library is shuffled.` : `You control no ${type}s: X is 0.`);
    return;
  }
  if (k === 'b180B-swamp-pump') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) { notes.push('That creature is no longer on the battlefield.'); return; }
    const x = (me?.deck?.battlefield || []).filter(c => /(?<![\w-])Swamp(?![\w-])/.test(String(definitionFor(game, c)?.typeLine || ''))).length;
    const n = bindings[effect.up] === true || bindings[effect.up] === 'yes' ? x : -x;
    run([{ kind: 'pump', targetId: h.card.instanceId, power: n, toughness: n, expires: 'cleanup' }]);
    return;
  }
  if (k === 'b180B-gy-bottom') {
    let n = 0;
    for (const id of [].concat(bindings[effect.bind] || [])) {
      if (!(me?.deck?.graveyard || []).some(c => c.instanceId === id)) continue;
      move(id, 'library');
      const lib = me.deck.remainingLibrary, i = lib.findIndex(c => c.instanceId === id);
      if (i >= 0) lib.push(...lib.splice(i, 1));
      n++;
    }
    notes.push(`${n} card${n === 1 ? '' : 's'} put on the bottom of the library.`);
    return;
  }
  if (k === 'b180B-draw-types') {
    const cards = [].concat(bindings[effect.bind] || []).flatMap(v => (typeof v === 'string' ? [v] : Object.values(v || {}).flat()));
    const types = new Set();
    for (const id of cards) { const h = locateCardInGame(game, id); if (!h) continue; const front = typeFront(definitionFor(game, h.card)); for (const t of CARD_TYPES) if (new RegExp(`\\b${t}\\b`).test(front)) types.add(t); }
    notes.push(`${types.size} card type${types.size === 1 ? '' : 's'} among the discarded cards.`);
    if (types.size) run([{ kind: 'draw', scope: 'you', amount: types.size }]);
    return;
  }
  if (k === 'b180B-small-counters') {
    for (const id of [].concat(bindings[effect.bind]?.groups?.[0] || [])) {
      const h = onField(game, id), d = h ? definitionFor(game, h.card) : null;
      if (h && Number(d?.manaValue ?? d?.cmc ?? 0) <= effect.mv) run([{ kind: 'counter', targetId: id, counter: '+1/+1', amount: effect.amount }]);
    }
    return;
  }
  if (k === 'b180B-sweep-spawn') {
    let n = 0;
    for (const id of effect.ids || []) {
      const h = locateCardInGame(game, id);
      if (!h || h.zone !== 'exile' || !h.card.playPermission) continue;   // played, or moved since
      move(id, 'graveyard'); n++;
    }
    notes.push(`${n} exiled card${n === 1 ? '' : 's'} put into the graveyard.`);
    if (n) run([{ kind: 'create-token', amount: n, power: 0, toughness: 1, name: 'Spawn', typeLine: 'Token Creature — Eldrazi Spawn', keywords: [], colors: [], oracleText: 'Sacrifice this token: Add {C}.' }]);
    return;
  }
  if (k === 'b180B-drake') {
    if (bindings.__notDone) return;
    me.counters = me.counters || {};
    me.counters.energy = Number(me.counters.energy || 0) + effect.gain;
    notes.push(`${me.displayName} gets ${effect.gain} energy.`);
    const h = onField(game, bindings[effect.bind]);
    if (!h) return;
    const d = definitionFor(game, h.card), mv = Number(d?.manaValue ?? d?.cmc ?? 0);
    if ((bindings[effect.pay] === true || bindings[effect.pay] === 'yes') && me.counters.energy >= mv) { me.counters.energy -= mv; notes.push(`${me.displayName} pays ${mv} energy and keeps ${nm(h.card)}.`); return; }
    run([{ kind: 'sacrifice', targetId: h.card.instanceId }]);
    return;
  }
  if (k === 'b180B-blocks-it') {
    const blocker = onField(game, bindings[effect.bind]), attacker = onField(game, bindings.eventCard);
    if (!blocker || !attacker) return;
    blocker.card.temporaryEffects = [...(blocker.card.temporaryEffects || []), { kind: 'forced-block', attackerId: attacker.card.instanceId, expires: 'end-combat' }];
    notes.push(`${nm(blocker.card)} blocks ${nm(attacker.card)} this combat if able.`);
    return;
  }
  if (k === 'b180B-copy') {
    bindings.__notDone = true;
    const on = onField(game, effect.on ? bindings[effect.on] : bindings.sourceId);
    const from = locateCardInGame(game, effect.from === 'eventCard' ? bindings.eventCard : [].concat(bindings[effect.bind] || [])[0]);
    if (!on || !from || from.card.instanceId === on.card.instanceId || from.zone !== (effect.card ? 'graveyard' : 'battlefield')) { notes.push('Nothing is copied.'); return; }
    const own = definitionFor(game, on.card), base = copyableDef(game, from.card);
    becomeCopy(game, on.card, base, effect, own);
    bindings.__notDone = false;
    notes.push(`${own.name} becomes a copy of ${base.name}${effect.lasting ? '' : ' until end of turn'}.`);
    return;
  }
  if (k === 'b180B-both-attack') {
    if (bindings.__notDone) return;
    for (const id of new Set([bindings.sourceId, bindings[effect.bind]])) {
      const h = onField(game, id);
      if (!h) continue;
      run([{ kind: 'pump', targetId: id, power: effect.power, toughness: effect.toughness, expires: 'cleanup' },
        { kind: 'grant-keyword', targetId: id, keyword: 'haste', enabled: true, expires: 'cleanup' },
        { kind: 'combat-restriction', targetId: id, restriction: 'must-attack', expires: 'cleanup' }]);
    }
  }
}
const isCreatureNow = (game, c, d) => isCreatureDef(d) || (c.temporaryEffects || []).some(e => e.kind === 'animate' && (e.addTypes || []).includes('Creature'));

const ANCHOR = /(?:^|\n)As [^.\n]*? enters(?: the battlefield)?, choose ([A-Z]\w+) or ([A-Z]\w+)\./;
const bulletB180B = (oracle, word) => String(oracle || '').split('\n').find(l => new RegExp(`^•\\s*${word}\\s*[—-]\\s*`).test(l));
/** The two anchor words and their lines, or null (both must have a "• Word — …" line). */
export function anchorLinesB180B(def) {
  const oracle = String(def?.oracleText || ''), m = oracle.match(ANCHOR);
  if (!m) return null;
  const rows = [m[1], m[2]].map(word => ({ word, line: bulletB180B(oracle, word) }));
  return rows.every(r => r.line) ? rows.map(r => ({ word: r.word, text: r.line.replace(/^•\s*\w+\s*[—-]\s*/, '') })) : null;
}
/** Every line is a triggered ability, so the choice covers the whole card (a static line under a word is not gated).
 *  Frontier Siege stays by hand: "you may have it fight" runs with the Siege itself as the fighter, not the creature that entered. */
export const anchorAllTriggersB180B = def => !!anchorLinesB180B(def)?.every(r => /^(?:At|When|Whenever)\b/.test(r.text) && !/\bhave it fight\b/i.test(r.text));
/** triggers.js: this ability is printed under the word that was not chosen. */
export function anchorBlockedB180B(card, def, ability) {
  const chosen = card?.entry?.anchor;
  if (!chosen) return false;
  const rows = anchorLinesB180B(def);
  if (!rows) return false;
  const effect = String(ability?.effect || '').slice(0, 30);
  const under = effect ? rows.filter(r => r.text.includes(effect) && r.text.startsWith(String(ability.trigger || '').slice(0, 12))) : [];
  return under.length > 0 && !under.some(r => r.word === chosen);
}
