// Card rules batch 81 (agent A): the last by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability resolves
// are asked by gatherB191A (hooked in ops.js).
//  Gremlin Mine, Feral Contest, Planar Overlay, Haunting Echoes, Sowing Salt, Venarian Glimmer, Talara's Bane, Lost Hours,
//  Prying Questions, Self-Inflicted Wound, Balshan Beguiler, Cruel Fate, Purging Scythe, Joint Assault, Spirit Flare,
//  Graven Dominator, Wiitigo, Brass-Talon Chimera, Flowstone Sculpture, Mistform Wakecaster, Opal Acrolith, Cunning,
//  River's Grasp, Phosphorescent Feast, Keeper of the Flame, Glamer Spinners, Prismatic Circle, Earthlore, Tainted Specter.
//  Also: a flashback cost's "Pay N life" (flashbackLifeB191A, casting.js; it was never paid).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { shuffleLibrary } from './deck.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
import { effectiveToughness } from './combat.js';
import { candidatesFor, protectedFrom, NoLegalChoice } from '../game/requirements.js';
import { attach, enchantTarget } from '../game/attachments.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.$/, '');
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const ctrlOf = (c, p) => c.controllerId || p.playerId;
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));
const target = (scope, bind = 'target0', extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });
const player = (opponent = false) => ({ kind: 'player', bind: 'player0', scope: opponent ? 'opponent' : 'player', label: opponent ? 'target opponent' : 'target player' });
const one = (kind, extra = {}, reqs = []) => done([{ kind, ...extra }], reqs);
/** The names a card has in a zone other than the stack or battlefield (a split card has both). */
const namesOf = d => (d?.layout === 'split' ? String(d.name || '').split(' // ') : [String(d?.name || '').split(' // ')[0]]).map(n => n.trim().toLowerCase()).filter(Boolean);
const sameName = (a, b) => namesOf(a).some(n => namesOf(b).includes(n));
const keyword = k => ({ kind: 'keyword', keyword: k, enabled: true, expires: null });
const giveForever = (card, k) => { card.temporaryEffects = [...(card.temporaryEffects || []), keyword(k)]; };

