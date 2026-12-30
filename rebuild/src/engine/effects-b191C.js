// Card rules batch 81 (agent C, fourth pass): the last by-hand cards of the popularity list. All code here; other files have only
// hook lines. Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or
// ability resolves are custom requirement kinds (b191C-…, gathered through effects-catalog.js); what they pay is paid as the
// effect resolves.
//  Rebuking Ceremony, Scour, Moratorium Stone, Cut the Tethers, Heroism, Thelon's Curse, Fettergeist, Kjeldoran Pride,
//  Groffskithur, Sand Golem, Mountain Titan, Sideswipe, Bone Shaman, "Name Sticker" Goblin, Haunting Apparition (combat.js),
//  Surging Aether / Dementia / Might / Sentinels (Ripple), Grizzled Wolverine / Cinder Crawler / Sawback Manticore / Sea Troll
//  ("Activate only" parts, activation-b64r.js).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { planMana, playerManaAvailability } from './rules.js';
import { payMana } from './transactions.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'").trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const inOrder = (game, firstId) => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === firstId)); return [...all.slice(at), ...all.slice(0, at)]; };
const head = d => String(d?.typeLine || '').split('//')[0].split('—')[0];
const subs = d => String(d?.typeLine || '').split('//')[0].split('—')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const changeling = d => /(?:^|\n)Changeling\b/i.test(String(d?.oracleText || ''));
const ctrlOf = (c, p) => c.controllerId || p.playerId;
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut).map(c => ({ c, p, ctrl: ctrlOf(c, p) })));
const defName = (game, c) => (c?.faceDownKind ? '' : String(definitionFor(game, c)?.name || ''));
const label = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
/** The names a card has (a split card has both). */
const namesOf = (game, c) => { const n = defName(game, c).toLowerCase(); return n ? n.split(' // ').map(x => x.trim()).filter(Boolean) : []; };
const sharesName = (game, c, names) => namesOf(game, c).some(n => names.includes(n));
const affordable = (game, player, cost) => planMana(playerManaAvailability(player, game), cost, 0, { lifeAvailable: 0 });
/** The most times (up to `max`) the player can pay, where costFor(k) is the cost of paying k times. */
const mostPayments = (game, player, max, costFor) => { let k = 0; while (k < max && affordable(game, player, costFor(k + 1)).ok) k++; return k; };

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB191C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase();
  const c = t => compileFn(t, { sourceName });
  const is = n => String(sourceName || '') === n;
  const asked = (kind, extra = {}) => done([{ kind, bind: kind, ...extra }], [{ kind, bind: kind, ...extra }]);
  let m;

  // Rebuking Ceremony: two different artifacts; if one owner gets both, that owner orders them.
  if (l === "put two target artifacts on top of their owners' libraries")
    return done([{ kind: 'b191C-two-top', binds: ['target0', 'target1'], orderBind: 'b191C-order' }], [
      { kind: 'target', bind: 'target0', scope: 'target artifact', label: 'first target artifact' },
      { kind: 'target', bind: 'target1', scope: 'target artifact', label: 'second target artifact', excludeBind: 'target0' },
      { kind: 'b191C-order', bind: 'b191C-order', binds: ['target0', 'target1'] }]);
  // Scour
  if (l === "exile target enchantment. search its controller's graveyard, hand, and library for all cards with the same name as that enchantment and exile them. then that player shuffles")
    return done([{ kind: 'b191C-scour', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target enchantment', label: 'target enchantment' }]);
  // Moratorium Stone
  if (l === 'exile target nonland card from a graveyard, all other cards from graveyards with the same name as that card, and all permanents with that name')
    return done([{ kind: 'b191C-name-purge', bind: 'grave0' }], [{ kind: 'graveyard-target', bind: 'grave0', scope: 'target nonland card from a graveyard', label: 'target nonland card from a graveyard' }]);
  // Cut the Tethers
  if (l === "for each spirit, return it to its owner's hand unless that player pays {3}") return asked('b191C-tethers');
  // Heroism
  if (l === 'for each attacking red creature, prevent all combat damage that would be dealt by that creature this turn unless its controller pays {2}{r}') return asked('b191C-heroism');
  // Thelon's Curse (the trigger's player is the one whose upkeep it is)
  if (l === 'that player may choose any number of tapped blue creatures they control and pay {u} for each creature chosen this way. if the player does, untap those creatures') return asked('b191C-thelon');
  // Fettergeist
  if (/^sacrifice this creature unless you pay \{1\} for each other creature you control$/.test(l)) return asked('b191C-fetter');
  // Kjeldoran Pride
  if (l === 'attach this aura to target creature other than enchanted creature') {
    const a = c('Attach this Aura to target creature.');
    return ok(a) && a.requirements.length === 1 && a.requirements[0].kind === 'target'
      ? done(a.effects, [{ ...a.requirements[0], label: 'target creature other than the enchanted one', excludeBind: 'hostB191C' }]) : null;
  }
  // Groffskithur: "you may return target card named X from your graveyard to your hand"
  if ((m = s.match(/^(?:you may )?return target card named (.+?) from your graveyard to your hand$/i)) && m[1].toLowerCase() === String(sourceName).toLowerCase())
    return done([{ kind: 'b191C-return-named', bind: 'b191Cgy' }], [{ kind: 'b101-gy-cards', b191C: m[1], bind: 'b191Cgy', label: `up to one target card named ${m[1]}` }]);
  // Sand Golem
  if (l === 'return this card from your graveyard to the battlefield with a +1/+1 counter on it at the beginning of the next end step')
    return done([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b191C-golem' }], requirements: [] }]);
  // Mountain Titan
  if ((m = l.match(/^until end of turn, whenever you cast a (white|blue|black|red|green) spell, put a \+1\/\+1 counter on this creature$/)))
    return done([{ kind: 'b128C-watch', ev: 'spell-cast', repeat: true, mine: true, colorB191C: { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[1]], effects: [{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }] }]);
  // Sideswipe
  if (l === 'you may change any targets of target arcane spell') {
    const a = c('You may choose new targets for target instant or sorcery spell.');
    const st = a?.requirements?.find(r => r.kind === 'stack-target');
    return ok(a) && st ? done(a.effects, a.requirements.map(r => (r === st ? { ...r, spellFilter: 'arcane', label: 'target Arcane spell' } : r))) : null;
  }
  // Bone Shaman
  if (/^until end of turn, this creature gains "creatures dealt damage by this creature this turn can't be regenerated this turn\.?"$/.test(l))
    return done([{ kind: 'b191C-bone' }]);
  // "Name Sticker" Goblin: the intervening "if", then the die table as usual (triggers.js keeps the graveyard / exile entries out).
  if (is('"Name Sticker" Goblin')) {
    const raw = String(text || '');
    const at = raw.match(/^if it's on the battlefield and you control 9 or fewer creatures named "Name Sticker" Goblin, (roll a 20-sided die\.[\s\S]+)$/i);
    if (at) {
      const roll = c(`${at[1].charAt(0).toUpperCase()}${at[1].slice(1)}`);
      return ok(roll) && !roll.requirements.length && roll.effects.length === 2 && roll.effects[0].kind === 'roll-die'
        ? done([{ kind: 'b191C-sticker-check', name: '"Name Sticker" Goblin', max: 9, skip: roll.effects.length }, ...roll.effects]) : null;
    }
  }
  return null;
}

// ---------------------------------------------------------------- cast-time graveyard targets (b101-gy-cards with b191C)
export function gatherGyB191C(game, ctx, req, bindings, ask, key, title, base, util) {
  const me = ctx.player;
  const want = [String(req.b191C).toLowerCase()];
  const rows = (me.deck.graveyard || []).filter(x => sharesName(game, x, want));
  bindings[req.bind] = rows.length ? [].concat(ask(key, () => ({ ...base, kind: 'choose-many', title, prompt: `Choose ${req.label}.`, min: 0, max: 1, targeting: true, options: rows.map(x => util.cardOption(game, x, me, 'Your graveyard')) })) || []) : [];
  return true;
}

// ---------------------------------------------------------------- choices made as the spell or ability resolves
export function gatherB191C(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b191C-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const set = v => { bindings[req.bind] = v; return true; };
  const row = (x, q, sub) => util.cardOption(game, x, q, sub);
  const many = (sub, q, rows, min, max, prompt, extra = {}) => (rows.length && max > 0 ? [].concat(ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', title: name, prompt, options: rows, min, max, ...extra })) || []) : []);

  if (k === 'b191C-order') {
    const hits = req.binds.map(b => onField(game, bindings[b])).filter(Boolean);
    if (hits.length < 2 || hits[0].card.ownerId !== hits[1].card.ownerId || hits.some(h => h.card.token)) return set(null);
    const owner = playerOf(game, hits[0].card.ownerId);
    const top = ask(`${key}:top`, () => ({ ...base, playerId: owner.playerId, cancellable: false, kind: 'choose-one', title: name, prompt: 'Both go on top of your library. Which one ends up on top?', options: hits.map(h => row(h.card, owner, 'Goes on top')) }));
    return set(top);
  }
  if (k === 'b191C-tethers') {
    const spirits = fieldOf(game).filter(({ c }) => { const d = definitionFor(game, c); return !c.faceDownKind && (/\bSpirit\b/i.test(subs(d)) || changeling(d) || (c.temporaryEffects || []).some(e => e?.kind === 'animate' && (e.subtypes || []).includes('Spirit'))); });
    const paid = [];
    for (const q of inOrder(game, game.activePlayerId)) {
      // "that player" is the Spirit's owner.
      const own = spirits.filter(({ c }) => c.ownerId === q.playerId);
      const max = mostPayments(game, q, own.length, n => `{${3 * n}}`);
      paid.push(...many(`pay:${q.playerId}`, q, own.map(({ c, p }) => row(c, p, 'Pay {3} to keep it on the battlefield')), 0, max, `Pay {3} for each Spirit you keep (you can pay for ${max}). The others return to your hand.`));
    }
    return set({ spirits: spirits.map(x => x.c.instanceId), paid });
  }
  if (k === 'b191C-heroism') {
    const attacking = (game.combatState?.attackers || []).map(a => onField(game, a.instanceId)).filter(h => h && (definitionFor(game, h.card)?.colors || []).includes('R'));
    const paid = [];
    for (const q of inOrder(game, game.activePlayerId)) {
      const own = attacking.filter(h => ctrlOf(h.card, h.player) === q.playerId);
      const max = mostPayments(game, q, own.length, n => '{2}{R}'.repeat(n));
      paid.push(...many(`pay:${q.playerId}`, q, own.map(h => row(h.card, h.player, 'Pay {2}{R} so it deals its combat damage')), 0, max, `Pay {2}{R} for each attacking red creature that should still deal combat damage (you can pay for ${max}).`));
    }
    return set({ attacking: attacking.map(h => h.card.instanceId), paid });
  }
  if (k === 'b191C-thelon') {
    const q = playerOf(game, bindings.eventPlayer);
    if (!q) return set(null);
    const tapped = fieldOf(game).filter(({ c, ctrl }) => ctrl === q.playerId && c.tapped && creatureNow(game, c) && (definitionFor(game, c)?.colors || []).includes('U'));
    const max = mostPayments(game, q, tapped.length, n => '{U}'.repeat(n));
    return set(many('untap', q, tapped.map(({ c, p }) => row(c, p, 'Pay {U} to untap it')), 0, max, `Pay {U} for each tapped blue creature you untap (you can pay for ${max}).`));
  }
  if (k === 'b191C-fetter') {
    const n = otherCreatures(game, me.playerId, bindings.sourceId);
    if (!n || !onField(game, bindings.sourceId) || !affordable(game, me, `{${n}}`).ok) return set({ pay: false, n });
    const pick = ask(`${key}:pay`, () => ({ ...base, kind: 'choose-one', title: `${name} — pay {${n}}?`, prompt: `Pay {${n}} ({1} for each other creature you control) or sacrifice ${name}.`, options: [{ id: 'pay', label: `Pay {${n}}` }, { id: 'no', label: 'Don’t pay (sacrifice it)' }] }));
    return set({ pay: pick === 'pay', n });
  }
  return set(null);
}

const creatureNow = (game, c) => isType(definitionFor(game, c), 'Creature') || (c.temporaryEffects || []).some(e => e?.kind === 'animate' && (e.addTypes || []).includes('Creature'));
const otherCreatures = (game, playerId, selfId) => fieldOf(game).filter(({ c, ctrl }) => ctrl === playerId && c.instanceId !== selfId && creatureNow(game, c)).length;

// ---------------------------------------------------------------- effects
export function applyB191C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, got = bindings[effect.bind];
  const me = playerOf(game, controllerId);
  const move = (id, to, opts = {}) => moveCard(game, id, to, { ...opts, onEvent: emit });
  const pay = (q, cost) => { const plan = affordable(game, q, cost); if (!plan.ok) return false; payMana(game, q, plan.chosen); notes.push(`${q.displayName} pays ${cost}.`); return true; };

  if (k === 'b191C-two-top') {
    const hits = effect.binds.map(b => onField(game, bindings[b])).filter(Boolean);
    const first = bindings[effect.orderBind];   // ends up on top: moved last
    hits.sort((a, b) => (a.card.instanceId === first ? 1 : 0) - (b.card.instanceId === first ? 1 : 0));
    for (const h of hits) { notes.push(`${label(game, h.card)} is put on top of its owner's library.`); move(h.card.instanceId, 'library', { position: 'top' }); }
    return true;
  }
  if (k === 'b191C-scour') {
    const h = onField(game, got);
    if (!h) return true;
    const who = playerOf(game, ctrlOf(h.card, h.player)), names = namesOf(game, h.card);
    notes.push(`${label(game, h.card)} is exiled.`);
    move(h.card.instanceId, 'exile');
    if (!who) return true;
    let n = 0;
    for (const zone of ['graveyard', 'hand', 'remainingLibrary']) for (const x of (who.deck[zone] || []).filter(y => y.instanceId !== h.card.instanceId && sharesName(game, y, names))) { move(x.instanceId, 'exile'); n++; }
    const lib = who.deck.remainingLibrary || [];
    for (let i = lib.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [lib[i], lib[j]] = [lib[j], lib[i]]; }
    notes.push(`${n} more card${n === 1 ? '' : 's'} with that name ${n === 1 ? 'is' : 'are'} exiled; ${who.displayName} shuffles.`);
    return true;
  }
  if (k === 'b191C-name-purge') {
    const h = got && locateCardInGame(game, got);
    if (!h || h.zone !== 'graveyard') return true;
    const names = namesOf(game, h.card);
    const yards = (game.players || []).flatMap(p => (p.deck?.graveyard || []).filter(x => x.instanceId !== got && sharesName(game, x, names)).map(x => x.instanceId));
    const board = fieldOf(game).filter(({ c }) => sharesName(game, c, names)).map(x => x.c.instanceId);
    for (const id of [got, ...yards, ...board]) { const x = locateCardInGame(game, id); if (x) { notes.push(`${label(game, x.card)} is exiled.`); move(id, 'exile'); } }
    return true;
  }
  if (k === 'b191C-tethers') {
    if (!got) return true;
    for (const q of living(game)) {
      const own = got.paid.filter(id => onField(game, id)?.card.ownerId === q.playerId);
      if (own.length && !pay(q, `{${3 * own.length}}`)) got.paid = got.paid.filter(id => !own.includes(id));
    }
    for (const id of got.spirits.filter(x => !got.paid.includes(x))) { const h = onField(game, id); if (h) { notes.push(`${label(game, h.card)} returns to its owner's hand.`); move(id, 'hand'); } }
    return true;
  }
  if (k === 'b191C-heroism') {
    if (!got) return true;
    for (const q of living(game)) {
      const own = got.paid.filter(id => { const h = onField(game, id); return h && ctrlOf(h.card, h.player) === q.playerId; });
      if (own.length && !pay(q, '{2}{R}'.repeat(own.length))) got.paid = got.paid.filter(id => !own.includes(id));
    }
    for (const id of got.attacking.filter(x => !got.paid.includes(x))) if (onField(game, id)) run([{ kind: 'prevent-combat', scope: 'by-card', bind: 'b191Cred' }], { b191Cred: id });
    return true;
  }
  if (k === 'b191C-thelon') {
    const ids = (got || []).filter(id => onField(game, id)?.card.tapped);
    const q = playerOf(game, bindings.eventPlayer);
    if (!q || !ids.length || !pay(q, '{U}'.repeat(ids.length))) return true;
    for (const id of ids) { const h = onField(game, id); h.card.tapped = false; notes.push(`${label(game, h.card)} is untapped.`); emit({ type: 'untapped', sourceId: id, controllerId: q.playerId }); }
    return true;
  }
  if (k === 'b191C-fetter') {
    const h = onField(game, bindings.sourceId);
    if (!h || ctrlOf(h.card, h.player) !== controllerId) return true;
    const n = otherCreatures(game, controllerId, bindings.sourceId);
    if (!n || (got?.pay && me && pay(me, `{${n}}`))) return true;
    run([{ kind: 'sacrifice', bind: 'sourceId' }]);
    return true;
  }
  if (k === 'b191C-return-named') {
    for (const id of [].concat(got || [])) { const h = locateCardInGame(game, id); if (h?.zone === 'graveyard') { notes.push(`${label(game, h.card)} returns to its owner's hand.`); move(id, 'hand'); } }
    return true;
  }
  if (k === 'b191C-golem') {
    const h = locateCardInGame(game, bindings.sourceId);
    if (!h || h.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard.'); return true; }
    h.card.counters = { ...(h.card.counters || {}) };
    move(h.card.instanceId, 'battlefield', { controllerId: h.card.ownerId });
    const back = onField(game, bindings.sourceId)?.card;
    if (back) { back.counters = { ...(back.counters || {}), '+1/+1': Number(back.counters?.['+1/+1'] || 0) + 1 }; notes.push(`${label(game, back)} returns to the battlefield with a +1/+1 counter.`); }
    return true;
  }
  if (k === 'b191C-bone') {
    const h = onField(game, bindings.sourceId);
    if (!h) return true;
    h.card.b191Cbone = game.turnNumber;
    // Creatures it has already dealt damage to this turn (b120Damage: damaged id → the sources).
    const m = game.b120Damage?.turn === game.turnNumber ? game.b120Damage.by : {};
    for (const [id, sources] of Object.entries(m)) if (sources.includes(bindings.sourceId)) boneMark(game, id);
    notes.push(`Creatures ${label(game, h.card)} damages this turn can't be regenerated.`);
    return true;
  }
  if (k === 'b191C-sticker-check') {
    const h = onField(game, bindings.sourceId);
    const count = h ? fieldOf(game).filter(({ c, ctrl }) => ctrl === controllerId && creatureNow(game, c) && defName(game, c) === effect.name).length : 0;
    if (!h || count > effect.max) bindings.skipEffects = effect.skip;
    return true;
  }
  return true;
}

// ---------------------------------------------------------------- Bone Shaman
function boneMark(game, id) {
  const h = onField(game, id);
  if (h && !(h.card.temporaryEffects || []).some(e => e?.kind === 'cant-regenerate')) h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'cant-regenerate', expires: 'cleanup' }];
}
/** effects-b120C.js, as a damage event is recorded: damage from a flagged Bone Shaman stops the damaged creature's regeneration. */
export function noteDamageB191C(game, event) {
  const src = onField(game, event.sourceId)?.card;
  if (src && src.b191Cbone === game.turnNumber) boneMark(game, event.targetId);
}

// ---------------------------------------------------------------- "Activate only …" (activation-b64r.js)
export function activationPartB191C(s) {
  const inCombat = g => ['declare-blockers', 'combat-damage', 'end-combat', 'declare-attackers', 'combat'].includes(g.phase);   // the combat record is kept after combat ends
  const attacking = (g, c) => inCombat(g) && (g.combatState?.attackers || []).some(a => a.instanceId === c?.instanceId);
  const pairs = g => Object.values(g.combatState?.blocks || {}).flatMap(b => b?.assignments || []);
  const blocked = (g, c) => attacking(g, c) && pairs(g).some(x => x.attackerId === c?.instanceId);
  if (/^if this creature is blocked$/i.test(s)) return (g, pl, c) => blocked(g, c) ? null : 'Only while this creature is blocked.';
  if (/^if this creature is attacking or blocking$/i.test(s)) return (g, pl, c) => attacking(g, c) || (inCombat(g) && pairs(g).some(x => x.blockerId === c?.instanceId)) ? null : 'Only while this creature is attacking or blocking.';
  if (/^during the declare blockers step, only if at least one creature is blocking this creature$/i.test(s)) return (g, pl, c) => g.phase === 'declare-blockers' && blocked(g, c) ? null : 'Only during the declare blockers step, while this creature is blocked.';
  if (/^if this creature blocked or was blocked by a blue creature this turn$/i.test(s)) return (g, pl, c) => c?.blockPairsB191C?.turn === g.turnNumber && c.blockPairsB191C.colors.includes('U') ? null : 'Only if it blocked or was blocked by a blue creature this turn.';
  return null;
}

/** flow.js, once all blockers are declared: who blocked whom, with the other creature's colours then (and blockedTurn, which
 *  older readers test but nothing set). */
export function noteBlocksB191C(game) {
  for (const b of Object.values(game.combatState?.blocks || {})) for (const x of b?.assignments || []) {
    const a = onField(game, x.attackerId)?.card, d = onField(game, x.blockerId)?.card;
    if (!a || !d) continue;
    d.blockedTurn = game.turnNumber;
    for (const [card, other] of [[a, d], [d, a]]) {
      const colors = definitionFor(game, other)?.colors || [];
      const prior = card.blockPairsB191C?.turn === game.turnNumber ? card.blockPairsB191C.colors : [];
      card.blockPairsB191C = { turn: game.turnNumber, colors: [...new Set([...prior, ...colors])] };
    }
  }
}

// ---------------------------------------------------------------- Thelon's Curse static (flow.js untapStep)
const NO_UNTAP = /(?:^|\n)\s*(White|Blue|Black|Red|Green) creatures don't untap during their controllers' untap steps\./i;
export function staticNoUntapB191C(game, card) {
  if (!creatureNow(game, card)) return false;
  const colors = definitionFor(game, card)?.colors || [];
  return fieldOf(game).some(({ c }) => { const m = String(definitionFor(game, c)?.oracleText || '').replace(/’/g, "'").match(NO_UNTAP); return !!m && !c.faceDownKind && colors.includes({ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[1].toLowerCase()]); });
}

// ---------------------------------------------------------------- Ripple
/** ops.js runSpecial: reveal the top N; cards with the spell's name may be cast free; the rest go to the bottom. */
export function rippleB191C(game, top, player, ask, base, defOf, log) {
  const lib = player.deck.remainingLibrary || [];
  const n = Math.min(Number(top.amount || 0), lib.length);
  if (!n) return () => {};
  if (ask('ripple:reveal', () => ({ ...base, kind: 'choose-one', title: `${top.name} — ripple ${top.amount}`, prompt: `Reveal the top ${n} card${n === 1 ? '' : 's'} of your library?`, options: [{ id: 'yes', label: 'Reveal' }, { id: 'no', label: 'Don’t reveal' }] })) !== 'yes') return () => {};
  const revealed = lib.slice(0, n);
  const want = String(top.name || '').toLowerCase().split(' // ');
  const casts = [];
  for (const card of revealed.filter(c => sharesName(game, c, want))) {
    const d = defOf(game, card);
    if (ask(`ripple:cast:${card.instanceId}`, () => ({ ...base, kind: 'choose-one', title: `Ripple — ${d?.name}`, definitionId: card.definitionId, prompt: `Cast ${d?.name} without paying its mana cost?`, options: [{ id: 'cast', label: `Cast ${d?.name} free` }, { id: 'no', label: 'Don’t cast it' }] })) === 'cast') casts.push(card.instanceId);
  }
  return () => {
    const ids = revealed.map(c => c.instanceId);
    const taken = ids.map(id => { const i = lib.findIndex(c => c.instanceId === id); return i >= 0 ? lib.splice(i, 1)[0] : null; }).filter(Boolean);
    log(game, `${player.displayName} reveals ${taken.map(c => defOf(game, c)?.name).join(', ')}.`);
    for (const card of taken) {
      if (casts.includes(card.instanceId)) {
        card.zone = 'exile'; player.deck.exile.push(card);
        const row = { playerId: player.playerId, instanceId: card.instanceId };
        if (game.flow.freeCast) (game.flow.freeCastQueue = game.flow.freeCastQueue || []).push(row); else game.flow.freeCast = row;
      } else { card.zone = 'library'; lib.push(card); }
    }
  };
}

// ---------------------------------------------------------------- Haunting Apparition (combat.js; base power printed 1+*)
const APPARITION = /(?:^|\n)[^\n]*?'s power is equal to 1 plus the number of (white|blue|black|red|green) creature cards in the chosen player's graveyard\./i;
export function selfPowerB191C(game, card, def) {
  const m = String(def?.oracleText || '').match(APPARITION);
  if (!m) return 0;
  const color = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[1].toLowerCase()];
  const p = playerOf(game, card?.chosenPlayerId);
  return (p?.deck?.graveyard || []).filter(x => { const d = definitionFor(game, x); return isType(d, 'Creature') && (d?.colors || []).includes(color); }).length;
}
export const STATIC_B191C = /^[^\n.]*?'s power is equal to 1 plus the number of (?:white|blue|black|red|green) creature cards in the chosen player's graveyard\.$/i;
