// Phase 14 batch 64 (agent A, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Wither and Bloom / Gollum's Bite / Geistblast: a spell followed by its own "{cost}, Exile this card from your graveyard: …" ability.
//    The graveyard ability is a separate activated ability (legal.js abilityZone); the spell's own text ends before it.
//  - Ray of Command: "…gain control of it until end of turn. … When you lose control of the creature, tap it." (phase.js taps it when control returns)
//  - Faces of the Past: "tap all untapped creatures that share a creature type with it or untap all tapped creatures that share a creature type with it."
//    (the controller picks tap or untap; "it" is the creature that died)
//  - Kaima: "goad each creature your opponents control that's enchanted by an Aura you control. Put a +1/+1 counter on SELF for each creature goaded this way."
//  - Angrath, Minotaur Pirate: "Destroy all creatures target opponent controls. SELF deals damage to that player equal to their total power." (counted AFTER the destroy)
//  - Rising Waters / Hokori: "that player untaps a land they control." (that player chooses the tapped land) and the static "Lands don't untap during their controllers' untap steps."
//    (also Choke, Back to Basics, Curse of Marit Lage: flow.js untap step asks landsDontUntapB174A)
//  - Steamcore Scholar / Thirst for Discovery / Arm-Mounted Anchor: "Draw N cards. Then discard M cards unless you discard <a basic land card | a Pirate card | an instant or sorcery card or a creature card with flying>."
//    (the b158A-discard-unless way: the cards about to be drawn are offered; the answer is applied by b158A-discard-unless)
//  - Cathedral Membrane: "When this creature dies during combat, it deals 6 damage to each creature it blocked this combat." (combat.js keeps the block assignments until the end of combat;
//    triggers.js only fires "dies during combat" in a combat phase)
//  - Energy Arc: "Untap any number of target creatures. Prevent all combat damage that would be dealt to and dealt by those creatures this turn." (combat.js 'card' prevention, one per target)
//  - Moment of Silence: "Target player skips their next combat phase this turn." (only bites on the active player's turn before combat: flow.js skipCombatTurn)
//  - Leave // Chance: "Return any number of target permanents you own to your hand." (the "any number of target … to their owners' hands" reading with the scope narrowed to what you own)
//  - Uncle's Musings: "Return up to X permanent cards from your graveyard to your hand, where X is the number of colors of mana spent to cast this spell. Exile SELF."
//    (chosen as it resolves, with no target; read as the targeted 'up to X target … cards' pick, which asks the same question and checks the cards are still there)
//  - Deem Inferior: "The owner of target nonland permanent puts it into their library second from the top or on the bottom." (the owner chooses)
import { definitionFor, locateCardInGame, moveCard, setTapped } from './effects.js';
import { effectivePower, cardHasKeyword } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const isSelf = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^(?:this (?:creature|spell|card|permanent|planeswalker)|test card)$/i.test(name) || name === full || name === short); };
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const battlefield = game => (game.players || []).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));

/** Creature types of a definition ('*' = Changeling). null when it is not a creature. */
function typesOfDef(d) {
  const tl = String(d?.typeLine || '');
  if (!/\bCreature\b/.test(tl)) return null;
  const after = tl.split(/—|-/).slice(1).join(' ').trim();
  const change = /\bchangeling\b/i.test(`${(d?.keywords || []).join(' ')} ${d?.oracleText || ''}`);
  return { change, types: after ? after.split(/\s+/).filter(Boolean) : [] };
}
const sharesType = (a, b) => !!a && !!b && (a.change || b.change ? (a.change || a.types.length > 0) && (b.change || b.types.length > 0) : a.types.some(t => b.types.includes(t)));

/** The static "Lands / Islands / Nonbasic lands don't untap during their controllers' untap steps": does it hold the card `c` right now? */
export function landsDontUntapB174A(game, c, def) {
  const tl = String(def?.typeLine || '');
  if (!/\bLand\b/.test(tl)) return false;
  for (const { c: src } of battlefield(game)) {
    const text = String(definitionFor(game, src)?.oracleText || '');
    for (const m of text.matchAll(/^(Lands|Islands|Swamps|Mountains|Forests|Plains|Nonbasic lands) don['\u2019]t untap during their controllers['\u2019] untap steps\.?$/gim)) {
      const w = m[1].toLowerCase();
      if (w === 'lands') return true;
      if (w === 'nonbasic lands') { if (!/\bBasic\b/.test(tl)) return true; continue; }
      if (new RegExp(`\\b${w.slice(0, -1)}\\b`, 'i').test(tl.split('\u2014')[1] || '')) return true;
    }
  }
  return false;
}

