// Phase 14 batch 91 (agent A). All code here; other files have only hook lines.
//  - Aisling Leprechaun: the other creature in the block becomes green.
//  - Nimbus Champion: the target returns only if its power is at most the number of Warriors you control.
//  - Hidden Stag: playing a land turns the Elk creature back into an enchantment.
//  - Avizoa: +2/+2 and you skip your next untap step.
//  - Ogre Geargrabber: borrow an Equipment, attach it, unattach when control is lost.
//  - Runed Arch: X target creatures with power 2 or less can't be blocked.
//  - Wellgabber Apothecary, Hazduhr the Abbot, Temper, Sewers of Estark: damage shields.
//  - Flash Conscription: the granted lifelink-like trigger when {W} was spent.
//  - Taste of Paradise: "pay {1}{G} any number of times" (casting.js charges it like multikicker).
//  - Lost Order of Jarkeld: 1 plus the creatures of the chosen opponent.
//  - Sealed Fate: exile one of the top X of an opponent's library, the rest back in any order.
//  - Errant Minion, Preferred Selection, Wand of Ith: a payment chosen as the ability resolves.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").trim();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const esc = x => String(x || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const nameOf = (game, card) => definitionFor(game, card)?.name || 'Card';

/** casting.js: "As an additional cost to cast this spell, you may pay {1}{G} any number of times." */
export function anyTimesCostB201A(text) {
  const m = String(text || '').match(/(?:^|\n)\s*As an additional cost to cast this spell, you may pay ((?:\{[^}]+\})+) any number of times\./i);
  return m ? m[1] : null;
}

/** combat.js: "…power and toughness are each equal to 1 plus the number of creatures the chosen player controls." */
export const STATIC_B201A = /^[^\n.]*?'s power and toughness are each equal to 1 plus the number of creatures the chosen player controls\.$/i;
export function selfPtB201A(game, card, def) {
  if (!/(?:^|\n)[^\n.]*?'s power and toughness are each equal to 1 plus the number of creatures the chosen player controls\./i.test(String(def?.oracleText || ''))) return 0;
  const chosen = card?.chosenPlayerId;
  if (!chosen) return 0;
  return (game?.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut && (c.controllerId || p.playerId) === chosen))
    .filter(c => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])).length;
}

