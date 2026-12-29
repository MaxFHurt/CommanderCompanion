// Card rules batch 75 (agent A, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line. Choices that depend on the game as
// the spell or ability resolves are custom requirement kinds (b185A-…), gathered just before it resolves.
//  - Hinder: counter, then the card goes to the top or bottom of its owner's library.
//  - Zaffai: 10 damage to an opponent chosen at random.        - Commander Mustard: Soldiers gain a quoted ability.
//  - Witch-king, Sky Scourge: exile cards equal to the attacking Wraiths' total power, play them this turn.
//  - Amareth: look at the top card; take it if it shares a card type.
//  - The Wondrous Wasp: loses all abilities while the Wasp remains.
//  - Oko, the Ringleader: becomes a copy (hexproof); -5 copies your other nonland permanents.
//  - Riddles in the Dark: two piles.                            - Ghastly Conscription: manifest a graveyard's creatures.
//  - Gluttonous Hellkite: each player sacrifices X; counters.   - Myojin of Grim Betrayal: this turn's graveyard creatures.
//  - Expedited Inheritance: the damaged creature's controller may exile cards to play.
//  - Whirlwind Technique: airbend up to two.                    - Plan for All Outcomes: the owner tucks a permanent.
//  - Princess Yue: returns as the land Moon.                    - Ashcloud Phoenix: returns face down.
//  - Phantom Steed: an attacking copy of the exiled card.
import { definitionFor, locateCardInGame, moveCard, copyableDef } from './effects.js';
import { manifestInto } from './effects-b142A.js';
import { shuffleLibrary } from './deck.js';
import { faceDownDefinition, FACE_DOWN_ID } from './face-down.js';
import { refreshManaSource } from './transactions.js';
import { effectivePower } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const subOf = d => String(d?.typeLine || '').split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const changeling = d => /\bChangeling\b/i.test(String(d?.oracleText || '')) || (d?.keywords || []).some(k => /^changeling$/i.test(k));
const hasSub = (d, t) => subOf(d).trim().split(/\s+/).some(w => w.toLowerCase() === t.toLowerCase()) || (isType(d, 'Creature') && changeling(d));
const CARD_TYPES = ['Artifact', 'Creature', 'Enchantment', 'Land', 'Planeswalker', 'Battle', 'Instant', 'Sorcery', 'Kindred'];
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const apnap = (game, id) => { const a = (game.players || []).filter(p => !p.eliminated), i = a.findIndex(p => p.playerId === id); return i < 0 ? a : [...a.slice(i), ...a.slice(0, i)]; };
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';

