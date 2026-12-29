// Card rules batch 74 (agent C, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording (and, where it names a card, that card), so none can take over another card's line.
// Choices that depend on the game as the spell or ability resolves are custom requirement kinds (b184C-…).
//  Egon (exile two or sacrifice), Fang, Sorin (Solemn Visitor's emblem), Turn Inside Out, Ever After,
//  Smoldering Egg, Sly Instigator, Dakkon −6, Alrund, Leonardo da Vinci, Living Laser, Way of the Mind Sculptor,
//  Sidequest: Play Blitzball, Guildsworn Prowler, Insatiable Frugivore, Ashiok (Nightmare Weaver), Vengeful Regrowth,
//  Heavenly Blademaster, Call to the Kindred, Evra, Dredge the Mire, Step Between Worlds, Martyr's Bond, Reservoir Kraken.
import { definitionFor, locateCardInGame, moveCard, setTapped, enterAttackingB130C, copyableDef } from './effects.js';
import { effectivePower } from './combat.js';
import { linkedIds } from './effects-linked.js';
import { shuffleLibrary } from './deck.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const subOf = d => String(d?.typeLine || '').split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const zoneOf = (game, id) => (id ? locateCardInGame(game, id)?.zone || null : null);
/** Every living player, the active player first (APNAP). */
const turnOrder = game => { const l = game.players || [], i = Math.max(0, l.findIndex(p => p.playerId === game.activePlayerId)); return [...l.slice(i), ...l.slice(0, i)].filter(p => !p.eliminated); };
const oppsOf = (game, id) => turnOrder(game).filter(p => p.playerId !== id);
const changeling = d => /\bChangeling\b/i.test(String(d?.oracleText || '')) || (d?.keywords || []).some(k => /^changeling$/i.test(k));
const types = d => new Set(subOf(d).trim().split(/\s+/).filter(Boolean).map(w => w.toLowerCase()));
const hasType = (d, t) => types(d).has(String(t).toLowerCase()) || changeling(d);
const CARD_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'];
const reEsc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** True when `words` names the card being read (its name, the part before a comma, or "this <type>"). */
const selfWords = sourceName => {
  const full = String(sourceName || '').split(' // ')[0].trim().toLowerCase();
  return `(?:~|this (?:creature|enchantment|artifact|permanent|spell|card)|${reEsc(full)}|${reEsc(full.split(',')[0])})`;
};

const EMBLEM = "At the beginning of each opponent's upkeep, that player sacrifices a creature of their choice.";

