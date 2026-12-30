// Card rules batch 81 (agent B): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
//  - Battlemages (Nightscape, Thunderscape, Sunscape, Ana): "if it was kicked with its {X} kicker" (ops.js records which).
//  - Shyft, Terraformer, Illusionary Presence, Vigean Intuition, Stomping Slabs, Stunted Growth, Lammastide Weave,
//    Thought Hemorrhage, Reap Intellect, Quash, Shade's Breath, Wojek Apothecary, Bellowing Fiend, Rumbling Aftershocks,
//    Living Destiny, Yare, Mangara's Blessing, Rapid Fire, Pallimud (combat.js), Kongming's Contraptions (activation).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { shuffleLibrary } from './deck.js';
import { cardHasKeyword } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const headOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const hasName = (d, name) => { const n = String(name || '').trim().toLowerCase(), full = String(d?.name || '').toLowerCase(); return !!n && (full === n || full.split(' // ').includes(n)); };
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut).map(c => ({ c, p })));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };

const CARD_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'];
const BASIC_TYPES = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];
const LAND_TYPES = [...BASIC_TYPES, 'Cave', 'Desert', 'Gate', 'Lair', 'Locus', 'Mine', 'Planet', 'Power-Plant', 'Sphere', 'Tower', 'Town', "Urza's"];
// Subtypes that are not creature types: "becomes a black Shade" leaves these (Dryad Arbor stays a Forest, an artifact creature stays an Equipment).
const OTHER_SUBTYPES = [...LAND_TYPES, 'Equipment', 'Vehicle', 'Spacecraft', 'Food', 'Clue', 'Treasure', 'Blood', 'Gold', 'Map', 'Powerstone', 'Fortification', 'Contraption', 'Attraction', 'Aura', 'Saga', 'Class', 'Case', 'Room', 'Shrine', 'Background', 'Role', 'Curse', 'Cartouche', 'Shard', 'Rune', 'Siege'];
const COLOR_NAMES = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };

/** parseCondition: "it was kicked with its {2}{U} kicker". */
export function parseConditionB191B(t) {
  const m = String(t || '').match(/^it was kicked with its ((?:\{[^}]+\})+) kicker$/i);
  return m ? { test: 'b191B-kicked-with', cost: m[1].toUpperCase(), iv: true } : null;
}
export function conditionHoldsB191B(game, controllerId, effect, bindings) {
  if (effect.test !== 'b191B-kicked-with') return undefined;
  const c = locateCardInGame(game, bindings.eventCard || bindings.sourceId)?.card;
  return (c?.kickedWith || []).some(x => String(x).toUpperCase() === effect.cost);
}

