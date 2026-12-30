// Card rules batch 82 (agent C, fifth pass): popular cards still by hand. All code here; other files have only hook lines. Every
// reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability resolves are
// custom requirement kinds (b192C-…, gathered through effects-catalog.js); graveyard targets are b101-gy-cards with b192C.
import { definitionFor, locateCardInGame, moveCard, copyableDef, applyEffects } from './effects.js';
import { effectivePower } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'").replace(/ ([.,])/g, '$1').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const inOrder = (game, firstId) => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === firstId)); return [...all.slice(at), ...all.slice(0, at)]; };
const oppsOf = (game, id) => inOrder(game, id).filter(p => p.playerId !== id);
const head = d => String(d?.typeLine || '').split('//')[0].split('—')[0];
const subs = d => String(d?.typeLine || '').split('//')[0].split('—')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const changeling = d => /(?:^|\n)Changeling\b/i.test(String(d?.oracleText || ''));
const hasSub = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(subs(d)) || changeling(d);
const ctrlOf = (c, p) => c.controllerId || p.playerId;
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut).map(c => ({ c, p, ctrl: ctrlOf(c, p), d: definitionFor(game, c) })));
const label = (game, c) => (c?.faceDownKind ? 'a face-down card' : definitionFor(game, c)?.name || 'a card');
const mvOf = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const inCombat = g => ['begin-combat', 'combat', 'declare-attackers', 'declare-blockers', 'combat-damage', 'first-strike-damage', 'end-combat'].includes(g.phase);

const EMBLEMS = ['Whenever you draw a card, exile target permanent an opponent controls.'];
const CHANDRA_EMBLEM = 'At the beginning of your upkeep, this emblem deals 1 damage to you.';

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB192C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase().replace(/^cast this spell only during combat on an opponent's turn\. /, '');   // checked by rules.js
  const c = t => compileFn(t, { sourceName });
  const is = n => String(sourceName || '') === n;
  let m, a;

  // Teferi, Hero of Dominaria
  if ((m = s.match(/^you get an emblem with "([^"]+)"$/i))) {
    const text = `${m[1].replace(/\.$/, '')}.`;
    if (EMBLEMS.includes(text)) return done([{ kind: 'emblem', text }]);
  }
  // Chandra, Awakened Inferno
  if (l === `each opponent gets an emblem with "${CHANDRA_EMBLEM.toLowerCase()}"` || l === `each opponent gets an emblem with "${CHANDRA_EMBLEM.toLowerCase().replace(/\.$/, '')}"`)
    return done([{ kind: 'b192C-each-emblem', text: CHANDRA_EMBLEM }]);
  if (l === 'this emblem deals 1 damage to you') return done([{ kind: 'b192C-emblem-damage', amount: 1 }]);

  // World at War
  if (l === "after the second main phase this turn, there's an additional combat phase followed by an additional main phase. at the beginning of that combat, untap all creatures that attacked this turn")
    return done([{ kind: 'b192C-late-combat' }]);
  // All-Out Assault
  if (l === "if it's your main phase, there is an additional combat phase after this phase followed by an additional main phase. when you next attack this turn, untap each creature you control")
    return done([{ kind: 'condition', test: 'b49-your-main', skip: 1 }, { kind: 'b192C-combat-main' }, { kind: 'b128C-watch', ev: 'attackers-declared', b192C: true, repeat: false, effects: [{ kind: 'untap-each', scope: 'you', filter: 'creature' }] }]);
  // Dalkovan Encampment: "Whenever you attack this turn, <no choices, no targets>"
  if ((m = s.match(/^whenever you attack this turn, (create .+)$/i))) {
    a = c(`${m[1].charAt(0).toUpperCase()}${m[1].slice(1)}.`);
    return ok(a) && !a.requirements.length && a.effects[0].kind === 'create-token' ? done([{ kind: 'b128C-watch', ev: 'attackers-declared', b192C: true, repeat: true, effects: a.effects }]) : null;
  }
  // Take the Bait
  if (l === 'prevent all combat damage that would be dealt to you and planeswalkers you control this turn. untap all attacking creatures and goad them. after this phase, there is an additional combat phase')
    return done([{ kind: 'b192C-shield-you-pw' }, { kind: 'b192C-untap-goad-attackers' }, { kind: 'extra-combat' }]);

  // Double Major / Storm of Saruman: a copy that isn't legendary.
  if (l === "copy target creature spell you control, except it isn't legendary if the spell is legendary") {
    a = c('Copy target creature spell you control.');
    return ok(a) && a.effects[0].kind === 'copy-stack' ? done([{ kind: 'b192C-copy-spell', bind: a.effects[0].bind }], a.requirements) : null;
  }
  if (l === "copy it, except the copy isn't legendary. you may choose new targets for the copy") return done([{ kind: 'b192C-copy-spell', bind: 'eventStackId', retarget: true }]);

  // Hallowed Haunting, Bonny Pall: a token whose size is counted by its own ability.
  if (/^create an? white spirit cleric creature token with "this token's power and toughness are each equal to the number of spirits you control\.?"$/.test(l))
    return done([{ kind: 'create-token', amount: 1, power: '*', toughness: '*', name: 'Spirit Cleric', typeLine: 'Token Creature — Spirit Cleric', keywords: [], colors: ['W'], oracleText: "This token's power and toughness are each equal to the number of Spirits you control." }]);
  if (/^create beau, a legendary blue ox creature token with "beau's power and toughness are each equal to the number of lands you control\.?"$/.test(l))
    return done([{ kind: 'create-token', amount: 1, power: '*', toughness: '*', name: 'Beau', typeLine: 'Token Legendary Creature — Ox', keywords: [], colors: ['U'], oracleText: "Beau's power and toughness are each equal to the number of lands you control." }]);
  if (l === 'draw a card, then you may put a land card from your hand or graveyard onto the battlefield')
    return done([{ kind: 'draw', scope: 'you', amount: 1 }, { kind: 'b192C-land-drop', bind: 'b192Cland' }], [{ kind: 'b192C-land-drop', bind: 'b192Cland', plusDraw: 1 }]);
  // Mutable Explorer
  if (l === 'create a tapped mutavault token')
    return done([{ kind: 'create-token', amount: 1, tapped: true, power: null, toughness: null, name: 'Mutavault', typeLine: 'Token Land', keywords: [], colors: [], oracleText: "{T}: Add {C}.\n{1}: This land becomes a 2/2 creature with all creature types until end of turn. It's still a land." }]);
  return null;
}