const WHOLE = [
  ['Gremlin Mine', /^Remove up to four charge counters from target noncreature artifact$/i, () => one('b191A-drain', { bind: 'target0', counter: 'charge', max: 4, pickBind: 'n191A' }, [target('target noncreature artifact')])],
  ['Feral Contest', /^Put a \+1\/\+1 counter on target creature you control\. Another target creature blocks it this turn if able$/i, () => done(
    [{ kind: 'counter', bind: 'target0', counter: '+1/+1', amount: 1 }, { kind: 'b191A-must-block-it', bind: 'target0', blockerBind: 'target1' }],
    [target('target creature you control'), target('target creature', 'target1', { excludeBind: 'target0', label: 'another target creature' })])],
  ['Planar Overlay', /^Each player chooses a land they control of each basic land type\. Return those lands to their owners' hands$/i, () => one('b191A-overlay', { pickBind: 'overlay191A' })],
  ['Haunting Echoes', /^Exile all cards from target player's graveyard other than basic land cards\. For each card exiled this way, search that player's library for all cards with the same name as that card and exile them\. Then that player shuffles$/i, () => one('b191A-echoes', { playerBind: 'player0' }, [player()])],
  ['Sowing Salt', /^Exile target nonbasic land\. Search its controller's graveyard, hand, and library for all cards with the same name as that land and exile them\. Then that player shuffles$/i, () => one('b191A-salt', { bind: 'target0' }, [target('target nonbasic land')])],
  ['Venarian Glimmer', /^Target player reveals their hand\. You choose a nonland card with mana value X or less from it\. That player discards that card$/i, () => one('b191A-discard', { playerBind: 'player0', pickBind: 'pick191A', words: 'nonland', mvX: true }, [player()])],
  ["Talara's Bane", /^Target opponent reveals their hand\. You choose a green or white creature card from it\. You gain life equal to that creature card's toughness, then that player discards that card$/i, () => one('b191A-discard', { playerBind: 'player0', pickBind: 'pick191A', words: 'green or white creature', gainToughness: true }, [player(true)])],
  ['Lost Hours', /^Target player reveals their hand\. You choose a nonland card from it\. That player puts that card into their library third from the top$/i, () => one('b191A-third', { playerBind: 'player0', pickBind: 'pick191A' }, [player()])],
  ['Prying Questions', /^Target opponent loses 3 life and puts a card from their hand on top of their library$/i, () => done(
    [{ kind: 'life', scope: 'you', amount: 3, deltaSign: -1, bind: 'player0' }, { kind: 'b191A-hand-top', playerBind: 'player0', pickBind: 'pick191A' }], [player(true)])],
  ['Self-Inflicted Wound', /^Target opponent sacrifices a green or white creature of their choice\. If that player does, they lose 2 life$/i, () => one('b191A-wound', { playerBind: 'player0', pickBind: 'pick191A' }, [player(true)])],
  ['Balshan Beguiler', /^that player reveals the top two cards of their library\. You choose one of those cards and put it into their graveyard$/i, () => one('b191A-top-pick', { playerBind: 'eventPlayer', pickBind: 'pick191A', n: 2 })],
  ['Cruel Fate', /^Look at the top five cards of target opponent's library\. Put one of those cards into that player's graveyard and the rest on top of their library in any order$/i, () => one('b191A-top-pick', { playerBind: 'player0', pickBind: 'pick191A', n: 5, orderBind: 'order191A' }, [player(true)])],
  ['Purging Scythe', /^this artifact deals 2 damage to the creature with the least toughness\. If two or more creatures are tied for least toughness, you choose one of them$/i, () => one('b191A-scythe', { pickBind: 'pick191A', amount: 2 })],
  ['Joint Assault', /^Target creature gets \+2\/\+2 until end of turn\. If it's paired with a creature, that creature also gets \+2\/\+2 until end of turn$/i, () => done(
    [{ kind: 'pump', bind: 'target0', power: 2, toughness: 2, expires: 'cleanup' }, { kind: 'b191A-paired', bind: 'target0' }], [target('target creature')])],
  ['Spirit Flare', /^Tap target untapped creature you control\. If you do, it deals damage equal to its power to target attacking or blocking creature an opponent controls(?:\nFlashback\s*—\s*\{1\}\{W\}, Pay 3 life)?$/i, () => done(
    [{ kind: 'b191A-flare', bind: 'target0', otherBind: 'target1' }],
    [target('target untapped creature you control'), target('target attacking or blocking creature an opponent controls', 'target1')])],
  ['Graven Dominator', /^each other creature has base power and toughness 1\/1 until end of turn$/i, () => one('b191A-shrink')],
  ['Wiitigo', /^put a \+1\/\+1 counter on this creature if it has blocked or been blocked since your last upkeep\. Otherwise, remove a \+1\/\+1 counter from it$/i, () => one('b191A-wiitigo')],
  ['Brass-Talon Chimera', /^Put a \+2\/\+2 counter on target Chimera creature\. It gains first strike$/i, () => done(
    [{ kind: 'counter', bind: 'target0', counter: '+2/+2', amount: 1 }, { kind: 'b191A-forever', bind: 'target0', keyword: 'First strike' }], [target('target Chimera creature')])],
  ['Flowstone Sculpture', /^Put a \+1\/\+1 counter on this creature or this creature gains flying, first strike, or trample$/i, () => one('b191A-flowstone', { pickBind: 'mode191A' })],
  ['Mistform Wakecaster', /^Choose a creature type\. Each creature you control becomes that type until end of turn$/i, () => one('b191A-all-become', { pickBind: 'type191A' })],
  // "Becomes a creature" with no "in addition": it stops being an enchantment, and {0} turns it back.
  ['Opal Acrolith', /^if this permanent is an enchantment, it becomes a 2\/4 Soldier creature$/i, () => one('b191A-opal-wake')],
  ['Opal Acrolith', /^This permanent becomes an enchantment$/i, () => one('b191A-opal-sleep')],
  ['Cunning', /^sacrifice this Aura at the beginning of the next cleanup step$/i, () => one('b191A-cleanup-sac')],
  ["River's Grasp", /^If \{U\} was spent to cast this spell, return up to one target creature to its owner's hand\. If \{B\} was spent to cast this spell, target player reveals their hand, you choose a nonland card from it, then that player discards that card$/i, () => done(
    [{ kind: 'b191A-if-spent', color: 'U', then: [{ kind: 'bounce', bind: 'target0' }] }, { kind: 'b191A-discard', playerBind: 'player0', pickBind: 'pick191A', words: 'nonland', spent: 'B' }],
    [target('target creature', 'target0', { optional: true, label: 'up to one target creature' }), player()])],
  ['Phosphorescent Feast', /^Chroma — Reveal any number of cards in your hand\. You gain 2 life for each green mana symbol in those cards' mana costs$/i, () => one('b191A-feast', { pickBind: 'show191A' })],
  ['Keeper of the Flame', /^Choose target opponent who has more life than you do as you activate this ability\. (?:This creature|SELF) deals 2 damage to that player$/i, () => done(
    [{ kind: 'damage', bind: 'player0', amount: 2 }], [{ kind: 'b191A-richer', bind: 'player0', label: 'target opponent who has more life than you' }])],
  ['Glamer Spinners', /^attach all Auras enchanting target permanent to another permanent with the same controller$/i, () => one('b191A-auras', { bind: 'target0', pickBind: 'dest191A' }, [target('target permanent')])],
  ['Prismatic Circle', /^The next time a source of your choice of the chosen color would deal damage to you this turn, prevent that damage$/i, () => one('b191A-circle', { pickBind: 'source191A' })],
  ['Tainted Specter', /^Target player discards a card unless they put a card from their hand on top of their library\. If that player discards a card this way, (?:this creature|SELF) deals 1 damage to each creature and each player(?:\. Activate only as a sorcery)?$/i, compileFn => {
    const r = compileFn('This creature deals 1 damage to each creature and each player.', { sourceName: 'Tainted Specter' });
    return r?.supported && !r.requirements.length ? one('b191A-specter', { playerBind: 'player0', pickBind: 'pick191A', then: r.effects }, [player()]) : null;
  }]
];

/** Whole-text readers, each only for its own card. Returns a compile result or null. */
export function wholeB191A(text, compileFn, sourceName = '') {
  if (!sourceName) return null;
  const s = norm(text).replace(/\n+/g, sourceName === 'Spirit Flare' ? '\n' : ' ');
  for (const [name, re, build] of WHOLE) if (name === sourceName && re.test(s)) return build(compileFn);
  return null;
}

export const flashbackLifeB191A = text => Number(String(text || '').replace(/\([^()]*\)/g, '').match(/(?:^|\n)\s*Flashback\s*[—-]\s*(?:\{[^}]+\})+, Pay (\d+) life/i)?.[1] || 0);

/** ops.js: "Tap enchanted land:" is a cost (Earthlore); it was never paid. */
export function tapCostB191A(game, card, ability, costTapIds, force) {
  if (!/^Tap enchanted land$/i.test(String(ability.cost || '').trim())) return null;
  const h = onField(game, card.attachedTo);
  if (h && !h.card.tapped) { costTapIds.push(h.card.instanceId); return null; }
  return force ? null : 'The enchanted land must be untapped.';
}
/** activation-b64r.js: the matching "Activate only if …" sentence. */
export function activationPartB191A(part) {
  if (!/^if enchanted land is untapped$/i.test(part)) return null;
  return (game, player, card) => { const h = onField(game, card?.attachedTo); return h && !h.card.tapped ? null : 'Only if the enchanted land is untapped.'; };
}

/** flow.js: a block was declared (Wiitigo remembers it until its next upkeep trigger). */
export function markBlockB191A(game, blockerId, attackerId) {
  for (const id of [blockerId, attackerId]) { const h = onField(game, id); if (h && definitionFor(game, h.card)?.name === 'Wiitigo') h.card.foughtB191A = { entered: h.card.enteredTurn }; }
}

/** ops.js: the Keeper's opponent is chosen as the ability is activated, not as it resolves. */
export function castReqsB191A(cast, resolve) {
  for (let i = resolve.length - 1; i >= 0; i--) if (resolve[i].kind === 'b191A-richer') cast.push(...resolve.splice(i, 1));
}

/** effects-catalog.js gatherCatalogRequirement: "target opponent who has more life than you do". */
export function gatherReqB191A(game, ctx, req, bindings, ask, key, title, base) {
  if (req.kind !== 'b191A-richer') return false;
  const me = ctx.player, rows = candidatesFor(game, { kind: 'player', scope: 'opponent' }, me, ctx.source || null).filter(r => Number(playerOf(game, r.id)?.life || 0) > Number(me.life || 0));
  if (!rows.length) throw new NoLegalChoice('No opponent has more life than you.');
  bindings[req.bind] = ask(key, () => ({ ...base, kind: 'choose-one', title, prompt: `Choose ${req.label}.`, options: rows, targeting: true }));
  return true;
}

/** ops.js: choices made as the spell or ability resolves. */
export function gatherB191A(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b191A-'))) {
    const source = top.name || top.sourceName || definitionFor(game, top.card || { definitionId: top.sourceDefinitionId })?.name || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, who, prompt, options, extra = {}) => ask(`b191A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    const pickOne = (key, who, prompt, cards, extra = {}) => !cards.length ? null : cards.length === 1 && !extra.allowNone ? cards[0].instanceId : choose(key, who, prompt, cards.map(opt), extra);
    const them = e.playerBind ? playerOf(game, bindings[e.playerBind]) : null;
    const hand = p => (p?.deck?.hand || []).filter(c => c.instanceId !== bindings.sourceId);
    switch (e.kind) {
      case 'b191A-drain': {
        const h = onField(game, bindings[e.bind]), have = Number(h?.card.counters?.[e.counter] || 0);
        if (have > 0) bindings[e.pickBind] = ask('b191A:drain', () => ({ playerId: you.playerId, cancellable: false, kind: 'number', source, title: source, prompt: `Remove how many ${e.counter} counters?`, min: 0, max: Math.min(e.max, have) }));
        break;
      }
      case 'b191A-overlay': {
        const picks = [];
        // Active player first, then in turn order (101.4).
        const order = living(game), at = Math.max(0, order.findIndex(p => p.playerId === game.activePlayerId));
        for (const p of [...order.slice(at), ...order.slice(0, at)]) for (const type of ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']) {
          const lands = fieldOf(game).filter(({ c, p: q }) => ctrlOf(c, q) === p.playerId && !c.phasedOut && isType(definitionFor(game, c), 'Land') && new RegExp(`\\b${type}\\b`).test(definitionFor(game, c)?.typeLine || '')).map(x => x.c);
          const id = pickOne(`overlay:${p.playerId}:${type}`, p, `${p.displayName}: choose your ${type}.`, lands, { private: false });
          if (id) picks.push(id);
        }
        bindings[e.pickBind] = [...new Set(picks)];
        break;
      }
      case 'b191A-discard': {
        if (e.spent && !(bindings.colorsSpentB190C || []).includes(e.spent)) break;
        if (!them) break;
        const fits = c => {
          const d = definitionFor(game, c);
          if (e.words === 'nonland' && isType(d, 'Land')) return false;
          if (e.words === 'green or white creature' && !(isType(d, 'Creature') && (d?.colors || []).some(x => x === 'G' || x === 'W'))) return false;
          return !e.mvX || Number(d?.manaValue ?? d?.cmc ?? 0) <= Number(bindings.X || 0);
        };
        const all = hand(them), rows = all.filter(fits);
        // The hand is shown even when nothing in it can be chosen.
        const id = choose('discard', you, `${them.displayName} reveals their hand. ${rows.length ? 'Choose a card.' : 'Nothing can be chosen.'}`, all.map(c => ({ ...opt(c), disabled: !rows.includes(c) })), rows.length ? {} : { allowNone: true, noneLabel: 'Continue' });
        bindings[e.pickBind] = rows.some(c => c.instanceId === id) ? id : null;
        break;
      }
      case 'b191A-third': {
        if (!them) break;
        const all = hand(them), rows = all.filter(c => !isType(definitionFor(game, c), 'Land'));
        const id = choose('third', you, `${them.displayName} reveals their hand.`, all.map(c => ({ ...opt(c), disabled: !rows.includes(c) })), rows.length ? {} : { allowNone: true, noneLabel: 'Continue' });
        bindings[e.pickBind] = rows.some(c => c.instanceId === id) ? id : null;
        break;
      }
      case 'b191A-hand-top':
        if (them) bindings[e.pickBind] = pickOne('top', them, 'Put a card from your hand on top of your library.', hand(them));
        break;
      case 'b191A-specter': {
        if (!them) break;
        const cards = hand(them);
        if (!cards.length) break;
        const mode = choose('specter-mode', them, 'Discard a card, or put a card from your hand on top of your library?', [{ id: 'discard', label: 'Discard a card' }, { id: 'top', label: 'Put a card on top of my library' }]);
        bindings[e.pickBind] = { mode, id: pickOne('specter-card', them, mode === 'top' ? 'Choose the card to put on top.' : 'Choose the card to discard.', cards) };
        break;
      }
      case 'b191A-wound': {
        if (!them) break;
        const rows = fieldOf(game).filter(({ c, p }) => { const d = definitionFor(game, c); return ctrlOf(c, p) === them.playerId && !c.phasedOut && isType(d, 'Creature') && (d?.colors || []).some(x => x === 'G' || x === 'W'); }).map(x => x.c);
        bindings[e.pickBind] = pickOne('wound', them, 'Sacrifice a green or white creature.', rows, { private: false });
        break;
      }
      case 'b191A-top-pick': {
        if (!them) break;
        const cards = (them.deck.remainingLibrary || []).slice(0, e.n);
        const id = pickOne('toppick', you, `Choose a card to put into ${them.displayName}'s graveyard.`, cards);
        bindings[e.pickBind] = id;
        const rest = cards.filter(c => c.instanceId !== id);
        if (e.orderBind && rest.length > 1) bindings[e.orderBind] = ask('b191A:order', () => ({ playerId: you.playerId, cancellable: false, kind: 'arrange', private: true, pick: rest.length, otherLabel: 'Not placed', source, title: source, prompt: `Put these back on top of ${them.displayName}'s library. The first one you choose goes on top.`, cards: rest.map(opt) }));
        break;
      }
      case 'b191A-scythe': {
        const rows = fieldOf(game).filter(({ c }) => !c.phasedOut && isType(definitionFor(game, c), 'Creature')).map(x => x.c);
        if (!rows.length) break;
        const least = Math.min(...rows.map(c => effectiveToughness(c, definitionFor(game, c), game)));
        bindings[e.pickBind] = pickOne('scythe', you, `Choose a creature with toughness ${least}.`, rows.filter(c => effectiveToughness(c, definitionFor(game, c), game) === least), { private: false });
        break;
      }
      case 'b191A-flowstone':
        bindings[e.pickBind] = choose('flowstone', you, 'Choose one.', ['+1/+1 counter', 'Flying', 'First strike', 'Trample'].map(x => ({ id: x, label: x })), { private: false });
        break;
      case 'b191A-all-become':
        bindings[e.pickBind] = ask('b191A:type', () => ({ playerId: you.playerId, cancellable: false, kind: 'text', source, title: source, prompt: 'Choose a creature type', suggestions: CREATURE_TYPES, mustMatchSuggestion: true }));
        break;
      case 'b191A-feast': {
        const cards = hand(you);
        bindings[e.pickBind] = cards.length ? [].concat(ask('b191A:show', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-many', private: true, source, title: source, prompt: 'Reveal any number of cards from your hand.', options: cards.map(opt), min: 0, max: cards.length })) || []) : [];
        break;
      }
      case 'b191A-auras': {
        const h = onField(game, bindings[e.bind]);
        if (!h) break;
        const owner = ctrlOf(h.card, h.player), auras = aurasOn(game, h.card.instanceId);
        if (!auras.length) break;
        const rows = fieldOf(game).filter(({ c, p }) => c.instanceId !== h.card.instanceId && ctrlOf(c, p) === owner && !c.phasedOut && auras.some(a => canEnchant(game, a, c.instanceId))).map(x => x.c);
        bindings[e.pickBind] = pickOne('auras', you, 'Move the Auras to which permanent?', rows, { private: false });
        break;
      }
      case 'b191A-circle': {
        const color = onField(game, bindings.sourceId)?.card.chosenColor || bindings.chosenColor || null;
        if (!color) break;
        const rows = fieldOf(game).map(x => x.c).filter(c => (definitionFor(game, c)?.colors || []).includes(color));
        for (const x of game.stack || []) if (x.kind === 'spell' && x.card && (definitionFor(game, x.card)?.colors || []).includes(color)) rows.push(x.card);
        bindings[e.pickBind] = rows.length ? choose('circle', you, 'Choose a source of the chosen color.', rows.map(opt), { private: false }) : null;
        break;
      }
      default: break;
    }
  }
}

