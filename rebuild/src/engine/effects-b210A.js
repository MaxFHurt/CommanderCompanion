// Phase 14 batch 100, agent A: single cards from the last of the sixth pass (tests/node/b403.mjs).
// Benalish Missionary, Kill-Suit Cultist, Clockwork Beast, Clockwork Avian, Voodoo Doll, Veiled Serpent, Veiled Sentry,
// Vigorous Charge, Barrin's Spite, Retribution, Ydwen Efreet, Vicious Betrayal, Purgatory, Flaming Gambit, Psychic Theft,
// Scarwood Bandits, Farrel's Mantle, Sworn Defender, Splintering Wind, Song of Blood, Delif's Cube, Tidal Flats,
// Tourach's Chant, Thelon's Chant.
import { moveCard, locateCardInGame, definitionFor, applyEffects } from './effects.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from './combat.js';
import { queueTriggers } from './triggers.js';

const norm = t => String(t || '').replace(/[\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim();
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const ok = r => r && r.supported && !r.unsupported.length && r.effects.length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const living = game => (game.players || []).filter(p => !p.eliminated);
const inOrder = (game, first) => {
  const all = game.players || [], at = Math.max(0, all.findIndex(p => p.playerId === first));
  return all.map((_, i) => all[(at + i) % all.length]).filter(p => !p.eliminated);
};
const fieldHit = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const cardName = (game, c) => definitionFor(game, c)?.name || 'a card';
const types = (game, c) => String(definitionFor(game, c)?.typeLine || '').split(' // ')[0].split('\u2014')[0];
const isCreature = (game, c) => /\bCreature\b/.test(types(game, c));
const ctl = hit => hit.card.controllerId || hit.player?.playerId;
const one = v => [].concat(v || [])[0] || null;
const field = p => (p?.deck?.battlefield || []).filter(c => !c.phasedOut);

export const SERPENT_B210A = "This creature can't attack unless defending player controls an Island.";
const SPLINTER_TEXT = 'Flying\nCumulative upkeep {G}';

/** Whole-text readers, tried before the sentence-by-sentence compiler. */
export function wholeB210A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.replace(/\s*\([^()]*\)/g, '').toLowerCase().replace(/\.$/, '');
  const me = String(sourceName || '').split(' // ')[0].toLowerCase();
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const self = `(?:this spell|this creature|this aura|this artifact|this enchantment|${esc(me || 'this spell')})`;
  const rx = p => new RegExp(`^${p}$`);
  const c = t => compileFn(t, { sourceName });
  const is = (...names) => names.includes(String(sourceName || ''));
  const creatureTarget = (bind, label = 'target creature', extra = {}) => ({ kind: 'target', bind, scope: 'target creature', label, ...extra });
  let m;

  if (is('Benalish Missionary') && l === 'prevent all combat damage that would be dealt by target blocked creature this turn')
    return done([{ kind: 'prevent-combat', scope: 'by-card', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target blocked creature', label: 'target blocked creature' }]);

  if (is('Kill-Suit Cultist') && l === 'the next time damage would be dealt to target creature this turn, destroy that creature instead')
    return done([{ kind: 'b210A-doom', bind: 'target0', sourceName }], [creatureTarget('target0')]);

  if ((m = l.match(rx(`put up to x \\+1/\\+0 counters on this creature\\. this ability can't cause the total number of \\+1/\\+0 counters on this creature to be greater than (seven|four)(?:\\. activate only during your upkeep)?`))))
    return done([{ kind: 'b210A-clockwork', cap: m[1] === 'seven' ? 7 : 4, pickBind: 'numberB210A' }]);

  if (is('Voodoo Doll') && rx(`${self} deals damage equal to the number of pin counters on it to any target\\. x is the number of pin counters on ${self}`).test(l)) {
    const r = c('This artifact deals 1 damage to any target.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1) return null;
    return done([{ ...r.effects[0], amount: 'X' }], r.requirements);   // ops.js sets X to the pin counters before the cost is paid
  }
  if (is('Voodoo Doll') && rx(`(?:if ${self} is untapped, )?destroy ${self} and it deals damage to you equal to the number of pin counters on it`).test(l))
    return done([{ kind: 'b210A-voodoo', untappedOnly: /^if /.test(l) }]);

  if (is('Veiled Serpent') && l === `if this permanent is an enchantment, it becomes a 4/4 serpent creature with "${SERPENT_B210A.toLowerCase().replace(/\.$/, '')}."`)
    return done([{ kind: 'b210A-veiled', type: 'Serpent', power: 4, text: SERPENT_B210A }]);
  if (is('Veiled Sentry') && l === "if this permanent is an enchantment, it becomes an illusion creature with power and toughness each equal to that spell's mana value")
    return done([{ kind: 'b210A-veiled', type: 'Illusion', power: 'mana' }]);

  if (is('Vigorous Charge') && l === 'target creature gains trample until end of turn. whenever that creature deals combat damage this turn, you gain life equal to that damage') {   // castText keeps this sentence only when kicked
    const r = c('Target creature gains trample until end of turn.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'grant-keyword' || r.requirements.length !== 1) return null;
    return done([r.effects[0], { kind: 'b210A-charge', bind: r.effects[0].bind }], r.requirements);
  }

  if (is("Barrin's Spite", 'Retribution') && (l === "choose two target creatures controlled by the same player. their controller chooses and sacrifices one of them. return the other to its owner's hand"
    || l === 'choose two target creatures controlled by the same opponent. that player chooses and sacrifices one of those creatures. put a -1/-1 counter on the other')) {
    const spite = l.includes("owner's hand");
    return done([{ kind: 'b210A-spite', mode: spite ? 'bounce' : 'shrink', pickBind: 'keepB210A' }], [
      // Choosing the player is not targeting them; both creatures are targets of that player's.
      { kind: 'player', bind: 'player0', scope: spite ? 'player' : 'opponent', notTargeted: true, noAnnounceB210A: true, label: spite ? 'Whose two creatures?' : 'Which opponent\u2019s two creatures?' },
      { kind: 'target', bind: 'target0', scope: 'target creature that player controls', label: 'First creature' },
      { kind: 'target', bind: 'target1', scope: 'target creature that player controls', label: 'Second creature', excludeBind: 'target0' }]);
  }

  if (is('Ydwen Efreet') && l === "flip a coin. if you lose the flip, remove this creature from combat and it can't block this turn. creatures it was blocking that had become blocked by only this creature this combat become unblocked")
    return done([{ kind: 'flip-coin' }, { kind: 'b210A-efreet' }]);

  if (is('Vicious Betrayal') && l === 'target creature gets +2/+2 until end of turn for each creature sacrificed this way')
    return done([{ kind: 'b210A-betrayal', bind: 'target0' }], [creatureTarget('target0')]);

  // "Exile that card" of a creature that just died: the plain exile effect only reads permanents, so Purgatory's never ran.
  if (is('Purgatory') && l === 'exile that card')
    return done([{ kind: 'b210A-purgatory-exile' }]);

  if (is('Purgatory') && l === 'you may pay {4} and 2 life. if you do, return a card exiled with this enchantment to the battlefield') {
    const r = c('You may pay {4} and 2 life. If you do, draw a card.');
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'may-pay') return null;
    return done([r.effects[0], { kind: 'b210A-purgatory', pickBind: 'backB210A' }]);
  }

  if (is('Flaming Gambit') && rx(`${self} deals x damage to target player or planeswalker\\. that player or that planeswalker's controller may choose a creature they control and have ${self} deal that damage to it instead`).test(l)) {
    const r = c(`${sourceName} deals X damage to target player or planeswalker.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage') return null;
    return done([{ kind: 'b210A-gambit', bind: r.effects[0].bind, amount: 'X', sourceName, pickBind: 'dodgeB210A' }], r.requirements);
  }

  if (is('Psychic Theft') && l === "target player reveals their hand. you choose an instant or sorcery card from it and exile that card. you may cast that card for as long as it remains exiled. at the beginning of the next end step, if you haven't cast the card, return it to its owner's hand") {
    const d = c('At the beginning of the next end step, draw a card.');
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'delay') return null;
    return done([{ kind: 'b210A-theft', playerBind: 'player0', pickBind: 'stolenB210A', delay: d.effects[0] }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }]);
  }

  if (is('Scarwood Bandits') && l === 'unless an opponent pays {2}, gain control of target artifact for as long as this creature remains on the battlefield') {
    const r = c('Gain control of target artifact for as long as this creature remains on the battlefield.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b110-gain-control-while') return null;
    return done([{ kind: 'b210A-bandits', pickBind: 'paidB210A' }, r.effects[0]], r.requirements);
  }

  if (is("Farrel's Mantle") && l === 'its controller may have it deal damage equal to its power plus 2 to another target creature. if that player does, the attacking creature assigns no combat damage this turn')
    return done([{ kind: 'b210A-mantle', bind: 'target0', pickBind: 'mayB210A' }], [creatureTarget('target0', 'Another creature', { excludeBind: 'eventCard' })]);

  if (is('Sworn Defender') && l === "this creature's power becomes the toughness of target creature blocking or being blocked by this creature minus 1 until end of turn, and its toughness becomes 1 plus the power of that creature until end of turn")
    return done([{ kind: 'b210A-defender', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature blocking or blocked by it', label: 'A creature blocking it or blocked by it' }]);

  if (is('Splintering Wind') && l === 'this enchantment deals 1 damage to target creature. create a 1/1 green splinter creature token. it has flying and "cumulative upkeep {g}." when it leaves the battlefield, it deals 1 damage to you and each creature you control') {
    const a = c('This enchantment deals 1 damage to target creature.'), b = c('Create a 1/1 green Splinter creature token.');
    if (!ok(a) || !ok(b) || b.requirements.length || b.effects.length !== 1 || b.effects[0].kind !== 'create-token') return null;
    return done([...a.effects, { ...b.effects[0], keywords: ['Flying'], oracleText: SPLINTER_TEXT }, { kind: 'b210A-splinter' }], a.requirements);
  }

  if (is('Song of Blood') && l === 'mill four cards. whenever a creature attacks this turn, it gets +1/+0 until end of turn for each creature card put into your graveyard this way') {
    const r = c('Mill four cards.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'mill') return null;
    return done([{ kind: 'b210A-song', mill: r.effects[0] }]);
  }

  if (is("Delif's Cube") && l === 'this turn, when target creature you control attacks and isn\'t blocked, it assigns no combat damage this turn and you put a cube counter on this artifact')
    return done([{ kind: 'b210A-cube', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control' }]);

  if (is('Tidal Flats') && l === "for each attacking creature without flying, its controller may pay {1}. if that player doesn't, creatures you control blocking that creature gain first strike until end of turn")
    return done([{ kind: 'b210A-flats', pickBind: 'flatsB210A' }]);

  if (is("Tourach's Chant", "Thelon's Chant") && rx(`${self} deals 3 damage to that player unless (?:they put|the player puts) a -1/-1 counter on a creature they control`).test(l))
    return done([{ kind: 'b210A-chant', pickBind: 'chantB210A', sourceName }]);

  return null;
}

/** ops.js, as the ability or spell resolves: the choices made then, each by the player the card names. */
export function gatherB210A(game, top, you, bindings, ask, pay = {}) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b210A-') && x.pickBind)) {
    const source = top.name || top.sourceName || e.sourceName || 'Card';
    const opt = (c, sub = '') => ({ id: c.instanceId, label: cardName(game, c), sub, instanceId: c.instanceId, definitionId: c.definitionId });
    const head = who => ({ playerId: who.playerId, cancellable: false, source, title: `${source} — ${who.displayName}` });
    const pick = (key, who, prompt, options, extra = {}) => ask(`b210A:${key}`, () => ({ ...head(who), kind: 'choose-one', prompt, options, ...extra }));
    const yesNo = (key, who, prompt, yes) => pick(key, who, prompt, [{ id: 'yes', label: yes }, { id: 'no', label: 'No' }]) === 'yes';
    const payIf = (key, who, cost, prompt) => {
      const plan = pay.planMana?.(who, cost);
      if (!plan?.ok || !yesNo(key, who, prompt, `Pay ${cost}`)) return false;
      pay.pay(who, plan, `${who.displayName} pays ${cost} (${source}).`);
      return true;
    };
    switch (e.kind) {
      case 'b210A-clockwork': {
        const h = fieldHit(game, bindings.sourceId);
        const max = h ? Math.max(0, Math.min(Number(bindings.X || 0), e.cap - Number(h.card.counters?.['+1/+0'] || 0))) : 0;
        bindings[e.pickBind] = max > 0 ? Number(ask('b210A:number', () => ({ ...head(you), kind: 'number', prompt: 'How many +1/+0 counters do you put on it?', min: 0, max }))) : 0;
        break;
      }
      case 'b210A-spite': {
        const rows = ['target0', 'target1'].map(k => fieldHit(game, one(bindings[k]))).filter(h => h && isCreature(game, h.card) && ctl(h) === bindings.player0);
        const them = playerOf(game, bindings.player0);
        bindings[e.pickBind] = !them || !rows.length ? null : rows.length === 1 ? rows[0].card.instanceId : pick('spite', them, 'Choose the creature you sacrifice.', rows.map(h => opt(h.card)));
        break;
      }
      case 'b210A-purgatory': {
        // Only asked once the {4} and 2 life could be paid (may-pay decides whether this effect runs at all).
        const src = locateCardInGame(game, bindings.sourceId)?.card;
        const rows = (src?.linkedExile || []).map(id => locateCardInGame(game, id)).filter(h => h && h.zone === 'exile' && h.card.exiledBy === bindings.sourceId);
        bindings[e.pickBind] = !rows.length ? null : rows.length === 1 ? rows[0].card.instanceId : pick('purgatory', you, 'Which exiled card returns to the battlefield?', rows.map(h => opt(h.card)));
        break;
      }
      case 'b210A-gambit': {
        const t = one(bindings[e.bind]);
        const who = playerOf(game, t) || (fieldHit(game, t) ? playerOf(game, ctl(fieldHit(game, t))) : null);
        if (!who) break;
        const mine = field(who).filter(c => isCreature(game, c));
        bindings[e.pickBind] = mine.length ? pick('gambit', who, `Have one of your creatures take the ${Number(bindings.X || 0)} damage instead?`, mine.map(c => opt(c)), { allowNone: true, noneLabel: 'No' }) : null;
        break;
      }
      case 'b210A-theft': {
        const them = playerOf(game, bindings[e.playerBind]);
        const rows = (them?.deck?.hand || []).filter(c => /\b(?:Instant|Sorcery)\b/.test(types(game, c)));
        bindings[e.pickBind] = rows.length ? pick('theft', you, `Choose an instant or sorcery card from ${them.displayName}'s hand.`, rows.map(c => opt(c)), { private: true }) : null;
        break;
      }
      case 'b210A-bandits': {
        let paid = false;
        if (one(bindings.target0) && fieldHit(game, one(bindings.target0)))
          for (const p of inOrder(game, game.activePlayerId || you.playerId)) {
            if (p.playerId === you.playerId) continue;
            if (payIf(`bandits:${p.playerId}`, p, '{2}', `Pay {2} to stop ${you.displayName} gaining control of that artifact?`)) { paid = true; break; }
          }
        bindings[e.pickBind] = paid;
        break;
      }
      case 'b210A-mantle': {
        const h = fieldHit(game, one(bindings.eventCard));
        const who = h ? playerOf(game, ctl(h)) : null;
        bindings[e.pickBind] = !!(who && fieldHit(game, one(bindings[e.bind]))) && yesNo('mantle', who, `Have ${cardName(game, h.card)} deal damage equal to its power plus 2 instead of its combat damage?`, 'Yes');
        break;
      }
      case 'b210A-flats': {
        const paid = [];
        for (const a of attackersWithoutFlying(game)) {
          const h = fieldHit(game, a.instanceId), who = playerOf(game, ctl(h));
          if (who && payIf(`flats:${a.instanceId}`, who, '{1}', `Pay {1} for ${cardName(game, h.card)}? Otherwise creatures blocking it gain first strike.`)) paid.push(a.instanceId);
        }
        bindings[e.pickBind] = paid;
        break;
      }
      case 'b210A-chant': {
        const who = playerOf(game, bindings.eventPlayer);
        const mine = field(who).filter(c => isCreature(game, c));
        bindings[e.pickBind] = who && mine.length ? pick('chant', who, 'Put a -1/-1 counter on one of your creatures? Otherwise you take 3 damage.', mine.map(c => opt(c)), { allowNone: true, noneLabel: 'Take 3 damage' }) : null;
        break;
      }
    }
  }
}

function attackersWithoutFlying(game) {
  return (game.combatState?.attackers || []).filter(a => { const h = fieldHit(game, a.instanceId); return h && !cardHasKeyword(h.card, definitionFor(game, h.card), 'Flying', game); });
}
const blockRows = game => Object.values(game.combatState?.blocks || {}).flatMap(b => b?.assignments || []);

export function applyB210A(game, controllerId, effect, bindings, notes, emit, run) {
  const me = playerOf(game, controllerId);
  const src = () => fieldHit(game, bindings.sourceId);
  switch (effect.kind) {
    case 'b210A-doom': {
      const h = fieldHit(game, one(bindings[effect.bind]));
      if (!h) return;
      game.doomShieldsB210A = [...(game.doomShieldsB210A || []).filter(x => x.turn === game.turnNumber), { targetId: h.card.instanceId, turn: game.turnNumber, controllerId, sourceId: bindings.sourceId || null }];
      notes.push(`The next time damage would be dealt to ${cardName(game, h.card)} this turn, it is destroyed instead.`);
      return;
    }
    case 'b210A-clockwork': {
      const h = src();
      if (!h) return;
      const have = Number(h.card.counters?.['+1/+0'] || 0);
      const n = Math.max(0, Math.min(Number(bindings[effect.pickBind] ?? bindings.X ?? 0), Number(bindings.X || 0), effect.cap - have));
      if (n > 0) run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+0', amount: n }]);
      return;
    }
    case 'b210A-voodoo': {
      const h = src();
      if (effect.untappedOnly && (!h || h.card.tapped)) return;   // the "if" is checked again as it resolves
      const n = Number(h ? h.card.counters?.pin || 0 : bindings.eventCounters?.pin || 0);
      if (h) run([{ kind: 'destroy', bind: 'sourceId' }]);
      if (n > 0) run([{ kind: 'damage', amount: n, targetId: controllerId, sourceName: 'Voodoo Doll' }]);
      return;
    }
    case 'b210A-veiled': {
      const h = src();
      if (!h || isCreature(game, h.card) || !/\bEnchantment\b/.test(types(game, h.card))) return;
      const n = effect.power === 'mana' ? Number(bindings.eventManaValue || 0) : effect.power;
      run([{ kind: 'animate', power: String(n), toughness: String(n), addTypes: ['Creature'], subtypes: [effect.type], keywords: [], colors: null, expires: null, bind: 'sourceId' }]);
      if (effect.text) {
        h.card.temporaryGrants = [...(h.card.temporaryGrants || []), { text: effect.text, until: 'permanent' }];
        h.card.grantedText = [...(h.card.grantedText || []), effect.text];
      }
      return;
    }
    case 'b210A-charge': {
      const id = one(bindings[effect.bind]);
      if (!fieldHit(game, id)) return;
      run([{ kind: 'b128C-watch', ev: 'b210A-combat-damage', repeat: true, bind: effect.bind, effects: [{ kind: 'life', scope: 'you', amount: { kind: 'binding', bind: 'eventAmount' } }] }]);
      return;
    }
    case 'b210A-song': {
      const top = (me?.deck?.remainingLibrary || []).slice(0, 4).map(c => c.instanceId);
      run([effect.mill]);
      const n = top.filter(id => { const h = locateCardInGame(game, id); return h?.zone === 'graveyard' && isCreature(game, h.card); }).length;   // "put into your graveyard this way"
      if (n > 0) run([{ kind: 'b128C-watch', ev: 'b210A-any-attack', repeat: true, effects: [{ kind: 'pump', bind: 'eventCard', power: n, toughness: 0, expires: 'cleanup' }] }]);
      else notes.push('No creature card was milled: attacking creatures get nothing.');
      return;
    }
    case 'b210A-cube': {
      const h = fieldHit(game, one(bindings[effect.bind]));
      if (!h) return;
      run([{ kind: 'b128C-watch', ev: 'b210A-unblocked', repeat: false, bind: effect.bind, effects: [{ kind: 'b210A-cube-fire' }] }]);
      return;
    }
    case 'b210A-cube-fire': {
      const h = fieldHit(game, bindings.eventCard);
      if (h) { h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'no-combat-damage', expires: 'cleanup' }]; notes.push(`${cardName(game, h.card)} assigns no combat damage this turn.`); }
      if (src()) run([{ kind: 'counter', bind: 'sourceId', counter: 'cube', amount: 1 }]);
      return;
    }
    case 'b210A-spite': {
      const rows = ['target0', 'target1'].map(k => fieldHit(game, one(bindings[k]))).filter(h => h && isCreature(game, h.card) && ctl(h) === bindings.player0);
      if (!rows.length) return;
      const chosen = rows.find(h => h.card.instanceId === bindings[effect.pickBind]) || rows[0];
      const other = rows.find(h => h !== chosen)?.card.instanceId;
      const sacName = cardName(game, chosen.card);
      moveCard(game, chosen.card.instanceId, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      notes.push(`${sacName} is sacrificed.`);
      if (other && fieldHit(game, other)) {
        bindings.otherB210A = other;
        run([effect.mode === 'bounce' ? { kind: 'bounce', bind: 'otherB210A' } : { kind: 'counter', bind: 'otherB210A', counter: '-1/-1', amount: 1 }]);
      }
      return;
    }
    case 'b210A-efreet': {
      if (bindings.coinWon !== false) return;
      const id = bindings.sourceId;
      const h = src();
      if (!h) return;
      const rows = blockRows(game);
      const blocked = rows.filter(r => r.blockerId === id).map(r => r.attackerId);
      for (const b of Object.values(game.combatState?.blocks || {})) if (b?.assignments) b.assignments = b.assignments.filter(r => r.blockerId !== id);
      for (const a of game.combatState?.attackers || []) if (blocked.includes(a.instanceId) && !blockRows(game).some(r => r.attackerId === a.instanceId)) a.blocked = false;
      delete h.card.blocking;
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-block', expires: 'cleanup' }];
      notes.push(`${cardName(game, h.card)} is removed from combat and can't block this turn.`);
      return;
    }
    case 'b210A-betrayal': {
      const n = Number(bindings.sacCountB210A || 0);
      if (n > 0 && fieldHit(game, one(bindings[effect.bind]))) run([{ kind: 'pump', bind: effect.bind, power: 2 * n, toughness: 2 * n, expires: 'cleanup' }]);
      return;
    }
    case 'b210A-purgatory-exile': {
      const h = bindings.thatCard ? locateCardInGame(game, bindings.thatCard) : null;
      if (h?.zone === 'graveyard') moveCard(game, h.card.instanceId, 'exile', { onEvent: emit });
      return;
    }
    case 'b210A-purgatory': {
      const id = bindings[effect.pickBind];
      const h = id ? locateCardInGame(game, id) : null;
      if (!h || h.zone !== 'exile' || h.card.exiledBy !== bindings.sourceId) { notes.push('There is no exiled card to return.'); return; }
      moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
      return;
    }
    case 'b210A-gambit': {
      const t = one(bindings[effect.bind]);
      const who = playerOf(game, t) ? t : fieldHit(game, t) ? ctl(fieldHit(game, t)) : null;
      if (!who) return;
      const d = one(bindings[effect.pickBind]), dh = fieldHit(game, d);
      const to = dh && isCreature(game, dh.card) && ctl(dh) === who ? d : t;
      const n = Number(bindings.X || 0);
      if (n > 0) run([{ kind: 'damage', amount: n, targetId: to, sourceName: effect.sourceName }]);
      return;
    }
    case 'b210A-theft': {
      const id = bindings[effect.pickBind] ? one(bindings[effect.pickBind]) : null;
      const h = id ? locateCardInGame(game, id) : null;
      if (!h || h.zone !== 'hand' || h.player?.playerId !== bindings[effect.playerBind]) { notes.push('No card is exiled.'); return; }
      const card = h.card, name = cardName(game, card);
      moveCard(game, card.instanceId, 'exile', { onEvent: emit });
      if (card.zone !== 'exile') return;
      // It waits in your exile so you can cast it (its owner is unchanged: it goes back to them).
      { const owner = (game.players || []).find(p => (p.deck.exile || []).includes(card)); if (owner && owner.playerId !== controllerId) { owner.deck.exile.splice(owner.deck.exile.indexOf(card), 1); me.deck.exile.push(card); } }
      card.playPermission = { playerId: controllerId, until: 'exiled', castOnly: true, free: false, grantedTurn: game.turnNumber };
      const stamp = `${game.turnNumber}:${card.instanceId}:${Math.random()}`;
      card.theftB210A = stamp;
      run([{ ...effect.delay, effects: [{ kind: 'b210A-theft-back', cardId: card.instanceId, stamp }] }]);
      notes.push(`${name} is exiled. You may cast it for as long as it stays exiled.`);
      return;
    }
    case 'b210A-theft-back': {
      const h = locateCardInGame(game, effect.cardId);
      if (!h || h.zone !== 'exile' || h.card.theftB210A !== effect.stamp) return;   // it was cast
      delete h.card.playPermission; delete h.card.theftB210A;
      moveCard(game, effect.cardId, 'hand', { onEvent: emit });
      notes.push('The card returns to its owner\u2019s hand.');
      return;
    }
    case 'b210A-bandits': {
      // Followed by the control change: an opponent who paid stops it.
      if (bindings[effect.pickBind]) { bindings.skipEffects = 1; notes.push('An opponent paid {2}: control does not change.'); }
      return;
    }
    case 'b210A-mantle': {
      const host = fieldHit(game, one(bindings.eventCard)), t = fieldHit(game, one(bindings[effect.bind]));
      if (!bindings[effect.pickBind] || !host || !t || t.card.instanceId === host.card.instanceId) return;
      const n = Math.max(0, effectivePower(host.card, definitionFor(game, host.card), game) + 2);
      host.card.temporaryEffects = [...(host.card.temporaryEffects || []), { kind: 'no-combat-damage', expires: 'cleanup' }];
      if (n > 0) {
        const own = bindings.sourceId;
        run([{ kind: 'damage', amount: n, targetId: t.card.instanceId, sourceName: cardName(game, host.card) }], { sourceId: host.card.instanceId });
        bindings.sourceId = own;
      }
      return;
    }
    case 'b210A-defender': {
      const h = src(), t = fieldHit(game, one(bindings[effect.bind]));
      if (!h || !t) return;
      const d = definitionFor(game, t.card);
      const power = effectiveToughness(t.card, d, game) - 1, toughness = 1 + effectivePower(t.card, d, game);
      run([{ kind: 'animate', power: String(power), toughness: String(toughness), addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup', bind: 'sourceId' }]);
      return;
    }
    case 'b210A-splinter': {
      const id = [...(bindings.lastCreated || [])];
      for (const tokenId of id) game.delayedTriggers = [...(game.delayedTriggers || []), {
        id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId,
        when: { event: 'b192A-left', afterTurn: Number(game.turnNumber || 0) - 1, b128C: { ev: 'b192A-left', cardId: tokenId, untilTurn: 1e9 } },
        effects: [{ kind: 'b210A-splinter-left', cardId: tokenId }], requirements: [], sourceId: bindings.sourceId || null,
        sourceDefinitionId: locateCardInGame(game, bindings.sourceId)?.card?.definitionId || null, sourceName: 'Splintering Wind'
      }];
      return;
    }
    case 'b210A-splinter-left': {
      // "It" (the Splinter, as it last was) deals the damage.
      const own = bindings.sourceId;
      const creatures = field(me).filter(c => isCreature(game, c)).map(c => c.instanceId);
      run([{ kind: 'damage', amount: 1, targetId: controllerId, sourceName: 'Splinter' }, ...creatures.map(id => ({ kind: 'damage', amount: 1, targetId: id, sourceName: 'Splinter' }))], { sourceId: effect.cardId });
      bindings.sourceId = own;
      return;
    }
    case 'b210A-flats': {
      const paid = new Set(bindings[effect.pickBind] || []);
      const open = new Set(attackersWithoutFlying(game).map(a => a.instanceId).filter(id => !paid.has(id)));
      for (const r of blockRows(game)) {
        const h = fieldHit(game, r.blockerId);
        if (h && open.has(r.attackerId) && ctl(h) === controllerId) h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'keyword', keyword: 'first strike', enabled: true, expires: 'cleanup' }];
      }
      return;
    }
    case 'b210A-chant': {
      const who = playerOf(game, bindings.eventPlayer);
      if (!who) return;
      const h = fieldHit(game, one(bindings[effect.pickBind]));
      if (h && ctl(h) === who.playerId && isCreature(game, h.card)) {
        bindings.chantCardB210A = h.card.instanceId;
        run([{ kind: 'counter', bind: 'chantCardB210A', counter: '-1/-1', amount: 1 }]);
        return;
      }
      run([{ kind: 'damage', amount: 3, targetId: who.playerId, sourceName: effect.sourceName }]);
      return;
    }
  }
}

/** effects.js / combat.js, before damage is dealt to a permanent: Kill-Suit Cultist. True: it was destroyed instead. */
export function doomedB210A(game, targetId, amount) {
  const list = game.doomShieldsB210A;
  if (!list?.length || !(Number(amount) > 0)) return false;
  const i = list.findIndex(x => x.targetId === targetId && x.turn === game.turnNumber);
  if (i < 0 || !fieldHit(game, targetId)) return false;
  const [shield] = list.splice(i, 1);
  applyEffects(game, shield.controllerId, [{ kind: 'destroy', bind: 'doomB210A' }], { sourceId: shield.sourceId, doomB210A: targetId, onEvent: e => queueTriggers(game, e) });
  return true;
}

/** rules.js validateAttack: Veiled Serpent's "can't attack unless defending player controls an Island". */
export function attackBlockB210A(game, instance, defender) {
  if (!instance?.grantedText?.includes(SERPENT_B210A) || !defender) return null;
  return field(defender).some(c => /\bIsland\b/.test(String(definitionFor(game, c)?.typeLine || ''))) ? null : 'This creature can\u2019t attack unless the defending player controls an Island.';
}

/** effects-b128C.js fits(): the watchers made here. */
export function fitsB210A(w, ev) {
  if (w.ev === 'b210A-combat-damage') return /^combat-damage-(?:creature|player)$/.test(ev?.type || '') && ev.sourceId === w.cardId && Number(ev.amount || 0) > 0;
  if (w.ev === 'b210A-any-attack') return ev?.type === 'attacks';
  if (w.ev === 'b210A-unblocked') return ev?.type === 'unblocked' && ev.sourceId === w.cardId;
  return undefined;
}