/** Whole-text reader: returns a compiled result or null. */
export function wholeB184C(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const me = selfWords(sourceName);
  const rx = src => new RegExp(`^${src}$`, 'i');
  const asked = (kind, extra = {}, req = {}) => done([{ kind, bind: `${kind}0`, ...extra }], [{ kind, bind: `${kind}0`, label: 'choose', ...req }]);
  const one = (t, kind) => { const r = c(t); return ok(r) && r.effects.length === 1 && r.effects[0].kind === kind ? r : null; };

  if (rx(`exile two cards from your graveyard\\. if you can't, sacrifice ${me} and draw a card`).test(s)) return asked('b184C-egon');
  if (rx(`if (?:he|she|it|they) (?:wasn't|weren't) a spirit, return this card to the battlefield under your control\\. (?:he's|she's|it's|they're) a spirit in addition to (?:his|her|its|their) other types`).test(s))
    return done([{ kind: 'b184C-fang' }]);
  if (s.replace(/\.?"$/, '"') === `You get an emblem with "${EMBLEM.replace(/\.$/, '')}"`) return done([{ kind: 'emblem', text: EMBLEM }]);
  if (/^target creature gets \+3\/\+0 until end of turn\. when it dies this turn, manifest dread$/i.test(s)) {
    const p = one('Target creature gets +3/+0 until end of turn.', 'pump'), d = one('Manifest dread.', 'manifest');
    return p && d ? done([p.effects[0], { kind: 'b184C-dread-watch', bind: p.effects[0].bind, effects: d.effects, requirements: d.requirements }], p.requirements) : null;
  }
  if (rx(`return up to two target creature cards from your graveyard to the battlefield\\. each of those creatures is a black zombie in addition to its other colors and types\\. put ${me} on the bottom of its owner's library`).test(s)) {
    const r = one('Return up to two target creature cards from your graveyard to the battlefield.', 'graveyard-to-battlefield-many');
    return r ? done([r.effects[0], { kind: 'b184C-zombies', bind: r.effects[0].bind }, { kind: 'self-library-nth', n: 9999 }], r.requirements) : null;
  }
  if (rx(`put a number of ember counters on ${me} equal to the amount of mana spent to cast that spell\\. then if ${me} has seven or more ember counters on it, remove them and transform ${me}`).test(s))
    return done([{ kind: 'b184C-embers' }]);
  if (/^until your next turn, target creature an opponent controls can't be blocked\. goad that creature$/i.test(s)) {
    const g = one('Goad target creature.', 'goad');
    if (!g || g.requirements.length !== 1) return null;
    const bind = g.requirements[0].bind;
    return done([{ kind: 'combat-restriction', bind, restriction: 'cant-be-blocked', expires: 'your-next-turn' }, g.effects[0]],
      [{ kind: 'target', bind, scope: 'target creature an opponent controls', label: 'target creature an opponent controls' }]);
  }
  if (/^(?:you may )?put an artifact card from your hand or graveyard onto the battlefield$/i.test(s)) return asked('b184C-dakkon');
  if (/^choose a card type, then reveal the top two cards of your library\. put all cards of the chosen type revealed this way into your hand and the rest on the bottom of your library in any order$/i.test(s))
    return done([{ kind: 'b184C-alrund', bind: 'type184C' }], [{ kind: 'choose-text', bind: 'type184C', options: CARD_TYPES, label: 'Choose a card type' }]);
  if (/^until end of turn, thopters you control have base power and toughness x\/x, where x is the number of cards in your hand$/i.test(s))
    return done([{ kind: 'b184C-thopters' }]);
  if (/^draw a card, then discard a card\. if the discarded card was an artifact card, exile it from your graveyard\. if you do, create a token that's a copy of it, except it's a 0\/2 thopter artifact creature with flying in addition to its other types$/i.test(s)) {
    const l = c('Draw a card, then discard a card.');
    return ok(l) && l.effects.length === 2 ? done([...l.effects, { kind: 'b184C-da-vinci', cardsBind: l.effects[1].cardsBind }], l.requirements) : null;
  }
  if (rx(`for each card you've discarded this turn, create a token that's a copy of ${me}, except the token isn't legendary\\. the tokens enter tapped and attacking\\. exile the tokens at the beginning of the next end step`).test(s)) {
    const x = one('Exile them at the beginning of the next end step.', 'delay');
    return x ? done([{ kind: 'b184C-laser', after: x.effects[0] }]) : null;
  }
  if (/^if you removed two or more loyalty counters to activate it, draw a card$/i.test(s)) return done([{ kind: 'b184C-loyal-draw' }]);
  if (/^if a player was dealt 6 or more combat damage this turn, transform this enchantment, then attach it to a creature you control$/i.test(s))
    return asked('b184C-blitzball');
  if (/^if it wasn't blocking, draw a card$/i.test(s)) return done([{ kind: 'b184C-prowler' }]);
  if (/^create a food token, then you may exile three cards from your graveyard\. if you do, repeat this process$/i.test(s)) {
    const f = one('Create a Food token.', 'create-token');
    return f ? asked('b184C-frugivore', { food: f.effects[0] }) : null;
  }
  if (/^exile the top three cards of target opponent's library$/i.test(s))
    return done([{ kind: 'b184C-ashiok-exile', bind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }]);
  if (rx(`put a creature card with mana value x exiled with ${me} onto the battlefield under your control\\. that creature is a nightmare in addition to its other types`).test(s))
    return asked('b184C-ashiok-raise');
  if (/^exile all cards from all opponents' hands and graveyards$/i.test(s)) return done([{ kind: 'b184C-ashiok-all' }]);
  if (/^return up to three target land cards from your graveyard to the battlefield tapped\. create that many 4\/2 green plant warrior creature tokens with reach$/i.test(s)) {
    const r = one('Return up to three target land cards from your graveyard to the battlefield tapped.', 'graveyard-to-battlefield-many');
    const t = one('Create a 4/2 green Plant Warrior creature token with reach.', 'create-token');
    return r && t ? done([r.effects[0], { kind: 'b184C-plants', bind: r.effects[0].bind, token: t.effects[0] }], r.requirements) : null;
  }
  if (rx(`(?:you may )?attach any number of auras and equipment you control to (?:it|${me})`).test(s)) return asked('b184C-arm');
  if (/^(?:you may )?look at the top five cards of your library\. if you do, you may put a creature card that shares a creature type with enchanted creature from among them onto the battlefield, then you put the rest of those cards on the bottom of your library in any order$/i.test(s))
    return asked('b184C-kindred');
  if (rx(`exchange your life total with ${me}'s power`).test(s)) return done([{ kind: 'b184C-evra' }]);
  if (/^each opponent chooses a creature card in their graveyard\. put those cards onto the battlefield under your control$/i.test(s)) return asked('b184C-dredge');
  if (rx(`each player may shuffle their hand and graveyard into their library\\. each player who does draws seven cards(\\. exile ${me})?`).test(s)) {
    const exile = /\. exile [^.]+$/i.test(s) && !/draws seven cards$/i.test(s);
    const x = exile ? c(`Exile ${String(sourceName).split(' // ')[0]}.`) : null;
    if (exile && !ok(x)) return null;
    return done([{ kind: 'b184C-step', bind: 'b184C-step0' }, ...(x ? x.effects : [])], [{ kind: 'b184C-step', bind: 'b184C-step0', label: 'shuffle?' }]);
  }
  if (/^each opponent sacrifices a permanent of their choice that shares a card type with it$/i.test(s)) return asked('b184C-bond');
  if (/^if this creature is untapped, any opponent may tap an untapped creature they control\. if they do, tap this creature and create a 1\/1 blue fish creature token with "this token can't be blocked\.?"$/i.test(s)) {
    const t = one('Create a 1/1 blue Fish creature token with "This token can\'t be blocked."', 'create-token');
    return t ? asked('b184C-kraken', { token: t.effects[0] }) : null;
  }
  return null;
}

// ---------------------------------------------------------------- choices (gathered just before it resolves)

export function gatherB184C(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b184C-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const set = v => { bindings[req.bind] = v; return true; };
  const row = (c, q, sub) => util.cardOption(game, c, q, sub);
  const one = (sub, q, rows, prompt, extra = {}) => ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name}`, prompt, options: rows, ...extra }));
  const maybe = (sub, q, rows, prompt, extra = {}) => (rows.length ? one(sub, q, rows, prompt, { allowNone: true, noneLabel: 'None', ...extra }) || null : null);
  const many = (sub, q, rows, min, max, prompt, extra = {}) => (rows.length && max > 0 ? [].concat(ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', title: `${name}`, prompt, options: rows, min, max, ...extra })) || []) : []);
  const yes = (sub, q, prompt, yesLabel, noLabel) => !!ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'confirm', title: name, prompt, yesLabel, noLabel }));
  const gy = p => (p.deck.graveyard || []);
  const top = (p, n) => (p.deck.remainingLibrary || []).slice(0, Math.max(0, n));

  if (k === 'b184C-egon') {
    const rows = gy(me).map(c => row(c, me, 'Your graveyard'));
    if (rows.length < 2) return set([]);
    return set(rows.length === 2 ? rows.map(r => r.id) : many('pick', me, rows, 2, 2, 'Exile two cards from your graveyard.'));
  }
  if (k === 'b184C-dakkon') {
    const rows = [...(me.deck.hand || []).map(c => [c, 'Your hand']), ...gy(me).map(c => [c, 'Your graveyard'])]
      .filter(([c]) => isType(definitionFor(game, c), 'Artifact')).map(([c, where]) => row(c, me, where));
    return set(maybe('pick', me, rows, 'You may put an artifact card onto the battlefield.', { private: true }));
  }
  if (k === 'b184C-blitzball') {
    if (!blitz(game)) return set(null);
    const rows = (me.deck.battlefield || []).filter(c => c.instanceId !== bindings.sourceId && isType(definitionFor(game, c), 'Creature')).map(c => row(c, me));
    return set(rows.length ? (rows.length === 1 ? rows[0].id : one('host', me, rows, 'Attach it to which creature?')) : null);
  }
  if (k === 'b184C-frugivore') {
    const rounds = [], used = new Set();
    for (let i = 0; i < 100; i++) {
      const rows = gy(me).filter(c => !used.has(c.instanceId)).map(c => row(c, me, 'Your graveyard'));
      if (rows.length < 3 || !yes(`more${i}`, me, 'Exile three cards from your graveyard to create another Food?', 'Exile three', 'Stop')) break;
      const ids = rows.length === 3 ? rows.map(r => r.id) : many(`pick${i}`, me, rows, 3, 3, 'Exile three cards from your graveyard.');
      if (ids.length !== 3) break;
      ids.forEach(id => used.add(id)); rounds.push(ids);
    }
    return set(rounds);
  }
  if (k === 'b184C-ashiok-raise') {
    const x = Math.max(0, Number(bindings.X || 0));
    const rows = linkedIds(game, bindings).map(id => locateCardInGame(game, id))
      .filter(h => h && isType(definitionFor(game, h.card), 'Creature') && mv(definitionFor(game, h.card)) === x).map(h => row(h.card, h.player, 'Exiled with this'));
    return set(rows.length ? (rows.length === 1 ? rows[0].id : one('pick', me, rows, `Put which creature card with mana value ${x} onto the battlefield?`)) : null);
  }
  if (k === 'b184C-arm') {
    const host = onField(game, bindings.sourceId);
    if (!host) return set([]);
    const fits = d => /\bEquipment\b/.test(subOf(d)) && !isType(d, 'Creature') || (/\bAura\b/.test(subOf(d)) && /(^|\n)Enchant (?:creature(?: you control)?|permanent(?: you control)?)\s*(\(|\n|$)/i.test(String(d.oracleText || '')));
    const rows = (me.deck.battlefield || []).filter(c => c.instanceId !== host.card.instanceId && c.attachedTo !== host.card.instanceId && fits(definitionFor(game, c))).map(c => row(c, me));
    return set(many('pick', me, rows, 0, rows.length, 'Attach any number of Auras and Equipment you control to it.'));
  }
  if (k === 'b184C-kindred') {
    const src = locateCardInGame(game, bindings.sourceId)?.card, host = onField(game, src?.attachedTo || bindings.eventLast?.attachedTo);
    const cards = top(me, 5);
    if (!cards.length || !yes('look', me, 'Look at the top five cards of your library?', 'Look', 'No')) return set(null);
    const hd = host && !host.card.faceDownKind ? definitionFor(game, host.card) : null;
    const shares = d => !!hd && (changeling(hd) ? types(d).size > 0 || changeling(d) : [...types(hd)].some(t => hasType(d, t)));
    const rows = cards.filter(c => isType(definitionFor(game, c), 'Creature') && shares(definitionFor(game, c))).map(c => row(c, me, 'Top of library'));
    const seen = cards.map(c => row(c, me, 'Top of library'));
    const pick = rows.length
      ? maybe('pick', me, rows, 'You may put a creature card that shares a creature type onto the battlefield.', { private: true })
      : (maybe('seen', me, seen.map(r => ({ ...r, disabled: true })), 'No creature card here shares a creature type.', { private: true }), null);
    return set({ pick, seen: cards.map(c => c.instanceId) });
  }
  if (k === 'b184C-dredge') {
    const out = [];
    for (const p of oppsOf(game, me.playerId)) {
      const rows = gy(p).filter(c => isType(definitionFor(game, c), 'Creature')).map(c => row(c, p, 'Your graveyard'));
      if (rows.length) out.push(rows.length === 1 ? rows[0].id : one(p.playerId, p, rows, 'Choose a creature card in your graveyard.'));
    }
    return set(out);
  }
  if (k === 'b184C-step')
    return set(turnOrder(game).filter(p => yes(p.playerId, p, `${p.displayName}: shuffle your hand and graveyard into your library and draw seven cards?`, 'Shuffle and draw', 'No')).map(p => p.playerId));
  if (k === 'b184C-bond') {
    const shared = CARD_TYPES.filter(t => new RegExp(`\\b${t}\\b`).test(String(bindings.eventTypeLine || '').split('\u2014')[0]));
    const out = [];
    for (const p of oppsOf(game, me.playerId)) {
      const rows = (p.deck.battlefield || []).filter(c => { const d = definitionFor(game, c); return shared.some(t => isType(d, t)); }).map(c => row(c, p));
      if (rows.length) out.push(rows.length === 1 ? rows[0].id : one(p.playerId, p, rows, `Sacrifice a permanent that shares a card type (${shared.join(', ')}).`));
    }
    return set(out);
  }
  if (k === 'b184C-kraken') {
    const src = onField(game, bindings.sourceId);
    if (!src || src.card.tapped) return set(null);
    for (const p of oppsOf(game, me.playerId)) {
      const rows = (p.deck.battlefield || []).filter(c => !c.tapped && isType(definitionFor(game, c), 'Creature')).map(c => row(c, p));
      const pick = maybe(p.playerId, p, rows, `You may tap one of your untapped creatures (${name} then becomes tapped and its controller gets a Fish).`);
      if (pick) return set(pick);
    }
    return set(null);
  }
  return false;
}

/** "A player was dealt 6 or more combat damage this turn" (tallied in effects-b114.js). */
const blitz = game => game.b114Tally?.turn === game.turnNumber && Object.values(game.b114Tally.combatB184C || {}).some(n => Number(n) >= 6);

// ---------------------------------------------------------------- statics (combat.js, ops.js, abilities.js)

const BLADE = /(?:^|\n)Other creatures you control get \+1\/\+1 for each Aura and Equipment attached to this creature\.?(?=\n|$)/;
/** Heavenly Blademaster: +1/+1 to your other creatures for each Aura and Equipment on it. */
export function bladeAnthemB184C(game, card) {
  const d = game && card ? definitionFor(game, card) : null;
  if (!d || !isType(d, 'Creature')) return 0;
  let n = 0;
  for (const p of game.players || []) {
    const field = p.deck?.battlefield || [];
    for (const source of field) {
      if (source.instanceId === card.instanceId || source.controllerId !== card.controllerId || source.faceDownKind) continue;
      if (!BLADE.test(String(definitionFor(game, source)?.oracleText || ''))) continue;
      n += (game.players || []).flatMap(q => q.deck?.battlefield || []).filter(a => a.attachedTo === source.instanceId && /\b(?:Aura|Equipment)\b/.test(subOf(definitionFor(game, a)))).length;
    }
  }
  return n;
}

const ALRUND = /(?:^|\n)[^\n]* gets \+1\/\+1 for each card in your hand and each foretold card you own in exile\.?(?=\n|$)/;
/** Alrund, God of the Cosmos: +1/+1 for each card in your hand and each foretold card you own in exile. */
export function selfPtB184C(game, card, def) {
  if (!game || !card || !ALRUND.test(String(def?.oracleText || ''))) return 0;
  const p = playerOf(game, card.controllerId), owner = playerOf(game, card.ownerId);
  return (p?.deck?.hand || []).length + (owner?.deck?.exile || []).filter(c => c.foretold).length;
}

/** Dakkon, Shadow Slayer: "enters with a number of loyalty counters on him equal to the number of lands you control." */
export const LANDS_LOYALTY = /(?:^|\n)[^\n]* enters with a number of loyalty counters on (?:him|her|it) equal to the number of lands you control\.?(?=\n|$)/i;
export const landsLoyaltyB184C = (game, def, player) => (LANDS_LOYALTY.test(String(def?.oracleText || ''))
  ? (player?.deck?.battlefield || []).filter(c => isType(definitionFor(game, c), 'Land')).length : null);

// ---------------------------------------------------------------- effects

export function applyB184C(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  const me = playerOf(game, controllerId);
  const chosen = bindings[effect.bind];
  const toZone = (id, zone, opts = {}) => moveCard(game, id, zone, { ...opts, onEvent: emitFx });
  const enter = (id, opts = {}) => { toZone(id, 'battlefield', { controllerId, ...opts }); return onField(game, id); };
  const addType = (id, subtype) => { bindings.__tB184C = id; run([{ kind: 'animate', bind: '__tB184C', power: null, toughness: null, addTypes: [], subtypes: [subtype], keywords: [], colors: null, expires: null, typeOnly: true, subtypeOnly: true }]); };
  const src = () => onField(game, bindings.sourceId);

  if (k === 'b184C-egon') {
    const ids = (chosen || []).filter(id => me.deck.graveyard.some(c => c.instanceId === id));
    if (ids.length === 2) { for (const id of ids) toZone(id, 'exile'); notes.push(`${me.displayName} exiles two cards from their graveyard.`); return true; }
    const h = src();
    if (h && (h.card.controllerId || h.player.playerId) === controllerId) { const n = nameOf(game, h.card); toZone(bindings.sourceId, 'graveyard', { moveReason: 'sacrifice' }); notes.push(`${me.displayName} sacrifices ${n}.`); }
    run([{ kind: 'draw', scope: 'you', amount: 1 }]);
    return true;
  }
  if (k === 'b184C-zombies') {
    for (const id of [].concat(chosen || [])) {
      const h = onField(game, id);
      if (h) run([{ kind: 'animate', bind: (bindings.__zB184C = id, '__zB184C'), power: null, toughness: null, addTypes: [], subtypes: ['Zombie'], keywords: [], colors: null, addColors: ['B'], expires: null, typeOnly: true, subtypeOnly: true }]);
    }
    return true;
  }
  if (k === 'b184C-fang') {
    const id = bindings.sourceId, h = id && locateCardInGame(game, id);
    if (!h || h.zone !== 'graveyard') return true;
    const d = definitionFor(game, h.card);
    if (hasType(d, 'spirit') || (bindings.eventLast?.subtypesB184C || []).some(x => /^spirit$/i.test(x))) { notes.push(`${d.name} was a Spirit.`); return true; }
    if (enter(id)) { addType(id, 'Spirit'); notes.push(`${d.name} returns as a Spirit.`); }
    return true;
  }
  if (k === 'b184C-dread-watch') {
    const before = (game.delayedTriggers || []).length;
    run([{ kind: 'b128C-watch', ev: 'dies', bind: effect.bind, effects: effect.effects }]);
    if ((game.delayedTriggers || []).length > before) game.delayedTriggers[game.delayedTriggers.length - 1].requirements = structuredClone(effect.requirements);
    return true;
  }
  if (k === 'b184C-embers') {
    const h = src(), spent = Math.max(0, Number(bindings.eventManaSpent || 0));
    if (!h) return true;
    if (spent) run([{ kind: 'counter', bind: 'sourceId', counter: 'ember', amount: spent }]);
    if (Number(h.card.counters?.ember || 0) >= 7) { delete h.card.counters.ember; run([{ kind: 'transform', bind: 'sourceId' }]); }
    return true;
  }
  if (k === 'b184C-dakkon') {
    if (chosen && ['hand', 'graveyard'].includes(zoneOf(game, chosen))) { enter(chosen); notes.push(`${me.displayName} puts an artifact onto the battlefield.`); }
    return true;
  }
  if (k === 'b184C-alrund') {
    const type = String(chosen || '');
    const cards = (me.deck.remainingLibrary || []).slice(0, 2);
    notes.push(`${me.displayName} chooses ${type.toLowerCase()} and reveals ${cards.map(c => nameOf(game, c)).join(', ') || 'nothing'}.`);
    const take = cards.filter(c => type && isType(definitionFor(game, c), type)).map(c => c.instanceId);
    const rest = cards.map(c => c.instanceId).filter(id => !take.includes(id));
    for (const id of take) toZone(id, 'hand');
    for (const id of rest) toZone(id, 'library', { position: 'bottom' });
    return true;
  }
  if (k === 'b184C-thopters') {
    const x = (me.deck.hand || []).length;
    for (const card of me.deck.battlefield || []) {
      const d = definitionFor(game, card);
      if (!isType(d, 'Creature') || !hasType(d, 'Thopter')) continue;
      card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, power: x, toughness: x, expires: 'cleanup' }];
    }
    notes.push(`Thopters you control have base power and toughness ${x}/${x} until end of turn.`);
    return true;
  }
  if (k === 'b184C-da-vinci') {
    const id = [].concat(bindings[effect.cardsBind] || [])[0];
    if (!id || zoneOf(game, id) !== 'graveyard' || !isType(definitionFor(game, locateCardInGame(game, id).card), 'Artifact')) return true;
    toZone(id, 'exile');
    if (zoneOf(game, id) !== 'exile') return true;
    // The copy's exceptions are copiable values: a 0/2 Thopter artifact creature with flying, keeping its other types.
    const d = copyableDef(game, locateCardInGame(game, id).card);
    const add = (words, more) => [...new Set([...words.trim().split(/\s+/).filter(Boolean), ...more])].join(' ');
    const head = add(headOf(d).replace(/\bToken\b/, ''), ['Artifact', 'Creature']), sub = add(subOf(d), ['Thopter']);
    run([{ kind: 'create-token', amount: 1, name: d.name, typeLine: `Token ${head} \u2014 ${sub}`, oracleText: `${d.oracleText || ''}${d.oracleText ? '\n' : ''}Flying`, power: 0, toughness: 2,
      keywords: [...new Set([...(d.keywords || []), 'Flying'])], colors: d.colors || [] }]);
    return true;
  }
  if (k === 'b184C-laser') {
    const t = game.b114Tally, n = t?.turn === game.turnNumber ? Number(t.discards?.[controllerId] || 0) : 0;
    if (!n) { notes.push('No cards were discarded this turn.'); return true; }
    const before = new Set((me.deck.battlefield || []).map(c => c.instanceId));
    run([{ kind: 'copy-of', bind: 'sourceId', amount: n, tapped: true, nonlegendary: true }]);
    const made = (me.deck.battlefield || []).filter(c => c.token && !before.has(c.instanceId));
    for (const token of made) { setTapped(token, true); enterAttackingB130C(game, controllerId, token, bindings); }
    if (made.length) run([{ ...effect.after, effects: [{ kind: 'exile-ids', ids: made.map(c => c.instanceId) }] }]);
    return true;
  }
  if (k === 'b184C-loyal-draw') {
    if (Number(bindings.eventAmount || 0) >= 2) run([{ kind: 'draw', scope: 'you', amount: 1 }]);
    return true;
  }
  if (k === 'b184C-blitzball') {
    const h = src();
    if (!h || !blitz(game)) return true;
    run([{ kind: 'transform', bind: 'sourceId' }]);
    if (chosen && onField(game, chosen)) run([{ kind: 'attach', equipmentId: bindings.sourceId, creatureId: chosen }]);
    return true;
  }
  if (k === 'b184C-prowler') {
    if (bindings.eventLast && !bindings.eventLast.blockingB184C) run([{ kind: 'draw', scope: 'you', amount: 1 }]);
    return true;
  }
  if (k === 'b184C-frugivore') {
    run([structuredClone(effect.food)]);
    for (const ids of chosen || []) {
      if (!ids.every(id => me.deck.graveyard.some(c => c.instanceId === id))) break;
      for (const id of ids) toZone(id, 'exile');
      notes.push(`${me.displayName} exiles three cards from their graveyard.`);
      run([structuredClone(effect.food)]);
    }
    return true;
  }
  if (k === 'b184C-ashiok-exile') {
    const p = playerOf(game, chosen);
    if (!p) return true;
    const ids = (p.deck.remainingLibrary || []).slice(0, 3).map(c => c.instanceId);
    for (const id of ids) toZone(id, 'exile');
    notes.push(`${p.displayName} exiles the top ${ids.length} card${ids.length === 1 ? '' : 's'} of their library.`);
    return true;
  }
  if (k === 'b184C-ashiok-raise') {
    if (!chosen || zoneOf(game, chosen) !== 'exile') { notes.push('No creature card with that mana value is exiled with this.'); return true; }
    if (enter(chosen)) addType(chosen, 'Nightmare');
    return true;
  }
  if (k === 'b184C-ashiok-all') {
    for (const p of oppsOf(game, controllerId)) for (const id of [...(p.deck.hand || []), ...(p.deck.graveyard || [])].map(c => c.instanceId)) toZone(id, 'exile');
    notes.push("All cards in opponents' hands and graveyards are exiled.");
    return true;
  }
  if (k === 'b184C-plants') {
    const n = [].concat(chosen || []).filter(id => onField(game, id)).length;
    if (n) run([{ ...structuredClone(effect.token), amount: n }]);
    return true;
  }
  if (k === 'b184C-arm') {
    for (const id of chosen || []) if (onField(game, id) && src()) run([{ kind: 'attach', equipmentId: id, creatureId: bindings.sourceId }]);
    return true;
  }
  if (k === 'b184C-kindred') {
    if (!chosen) return true;
    if (chosen.pick && zoneOf(game, chosen.pick)) enter(chosen.pick);
    const lib = new Set((me.deck.remainingLibrary || []).map(c => c.instanceId));
    for (const id of chosen.seen) if (id !== chosen.pick && lib.has(id)) toZone(id, 'library', { position: 'bottom' });
    return true;
  }
  if (k === 'b184C-evra') {
    const h = src();
    if (!h) { notes.push('It is no longer on the battlefield.'); return true; }
    const power = effectivePower(h.card, definitionFor(game, h.card), game), life = Number(me.life || 0);
    if (power !== life) run([{ kind: 'life', scope: 'you', amount: Math.abs(power - life), ...(power < life ? { deltaSign: -1 } : {}) }]);
    // Life can't have changed (a player who can't gain life): then nothing is exchanged.
    if (Number(me.life || 0) === life && power !== life) return true;
    h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, power: life, toughness: null, expires: null }];
    notes.push(`${me.displayName} exchanges their life total (${life}) with ${nameOf(game, h.card)}'s power (${power}).`);
    return true;
  }
  if (k === 'b184C-dredge') {
    for (const id of chosen || []) if (zoneOf(game, id) === 'graveyard') enter(id);
    return true;
  }
  if (k === 'b184C-step') {
    const who = (chosen || []).map(id => playerOf(game, id)).filter(Boolean);
    for (const p of who) {
      for (const id of [...(p.deck.hand || []), ...(p.deck.graveyard || [])].map(c => c.instanceId)) toZone(id, 'library', { position: 'bottom' });
      shuffleLibrary(p.deck); emitFx({ type: 'library-shuffled', playerId: p.playerId, controllerId: p.playerId });
    }
    for (const p of who) run([{ kind: 'draw', scope: 'target', playerId: p.playerId, amount: 7 }]);
    return true;
  }
  if (k === 'b184C-bond') {
    for (const id of chosen || []) {
      const h = onField(game, id);
      if (!h) continue;
      const p = playerOf(game, h.card.controllerId || h.player.playerId), n = nameOf(game, h.card);
      toZone(id, 'graveyard', { moveReason: 'sacrifice' });
      notes.push(`${p?.displayName} sacrifices ${n}.`);
    }
    return true;
  }
  if (k === 'b184C-kraken') {
    const h = chosen && onField(game, chosen), s = src();
    if (!h || h.card.tapped || !s || s.card.tapped) return true;
    setTapped(h.card, true);
    emitFx({ type: 'tapped', sourceId: h.card.instanceId, controllerId: h.card.controllerId, byControllerId: controllerId, wasTapped: false });
    setTapped(s.card, true);
    emitFx({ type: 'tapped', sourceId: s.card.instanceId, controllerId: s.card.controllerId, byControllerId: controllerId, wasTapped: false });
    run([structuredClone(effect.token)]);
    return true;
  }
  return false;
}