// ---------------------------------------------------------------- choices made as the spell or ability resolves
export function gatherB192C(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b192C-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const set = v => { bindings[req.bind] = v; return true; };
  const row = (x, q, sub) => util.cardOption(game, x, q, sub);
  const one = (sub, q, rows, prompt, extra = {}) => (rows.length ? ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: name, prompt, options: rows, ...extra })) : null);

  if (k === 'b192C-land-drop') {
    const lib = (me.deck.remainingLibrary || []).slice(0, Number(req.plusDraw || 0));
    const lands = xs => (xs || []).filter(x => isType(definitionFor(game, x), 'Land'));
    const rows = [...lands(me.deck.hand).map(x => row(x, me, 'In your hand')), ...lands(lib).map(x => row(x, me, 'You draw this')), ...lands(me.deck.graveyard).map(x => row(x, me, 'In your graveyard'))];
    return set(one('land', me, rows, 'You may put a land card onto the battlefield.', { private: true, allowNone: true, noneLabel: 'None' }));
  }
  return set(null);
}

// ---------------------------------------------------------------- effects
export function applyB192C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, got = bindings[effect.bind];
  const me = playerOf(game, controllerId);
  const move = (id, to, opts = {}) => moveCard(game, id, to, { ...opts, onEvent: emit });

  if (k === 'b192C-each-emblem') {
    for (const q of oppsOf(game, controllerId)) run([{ kind: 'b183C-emblem', text: effect.text, playerBind: 'b192Cq' }], { b192Cq: q.playerId });
    return true;
  }
  if (k === 'b192C-emblem-damage') { run([{ kind: 'damage', amount: effect.amount, toController: true, sourceName: 'The emblem' }]); return true; }

  if (k === 'b192C-late-combat') {
    // The extra combat always follows the second main phase; what is granted later ("after this phase") comes before it.
    game.extraCombats = Number(game.extraCombats || 0) + 1;
    game.lateCombatsB192C = [...(game.lateCombatsB192C || []).filter(x => x.turn === game.turnNumber), { turn: game.turnNumber, controllerId, sourceId: bindings.sourceId || null }];
    notes.push('After the second main phase there is an additional combat phase and an additional main phase.');
    return true;
  }
  if (k === 'b192C-combat-main') {
    // From the first main phase: main, combat, main, combat, main is one more combat and main after the second main phase.
    if (['begin-combat', 'combat', 'end-combat'].includes(game.phase)) game.extraBeforeMain2 = Number(game.extraBeforeMain2 || 0) + 1;
    else game.extraCombats = Number(game.extraCombats || 0) + 1;
    notes.push('There is an additional combat phase and an additional main phase this turn.');
    return true;
  }
  if (k === 'b192C-shield-you-pw') {
    run([{ kind: 'prevent-combat', scope: 'you' }]);
    for (const { c, d } of fieldOf(game).filter(x => x.ctrl === controllerId && isType(x.d, 'Planeswalker'))) if (d) run([{ kind: 'prevent-combat', scope: 'to-card', bind: 'b192Cpw' }], { b192Cpw: c.instanceId });
    return true;
  }
  if (k === 'b192C-untap-goad-attackers') {
    for (const id of (game.combatState?.attackers || []).map(x => x.instanceId)) {
      const h = onField(game, id);
      if (!h) continue;
      if (h.card.tapped) { h.card.tapped = false; emit({ type: 'untapped', sourceId: id, controllerId: ctrlOf(h.card, h.player) }); }
      run([{ kind: 'goad', bind: 'b192Cg' }], { b192Cg: id });
    }
    return true;
  }
  if (k === 'b192C-untap-attacked') {
    for (const { c, ctrl, d } of fieldOf(game)) if (c.attackedTurn === game.turnNumber && isType(d, 'Creature') && c.tapped) { c.tapped = false; emit({ type: 'untapped', sourceId: c.instanceId, controllerId: ctrl }); }
    notes.push('All creatures that attacked this turn untap.');
    return true;
  }
  if (k === 'b192C-copy-spell') {
    const before = new Set((game.stack || []).map(x => x.id));
    run([{ kind: 'copy-stack', bind: effect.bind, soft: true, retarget: !!effect.retarget }]);
    for (const x of (game.stack || []).filter(y => !before.has(y.id) && y.kind === 'spell-copy' && y.card)) {
      const d = game.cardDefinitions[x.card.definitionId];
      if (!d || !/\bLegendary\b/i.test(d.typeLine || '')) continue;
      const id = `${x.card.definitionId}:nonlegendary-b192C`;
      if (!game.cardDefinitions[id]) game.cardDefinitions[id] = { ...d, definitionId: id, typeLine: String(d.typeLine).replace(/\bLegendary\s+/i, '') };
      x.card.definitionId = id;
      if (x.sourceDefinitionId) x.sourceDefinitionId = id;
    }
    return true;
  }
  if (k === 'b192C-land-drop') {
    const h = got && locateCardInGame(game, got);
    if (!h || !['hand', 'graveyard'].includes(h.zone)) return true;
    move(got, 'battlefield', { controllerId });
    notes.push(`${me?.displayName} puts ${label(game, h.card)} onto the battlefield.`);
    return true;
  }
  return true;
}

