// Card rules batch 75 (agent B, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line. Choices that depend on the game as
// the spell or ability resolves are custom requirement kinds (b185B-…), gathered just before it resolves.
//  - Turn the Earth, Sinister Waltz, Grim Return, Druidic Ritual: cards back from graveyards.
//  - Kaya (−5), Curse of the Pierced Heart: damage.              - Catastrophe, Virtus's Maneuver: a choice as it resolves.
//  - Blinding Angel: skip a combat phase.                        - Myr Custodian: scry, then each opponent may scry.
//  - Resplendent Marshal, Leatherhead: "when you do".            - Shadowfax, Jet: put tapped and attacking.
//  - Ryan Sinclair, Spectral Arcanist, Black Widow: cast a card. - Cait: draw, discard, compare.
//  - Knight-Errant of Eos: convoke count.                        - Scholarship Sponsor: lands for those behind.
//  - Super-Adaptoid: keyword counters.                           - Spirit Bonds: a non-Spirit creature.
import { definitionFor, locateCardInGame, moveCard, enterAttackingB130C } from './effects.js';
import { shuffleLibrary } from './deck.js';
import { effectivePower, cardHasKeyword } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const subOf = d => String(d?.typeLine || '').split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const changeling = d => /\bChangeling\b/i.test(String(d?.oracleText || '')) || (d?.keywords || []).some(k => /^changeling$/i.test(k));
const hasSub = (d, t) => subOf(d).trim().split(/\s+/).some(w => w.toLowerCase() === t.toLowerCase()) || (isType(d, 'Creature') && changeling(d));
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const alive = game => (game.players || []).filter(p => !p.eliminated);
const apnap = (game, id) => { const a = alive(game), i = a.findIndex(p => p.playerId === id); return i < 0 ? a : [...a.slice(i), ...a.slice(0, i)]; };
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const isBasicLand = d => /\bBasic\b/.test(headOf(d)) && isType(d, 'Land');

const KEYWORDS = ['flying', 'first strike', 'double strike', 'deathtouch', 'haste', 'indestructible', 'lifelink', 'menace', 'reach', 'trample', 'vigilance'];

