// Phase 14 batch 92 (agent C: second look at popular by-hand cards). All code here; other files have only hook lines.
//  - Hakbal of the Surging Soul: each Merfolk explores; a land onto the battlefield or else a card.
//  - Depthshaker Titan: noncreature artifacts become 3/3 creatures and are sacrificed at the next end step.
//  - Fractured Identity, Witch's Mark, Flood of Tears, Polymorphist's Jest, Unctus, Grand Metatect.
//  - Tevesh Szat (+1 and −10), Aminatou, the Fateshifter (−6), Realmbreaker (mill and take a land), Calix (copy an enchantment).
//  - Norn's Decree, Nelly Borca, Avatar Roku, Portent, Bandit's Talent.
import { definitionFor, locateCardInGame, moveCard, changeControl } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").trim();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const alive = game => (game.players || []).filter(p => !p.eliminated && !p.lost);
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const nameOf = (game, c) => definitionFor(game, c)?.name || 'The card';
const typeLine = (game, c) => String(definitionFor(game, c)?.typeLine || '');
const types = (game, c) => typeLine(game, c).split('\u2014')[0];
const isType = (game, c, t) => new RegExp(`\\b${t}\\b`).test(types(game, c));
const hasSub = (game, c, t) => new RegExp(`\\b${t}\\b`).test(typeLine(game, c).split('\u2014')[1] || '') || /\bChangeling\b/.test(String(definitionFor(game, c)?.oracleText || ''));
const ctrlOf = (p, c) => c.controllerId || p.playerId;
const fieldOf = game => (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut).map(c => ({ c, ctrl: ctrlOf(p, c) })));
const mine = (game, id) => fieldOf(game).filter(x => x.ctrl === id).map(x => x.c);
const row = (game, c, sub = '') => ({ id: c.instanceId, label: nameOf(game, c), sub: sub || typeLine(game, c), instanceId: c.instanceId, definitionId: c.definitionId });
const isCommander = (game, c) => !c.token && (game.players || []).some(p => (p.commanders || []).some(k => k.cardId === c.definitionId && (c.ownerId || p.playerId) === p.playerId));