// ---------------------------------------------------------------- watchers (effects-b128C.js): "whenever you attack this turn"
export function fitsB192C(w, ev, controllerId) {
  if (!w.b192C) return undefined;
  return ev?.type === 'attackers-declared' && ev.controllerId === controllerId && (ev.attackers || []).length > 0;
}

// ---------------------------------------------------------------- flow.js: an extra combat phase begins after a main phase
/** `left`: how many such combats were waiting, this one included. Returns the delayed effect to queue, or null. */
export function lateCombatB192C(game, left) {
  const rows = (game.lateCombatsB192C || []).filter(x => x.turn === game.turnNumber);
  if (!rows.length || left > rows.length) return;
  const r = rows.pop();
  game.lateCombatsB192C = rows;
  applyEffects(game, r.controllerId, [{ kind: 'delay', when: { event: 'begin-combat', sameTurn: true }, effects: [{ kind: 'b192C-untap-attacked' }], requirements: [] }], { sourceId: r.sourceId });
}

// ---------------------------------------------------------------- combat.js: Hallowed Haunting's Spirits (Beau is read by effects-b125C.js)
export function cdaB192C(game, card, text, controllerOf) {
  if (!/ are each equal to the number of Spirits you control/.test(text)) return 0;
  const what = /(?:^|\n)This token's power and toughness are each equal to the number of Spirits you control\./.test(text) ? 'Spirit' : null;
  const me = what && controllerOf(game, card);
  return me ? (me.deck?.battlefield || []).filter(c => { const d = definitionFor(game, c); return !c.phasedOut && !c.faceDownKind && hasSub(d, what); }).length : 0;
}

/** flow.js: does this player hold an instant that could copy the spell on top of the stack right now (Double Major, See Double)?
 *  Without this the caster was never asked to respond to their own spell, so those cards could not copy it. */
export function canCopyB192C(game, player, playCheck) {
  const top = (game.stack || [])[(game.stack || []).length - 1];
  if (!player || top?.kind !== 'spell' || !top.card) return false;
  const line = head(definitionFor(game, top.card)).toLowerCase();
  return (player.deck?.hand || []).some(c => {
    const d = definitionFor(game, c), m = isType(d, 'Instant') && String(d?.oracleText || '').match(/\bcopy target ((?:[a-z]+ )*?)spell\b( you control)?/i);
    if (!m || (m[2] && top.controllerId !== player.playerId)) return false;
    const types = m[1].toLowerCase().split(/ or | /).filter(Boolean);
    return (!types.length || types.some(t => line.includes(t))) && playCheck(game, player, c).legal;
  });
}