const aurasOn = (game, id) => fieldOf(game).filter(({ c }) => c.attachedTo === id && /\bAura\b/.test(definitionFor(game, c)?.typeLine || ''));
/** Could this Aura legally enchant that permanent (its Enchant line, from its controller's side, and protection)? */
function canEnchant(game, { c, p }, hostId) {
  const def = definitionFor(game, c), me = playerOf(game, ctrlOf(c, p));
  if (!candidatesFor(game, { kind: 'choose-permanent', scope: `target ${enchantTarget(def)}` }, me, c).some(r => r.id === hostId)) return false;
  return !protectedFrom(game, onField(game, hostId).card, { ...c, ...def });
}

/** Effects. `run(effects)` resolves ordinary effects with the same bindings; `emit` passes events on. */
export function applyB191A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const them = effect.playerBind ? playerOf(game, bindings[effect.playerBind]) : null;
  const move = (id, to, extra = {}) => moveCard(game, id, to, { onEvent: emit, ...extra });
  const discard = (p, id) => {
    const i = p.deck.hand.findIndex(c => c.instanceId === id);
    if (i < 0) return false;
    const [c] = p.deck.hand.splice(i, 1);
    c.zone = 'graveyard'; p.deck.graveyard.push(c);
    emit({ type: 'discard', playerId: p.playerId, sourceId: c.instanceId, definitionId: c.definitionId, typeLine: definitionFor(game, c)?.typeLine || '' });
    notes.push(`${p.displayName} discards ${nameOf(game, c)}.`);
    return true;
  };
  const toLibrary = (p, id, at) => {
    const i = p.deck.hand.findIndex(c => c.instanceId === id);
    if (i < 0) return;
    const [c] = p.deck.hand.splice(i, 1);
    c.zone = 'library'; p.deck.remainingLibrary.splice(Math.min(at, p.deck.remainingLibrary.length), 0, c);
    notes.push(`${p.displayName} puts a card from their hand ${at ? 'third from the top of' : 'on top of'} their library.`);
  };
  /** Exile every card of that player's in these zones with the same name as one of `defs`. */
  const exileNamed = (p, defs, zones) => {
    let n = 0;
    for (const zone of zones) for (const c of [...(p.deck[zone] || [])]) if (defs.some(d => sameName(d, definitionFor(game, c)))) { move(c.instanceId, 'exile'); n++; }
    notes.push(`${n} more card${n === 1 ? ' is' : 's are'} exiled.`);
  };
  switch (effect.kind) {
    case 'b191A-drain': {
      const h = onField(game, bindings[effect.bind]), n = Math.min(Number(bindings[effect.pickBind] || 0), Number(h?.card.counters?.[effect.counter] || 0));
      if (!h || !n) return;
      h.card.counters[effect.counter] -= n;
      if (!h.card.counters[effect.counter]) delete h.card.counters[effect.counter];
      notes.push(`${n} ${effect.counter} counter${n === 1 ? ' is' : 's are'} removed from ${nameOf(game, h.card)}.`);
      return;
    }
    case 'b191A-must-block-it': {
      const a = onField(game, bindings[effect.bind]), b = onField(game, bindings[effect.blockerBind]);
      if (!a || !b) return;
      b.card.temporaryEffects = [...(b.card.temporaryEffects || []), { kind: 'forced-block', attackerId: a.card.instanceId, expires: 'cleanup' }];
      notes.push(`${nameOf(game, b.card)} blocks ${nameOf(game, a.card)} this turn if able.`);
      return;
    }
    case 'b191A-overlay': {
      for (const id of bindings[effect.pickBind] || []) if (onField(game, id)) move(id, 'hand');
      notes.push('The chosen lands return to their owners’ hands.');
      return;
    }
    case 'b191A-echoes': {
      if (!them) return;
      const gone = (them.deck.graveyard || []).filter(c => { const d = definitionFor(game, c); return !(isType(d, 'Basic') && isType(d, 'Land')); });
      const defs = gone.map(c => definitionFor(game, c));
      for (const c of gone) move(c.instanceId, 'exile');
      notes.push(`${gone.length} card${gone.length === 1 ? ' is' : 's are'} exiled from ${them.displayName}’s graveyard.`);
      exileNamed(them, defs, ['remainingLibrary']);
      shuffleLibrary(them.deck);
      return;
    }
    case 'b191A-salt': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) return;
      const def = definitionFor(game, h.card), who = playerOf(game, ctrlOf(h.card, h.player));
      move(h.card.instanceId, 'exile');
      notes.push(`${def.name} is exiled.`);
      if (!who) return;
      exileNamed(who, [def], ['graveyard', 'hand', 'remainingLibrary']);
      shuffleLibrary(who.deck);
      return;
    }
    case 'b191A-discard': {
      const id = bindings[effect.pickBind];
      if (effect.spent && !(bindings.colorsSpentB190C || []).includes(effect.spent)) return;
      const card = them?.deck.hand.find(c => c.instanceId === id);
      if (!card) { notes.push('Nothing is chosen.'); return; }
      if (effect.gainToughness) {
        const t = Math.max(0, Number(effectiveToughness(card, definitionFor(game, card), game)) || 0);
        run([{ kind: 'life', scope: 'you', amount: t, deltaSign: 1 }]);
      }
      discard(them, id);
      return;
    }
    case 'b191A-third':
      if (them && bindings[effect.pickBind]) toLibrary(them, bindings[effect.pickBind], 2);
      return;
    case 'b191A-hand-top':
      if (them && bindings[effect.pickBind]) toLibrary(them, bindings[effect.pickBind], 0);
      return;
    case 'b191A-specter': {
      const pick = bindings[effect.pickBind];
      if (!them || !pick?.id) return;
      if (pick.mode === 'top') toLibrary(them, pick.id, 0);
      else if (discard(them, pick.id)) run(effect.then);
      return;
    }
    case 'b191A-wound': {
      const h = onField(game, bindings[effect.pickBind]);
      if (!them || !h) return;
      const name = nameOf(game, h.card);
      move(h.card.instanceId, 'graveyard', { moveReason: 'sacrifice' });
      notes.push(`${them.displayName} sacrifices ${name}.`);
      run([{ kind: 'life', scope: 'you', amount: 2, deltaSign: -1, bind: effect.playerBind }]);
      return;
    }
    case 'b191A-top-pick': {
      if (!them) return;
      const lib = them.deck.remainingLibrary || [], order = bindings[effect.orderBind]?.top || [];
      const id = bindings[effect.pickBind];
      if (order.length) {
        const rest = order.map(x => lib.find(c => c.instanceId === x)).filter(c => c && c.instanceId !== id);
        for (const c of rest) lib.splice(lib.indexOf(c), 1);
        lib.unshift(...rest);
      }
      const card = lib.find(c => c.instanceId === id);
      if (!card) return;
      const name = nameOf(game, card);
      move(id, 'graveyard');
      notes.push(`${name} is put into ${them.displayName}’s graveyard.`);
      return;
    }
    case 'b191A-scythe':
      if (onField(game, bindings[effect.pickBind])) run([{ kind: 'damage', bind: effect.pickBind, amount: effect.amount }]);
      return;
    case 'b191A-paired': {
      const h = onField(game, bindings[effect.bind]), mate = h?.card.pairedWith && onField(game, h.card.pairedWith);
      if (!mate || mate.card.pairedWith !== h.card.instanceId || !isType(definitionFor(game, mate.card), 'Creature')) return;
      bindings.mate191A = mate.card.instanceId;
      run([{ kind: 'pump', bind: 'mate191A', power: 2, toughness: 2, expires: 'cleanup' }]);
      return;
    }
    case 'b191A-flare': {
      const h = onField(game, bindings[effect.bind]);
      if (!h || h.card.tapped) return;
      run([{ kind: 'tap', bind: effect.bind }]);
      if (onField(game, bindings[effect.otherBind])) run([{ kind: 'damage-from-selected-creature', sourceBind: effect.bind, targetBind: effect.otherBind, amount: { kind: 'source-power' } }]);
      return;
    }
    case 'b191A-shrink': {
      let n = 0;
      for (const { c } of fieldOf(game)) {
        if (c.instanceId === bindings.sourceId || !isType(definitionFor(game, c), 'Creature')) continue;
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, power: 1, toughness: 1, expires: 'cleanup' }]; n++;
      }
      notes.push(`${n} creature${n === 1 ? ' has' : 's have'} base power and toughness 1/1 until end of turn.`);
      return;
    }
    case 'b191A-wiitigo': {
      const h = onField(game, bindings.sourceId);
      if (!h) return;
      const fought = !!h.card.foughtB191A && h.card.foughtB191A.entered === h.card.enteredTurn;
      delete h.card.foughtB191A;
      if (fought) run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }]);
      else if (Number(h.card.counters?.['+1/+1'] || 0) > 0) { h.card.counters['+1/+1'] -= 1; if (!h.card.counters['+1/+1']) delete h.card.counters['+1/+1']; notes.push('Wiitigo loses a +1/+1 counter.'); }
      return;
    }
    case 'b191A-forever': {
      const h = onField(game, bindings[effect.bind]);
      if (h) { giveForever(h.card, effect.keyword); notes.push(`${nameOf(game, h.card)} gains ${effect.keyword.toLowerCase()}.`); }
      return;
    }
    case 'b191A-flowstone': {
      const h = onField(game, bindings.sourceId), mode = bindings[effect.pickBind];
      if (!h || !mode) return;
      if (mode === '+1/+1 counter') run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }]);
      else { giveForever(h.card, mode); notes.push(`${nameOf(game, h.card)} gains ${mode.toLowerCase()}.`); }
      return;
    }
    case 'b191A-all-become': {
      const type = bindings[effect.pickBind];
      if (!CREATURE_TYPES.includes(type)) return;
      for (const { c, p } of fieldOf(game)) if (ctrlOf(c, p) === controllerId && isType(definitionFor(game, c), 'Creature'))
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [type], replaceSubtypes: true, keywords: [], colors: null, power: null, toughness: null, expires: 'cleanup' }];
      notes.push(`Your creatures are ${type}s until end of turn.`);
      return;
    }
    case 'b191A-opal-wake': {
      const h = onField(game, bindings.sourceId);
      if (!h || !isType(definitionFor(game, h.card), 'Enchantment')) return;
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'animate', opalB191A: true, addTypes: ['Creature'], removeTypes: ['Enchantment'], subtypes: ['Soldier'], keywords: [], colors: null, power: 2, toughness: 4, expires: null }];
      notes.push('Opal Acrolith becomes a 2/4 Soldier creature.');
      return;
    }
    case 'b191A-opal-sleep': {
      const h = onField(game, bindings.sourceId);
      if (!h) return;
      h.card.temporaryEffects = (h.card.temporaryEffects || []).filter(e => !e?.opalB191A);
      notes.push('Opal Acrolith becomes an enchantment.');
      return;
    }
    case 'b191A-cleanup-sac': {
      const h = onField(game, bindings.sourceId);
      if (h) h.card.mirageB189C = true;   // flow.js cleanup (cleanupB189C) sacrifices it
      return;
    }
    case 'b191A-if-spent':
      if ((bindings.colorsSpentB190C || []).includes(effect.color) && effect.then.every(x => onField(game, bindings[x.bind]))) run(effect.then);
      return;
    case 'b191A-feast': {
      let n = 0;
      for (const id of bindings[effect.pickBind] || []) {
        const c = me?.deck.hand.find(x => x.instanceId === id);
        if (c) n += (String(definitionFor(game, c)?.manaCost || '').match(/\{[^}]*G[^}]*\}/g) || []).length;
      }
      if (n) run([{ kind: 'life', scope: 'you', amount: 2 * n, deltaSign: 1 }]);
      return;
    }
    case 'b191A-auras': {
      const from = bindings[effect.bind], to = bindings[effect.pickBind];
      if (!onField(game, from) || !onField(game, to)) return;
      for (const a of aurasOn(game, from)) if (canEnchant(game, a, to)) { attach(game, a.c.instanceId, to); notes.push(`${nameOf(game, a.c)} moves to ${nameOf(game, onField(game, to).card)}.`); }
      return;
    }
    case 'b191A-circle': {
      const id = bindings[effect.pickBind];
      if (!id) { notes.push('There is no source to choose.'); return; }
      run([{ kind: 'b110-prevent-from', bind: effect.pickBind, to: 'you', once: true }]);
      return;
    }
    default:
  }
}
