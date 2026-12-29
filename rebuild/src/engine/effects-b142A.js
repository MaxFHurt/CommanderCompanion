// Phase 14 batch 32 (agent A): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Aether Tradewinds ("Return target permanent you control and target permanent you don't control to their owners' hands.")
//  - Foul Renewal (return a creature card, then "-X/-X … where X is the toughness of the card returned this way")
//  - Practiced Tactics (damage equal to twice the number of creatures in your party)
//  - Arden Angel ("Roll a four-sided die. If the result is 1, return … from your graveyard to the battlefield.")
//  - Porcelain Zealot ("If that creature has toxic, instead it gets +2/+2": the leading "instead" is moved to the end)
//  - Scepter of Empires ("… if you control artifacts named A and B")
//  - Jeskai Infiltrator (exile it and the top card in a pile, shuffle, manifest both)
//  - Vraska, Regal Gorgon ("For each creature card in your graveyard, put a +1/+1 counter on each creature you control")
//  - Charging Cinderhorn (fury counter, then damage equal to the fury counters to that player)
//  - Urgoros, the Empty One (random discard, "If the player can't, you draw a card")
//  - Moon Girl and Devil Dinosaur (base power and toughness 6/6 and trample, by name)
//  - Seeds of Innocence (destroy all artifacts; each destroyed artifact's controller gains life equal to its mana value)
import { effectivePower, effectiveToughness } from './combat.js';
import { locateCardInGame, definitionFor, moveCard, parseCondition } from './effects.js';
import { parseDescB113 } from './effects-b113.js';
import { faceDownDefinition, FACE_DOWN_ID } from './face-down.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const SIDES = { four: 4, six: 6, eight: 8, ten: 10, twelve: 12, twenty: 20 };
const isSelf = (w, sourceName) => /^(?:this (?:creature|card|permanent|artifact|spell))$/i.test(w) || (!!sourceName && (w === sourceName || w === String(sourceName).split(',')[0].trim()));

// "If X, instead Y." -> "If X, Y instead." so the existing "instead" reader takes it (Porcelain Zealot).
export function rewriteB142A(text) {
  if (typeof text !== 'string') return text;
  return text.replace(/(^|\. )(If [^,.]+), instead ((?:it|that creature|that permanent) [^.]+)\./g, (_, a, cond, rest) => `${a}${cond}, ${rest} instead.`);
}

// "For each creature card in your graveyard, put a +1/+1 counter on each creature you control." (Vraska, Regal Gorgon)
const FOR_EACH_COUNTERS = /^for each ((?:creature|artifact|land|enchantment) cards? in your graveyard|creature you control), (put a \+1\/\+1 counter on each creature you control)\.?$/i;

