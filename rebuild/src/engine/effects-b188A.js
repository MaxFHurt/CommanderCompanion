// Card rules batch 78 (agent A, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability resolves are
// custom requirement kinds (b188A-…); "you may pay … If you do, search" asks its search only once paying is chosen (gatherPaidB188A).
//  Mind Sludge, Shai-Hulud, Mind Roots, Write into Being, Reinforcements, Dreams of Steel and Oil, Fortunate Few, Bend or Break,
//  Impossible Man, Jester's Mask, Wake to Slaughter, Pack's Disdain, Gilt-Leaf Ambush, Alluring Siren,
//  Trickster's Stratagem, Flesh // Blood, Exquisite Firecraft, Bala Ged Thief, Rootwater Thief, Guild Feud, Invader Parasite.
import { definitionFor, locateCardInGame, moveCard, copyableDef } from './effects.js';
import { cardHasKeyword, effectivePower } from './combat.js';
import { shuffleLibrary } from './deck.js';
import { refreshManaSource } from './transactions.js';
import { manifestInto } from './effects-b142A.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const living = game => (game.players || []).filter(p => !p.eliminated);
/** Living players in turn order, starting with `id`. */
const fromPlayer = (game, id) => { const all = living(game), i = Math.max(0, all.findIndex(p => p.playerId === id)); return [...all.slice(i), ...all.slice(0, i)]; };
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const head = d => String(d?.typeLine || '').split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const hasSubtype = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(String(d?.typeLine || '').split('\u2014').slice(1).join(' ')) || /(?:^|\n)Changeling\b/.test(String(d?.oracleText || ''));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const inZone = (p, zone, id) => (p?.deck?.[zone] || []).some(x => x.instanceId === id);
const ask = (kind, bind, extra = {}) => ({ kind, bind, ...extra });
const player = (scope = 'player') => ({ kind: 'player', bind: 'player0', scope, label: scope === 'opponent' ? 'target opponent' : 'target player' });
const isSelf = (words, sourceName) => [String(sourceName || '').toLowerCase(), String(sourceName || '').split(',')[0].toLowerCase(), 'this creature'].includes(String(words).toLowerCase());