let hiddenDepth = 0;
/** Whole-text reader: a compiled result or null. */
export function wholeB201A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase().replace(/\.$/, '');
  const c = t => compileFn(t, { sourceName });
  const full = String(sourceName || '').split(' // ')[0].trim().toLowerCase();
  const SELF = `(?:this creature|this artifact|this enchantment|${[full, full.split(',')[0], full.split(' the ')[0]].filter(Boolean).map(esc).join('|') || 'this creature'})`;
  const rx = p => new RegExp(`^${p}$`);
  let m;

  // The Hidden enchantments: "it becomes a 3/2 … creature" is this permanent, not the land or spell that set the trigger off.
  if (!hiddenDepth && /^if this permanent is an enchantment, it becomes an? \d+\/\d+ /.test(l)) {
    hiddenDepth++;
    try {
      const r = c(s);
      if (!ok(r) || !r.effects.some(e => e.kind === 'animate' && e.bind === 'eventCard')) return null;
      return { ...r, effects: r.effects.map(e => (e.kind === 'animate' && e.bind === 'eventCard' ? { ...e, bind: 'sourceId' } : e)) };
    } finally { hiddenDepth--; }
  }

  if (l === 'that creature becomes green')   // the trigger's "that creature" is the other one in the block
    return done([{ kind: 'animate', bind: 'thatCard', power: null, toughness: null, addTypes: [], subtypes: [], keywords: [], colors: ['G'], expires: null, typeOnly: false, colorOnly: true }]);

  if ((m = l.match(/^(you may )?return target creature to its owner's hand if that creature's power is less than or equal to the number of warriors your team controls$/))) {
    const r = c(`${m[1] ? 'You may return' : 'Return'} target creature to its owner's hand.`);
    if (!ok(r) || !r.effects.some(e => e.kind === 'bounce')) return null;
    return done(r.effects.map(e => (e.kind === 'bounce' ? { kind: 'b201A-bounce-warriors', bind: e.bind } : e)), r.requirements);
  }

  if (rx(`if this permanent is a creature, it becomes an enchantment`).test(l)) {
    const r = c('If this permanent is an enchantment, it becomes a 3/2 Elk Beast creature.');
    const cond = r?.effects?.[0];
    if (!ok(r) || cond?.test !== 'b113-src-is') return null;
    return done([{ ...cond, alts: cond.alts.map(a => ({ ...a, has: ['creature'] })), skip: 1 }, { kind: 'b201A-unanimate' }]);
  }

  if (rx(`${SELF} gets \\+2/\\+2 until end of turn\\. you skip your next untap step(?:\\. activate only once each turn)?`).test(l)) {
    const a = c('This creature gets +2/+2 until end of turn.'), b = c('You skip your next untap step.');
    if (!ok(a) || !ok(b) || a.requirements.length || b.requirements.length) return null;
    return done([...a.effects, ...b.effects]);
  }

  if (rx(`gain control of target equipment an opponent controls until end of turn\\. attach it to ${SELF}\\. when you lose control of that equipment, unattach it`).test(l)) {
    const r = c('Gain control of target Equipment an opponent controls until end of turn.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'gain-control') return null;
    return done([r.effects[0], { kind: 'b201A-attach-borrowed', bind: r.effects[0].bind }], r.requirements);
  }

  if (l === "x target creatures with power 2 or less can't be blocked this turn") {
    const r = c("Up to two target creatures can't be blocked this turn.");
    const q = r?.requirements?.[0];
    if (!ok(r) || r.effects[0].kind !== 'b101-each-bound' || q?.kind !== 'multi-target') return null;
    return done(r.effects, [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 },
      { ...q, scope: 'target creature with power 2 or less', min: 'X', max: 'X', label: 'X target creatures with power 2 or less' }]);
  }

  if (l === 'prevent all damage that would be dealt to target tapped merfolk or kithkin creature this turn') {
    // requirements.js reads "tapped" from the words before the first "permanent" and the two creature types from "target A or B creature"
    const scope = 'target tapped permanent target merfolk or kithkin creature';
    return done([{ kind: 'prevent-damage', bind: 'target0', amount: 9999, expires: 'cleanup' }],
      [{ kind: 'target', bind: 'target0', scope, label: 'target tapped Merfolk or Kithkin creature' }]);
  }

  if (rx(`the next x damage that would be dealt this turn to target white creature you control is dealt to ${SELF} instead`).test(l)) {
    const t = c('Destroy target white creature you control.'), q = t?.requirements?.[0];
    if (!ok(t) || t.requirements.length !== 1 || q.kind !== 'target') return null;
    return done([{ kind: 'b179B-redirect', bind: q.bind, amount: 'X', to: 'source' }], [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }, q]);
  }

  if (l === 'prevent the next x damage that would be dealt to target creature this turn. for each 1 damage prevented this way, put a +1/+1 counter on that creature') {
    const r = c('Prevent the next X damage that would be dealt to target creature this turn.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'prevent-damage') return null;
    return done([{ kind: 'b201A-temper', bind: r.effects[0].bind }], r.requirements);
  }

  if (l === "choose target creature. if it's attacking, it can't be blocked this turn. if it's blocking, prevent all combat damage that would be dealt this combat by it and each creature it's blocking") {
    const r = c('Choose target creature.'), q = r?.requirements?.[0];
    if (!r?.supported || r.requirements.length !== 1 || q.kind !== 'target') return null;
    return done([{ kind: 'b201A-sewers', bind: q.bind }], [q]);
  }

  if (l === 'untap target creature and gain control of it until end of turn. that creature gains haste until end of turn. if {w} was spent to cast this spell, the creature gains "whenever this creature deals combat damage, you gain that much life" until end of turn') {
    const a = c('Untap target creature and gain control of it until end of turn. That creature gains haste until end of turn.');
    const b = c('Target creature gains "Whenever this creature deals combat damage, you gain that much life" until end of turn.');
    if (!ok(a) || !ok(b) || a.requirements.length !== 1 || b.effects.length !== 1 || b.effects[0].kind !== 'grant-text') return null;
    return done([...a.effects, { kind: 'condition', test: 'b49-color-spent', color: 'W', skip: 1 }, { ...b.effects[0], bind: a.requirements[0].bind }], a.requirements);
  }

  if ((m = l.match(/^(?:as an additional cost to cast this spell, you may pay \{1\}\{g\} any number of times\. )?you gain 3 life plus an additional 3 life for each additional \{1\}\{g\} you paid$/)))
    return done([{ kind: 'b201A-taste' }]);

  if (l === "look at the top x cards of target opponent's library. exile one of those cards and put the rest back on top of that player's library in any order") {
    const r = c("Look at the top X cards of target opponent's library.");
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'dig') return null;
    const patch = { picks: [{ min: 1, max: 1, filter: '', all: false, to: 'exile' }], rest: { to: 'top', order: 'any' } };
    return done([{ ...r.effects[0], ...patch }], r.requirements.map(q => (q.kind === 'dig' ? { ...q, ...patch, peek: false } : q)));
  }

  if (l === 'that player may pay any amount of mana. this aura deals 2 damage to that player. prevent x of that damage, where x is the amount of mana that player paid this way')
    return done([{ kind: 'b201A-errant' }]);

  if (l === "look at the top two cards of your library. you may sacrifice this enchantment and pay {2}{g}{g}. if you do, put one of those cards into your hand. if you don't, put one of those cards on the bottom of your library")
    return done([{ kind: 'b201A-selection' }]);

  if (l === "target player reveals a card at random from their hand. if it's a land card, that player discards it unless they pay 1 life. if it isn't a land card, the player discards it unless they pay life equal to its mana value"
    || l === "target player reveals a card at random from their hand. if it's a land card, that player discards it unless they pay 1 life. if it isn't a land card, the player discards it unless they pay life equal to its mana value. activate only during your turn")
    return done([{ kind: 'b201A-wand', playerBind: 'playerB201A' }], [{ kind: 'player', bind: 'playerB201A', scope: 'player', label: 'Target player' }]);

  return null;
}