/** Whole-text readers. Returns a compile result or null. */
export function wholeB191B(text, compileFn, sourceName = '') {
  const s = norm(text);
  if (!s) return null;
  let m, r;
  const c = t => compileFn(t, { sourceName });
  const self = [String(sourceName || ''), 'SELFNAME', 'SELF'].filter(Boolean);
  const isSelfWord = w => /^this (?:creature|enchantment|card)$/i.test(w) || self.some(n => n.toLowerCase() === String(w).toLowerCase());
  const target = (scope, bind = 'target0', label = scope) => ({ kind: 'target', bind, scope, label });
  const player = (scope = 'player') => ({ kind: 'player', bind: 'player0', scope, label: scope === 'opponent' ? 'Target opponent' : 'Target player' });

  // Ana Battlemage: the body after the kicker condition (the other three use the ordinary readers).
  if ((m = s.match(/^(?:if it was kicked with its ((?:\{[^}]+\})+) kicker, )?tap target untapped creature and that creature deals damage equal to its power to its controller$/i)) && compileFn) {
    const fx = [{ kind: 'tap', bind: 'target0' }, { kind: 'b191B-self-punch', bind: 'target0' }];
    r = c('Tap target untapped creature.');
    if (!ok(r) || r.requirements.length !== 1) return null;
    const base = [...r.effects, fx[1]];
    return done(m[1] ? [{ kind: 'condition', test: 'b191B-kicked-with', cost: m[1].toUpperCase(), skip: base.length, iv: true }, ...base] : base, r.requirements);
  }
  // Shyft
  if (/^(?:you may )?have this creature become the color or colors of your choice$/i.test(s))
    return done([{ kind: 'b191B-recolor', bind: 'colorsB191B' }]);
  // Terraformer
  if (/^choose a basic land type\. Each land you control becomes that type until end of turn$/i.test(s))
    return done([{ kind: 'b110-land-type', each: true, choiceBind: 'landTypeB191B', add: false, until: true }],
      [{ kind: 'choose-text', bind: 'landTypeB191B', options: BASIC_TYPES, label: 'Choose a basic land type' }]);
  // Illusionary Presence
  if (/^choose a land type\. This creature gains landwalk of the chosen type until end of turn$/i.test(s))
    return done([{ kind: 'b191B-walk', choiceBind: 'walkB191B' }], [{ kind: 'choose-text', bind: 'walkB191B', options: LAND_TYPES, label: 'Choose a land type' }]);
  // Vigean Intuition
  if (/^choose a card type, then reveal the top four cards of your library\. Put all cards of the chosen type revealed this way into your hand and the rest into your graveyard$/i.test(s))
    return done([{ kind: 'b191B-vigean', choiceBind: 'typeB191B' }], [{ kind: 'choose-text', bind: 'typeB191B', options: CARD_TYPES, label: 'Choose a card type' }]);
  // Stomping Slabs
  if ((m = s.match(/^reveal the top seven cards of your library, then put those cards on the bottom of your library in any order\. If a card named (.+?) was revealed this way, (.+?) deals 7 damage to any target$/i)) && isSelfWord(m[2]))
    return done([{ kind: 'b191B-slabs', name: sourceName, bind: 'target0' }], [target('any target')]);
  // Stunted Growth
  if (/^target player chooses three cards from their hand and puts them on top of their library in any order$/i.test(s))
    return done([{ kind: 'b191B-stunt', bind: 'stuntB191B', playerBind: 'player0' }], [player()]);
  // Lammastide Weave
  if (/^choose a card name, then target player mills a card\. If a card with the chosen name was milled this way, you gain life equal to its mana value\. Draw a card$/i.test(s))
    return done([{ kind: 'b191B-weave', bind: 'weaveB191B', playerBind: 'player0' }, { kind: 'draw', scope: 'you', amount: 1 }], [player()]);
  // Thought Hemorrhage
  if ((m = s.match(/^choose a nonland card name\. Target player reveals their hand\. (.+?) deals 3 damage to that player for each card with the chosen name revealed this way\. Search that player's graveyard, hand, and library for all cards with that name and exile them\. Then that player shuffles$/i)) && isSelfWord(m[1]))
    return done([{ kind: 'b191B-hemorrhage', bind: 'bloodB191B', playerBind: 'player0' }], [player()]);
  // Reap Intellect
  if (/^target opponent reveals their hand\. You choose up to X nonland cards from it and exile them\. For each card exiled this way, search that player's graveyard, hand, and library for any number of cards with the same name as that card and exile them\. Then that player shuffles$/i.test(s))
    return done([{ kind: 'b191B-reap', bind: 'reapB191B', playerBind: 'player0' }], [player('opponent')]);
  // Quash
  if (/^counter target instant or sorcery spell\. Search its controller's graveyard, hand, and library for all cards with the same name as that spell and exile them\. Then that player shuffles$/i.test(s) && compileFn) {
    r = c('Counter target instant or sorcery spell.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter-spell' || r.requirements.length !== 1) return null;
    const bind = r.requirements[0].bind;
    return done([{ kind: 'b191B-note-spell', bind }, r.effects[0], { kind: 'b191B-quash' }], r.requirements);
  }
  // Shade's Breath
  if ((m = s.match(/^until end of turn, each creature you control becomes a black Shade and gains "(\{B\}: This creature gets \+1\/\+1 until end of turn\.?)"\.?$/i)))
    return done([{ kind: 'grant-text-each', filter: 'creature', texts: [m[1]], until: 'turn' }, { kind: 'b191B-shade' }]);
  // Wojek Apothecary
  if (/^(?:radiance — )?prevent the next 1 damage that would be dealt to target creature and each other creature that shares a color with it this turn$/i.test(s))
    return done([{ kind: 'b191B-radiance-shield', bind: 'target0', amount: 1 }], [target('target creature')]);
  // Bellowing Fiend
  if ((m = s.match(/^(.+?) deals 3 damage to that creature's controller and 3 damage to you$/i)) && isSelfWord(m[1]))
    return done([{ kind: 'b191B-fiend' }]);
  // Rumbling Aftershocks
  if ((m = s.match(/^(?:you may )?have (.+?) deal damage to any target equal to the number of times that spell was kicked$/i)) && isSelfWord(m[1]))
    return done([{ kind: 'b191B-aftershock', bind: 'target0' }], [target('any target')]);
  // Living Destiny (the reveal is its cost: casting.js / ops.js)
  if (/^(?:as an additional cost to cast this spell, reveal a creature card from your hand\. )?you gain life equal to the revealed card's mana value$/i.test(s))
    return done([{ kind: 'b191B-gain-revealed' }]);
  // Yare
  if (/^target creature defending player controls gets \+3\/\+0 until end of turn\. That creature can block up to two additional creatures this turn$/i.test(s) && compileFn) {
    r = c('Target creature defending player controls gets +3/+0 until end of turn.');
    return ok(r) && r.effects.length === 1 && r.requirements.length === 1
      ? done([r.effects[0], { kind: 'b101-temp', bind: r.requirements[0].bind, fx: { kind: 'extra-blocks', amount: 2, expires: 'cleanup' }, note: 'can block more creatures this turn' }], r.requirements) : null;
  }
  // Mangara's Blessing
  if (/^you gain 2 life, and you return this card from your graveyard to your hand at the beginning of the next end step$/i.test(s))
    return done([{ kind: 'life', scope: 'you', amount: 2, deltaSign: 1 }, { kind: 'b191B-return-later' }]);
  // The spell part of Mangara's Blessing: the discard line is a triggered ability, not part of the spell.
  if (/^you gain 5 life\. When a spell or ability an opponent controls causes you to discard this card, /i.test(s) && compileFn) {
    r = c('You gain 5 life.');
    return ok(r) ? r : null;
  }
  // Rapid Fire
  if (/^(?:cast this spell only before blockers are declared\. )?target creature gains first strike until end of turn\. If it doesn't have rampage, that creature gains rampage 2 until end of turn$/i.test(s) && compileFn) {
    r = c('Target creature gains first strike until end of turn.');
    return ok(r) && r.effects.length === 1 && r.requirements.length === 1 ? done([r.effects[0], { kind: 'b191B-rapid', bind: r.requirements[0].bind }], r.requirements) : null;
  }
  return null;
}

/** ops.js: choices made as the spell or ability resolves. */
export function gatherB191B(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b191B-'))) {
    const source = top.name || top.sourceName || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const head = who => ({ playerId: who.playerId, cancellable: false, private: true, source, title: source });
    const one = (k, who, prompt, options) => { const v = ask(`b191B:${k}`, () => ({ ...head(who), kind: 'choose-one', prompt, options })); return options.some(o => o.id === v) ? v : null; };
    const many = (k, who, prompt, options, min, max) => (!options.length || max <= 0 ? [] : [].concat(ask(`b191B:${k}`, () => ({ ...head(who), kind: 'choose-many', prompt, options, min, max })) || []).filter(id => options.some(o => o.id === id)).slice(0, max));
    const name = (k, prompt) => String(ask(`b191B:${k}`, () => ({ ...head(you), kind: 'text', prompt, suggestions: seen() })) || '').trim();
    const seen = () => [...new Set((game.players || []).flatMap(p => [...(p.deck?.battlefield || []), ...(p.deck?.graveyard || []), ...(p.deck?.exile || [])]).filter(c => !c.faceDownKind).map(c => definitionFor(game, c)?.name).filter(Boolean))].sort();
    const them = playerOf(game, bindings[e.playerBind]);
    switch (e.kind) {
      case 'b191B-recolor':
        if (onField(game, bindings.sourceId)) bindings[e.bind] = many('colors', you, 'Choose the color or colors (none to leave it as it is).', Object.entries(COLOR_NAMES).map(([id, label]) => ({ id, label })), 0, 5);
        break;
      case 'b191B-stunt': {
        if (!them) break;
        const rows = [...(them.deck?.hand || [])].filter(c => c.instanceId !== bindings.sourceId);
        const picks = [];
        for (let i = 0; i < 3 && rows.length; i++) {
          const id = rows.length === 1 ? rows[0].instanceId : one(`stunt${i}`, them, ['Choose the card to be on top of your library.', 'Choose the second card from the top.', 'Choose the third card from the top.'][i], rows.map(opt));
          const at = rows.findIndex(c => c.instanceId === id);
          if (at < 0) break;
          picks.push(id); rows.splice(at, 1);
        }
        bindings[e.bind] = picks;
        break;
      }
      case 'b191B-weave':
        if (them) bindings[e.bind] = name('name', 'Choose a card name.');
        break;
      case 'b191B-hemorrhage':
        if (them) bindings[e.bind] = name('name', 'Choose a nonland card name.');
        break;
      case 'b191B-reap': {
        if (!them) break;
        const X = Number(bindings.X || 0);
        const rows = (them.deck?.hand || []).filter(c => !isType(definitionFor(game, c), 'Land'));
        const first = many('hand', you, `${them.displayName}'s hand: exile up to ${X} nonland cards.`, rows.map(opt), 0, Math.min(X, rows.length));
        const names = [...new Set(first.map(id => definitionFor(game, rows.find(c => c.instanceId === id))?.name).filter(Boolean))];
        const extra = [];
        names.forEach((n, i) => {
          const zones = [['graveyard', them.deck?.graveyard], ['hand', them.deck?.hand], ['library', them.deck?.remainingLibrary]];
          const same = zones.flatMap(([z, list]) => (list || []).filter(c => hasName(definitionFor(game, c), n) && !first.includes(c.instanceId)).map(c => ({ ...opt(c), sub: `In their ${z}` })));
          extra.push(...many(`same${i}`, you, `Exile any number of other cards named ${n}.`, same, 0, same.length));
        });
        bindings[e.bind] = [...first, ...extra];
        break;
      }
    }
  }
}

/** effects.js: the effects. `run(effects, extra, who)` applies ordinary effects, `emit` sends events. */
export function applyB191B(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  const me = playerOf(game, controllerId);
  const def = x => definitionFor(game, x);
  const zoneOf = id => (id ? locateCardInGame(game, id) : null);
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...extra, onEvent: emit });
  const exile = id => { const h = zoneOf(id); if (!h || h.zone === 'exile') return false; notes.push(`${nameOf(game, h.card)} is exiled.`); move(id, 'exile'); return true; };
  const shuffle = p => { shuffleLibrary(p.deck); notes.push(`${p.displayName} shuffles.`); };
  const zonesWith = (p, name) => [...(p.deck.graveyard || []), ...(p.deck.hand || []), ...(p.deck.remainingLibrary || [])].filter(x => hasName(def(x), name)).map(x => x.instanceId);
  const reveal = (p, cards) => notes.push(`${p.displayName} reveals ${cards.length ? cards.map(x => nameOf(game, x)).join(', ') : 'no cards'}.`);

  switch (k) {
    case 'b191B-self-punch': {
      const h = onField(game, bindings[effect.bind]);
      if (!h || !isType(def(h.card), 'Creature')) return;
      const who = h.card.controllerId || h.player.playerId;
      run([{ kind: 'damage-from-selected-creature', sourceBind: '__b191Bs', targetBind: '__b191Bp', bind: '__b191Bp' }], { __b191Bs: h.card.instanceId, __b191Bp: who });
      return;
    }
    case 'b191B-recolor': {
      const colors = bindings[effect.bind] || [], h = onField(game, bindings.sourceId);
      if (!h || !colors.length) return;
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []).filter(e => !e?.recolorB191B), { kind: 'animate', recolorB191B: true, addTypes: [], subtypes: [], keywords: [], colors }];
      notes.push(`${nameOf(game, h.card)} becomes ${colors.map(x => COLOR_NAMES[x]).join(' and ')}.`);
      return;
    }
    case 'b191B-walk': {
      const type = bindings[effect.choiceBind];
      if (!type) return;
      run([{ kind: 'grant-keyword', bind: 'sourceId', keyword: `${type.toLowerCase()}walk`, enabled: true, expires: 'cleanup' }]);
      return;
    }
    case 'b191B-vigean': {
      const type = bindings[effect.choiceBind];
      if (!me || !type) return;
      const shown = (me.deck.remainingLibrary || []).slice(0, 4);
      reveal(me, shown);
      for (const x of shown) {
        const hit = isType(def(x), type) || (type === 'Kindred' && isType(def(x), 'Tribal'));
        move(x.instanceId, hit ? 'hand' : 'graveyard');
      }
      return;
    }
    case 'b191B-slabs': {
      if (!me) return;
      const lib = me.deck.remainingLibrary || [], shown = lib.splice(0, 7);
      reveal(me, shown);
      lib.push(...shown);
      if (shown.some(x => hasName(def(x), effect.name))) run([{ kind: 'damage', amount: 7, bind: effect.bind, sourceName: effect.name }]);
      return;
    }
    case 'b191B-stunt': {
      const them = playerOf(game, bindings[effect.playerBind]);
      if (!them) return;
      const picks = (bindings[effect.bind] || []).filter(id => zoneOf(id)?.zone === 'hand');
      for (const id of picks.slice().reverse()) move(id, 'library', { position: 'top' });   // the last one moved ends on top: the first pick
      notes.push(`${them.displayName} puts ${picks.length} card${picks.length === 1 ? '' : 's'} from their hand on top of their library.`);
      return;
    }
    case 'b191B-weave': {
      const them = playerOf(game, bindings[effect.playerBind]), said = bindings[effect.bind];
      if (!them) return;
      notes.push(`${said || 'No name'} is named.`);
      const card = (them.deck.remainingLibrary || [])[0];
      const hit = card && hasName(def(card), said) ? mv(def(card)) : null;
      run([{ kind: 'mill', scope: 'you', amount: 1, bind: effect.playerBind }]);
      if (hit !== null && hit > 0) run([{ kind: 'life', scope: 'you', amount: hit, deltaSign: 1 }]);
      return;
    }
    case 'b191B-hemorrhage': {
      const them = playerOf(game, bindings[effect.playerBind]), said = bindings[effect.bind];
      if (!them) return;
      reveal(them, them.deck.hand || []);
      // A land card's name could not have been chosen.
      const fits = d => hasName(d, said) && !isType(d, 'Land');
      const n = (them.deck.hand || []).filter(x => fits(def(x))).length;
      notes.push(`${said || 'No name'} is named.`);
      if (n) run([{ kind: 'damage', amount: 3 * n, bind: effect.playerBind }]);
      const ids = [...(them.deck.graveyard || []), ...(them.deck.hand || []), ...(them.deck.remainingLibrary || [])].filter(x => fits(def(x))).map(x => x.instanceId);
      for (const id of ids) exile(id);
      shuffle(them);
      return;
    }
    case 'b191B-reap': {
      const them = playerOf(game, bindings[effect.playerBind]);
      if (!them) return;
      reveal(them, them.deck.hand || []);
      for (const id of bindings[effect.bind] || []) if (['graveyard', 'hand', 'remainingLibrary'].includes(zoneOf(id)?.zone)) exile(id);
      shuffle(them);
      return;
    }
    case 'b191B-note-spell': {
      const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]);
      const card = obj && (obj.card || locateCardInGame(game, obj.sourceId || obj.instanceId)?.card);
      const name = card ? def(card)?.name : null;
      if (obj && name) Object.defineProperty(bindings, '__spellB191B', { value: { playerId: obj.controllerId, name }, writable: true, configurable: true, enumerable: true });
      return;
    }
    case 'b191B-quash': {
      const seen = bindings.__spellB191B, q = seen && playerOf(game, seen.playerId);
      if (!q) return;
      const ids = zonesWith(q, seen.name);
      for (const id of ids) exile(id);
      if (!ids.length) notes.push(`No cards named ${seen.name}.`);
      shuffle(q);
      return;
    }
    case 'b191B-shade': {
      for (const card of (me?.deck.battlefield || []).filter(x => !x.phasedOut && isType(def(x), 'Creature'))) {
        const kept = String(def(card)?.typeLine || '').split('//')[0].split('\u2014').slice(1).join(' ').split(/\s+/).filter(x => OTHER_SUBTYPES.includes(x));
        card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: ['Shade', ...kept], replaceSubtypes: true, keywords: [], colors: ['B'], expires: 'cleanup' }];
      }
      notes.push('Each creature you control becomes a black Shade until end of turn.');
      return;
    }
    case 'b191B-radiance-shield': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) return;
      const colors = def(h.card)?.colors || [];
      const ids = [h.card.instanceId, ...fieldOf(game).filter(({ c }) => c.instanceId !== h.card.instanceId && isType(def(c), 'Creature') && (def(c)?.colors || []).some(x => colors.includes(x))).map(x => x.c.instanceId)];
      for (const id of ids) run([{ kind: 'prevent-damage', bind: '__b191Bs', amount: effect.amount, expires: 'cleanup' }], { __b191Bs: id });
      return;
    }
    case 'b191B-fiend': {
      const who = bindings.damagedCtrlB188C || zoneOf(bindings.damagedB188C)?.card?.controllerId;
      if (who) run([{ kind: 'damage', amount: 3, bind: '__b191Bp' }], { __b191Bp: who });
      run([{ kind: 'damage', amount: 3, bind: '__b191Bp' }], { __b191Bp: controllerId });
      return;
    }
    case 'b191B-aftershock': {
      const n = Number(bindings.eventKickCountB191B || 0);
      if (n > 0) run([{ kind: 'damage', amount: n, bind: effect.bind }]);
      return;
    }
    case 'b191B-gain-revealed': {
      const n = Number(bindings.revealedManaValueB191B || 0);
      if (n > 0) run([{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }]);
      return;
    }
    case 'b191B-return-later': {
      const src = zoneOf(bindings.sourceId);
      if (!src) return;
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, when: { event: 'end-step' }, effects: [{ kind: 'b191B-return-self' }], requirements: [], sourceId: bindings.sourceId, sourceDefinitionId: src.card.definitionId, sourceName: nameOf(game, src.card) }];
      return;
    }
    case 'b191B-return-self': {
      const h = zoneOf(bindings.sourceId);
      if (h?.zone !== 'graveyard') { notes.push('It is no longer in the graveyard.'); return; }
      notes.push(`${nameOf(game, h.card)} returns to ${h.player.displayName}'s hand.`);
      move(bindings.sourceId, 'hand');
      return;
    }
    case 'b191B-rapid': {
      const h = onField(game, bindings[effect.bind]);
      if (!h || cardHasKeyword(h.card, def(h.card), 'rampage', game) || (h.card.temporaryEffects || []).some(e => e?.kind === 'keyword' && /^Rampage/i.test(e.keyword || '')) || /(?:^|\n|,\s*)Rampage \d/i.test(def(h.card)?.oracleText || '')) return;
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'keyword', keyword: 'Rampage 2', enabled: true, expires: 'cleanup' }];
      notes.push(`${nameOf(game, h.card)} gains rampage 2 until end of turn.`);
      return;
    }
  }
}

/** combat.js: Pallimud, "power is equal to the number of tapped lands the chosen player controls". */
const PALLIMUD = /^[^\n.]*?'s power is equal to the number of tapped lands the chosen player controls\.$/i;
export const STATIC_B191B = PALLIMUD;
export function powerB191B(game, card, def) {
  if (!String(def?.oracleText || '').split('\n').some(l => PALLIMUD.test(l.trim()))) return 0;
  const p = playerOf(game, card?.chosenPlayerId);
  if (!p) return 0;
  return fieldOf(game).filter(({ c, p: holder }) => (c.controllerId || holder.playerId) === p.playerId && c.tapped && isType(definitionFor(game, c), 'Land')).length;
}

/** activation-b64r.js: "Activate only …" parts (Kongming's Contraptions). */
export function activationPartB191B(s) {
  if (/^if you['’]ve been attacked this step$/i.test(s)) return (g, pl) => (g.combatState?.attackers || []).some(a => a.defenderId === pl.playerId && !a.targetId) ? null : 'Only if you have been attacked this step.';
  return null;
}
