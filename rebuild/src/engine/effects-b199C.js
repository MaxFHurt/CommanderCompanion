// Card rules batch 89 (agent C, fifth pass): by-hand cards from the popularity list. All code here; other files have only hook
// lines. Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability
// resolves (including other players' choices) are asked by gatherB199C (hooked in ops.js) and carried out by applyB199C.
//  Desolation Giant, Tourach's Canticle, Aether Rift, Vizkopa Confessor, Reptil, Stadium Vendors, Slow Motion, To the Slaughter,
//  Tariff, Lava Blister, Phyrexian Totem, Bargaining Table, Apathy, Specter of Mortality, Sarek, Worldpurge, Spin into Myth,
//  Harsh Justice, Magnetic Mountain, Tell Me What You See.
import { definitionFor, locateCardInGame, moveCard, conditionHolds } from './effects.js';
import { planMana, playerManaAvailability } from './rules.js';
import { shuffleLibrary } from './deck.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'").trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const inOrder = (game, firstId) => { const all = living(game); const at = Math.max(0, all.findIndex(x => x.playerId === firstId)); return [...all.slice(at), ...all.slice(0, at)]; };
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const head = d => String(d?.typeLine || '').split('//')[0].split('—')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const controlled = (game, pid) => (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut && (c.controllerId || p.playerId) === pid));
const mvOf = (game, c) => (c.faceDownKind ? 0 : Number(definitionFor(game, c)?.manaValue ?? definitionFor(game, c)?.cmc ?? 0));
const planFor = (game, p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: Math.max(0, Number(p.life || 0)) });
/** The creature an Aura is (or was last) attached to. */
const hostOf = (game, sourceId) => { const h = sourceId && locateCardInGame(game, sourceId); return h ? (h.card.attachedTo || h.card.lastKnown?.attachedTo || null) : null; };
const isBlue = (game, c) => (c.faceDownKind ? false : (definitionFor(game, c)?.colors || []).includes('U'));
// Subtypes that belong to another card type, so are not creature types on an artifact, enchantment or land creature.
const OTHER_SUBTYPES = new Set('Aura Background Saga Shrine Class Case Curse Role Room Cartouche Rune Shard Equipment Vehicle Food Clue Treasure Blood Gold Map Powerstone Contraption Fortification Attraction Spacecraft Plains Island Swamp Mountain Forest Desert Gate Lair Locus Mine Tower Urza\u2019s Cave Sphere Siege'.split(' '));
/** A changeling is every creature type. */
const isChangeling = d => /(?:^|\n)Changeling\b/.test(String(d?.oracleText || '')) || (d?.keywords || []).some(k => /^changeling$/i.test(k));
/** The creature types printed on (or given to) a creature; newer types (Borg, Vulcan …) are not in CREATURE_TYPES, so the type line is read. */
const creatureTypesOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014').slice(1).join(' ').replace(/Time Lord/g, 'Time-Lord').split(/\s+/).filter(t => t && !OTHER_SUBTYPES.has(t));
const creatureNow = (game, c) => isType(definitionFor(game, c), 'Creature');

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB199C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase(), me = String(sourceName || '').toLowerCase(), short = me.split(',')[0];
  const c = t => compileFn(t, { sourceName });
  const asked = (kind, extra = {}, reqs = []) => done([{ kind, bind: kind, ...extra }], reqs);
  const playerReq = (opponent = false) => ({ kind: 'player', bind: 'player0', scope: opponent ? 'opponent' : 'player', label: opponent ? 'target opponent' : 'target player' });
  let m;

  // Desolation Giant
  if (l === 'destroy all other creatures you control. if it was kicked, destroy all other creatures instead') {
    const yes = c('If it was kicked, destroy all other creatures.');
    if (!ok(yes) || yes.effects.length !== 2 || yes.effects[0].kind !== 'condition' || yes.effects[1].kind !== 'zone-each') return null;
    const [cond, all] = yes.effects;
    return done([cond, all, { ...cond, not: true }, { ...all, scope: 'you', filter: 'b120B:creatures' }]);
  }
  // Tourach's Canticle: the chosen card, then one at random from the same player.
  if (l === 'target opponent reveals their hand. you choose a card from it. that player discards that card, then discards a card at random') {
    const a = c('Target opponent reveals their hand. You choose a card from it. That player discards that card.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'hand-pick-move' ? done([a.effects[0], { kind: 'b101-discard-random', amount: 1, forPlayerBind: a.effects[0].playerBind }], a.requirements) : null;
  }
  if (l === 'discard a card at random. if you discard a creature card this way, return it from your graveyard to the battlefield unless any player pays 5 life') return asked('b199C-rift');
  if (l === 'pay any amount of life. target opponent reveals that many cards from their hand. you choose one of them and exile it') return asked('b199C-confessor', { playerBind: 'player0' }, [playerReq(true)]);
  // Reptil: a temporary change of creature types and base power and toughness.
  if ((m = s.match(/^(?:.{0,40} — \{\d+\}: )?until end of turn, (.+?) becomes a Dinosaur Hero with base power and toughness (\d+)\/(\d+) and gains (reach and vigilance|trample)$/i)) && [me, short].includes(m[1].toLowerCase())) {
    return done([{ kind: 'animate', power: m[2], toughness: m[3], addTypes: ['Creature'], subtypes: ['Dinosaur', 'Hero'], replaceSubtypes: true, keywords: m[4].toLowerCase().split(' and '), expires: 'cleanup', bind: 'sourceId' }]);
  }
  if (l === 'choose a player. that player adds two mana of any one color they choose') return asked('b199C-vendors');
  if (l === 'that player sacrifices that creature unless they pay {2}' && me === 'slow motion') return asked('b199C-slow', { cost: '{2}' });
  if ((m = l.match(/^target player sacrifices a creature or planeswalker of their choice\. delirium — if there are four or more card types among cards in your graveyard, instead that player sacrifices a creature and a planeswalker of their choice$/))) return asked('b199C-slaughter', { playerBind: 'player0' }, [playerReq()]);
  if (l === "each player sacrifices the creature they control with the greatest mana value unless they pay that creature's mana cost. if two or more creatures a player controls are tied for greatest, that player chooses one") return asked('b199C-tariff');
  if ((m = l.match(/^destroy target nonbasic land unless its controller has (.+?) deal (\d+) damage to them$/)) && m[1] === me) {
    const a = c('Destroy target nonbasic land.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'destroy' ? done([{ kind: 'b199C-blister', bind: 'b199C-blister', targetBind: a.effects[0].bind, amount: Number(m[2]), destroy: a.effects[0] }], a.requirements) : null;
  }
  if (l === "if it's a creature, sacrifice that many permanents") return asked('b199C-totem');
  if (l === "draw a card. x is the number of cards in an opponent's hand") { const a = c('Draw a card.'); return ok(a) ? done(a.effects, a.requirements) : null; }   // X is fixed as the cost is paid (ops.js)
  if (l === 'that player may discard a card at random. if the player does, untap that creature' && me === 'apathy') return asked('b199C-apathy');
  if (l === 'you may exile one or more creature cards from your graveyard. when you do, each other creature gets -x/-x until end of turn, where x is the number of cards exiled this way') return asked('b199C-specter');
  if (l === 'draw a card for every five creature types among non-borg creatures you control. if you draw three or more cards this way, put two +1/+1 counters on each creature you control') return done([{ kind: 'b199C-sarek' }]);
  if (l === "return all permanents to their owners' hands. each player chooses up to seven cards in their hand, then shuffles the rest into their library. each player loses all unspent mana") return asked('b199C-worldpurge');
  if (l === "put target creature on top of its owner's library, then fateseal 2") {
    const a = c("Put target creature on top of its owner's library.");
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'to-library' ? done([a.effects[0], { kind: 'b199C-fateseal', bind: 'b199C-fateseal', targetBind: a.effects[0].bind }], a.requirements) : null;
  }
  // Harsh Justice: its casting restriction (the first line) is enforced by effects-b191B.js.
  if (l.replace(/^cast this spell only during the declare attackers step and only if you've been attacked this step\. /, '') === 'this turn, whenever an attacking creature deals combat damage to you, it deals that much damage to its controller') {
    return done([{ kind: 'b128C-watch', ev: 'b199C-justice', repeat: true, effects: [{ kind: 'b199C-justice' }] }]);
  }
  if (l === 'that player may choose any number of tapped blue creatures they control and pay {4} for each creature chosen this way. if the player does, untap those creatures') return asked('b199C-mountain');
  if (l === "target opponent may have you draw a card. if they don't, they lose 4 life and you surveil 1") return asked('b199C-tell', { playerBind: 'player0' }, [playerReq(true)]);
  return null;
}

// ---------------------------------------------------------------------------------------------
/** ops.js: choices made as the spell or ability resolves (nothing changes until every question is answered). */
export function gatherB199C(game, top, you, bindings, ask, env) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b199C-') && x.bind)) {
    const source = top.name || top.sourceName || top.label || 'Card';
    const row = (c, sub) => { const d = definitionFor(game, c); return { id: c.instanceId, label: c.faceDownKind ? 'Face-down creature' : d?.name || 'Card', sub: sub || d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const q = (key, who, spec) => ask(`b199C:${key}`, () => ({ playerId: who.playerId, cancellable: false, private: true, source, title: source, ...spec }));
    const one = (key, who, prompt, options, extra = {}) => q(key, who, { kind: 'choose-one', prompt, options, ...extra });
    const many = (key, who, prompt, options, min, max) => [].concat(q(key, who, { kind: 'choose-many', prompt, options, min, max }) || []);
    const yes = (key, who, prompt) => !!q(key, who, { kind: 'confirm', prompt, yesLabel: 'Yes', noLabel: 'No' });
    const set = v => { bindings[e.bind] = v; };
    const k = e.kind, them = e.playerBind ? playerOf(game, bindings[e.playerBind]) : null;
    const hand = p => p.deck.hand || [];

    if (k === 'b199C-rift') {
      if (!hand(you).length) { set({ id: null }); continue; }
      // The random card is fixed once, so answering the questions below cannot reroll it.
      if (!hand(you).some(c => c.instanceId === top.b199CriftCard)) top.b199CriftCard = hand(you)[Math.floor(Math.random() * hand(you).length)].instanceId;
      const card = hand(you).find(c => c.instanceId === top.b199CriftCard);
      let payer = null;
      if (isType(definitionFor(game, card), 'Creature')) {
        for (const p of inOrder(game, game.activePlayerId)) {
          if (Number(p.life || 0) < 5) continue;
          if (one(`rift:${p.playerId}`, p, `${you.displayName} discards ${nameOf(game, card)} at random. Pay 5 life to keep it from returning to the battlefield?`, [{ id: 'pay', label: 'Pay 5 life' }, { id: 'no', label: 'Don’t pay' }], { private: false }) === 'pay') { payer = p.playerId; break; }
        }
      }
      set({ id: card.instanceId, payer });
    } else if (k === 'b199C-confessor') {
      const max = Math.max(0, Number(you.life || 0));
      const n = max > 0 ? Math.max(0, Math.min(max, Math.floor(Number(q('life', you, { kind: 'number', prompt: 'Pay how much life? The target opponent reveals that many cards and you exile one.', min: 0, max, private: false })) || 0))) : 0;
      let pick = null;
      if (n > 0 && them && hand(them).length) {
        const ids = n >= hand(them).length ? hand(them).map(c => c.instanceId) : many('reveal', them, `Choose ${n} card(s) to reveal.`, hand(them).map(c => row(c, 'Your hand')), n, n);
        const shown = hand(them).filter(c => ids.includes(c.instanceId));
        if (shown.length) pick = one('exile', you, 'Choose the card to exile.', shown.map(c => row(c, 'Revealed')));
      }
      set({ n, pick });
    } else if (k === 'b199C-vendors') {
      const pid = one('player', you, 'Choose a player: they add two mana of one color.', living(game).map(p => ({ id: p.playerId, label: p.displayName })), { private: false });
      const who = playerOf(game, pid);
      set(who ? { pid, color: one('color', who, 'Choose a color: you add two mana of it.', [['W', 'White'], ['U', 'Blue'], ['B', 'Black'], ['R', 'Red'], ['G', 'Green']].map(([id, label]) => ({ id, label })), { private: false }) } : null);
    } else if (k === 'b199C-slow') {
      const host = onField(game, hostOf(game, bindings.sourceId || top.sourceId));
      const who = host && playerOf(game, bindings.eventPlayer);
      if (!host || !who || (host.card.controllerId || host.player.playerId) !== who.playerId) { set(null); continue; }   // a player can only sacrifice their own
      const can = planFor(game, who, e.cost).ok;
      const pick = can ? one('slow', who, `Pay ${e.cost}, or sacrifice ${nameOf(game, host.card)}.`, [{ id: 'pay', label: `Pay ${e.cost}` }, { id: 'no', label: `Sacrifice ${nameOf(game, host.card)}` }], { private: false }) : 'no';
      if (pick === 'pay') env.pay(who, env.planMana(who, e.cost), `${who.displayName} pays ${e.cost}.`);
      set({ id: host.card.instanceId, paid: pick === 'pay' });
    } else if (k === 'b199C-slaughter') {
      if (!them) { set([]); continue; }
      const delirium = conditionHolds(game, you.playerId, { kind: 'condition', test: 'b110-gy-types', min: 4 }, bindings);
      const mine = controlled(game, them.playerId);
      const pickOf = (key, rows, what) => (rows.length === 1 ? rows[0].instanceId : rows.length ? one(key, them, `Choose ${what} to sacrifice.`, rows.map(c => row(c)), { private: false }) : null);
      if (!delirium) { set([pickOf('slaughter', mine.filter(c => creatureNow(game, c) || isType(definitionFor(game, c), 'Planeswalker')), 'a creature or planeswalker')].filter(Boolean)); continue; }
      const first = pickOf('slaughter:c', mine.filter(c => creatureNow(game, c)), 'a creature');
      const second = pickOf('slaughter:p', mine.filter(c => isType(definitionFor(game, c), 'Planeswalker') && c.instanceId !== first), 'a planeswalker');
      set([first, second].filter(Boolean));
    } else if (k === 'b199C-tariff') {
      const out = [], paying = [];
      for (const p of inOrder(game, game.activePlayerId)) {
        const rows = controlled(game, p.playerId).filter(c => creatureNow(game, c));
        if (!rows.length) continue;
        const best = Math.max(...rows.map(c => mvOf(game, c))), tied = rows.filter(c => mvOf(game, c) === best);
        const id = tied.length === 1 ? tied[0].instanceId : one(`tariff:${p.playerId}`, p, 'Choose your creature with the greatest mana value.', tied.map(c => row(c)), { private: false });
        const card = tied.find(c => c.instanceId === id);
        if (!card) continue;
        const d = definitionFor(game, card), cost = card.faceDownKind ? '' : String(d?.manaCost || '').split('//')[0].trim().replace(/\{X\}/g, '{0}');
        const can = !!cost && planFor(game, p, cost).ok;   // no mana cost = an unpayable cost
        const pay = can && one(`tariff:pay:${p.playerId}`, p, `Pay ${d.manaCost} to keep ${nameOf(game, card)}?`, [{ id: 'pay', label: `Pay ${d.manaCost}` }, { id: 'no', label: 'Sacrifice it' }], { private: false }) === 'pay';
        if (pay) paying.push({ p, cost, label: `${p.displayName} pays for ${nameOf(game, card)}.` }); else out.push(card.instanceId);
      }
      for (const x of paying) env.pay(x.p, env.planMana(x.p, x.cost), x.label);
      set(out);
    } else if (k === 'b199C-blister') {
      const h = onField(game, bindings[e.targetBind]);
      const who = h && playerOf(game, h.card.controllerId || h.player.playerId);
      set(who ? { take: yes('blister', who, `Have ${source} deal ${e.amount} damage to you, so ${nameOf(game, h.card)} isn’t destroyed?`), pid: who.playerId } : null);
    } else if (k === 'b199C-totem') {
      const sid = bindings.sourceId || top.sourceId, self = onField(game, sid);
      const creature = self ? creatureNow(game, self.card) : bindings.eventLast?.power !== undefined;
      const n = Math.max(0, Number(bindings.eventAmount || 0));
      const rows = controlled(game, you.playerId);
      set(!creature || !n ? [] : n >= rows.length ? rows.map(c => c.instanceId) : many('totem', you, `Choose ${n} permanent(s) to sacrifice.`, rows.map(c => row(c)), n, n));
    } else if (k === 'b199C-apathy') {
      const host = onField(game, hostOf(game, bindings.sourceId || top.sourceId));
      const who = playerOf(game, bindings.eventPlayer);
      set(host && who && hand(who).length && yes('apathy', who, `Discard a card at random to untap ${nameOf(game, host.card)}?`) ? { pid: who.playerId, id: host.card.instanceId } : null);
    } else if (k === 'b199C-specter') {
      const rows = (you.deck.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature'));
      set(rows.length ? many('specter', you, 'Exile any number of creature cards from your graveyard (each other creature gets -1/-1 for each).', rows.map(c => row(c, 'In your graveyard')), 0, rows.length) : []);
    } else if (k === 'b199C-worldpurge') {
      const out = {};
      for (const p of inOrder(game, game.activePlayerId)) {
        // What this player will hold once every permanent is back: their hand and the permanents (not tokens) they own.
        const coming = (game.players || []).flatMap(x => x.deck.battlefield || []).filter(c => !c.phasedOut && !c.token && c.ownerId === p.playerId);
        const rows = [...hand(p).filter(c => c.instanceId !== top.card?.instanceId).map(c => row(c, 'In your hand')), ...coming.map(c => row(c, 'Returns to your hand'))];
        out[p.playerId] = rows.length ? many(`purge:${p.playerId}`, p, 'Choose up to seven cards to keep in your hand; the rest are shuffled into your library.', rows, 0, Math.min(7, rows.length)) : [];
      }
      set(out);
    } else if (k === 'b199C-fateseal') {
      const target = onField(game, bindings[e.targetBind]);
      const opps = living(game).filter(p => p.playerId !== you.playerId);
      const pid = opps.length === 1 ? opps[0].playerId : one('opp', you, 'Fateseal 2: choose an opponent.', opps.map(p => ({ id: p.playerId, label: p.displayName })), { private: false });
      const who = playerOf(game, pid);
      if (!who) { set(null); continue; }
      // The creature is already on top of its owner's library when the cards are looked at.
      const lib = [...(target && !target.card.token && target.card.ownerId === who.playerId ? [target.card] : []), ...(who.deck.remainingLibrary || [])];
      const look = lib.slice(0, 2);
      const bottom = look.length ? many('bottom', you, `The top cards of ${who.displayName}'s library. Choose any to put on the bottom.`, look.map((c, i) => row(c, i ? 'Second card' : 'Top card')), 0, look.length) : [];
      const keep = look.filter(c => !bottom.includes(c.instanceId));
      const first = keep.length === 2 ? one('order', you, 'Which card goes on top?', keep.map(c => row(c))) : keep[0]?.instanceId || null;
      set({ pid, seen: look.map(c => c.instanceId), bottom, first });
    } else if (k === 'b199C-mountain') {
      const who = playerOf(game, bindings.eventPlayer);
      if (!who) { set([]); continue; }
      const rows = controlled(game, who.playerId).filter(c => c.tapped && creatureNow(game, c) && isBlue(game, c));
      let max = rows.length;
      while (max > 0 && !planFor(game, who, `{${max * 4}}`).ok) max--;
      const ids = max ? many('mountain', who, 'Pay {4} for each tapped blue creature you choose to untap.', rows.map(c => row(c)), 0, max) : [];
      if (ids.length) env.pay(who, env.planMana(who, `{${ids.length * 4}}`), `${who.displayName} pays {${ids.length * 4}}.`);
      set(ids);
    } else if (k === 'b199C-tell') {
      if (!them) { set(null); continue; }
      const draw = yes('tell', them, `Have ${you.displayName} draw a card? If you don’t, you lose 4 life and they surveil 1.`);
      const card = !draw && (you.deck.remainingLibrary || [])[0];
      const bin = card ? one('surveil', you, `Surveil 1: ${nameOf(game, card)} is on top of your library.`, [{ id: 'top', label: 'Keep it on top' }, { id: 'bin', label: 'Put it into your graveyard' }]) === 'bin' : false;
      set({ draw, surveil: card ? { top: bin ? [] : [card.instanceId], graveyard: bin ? [card.instanceId] : [] } : { top: [], graveyard: [] } });
    }
  }
}

// ---------------------------------------------------------------------------------------------
/** effects.js applyEffectsUnsafe. run(effects, extraBindings, asPlayerId) carries out ordinary effects. */
export function applyB199C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId), got = effect.bind ? bindings[effect.bind] : null;
  const move = (id, zone, opts = {}) => moveCard(game, id, zone, { onEvent: e => emit(e), ...opts });
  // A nested run that puts back any binding it had to change.
  const nested = (fx, extra = {}, who) => { const before = Object.fromEntries(Object.keys(extra).map(key => [key, bindings[key]])); run(fx, extra, who); Object.assign(bindings, before); };
  const sacrifice = id => {
    const h = onField(game, id);
    if (!h) return false;
    const n = nameOf(game, h.card), who = playerOf(game, h.card.controllerId || h.player.playerId);
    move(id, 'graveyard', { moveReason: 'sacrifice' });
    notes.push(`${who?.displayName || 'A player'} sacrifices ${n}.`);
    return true;
  };
  const inHand = (p, id) => (p?.deck.hand || []).some(c => c.instanceId === id);
  const discardRandom = who => nested([{ kind: 'b101-discard-random', amount: 1 }], {}, who);

  if (k === 'b199C-rift') {
    if (!got?.id || !inHand(me, got.id)) { notes.push('No card to discard.'); return true; }
    const n = nameOf(game, me.deck.hand.find(c => c.instanceId === got.id)), creature = isType(definitionFor(game, me.deck.hand.find(c => c.instanceId === got.id)), 'Creature');
    const def = definitionFor(game, me.deck.hand.find(c => c.instanceId === got.id)), defId = me.deck.hand.find(c => c.instanceId === got.id).definitionId;
    move(got.id, 'graveyard', { moveReason: 'discard' });
    emit({ type: 'discard', playerId: me.playerId, sourceId: got.id, definitionId: defId, typeLine: def?.typeLine || '' });
    notes.push(`${me.displayName} discards ${n} at random.`);
    const payer = playerOf(game, got.payer);
    if (creature && payer) { nested([{ kind: 'life', scope: 'you', amount: 5, deltaSign: -1 }], {}, payer.playerId); notes.push(`${payer.displayName} pays 5 life: ${n} stays in the graveyard.`); return true; }
    if (creature && locateCardInGame(game, got.id)?.zone === 'graveyard') { move(got.id, 'battlefield', { controllerId }); notes.push(`${n} returns to the battlefield.`); }
    return true;
  }
  if (k === 'b199C-confessor') {
    const n = Math.min(Number(got?.n || 0), Math.max(0, Number(me.life || 0)));
    if (n > 0) nested([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }]);
    const them = playerOf(game, bindings[effect.playerBind]);
    if (got?.pick && inHand(them, got.pick)) { const name = nameOf(game, them.deck.hand.find(c => c.instanceId === got.pick)); move(got.pick, 'exile'); notes.push(`${them.displayName} reveals ${n} card(s); ${name} is exiled.`); }
    return true;
  }
  if (k === 'b199C-vendors') { if (got?.color) nested([{ kind: 'add-mana', amount: 2, color: got.color }], {}, got.pid); return true; }
  if (k === 'b199C-slow') { if (got && !got.paid) sacrifice(got.id); return true; }
  if (k === 'b199C-slaughter' || k === 'b199C-tariff' || k === 'b199C-totem') { for (const id of got || []) sacrifice(id); return true; }
  if (k === 'b199C-blister') {
    if (!onField(game, bindings[effect.targetBind])) return true;
    if (got?.take) nested([{ kind: 'damage', amount: effect.amount, bind: '__b199Cv', sourceName: nameOf(game, (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId)?.card || locateCardInGame(game, bindings.sourceId)?.card) }], { __b199Cv: got.pid });
    else nested([effect.destroy]);
    return true;
  }
  if (k === 'b199C-apathy') {
    if (!got) return true;
    discardRandom(got.pid);
    if (onField(game, got.id)) nested([{ kind: 'untap', bind: '__b199Cu' }], { __b199Cu: got.id });
    return true;
  }
  if (k === 'b199C-specter') {
    let n = 0;
    for (const id of got || []) if (locateCardInGame(game, id)?.zone === 'graveyard') { move(id, 'exile'); n++; }
    notes.push(`${n} creature card(s) exiled.`);
    if (n) nested([{ kind: 'pump-each', scope: 'all', filter: 'creature', power: -n, toughness: -n, expires: 'cleanup', exceptSource: true }]);
    return true;
  }
  if (k === 'b199C-sarek') {
    const types = new Set();
    for (const c of controlled(game, controllerId)) {
      if (!creatureNow(game, c) || c.faceDownKind) continue;
      const d = definitionFor(game, c), own = creatureTypesOf(d);
      if (!isChangeling(d) && !own.includes('Borg')) own.forEach(t => types.add(t));   // a changeling is a Borg too
    }
    const n = Math.floor(types.size / 5);
    notes.push(`${types.size} creature type(s) among non-Borg creatures: draw ${n}.`);
    if (!n) return true;
    const have = (me.deck.remainingLibrary || []).length;
    nested([{ kind: 'draw', scope: 'you', amount: n }]);
    if (Math.min(n, have) >= 3) nested([{ kind: 'counter-each', scope: 'you', filter: 'creature', counter: '+1/+1', amount: 2 }]);
    return true;
  }
  if (k === 'b199C-worldpurge') {
    nested([{ kind: 'zone-each', scope: 'all', filter: 'permanent', to: 'hand', destroy: false }]);
    for (const p of living(game)) {
      const keep = new Set([].concat(got?.[p.playerId] || []));
      const rest = (p.deck.hand || []).filter(c => !keep.has(c.instanceId) && c.instanceId !== bindings.sourceId).map(c => c.instanceId);
      for (const id of rest) move(id, 'library');
      if (rest.length) shuffleLibrary(p.deck);
      notes.push(`${p.displayName} keeps ${(p.deck.hand || []).length} card(s) and shuffles ${rest.length} into their library.`);
      if (p.mana?.floating) {
        for (const c of Object.keys(p.mana.floating)) { p.mana.available[c] = Math.max(0, Number(p.mana.available?.[c] || 0) - Number(p.mana.floating[c] || 0)); p.mana.floating[c] = 0; }
        p.mana.tags = [];
      }
    }
    return true;
  }
  if (k === 'b199C-fateseal') {
    const who = got && playerOf(game, got.pid);
    if (!who) return true;
    const lib = who.deck.remainingLibrary, top = lib.slice(0, got.seen.length);
    if (top.map(c => c.instanceId).sort().join() !== [...got.seen].sort().join()) { notes.push('The top of that library changed: fateseal by hand.'); return true; }
    const bottom = top.filter(c => got.bottom.includes(c.instanceId)), keep = top.filter(c => !got.bottom.includes(c.instanceId));
    if (keep.length === 2 && keep[1].instanceId === got.first) keep.reverse();
    lib.splice(0, top.length, ...keep);
    lib.push(...bottom);
    notes.push(`Fateseal 2: ${bottom.length} card(s) of ${who.displayName} go to the bottom.`);
    return true;
  }
  if (k === 'b199C-justice') {
    const attacker = bindings.eventCard, hit = attacker && locateCardInGame(game, attacker);
    const pid = bindings.eventController || hit?.card.controllerId;
    const amount = Number(bindings.eventAmount || 0);
    if (pid && amount > 0) nested([{ kind: 'damage', amount, bind: '__b199Cj', sourceName: hit ? nameOf(game, hit.card) : 'The attacking creature' }], { __b199Cj: pid, sourceId: attacker });
    return true;
  }
  if (k === 'b199C-mountain') {
    for (const id of got || []) if (onField(game, id)) nested([{ kind: 'untap', bind: '__b199Cu' }], { __b199Cu: id });
    return true;
  }
  if (k === 'b199C-tell') {
    if (!got) return true;
    if (got.draw) nested([{ kind: 'draw', scope: 'you', amount: 1 }]);
    else {
      nested([{ kind: 'life', scope: 'you', amount: 4, deltaSign: -1 }], {}, bindings[effect.playerBind]);
      nested([{ kind: 'surveil', scope: 'you', amount: 1, bind: '__b199Cs' }], { __b199Cs: got.surveil });
    }
    return true;
  }
  return false;
}
