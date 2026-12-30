// Card rules batch 83 (agent B, fifth pass): popular cards still by hand. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { cardHasKeyword, effectivePower } from './combat.js';

const playersOf = game => game.players || [];
const playerOf = (game, id) => playersOf(game).find(p => p.playerId === id) || null;
const alive = game => playersOf(game).filter(p => !p.eliminated);
/** Living players in turn order, the active player first (the order in which everyone makes a choice). */
const apnap = game => { const all = playersOf(game), at = Math.max(0, all.findIndex(p => p.playerId === game.activePlayerId)); return all.map((_, i) => all[(at + i) % all.length]).filter(p => !p.eliminated); };
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const opt = (game, c, sub) => { const d = definitionFor(game, c); return { id: c.instanceId, label: nameOf(game, c), sub: sub ?? (d?.typeLine || ''), instanceId: c.instanceId, definitionId: c.definitionId }; };
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const powerOf = (game, c) => Number(effectivePower(c, definitionFor(game, c), game) || 0);
const mvOf = d => Number(d?.manaValue ?? d?.cmc ?? 0);
/** Permanents on the battlefield this player controls that are there (not phased out). */
const permanents = p => (p?.deck?.battlefield || []).filter(c => !c.phasedOut);
const ofType = (game, p, t) => permanents(p).filter(c => (c.faceDownKind ? t === 'Creature' : isType(definitionFor(game, c), t)));
const isCommander = (game, c) => !c.token && playersOf(game).some(p => (p.commanders || []).some(k => k.cardId === c.definitionId && (c.ownerId || p.playerId) === p.playerId));

const AKROMA = ['Flying', 'First strike', 'Double strike', 'Deathtouch', 'Haste', 'Hexproof', 'Indestructible', 'Lifelink', 'Menace', 'Protection', 'Reach', 'Trample', 'Vigilance', 'Partner'];
function hasAkromaKeyword(game, card, d, k) {
  if (card.faceDownKind && !(card.temporaryEffects || []).length) return false;
  if (k === 'Protection') return cardHasKeyword(card, d, k, game) || (card.temporaryEffects || []).some(e => /^protection/i.test(String(e?.keyword || ''))) || (d?.keywords || []).some(x => /^protection/i.test(x)) || /(?:^|\n)Protection from /i.test(d?.oracleText || '');
  if (k === 'Partner') return !card.faceDownKind && ((d?.keywords || []).some(x => /^partner/i.test(x)) || /(?:^|\n)Partner\b/.test(d?.oracleText || ''));
  return cardHasKeyword(card, d, k, game);
}

