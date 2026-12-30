// Card rules batch 84 (agent B, fifth pass): popular cards still by hand. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
import { definitionFor, locateCardInGame, moveCard, changeControl } from './effects.js';
import { candidatesFor } from '../game/requirements.js';
import { enchantTarget, enchantSupported } from '../game/attachments.js';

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
const permanents = p => (p?.deck?.battlefield || []).filter(c => !c.phasedOut);
const typeOfPermanent = (game, c, t) => (c.faceDownKind ? t === 'Creature' : isType(definitionFor(game, c), t));
const byId = list => new Set(list.map(c => c.instanceId));

export function wholeB194B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  if (!s || !compileFn) return null;
  const c = t => compileFn(t, { sourceName });
  const full = String(sourceName || '').toLowerCase(), short = full.split(',')[0];
  const self = name => { const a = String(name || '').toLowerCase(); return a === full || a === short || a === short.split(' ')[0]; };
  let m;

  // Thrilling Encore
  if (/^put onto the battlefield under your control all creature cards in all graveyards that were put there from the battlefield this turn$/i.test(s))
    return done([{ kind: 'b194B-encore' }]);
  // Gerrard's Hourglass Pendant
  if (/^return to the battlefield tapped all artifact, creature, enchantment, and land cards in your graveyard that were put there from the battlefield this turn$/i.test(s))
    return done([{ kind: 'b194B-hourglass', bind: 'hourB194B' }]);
  // Lich's Relic ("When you do" after "you may pay {2}")
  if (/^for each opponent, destroy up to one target creature or planeswalker that player controls$/i.test(s))
    return done([{ kind: 'b180C-per-opp', bind: 'perOppB194B', op: 'destroy', filter: 'creature|planeswalker' }], [{ kind: 'per-opponent-up-to-one', bind: 'perOppB194B', filter: 'creature|planeswalker', label: 'Up to one creature or planeswalker for each opponent' }]);
  // Lord Xander, the Collector
  if (/^target opponent discards half the cards in their hand, rounded down$/i.test(s)) {
    const a = c('Target opponent discards a card.'), r = a?.requirements?.find(q => q.kind === 'player');
    return ok(a) && r ? done([{ kind: 'b194B-half-discard', playerBind: r.bind, bind: 'halfDiscardB194B' }], [r]) : null;
  }
  if (/^target opponent sacrifices half the nonland permanents they control of their choice, rounded down$/i.test(s)) {
    const a = c('Target opponent discards a card.'), r = a?.requirements?.find(q => q.kind === 'player');
    return ok(a) && r ? done([{ kind: 'b194B-half-sacrifice', playerBind: r.bind, bind: 'halfSacB194B' }], [r]) : null;
  }
  if (/^defending player mills half their library, rounded down$/i.test(s))
    return done([{ kind: 'mill', scope: 'you', bind: 'defendingPlayer', amount: { kind: 'b111-half-library', playerBind: 'defendingPlayer' } }]);
  // Abigale, Eloquent First-Year
  if (/^up to one other target creature loses all abilities\. put a flying counter, a first strike counter, and a lifelink counter on that creature$/i.test(s))
    return done([{ kind: 'b194B-abigale', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'up to one other target creature', notSource: true, optional: true }]);
  // Motivated Pony
  if (/^attacking creatures get \+1\/\+1 until end of turn\. if a food entered the battlefield under your control this turn, untap those creatures and they get an additional \+2\/\+2 until end of turn$/i.test(s)) {
    const a = c('Attacking creatures get +1/+1 until end of turn.'), b = c('Attacking creatures get +2/+2 until end of turn.');
    return ok(a) && ok(b) ? done([...a.effects, { kind: 'b194B-pony', pump: b.effects }]) : null;
  }
  // Thrull Parasite
  if (/^remove a counter from target nonland permanent$/i.test(s))
    return done([{ kind: 'b194B-uncounter', bind: 'target0', pickBind: 'counterB194B' }], [{ kind: 'target', bind: 'target0', scope: 'target nonland permanent', label: 'target nonland permanent' }]);
  // Sanctuary Warden (cardfx strips the leading "you may"; the removal stays a choice either way)
  if (/^(?:you may )?remove a counter from a creature or planeswalker you control\. if you do, draw a card and create a 1\/1 green and white citizen creature token$/i.test(s)) {
    const a = c('Draw a card.'), b = c('Create a 1/1 green and white Citizen creature token.');
    return ok(a) && ok(b) ? done([{ kind: 'b194B-warden', bind: 'wardenB194B', then: [...a.effects, ...b.effects] }]) : null;
  }
  // Aether Spike
  if (/^choose target spell\. you get \{e\}\{e\}, then you may pay any amount of \{e\}\. counter that spell unless its controller pays \{1\} for each \{e\} paid this way$/i.test(s)) {
    const a = c('Counter target spell.');
    return ok(a) && a.requirements.length === 1 && a.effects.length === 1 && a.effects[0].kind === 'counter-spell'
      ? done([{ kind: 'b194B-spike', bind: a.effects[0].bind, payBind: 'spikeB194B', counter: a.effects[0] }], a.requirements) : null;
  }
  // Suppression Ray
  if (/^tap all creatures target player controls\. you may pay any amount of \{e\}\. if you do, choose up to that many creatures tapped this way\. put a stun counter on each of them$/i.test(s)) {
    const a = c('Tap all creatures target player controls.');
    return ok(a) && a.requirements.length === 1 && a.effects.length === 1 ? done([...a.effects, { kind: 'b194B-suppress', playerBind: a.requirements[0].bind, bind: 'stunB194B' }], a.requirements) : null;
  }
  // Hate Mirage
  if (/^choose up to two target creatures you don't control\. for each of those creatures, create a token that's a copy of that creature\. those tokens gain haste\. exile them at the beginning of the next end step$/i.test(s)) {
    const a = c("Create a token that's a copy of target creature. That token gains haste. Exile it at the beginning of the next end step.");
    if (!ok(a) || a.requirements.length !== 1) return null;
    return done([{ kind: 'b194B-each', bind: 'mirageB194B', each: a.effects, as: a.requirements[0].bind }],
      [{ kind: 'multi-target', bind: 'mirageB194B', scope: "target creature you don't control", min: 0, max: 2, label: "up to two target creatures you don't control" }]);
  }
  // Open into Wonder
  if (/^x target creatures can't be blocked this turn\. until end of turn, those creatures gain "whenever this creature deals combat damage to a player, draw a card\."?$/i.test(s))
    return done([{ kind: 'b194B-each', bind: 'wonderB194B', as: 'oneB194B', each: [
      { kind: 'combat-restriction', bind: 'oneB194B', restriction: 'cant-be-blocked', expires: 'cleanup' },
      { kind: 'grant-text', bind: 'oneB194B', texts: ['Whenever this creature deals combat damage to a player, draw a card.'], until: 'turn' }] }],
      [{ kind: 'multi-target', bind: 'wonderB194B', scope: 'target creature', min: 'X', max: 'X', label: 'X target creatures' }]);
  // Vendilion Clique ("you may choose" stays a choice)
  if (/^look at target player's hand\. (?:you may )?choose a nonland card from it\. if you do, that player reveals the chosen card, puts it on the bottom of their library, then draws a card$/i.test(s))
    return done([{ kind: 'b194B-clique', playerBind: 'player0', bind: 'cliqueB194B' }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' }]);
  // Intellect Devourer
  if (/^(?:devour intellect \u2014 )?each opponent exiles a card from their hand until this creature leaves the battlefield$/i.test(s))
    return done([{ kind: 'b194B-devour', bind: 'devourB194B' }]);
  // Apostle's Blessing
  if (/^target artifact or creature you control gains protection from artifacts or from the color of your choice until end of turn$/i.test(s))
    return done([{ kind: 'b194B-blessing', bind: 'target0', pickBind: 'blessB194B' }], [{ kind: 'target', bind: 'target0', scope: 'target artifact or creature you control', label: 'target artifact or creature you control' }]);
  // Shilgengar, Sire of Famine
  if (/^create a blood token\. if you sacrificed an angel this way, create a number of blood tokens equal to its toughness instead$/i.test(s)) {
    const a = c('Create a Blood token.');
    return ok(a) && a.effects.length === 1 ? done([{ kind: 'b194B-shil-blood', token: a.effects[0] }]) : null;
  }
  if (/^return each creature card from your graveyard to the battlefield with a finality counter on it\. those creatures are vampires in addition to their other types$/i.test(s))
    return done([{ kind: 'b194B-shil-return' }]);
  // Kain, Traitorous Dragoon
  if ((m = s.match(/^that player gains control of (.+?)\. if they do, you draw that many cards, create that many tapped treasure tokens, then lose that much life$/i)) && self(m[1])) {
    const d = c('You draw that many cards.'), t = c('Create a tapped Treasure token.'), l = c('You lose 1 life.');
    if (!ok(d) || !ok(t) || !ok(l) || d.effects.length !== 1 || t.effects.length !== 1 || l.effects.length !== 1) return null;
    const many = { kind: 'binding', bind: 'eventAmount' };
    return done([{ kind: 'b194B-kain', then: [{ ...d.effects[0], amount: many }, { ...t.effects[0], amount: many }, { ...l.effects[0], amount: many }] }]);
  }
  return null;
}

/** Choices made as the effect resolves (hooked in ops.js). */
export function gatherB194B(game, top, you, bindings, ask, util = {}) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b194B-'))) {
    const source = top.name || top.sourceName || 'Card';
    const head = who => ({ playerId: who.playerId, cancellable: false, source, title: `${source} \u2014 ${who.displayName}` });
    const one = (k, who, prompt, options, extra = {}) => { const v = ask(`b194B:${k}`, () => ({ ...head(who), kind: 'choose-one', prompt, options, ...extra })); return options.some(o => o.id === v) ? v : null; };
    const many = (k, who, prompt, options, min, max, extra = {}) => (!options.length || max <= 0 ? [] : [].concat(ask(`b194B:${k}`, () => ({ ...head(who), kind: 'choose-many', prompt, options, min, max, ...extra })) || []).filter(id => options.some(o => o.id === id)).slice(0, max));
    /** Exactly n of `cards`, chosen by `who`; no question when all of them are needed. */
    const exactly = (k, who, prompt, cards, n, sub, extra = {}) => {
      if (n <= 0) return [];
      if (cards.length <= n) return cards.map(x => x.instanceId);
      const got = many(k, who, prompt, cards.map(x => opt(game, x, sub)), n, n, extra);
      for (const x of cards) if (got.length < n && !got.includes(x.instanceId)) got.push(x.instanceId);
      return got;
    };
    switch (e.kind) {
      case 'b194B-hourglass': {
        // An Aura that returns must go onto something already there; its owner picks (nothing to enchant: it stays).
        const hosts = {};
        for (const k of hourglassCards(game, you)) {
          if (!/\bAura\b/.test(definitionFor(game, k)?.typeLine || '')) continue;
          const rows = auraHosts(game, k, you);
          hosts[k.instanceId] = rows.length <= 1 ? rows[0]?.id || null : one(`aura:${k.instanceId}`, you, `What does ${nameOf(game, k)} return attached to?`, rows) || rows[0].id;
        }
        bindings[e.bind] = hosts;
        break;
      }
      case 'b194B-half-discard': {
        const who = playerOf(game, bindings[e.playerBind]);
        const hand = who?.deck?.hand || [];
        const n = Math.floor(hand.length / 2);
        bindings[e.bind] = who ? exactly('discard', who, `${who.displayName}: choose ${n} card${n === 1 ? '' : 's'} to discard.`, hand, n, 'Your hand', { private: true }) : [];
        break;
      }
      case 'b194B-half-sacrifice': {
        const who = playerOf(game, bindings[e.playerBind]);
        const list = permanents(who).filter(k => k.faceDownKind || !isType(definitionFor(game, k), 'Land'));
        const n = Math.floor(list.length / 2);
        bindings[e.bind] = who ? exactly('sacrifice', who, `${who.displayName}: choose ${n} nonland permanent${n === 1 ? '' : 's'} to sacrifice.`, list, n, 'Battlefield') : [];
        break;
      }
      case 'b194B-uncounter': {
        const h = onField(game, bindings[e.bind]);
        const kinds = h ? Object.entries(h.card.counters || {}).filter(([, n]) => Number(n) > 0).map(([k]) => k) : [];
        bindings[e.pickBind] = kinds.length <= 1 ? kinds[0] || null : one('counter', you, `Remove which counter from ${nameOf(game, h.card)}?`, kinds.map(k => ({ id: k, label: `${k} counter` }))) || kinds[0];
        break;
      }
      case 'b194B-warden': {
        const rows = [];
        for (const k of permanents(you)) {
          if (!typeOfPermanent(game, k, 'Creature') && !isType(definitionFor(game, k), 'Planeswalker')) continue;
          for (const [kind, n] of Object.entries(k.counters || {})) if (Number(n) > 0) rows.push({ ...opt(game, k, `${kind} counter (${n})`), id: `${k.instanceId}|${kind}` });
        }
        bindings[e.bind] = rows.length ? one('warden', you, 'You may remove a counter from a creature or planeswalker you control (then draw a card and get a Citizen).', rows, { allowNone: true, noneLabel: 'Don\u2019t remove' }) : null;
        break;
      }
      case 'b194B-spike': {
        const target = (game.stack || []).find(x => x.id === bindings[e.bind]);
        if (!target) break;
        const have = Number(you.counters?.energy || 0) + 2;
        const x = Math.max(0, Math.min(have, Math.floor(Number(ask('b194B:energy', () => ({ ...head(you), kind: 'number', prompt: `Pay how much energy? (You will have ${have}.) The spell's controller must pay that much mana or it is countered.`, min: 0, max: have }))) || 0)));
        bindings[e.payBind] = x;
        const them = playerOf(game, target.controllerId);
        if (!x) { bindings.spikePaidB194B = true; break; }   // "pays {0}": they always can
        if (!them || them.eliminated || !util.planMana) break;
        const plan = util.planMana(them, `{${x}}`);
        const pay = one('spike-pay', them, `Pay {${x}} to keep your spell from being countered?`, [{ id: 'pay', label: `Pay {${x}}`, disabled: !plan.ok, sub: plan.ok ? '' : 'You cannot pay this now.' }, { id: 'no', label: 'Don\u2019t pay' }]);
        if (pay === 'pay' && plan.ok) { util.pay(them, plan, `${them.displayName} pays {${x}}.`); bindings.spikePaidB194B = true; }
        break;
      }
      case 'b194B-suppress': {
        const who = playerOf(game, bindings[e.playerBind]);
        // "tapped this way": the creatures that are untapped now
        const list = permanents(who).filter(k => typeOfPermanent(game, k, 'Creature') && !k.tapped);
        const max = Math.min(list.length, Number(you.counters?.energy || 0));
        bindings[e.bind] = max > 0 ? many('stun', you, 'Pay 1 energy for each creature you choose: a stun counter goes on each.', list.map(k => opt(game, k, who.displayName)), 0, max) : [];
        break;
      }
      case 'b194B-clique': {
        const who = playerOf(game, bindings[e.playerBind]);
        if (!who) break;
        const hand = who.deck.hand || [];
        const all = hand.map(k => nameOf(game, k)).join(', ') || 'no cards';
        const rows = hand.filter(k => !isType(definitionFor(game, k), 'Land')).map(k => opt(game, k, `${who.displayName}'s hand`));
        bindings[e.bind] = rows.length ? one('clique', you, `${who.displayName}'s hand: ${all}. You may choose a nonland card to put on the bottom (they draw a card).`, rows, { private: true, allowNone: true, noneLabel: 'None' }) : null;
        if (!rows.length) ask('b194B:clique-look', () => ({ ...head(you), kind: 'confirm', private: true, prompt: `${who.displayName}'s hand: ${all}. No nonland card to choose.`, yesLabel: 'OK', noLabel: 'Close' }));
        break;
      }
      case 'b194B-devour': {
        const picks = {};
        for (const q of apnap(game).filter(p => p.playerId !== you.playerId)) {
          const hand = q.deck.hand || [];
          picks[q.playerId] = exactly(`devour:${q.playerId}`, q, `${q.displayName}: choose a card to exile.`, hand, Math.min(1, hand.length), 'Your hand', { private: true })[0] || null;
        }
        bindings[e.bind] = picks;
        break;
      }
      case 'b194B-blessing': {
        const rows = [['artifacts', 'artifacts'], ['white', 'white'], ['blue', 'blue'], ['black', 'black'], ['red', 'red'], ['green', 'green']].map(([id, label]) => ({ id, label: `Protection from ${label}` }));
        bindings[e.pickBind] = one('blessing', you, 'Protection from what?', rows) || rows[0].id;
        break;
      }
      default:
        break;
    }
  }
}

/** What an Aura card returning to the battlefield could be attached to. */
function auraHosts(game, card, player) {
  const d = definitionFor(game, card), phrase = enchantTarget(d);
  if (!phrase || !enchantSupported(phrase) || /player|opponent|graveyard/.test(phrase)) return [];
  return candidatesFor(game, { kind: 'target', scope: `target ${phrase}` }, player);
}

function hourglassCards(game, me) {
  return (me.deck.graveyard || []).filter(c => !c.token && c.fromBattlefieldTurn === game.turnNumber && ['Artifact', 'Creature', 'Enchantment', 'Land'].some(t => isType(definitionFor(game, c), t)));
}

export function applyB194B(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...extra, onEvent: emit });
  const sacrifice = id => { const h = onField(game, id); if (!h) return false; const who = playerOf(game, h.card.controllerId || h.player.playerId); notes.push(`${who?.displayName || 'A player'} sacrifices ${nameOf(game, h.card)}.`); move(id, 'graveyard', { moveReason: 'sacrifice' }); return true; };
  switch (effect.kind) {
    case 'b194B-encore': {
      const ids = playersOf(game).flatMap(p => (p.deck.graveyard || []).filter(c => !c.token && c.fromBattlefieldTurn === game.turnNumber && isType(definitionFor(game, c), 'Creature'))).map(c => c.instanceId);
      for (const id of ids) { const h = locateCardInGame(game, id); if (!h || h.zone !== 'graveyard') continue; notes.push(`${nameOf(game, h.card)} returns to the battlefield.`); move(id, 'battlefield', { controllerId }); }
      if (!ids.length) notes.push('No creature card went to a graveyard from the battlefield this turn.');
      return;
    }
    case 'b194B-hourglass': {
      const hosts = bindings[effect.bind] || {};
      // Fixed before any of them moves: they all return together.
      const cards = hourglassCards(game, me);
      const there = byId(playersOf(game).flatMap(p => p.deck.battlefield || []));
      for (const card of cards) {
        const d = definitionFor(game, card);
        const aura = /\bAura\b/.test(d?.typeLine || '');
        const host = aura ? hosts[card.instanceId] : null;
        if (aura && !(host && there.has(host) && onField(game, host))) { notes.push(`${nameOf(game, card)} has nothing to be attached to and stays in the graveyard.`); continue; }
        notes.push(`${nameOf(game, card)} returns to the battlefield tapped.`);
        move(card.instanceId, 'battlefield', { controllerId, tapped: true });
        if (aura) { const h = onField(game, card.instanceId); if (h) h.card.attachedTo = host; }
      }
      if (!cards.length) notes.push('No card went to your graveyard from the battlefield this turn.');
      return;
    }
    case 'b194B-half-discard': {
      const who = playerOf(game, bindings[effect.playerBind]);
      const ids = [].concat(bindings[effect.bind] || []).filter(id => (who?.deck.hand || []).some(c => c.instanceId === id));
      if (ids.length) run([{ kind: 'discard', scope: 'you', amount: ids.length, bind: effect.playerBind, cardsBind: 'halfCardsB194B' }], { halfCardsB194B: ids });
      else notes.push('Nothing is discarded.');
      return;
    }
    case 'b194B-half-sacrifice': {
      const ids = [].concat(bindings[effect.bind] || []);
      let n = 0;
      for (const id of ids) if (sacrifice(id)) n++;
      if (!n) notes.push('Nothing is sacrificed.');
      return;
    }
    case 'b194B-abigale': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) return;
      run([{ kind: 'b101-temp', bind: effect.bind, fx: { kind: 'animate', loseAbilities: true, addTypes: [], subtypes: [], keywords: [], colors: null, expires: null }, note: 'loses all abilities' },
        { kind: 'counter', bind: effect.bind, counter: 'flying', amount: 1 },
        { kind: 'counter', bind: effect.bind, counter: 'first strike', amount: 1 },
        { kind: 'counter', bind: effect.bind, counter: 'lifelink', amount: 1 }]);
      return;
    }
    case 'b194B-pony': {
      const food = game.turnTally?.turn === game.turnNumber && (game.turnTally.entered || []).some(x => x.controllerId === controllerId && /\bFood\b/.test(x.typeLine));
      if (!food) return;
      for (const a of game.combatState?.attackers || []) { const h = onField(game, a.instanceId); if (h) h.card.tapped = false; }
      notes.push('A Food entered this turn: the attacking creatures untap.');
      run(effect.pump);
      return;
    }
    case 'b194B-uncounter': {
      const h = onField(game, bindings[effect.bind]), kind = bindings[effect.pickBind];
      if (!h || !kind || !(Number(h.card.counters?.[kind]) > 0)) { notes.push('No counter is removed.'); return; }
      h.card.counters[kind] = Number(h.card.counters[kind]) - 1;
      if (!h.card.counters[kind]) delete h.card.counters[kind];
      notes.push(`A ${kind} counter is removed from ${nameOf(game, h.card)}.`);
      return;
    }
    case 'b194B-warden': {
      const [id, kind] = String(bindings[effect.bind] || '').split('|');
      const h = onField(game, id);
      if (!h || !kind || !(Number(h.card.counters?.[kind]) > 0)) { notes.push('No counter is removed.'); return; }
      h.card.counters[kind] = Number(h.card.counters[kind]) - 1;
      if (!h.card.counters[kind]) delete h.card.counters[kind];
      notes.push(`A ${kind} counter is removed from ${nameOf(game, h.card)}.`);
      run(effect.then);
      return;
    }
    case 'b194B-spike': {
      const x = Number(bindings[effect.payBind] || 0);
      run([{ kind: 'player-counter', scope: 'you', counter: 'energy', amount: 2 }]);
      me.counters = { ...(me.counters || {}), energy: Math.max(0, Number(me.counters?.energy || 0) - x) };
      if (x) notes.push(`${me.displayName} pays ${x} energy.`);
      if (bindings.spikePaidB194B) return;
      run([effect.counter]);
      return;
    }
    case 'b194B-suppress': {
      const who = playerOf(game, bindings[effect.playerBind]);
      const ids = [].concat(bindings[effect.bind] || []).filter(id => permanents(who).some(c => c.instanceId === id)).slice(0, Number(me.counters?.energy || 0));
      if (!ids.length) return;
      me.counters.energy = Number(me.counters.energy) - ids.length;
      notes.push(`${me.displayName} pays ${ids.length} energy.`);
      for (const id of ids) run([{ kind: 'counter', bind: 'stunOneB194B', counter: 'stun', amount: 1 }], { stunOneB194B: id });
      return;
    }
    case 'b194B-each': {
      for (const id of [].concat(bindings[effect.bind] || [])) if (onField(game, id)) run(effect.each, { [effect.as]: id });
      return;
    }
    case 'b194B-clique': {
      const who = playerOf(game, bindings[effect.playerBind]), id = bindings[effect.bind];
      if (!who || !id || !(who.deck.hand || []).some(c => c.instanceId === id)) return;
      notes.push(`${who.displayName} reveals ${nameOf(game, locateCardInGame(game, id).card)} and puts it on the bottom of their library.`);
      move(id, 'library', { position: 'bottom' });
      run([{ kind: 'draw', scope: 'you', amount: 1 }], null, who.playerId);
      return;
    }
    case 'b194B-devour': {
      // "until this creature leaves the battlefield": if it has already left, nothing is exiled (610.3).
      const src = onField(game, bindings.sourceId);
      if (!src) return;
      for (const [pid, id] of Object.entries(bindings[effect.bind] || {})) {
        const p = playerOf(game, pid);
        if (!id || !(p?.deck.hand || []).some(c => c.instanceId === id)) continue;
        const name = nameOf(game, locateCardInGame(game, id).card);
        move(id, 'exile');
        const h = locateCardInGame(game, id);
        if (h) {
          // Body Thief: the controller plays from their own exile zone; the card stays its owner's and goes back to their hand.
          h.card.exiledBy = bindings.sourceId; h.card.ownerId = h.card.ownerId || p.playerId;
          // "You may play lands and cast spells from among cards exiled with this creature", mana of any color.
          h.card.playPermission = { playerId: controllerId, until: 'static', whileSourceId: bindings.sourceId, castOnly: false, free: false, anyMana: true };
          if (h.player.playerId !== controllerId) { const [card] = h.array.splice(h.index, 1); card.controllerId = controllerId; me.deck.exile.push(card); }
        }
        src.card.linkedExile = [...(src.card.linkedExile || []), id];
        src.card.untilLeavesExileHand = [...(src.card.untilLeavesExileHand || []), id];
        notes.push(`${p.displayName} exiles ${name}.`);
      }
      return;
    }
    case 'b194B-blessing': {
      const what = bindings[effect.pickBind];
      if (!what || !onField(game, bindings[effect.bind])) return;
      run([{ kind: 'grant-keyword', bind: effect.bind, keyword: `protection from ${what}`, enabled: true, expires: 'cleanup' }]);
      return;
    }
    case 'b194B-shil-blood': {
      const angel = /\bAngel\b/.test(String(bindings.sacrificedTypeLine || '')) || /\bChangeling\b/.test(String(bindings.sacrificedDefB181B?.oracleText || ''));
      const n = angel ? Math.max(0, Number(bindings.sacrificedToughness || 0)) : 1;
      if (n) run([{ ...effect.token, amount: n }]);
      return;
    }
    case 'b194B-shil-return': {
      const ids = (me.deck.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature')).map(c => c.instanceId);
      for (const id of ids) {
        move(id, 'battlefield', { controllerId });
        const h = onField(game, id);
        if (!h) continue;
        h.card.counters = { ...(h.card.counters || {}), finality: Number(h.card.counters?.finality || 0) + 1 };
        h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: ['Vampire'], keywords: [], colors: null, expires: null }];
        notes.push(`${nameOf(game, h.card)} returns with a finality counter. It is a Vampire too.`);
      }
      return;
    }
    case 'b194B-kain': {
      const card = onField(game, bindings.sourceId), them = playerOf(game, bindings.eventPlayer);
      if (!card || !them || them.eliminated) return;
      if ((card.card.controllerId || card.player.playerId) === them.playerId) return;
      changeControl(game, bindings.sourceId, them.playerId, { bindings });
      notes.push(`${them.displayName} gains control of ${nameOf(game, card.card)}.`);
      run(effect.then);
      return;
    }
    default:
      return;
  }
}