const NUMW = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const KW = ['flying', 'first strike', 'double strike', 'deathtouch', 'haste', 'hexproof', 'indestructible', 'lifelink', 'menace', 'reach', 'trample', 'vigilance'];
/** "a basic land card" / "a Pirate card" / "an instant or sorcery card or a creature card with flying" -> list of specs, or null. */
function parseDiscardSpecs(text) {
  const t = String(text || '').trim().replace(/\binstant or sorcery\b/gi, 'instant|sorcery');
  const alts = t.split(/ or (?=an? )/i), out = [];
  for (const a of alts) {
    let m = a.match(/^an? (basic land|instant\|sorcery|creature|land|artifact|enchantment|planeswalker) card(?: with (flying|first strike|double strike|deathtouch|haste|hexproof|indestructible|lifelink|menace|reach|trample|vigilance))?$/i);
    if (m) { out.push({ types: m[1].toLowerCase() === 'basic land' ? ['land'] : m[1].toLowerCase().split('|'), basic: /^basic/i.test(m[1]), kw: m[2] ? m[2].toLowerCase() : null }); continue; }
    m = a.match(/^an? ([A-Z][a-z]+) card$/);
    if (m && CREATURE_TYPES.includes(m[1])) { out.push({ sub: m[1] }); continue; }
    return null;
  }
  return out.length ? out : null;
}
const specLabel = specs => specs.map(x => x.sub ? `${x.sub}` : `${x.basic ? 'basic ' : ''}${x.types.join(' or ')}${x.kw ? ` with ${x.kw}` : ''}`).join(' or ');
function fitsSpecs(game, c, specs, defOf) {
  const d = defOf(game, c), tl = String(d?.typeLine || ''), front = tl.split('\u2014')[0], back = tl.split('\u2014')[1] || '';
  return specs.some(x => x.sub ? new RegExp(`\\b${x.sub}\\b`).test(back) : x.types.some(w => new RegExp(`\\b${w}\\b`, 'i').test(front)) && (!x.basic || /\bBasic\b/.test(front)) && (!x.kw || cardHasKeyword(c, d, x.kw, game)));
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB174A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- spell + its graveyard ability ----
  if ((m = (norm(text)).match(/^(.+?\.) ((?:\{[^}]+\})+), Exile this card from your graveyard: (.+)$/i))) {
    const front = c(m[1]), back = c(m[3].replace(/\s*Activate only as a sorcery\.?$/i, '').replace(/\.?$/, '.'));
    if (!ok(front) || !ok(back)) return null;
    return front;
  }

  // ---- Ray of Command ----
  if ((m = s.match(/^(untap target creature an opponent controls and gain control of it until end of turn\. that creature gains haste until end of turn)\. when you lose control of the creature, tap it$/i))) {
    const r = c(m[1] + '.');
    const g = ok(r) ? r.effects.find(e => e.kind === 'gain-control' && e.untilEndOfTurn) : null;
    if (!g || r.effects.length !== 3 || r.requirements.length !== 1) return null;
    return done([...r.effects, { kind: 'b174A-tap-on-revert', bind: g.bind }], r.requirements);
  }

  // ---- Faces of the Past ----
  if (/^tap all untapped creatures that share a creature type with it or untap all tapped creatures that share a creature type with it$/i.test(s))
    return done([{ kind: 'b174A-faces', choiceBind: 'facesB174A' }], [{ kind: 'b174A-tap-or-untap', bind: 'facesB174A', label: 'tap or untap' }]);

  // ---- Kaima ----
  if ((m = s.match(/^goad each creature your opponents control that's enchanted by an aura you control\. put a \+1\/\+1 counter on (.+?) for each creature goaded this way$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b174A-goad-enchanted' }, { kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 'X' }]);

  // ---- Angrath, Minotaur Pirate ----
  if ((m = s.match(/^(destroy all creatures target opponent controls)\. (.+?) deals damage to that player equal to their total power$/i)) && isSelf(m[2], sourceName)) {
    const r = c(m[1] + '.');
    const z = ok(r) ? r.effects[0] : null;
    if (!z || r.effects.length !== 1 || z.kind !== 'zone-each' || !z.destroy || !z.forPlayerBind || r.requirements.length !== 1) return null;
    return done([z, { kind: 'b174A-damage-total-power', playerBind: z.forPlayerBind, sourceName }], r.requirements);
  }

  // ---- Steamcore Scholar / Thirst for Discovery / Arm-Mounted Anchor ----
  if ((m = s.match(/^draw (a|one|two|three|four|five|six|seven) cards?\. then discard (a|one|two|three|four) cards? unless you discard (an? .+?)$/i)) && parseDiscardSpecs(m[3]) && !/^an? (?:instant or sorcery|creature|land|artifact|enchantment|planeswalker) card$/i.test(m[3])) {
    const d = c(`Draw ${m[1]} ${/^(a|one)$/i.test(m[1]) ? 'card' : 'cards'}.`);
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'draw' || d.effects[0].scope !== 'you' || d.requirements.length) return null;
    const specs = parseDiscardSpecs(m[3]), draw = NUMW[m[1].toLowerCase()], n = NUMW[m[2].toLowerCase()];
    return done([d.effects[0], { kind: 'b158A-discard-unless', bind: 'b174Adu' }], [{ kind: 'b174A-discard-unless', bind: 'b174Adu', draw, n, specs, label: `discard ${n} card${n === 1 ? '' : 's'}, or one ${specLabel(specs)} card` }]);
  }

  // ---- Leave // Chance ----
  if ((m = s.match(/^return any number of target (permanents|creatures|artifacts|enchantments) you own to your hand$/i))) {
    const r = c(`Return any number of target ${m[1]} to their owners' hands.`);
    const q = r?.requirements?.[0];
    if (!ok(r) || r.requirements.length !== 1 || q.kind !== 'multi-target' || r.effects.length !== 1 || r.effects[0].kind !== 'each-id' || !/^target [a-z]+$/i.test(q.scope)) return null;
    return done(r.effects, [{ ...q, scope: `${q.scope} you own`, label: `Choose any number of ${m[1]} you own` }]);
  }

  // ---- Uncle's Musings ----
  if ((m = s.replace(/^converge\s*[\u2014-]\s*/i, '').match(/^return up to (x|a|one|two|three|four|five|\d+) (permanent|creature|artifact|enchantment|land|planeswalker) cards? from your graveyard to your hand(, where x is the number of colors of mana spent to cast this spell)?(?:\. exile (.+))?$/i)) && (!m[4] || isSelf(m[4], sourceName))) {
    if (/^x$/i.test(m[1]) && !m[3]) return null;
    const r = c(`Return up to ${m[1]} target ${m[2]} cards from your graveyard to your hand${m[3] || ''}.`);
    const g = ok(r) ? r.effects.find(e => e.kind === 'graveyard-to-hand-many') : null, q = r?.requirements?.[0];
    if (!g || !q || q.kind !== 'graveyard-multi' || q.filter !== m[2].toLowerCase() || r.requirements.length !== 1) return null;
    if (!m[4]) return r;
    const ex = c(`Exile ${m[4]}.`);
    if (!ok(ex) || ex.effects.length !== 1 || ex.effects[0].kind !== 'exile-self') return null;
    return done([...r.effects, ex.effects[0]], r.requirements);
  }

  // ---- Energy Arc ----
  if (/^untap any number of target creatures\. prevent all combat damage that would be dealt to and dealt by those creatures this turn$/i.test(s)) {
    const r = c('Untap any number of target creatures.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'untap-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'multi-target') return null;
    return done([r.effects[0], { kind: 'b174A-prevent-those', bind: r.effects[0].bind }], r.requirements);
  }

  // ---- Moment of Silence ----
  if (/^target player skips their next combat phase this turn$/i.test(s))
    return done([{ kind: 'b174A-skip-combat', bind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }]);

  // ---- Cathedral Membrane ----
  if ((m = s.match(/^it deals (\d+) damage to each creature it blocked this combat$/i)))
    return done([{ kind: 'b174A-damage-blocked', amount: Number(m[1]), sourceName }]);

  // ---- Rising Waters / Hokori ----
  if (/^that player untaps a land they control$/i.test(s))
    return done([{ kind: 'b174A-untap-land', bind: 'landB174A', playerBind: 'eventPlayer' }], [{ kind: 'b174A-pick-land', bind: 'landB174A', playerBind: 'eventPlayer' }]);

  // ---- Deem Inferior ----
  if ((m = s.match(/^the owner of (target nonland permanent) puts it into their library second from the top or on the bottom$/i))) {
    const r = c(`Return ${m[1]} to its owner's hand.`);
    const b = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || b.kind !== 'bounce' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([{ kind: 'b174A-owner-second', bind: b.bind, choiceBind: 'sbB174A' }],
      [...r.requirements, { kind: 'b174A-second-or-bottom', bind: 'sbB174A', targetBind: b.bind, label: 'second from the top or the bottom of their library' }]);
  }
  return null;
}