// ---------------------------------------------------------------- choices made as it resolves (ops.js)

const hashOf = s => [...String(s)].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7);

export function gatherB201A(game, top, you, bindings, ask, util) {
  for (const e of top.effects || []) {
    if (typeof e?.kind !== 'string') continue;
    const source = top.name || top.sourceName || 'Card';
    const base = { cancellable: false, private: true, source, title: source };
    if (e.kind === 'b201A-errant') {
      const them = playerOf(game, bindings.eventPlayer);
      if (!them) continue;
      let max = 0;
      while (max < 2 && util.planMana(them, `{${max + 1}}`).ok) max++;
      const n = max ? Math.max(0, Math.min(max, Number(ask('b201A:errant', () => ({ ...base, playerId: them.playerId, kind: 'number', title: `${source} — pay mana`, prompt: `${them.displayName}: pay how much mana? Each 1 paid prevents 1 of the 2 damage.`, min: 0, max }))) || 0)) : 0;
      bindings.paidB201A = n;
      if (n) util.pay(them, util.planMana(them, `{${n}}`), `${them.displayName} pays {${n}}.`);
    } else if (e.kind === 'b201A-selection') {
      const cards = (you.deck?.remainingLibrary || []).slice(0, 2);
      if (!cards.length) continue;
      const names = cards.map(c => nameOf(game, c)).join(' and ');
      const src = onField(game, bindings.sourceId);
      const mine = src && (src.card.controllerId || src.player.playerId) === you.playerId;
      const pay = !!mine && util.planMana(you, '{2}{G}{G}').ok && ask('b201A:pay', () => ({ ...base, playerId: you.playerId, kind: 'confirm', prompt: `The top of your library: ${names}. Sacrifice ${source} and pay {2}{G}{G} to put one into your hand? If not, one goes to the bottom.`, yesLabel: 'Sacrifice and pay', noLabel: 'No' })) === true;
      const pick = cards.length < 2 ? cards[0].instanceId : ask('b201A:card', () => ({ ...base, playerId: you.playerId, kind: 'choose-one', prompt: pay ? 'Choose the card to put into your hand.' : 'Choose the card to put on the bottom of your library.', options: cards.map(c => ({ id: c.instanceId, label: nameOf(game, c), sub: definitionFor(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId })) }));
      bindings.selectionB201A = { pay, pick };
      if (pay) util.pay(you, util.planMana(you, '{2}{G}{G}'), `${you.displayName} pays {2}{G}{G}.`);
    } else if (e.kind === 'b201A-wand') {
      const them = playerOf(game, bindings[e.playerBind]);
      const hand = them?.deck?.hand || [];
      if (!hand.length) continue;
      // "at random": fixed by this ability's own id, so the answer replays onto the same card
      const card = hand[hashOf(`${top.id}:${game.turnNumber}`) % hand.length], d = definitionFor(game, card);
      const cost = /\bLand\b/.test(String(d?.typeLine || '').split('—')[0]) ? 1 : Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0));
      const pay = cost === 0 || (Number(them.life || 0) >= cost && ask('b201A:wand', () => ({ ...base, private: false, playerId: them.playerId, kind: 'confirm', prompt: `${them.displayName} reveals ${d?.name || 'a card'}. Pay ${cost} life to keep it?`, yesLabel: `Pay ${cost} life`, noLabel: 'Discard it' })) === true);
      bindings.wandB201A = { id: card.instanceId, pay, cost };
    }
  }
}