export function wholeB142A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // A leading "if <condition>, " (a trigger's intervening if) wraps what my readers below produce (Arden Angel, Charging Cinderhorn).
  if ((m = s.match(/^if (.+?), ((?:roll|put) .+)$/i)) && !/^(?:you|they|it)\b.*\bdo\b/i.test(m[1])) {
    const nm = String(sourceName || '').split(',')[0].trim();
    const cond = parseCondition(nm ? m[1].split(nm).join('this card') : m[1]);
    const rest = cond && wholeB142A(m[2], compileFn, sourceName);
    if (rest && rest.supported && !rest.requirements.length) return { ...rest, effects: [{ kind: 'condition', ...cond, skip: rest.effects.length }, ...rest.effects] };
    return null;
  }
  // Leyline Dowser: one card is milled, so there is nothing to choose between: a yes/no for "you may", then the card (if it fits) goes to hand.
  if ((m = s.match(/^mill (?:a|one) card\. you may put an? ((?:instant|sorcery|land|creature|artifact|enchantment)(?: or (?:instant|sorcery|land|creature|artifact|enchantment))*) card milled this way into your hand\.?$/i))) {
    const words = m[1].toLowerCase().split(' or ');
    return { effects: [{ kind: 'mill', scope: 'you', amount: 1 }, { kind: 'b142A-milled-to-hand', bind: 'mayB142A', words }], unsupported: [], supported: true, requirements: [
      { kind: 'yes-no', bind: 'mayB142A', label: `Put the milled card into your hand if it is ${words.length > 1 ? 'an' : /^[aeiou]/.test(words[0]) ? 'an' : 'a'} ${words.join(' or ')} card?` }] };
  }
  // Spellbinding Soprano: every spell of those kinds this turn (not a one-shot: it is not used up).
  if ((m = s.match(/^((?:instant|sorcery|creature|artifact|enchantment|noncreature)(?: and (?:instant|sorcery|creature|artifact|enchantment|noncreature))?) spells you cast this turn cost \{(\d+)\} less to cast\.?$/i))) {
    const kinds = m[1].toLowerCase().split(' and ');
    if (kinds.includes('noncreature') && kinds.length > 1) return null;
    return { effects: [{ kind: 'b142A-cost-less-turn', amount: Number(m[2]), types: kinds.includes('noncreature') ? '' : kinds.map(k => k[0].toUpperCase() + k.slice(1)).join('|'), noncreature: kinds.includes('noncreature') }], requirements: [], unsupported: [], supported: true };
  }
  // Galion, Elvenking's Butler: the base power and toughness are the source's values when the ability resolves.
  if ((m = s.match(/^choose up to one other target creature you control\. its base power and toughness become equal to ([^.]+?)'s power and toughness until end of turn\.?$/i)) && isSelf(m[1], sourceName))
    return { effects: [{ kind: 'b142A-copy-pt', bind: 'target0' }], unsupported: [], supported: true, requirements: [
      { kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control', optional: true, notSource: true }] };
  // Telemin Performance: the opponent's library is revealed until the card is found; the rest go to their graveyard.
  if ((m = s.match(/^target opponent reveals cards from the top of their library until they reveal an? (creature|artifact|enchantment|land|planeswalker) card\. that player puts all non\1 cards revealed this way into their graveyard, then you put the \1 card onto the battlefield under your control\.?$/i)))
    return { effects: [{ kind: 'b142A-reveal-steal', word: m[1].toLowerCase(), playerBind: 'player0' }], unsupported: [], supported: true, requirements: [
      { kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }] };
  // Aether Tradewinds: two separate targets, each returned to its own owner's hand.
  if ((m = s.match(/^return target (permanent|creature|artifact|nonland permanent) you control and target \1 you don't control to their owners' hands\.?$/i))) {
    const w = m[1].toLowerCase();
    return { effects: [{ kind: 'bounce', bind: 'target0' }, { kind: 'bounce', bind: 'target1' }], unsupported: [], supported: true, requirements: [
      { kind: 'target', bind: 'target0', scope: `target ${w} you control`, label: `target ${w} you control` },
      { kind: 'target', bind: 'target1', scope: `target ${w} you don't control`, label: `target ${w} you don't control` }] };
  }
  // Foul Renewal: the toughness is read from the card that was returned (rememberLast sets __lastToughness).
  if (/^return target creature card from your graveyard to your hand\. target creature gets -x\/-x until end of turn, where x is the toughness of the card returned this way\.?$/i.test(s)) {
    return { effects: [{ kind: 'return-from-graveyard', bind: 'grave0', to: 'hand' }, { kind: 'b142A-shrink-last', bind: 'target1' }], unsupported: [], supported: true, requirements: [
      { kind: 'graveyard-target', bind: 'grave0', scope: 'target creature card in your graveyard', label: 'target creature card in your graveyard' },
      { kind: 'target', bind: 'target1', scope: 'target creature', label: 'target creature' }] };
  }
  // Practiced Tactics: "twice the number of creatures in your party" (up to one each of Cleric, Rogue, Warrior, Wizard).
  if ((m = s.match(/^choose target attacking or blocking creature\. (this spell|[A-Z][^.]*?) deals damage to that creature equal to (twice|the) the number of creatures in your party\.?$/i)) && isSelf(m[1], sourceName)) {
    return { effects: [{ kind: 'damage', amount: { kind: 'b142A-party', mult: /twice/i.test(m[2]) ? 2 : 1 }, bind: 'target0', sourceName }], unsupported: [], supported: true, requirements: [
      { kind: 'target', bind: 'target0', scope: 'target attacking or blocking creature', label: 'target attacking or blocking creature' }] };
  }
  // Arden Angel: "Roll a four-sided die. If the result is 1, return … from your graveyard to the battlefield."
  if ((m = s.match(/^roll (?:a d(\d+)|a (four|six|eight|ten|twelve|twenty)-sided die)\. if the result is (\d+)(?: or (higher|more|lower|less))?, return ([^.]+?) from your graveyard to the battlefield\.?$/i)) && isSelf(m[5], sourceName)) {
    const sides = m[1] ? Number(m[1]) : SIDES[m[2].toLowerCase()], n = Number(m[3]);
    if (!sides || n < 1 || n > sides) return null;
    const lo = /higher|more/i.test(m[4] || '') ? n : /lower|less/i.test(m[4] || '') ? 1 : n, hi = /lower|less/i.test(m[4] || '') ? n : /higher|more/i.test(m[4] || '') ? sides : n;
    const r = compileFn('Return this card from your graveyard to the battlefield.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-self-graveyard' || r.requirements.length) return null;
    return { effects: [{ kind: 'roll-die', sides }, { kind: 'b142A-if-roll', lo, hi, effects: r.effects }], requirements: [], unsupported: [], supported: true };
  }
  // Jeskai Infiltrator: the pile is shuffled, so both cards are manifested (order does not matter).
  if (/^exile (?:it|this creature) and the top card of your library in a face-down pile, shuffle that pile, then manifest those cards\.?$/i.test(s))
    return { effects: [{ kind: 'b142A-pile-manifest' }], requirements: [], unsupported: [], supported: true };
  // Charging Cinderhorn: the damage is dealt to the player whose end step it is (that player = eventPlayer).
  if ((m = s.match(/^put a (\w+) counter on (this creature|[A-Z][^.]*?)\. then (?:this creature|[A-Z][^.]*?) deals damage equal to the number of \1 counters on it to that player\.?$/i)) && isSelf(m[2], sourceName)) {
    const r = compileFn(`Put a ${m[1]} counter on this creature. This creature deals damage to that player equal to the number of ${m[1]} counters on this creature.`, { sourceName });
    const e = r?.effects || [];
    if (!ok(r) || e.length !== 3 || e[0].kind !== 'counter' || e[1].kind !== 'set-x' || e[2].kind !== 'damage' || e[2].bind !== 'eventPlayer' || r.requirements.length) return null;
    return r;
  }
  // Urgoros, the Empty One: a random discard that cannot happen (empty hand) draws a card for the controller instead.
  if (/^that player discards a card at random\. if the player can'?t, you draw a card\.?$/i.test(s)) {
    const r = compileFn('That player discards a card at random.', { sourceName });
    const e = r?.effects || [];
    if (!ok(r) || e.length !== 1 || e[0].kind !== 'b101-discard-random' || e[0].amount !== 1 || !e[0].forPlayerBind || r.requirements.length) return null;
    return { effects: [{ kind: 'b142A-discard-random-or-draw', playerBind: e[0].forPlayerBind }], requirements: [], unsupported: [], supported: true };
  }
  // Moon Girl and Devil Dinosaur: its own name (plural "they") is the creature itself.
  if ((m = s.match(/^until end of turn, ([^']+?)'s? base power and toughness become (\d+)\/(\d+) and (?:they|it) gains? (flying|trample|haste|vigilance|menace|lifelink|deathtouch|first strike|reach)\.?$/i)) && isSelf(m[1], sourceName)) {
    const r = compileFn(`Until end of turn, this creature has base power and toughness ${m[2]}/${m[3]} and gains ${m[4].toLowerCase()}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'animate' || r.effects[1].kind !== 'grant-keyword' || r.requirements.length) return null;
    return r;
  }
  // Vraska, Regal Gorgon: one counter on each creature you control per card.
  if ((m = s.match(FOR_EACH_COUNTERS)) && /^creature cards? in your graveyard$/i.test(m[1])) {
    const r = compileFn('Put a +1/+1 counter on each creature you control for each creature card in your graveyard.', { sourceName });
    const e = r?.effects || [];
    if (!ok(r) || e.length !== 2 || e[0].kind !== 'set-x' || e[1].kind !== 'counter-each' || e[1].scope !== 'you' || e[1].amount !== 'X' || r.requirements.length) return null;
    return r;
  }
  // Seeds of Innocence: only artifacts that were actually destroyed give life (an indestructible one stays and gives none).
  if (/^destroy all artifacts\. they can't be regenerated\. the controller of each of those artifacts gains life equal to its mana value\.?$/i.test(s)) {
    const r = compileFn("Destroy all artifacts. They can't be regenerated.", { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'zone-each' || r.requirements.length) return null;
    return { effects: [{ kind: 'b142A-destroy-gain', inner: r.effects[0] }], requirements: [], unsupported: [], supported: true };
  }
  return null;
}

// "you control artifacts named A and B" (Scepter of Empires): both names, one artifact each.
export function parseConditionB142A(t0) {
  const t = norm(t0);
  if (/^no creatures attacked this turn$/i.test(t)) return { test: 'b142A-no-attack' };   // Charging Cinderhorn
  const m = t.match(/^you control (artifact|creature|enchantment|permanent)s named (.+?) and (.+)$/i);
  if (!m) return null;
  const alts = parseDescB113(m[1].toLowerCase());
  if (!alts) return null;
  const one = name => ({ test: 'b114-control', q: { op: 'ge', n: 1, another: false }, spec: { alts, extra: { named: name.trim() } }, other: false, iv: true });
  return { test: 'b114-and', parts: [one(m[2]), one(m[3])], iv: true };
}

// Party: the most of Cleric, Rogue, Warrior, Wizard that distinct creatures you control can fill (a creature fills one slot).
export { partySize as partySizeB188B };   // b188B: Acquisitions Expert
function partySize(game, controllerId) {
  const SLOTS = ['cleric', 'rogue', 'warrior', 'wizard'];
  const p = (game.players || []).find(x => x.playerId === controllerId);
  const masks = [];
  for (const c of p?.deck?.battlefield || []) {
    const d = definitionFor(game, c);
    const tl = String(d?.typeLine || '');
    if (!/\bCreature\b/.test(tl)) continue;
    const sub = tl.split('—')[1] || '';
    let mk = 0;
    SLOTS.forEach((w, i) => { if (new RegExp(`\\b${w}\\b`, 'i').test(sub)) mk |= 1 << i; });
    if (mk) masks.push(mk);
  }
  let reach = new Set([0]);
  for (const mk of masks) {
    const next = new Set(reach);
    for (const filled of reach) for (let i = 0; i < 4; i++) if ((mk >> i) & 1 && !((filled >> i) & 1)) next.add(filled | (1 << i));
    reach = next;
  }
  return Math.max(...[...reach].map(x => [0, 1, 2, 3].filter(i => (x >> i) & 1).length));
}
export function amountB142A(game, controllerId, amount) {
  if (amount.kind === 'b142A-party') return partySize(game, controllerId) * (amount.mult || 1);
  return 0;
}

export function manifestInto(game, who, id, emit, bindings) {   // b185A: exported (Ghastly Conscription)
  const real = locateCardInGame(game, id)?.card;
  if (!real) return;
  const d = definitionFor(game, real);
  moveCard(game, id, 'battlefield', { controllerId: who.playerId, onEvent: emit });
  bindings.lastCreated = [...(bindings.lastCreated || []), id];
  game.cardDefinitions[FACE_DOWN_ID] = game.cardDefinitions[FACE_DOWN_ID] || faceDownDefinition('manifest');
  real.realDefinitionId = real.definitionId; real.definitionId = FACE_DOWN_ID; real.faceDownKind = 'manifest';
  real.castFlags = { turnUpCost: /\bCreature\b/.test(d?.typeLine || '') ? d?.manaCost || null : null };
}

/** casting.js: generic mana taken off every spell of the kinds named by "<kind> spells you cast this turn cost {N} less". */
export function lessAllB142A(player, def) {
  let n = 0;
  const tl = String(def?.typeLine || '').split('—')[0];
  for (const x of player?.temporaryPermissions || []) {
    if (x?.kind !== 'b142A-cost-less-turn') continue;
    if (x.noncreature ? /\bCreature\b/.test(tl) : x.types && !new RegExp(`\\b(?:${x.types})\\b`).test(tl)) continue;
    n += Number(x.amount || 0);
  }
  return n;
}

export function applyB142A(game, controllerId, effect, bindings, notes, emit, applyFn) {
  const who = (game.players || []).find(p => p.playerId === controllerId);
  if (effect.kind === 'b142A-cost-less-turn') {
    if (who) who.temporaryPermissions = [...(who.temporaryPermissions || []), { kind: 'b142A-cost-less-turn', amount: effect.amount, types: effect.types || '', noncreature: !!effect.noncreature, expires: 'cleanup' }];
    notes.push(`Those spells cost {${effect.amount}} less this turn.`);
    return true;
  }
  if (effect.kind === 'b142A-milled-to-hand') {
    if (bindings[effect.bind] !== true) return true;
    const log = (bindings.__log || []).filter(e => e.type === 'mill' && e.playerId === controllerId && e.sourceId);
    for (const e of log) {
      const hit = locateCardInGame(game, e.sourceId);
      if (!hit || hit.zone !== 'graveyard') continue;
      const tl = String(definitionFor(game, hit.card)?.typeLine || '').split('—')[0];
      if (effect.words.some(w => new RegExp(`\\b${w}\\b`, 'i').test(tl))) { moveCard(game, e.sourceId, 'hand', { onEvent: emit }); notes.push('The milled card is put into hand.'); }
    }
    return true;
  }
  if (effect.kind === 'b142A-copy-pt') {
    const id = bindings[effect.bind], src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    if (!id || !src || src.zone !== 'battlefield' || !locateCardInGame(game, id)) return true;
    const d = definitionFor(game, src.card);
    applyFn([{ kind: 'animate', bind: effect.bind, power: String(effectivePower(src.card, d, game)), toughness: String(effectiveToughness(src.card, d, game)), addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }]);
    return true;
  }
  if (effect.kind === 'b142A-reveal-steal') {
    const opp = (game.players || []).find(p => p.playerId === bindings[effect.playerBind]);
    if (!opp || !who) return true;
    const re = new RegExp(`\\b${effect.word}\\b`, 'i');
    const lib = opp.deck.remainingLibrary || [], revealed = [];
    let found = null;
    for (const c of lib.slice()) { revealed.push(c); if (re.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])) { found = c; break; } }
    for (const c of revealed) if (c !== found) moveCard(game, c.instanceId, 'graveyard', { onEvent: emit });
    if (found) moveCard(game, found.instanceId, 'battlefield', { controllerId, onEvent: emit });
    notes.push(`${opp.displayName} reveals ${revealed.length} card${revealed.length === 1 ? '' : 's'}${found ? `; ${who.displayName} puts the ${effect.word} onto the battlefield` : ' (none was found)'}.`);
    return true;
  }
  if (effect.kind === 'b142A-shrink-last') {
    const n = Number(bindings.__lastToughness || 0), id = bindings[effect.bind];
    if (id && n > 0) applyFn([{ kind: 'pump', bind: effect.bind, power: -n, toughness: -n, expires: 'cleanup' }]);
    return true;
  }
  if (effect.kind === 'b142A-if-roll') {
    const r = Number(bindings.dieResult);
    if (r >= effect.lo && r <= effect.hi) applyFn(effect.effects);
    return true;
  }
  if (effect.kind === 'b142A-pile-manifest') {
    if (!who) return true;
    const ids = [];
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    if (src && src.zone === 'battlefield' && !src.card.token) { moveCard(game, bindings.sourceId, 'exile', { onEvent: emit }); ids.push(bindings.sourceId); }
    const top = who.deck.remainingLibrary[0];
    if (top) { moveCard(game, top.instanceId, 'exile', { onEvent: emit }); ids.push(top.instanceId); }
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }   // the pile is shuffled
    for (const id of ids) if (locateCardInGame(game, id)?.zone === 'exile') manifestInto(game, who, id, emit, bindings);
    notes.push(`${who.displayName} manifests ${ids.length} card${ids.length === 1 ? '' : 's'}.`);
    return true;
  }
  if (effect.kind === 'b142A-discard-random-or-draw') {
    const pid = bindings[effect.playerBind];
    const p = (game.players || []).find(x => x.playerId === pid);
    if (p && (p.deck?.hand || []).length) applyFn([{ kind: 'b101-discard-random', amount: 1, forPlayerBind: effect.playerBind }]);
    else applyFn([{ kind: 'draw', scope: 'you', amount: 1 }]);
    return true;
  }
  if (effect.kind === 'b142A-destroy-gain') {
    const snap = [];
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      const d = definitionFor(game, c);
      if (/\bArtifact\b/.test(String(d?.typeLine || ''))) snap.push({ id: c.instanceId, who: c.controllerId || p.playerId, mv: Math.max(0, Number(c.token ? 0 : d?.manaValue ?? d?.cmc ?? 0)) });
    }
    applyFn([effect.inner]);
    for (const s of snap) {
      const now = locateCardInGame(game, s.id);
      if (now?.zone === 'battlefield' || s.mv <= 0) continue;
      applyFn([{ kind: 'life', scope: 'target', playerId: s.who, amount: s.mv, deltaSign: 1 }]);
    }
    return true;
  }
  return false;
}

// "no creatures attacked this turn": nobody declared attackers this turn (game.attackedWithTurn is kept by triggers.js).
export function conditionHoldsB142A(game, controllerId, effect) {
  if (effect.test !== 'b142A-no-attack') return undefined;
  const tally = game.turnTally?.turn === game.turnNumber ? Object.values(game.turnTally.attacked || {}).some(v => (v || []).length) : false;
  const declared = Object.values(game.attackedWithTurn || {}).some(v => v?.turn === game.turnNumber && Number(v.n) > 0);
  return !(tally || declared);
}