/** Effect applier: returns true when handled. */
export function applyB174A(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b174A-')) return false;

  if (k === 'b174A-tap-on-revert') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    const last = hit && hit.zone === 'battlefield' ? [...(hit.card.temporaryEffects || [])].reverse().find(e => e?.kind === 'control' && e?.expires === 'cleanup') : null;
    if (last) last.tapOnRevert = true;   // phase.js taps it when the control change ends
    return true;
  }

  if (k === 'b174A-faces') {
    const die = bindings.eventDefinitionIdB161B ? game.cardDefinitions?.[bindings.eventDefinitionIdB161B] : null;
    const dead = typesOfDef(die || definitionFor(game, locateCardInGame(game, bindings.eventCard)?.card));
    const tap = bindings[effect.choiceBind] !== 'untap';
    let n = 0;
    if (dead) for (const { c } of battlefield(game)) {
      if (!sharesType(dead, typesOfDef(definitionFor(game, c)))) continue;
      if (tap ? !c.tapped : c.tapped) { setTapped(c, tap); n++; }
    }
    notes.push(`${n} creature${n === 1 ? '' : 's'} ${tap ? 'tap' : 'untap'}.`);
    return true;
  }

  if (k === 'b174A-goad-enchanted') {
    const all = battlefield(game);
    let n = 0;
    for (const { c, p } of all) {
      if (p.playerId === controllerId || p.eliminated || !/\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''))) continue;
      const mine = all.some(x => x.c.attachedTo === c.instanceId && /\bAura\b/.test(String(definitionFor(game, x.c)?.typeLine || '')) && (x.c.controllerId || x.p.playerId) === controllerId);
      if (!mine) continue;
      c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'goad', by: controllerId, expires: `turn-start:${controllerId}` }];
      n++;
    }
    bindings.X = n;
    notes.push(`${n} creature${n === 1 ? ' is' : 's are'} goaded.`);
    return true;
  }

  if (k === 'b174A-damage-total-power') {
    const p = playerOf(game, bindings[effect.playerBind]);
    if (!p) return true;
    let n = 0;
    for (const c of p.deck?.battlefield || []) if ((c.controllerId || p.playerId) === p.playerId && /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''))) n += effectivePower(c, definitionFor(game, c), game);
    n = Math.max(0, n);
    notes.push(`${p.displayName}'s creatures have total power ${n}.`);
    if (n > 0) { bindings.__b174Ap = p.playerId; run([{ kind: 'damage', amount: n, bind: '__b174Ap', sourceName: effect.sourceName }]); }
    return true;
  }

  if (k === 'b174A-untap-land') {
    const p = playerOf(game, bindings[effect.playerBind]), id = bindings[effect.bind];
    const hit = id && locateCardInGame(game, id);
    if (!p || !hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player?.playerId) !== p.playerId || !hit.card.tapped) { notes.push('No land untaps.'); return true; }
    setTapped(hit.card, false);
    notes.push(`${p.displayName} untaps ${nameOf(game, hit.card)}.`);
    return true;
  }

  if (k === 'b174A-prevent-those') {
    const raw = bindings[effect.bind] || [];
    const ids = Array.isArray(raw) ? raw : [raw].filter(Boolean);
    let n = 0;
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') continue;
      bindings.__b174Ae = id;
      run([{ kind: 'prevent-combat', scope: 'card', bind: '__b174Ae' }]);
      n++;
    }
    notes.push(`Combat damage dealt to and by ${n} creature${n === 1 ? '' : 's'} is prevented this turn.`);
    return true;
  }

  if (k === 'b174A-skip-combat') {
    const p = playerOf(game, bindings[effect.bind]);
    if (!p) { notes.push('No player was chosen.'); return true; }
    if (p.playerId === game.activePlayerId && ['beginning', 'untap', 'upkeep', 'draw', 'precombat-main'].includes(game.phase)) {
      game.skipCombatTurn = game.turnNumber;
      notes.push(`${p.displayName} skips their combat phase this turn.`);
    } else notes.push(`${p.displayName} has no combat phase left to skip this turn.`);
    return true;
  }

  if (k === 'b174A-damage-blocked') {
    const me = bindings.sourceId, seen = new Set();
    for (const row of Object.values(game.combatState?.blocks || {}))
      for (const a of row?.assignments || []) if (a.blockerId === me && !seen.has(a.attackerId)) seen.add(a.attackerId);
    let n = 0;
    for (const id of seen) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield' || !/\bCreature\b/.test(String(definitionFor(game, hit.card)?.typeLine || ''))) continue;
      bindings.__b174Ab = id;
      run([{ kind: 'damage', amount: effect.amount, bind: '__b174Ab', sourceName: effect.sourceName }]);
      n++;
    }
    if (!n) notes.push('It blocked no creature that is still on the battlefield.');
    return true;
  }

  if (k === 'b174A-owner-second') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
    const nm = nameOf(game, hit.card), second = bindings[effect.choiceBind] === 'second';
    moveCard(game, id, 'library', { position: second ? 'top' : 'bottom', onEvent: emit });
    if (second) {
      const lib = playerOf(game, hit.card.ownerId || hit.player?.playerId)?.deck?.remainingLibrary;
      const i = lib ? lib.findIndex(x => x.instanceId === id) : -1;
      if (i === 0 && lib.length > 1) { const [x] = lib.splice(0, 1); lib.splice(1, 0, x); }
    }
    notes.push(`${nm} is put ${second ? 'second from the top' : 'on the bottom'} of its owner's library.`);
    return true;
  }
  return false;
}