/** Whole-text reader: a compiled result or null. Every wording belongs to the named card only. */
export function wholeB202C(text, compileFn, sourceName = 'This card') {
  const l = norm(text).replace(/\.$/, '').toLowerCase();
  if (!compileFn || !l) return null;
  const is = n => String(sourceName || '') === n;
  const c = t => compileFn(t, { sourceName });

  if (is('Hakbal of the Surging Soul')) {
    if (l === 'each merfolk creature you control explores') return done([{ kind: 'b202C-hakbal-explore' }]);
    if (/^(you may )?put a land card from your hand onto the battlefield\. if you don't, draw a card$/.test(l)) return done([{ kind: 'b202C-hakbal-land' }]);
  }
  if (is('Depthshaker Titan') && l === 'any number of target noncreature artifacts you control become 3/3 artifact creatures. sacrifice them at the beginning of the next end step')
    return done([{ kind: 'b202C-depthshaker', bind: 'multi0' }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target noncreature artifact you control', min: 0, max: 99, label: 'Choose any number of noncreature artifacts you control' }]);

  if (is('Fractured Identity') && l === "exile target nonland permanent. each player other than its controller creates a token that's a copy of it")
    return done([{ kind: 'b202C-fractured', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target nonland permanent', label: 'target nonland permanent' }]);

  if (is("Witch's Mark") && l === 'you may discard a card. if you do, draw two cards. create a wicked role token attached to up to one target creature you control') {
    const r = c('You may discard a card. If you do, draw two cards.');
    if (!ok(r) || r.requirements.some(q => String(q.bind).startsWith('target'))) return null;
    return done([...r.effects, { kind: 'b116B-role', role: 'wicked', hostBind: 'target0' }], [...r.requirements, { kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'up to one target creature you control', optional: true }]);
  }

  if (is('Flood of Tears') && l === "return all nonland permanents to their owners' hands. if you return four or more nontoken permanents you control this way, you may put a permanent card from your hand onto the battlefield") {
    const r = c("Return all nonland permanents to their owners' hands.");
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'zone-each' || r.requirements.length) return null;
    return done([{ kind: 'b202C-flood', bounce: r.effects[0] }]);
  }

  if (is("Polymorphist's Jest") && l === 'until end of turn, each creature target player controls loses all abilities and becomes a blue frog with base power and toughness 1/1') {
    const r = c('Until end of turn, target creature loses all abilities and becomes a blue Frog with base power and toughness 1/1.');
    if (!ok(r) || r.requirements.length !== 1) return null;
    const from = r.requirements[0].bind;
    const each = JSON.parse(JSON.stringify(r.effects).split(`"${from}"`).join('"__each"'));
    return done([{ kind: 'b202C-jest', bind: 'player0', effects: each }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' }]);
  }

  if (is('Unctus, Grand Metatect') && /^until end of turn, target creature you control becomes a blue artifact in addition to its other colors and types(\. activate only as a sorcery)?$/.test(l))
    return done([{ kind: 'b202C-unctus', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control' }]);

  if (is('Tevesh Szat, Doom of Fools')) {
    if (l === 'you may sacrifice another creature or planeswalker. if you do, draw two cards, then draw another card if the sacrificed permanent was a commander')
      return done([{ kind: 'b202C-szat-sacrifice', pick: 'szatB202C' }]);
    if (l === 'gain control of all commanders. put all commanders from the command zone onto the battlefield under your control')
      return done([{ kind: 'b202C-szat-commanders' }]);
  }

  if (is('Aminatou, the Fateshifter') && l === 'choose left or right. each player gains control of all nonland permanents other than aminatou controlled by the next player in the chosen direction')
    return done([{ kind: 'b202C-aminatou', pick: 'dirB202C' }]);

  if (is('Realmbreaker, the Invasion Tree') && l === 'target opponent mills three cards. put a land card from their graveyard onto the battlefield tapped under your control. it gains "if this land would leave the battlefield, exile it instead of putting it anywhere else."')
    return done([{ kind: 'mill', scope: 'you', amount: 3, bind: 'player0' }, { kind: 'b202C-realm', bind: 'player0', pick: 'landB202C' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }]);

  if (is('Calix, Guided by Fate') && /^(you may )?create a token that's a copy of a nonlegendary enchantment you control$/.test(l))
    return done([{ kind: 'b202C-calix', pick: 'calixB202C' }]);

  if (is("Norn's Decree")) {
    if (l === 'that opponent gets a poison counter') return done([{ kind: 'b202C-decree-poison' }]);
    if (/^(if one or more players being attacked are poisoned, )?the attacking player draws a card$/.test(l)) return done([{ kind: 'b202C-decree-draw', ifPoisoned: l.startsWith('if ') }]);
  }
  if (is('Nelly Borca, Impulsive Accuser')) {
    if (l === 'suspect target creature. then goad all suspected creatures') {
      const r = c('Suspect target creature.');
      if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'suspect') return null;
      return done([r.effects[0], { kind: 'b202C-goad-suspected' }], r.requirements);
    }
    if (l === 'you and the controller of those creatures each draw a card') return done([{ kind: 'b202C-nelly-draw' }]);
  }
  if (is('Avatar Roku, Firebender') && l === "add six {r}. until end of combat, you don't lose this mana as steps end")
    return done([{ kind: 'b192C-firebend', amount: 6 }]);

  if (is('Portent') && /^look at the top three cards of target player's library, then put them back in any order\. you may have that player shuffle\. draw a card at the beginning of the next turn's upkeep$/.test(l)) {
    const a = c("Look at the top three cards of target player's library, then put them back in any order."), d = c("Draw a card at the beginning of the next turn's upkeep.");
    if (!ok(a) || !ok(d) || a.effects.length !== 1 || a.effects[0].kind !== 'dig' || d.effects[0].kind !== 'delay') return null;
    return done([a.effects[0], { kind: 'b202C-may-shuffle', bind: a.effects[0].playerBind }, ...d.effects], a.requirements);
  }

  if (is("Bandit's Talent") && l === 'each opponent discards two cards unless they discard a nonland card')
    return done([{ kind: 'b202C-bandit' }]);
  return null;
}

/** ops.js, as the spell or ability resolves: choices made during resolution. */
export function gatherB202C(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b202C-'))) {
    const source = top.name || top.sourceName || 'Card';
    const one = (key, title, prompt, options, extra = {}) => ask(`b202C:${key}`, () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-one', source, title, prompt, options, ...extra }));
    const none = { allowNone: true, noneLabel: 'None' };
    if (e.kind === 'b202C-hakbal-explore') {
      // each explore reveals the top card as the ones before it left the library
      const lib = you.deck.remainingLibrary || [];
      const merfolk = mine(game, you.playerId).filter(x => isType(game, x, 'Creature') && hasSub(game, x, 'Merfolk'));
      let i = 0;
      bindings.merfolkB202C = merfolk.map(x => x.instanceId);
      bindings.binB202C = merfolk.map((m, n) => {
        const card = lib[i];
        if (!card) return false;
        if (isType(game, card, 'Land')) { i++; return false; }
        const bin = one(`explore${n}`, `${nameOf(game, m)} explores`, `You reveal ${nameOf(game, card)}. ${nameOf(game, m)} gets a +1/+1 counter. Keep the card on top of your library or put it into your graveyard?`,
          [{ id: 'keep', label: 'Keep it on top' }, { id: 'bin', label: 'Put it into your graveyard' }]) === 'bin';
        if (bin) i++;
        return bin;
      });
    } else if (e.kind === 'b202C-hakbal-land') {
      const rows = (you.deck.hand || []).filter(x => isType(game, x, 'Land')).map(x => row(game, x));
      bindings.handB202C = rows.length ? one('land', source, 'Put a land card from your hand onto the battlefield? If you don\u2019t, draw a card.', rows, { ...none, noneLabel: 'Draw a card', private: true }) : null;
    } else if (e.kind === 'b202C-flood') {
      const out = mine(game, you.playerId).filter(x => !x.token && !isType(game, x, 'Land'));
      if (out.length < 4) continue;
      const coming = fieldOf(game).map(x => x.c).filter(x => !x.token && !isType(game, x, 'Land') && (x.ownerId || x.controllerId) === you.playerId);
      const rows = [...(you.deck.hand || []), ...coming].filter(x => !/\b(Instant|Sorcery)\b/.test(types(game, x))).map(x => row(game, x));
      bindings.floodB202C = one('flood', source, 'You may put a permanent card from your hand (after the return) onto the battlefield.', rows, { ...none, private: true });
    } else if (e.kind === 'b202C-szat-sacrifice') {
      const rows = mine(game, you.playerId).filter(x => x.instanceId !== bindings.sourceId && (isType(game, x, 'Creature') || isType(game, x, 'Planeswalker'))).map(x => row(game, x, isCommander(game, x) ? 'Commander' : ''));
      bindings[e.pick] = rows.length ? one('szat', source, 'You may sacrifice another creature or planeswalker.', rows, none) : null;
    } else if (e.kind === 'b202C-aminatou') {
      bindings[e.pick] = one('dir', source, 'Choose left or right. Left is the player who takes the next turn.', [{ id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }]);
    } else if (e.kind === 'b202C-realm') {
      const them = playerOf(game, bindings[e.bind]);
      if (!them) continue;
      // the three cards it is about to mill count too
      const rows = [...(them.deck.graveyard || []), ...(them.deck.remainingLibrary || []).slice(0, 3)].filter(x => isType(game, x, 'Land')).map(x => row(game, x));
      bindings[e.pick] = rows.length ? one('realm', source, `Put a land card from ${them.displayName}'s graveyard (after the mill) onto the battlefield tapped under your control.`, rows) : null;
    } else if (e.kind === 'b202C-may-shuffle') {
      const them = playerOf(game, bindings[e.bind]);
      if (them) bindings.shuffleB202C = one('shuffle', source, `Have ${them.playerId === you.playerId ? 'your' : `${them.displayName}\u2019s`} library shuffled?`, [{ id: 'no', label: 'Don\u2019t shuffle' }, { id: 'yes', label: 'Shuffle' }]) === 'yes';
    } else if (e.kind === 'b202C-bandit') {
      // each opponent chooses: one nonland card, or two cards
      for (const p of alive(game).filter(x => x.playerId !== you.playerId)) {
        const hand = p.deck.hand || [];
        if (!hand.length) continue;
        const theirs = (key, spec) => ask(`b202C:bandit:${key}:${p.playerId}`, () => ({ playerId: p.playerId, cancellable: false, private: true, source, title: source, ...spec }));
        const nonland = hand.filter(x => !isType(game, x, 'Land'));
        const n = Math.min(2, hand.length);
        const how = nonland.length ? theirs('how', { kind: 'choose-one', prompt: `${p.displayName}: discard a nonland card, or ${n === 1 ? 'a card' : 'two cards'}?`, options: [{ id: 'one', label: 'One nonland card' }, { id: 'two', label: n === 1 ? 'Your card' : 'Two cards' }] }) : 'two';
        const ids = how === 'one'
          ? [theirs('one', { kind: 'choose-one', prompt: `${p.displayName}: choose a nonland card to discard.`, options: nonland.map(x => row(game, x)) })]
          : [].concat(theirs('two', { kind: 'choose-many', prompt: `${p.displayName}: choose ${n} card${n === 1 ? '' : 's'} to discard.`, options: hand.map(x => row(game, x)), min: n, max: n }) || []);
        bindings[`banditB202C:${p.playerId}`] = ids.filter(Boolean);
      }
    } else if (e.kind === 'b202C-calix') {
      const rows = mine(game, you.playerId).filter(x => isType(game, x, 'Enchantment') && !/\bLegendary\b/.test(types(game, x))).map(x => row(game, x));
      bindings[e.pick] = rows.length ? one('calix', source, 'You may create a token that\u2019s a copy of a nonlegendary enchantment you control.', rows, none) : null;
    }
  }
}

export function applyB202C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  const me = playerOf(game, controllerId);
  const move = (id, to, opts = {}) => moveCard(game, id, to, { ...opts, onEvent: emit });
  const draw = (who, n) => run([{ kind: 'draw', scope: 'you', amount: n }], who);
  const sacrifice = (id, who) => {
    const h = onField(game, id);
    if (!h || ctrlOf(h.player, h.card) !== who) return false;
    const n = nameOf(game, h.card);
    move(id, 'graveyard', { moveReason: 'sacrifice' });
    notes.push(`${playerOf(game, who)?.displayName} sacrifices ${n}.`);
    return true;
  };

  if (k === 'b202C-hakbal-explore') {
    (bindings.merfolkB202C || []).forEach((id, i) => {
      if (!onField(game, id)) return;
      bindings.exploreIdB202C = id; bindings[`binB202C${i}`] = !!bindings.binB202C?.[i];
      run([{ kind: 'explore', bind: 'exploreIdB202C', choiceBind: `binB202C${i}` }]);
    });
  } else if (k === 'b202C-hakbal-land') {
    const id = bindings.handB202C;
    if (id && (me.deck.hand || []).some(x => x.instanceId === id)) run([{ kind: 'hand-to-battlefield-any', bind: 'handB202C', tapped: false, optionalTarget: true }]);
    else draw(controllerId, 1);
  } else if (k === 'b202C-depthshaker') {
    const ids = [].concat(bindings[effect.bind] || []).filter(id => onField(game, id));
    for (const id of ids) {
      bindings.animateB202C = id;
      run([{ kind: 'animate', bind: 'animateB202C', power: '3', toughness: '3', addTypes: ['Artifact', 'Creature'], subtypes: [], keywords: [], colors: null, expires: null }]);
    }
    if (ids.length) {
      const src = locateCardInGame(game, bindings.sourceId)?.card;
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:b202C:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, when: { event: 'end-step', whose: 'any', afterTurn: game.turnNumber - 1 }, effects: [{ kind: 'b202C-sacrifice', ids }], requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: src?.definitionId || null, sourceName: (src && nameOf(game, src)) || 'Depthshaker Titan' }];
    }
  } else if (k === 'b202C-sacrifice') {
    for (const id of effect.ids || []) sacrifice(id, controllerId);
  } else if (k === 'b202C-fractured') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) { notes.push('The target is no longer on the battlefield.'); return; }
    const owner = ctrlOf(h.player, h.card), id = h.card.instanceId;
    const others = alive(game).filter(p => p.playerId !== owner);
    const copy = () => { for (const p of others) { bindings.copyB202C = id; run([{ kind: 'copy-token', bind: 'copyB202C', anyZone: true }], p.playerId); } };
    if (h.card.token) { copy(); move(id, 'exile'); }   // a token ceases to exist in exile: copy it first
    else { move(id, 'exile'); copy(); }
  } else if (k === 'b202C-flood') {
    const before = mine(game, controllerId).filter(x => !x.token && !isType(game, x, 'Land')).map(x => x.instanceId);
    run([effect.bounce]);
    const returned = before.filter(id => !onField(game, id)).length;
    const id = bindings.floodB202C;
    if (returned >= 4 && id && (me.deck.hand || []).some(x => x.instanceId === id)) run([{ kind: 'hand-to-battlefield-any', bind: 'floodB202C', tapped: false, optionalTarget: true }]);
  } else if (k === 'b202C-jest') {
    for (const c of mine(game, bindings[effect.bind]).filter(x => isType(game, x, 'Creature'))) { bindings.__each = c.instanceId; run(effect.effects); }
    delete bindings.__each;
  } else if (k === 'b202C-unctus') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) { notes.push('The target is no longer on the battlefield.'); return; }
    const colors = [...new Set([...(definitionFor(game, h.card)?.colors || []), 'U'])];
    run([{ kind: 'animate', bind: effect.bind, power: null, toughness: null, addTypes: ['Artifact'], subtypes: [], keywords: [], colors, expires: 'cleanup', typeOnly: true }]);
  } else if (k === 'b202C-szat-sacrifice') {
    const id = bindings[effect.pick], h = onField(game, id);
    if (!h || id === bindings.sourceId) return;
    const commander = isCommander(game, h.card);
    if (sacrifice(id, controllerId)) draw(controllerId, commander ? 3 : 2);
  } else if (k === 'b202C-szat-commanders') {
    for (const x of fieldOf(game).filter(x => x.ctrl !== controllerId && isCommander(game, x.c))) changeControl(game, x.c.instanceId, controllerId, { bindings });
    for (const p of game.players) for (const card of [...(p.deck.commandZone || [])]) {
      if (!isCommander(game, card)) continue;
      move(card.instanceId, 'battlefield', { controllerId });
      notes.push(`${nameOf(game, card)} is put onto the battlefield under ${me.displayName}'s control.`);
    }
  } else if (k === 'b202C-aminatou') {
    const seats = alive(game), step = bindings[effect.pick] === 'right' ? -1 : 1;
    const before = fieldOf(game).filter(x => x.c.instanceId !== bindings.sourceId && !isType(game, x.c, 'Land'));
    seats.forEach((p, i) => {
      const from = seats[(i + step + seats.length) % seats.length];
      if (from.playerId === p.playerId) return;
      for (const x of before.filter(x => x.ctrl === from.playerId)) changeControl(game, x.c.instanceId, p.playerId, { bindings });
    });
  } else if (k === 'b202C-realm') {
    const them = playerOf(game, bindings[effect.bind]), id = bindings[effect.pick];
    if (!them || !id || !(them.deck.graveyard || []).some(x => x.instanceId === id)) { notes.push('No land card is put onto the battlefield.'); return; }
    move(id, 'battlefield', { controllerId, tapped: true });
    const h = onField(game, id);
    if (h) h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'exile-if-leaves' }];
    notes.push(`${me.displayName} puts ${h ? nameOf(game, h.card) : 'a land'} onto the battlefield.`);
  } else if (k === 'b202C-calix') {
    const id = bindings[effect.pick];
    if (!onField(game, id)) return;
    run([{ kind: 'copy-token', bind: effect.pick }]);
  } else if (k === 'b202C-goad-suspected') {
    for (const x of fieldOf(game).filter(x => x.c.suspected && isType(game, x.c, 'Creature'))) { bindings.goadB202C = x.c.instanceId; run([{ kind: 'goad', bind: 'goadB202C' }]); }
  } else if (k === 'b202C-nelly-draw') {
    draw(controllerId, 1);
    if (playerOf(game, bindings.eventController) && bindings.eventController !== controllerId) draw(bindings.eventController, 1);
  } else if (k === 'b202C-may-shuffle') {
    if (bindings.shuffleB202C && playerOf(game, bindings[effect.bind])) run([{ kind: 'shuffle' }], bindings[effect.bind]);
  } else if (k === 'b202C-bandit') {
    for (const p of alive(game).filter(x => x.playerId !== controllerId)) {
      const ids = (bindings[`banditB202C:${p.playerId}`] || []).filter(id => (p.deck.hand || []).some(x => x.instanceId === id));
      if (!ids.length) continue;
      bindings.discardB202C = ids;
      run([{ kind: 'discard', scope: 'you', amount: ids.length, cardsBind: 'discardB202C' }], p.playerId);
    }
  } else if (k === 'b202C-decree-poison') {
    const id = bindings.eventController;
    if (playerOf(game, id)) run([{ kind: 'player-counter', counter: 'poison', amount: 1, scope: 'you' }], id);
  } else if (k === 'b202C-decree-draw') {
    // "if one or more players being attacked are poisoned" (checked as it resolves)
    const attacked = (game.combatState?.attackers || []).map(a => playerOf(game, a.defenderId)).filter(Boolean);
    if (effect.ifPoisoned && !attacked.some(p => Number(p.poison || p.counters?.poison || 0) > 0)) { notes.push('No player being attacked is poisoned.'); return; }
    const attacking = game.activePlayerId;
    if (attacking) draw(attacking, 1);
  }
}