// ---------------------------------------------------------------- apply

export function applyB201A(game, controllerId, effect, bindings, notes, applyFx, emit) {
  switch (effect.kind) {
    case 'b201A-bounce-warriors': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) { notes.push('The target is no longer on the battlefield.'); return true; }
      const me = playerOf(game, controllerId);
      const n = (me?.deck?.battlefield || []).filter(x => {
        const d = definitionFor(game, x), subs = [...String(d?.typeLine || '').split('—').slice(1).join(' ').split(/\s+/), ...(x.temporaryEffects || []).flatMap(t => (t?.kind === 'animate' && t.subtypes) || [])];
        return !x.phasedOut && (subs.includes('Warrior') || /(?:^|\n)\s*Changeling\b/.test(d?.oracleText || ''));
      }).length;
      if (effectivePower(h.card, definitionFor(game, h.card), game) > n) { notes.push(`${nameOf(game, h.card)} has too much power (you control ${n} Warrior${n === 1 ? '' : 's'}).`); return true; }
      applyFx([{ kind: 'bounce', bind: effect.bind }]);
      return true;
    }
    case 'b201A-taste':
      applyFx([{ kind: 'life', scope: 'you', amount: 3 + 3 * Math.max(0, Number(bindings.timesPaidB201A || 0)), deltaSign: 1 }]);
      return true;
    case 'b201A-unanimate': {
      const h = onField(game, bindings.sourceId);
      if (!h) return true;
      h.card.temporaryEffects = (h.card.temporaryEffects || []).filter(e => !(e?.kind === 'animate' && !e.expires));
      notes.push(`${nameOf(game, h.card)} becomes an enchantment again.`);
      return true;
    }
    case 'b201A-attach-borrowed': {
      const gear = onField(game, bindings[effect.bind]), me = onField(game, bindings.sourceId);
      if (!gear) return true;
      const control = [...(gear.card.temporaryEffects || [])].reverse().find(e => e?.kind === 'control');
      if (control) control.b201AUnattach = true;
      if (!me || !/\bCreature\b/.test(definitionFor(game, me.card)?.typeLine || '')) return true;
      gear.card.attachedTo = me.card.instanceId;
      notes.push(`${nameOf(game, gear.card)} is attached to ${nameOf(game, me.card)}.`);
      return true;
    }
    case 'b201A-temper': {
      const h = onField(game, bindings[effect.bind]);
      const amount = Math.max(0, Number(bindings.X || 0));
      if (!h || !amount) return true;
      (game.damagePrevention = game.damagePrevention || []).push({ targetId: h.card.instanceId, amount, expires: 'cleanup', countersB190A: '+1/+1' });
      notes.push(`The next ${amount} damage to ${nameOf(game, h.card)} is prevented and becomes +1/+1 counters.`);
      return true;
    }
    case 'b201A-sewers': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) return true;
      const id = h.card.instanceId, cs = game.combatState || {};
      if ((cs.attackers || []).some(a => a.instanceId === id)) {
        applyFx([{ kind: 'combat-restriction', bind: effect.bind, restriction: 'cant-be-blocked', expires: 'cleanup' }]);
        return true;
      }
      const blocked = Object.values(cs.blocks || {}).flatMap(b => b?.assignments || []).filter(x => x.blockerId === id).map(x => x.attackerId);
      if (!blocked.length) return true;
      cs.shieldB201A = cs.shieldB201A || `${game.turnNumber}:${id}`;   // "this combat": the mark goes with the combat
      for (const source of [id, ...blocked]) (game.damagePrevention = game.damagePrevention || []).push({ anyTarget: true, sourceId: source, amount: 99999, expires: 'cleanup', b127A: { combatOnly: true }, b201A: cs.shieldB201A });
      notes.push(`Combat damage from ${nameOf(game, h.card)} and what it blocks is prevented.`);
      return true;
    }
    case 'b201A-errant': {
      const them = playerOf(game, bindings.eventPlayer);
      if (!them) return true;
      const amount = Math.max(0, 2 - Number(bindings.paidB201A || 0));
      if (amount) applyFx([{ kind: 'damage', amount, targetId: them.playerId, sourceName: 'Errant Minion' }]);
      else notes.push('All of the damage is prevented.');
      return true;
    }
    case 'b201A-selection': {
      const choice = bindings.selectionB201A, me = playerOf(game, controllerId);
      if (!choice || !(me?.deck?.remainingLibrary || []).some(c => c.instanceId === choice.pick)) return true;
      if (choice.pay) {
        applyFx([{ kind: 'sacrifice', bind: 'sourceId' }]);
        moveCard(game, choice.pick, 'hand', { onEvent: emit });
        notes.push('One of the cards is put into your hand.');
      } else {
        moveCard(game, choice.pick, 'library', { position: 'bottom', onEvent: emit });
        notes.push('One of the cards is put on the bottom of your library.');
      }
      return true;
    }
    case 'b201A-wand': {
      const c = bindings.wandB201A, them = playerOf(game, bindings[effect.playerBind]);
      if (!c || !them || !them.deck.hand.some(x => x.instanceId === c.id)) { notes.push('There is no card to reveal.'); return true; }
      const card = them.deck.hand.find(x => x.instanceId === c.id);
      notes.push(`${them.displayName} reveals ${nameOf(game, card)}.`);
      if (c.pay) { if (c.cost) applyFx([{ kind: 'life', scope: 'you', amount: c.cost, deltaSign: -1 }], them.playerId); return true; }
      applyFx([{ kind: 'discard', scope: 'you', playerId: them.playerId, cardIds: [c.id], amount: 1 }]);
      return true;
    }
    default: return false;
  }
}