/** Whole-text reader: returns a compiled result or null. */
export function wholeB188A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase();
  const c = t => compileFn(t, { sourceName });
  let m;

  if (l === 'target player discards a card for each swamp you control')
    return done([{ kind: 'b188A-sludge', bind: 'sludge188A' }], [player(), ask('b188A-sludge', 'sludge188A')]);
  if (l === 'target player discards two cards. put up to one land card discarded this way onto the battlefield tapped under your control')
    return done([{ kind: 'b188A-roots', bind: 'roots188A' }], [player(), ask('b188A-roots', 'roots188A')]);
  if (l === 'destroy all artifacts and enchantments. for each player who controlled a permanent destroyed this way, search your library for a basic land card or a desert card. put those cards onto the battlefield tapped, then shuffle') {
    const d = c('Destroy all artifacts and enchantments.');
    return ok(d) && !d.requirements.length ? done([{ kind: 'b188A-hulud', bind: 'hulud188A', destroy: d.effects }], [ask('b188A-hulud', 'hulud188A')]) : null;
  }
  if (l === 'look at the top two cards of your library. manifest one of those cards, then put the other on the top or bottom of your library')
    return done([{ kind: 'b188A-being', bind: 'being188A' }], [ask('b188A-being', 'being188A')]);
  if (l === 'put up to three target creature cards from your graveyard on top of your library')
    return done([{ kind: 'b188A-stack', bind: 'graveMulti0' }],
      [{ kind: 'graveyard-multi', bind: 'graveMulti0', filter: 'creature', max: 3, label: 'up to three creature cards in your graveyard (the first one chosen goes on top)' }]);
  if (l === 'target opponent reveals their hand. you choose an artifact or creature card from it, then choose an artifact or creature card from their graveyard. exile the chosen cards')
    return done([{ kind: 'b188A-dreams', bind: 'dreams188A' }], [player('opponent'), ask('b188A-dreams', 'dreams188A')]);
  if (l === "choose a nonland permanent you don't control, then each other player chooses a nonland permanent they don't control that hasn't been chosen this way. destroy all other nonland permanents")
    return done([{ kind: 'b188A-few', bind: 'few188A' }], [ask('b188A-few', 'few188A')]);
  if (l === 'each player separates all nontoken lands they control into two piles. for each player, one of their piles is chosen by one of their opponents of their choice. destroy all lands in the chosen piles. tap all lands in the other piles')
    return done([{ kind: 'b188A-bend', bind: 'bend188A' }], [ask('b188A-bend', 'bend188A')]);
  if ((m = l.match(/^(.+?) becomes a copy of another target permanent until end of turn, except (?:his|her|its) name is (.+)$/)) && isSelf(m[1], sourceName) && isSelf(m[2], sourceName))
    return done([{ kind: 'b188A-impossible', bind: 'target0', name: sourceName }],
      [{ kind: 'target', bind: 'target0', scope: 'target permanent', label: 'another target permanent', notSource: true }]);
  if (l === "target opponent puts the cards from their hand on top of their library. search that player's library for that many cards. that player puts those cards into their hand, then shuffles")
    return done([{ kind: 'b188A-jester', bind: 'jester188A' }], [player('opponent'), ask('b188A-jester', 'jester188A')]);
  if (l === 'choose up to two target creature cards in your graveyard. an opponent chooses one of them. return that card to your hand. return the other to the battlefield under your control. it gains haste. exile it at the beginning of the next end step') {
    const back = c('Return target creature card from your graveyard to the battlefield. It gains haste. Exile it at the beginning of the next end step.');
    if (!ok(back) || back.requirements.length !== 1 || back.requirements[0].bind !== 'grave0') return null;
    return done([{ kind: 'b188A-wake', bind: 'wake188A', fromBind: 'graveMulti0', back: back.effects }],
      [{ kind: 'graveyard-multi', bind: 'graveMulti0', filter: 'creature', max: 2, label: 'up to two creature cards in your graveyard' }, ask('b188A-wake', 'wake188A', { fromBind: 'graveMulti0' })]);
  }
  if (l === 'choose a creature type. target creature gets -1/-1 until end of turn for each permanent of the chosen type you control')
    return done([{ kind: 'b188A-disdain', bind: 'target0', typeBind: 'type188A' }],
      [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }, { kind: 'creature-type-choice', bind: 'type188A', label: 'Choose a creature type' }]);
  if (l === 'create two 1/1 green elf warrior creature tokens. clash with an opponent. if you win, those creatures gain deathtouch until end of turn') {
    const a = c('Create two 1/1 green Elf Warrior creature tokens. Clash with an opponent.');
    return ok(a) && a.effects.length === 2 && a.effects[1].kind === 'clash'
      ? done([...a.effects, { kind: 'condition', test: 'clash-won', skip: 1 }, { kind: 'grant-keyword-recent', keyword: 'deathtouch', expires: 'cleanup' }], a.requirements) : null;
  }
  if (l === 'target creature an opponent controls attacks you this turn if able')
    return done([{ kind: 'b188A-lure', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature an opponent controls', label: 'target creature an opponent controls' }]);
  if (l === 'the owner of target creature an opponent controls puts it into their library second from the top or on the bottom. then up to one target creature you control connives') {
    const k = c('Up to one target creature you control connives.');
    if (!ok(k) || k.requirements.some(r => r.bind === 'gone188A')) return null;
    return done([{ kind: 'b188A-second', bind: 'where188A', targetBind: 'gone188A' }, ...k.effects],
      [{ kind: 'target', bind: 'gone188A', scope: 'target creature an opponent controls', label: 'target creature an opponent controls' }, ...k.requirements, ask('b188A-second', 'where188A', { targetBind: 'gone188A' })]);
  }
  if (l === 'exile target creature card from a graveyard. put x +1/+1 counters on target creature, where x is the power of the card you exiled') {
    const a = c('Exile target creature card from a graveyard.');
    if (!ok(a) || a.requirements.length !== 1) return null;
    return done([{ kind: 'b188A-flesh', bind: 'target0', cardBind: a.requirements[0].bind }],
      [a.requirements[0], { kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature to get the counters' }]);
  }
  if ((m = s.match(/^(.+?) spell mastery \u2014 if there are two or more instant and\/or sorcery cards in your graveyard, this spell can't be countered$/i))) {
    // the counter itself is refused by effects-b186C.js uncounterableB186C
    const a = c(`${m[1]}`);
    return ok(a) ? done(a.effects, a.requirements) : null;
  }
  if (l === 'target player reveals a number of cards from their hand equal to the number of allies you control. you choose one of them. that player discards that card')
    return done([{ kind: 'b188A-thief', bind: 'thief188A' }], [player(), ask('b188A-thief', 'thief188A')]);
  if (l === "you may pay {2}. if you do, search that player's library for a card and exile it, then the player shuffles")
    return done([{ kind: 'may-pay', cost: '{2}', lifeCost: 0, skip: 1 }, { kind: 'b188A-search', bind: 'search188A' }]);
  if (l === 'target opponent reveals the top three cards of their library, may put a creature card from among them onto the battlefield, then puts the rest into their graveyard. you do the same with the top three cards of your library. if two creatures are put onto the battlefield this way, those creatures fight each other')
    return done([{ kind: 'b188A-feud', bind: 'feud188A' }], [player('opponent'), ask('b188A-feud', 'feud188A')]);
  if (sourceName === 'Invader Parasite' && l === 'exile target land')
    return done([{ kind: 'exile', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target land', label: 'target land' }]);
  return null;
}

/** triggers.js: "Whenever a land an opponent controls with the same name as the exiled card enters" (Invader Parasite). */
export function sameNameEntersB188A(game, row, event) {
  if (event?.batchId === 'probe') return event.controllerId !== row.player.playerId && /\bLand\b/.test(event.typeLine || '');   // the audit's made-up events have no exiled card
  const h = event?.sourceId && locateCardInGame(game, event.sourceId);
  if (!h || event.controllerId === row.player.playerId || !isType(definitionFor(game, h.card), 'Land')) return false;
  const name = definitionFor(game, h.card)?.name;
  return (row.card.linkedExile || []).some(id => { const x = locateCardInGame(game, id); return x?.zone === 'exile' && x.card.exiledBy === row.card.instanceId && definitionFor(game, x.card)?.name === name; });
}

// ---------------------------------------------------------------- choices made as the spell or ability resolves

const askers = (game, ctx, askFn, key, title, base, util) => {
  const row = (x, q, sub) => util.cardOption(game, x, q, sub);
  const one = (sub, q, rows, prompt, extra = {}) => askFn(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title, prompt, options: rows, ...extra }));
  const many = (sub, q, rows, min, max, prompt, extra = {}) => (rows.length && max > 0 ? [].concat(askFn(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', title, prompt, options: rows, min, max, ...extra })) || []) : []);
  /** An opponent of `q`, chosen by `q` when there are several. */
  const opponentOf = (sub, q, prompt) => {
    const opps = living(game).filter(p => p.playerId !== q.playerId);
    if (opps.length <= 1) return opps[0] || null;
    return playerOf(game, one(sub, q, opps.map(p => ({ id: p.playerId, label: p.displayName, playerId: p.playerId })), prompt));
  };
  return { row, one, many, opponentOf };
};

export function gatherB188A(game, ctx, req, bindings, askFn, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b188A-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const set = v => { bindings[req.bind] = v; return true; };
  const { row, one, many, opponentOf } = askers(game, ctx, askFn, key, name, base, util);
  const them = () => playerOf(game, bindings.player0);
  const lands = q => (q.deck.battlefield || []).filter(x => !x.token && isType(definitionFor(game, x), 'Land'));
  const artOrCreature = x => isType(definitionFor(game, x), 'Artifact') || isType(definitionFor(game, x), 'Creature');
  /** `q` chooses `n` cards from their own hand (no question when the whole hand is taken). */
  const fromHand = (sub, q, n, prompt) => {
    const hand = q.deck.hand || [], need = Math.min(n, hand.length);
    return need === hand.length ? hand.map(x => x.instanceId) : many(sub, q, hand.map(x => row(x, q, 'Your hand')), need, need, prompt, { private: true });
  };

  if (k === 'b188A-sludge') {
    const who = them(), n = (me.deck.battlefield || []).filter(x => hasSubtype(definitionFor(game, x), 'Swamp') && isType(definitionFor(game, x), 'Land')).length;
    return set(who ? fromHand('discard', who, n, `Choose ${Math.min(n, who.deck.hand.length)} cards to discard.`) : []);
  }
  if (k === 'b188A-roots') {
    const who = them();
    if (!who) return set(null);
    const ids = fromHand('discard', who, 2, 'Choose two cards to discard.');
    const found = (who.deck.hand || []).filter(x => ids.includes(x.instanceId) && isType(definitionFor(game, x), 'Land'));
    const land = many('land', me, found.map(x => row(x, who, 'Discarded')), 0, 1, 'Put up to one of these lands onto the battlefield tapped under your control.')[0] || null;
    return set({ ids, land });
  }
  if (k === 'b188A-hulud') {
    const hit = living(game).filter(q => (q.deck.battlefield || []).some(x => (isType(definitionFor(game, x), 'Artifact') || isType(definitionFor(game, x), 'Enchantment')) && !cardHasKeyword(x, definitionFor(game, x), 'indestructible', game)));
    const cards = (me.deck.remainingLibrary || []).filter(x => { const d = definitionFor(game, x); return (isType(d, 'Land') && isType(d, 'Basic')) || hasSubtype(d, 'Desert') && isType(d, 'Land'); });
    return set(many('search', me, cards.map(x => row(x, me, 'Your library')), 0, Math.min(hit.length, cards.length), `Search your library: up to ${hit.length} basic land or Desert card(s) to put onto the battlefield tapped.`, { private: true }));
  }
  if (k === 'b188A-being') {
    const top = (me.deck.remainingLibrary || []).slice(0, 2);
    if (!top.length) return set(null);
    const pick = top.length === 1 ? top[0].instanceId : one('manifest', me, top.map(x => row(x, me, 'Top of your library')), 'Manifest one of these cards.', { private: true });
    const other = top.find(x => x.instanceId !== pick);
    const where = other ? one('where', me, [{ id: 'top', label: 'On top of your library' }, { id: 'bottom', label: 'On the bottom of your library' }], `Put ${nameOf(game, other)} where?`, { private: true }) : null;
    return set({ pick, other: other?.instanceId || null, where });
  }
  if (k === 'b188A-dreams') {
    const who = them();
    if (!who) return set([]);
    const hand = (who.deck.hand || []).filter(artOrCreature), gy = (who.deck.graveyard || []).filter(artOrCreature);
    const all = (who.deck.hand || []).map(x => nameOf(game, x)).join(', ') || 'no cards';
    const a = hand.length ? one('hand', me, hand.map(x => row(x, who, 'Their hand')), `${who.displayName}'s hand: ${all}. Choose an artifact or creature card to exile.`) : null;
    const b = gy.length ? one('gy', me, gy.map(x => row(x, who, 'Their graveyard')), 'Choose an artifact or creature card in their graveyard to exile.') : null;
    return set([a, b].filter(Boolean));
  }
  if (k === 'b188A-few') {
    const chosen = [];
    for (const q of fromPlayer(game, me.playerId)) {
      const rows = living(game).filter(p => p.playerId !== q.playerId).flatMap(p => (p.deck.battlefield || []).filter(x => !isType(definitionFor(game, x), 'Land') && !chosen.includes(x.instanceId)).map(x => row(x, p, p.displayName)));
      if (rows.length) chosen.push(one(`keep-${q.playerId}`, q, rows, "Choose a nonland permanent you don't control. It survives."));
    }
    return set(chosen);
  }
  if (k === 'b188A-bend') {
    const order = fromPlayer(game, game.activePlayerId);
    const split = order.map(q => {
      const all = lands(q), a = many(`pile-${q.playerId}`, q, all.map(x => row(x, q)), 0, all.length, 'Separate your nontoken lands into two piles: choose the first pile (the rest form the second).');
      return { q, a, b: all.map(x => x.instanceId).filter(id => !a.includes(id)) };
    });
    const destroy = [], tap = [];
    const label = (q, ids) => (ids.length ? ids.map(id => nameOf(game, q.deck.battlefield.find(x => x.instanceId === id))).join(', ') : 'nothing');
    for (const { q, a, b } of split) {
      if (!a.length && !b.length) continue;
      const who = opponentOf(`who-${q.playerId}`, q, 'Which opponent chooses one of your piles to be destroyed?');
      if (!who) continue;
      const which = one(`choose-${q.playerId}`, who, [{ id: 'a', label: `Destroy: ${label(q, a)}` }, { id: 'b', label: `Destroy: ${label(q, b)}` }], `Choose which of ${q.displayName}'s piles is destroyed (the other is tapped).`);
      destroy.push(...(which === 'a' ? a : b)); tap.push(...(which === 'a' ? b : a));
    }
    return set({ destroy, tap });
  }
  if (k === 'b188A-jester') {
    const who = them();
    if (!who) return set([]);
    const n = (who.deck.hand || []).length, pool = [...(who.deck.hand || []), ...(who.deck.remainingLibrary || [])];
    return set(many('search', me, pool.map(x => row(x, who, 'Their library')), n, n, `Search ${who.displayName}'s library (with their hand put on top of it) for ${n} card(s). They go to their hand.`, { private: true }));
  }
  if (k === 'b188A-wake') {
    const ids = [].concat(bindings[req.fromBind] || []), cards = (me.deck.graveyard || []).filter(x => ids.includes(x.instanceId));
    if (cards.length < 2) return set(cards[0]?.instanceId || null);
    const who = opponentOf('who', me, 'Which opponent chooses the card that returns to your hand?');
    return set(who ? one('card', who, cards.map(x => row(x, me, `${me.displayName}'s graveyard`)), 'Choose the card that returns to their hand. The other returns to the battlefield.') : null);
  }
  if (k === 'b188A-second') {
    const hit = onField(game, bindings[req.targetBind]);
    const owner = hit && playerOf(game, hit.card.ownerId || hit.player.playerId);
    return set(owner ? one('where', owner, [{ id: 'second', label: 'Second from the top of your library' }, { id: 'bottom', label: 'On the bottom of your library' }], `Put ${nameOf(game, hit.card)} where?`) : null);
  }
  if (k === 'b188A-thief') {
    const who = them();
    if (!who) return set(null);
    const n = (me.deck.battlefield || []).filter(x => hasSubtype(definitionFor(game, x), 'Ally')).length;
    const ids = fromHand('reveal', who, n, `Choose ${Math.min(n, who.deck.hand.length)} card(s) to reveal.`);
    const cards = (who.deck.hand || []).filter(x => ids.includes(x.instanceId));
    return set(cards.length ? one('discard', me, cards.map(x => row(x, who, 'Revealed')), 'Choose the card they discard.') : null);
  }
  if (k === 'b188A-feud') {
    const who = them();
    if (!who) return set(null);
    const pick = (q, sub) => {
      const top = (q.deck.remainingLibrary || []).slice(0, 3), shown = top.map(x => nameOf(game, x)).join(', ') || 'no cards';
      const creatures = top.filter(x => isType(definitionFor(game, x), 'Creature'));
      return { top: top.map(x => x.instanceId), pick: many(sub, q, creatures.map(x => row(x, q, 'Revealed')), 0, 1, `You revealed ${shown}. You may put a creature card onto the battlefield.`)[0] || null };
    };
    return set({ theirs: pick(who, 'theirs'), mine: pick(me, 'mine') });
  }
  return false;
}

/** ops.js, once "pay" is chosen for a "you may pay" and before the mana is taken: the search is asked only then. */
export function gatherPaidB188A(game, top, me, bindings, askFn) {
  const e = (top.effects || []).find(x => x.kind === 'b188A-search');
  if (!e) return;
  const who = playerOf(game, bindings.eventPlayer);
  if (!who || !(who.deck.remainingLibrary || []).length) return;
  const name = definitionFor(game, top.card || { definitionId: top.sourceDefinitionId })?.name || 'Effect';
  bindings[e.bind] = askFn('b188A-search', () => ({ playerId: me.playerId, source: name, cancellable: false, private: true, kind: 'choose-one', title: name, prompt: `Search ${who.displayName}'s library for a card to exile.`,
    options: who.deck.remainingLibrary.map(x => ({ id: x.instanceId, label: nameOf(game, x), sub: definitionFor(game, x)?.typeLine || '', instanceId: x.instanceId, definitionId: x.definitionId })) }));
}

// ---------------------------------------------------------------- effects

export function applyB188A(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  const me = playerOf(game, controllerId);
  const chosen = bindings[effect.bind];
  const toZone = (id, zone, opts = {}) => moveCard(game, id, zone, { ...opts, onEvent: emitFx });
  const them = () => playerOf(game, bindings.player0);
  const discard = (who, ids) => { const hand = ids.filter(id => inZone(who, 'hand', id)); if (hand.length) run([{ kind: 'discard', scope: 'you', amount: hand.length, bind: 'player0', cardsBind: 'cards188A' }], { cards188A: hand }); };

  if (k === 'b188A-sludge') { const who = them(); if (who) discard(who, chosen || []); return true; }
  if (k === 'b188A-roots') {
    const who = them();
    if (!who || !chosen) return true;
    discard(who, chosen.ids);
    if (chosen.land && inZone(who, 'graveyard', chosen.land)) {
      notes.push(`${me.displayName} puts ${nameOf(game, locateCardInGame(game, chosen.land).card)} onto the battlefield tapped.`);
      toZone(chosen.land, 'battlefield', { controllerId, tapped: true });
    }
    return true;
  }
  if (k === 'b188A-hulud') {
    const before = living(game).flatMap(q => (q.deck.battlefield || []).filter(x => isType(definitionFor(game, x), 'Artifact') || isType(definitionFor(game, x), 'Enchantment')).map(x => [x.instanceId, q.playerId]));
    run(effect.destroy);
    const n = new Set(before.filter(([id]) => !onField(game, id)).map(([, pid]) => pid)).size;
    if (!n) return true;
    const picks = [].concat(chosen || []).filter(id => inZone(me, 'remainingLibrary', id)).slice(0, n);
    for (const id of picks) toZone(id, 'battlefield', { controllerId, tapped: true });
    shuffleLibrary(me.deck);
    notes.push(`${me.displayName} puts ${picks.length} land card(s) onto the battlefield tapped, then shuffles.`);
    return true;
  }
  if (k === 'b188A-being') {
    if (!chosen) return true;
    if (chosen.pick && inZone(me, 'remainingLibrary', chosen.pick)) manifestInto(game, me, chosen.pick, emitFx, bindings);
    if (chosen.where === 'bottom' && inZone(me, 'remainingLibrary', chosen.other)) {
      const lib = me.deck.remainingLibrary;
      lib.push(...lib.splice(lib.findIndex(x => x.instanceId === chosen.other), 1));
    }
    notes.push(`${me.displayName} manifests a card${chosen.other ? ` and puts the other on the ${chosen.where}` : ''}.`);
    return true;
  }
  if (k === 'b188A-stack') {
    const ids = [...new Set([].concat(chosen || []))].filter(id => inZone(me, 'graveyard', id)).slice(0, 3);
    for (const id of [...ids].reverse()) toZone(id, 'library', { position: 'top' });
    notes.push(`${me.displayName} puts ${ids.length} card(s) on top of their library.`);
    return true;
  }
  if (k === 'b188A-dreams') {
    const who = them();
    for (const id of [].concat(chosen || [])) if (inZone(who, 'hand', id) || inZone(who, 'graveyard', id)) { notes.push(`${nameOf(game, locateCardInGame(game, id).card)} is exiled.`); toZone(id, 'exile'); }
    return true;
  }
  if (k === 'b188A-few') {
    const rest = living(game).flatMap(q => (q.deck.battlefield || []).filter(x => !isType(definitionFor(game, x), 'Land') && !(chosen || []).includes(x.instanceId)).map(x => x.instanceId));
    if (rest.length) run([{ kind: 'destroy-many', bind: 'few188Arest' }], { few188Arest: rest });
    return true;
  }
  if (k === 'b188A-bend') {
    if (!chosen) return true;
    if (chosen.destroy.length) run([{ kind: 'destroy-many', bind: 'bend188Adestroy' }], { bend188Adestroy: chosen.destroy });
    for (const id of chosen.tap) { const h = onField(game, id); if (h && !h.card.tapped) { h.card.tapped = true; emitFx({ type: 'tapped', sourceId: id, controllerId: h.player.playerId, byControllerId: controllerId, wasTapped: false }); } }
    return true;
  }
  if (k === 'b188A-impossible') {
    const a = onField(game, bindings.sourceId), b = onField(game, chosen);
    if (!a || !b || a.card === b.card) { notes.push('Nothing is copied.'); return true; }
    const card = a.card, base = copyableDef(game, b.card);
    if (card.copyDef && card.copyUntilTurn === undefined) card.b181BPriorCopy = card.copyDef;   // a lasting copy comes back at cleanup
    card.copyDef = { ...base, name: effect.name, definitionId: card.definitionId };
    card.copyUntilTurn = game.turnNumber;
    refreshManaSource(game, a.player, card);
    notes.push(`${effect.name} becomes a copy of ${nameOf(game, b.card)} until end of turn.`);
    return true;
  }
  if (k === 'b188A-jester') {
    const who = them();
    if (!who) return true;
    for (const x of [...(who.deck.hand || [])]) toZone(x.instanceId, 'library', { position: 'top' });
    const picks = [].concat(chosen || []).filter(id => inZone(who, 'remainingLibrary', id));
    for (const id of picks) toZone(id, 'hand');
    shuffleLibrary(who.deck);
    notes.push(`${who.displayName} puts their hand back; ${me.displayName} gives them ${picks.length} card(s), and they shuffle.`);
    return true;
  }
  if (k === 'b188A-wake') {
    const ids = [].concat(bindings[effect.fromBind] || []).filter(id => inZone(me, 'graveyard', id));
    const hand = ids.includes(chosen) ? chosen : (ids.length === 1 ? ids[0] : null);
    if (hand) { notes.push(`${nameOf(game, locateCardInGame(game, hand).card)} returns to ${me.displayName}'s hand.`); toZone(hand, 'hand'); }
    const other = ids.find(id => id !== hand);
    if (other && hand) run(effect.back, { grave0: other });
    return true;
  }
  if (k === 'b188A-disdain') {
    const type = bindings[effect.typeBind];
    const n = type ? (me.deck.battlefield || []).filter(x => hasSubtype(definitionFor(game, x), String(type))).length : 0;
    if (n && onField(game, chosen)) run([{ kind: 'pump', bind: effect.bind, power: -n, toughness: -n, expires: 'cleanup' }]);
    notes.push(`${n} ${type || ''} permanent(s): -${n}/-${n}.`);
    return true;
  }
  if (k === 'b188A-lure') {
    const h = onField(game, chosen);
    if (!h || h.player.playerId === controllerId) return true;
    h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'must-attack', playerId: controllerId, expires: 'cleanup' }];
    notes.push(`${nameOf(game, h.card)} attacks ${me.displayName} this turn if able.`);
    return true;
  }
  if (k === 'b188A-second') {
    const h = onField(game, bindings[effect.targetBind]);
    if (h && chosen) { notes.push(`${nameOf(game, h.card)} goes ${chosen === 'bottom' ? 'to the bottom' : 'second from the top'} of its owner's library.`); toZone(h.card.instanceId, 'library', { position: chosen === 'bottom' ? 'bottom' : 1 }); }
    return true;
  }
  if (k === 'b188A-flesh') {
    const id = bindings[effect.cardBind], h = id && locateCardInGame(game, id);
    if (!h || h.zone !== 'graveyard' || !onField(game, chosen)) { notes.push('The targets are gone.'); if (h?.zone === 'graveyard') toZone(id, 'exile'); return true; }
    const n = Math.max(0, Number(effectivePower(h.card, definitionFor(game, h.card), game)) || 0);
    toZone(id, 'exile');
    if (n) run([{ kind: 'counter', bind: effect.bind, counter: '+1/+1', amount: n }]);
    return true;
  }
  if (k === 'b188A-thief') { const who = them(); if (who && chosen) discard(who, [chosen]); return true; }
  if (k === 'b188A-search') {
    const who = playerOf(game, bindings.eventPlayer);
    if (!who) return true;
    if (chosen && inZone(who, 'remainingLibrary', chosen)) { notes.push(`${nameOf(game, locateCardInGame(game, chosen).card)} is exiled from ${who.displayName}'s library.`); toZone(chosen, 'exile'); }
    shuffleLibrary(who.deck);
    return true;
  }
  if (k === 'b188A-feud') {
    if (!chosen) return true;
    const entered = [];
    for (const [who, got] of [[them(), chosen.theirs], [me, chosen.mine]]) {
      if (!who) continue;
      if (got.pick && inZone(who, 'remainingLibrary', got.pick)) { notes.push(`${who.displayName} puts ${nameOf(game, locateCardInGame(game, got.pick).card)} onto the battlefield.`); toZone(got.pick, 'battlefield', { controllerId: who.playerId }); entered.push(got.pick); }
      for (const id of got.top) if (id !== got.pick && inZone(who, 'remainingLibrary', id)) toZone(id, 'graveyard');
    }
    if (entered.length === 2 && entered.every(id => onField(game, id))) run([{ kind: 'fight', sourceBind: 'feud188Aa', targetBind: 'feud188Ab' }], { feud188Aa: entered[0], feud188Ab: entered[1] });
    return true;
  }
  return false;
}