/** Is `words` how this card names itself ("Zaffai", "Oko", "this creature")? */
function selfNames(sourceName) {
  const full = String(sourceName || '').toLowerCase().split(' // ')[0], short = full.split(',')[0];
  const names = [full, short, short.replace(/^the /, ''), 'this creature', 'this permanent'];
  const w = short.split(' ');
  if (w.length > 1 && w[0] !== 'the') names.push(w[0]);
  return w2 => { const a = String(w2 || '').toLowerCase(); return names.includes(a) || a === 'self' || a === 'selfname'; };
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB185A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const self = selfNames(sourceName);
  const asked = (kind, extra = {}, more = []) => { const bind = `${kind.slice(5)}185A`; return done([{ kind, bind, ...extra }], [...more, { kind, bind, ...extra, label: 'choose' }]); };

  if (/^counter target spell\. if that spell is countered this way, put that card on your choice of the top or bottom of its owner's library instead of into that player's graveyard$/i.test(s)) {
    const a = c('Counter target spell.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'counter-spell' || a.requirements.length !== 1) return null;
    return done([{ kind: 'b185A-counter-tuck', bind: a.effects[0].bind, whereBind: 'tuck185A' }],
      [...a.requirements, { kind: 'b185A-top-bottom', bind: 'tuck185A', label: 'top or bottom' }]);
  }

  if ((m = s.match(/^(.+?) deals (\d+) damage to an opponent chosen at random$/i)) && self(m[1]))
    return done([{ kind: 'b185A-random-opponent-damage', amount: Number(m[2]) }]);

  if ((m = s.match(/^until end of turn, soldiers you control gain "(whenever this creature attacks, it deals 1 damage to defending player\.?)"$/i)))
    return done([{ kind: 'grant-text-each', filter: 'soldier', texts: ['Whenever this creature attacks, it deals 1 damage to defending player.'], until: 'turn' }]);

  if (/^exile the top x cards of your library, where x is their total power\. you may play those cards this turn$/i.test(s))
    return done([{ kind: 'b185A-attack-power-exile', subtype: 'Wraith' }]);

  if (/^look at the top card of your library\. if it shares a card type with that permanent, you may reveal that card and put it into your hand$/i.test(s))
    return asked('b185A-shared-type');

  if ((m = s.match(/^tap up to one target creature\. it loses all abilities for as long as (.+?) remains on the battlefield$/i)) && self(m[1])) {
    const a = c('Tap up to one target creature.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'tap' && a.requirements.length === 1
      ? done([a.effects[0], { kind: 'b185A-silence-while', bind: a.effects[0].bind }], a.requirements) : null;
  }

  if ((m = s.match(/^(.+?) becomes a copy of up to one target creature you control until end of turn, except (?:he|she|it|they) (?:has|have) hexproof$/i)) && self(m[1]))
    return done([{ kind: 'b185A-self-copy', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control', optional: true }]);

  if (/^for each other nonland permanent you control, create a token that's a copy of that permanent$/i.test(s))
    return done([{ kind: 'b185A-copy-each-other' }]);

  if (/^look at the top four cards of your library and separate them into a face-down pile and a face-up pile\. an opponent chooses one of the piles\. put that pile into your hand and the other into your graveyard$/i.test(s))
    return asked('b185A-piles', { amount: 4 });

  if (/^exile all creature cards from target player's graveyard in a face-down pile, shuffle that pile, then manifest those cards$/i.test(s))
    return done([{ kind: 'b185A-manifest-graveyard', playerBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'any', label: 'Target player' }]);

  if (/^each player sacrifices x creatures\. this creature enters with two \+1\/\+1 counters on it for each creature sacrificed this way$/i.test(s))
    return asked('b185A-each-sacrifice-x', { perCounter: 2 });

  if (/^put onto the battlefield under your control all creature cards in all graveyards that were put there from anywhere this turn$/i.test(s))
    return done([{ kind: 'b185A-raise-this-turn' }]);

  if (/^its controller may exile that many cards from the top of their library\. they may play those cards until the end of their next turn$/i.test(s))
    return asked('b185A-inherit', { amount: 'eventAmount' });

  // Whirlwind Technique: the steps before it are read as usual, then up to two creatures are airbent.
  if ((m = s.match(/^(target player draws two cards, then discards a card\.) airbend up to two target creatures$/i))) {
    const head = c(m[1]), tail = c('Airbend up to two target creatures.');
    const binds = r => (r.requirements || []).map(q => q.bind);
    return ok(head) && ok(tail) && !binds(tail).some(b => binds(head).includes(b)) ? done([...head.effects, ...tail.effects], [...head.requirements, ...tail.requirements]) : null;
  }

  if (/^airbend up to two target creatures$/i.test(s)) {
    const a = c('Exile up to one target creature. Exile up to one other target creature.');
    return ok(a) && a.effects.length === 2 && a.effects.every(e => e.kind === 'exile' && e.optionalTarget) && a.requirements.length === 2 && a.effects[0].bind !== a.effects[1].bind
      ? done(a.effects.map(e => ({ kind: 'b123B-airbend', bind: e.bind, optionalTarget: true })), [a.requirements[0], { ...a.requirements[1], notSource: false, excludeBind: a.requirements[0].bind }]) : null;   // batch 75 review: the second creature is not the first
  }

  if (/^the owner of up to one other target nonland permanent puts it on their choice of the top or bottom of their library$/i.test(s)) {
    const a = c("The owner of target nonland permanent puts it on their choice of the top or bottom of their library.");
    if (!ok(a) || a.requirements[0]?.kind !== 'target' || !a.requirements.some(r => r.kind === 'b161C-owner-top-bottom')) return null;
    return done(a.effects, [{ ...a.requirements[0], notSource: true, optional: true }, ...a.requirements.slice(1)]);
  }

  if (/^return this card to the battlefield tapped under your control\. she's a land named moon\. she gains "\{t\}: add \{c\}\."$/i.test(s)
    || /^if she was a nonland creature, return this card to the battlefield tapped under your control\. she's a land named moon\. she gains "\{t\}: add \{c\}\."$/i.test(s))
    return done([{ kind: 'b185A-return-as-moon' }]);

  if (/^return it to the battlefield face down under your control$/i.test(s))
    return done([{ kind: 'b185A-return-face-down' }]);

  if (/^create a tapped and attacking token that's a copy of the exiled card, except it's an illusion in addition to its other types\. sacrifice that token at end of combat$/i.test(s))
    return done([{ kind: 'b185A-attacking-copy', subtype: 'Illusion' },
      { kind: 'delay', when: { event: 'end-combat', whose: 'any', sameTurn: true }, effects: [{ kind: 'sacrifice-ids', fromBind: '__recent' }], requirements: [] }]);

  return null;
}

const creaturesOf = (game, p) => (p.deck.battlefield || []).filter(x => !x.phasedOut && isType(definitionFor(game, x), 'Creature'));

/** Choices made as a b185A spell or ability resolves. */
export function gatherB185A(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b185A-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const row = (card, p, sub) => util.cardOption(game, card, p, sub);
  const set = v => { bindings[req.bind] = v; return true; };
  const d = card => definitionFor(game, card);

  if (k === 'b185A-top-bottom') {
    return set(ask(`${key}:tuck`, () => ({ ...base, playerId: me.playerId, cancellable: false, kind: 'choose-one', title: name, prompt: 'Put the countered card on the top or the bottom of its owner\u2019s library?', options: [{ id: 'top', label: 'Top' }, { id: 'bottom', label: 'Bottom' }] })));
  }
  if (k === 'b185A-shared-type') {
    const top = me.deck.remainingLibrary?.[0];
    if (!top) return set(false);
    const other = bindings.eventCard ? locateCardInGame(game, bindings.eventCard)?.card : null;
    const od = other ? d(other) : null;
    const shares = !!od && CARD_TYPES.some(t => isType(od, t) && isType(d(top), t));
    // The controller sees the card either way; only a card that shares a type can be taken.
    const pick = ask(`${key}:shared`, () => ({ ...base, playerId: me.playerId, cancellable: false, private: true, kind: 'confirm', title: name, definitionId: top.definitionId, prompt: shares ? `The top card is ${nameOf(game, top)}. Reveal it and put it into your hand?` : `The top card is ${nameOf(game, top)}. It shares no card type, so it stays there.`, yesLabel: shares ? 'Take it' : 'OK', noLabel: shares ? 'Leave it' : 'Close' }));
    return set(shares && !!pick ? top.instanceId : false);
  }
  if (k === 'b185A-piles') {
    const cards = (me.deck.remainingLibrary || []).slice(0, req.amount);
    if (!cards.length) return set({ up: [], down: [], take: 'up' });
    const up = [].concat(ask(`${key}:pile`, () => ({ ...base, playerId: me.playerId, cancellable: false, private: true, kind: 'choose-many', title: name, prompt: 'Choose the cards for the face-up pile. The rest go in the face-down pile.', options: cards.map(x => row(x, me, 'Top of your library')), min: 0, max: cards.length })) || []).filter(id => cards.some(x => x.instanceId === id));
    const down = cards.map(x => x.instanceId).filter(id => !up.includes(id));
    const opps = apnap(game, me.playerId).filter(p => p.playerId !== me.playerId);
    let who = opps[0];
    if (opps.length > 1) who = playerOf(game, ask(`${key}:opp`, () => ({ ...base, playerId: me.playerId, cancellable: false, kind: 'choose-one', title: name, prompt: 'Which opponent chooses a pile?', options: opps.map(p => ({ id: p.playerId, label: p.displayName })) }))) || opps[0];
    if (!who) return set({ up, down, take: 'up' });
    const shown = up.map(id => nameOf(game, cards.find(x => x.instanceId === id))).join(', ') || 'no cards';
    const take = ask(`${key}:choose`, () => ({ ...base, playerId: who.playerId, cancellable: false, kind: 'choose-one', title: name, prompt: `Choose a pile. ${me.displayName} puts it into their hand; the other goes to their graveyard.`, options: [{ id: 'up', label: `Face up: ${shown}` }, { id: 'down', label: `Face down: ${down.length} card${down.length === 1 ? '' : 's'}` }] }));
    return set({ up, down, take: take === 'down' ? 'down' : 'up' });
  }
  if (k === 'b185A-each-sacrifice-x') {
    const X = Math.max(0, Math.floor(Number(bindings.X ?? bindings.castXB181B) || 0));
    const picks = {};
    for (const p of apnap(game, game.activePlayerId || me.playerId)) {
      const rows = creaturesOf(game, p).map(x => row(x, p, 'Battlefield'));
      const n = Math.min(X, rows.length);
      picks[p.playerId] = n === 0 ? [] : n === rows.length ? rows.map(r => r.id)
        : [].concat(ask(`${key}:${p.playerId}`, () => ({ ...base, playerId: p.playerId, cancellable: false, kind: 'choose-many', title: `${name} \u2014 ${p.displayName}`, prompt: `Sacrifice ${n} creature${n === 1 ? '' : 's'}.`, options: rows, min: n, max: n }))).slice(0, n);
    }
    return set(picks);
  }
  if (k === 'b185A-inherit') {
    const id = bindings.thatCard || bindings.eventCard;
    const hit = id ? locateCardInGame(game, id) : null;
    const who = hit ? playerOf(game, hit.zone === 'battlefield' ? hit.card.controllerId || hit.player.playerId : hit.card.lastControllerB185A || hit.player.playerId) : null;
    const n = Math.max(0, Number(bindings.eventAmount || 0));
    if (!who || who.eliminated || !n) return set(null);
    const yes = ask(`${key}:inherit`, () => ({ ...base, playerId: who.playerId, cancellable: false, kind: 'confirm', title: `${name} \u2014 ${who.displayName}`, prompt: `Exile the top ${n} card${n === 1 ? '' : 's'} of your library? You may play them until the end of your next turn.`, yesLabel: 'Exile them', noLabel: 'No' }));
    return set(yes ? { playerId: who.playerId, n } : null);
  }
  return false;
}

/** Apply a b185A-* effect. */
export function applyB185A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const d = card => definitionFor(game, card);
  const chosen = effect.bind ? bindings[effect.bind] : null;
  const push = r => { if (Array.isArray(r)) notes.push(...r); };
  const move = (id, to, extra = {}) => moveCard(game, id, to, { onEvent: emit, ...extra });

  switch (effect.kind) {
    case 'b185A-counter-tuck': {
      const where = bindings[effect.whereBind];
      push(run([{ kind: 'counter-spell', bind: effect.bind, toTop: where !== 'bottom', toBottom: where === 'bottom' }]));
      return;
    }
    case 'b185A-random-opponent-damage': {
      const opps = (game.players || []).filter(p => !p.eliminated && p.playerId !== controllerId);
      if (!opps.length) return;
      const p = opps[Math.floor(Math.random() * opps.length)];
      notes.push(`${p.displayName} is chosen at random.`);
      bindings.random185A = p.playerId;
      push(run([{ kind: 'damage', bind: 'random185A', amount: effect.amount }]));
      return;
    }
    case 'b185A-attack-power-exile': {
      const attackers = new Set((game.combatState?.attackers || []).map(a => a.instanceId));
      const n = (me?.deck?.battlefield || []).filter(c => attackers.has(c.instanceId) && hasSub(d(c), effect.subtype))
        .reduce((sum, c) => sum + Math.max(0, effectivePower(c, d(c), game)), 0);
      if (n > 0) push(run([{ kind: 'impulse', amount: n, until: 'turn', castOnly: false, free: false, chooseBind: null, libPlayer: null }]));
      else notes.push('The attacking Wraiths have no power: nothing is exiled.');
      return;
    }
    case 'b185A-shared-type': {
      const top = me?.deck?.remainingLibrary?.[0];
      if (!chosen || !top || top.instanceId !== chosen) return;
      notes.push(`${me.displayName} reveals ${nameOf(game, top)} and puts it into their hand.`);
      move(chosen, 'hand');
      return;
    }
    case 'b185A-silence-while': {
      const hit = onField(game, chosen), src = onField(game, bindings.sourceId);
      if (!hit || !src) return;
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', loseAbilities: true, addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'while-source', whileSource: src.card.instanceId }];
      notes.push(`${nameOf(game, hit.card)} loses all abilities while ${nameOf(game, src.card)} remains on the battlefield.`);
      return;
    }
    case 'b185A-self-copy': {
      const src = onField(game, bindings.sourceId), t = onField(game, chosen);
      if (!src || !t || src.card === t.card) return;
      const base = copyableDef(game, t.card);
      const keywords = [...(base.keywords || [])];
      if (!keywords.some(k => /^hexproof$/i.test(k))) keywords.push('Hexproof');
      const oracleText = /(?:^|\n)\s*Hexproof\b/i.test(base.oracleText || '') ? base.oracleText || '' : ['Hexproof', base.oracleText].filter(Boolean).join('\n');
      const own = nameOf(game, src.card);
      src.card.copyDef = { ...base, definitionId: src.card.definitionId, keywords, oracleText };
      src.card.copyUntilTurn = game.turnNumber;
      notes.push(`${own} becomes a copy of ${base.name} until end of turn, with hexproof.`);
      return;
    }
    case 'b185A-copy-each-other': {
      const ids = (me?.deck?.battlefield || []).filter(c => !c.phasedOut && c.instanceId !== bindings.sourceId && !isType(d(c), 'Land')).map(c => c.instanceId);
      for (const id of ids) {
        if (!onField(game, id)) continue;
        bindings.copy185A = id;
        push(run([{ kind: 'copy-token', bind: 'copy185A' }]));
      }
      return;
    }
    case 'b185A-piles': {
      if (!chosen) return;
      const inLib = id => (me.deck.remainingLibrary || []).some(x => x.instanceId === id);
      const toHand = (chosen.take === 'down' ? chosen.down : chosen.up).filter(inLib);
      const toYard = (chosen.take === 'down' ? chosen.up : chosen.down).filter(inLib);
      for (const id of toHand) move(id, 'hand');
      for (const id of toYard) { notes.push(`${nameOf(game, locateCardInGame(game, id).card)} goes to the graveyard.`); move(id, 'graveyard'); }
      notes.push(`${me.displayName} puts the ${chosen.take === 'down' ? 'face-down' : 'face-up'} pile (${toHand.length}) into their hand.`);
      return;
    }
    case 'b185A-manifest-graveyard': {
      const p = playerOf(game, bindings[effect.playerBind]);
      if (!p) return;
      const ids = (p.deck.graveyard || []).filter(c => isType(d(c), 'Creature')).map(c => c.instanceId);
      for (const id of ids) move(id, 'exile');
      const pile = { remainingLibrary: ids.filter(id => locateCardInGame(game, id)?.zone === 'exile') };
      shuffleLibrary(pile);
      for (const id of pile.remainingLibrary) manifestInto(game, me, id, emit, bindings);
      notes.push(`${me.displayName} manifests ${pile.remainingLibrary.length} card${pile.remainingLibrary.length === 1 ? '' : 's'} from ${p.displayName}'s graveyard.`);
      return;
    }
    case 'b185A-each-sacrifice-x': {
      let n = 0;
      const all = Object.values(chosen || {}).flat();
      for (const id of all) {
        const h = onField(game, id);
        if (!h) continue;
        notes.push(`${playerOf(game, h.card.controllerId || h.player.playerId)?.displayName || 'A player'} sacrifices ${nameOf(game, h.card)}.`);
        move(id, 'graveyard', { moveReason: 'sacrifice' });
        n++;
      }
      // The counters wait on the spell until it enters (entryBonusB185A).
      const spell = (game.stack || []).find(x => x.kind === 'spell' && x.card?.instanceId === bindings.sourceId);
      if (spell && n) spell.card.entryCountersB185A = n * effect.perCounter;
      return;
    }
    case 'b185A-raise-this-turn': {
      const snap = game.gyAtTurnStartB185A?.turn === game.turnNumber ? new Set(game.gyAtTurnStartB185A.ids) : null;
      const ids = (game.players || []).flatMap(p => (p.deck.graveyard || []).filter(c => isType(d(c), 'Creature') && (c.gyTurnB185A === game.turnNumber || (snap && !snap.has(c.instanceId)))).map(c => c.instanceId));
      for (const id of ids) { notes.push(`${nameOf(game, locateCardInGame(game, id).card)} returns to the battlefield.`); move(id, 'battlefield', { controllerId }); }
      if (!ids.length) notes.push('No creature card was put into a graveyard this turn.');
      return;
    }
    case 'b185A-inherit': {
      const p = chosen && playerOf(game, chosen.playerId);
      if (!p) return;
      const ids = (p.deck.remainingLibrary || []).slice(0, chosen.n).map(c => c.instanceId);
      for (const id of ids) {
        const moved = move(id, 'exile');
        moved.card.playPermission = { playerId: p.playerId, until: 'next-turn', grantedTurn: game.turnNumber, castOnly: false, free: false };
      }
      notes.push(`${p.displayName} exiles ${ids.length} card${ids.length === 1 ? '' : 's'} and may play them until the end of their next turn.`);
      return;
    }
    case 'b185A-return-as-moon': {
      const hit = locateCardInGame(game, bindings.sourceId);
      if (!hit || hit.zone !== 'graveyard') return;
      const printed = d(hit.card);
      move(bindings.sourceId, 'battlefield', { controllerId, tapped: true });
      const now = onField(game, bindings.sourceId);
      if (!now) return;
      // She keeps her other abilities; the dies ability is a creature's (a land never "dies"), so it is left off.
      const kept = String(printed.oracleText || '').split('\n').filter(l => !/^When [^,]+ dies\b/i.test(l));
      now.card.copyDef = { ...printed, definitionId: now.card.definitionId, name: 'Moon', typeLine: 'Legendary Land', power: null, toughness: null, keywords: [], oracleText: [...kept, '{T}: Add {C}.'].join('\n') };
      delete now.card.copyUntilTurn;
      refreshManaSource(game, now.player, now.card);
      notes.push('She returns tapped as a land named Moon.');
      return;
    }
    case 'b185A-return-face-down': {
      const hit = locateCardInGame(game, bindings.sourceId);
      if (!hit || hit.zone !== 'graveyard') return;
      const printed = d(hit.card);
      move(bindings.sourceId, 'battlefield', { controllerId });
      const real = onField(game, bindings.sourceId)?.card;
      if (!real) return;
      const up = String(printed.oracleText || '').match(/(?:^|\n)\s*(?:Megam|M)orph ((?:\{[^}]+\})+)/i);
      game.cardDefinitions[FACE_DOWN_ID] = game.cardDefinitions[FACE_DOWN_ID] || faceDownDefinition('morph');
      real.realDefinitionId = real.definitionId; real.definitionId = FACE_DOWN_ID; real.faceDownKind = 'morph';
      real.castFlags = { turnUpCost: up ? up[1] : null };
      notes.push('It returns to the battlefield face down.');
      return;
    }
    case 'b185A-attacking-copy': {
      bindings.lastCreated = [];
      const src = onField(game, bindings.sourceId) || locateCardInGame(game, bindings.sourceId);
      const id = (src?.card?.untilLeavesExile || []).find(x => locateCardInGame(game, x)?.zone === 'exile');
      const ex = id ? locateCardInGame(game, id).card : null;
      if (!ex) { notes.push('There is no exiled card to copy.'); return; }
      const base = copyableDef(game, ex);
      let typeLine = base.typeLine || '';
      if (!new RegExp(`\\b${effect.subtype}\\b`).test(typeLine)) typeLine = typeLine.includes('\u2014') ? `${typeLine} ${effect.subtype}` : `${typeLine} \u2014 ${effect.subtype}`;
      push(run([{ kind: 'create-token', amount: 1, name: base.name, typeLine: `Token ${typeLine}`, oracleText: base.oracleText || '', power: base.power, toughness: base.toughness, keywords: [...(base.keywords || [])], colors: base.colors || [], tapped: true, attacking: true }]));
      return;
    }
    default:
  }
}

/** moveCard / a resolving spell: a permanent spell that "enters with" counters earned as it was cast (Gluttonous Hellkite). */
export function entryBonusB185A(game, card) {
  const n = Number(card?.entryCountersB185A || 0);
  if (!n) return;
  delete card.entryCountersB185A;
  card.counters = { ...(card.counters || {}), '+1/+1': Number(card.counters?.['+1/+1'] || 0) + n };
}

/** flow.js, as a turn starts: what was already in a graveyard (Myojin of Grim Betrayal's "put there this turn"). */
export function noteTurnStartB185A(game) {
  game.gyAtTurnStartB185A = { turn: game.turnNumber, ids: (game.players || []).flatMap(p => (p.deck?.graveyard || []).map(c => c.instanceId)) };
}