/** Whole-text reader: returns a compiled result or null. */
export function wholeB185B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const full = String(sourceName || '').toLowerCase().split(' // ')[0], short = full.split(',')[0];
  const self = w => { const a = String(w || '').toLowerCase(); return a === full || a === short || a === short.split(' ')[0]; };
  const asked = (kind, extra = {}, more = [], before = []) => { const bind = `${kind.slice(6)}185B`; return done([...before, { kind, bind, ...extra }], [...more, { kind, bind, ...extra, label: 'choose' }]); };

  if (/^choose up to three target cards in graveyards\. the owners of those cards shuffle them into their libraries\. you gain 2 life$/i.test(s)) {
    const req = (bind, excludeBind) => ({ kind: 'graveyard-target', bind, scope: 'target card in a graveyard', optional: true, label: 'up to one card in a graveyard', ...(excludeBind ? { excludeBind } : {}) });
    return done([{ kind: 'b185B-gy-shuffle', binds: ['gyA185B', 'gyB185B', 'gyC185B'] }, { kind: 'life', scope: 'you', amount: 2, deltaSign: 1 }],
      [req('gyA185B'), req('gyB185B', 'gyA185B'), req('gyC185B', 'gyB185B')]);
  }

  if (/^choose three target creature cards in your graveyard\. return two of them at random to the battlefield and put the other on the bottom of your library$/i.test(s))
    return done([{ kind: 'b185B-waltz', bind: 'waltz185B' }], [{ kind: 'graveyard-multi', bind: 'waltz185B', filter: 'creature', min: 3, max: 3, label: 'three creature cards in your graveyard' }]);

  if (/^choose target creature card in a graveyard that was put there from the battlefield this turn\. put that card onto the battlefield under your control$/i.test(s))
    return asked('b185B-grim');

  if (/^you may mill three cards\. then return up to one creature card and up to one land card from your graveyard to your hand$/i.test(s))
    return asked('b185B-ritual', { mill: 3 });

  if ((m = s.match(/^(.+?) deals damage to target player equal to the number of cards that player owns in exile and you gain that much life$/i)) && self(m[1]))
    return done([{ kind: 'b185B-exile-damage', bind: 'player0', sourceName }], [{ kind: 'player', bind: 'player0', scope: 'any', label: 'Target player' }]);

  if (/^this aura deals 1 damage to that player or a planeswalker that player controls$/i.test(s))
    return asked('b185B-pierce', { sourceName });

  if (/^destroy all lands or all creatures\. creatures destroyed this way can't be regenerated$/i.test(s)) {
    const l = c('Destroy all lands.'), k = c("Destroy all creatures. They can't be regenerated.");
    return ok(l) && ok(k) && l.effects.length === 1 && k.effects.length === 1 ? asked('b185B-catastrophe', { lands: l.effects[0], creatures: k.effects[0] }) : null;
  }

  if (/^for each player, choose friend or foe\. each friend returns a creature card from their graveyard to their hand\. each foe sacrifices a creature of their choice$/i.test(s))
    return asked('b185B-virtus');

  if (/^that player skips their next combat phase$/i.test(s)) return done([{ kind: 'b183A-skip-combat', bind: 'eventPlayer' }]);

  if ((m = s.match(/^scry (\d+)\. then (each opponent may scry \d+)$/i))) {
    const a = c(`Scry ${m[1]}.`), b = c(`${m[2]}.`);
    return ok(a) && ok(b) && b.effects[0].kind === 'b174C-each-scry' ? done([...a.effects, ...b.effects], [...a.requirements, ...b.requirements]) : null;
  }

  if (/^(?:you may )?exile another creature card from your graveyard\. when you do, put a \+1\/\+1 counter on each creature you control other than this creature that shares a creature type with the exiled card$/i.test(s))
    return asked('b185B-marshal');

  if ((m = s.match(/^(?:you may )?remove a counter from (?:her|him|it|this creature)\. when you do, (destroy target artifact or enchantment that player controls)$/i))) {
    const a = c(`${m[1]}.`);
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'destroy' && a.requirements.length === 1
      ? asked('b185B-unhex', { then: a.effects[0] }, a.requirements) : null;
  }

  if (/^(?:you may )?put a creature card with lesser power from your hand onto the battlefield tapped and attacking$/i.test(s))
    return asked('b185B-mount');

  if (/^look at the top five cards of your library\. you may put a creature card with mana value 3 or less from among them onto the battlefield tapped and attacking\. put the rest on the bottom of your library in a random order$/i.test(s))
    return asked('b185B-jet', { n: 5, max: 3 });

  if ((m = s.match(/^exile cards from the top of your library until you exile a nonland card\. you may cast the exiled card without paying its mana cost if it's a spell with mana value less than or equal to (.+?)'s power\. put the exiled cards not cast this way on the bottom of your library in a random order$/i)) && self(m[1]))
    return asked('b185B-ryan');

  if (/^(?:you may )?cast an instant or sorcery spell with mana value less than or equal to the number of spirits you control from a graveyard without paying its mana cost\. if that spell would be put into a graveyard, exile it instead$/i.test(s))
    return asked('b185B-arcanist', { type: 'Spirit' });

  if ((m = s.match(/^that player exiles cards from the top of their library until they exile a nonland card\. you may put a \+1\/\+1 counter on (.+?)\. if you don't, you may cast the exiled nonland card until end of turn and mana of any type can be spent to cast that spell$/i)) && self(m[1]))
    return asked('b185B-widow');

  if ((m = s.match(/^you and defending player each draw a card, then discard a card\. put two \+1\/\+1 counters on (.+?) if you discarded the card with the greatest mana value among those cards or tied for greatest$/i)) && self(m[1]))
    return asked('b185B-cait');

  if (/^look at the top six cards of your library\. you may reveal up to two creature cards with mana value x or less from among them, where x is the number of creatures that convoked this creature\. put the revealed cards into your hand, then shuffle$/i.test(s))
    return asked('b185B-knight', { n: 6 });

  if (/^each player who controls fewer lands than the player who controls the most lands searches their library for a number of basic land cards less than or equal to the difference, puts those cards onto the battlefield tapped, then shuffles$/i.test(s))
    return asked('b185B-sponsor');

  if ((m = s.match(/^choose another target creature\. if that creature has haste and (.+?) doesn't, put a haste counter on .+?\. do the same for flying, first strike, double strike, deathtouch, indestructible, lifelink, menace, reach, trample, and vigilance$/i)) && self(m[1])) {
    const a = c('Tap another target creature.');
    return ok(a) && a.requirements.length === 1 && a.requirements[0].kind === 'target'
      ? done([{ kind: 'b185B-adapt', bind: a.requirements[0].bind }], a.requirements) : null;
  }

  if (/^target non-spirit creature gains indestructible until end of turn$/i.test(s)) {
    const a = c('Target creature gains indestructible until end of turn.');
    return ok(a) && a.effects.length === 1 && a.requirements.length === 1
      ? done(a.effects, [{ ...a.requirements[0], scope: 'target non-Spirit creature', label: 'target non-Spirit creature' }]) : null;
  }

  return null;
}

// ---------------------------------------------------------------- choices (gathered just before it resolves)

export function gatherB185B(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b185B-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const sourceId = bindings.sourceId || ctx.source?.instanceId;
  const d = card => definitionFor(game, card);
  const row = (card, p, sub) => util.cardOption(game, card, p, sub);
  const one = (sub, who, rows, prompt, extra = {}) => ask(`${key}:${sub}`, () => ({ ...base, playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true, title: name, prompt, options: rows, ...extra }));
  const optional = (sub, who, rows, prompt, noneLabel = 'None') => (rows.length ? one(sub, who, rows, prompt, { allowNone: true, noneLabel }) || null : null);
  const must = (sub, who, rows, prompt) => (rows.length > 1 ? one(sub, who, rows, prompt) : rows[0]?.id || null);
  const many = (sub, who, rows, max, prompt) => (rows.length && max > 0 ? [].concat(ask(`${key}:${sub}`, () => ({ ...base, playerId: who.playerId, cancellable: false, private: true, kind: 'choose-many', title: `${name} \u2014 ${who.displayName}`, prompt, options: rows, min: 0, max: Math.min(max, rows.length) })) || []) : []);
  const confirm = (sub, prompt, yesLabel, noLabel) => !!ask(`${key}:${sub}`, () => ({ ...base, playerId: me.playerId, cancellable: false, private: true, kind: 'confirm', title: name, prompt, yesLabel, noLabel }));
  const set = v => { bindings[req.bind] = v; return true; };
  const field = p => (p.deck.battlefield || []).filter(x => !x.phasedOut);

  if (k === 'b185B-grim') {
    const rows = alive(game).flatMap(p => (p.deck.graveyard || []).filter(x => x.fromBattlefieldTurn === game.turnNumber && isType(d(x), 'Creature')).map(x => row(x, p, `${p.displayName}'s graveyard`)));
    return set(must('grim', me, rows, 'Choose a creature card put into a graveyard from the battlefield this turn.'));
  }
  if (k === 'b185B-ritual') {
    const coming = (me.deck.remainingLibrary || []).slice(0, req.mill);
    const mill = confirm('mill', 'Mill three cards?', 'Mill', 'Don\u2019t mill');
    const cards = [...(me.deck.graveyard || []), ...(mill ? coming : [])].filter(x => x.instanceId !== sourceId);
    const pick = (sub, type) => optional(sub, me, cards.filter(x => isType(d(x), type)).map(x => row(x, me, coming.includes(x) ? 'About to be milled' : 'Your graveyard')), `Return up to one ${type.toLowerCase()} card to your hand.`);
    const creature = pick('creature', 'Creature');
    const land = pick('land', 'Land');
    return set({ mill, ids: [creature, land].filter(Boolean) });
  }
  if (k === 'b185B-pierce') {
    const p = playerOf(game, bindings.eventPlayer);
    if (!p) return set(null);
    const walkers = field(p).filter(x => isType(d(x), 'Planeswalker')).map(x => row(x, p, 'Planeswalker'));
    const rows = [{ id: p.playerId, label: p.displayName }, ...walkers];
    return set(must('pierce', me, rows, `${name} deals 1 damage to ${p.displayName} or a planeswalker they control.`));
  }
  if (k === 'b185B-catastrophe') return set(confirm('which', 'Destroy all lands, or all creatures?', 'All lands', 'All creatures') ? 'lands' : 'creatures');
  if (k === 'b185B-virtus') {
    const rows = apnap(game, me.playerId).map(p => ({ playerId: p.playerId, friend: confirm(`f:${p.playerId}`, `${p.displayName}: friend or foe?`, 'Friend', 'Foe') }));
    for (const r of rows) {
      const p = playerOf(game, r.playerId);
      const cards = r.friend ? (p.deck.graveyard || []).filter(x => isType(d(x), 'Creature')) : field(p).filter(x => isType(d(x), 'Creature'));
      r.pick = must(`pick:${p.playerId}`, p, cards.map(x => row(x, p, r.friend ? 'Your graveyard' : 'Battlefield')), r.friend ? 'Return a creature card from your graveyard to your hand.' : 'Sacrifice a creature.');
    }
    return set(rows);
  }
  if (k === 'b185B-marshal') {
    const rows = (me.deck.graveyard || []).filter(x => x.instanceId !== sourceId && isType(d(x), 'Creature')).map(x => row(x, me, subOf(d(x)).trim() || 'No creature type'));
    return set(optional('marshal', me, rows, 'Exile another creature card from your graveyard?', 'Don\u2019t exile'));
  }
  if (k === 'b185B-unhex') {
    const hit = onField(game, sourceId);
    const kinds = Object.entries(hit?.card?.counters || {}).filter(([, v]) => Number(v) > 0).map(([n]) => n);
    if (!kinds.length) return set(null);
    return set(optional('counter', me, kinds.map(n => ({ id: n, label: `Remove a ${n} counter` })), 'Remove a counter?', 'Keep the counters'));
  }
  if (k === 'b185B-mount') {
    const hit = onField(game, sourceId);
    const power = hit ? Number(effectivePower(hit.card, d(hit.card), game)) : Number(bindings.eventLast?.power);
    const rows = (me.deck.hand || []).filter(x => isType(d(x), 'Creature') && Number(d(x)?.power || 0) < power).map(x => row(x, me, `Power ${d(x)?.power}`));
    return set(optional('mount', me, rows, 'Put a creature card with lesser power onto the battlefield tapped and attacking?'));
  }
  if (k === 'b185B-jet') {
    const top = (me.deck.remainingLibrary || []).slice(0, req.n);
    const rows = top.filter(x => isType(d(x), 'Creature') && mv(d(x)) <= req.max).map(x => row(x, me, `Mana value ${mv(d(x))}`));
    const seen = top.map(x => nameOf(game, x)).join(', ');
    let pick = null;
    if (rows.length) pick = optional('jet', me, rows, `Top cards: ${seen}. Put one onto the battlefield tapped and attacking?`);
    else confirm('seen', `Top cards: ${seen || 'none'}.`, 'OK', 'Close');
    return set({ ids: top.map(x => x.instanceId), pick });
  }
  if (k === 'b185B-ryan') {
    const lib = me.deck.remainingLibrary || [];
    const at = lib.findIndex(x => !isType(d(x), 'Land'));
    const hit = at >= 0 ? lib[at] : null;
    const src = onField(game, sourceId);
    const power = src ? Number(effectivePower(src.card, d(src.card), game)) : Number(bindings.eventLast?.power || 0);
    const cast = !!hit && mv(d(hit)) <= power && confirm('cast', `You exile ${nameOf(game, hit)}. Cast it without paying its mana cost?`, `Cast ${nameOf(game, hit)}`, 'Don\u2019t cast it');
    return set({ ids: lib.slice(0, at >= 0 ? at + 1 : lib.length).map(x => x.instanceId), hit: hit?.instanceId || null, cast });
  }
  if (k === 'b185B-arcanist') {
    const n = field(me).filter(x => hasSub(d(x), req.type)).length;
    const rows = alive(game).flatMap(p => (p.deck.graveyard || []).filter(x => (isType(d(x), 'Instant') || isType(d(x), 'Sorcery')) && mv(d(x)) <= n).map(x => row(x, p, `${p.displayName}'s graveyard, mana value ${mv(d(x))}`)));
    return set(optional('cast', me, rows, `Cast an instant or sorcery with mana value ${n} or less without paying its mana cost?`, 'Don\u2019t cast'));
  }
  if (k === 'b185B-widow') {
    const p = playerOf(game, bindings.eventPlayer);
    const lib = p?.deck?.remainingLibrary || [];
    const at = lib.findIndex(x => !isType(d(x), 'Land'));
    const hit = at >= 0 ? lib[at] : null;
    const counter = confirm('counter', hit ? `${p.displayName} exiles ${nameOf(game, hit)}. Put a +1/+1 counter on ${name}, or be able to cast ${nameOf(game, hit)} this turn?` : `Put a +1/+1 counter on ${name}?`, 'Counter', hit ? `May cast ${nameOf(game, hit)}` : 'No counter');
    return set({ ids: lib.slice(0, at >= 0 ? at + 1 : lib.length).map(x => x.instanceId), hit: hit?.instanceId || null, counter });
  }
  if (k === 'b185B-cait') {
    const foe = playerOf(game, bindings.defendingPlayer);
    const picks = {};
    for (const p of [me, foe].filter(Boolean)) {
      const coming = (p.deck.remainingLibrary || []).slice(0, 1);
      const rows = [...(p.deck.hand || []), ...coming].map(x => row(x, p, coming.includes(x) ? 'You draw this' : 'In hand'));
      picks[p.playerId] = must(`discard:${p.playerId}`, p, rows, `${p.displayName}: you draw a card, then discard a card.`);
    }
    return set(picks);
  }
  if (k === 'b185B-knight') {
    const src = onField(game, sourceId);
    const x = (src?.card?.convokedB158C || []).length;
    const top = (me.deck.remainingLibrary || []).slice(0, req.n);
    const rows = top.filter(c => isType(d(c), 'Creature') && mv(d(c)) <= x).map(c => row(c, me, `Mana value ${mv(d(c))}`));
    const seen = top.map(c => nameOf(game, c)).join(', ');
    if (rows.length) return set(many('knight', me, rows, 2, `Top cards: ${seen}. Reveal up to two creature cards with mana value ${x} or less.`));
    confirm('seen', `Top cards: ${seen || 'none'}. No creature card with mana value ${x} or less.`, 'OK', 'Close');
    return set([]);
  }
  if (k === 'b185B-sponsor') {
    const lands = p => field(p).filter(x => isType(d(x), 'Land')).length;
    const most = Math.max(0, ...alive(game).map(lands));
    const out = [];
    for (const p of apnap(game, me.playerId)) {
      const gap = most - lands(p);
      if (gap <= 0) continue;
      const rows = (p.deck.remainingLibrary || []).filter(x => isBasicLand(d(x))).map(x => row(x, p, 'Basic land'));
      out.push({ playerId: p.playerId, ids: many(`search:${p.playerId}`, p, rows, gap, `Search your library for up to ${gap} basic land card${gap === 1 ? '' : 's'}.`) });
    }
    return set(out);
  }
  return true;
}

// ---------------------------------------------------------------- effects

/** `run(effects, extraBindings, controllerId)` applies further effects; `emit` sends game events. */
export function applyB185B(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const chosen = bindings[effect.bind];
  const sourceId = bindings.sourceId;
  const d = card => definitionFor(game, card);
  const push = r => { if (Array.isArray(r)) notes.push(...r); };
  const inZone = (id, zone) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === zone ? h : null; };
  const who = h => h.player?.displayName || 'A player';
  const move = (id, to, opts = {}) => moveCard(game, id, to, { onEvent: emit, ...opts });
  const shuffle = p => { shuffleLibrary(p.deck); emit({ type: 'library-shuffled', playerId: p.playerId, controllerId: p.playerId }); notes.push(`${p.displayName} shuffles their library.`); };
  const bottomRandom = ids => {
    const list = ids.filter(Boolean);
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    for (const id of list) if (locateCardInGame(game, id)) move(id, 'library', { position: 'bottom' });
  };
  const attackingFrom = (id, zone) => {
    if (!inZone(id, zone)) { notes.push('No creature was put onto the battlefield.'); return; }
    move(id, 'battlefield', { controllerId, tapped: true });
    const h = inZone(id, 'battlefield');
    if (h) { enterAttackingB130C(game, controllerId, h.card, bindings); notes.push(`${nameOf(game, h.card)} enters tapped and attacking.`); }
  };
  const sacrifice = id => { const h = onField(game, id); if (!h) return; const n = nameOf(game, h.card), p = who(h); move(id, 'graveyard', { moveReason: 'sacrifice' }); notes.push(`${p} sacrifices ${n}.`); };
  const freeCast = (id, label) => { game.flow = game.flow || {}; game.flow.freeCast = { playerId: controllerId, instanceId: id }; notes.push(`${me.displayName} casts ${label} without paying its mana cost.`); };
  // Another player's card waits with your exiled cards so you can cast it (it still belongs to its owner), as b114 permits do.
  const hold = h => { if (h.player.playerId !== controllerId) { const at = h.player.deck.exile.indexOf(h.card); if (at >= 0) { h.player.deck.exile.splice(at, 1); me.deck.exile.push(h.card); } } };
  const permit = (card, extra = {}) => { card.playPermission = { playerId: controllerId, until: 'turn', grantedTurn: game.turnNumber, castOnly: false, free: false, ...extra }; };

  switch (effect.kind) {
    case 'b185B-gy-shuffle': {
      const owners = new Set();
      for (const id of new Set(effect.binds.map(b => [].concat(bindings[b] || [])[0]).filter(Boolean))) {
        const h = inZone(id, 'graveyard');
        if (!h) continue;
        owners.add(h.player);
        notes.push(`${nameOf(game, h.card)} goes into ${who(h)}'s library.`);
        move(id, 'library');
      }
      for (const p of owners) shuffle(p);
      return;
    }
    case 'b185B-waltz': {
      const ids = [...new Set([].concat(chosen || []))].filter(id => inZone(id, 'graveyard'));
      if (ids.length < 3) { notes.push('It needs three creature cards in your graveyard; nothing moves.'); return; }
      for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
      for (const id of ids.slice(0, 2)) { notes.push(`${nameOf(game, inZone(id, 'graveyard').card)} returns to the battlefield.`); move(id, 'battlefield', { controllerId }); }
      for (const id of ids.slice(2)) { notes.push(`${nameOf(game, inZone(id, 'graveyard').card)} goes to the bottom of the library.`); move(id, 'library', { position: 'bottom' }); }
      return;
    }
    case 'b185B-grim': {
      const h = inZone(chosen, 'graveyard');
      if (!h || h.card.fromBattlefieldTurn !== game.turnNumber) { notes.push('No creature card returns.'); return; }
      notes.push(`${nameOf(game, h.card)} returns under ${me.displayName}'s control.`);
      move(chosen, 'battlefield', { controllerId });
      return;
    }
    case 'b185B-ritual': {
      if (chosen?.mill) push(run([{ kind: 'mill', scope: 'you', amount: effect.mill }]));
      for (const id of chosen?.ids || []) { const h = inZone(id, 'graveyard'); if (h) { notes.push(`${nameOf(game, h.card)} returns to hand.`); move(id, 'hand'); } }
      return;
    }
    case 'b185B-exile-damage': {
      const p = playerOf(game, bindings[effect.bind]);
      if (!p) { notes.push('No player was chosen.'); return; }
      const n = (p.deck.exile || []).filter(x => !x.token).length;
      if (n > 0) push(run([{ kind: 'damage', targetId: p.playerId, amount: n, sourceName: effect.sourceName }, { kind: 'life', scope: 'you', amount: n, deltaSign: 1 }]));
      else notes.push(`${p.displayName} owns no cards in exile.`);
      return;
    }
    case 'b185B-pierce': {
      if (chosen) push(run([{ kind: 'damage', targetId: chosen, amount: 1, sourceName: effect.sourceName }]));
      return;
    }
    case 'b185B-catastrophe': push(run([chosen === 'lands' ? effect.lands : effect.creatures])); return;
    case 'b185B-virtus': {
      for (const r of chosen || []) {
        const h = r.friend && inZone(r.pick, 'graveyard');
        if (h) { notes.push(`${who(h)} returns ${nameOf(game, h.card)} to hand.`); move(r.pick, 'hand'); }
      }
      for (const r of chosen || []) if (!r.friend && r.pick) sacrifice(r.pick);
      return;
    }
    case 'b185B-marshal': {
      const h = inZone(chosen, 'graveyard');
      if (!h) { notes.push('Nothing was exiled.'); return; }
      const card = d(h.card);
      const types = changeling(card) ? CREATURE_TYPES : CREATURE_TYPES.filter(t => hasSub(card, t));
      notes.push(`${nameOf(game, h.card)} is exiled.`);
      move(chosen, 'exile');
      for (const x of (me.deck.battlefield || []).filter(c => !c.phasedOut && c.instanceId !== sourceId && isType(d(c), 'Creature') && types.some(t => hasSub(d(c), t))).map(c => c.instanceId))
        push(run([{ kind: 'counter', bind: 'marshal185Bt', counter: '+1/+1', amount: 1 }], { marshal185Bt: x }));
      return;
    }
    case 'b185B-unhex': {
      const h = onField(game, sourceId);
      if (!chosen || !h || !(Number(h.card.counters?.[chosen]) > 0)) { notes.push('No counter was removed.'); return; }
      h.card.counters[chosen] -= 1;
      if (!h.card.counters[chosen]) delete h.card.counters[chosen];
      notes.push(`${me.displayName} removes a ${chosen} counter from ${nameOf(game, h.card)}.`);
      push(run([effect.then]));
      return;
    }
    case 'b185B-mount': if (chosen) attackingFrom(chosen, 'hand'); return;
    case 'b185B-jet': {
      if (chosen?.pick) attackingFrom(chosen.pick, 'remainingLibrary');
      bottomRandom((chosen?.ids || []).filter(id => inZone(id, 'remainingLibrary')));
      return;
    }
    case 'b185B-ryan': {
      const ids = (chosen?.ids || []).filter(id => inZone(id, 'remainingLibrary'));
      for (const id of ids) move(id, 'exile');
      const cast = chosen?.cast && inZone(chosen.hit, 'exile');
      if (cast) freeCast(chosen.hit, nameOf(game, cast.card));
      bottomRandom(ids.filter(id => !(cast && id === chosen.hit)));
      return;
    }
    case 'b185B-arcanist': {
      const h = inZone(chosen, 'graveyard');
      if (!h) { notes.push('No spell was cast.'); return; }
      const label = nameOf(game, h.card);
      // The play step only finds the caster's own cards: another player's card goes through exile first.
      let card = h.card;
      if (h.player.playerId !== controllerId) { move(chosen, 'exile'); const x = inZone(chosen, 'exile'); if (!x) return; card = x.card; hold(x); }
      card.exileInsteadOfGraveyard = true;
      freeCast(chosen, label);
      return;
    }
    case 'b185B-widow': {
      for (const id of (chosen?.ids || []).filter(x => inZone(x, 'remainingLibrary'))) move(id, 'exile');
      if (chosen?.counter) { if (onField(game, sourceId)) push(run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }])); return; }
      const h = inZone(chosen?.hit, 'exile');
      if (h) { permit(h.card, { castOnly: true, anyMana: true }); hold(h); notes.push(`${me.displayName} may cast ${nameOf(game, h.card)} this turn, with mana of any type.`); }
      return;
    }
    case 'b185B-cait': {
      const rows = Object.entries(chosen || {}).map(([pid, id]) => ({ p: playerOf(game, pid), id })).filter(r => r.p);
      for (const r of rows) push(run([{ kind: 'draw', scope: 'you', amount: 1 }], null, r.p.playerId));
      const values = [];
      for (const r of rows) {
        const h = inZone(r.id, 'hand');
        if (!h) continue;
        values.push({ mine: r.p.playerId === controllerId, value: mv(d(h.card)) });
        push(run([{ kind: 'discard', scope: 'you', amount: 1, cardIds: [r.id] }], null, r.p.playerId));
      }
      const mine = values.find(v => v.mine);
      if (mine && rows.length > 1 && values.every(v => mine.value >= v.value) && onField(game, sourceId)) push(run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 2 }]));
      return;
    }
    case 'b185B-knight': {
      for (const id of [].concat(chosen || [])) { const h = inZone(id, 'remainingLibrary'); if (h) { notes.push(`${me.displayName} reveals ${nameOf(game, h.card)} and puts it into their hand.`); move(id, 'hand'); } }
      shuffle(me);
      return;
    }
    case 'b185B-sponsor': {
      for (const r of chosen || []) {
        const p = playerOf(game, r.playerId);
        if (!p) continue;
        emit({ type: 'library-searched', playerId: p.playerId, controllerId: p.playerId });
        for (const id of r.ids || []) { const h = inZone(id, 'remainingLibrary'); if (h) { notes.push(`${p.displayName} puts ${nameOf(game, h.card)} onto the battlefield tapped.`); move(id, 'battlefield', { controllerId: p.playerId, tapped: true }); } }
        shuffle(p);
      }
      return;
    }
    case 'b185B-adapt': {
      const to = onField(game, sourceId), from = onField(game, bindings[effect.bind]);
      if (!to || !from) { notes.push('No counters are put.'); return; }
      const has = (h, w) => cardHasKeyword(h.card, d(h.card), w, game);
      const gain = KEYWORDS.filter(w => has(from, w) && !has(to, w));
      for (const w of gain) push(run([{ kind: 'counter', bind: 'sourceId', counter: w, amount: 1 }]));
      if (!gain.length) notes.push('No counters are put.');
      return;
    }
    default:
  }
}