export function wholeB193B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  if (!s || !compileFn) return null;
  const c = t => compileFn(t, { sourceName });
  const full = String(sourceName || '').toLowerCase(), short = full.split(',')[0];
  const self = name => { const a = String(name || '').toLowerCase(); return a === full || a === short || a === short.split(' ')[0]; };
  let m;

  // Sylvan Offering: an opponent is chosen for each of the two sentences.
  if (/^choose an opponent\. you and that player each create an x\/x green treefolk creature token\. choose an opponent\. you and that player each create x 1\/1 green elf warrior creature tokens$/i.test(s)) {
    const a = c('Create an X/X green Treefolk creature token.'), b = c('Create X 1/1 green Elf Warrior creature tokens.');
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1) return null;
    return done([{ kind: 'b193B-offering', bind: 'trees193B', token: a.effects[0] }, { kind: 'b193B-offering', bind: 'elves193B', token: b.effects[0] }], a.requirements);
  }
  // Black Sun's Twilight: the card returned is not a target, so it is chosen as the spell resolves.
  if (/^up to one target creature gets -x\/-x until end of turn\. if x is 5 or more, return a creature card with mana value x or less from your graveyard to the battlefield tapped$/i.test(s)) {
    const a = c('Up to one target creature gets -X/-X until end of turn.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'pump' ? done([...a.effects, { kind: 'b193B-twilight', bind: 'twi193B' }], a.requirements) : null;
  }
  if (/^destroy all creatures and planeswalkers except for commanders$/i.test(s)) return done([{ kind: 'b193B-slash' }]);
  if (/^(?:at the beginning of each combat, )?until end of turn, each other creature you control gets \+1\/\+1 if it has flying, \+1\/\+1 if it has first strike, and so on for double strike, deathtouch, haste, hexproof, indestructible, lifelink, menace, protection, reach, trample, vigilance, and partner$/i.test(s))
    return done([{ kind: 'b193B-akroma' }]);
  // Sword of Hours
  if (/^roll a d12\. if the result is greater than the damage dealt or the result is 12, double the number of \+1\/\+1 counters on that creature$/i.test(s))
    return done([{ kind: 'roll-die', sides: 12 }, { kind: 'b193B-hours' }]);
  // Norin the Wary (the older readers gave the delayed return the spell-caster's card to bring back)
  if ((m = s.match(/^exile (norin|norin the wary)\. return it to the battlefield under its owner's control at the beginning of the next end step$/i)) && self(m[1]))
    return done([{ kind: 'b193B-norin' }]);

  // Smallpox
  if (/^each player loses 1 life, discards a card, sacrifices a creature of their choice, then sacrifices a land of their choice$/i.test(s))
    return done([{ kind: 'b193B-smallpox', bind: 'pox193B' }]);
  // Planetary Annihilation
  if ((m = s.match(/^each player chooses six lands they control, then sacrifices the rest\. (.+? deals 6 damage to each creature)$/i))) {
    const a = c(`${m[1]}.`);
    return ok(a) && !a.requirements.length && a.effects.length === 1 && a.effects[0].kind === 'damage-each' ? done([{ kind: 'b193B-keep-lands', bind: 'lands193B', keep: 6 }, ...a.effects]) : null;
  }
  // Cataclysmic Gearhulk
  if (/^each player chooses an artifact, a creature, an enchantment, and a planeswalker from among the nonland permanents they control, then sacrifices the rest$/i.test(s))
    return done([{ kind: 'b193B-cataclysm', bind: 'cat193B' }]);
  // Deadly Brew
  if (/^each player sacrifices a creature or planeswalker of their choice\. if you sacrificed a permanent this way, you may return another permanent card from your graveyard to your hand$/i.test(s))
    return done([{ kind: 'b193B-brew', bind: 'brew193B' }]);
  // Olórin's Searing Light
  if ((m = s.match(/^each opponent exiles a creature with the greatest power among creatures that player controls\. (?:spell mastery \u2014 )?if there are two or more instant and\/or sorcery cards in your graveyard, (.+?) deals damage to each opponent equal to the power of the creature they exiled$/i)) && self(m[1]))
    return done([{ kind: 'b193B-olorin', bind: 'olo193B', sourceName }]);
  // Clackbridge Troll
  if (/^(?:at the beginning of combat on your turn, )?any opponent may sacrifice a creature of their choice\. if a player does, tap this creature, you gain 3 life, and you draw a card$/i.test(s)) {
    const a = c('You gain 3 life and you draw a card.');
    return ok(a) && !a.requirements.length ? done([{ kind: 'b193B-troll', bind: 'troll193B', then: a.effects }]) : null;
  }
  return null;
}

// ---------------------------------------------------------------- choices (asked as it resolves)

export function gatherB193B(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b193B-'))) {
    const source = top.name || top.sourceName || 'Card';
    const head = who => ({ playerId: who.playerId, cancellable: false, source, title: `${source} \u2014 ${who.displayName}` });
    const one = (k, who, prompt, options, extra = {}) => { const v = ask(`b193B:${k}`, () => ({ ...head(who), kind: 'choose-one', prompt, options, ...extra })); return options.some(o => o.id === v) ? v : null; };
    const many = (k, who, prompt, options, min, max, extra = {}) => (!options.length || max <= 0 ? [] : [].concat(ask(`b193B:${k}`, () => ({ ...head(who), kind: 'choose-many', prompt, options, min, max, ...extra })) || []).filter(id => options.some(o => o.id === id)).slice(0, max));
    /** One card from `cards`, chosen by `who`; no question when there is only one. */
    const pick = (k, who, prompt, cards, sub) => (cards.length <= 1 ? cards[0]?.instanceId || null : one(k, who, prompt, cards.map(x => opt(game, x, sub))) || cards[0].instanceId);
    const opponents = () => apnap(game).filter(p => p.playerId !== you.playerId);
    switch (e.kind) {
      case 'b193B-offering': {
        const rows = opponents().map(p => ({ id: p.playerId, label: p.displayName, playerId: p.playerId }));
        bindings[e.bind] = rows.length <= 1 ? rows[0]?.id || null : one(e.bind, you, `Choose an opponent: you both get ${e.token.name || 'the'} tokens.`, rows) || rows[0].id;
        break;
      }
      case 'b193B-twilight': {
        const x = Number(bindings.X ?? top.x ?? 0);
        const cards = x >= 5 ? (you.deck.graveyard || []).filter(k => { const d = definitionFor(game, k); return isType(d, 'Creature') && mvOf(d) <= x; }) : [];
        bindings[e.bind] = pick(e.bind, you, 'Choose a creature card to return to the battlefield tapped.', cards, 'Your graveyard');
        break;
      }
      case 'b193B-smallpox': {
        const out = {};
        for (const q of apnap(game)) {
          const hand = q.deck.hand || [];
          const card = hand.length <= 1 ? hand[0]?.instanceId || null : one(`pox:${q.playerId}:discard`, q, `${q.displayName}: discard a card.`, hand.map(x => opt(game, x, 'Your hand')), { private: true }) || hand[0].instanceId;
          out[q.playerId] = { discard: card };
        }
        for (const q of apnap(game)) out[q.playerId].creature = pick(`pox:${q.playerId}:creature`, q, `${q.displayName}: sacrifice a creature.`, ofType(game, q, 'Creature'), 'Battlefield');
        for (const q of apnap(game)) out[q.playerId].land = pick(`pox:${q.playerId}:land`, q, `${q.displayName}: sacrifice a land.`, ofType(game, q, 'Land').filter(x => x.instanceId !== out[q.playerId].creature), 'Battlefield');
        bindings[e.bind] = out;
        break;
      }
      case 'b193B-keep-lands': {
        const out = {};
        for (const q of apnap(game)) {
          const lands = ofType(game, q, 'Land');
          if (lands.length <= e.keep) continue;
          let keep = many(`lands:${q.playerId}`, q, `${q.displayName}: choose the ${e.keep} lands you keep. The rest are sacrificed.`, lands.map(x => opt(game, x, x.tapped ? 'Tapped' : 'Untapped')), e.keep, e.keep);
          if (keep.length < e.keep) keep = [...keep, ...lands.map(x => x.instanceId).filter(id => !keep.includes(id))].slice(0, e.keep);
          out[q.playerId] = keep;
        }
        bindings[e.bind] = out;
        break;
      }
      case 'b193B-cataclysm': {
        const out = {};
        for (const q of apnap(game)) {
          const mine = permanents(q).filter(x => x.faceDownKind || !isType(definitionFor(game, x), 'Land'));
          const keep = [];
          for (const t of ['Artifact', 'Creature', 'Enchantment', 'Planeswalker']) {
            const cards = mine.filter(x => (x.faceDownKind ? t === 'Creature' : isType(definitionFor(game, x), t)));
            const id = pick(`cat:${q.playerId}:${t}`, q, `${q.displayName}: choose the ${t.toLowerCase()} you keep.`, cards, 'Battlefield');
            if (id) keep.push(id);
          }
          out[q.playerId] = keep;
        }
        bindings[e.bind] = out;
        break;
      }
      case 'b193B-brew': {
        const sacs = {};
        for (const q of apnap(game)) sacs[q.playerId] = pick(`brew:${q.playerId}`, q, `${q.displayName}: sacrifice a creature or planeswalker.`, permanents(q).filter(x => { const d = definitionFor(game, x); return x.faceDownKind || isType(d, 'Creature') || isType(d, 'Planeswalker'); }), 'Battlefield');
        let back = null;
        if (sacs[you.playerId]) {
          // "Another" permanent card: not the one you sacrificed. A card of yours that another player sacrifices is there by then.
          const theirs = Object.entries(sacs).filter(([pid, id]) => pid !== you.playerId && id).map(([, id]) => onField(game, id)?.card).filter(x => x && !x.token && x.ownerId === you.playerId);
          const cards = [...(you.deck.graveyard || []), ...theirs].filter(x => x.instanceId !== sacs[you.playerId] && !/\b(?:Instant|Sorcery)\b/.test(headOf(definitionFor(game, x))));
          if (cards.length) back = one('brew:back', you, 'You may return a permanent card from your graveyard to your hand.', cards.map(x => opt(game, x, 'Graveyard')), { allowNone: true, noneLabel: 'None' });
        }
        bindings[e.bind] = { sacs, back };
        break;
      }
      case 'b193B-olorin': {
        const out = {};
        for (const q of opponents()) {
          const cards = ofType(game, q, 'Creature');
          const power = x => Number(powerOf(game, x));
          const best = Math.max(...cards.map(power));
          out[q.playerId] = pick(`olorin:${q.playerId}`, q, `${q.displayName}: exile a creature with the greatest power.`, cards.filter(x => power(x) === best), 'Battlefield');
        }
        bindings[e.bind] = out;
        break;
      }
      case 'b193B-troll': {
        const out = [];
        for (const q of opponents()) {
          const cards = ofType(game, q, 'Creature');
          if (!cards.length) continue;
          const id = one(`troll:${q.playerId}`, q, `${q.displayName}: you may sacrifice a creature (its controller gets ${source}'s reward).`, cards.map(x => opt(game, x, 'Battlefield')), { allowNone: true, noneLabel: 'Don\u2019t sacrifice' });
          if (id) out.push(id);
        }
        bindings[e.bind] = out;
        break;
      }
      default: break;
    }
  }
}

// ---------------------------------------------------------------- effects

export function applyB193B(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...extra, onEvent: emit });
  const sacrifice = id => { const h = onField(game, id); if (!h) return false; const who = playerOf(game, h.card.controllerId || h.player.playerId); notes.push(`${who?.displayName || 'A player'} sacrifices ${nameOf(game, h.card)}.`); move(id, 'graveyard', { moveReason: 'sacrifice' }); return true; };
  switch (effect.kind) {
    case 'b193B-offering': {
      const them = playerOf(game, bindings[effect.bind]);
      run([effect.token]);
      if (them && !them.eliminated) run([effect.token], null, them.playerId);
      return;
    }
    case 'b193B-twilight': {
      const id = bindings[effect.bind];
      if (id && (me.deck.graveyard || []).some(x => x.instanceId === id)) { notes.push(`${nameOf(game, locateCardInGame(game, id).card)} returns to the battlefield tapped.`); move(id, 'battlefield', { controllerId, tapped: true }); }
      return;
    }
    case 'b193B-slash': {
      const ids = alive(game).flatMap(p => permanents(p)).filter(x => { const d = definitionFor(game, x); return (x.faceDownKind || isType(d, 'Creature') || isType(d, 'Planeswalker')) && !isCommander(game, x); }).map(x => x.instanceId);
      bindings.slashB193B = ids;
      if (ids.length) run([{ kind: 'destroy-many', bind: 'slashB193B' }]);
      return;
    }
    case 'b193B-akroma': {
      for (const x of ofType(game, me, 'Creature')) {
        if (x.instanceId === bindings.sourceId) continue;
        const d = definitionFor(game, x), n = AKROMA.filter(k => hasAkromaKeyword(game, x, d, k)).length;
        if (!n) continue;
        x.temporaryEffects = [...(x.temporaryEffects || []), { kind: 'pt', power: n, toughness: n, expires: 'cleanup' }];
        notes.push(`${nameOf(game, x)} gets +${n}/+${n} until end of turn.`);
      }
      return;
    }
    case 'b193B-hours': {
      const roll = Number(bindings.dieResult || 0), dealt = Number(bindings.eventAmount || 0), h = onField(game, bindings.eventCard);
      if (!h || !(roll > dealt || roll === 12)) return;
      const n = Number(h.card.counters?.['+1/+1'] || 0);
      if (n > 0) run([{ kind: 'counter', targetId: h.card.instanceId, counter: '+1/+1', amount: n }]);
      return;
    }
    case 'b193B-norin': {
      const h = onField(game, bindings.sourceId);
      if (!h) return;   // already gone: the earlier exile has its own return
      const id = h.card.instanceId;
      run([{ kind: 'exile-self' }]);
      if (locateCardInGame(game, id)?.zone === 'exile') run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'return-ids', ids: [id], yours: false, tapped: false }], requirements: [] }]);
      return;
    }
    case 'b193B-smallpox': {
      const plan = bindings[effect.bind] || {};
      for (const p of apnap(game)) run([{ kind: 'life', scope: 'you', amount: 1, deltaSign: -1 }], null, p.playerId);
      for (const p of apnap(game)) if (plan[p.playerId]?.discard) run([{ kind: 'discard', playerId: p.playerId, amount: 1, cardIds: [plan[p.playerId].discard] }]);
      for (const p of apnap(game)) sacrifice(plan[p.playerId]?.creature);
      for (const p of apnap(game)) sacrifice(plan[p.playerId]?.land);
      return;
    }
    case 'b193B-keep-lands': {
      const plan = bindings[effect.bind] || {};
      for (const p of apnap(game)) {
        const keep = plan[p.playerId];
        if (keep) for (const x of ofType(game, p, 'Land')) if (!keep.includes(x.instanceId)) sacrifice(x.instanceId);
      }
      return;
    }
    case 'b193B-cataclysm': {
      const plan = bindings[effect.bind] || {};
      // What goes is fixed first: they are all sacrificed at once.
      const goes = apnap(game).flatMap(p => permanents(p).filter(x => (x.faceDownKind || !isType(definitionFor(game, x), 'Land')) && !(plan[p.playerId] || []).includes(x.instanceId)).map(x => x.instanceId));
      for (const id of goes) sacrifice(id);
      return;
    }
    case 'b193B-brew': {
      const plan = bindings[effect.bind] || { sacs: {} };
      let mine = false;
      for (const p of apnap(game)) if (sacrifice(plan.sacs[p.playerId]) && p.playerId === controllerId) mine = true;
      if (mine && plan.back && (me.deck.graveyard || []).some(x => x.instanceId === plan.back)) { notes.push(`${nameOf(game, locateCardInGame(game, plan.back).card)} returns to ${me.displayName}'s hand.`); move(plan.back, 'hand'); }
      return;
    }
    case 'b193B-olorin': {
      const plan = bindings[effect.bind] || {}, taken = [];
      for (const [pid, id] of Object.entries(plan)) {
        const h = onField(game, id);
        if (h) taken.push({ pid, id, power: powerOf(game, h.card), name: nameOf(game, h.card) });
      }
      for (const t of taken) { move(t.id, 'exile'); notes.push(`${playerOf(game, t.pid).displayName} exiles ${t.name}.`); }
      const spells = (me.deck.graveyard || []).filter(x => /\b(?:Instant|Sorcery)\b/.test(headOf(definitionFor(game, x)))).length;
      if (spells < 2) return;
      for (const t of taken) if (t.power > 0) run([{ kind: 'damage', targetId: t.pid, amount: t.power, sourceName: effect.sourceName }]);
      return;
    }
    case 'b193B-troll': {
      let any = false;
      for (const id of bindings[effect.bind] || []) any = sacrifice(id) || any;
      if (!any) return;
      const h = onField(game, bindings.sourceId);
      if (h) h.card.tapped = true;
      run(effect.then);
      return;
    }
    default: break;
  }
}

/** triggers.js: Norin the Wary. */
export function triggerMatchB193B(game, t, event) {
  if (/^When a player casts a spell or a creature attacks$/i.test(t)) return event.type === 'spell-cast' || event.type === 'attacks';
  return undefined;
}