/** Questions asked while the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB174A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (!/^b174A-/.test(req.kind)) return false;
  if (req.kind === 'b174A-tap-or-untap') {
    const pick = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: `${ctx?.sourceName || 'Faces of the Past'}`, prompt: 'Tap all untapped creatures that share a creature type with it, or untap all tapped creatures that share a creature type with it?',
      options: [{ id: 'tap', label: 'Tap the untapped ones' }, { id: 'untap', label: 'Untap the tapped ones' }] }));
    bindings[req.bind] = pick === 'untap' ? 'untap' : 'tap';
    return true;
  }
  if (req.kind === 'b174A-discard-unless') {
    const me = ctx?.player, coming = (me?.deck?.remainingLibrary || []).slice(0, Number(req.draw || 0));
    const hand = [...(me?.deck?.hand || []).filter(c => c.instanceId !== bindings.sourceId), ...coming];
    const opt = c => util.cardOption(game, c, me, coming.includes(c) ? 'You draw this' : 'Your hand');
    if (!hand.length) { bindings[req.bind] = []; return true; }
    const special = hand.filter(c => fitsSpecs(game, c, req.specs, util.defOf));
    const what = specLabel(req.specs);
    if (special.length) {
      const pick = ask(`${key}:unless`, () => ({ ...base, cancellable: false, kind: 'choose-one', private: true, title, prompt: `Discard ${req.n === 1 ? 'a card' : `${req.n} cards`}, unless you discard one ${what} card instead.`,
        options: [{ id: '__many', label: `Discard ${req.n} card${req.n === 1 ? '' : 's'}` }, ...special.map(c => ({ ...opt(c), sub: `Discard only this ${what} card` }))] }));
      if (pick && pick !== '__many') { bindings[req.bind] = [pick]; return true; }
    }
    const need = Math.min(Number(req.n || 1), hand.length);
    bindings[req.bind] = need === hand.length ? hand.map(c => c.instanceId) : [].concat(ask(`${key}:many`, () => ({ ...base, cancellable: false, kind: 'choose-many', private: true, title, prompt: `Choose ${need} card${need === 1 ? '' : 's'} to discard (including the cards you are about to draw).`, options: hand.map(opt), min: need, max: need })));
    return true;
  }
  if (req.kind === 'b174A-pick-land') {
    const q = playerOf(game, bindings[req.playerBind]);
    const lands = q ? (q.deck?.battlefield || []).filter(c => (c.controllerId || q.playerId) === q.playerId && c.tapped && /\bLand\b/.test(String(definitionFor(game, c)?.typeLine || ''))) : [];
    if (!lands.length) { bindings[req.bind] = null; return true; }
    bindings[req.bind] = lands.length === 1 ? lands[0].instanceId : ask(key, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${ctx?.sourceName || 'Effect'} — ${q.displayName}`, prompt: 'Choose a tapped land you control to untap.', options: lands.map(c => util.cardOption(game, c, q, 'Your battlefield')) }));
    return true;
  }
  if (req.kind === 'b174A-second-or-bottom') {
    const id = bindings[req.targetBind], hit = id && locateCardInGame(game, id);
    const owner = hit && playerOf(game, hit.card.ownerId || hit.player?.playerId);
    if (!hit || !owner) { bindings[req.bind] = 'bottom'; return true; }
    const pick = ask(key, () => ({ ...base, playerId: owner.playerId, cancellable: false, kind: 'choose-one', title: `${ctx?.sourceName || 'The spell'} — ${owner.displayName}`, prompt: `Put ${nameOf(game, hit.card)} second from the top or on the bottom of your library?`,
      options: [{ id: 'second', label: 'Second from the top of your library' }, { id: 'bottom', label: 'Bottom of your library' }] }));
    bindings[req.bind] = pick === 'second' ? 'second' : 'bottom';
    return true;
  }
  return false;
}
