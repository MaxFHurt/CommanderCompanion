// Card rules batch 84 (agent C): popular cards still by hand. All code here; other files have only hook lines. Every reader
// matches its whole wording, so none can take over another card's line. Choices made as the spell or ability resolves are
// custom requirement kinds (b194C-…, gathered through effects-catalog.js); choices that are targets locked in as it goes on
// the stack are b101-gy-cards with b194C (effects-b101.js).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower, cardHasKeyword } from './combat.js';
import { shuffleLibrary } from './deck.js';
import { canTarget } from '../game/requirements.js';
import { GameError } from '../game/helpers.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'").replace(/ ([.,])/g, '$1').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const inOrder = (game, firstId) => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === firstId)); return [...all.slice(at), ...all.slice(0, at)]; };
const oppsOf = (game, id) => inOrder(game, id).filter(p => p.playerId !== id);
const head = d => String(d?.typeLine || '').split('//')[0].split('—')[0];
const subs = d => String(d?.typeLine || '').split('//')[0].split('—')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const hasSub = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(subs(d)) || /(?:^|\n)Changeling\b/i.test(String(d?.oracleText || ''));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut).map(c => ({ c, p, ctrl: c.controllerId || p.playerId, d: definitionFor(game, c) })));
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
/** "this creature" or the card's own name (also its short name: "Zoyowa"). */
const isSelf = (subject, sourceName) => /^this (?:creature|siege|permanent|enchantment|artifact)$/i.test(subject) || [sourceName, String(sourceName || '').split(',')[0], String(sourceName || '').split(' ')[0]].some(n => n && n.toLowerCase() === subject.toLowerCase());

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB194C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase();
  const c = t => compileFn(t, { sourceName });
  let m;

  // "If <condition>, …" in front of one of the wordings below (an intervening if): the condition as the engine already reads
  // it, around this reader's effects.
  if ((m = s.match(/^if (you descended this turn|there are four or more card types among cards in your graveyard), (each opponent may .+)$/i))) {
    const inner = wholeB194C(m[2], compileFn, sourceName), cond = c(`If ${m[1]}, draw a card.`);
    return inner && ok(cond) && cond.effects.length === 2 && cond.effects[0].kind === 'condition' && !cond.requirements.length
      ? done([{ ...cond.effects[0], skip: inner.effects.length }, ...inner.effects], inner.requirements) : null;
  }

  // Officious Interrogation (the cost per extra target is charged by ops.js)
  if (/^(?:this spell costs \{w\}\{u\} more to cast for each target beyond the first\. )?choose any number of target players\. investigate x times, where x is the total number of creatures those players control$/.test(l))
    return done([{ kind: 'b194C-investigate', bind: 'multi0' }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target player', min: 0, max: 99, label: 'Choose any number of players' }]);
  // Zoyowa Lava-Tongue
  if ((m = s.match(/^each opponent may discard a card or sacrifice a permanent of their choice\. (.+?) deals (\d+) damage to each opponent who didn't$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b194C-punish', bind: 'b194Cpun', damage: Number(m[2]) }], [{ kind: 'b194C-punish', bind: 'b194Cpun', filter: 'permanent', what: `${m[2]} damage` }]);
  // Osseous Sticktwister
  if ((m = s.match(/^each opponent may sacrifice a nonland permanent of their choice or discard a card\. then (.+?) deals damage equal to its power to each opponent who didn't sacrifice a permanent or discard a card this way$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b194C-punish', bind: 'b194Cpun', damage: 'power' }], [{ kind: 'b194C-punish', bind: 'b194Cpun', filter: 'nonland', what: 'damage equal to its power' }]);
  // Belbe, Corrupted Observer
  if (l === 'the active player adds {c}{c} for each of your opponents who lost life this turn')
    return done([{ kind: 'b194C-belbe' }]);
  // Detention Sphere (the exiled cards come back through its own leaves trigger)
  if ((m = s.match(/^(?:you may )?exile target nonland permanent not named (.+?) and all other permanents with the same name as that permanent$/i)) && m[1].toLowerCase() === String(sourceName).toLowerCase())
    return done([{ kind: 'b194C-exile-same-name', bind: 'b194Csphere', except: m[1] }], [{ kind: 'b101-gy-cards', bind: 'b194Csphere', b194C: 'notnamed', except: m[1], min: 0, max: 1, label: `target nonland permanent not named ${m[1]}` }]);
  // What Must Be Done, Release Juno
  if (l === "return target historic permanent card from your graveyard to the battlefield. it enters with two additional +1/+1 counters on it if it's a creature") {
    const a = c('Return target historic permanent card from your graveyard to the battlefield.');
    return ok(a) && a.requirements[0]?.kind === 'graveyard-target' ? done([...a.effects, { kind: 'b194C-counters-if-creature', bind: a.requirements[0].bind, amount: 2 }], a.requirements) : null;
  }
  // Floodpits Drowner
  if (l === "shuffle this creature and target creature with a stun counter on it into their owners' libraries")
    return done([{ kind: 'b194C-shuffle-both', bind: 'b194Cstun' }], [{ kind: 'b101-gy-cards', bind: 'b194Cstun', b194C: 'stunned', min: 1, max: 1, label: 'target creature with a stun counter on it' }]);
  // Backdraft Hellkite
  if (l === 'each instant and sorcery card in your graveyard gains flashback until end of turn. the flashback cost is equal to its mana cost')
    return done([{ kind: 'b194C-flashback-all' }]);
  // Frodo, Sauron's Bane
  if ((m = s.match(/^if (.+?) is a citizen, it becomes a halfling scout with base power and toughness 2\/3 and lifelink$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b194C-if-subtype', subtype: 'Citizen', skip: 1 }, { kind: 'animate', bind: 'sourceId', power: 2, toughness: 3, addTypes: [], subtypes: ['Halfling', 'Scout'], replaceSubtypes: true, keywords: ['Lifelink'], colors: null, expires: null }]);
  if ((m = s.match(/^if (.+?) is a scout, it becomes a halfling rogue with "(whenever this creature deals combat damage to a player, that player loses the game if the ring has tempted you four or more times this game\. otherwise, the ring tempts you\.)"$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b194C-if-subtype', subtype: 'Scout', skip: 2 }, { kind: 'animate', bind: 'sourceId', power: null, toughness: null, addTypes: [], subtypes: ['Halfling', 'Rogue'], replaceSubtypes: true, keywords: [], colors: null, expires: null }, { kind: 'b194C-grant', texts: [m[2]] }]);
  if (l === 'that player loses the game if the ring has tempted you four or more times this game. otherwise, the ring tempts you')
    return done([{ kind: 'b194C-ring-end' }]);
  // Beorn's Hospitality
  if ((m = s.match(/^this enchantment becomes a bear creature in addition to its other types and gains "(this creature's power and toughness are each equal to the number of lands you control\.)"$/i)))
    return done([{ kind: 'animate', bind: 'sourceId', power: null, toughness: null, addTypes: ['Creature'], subtypes: ['Bear'], keywords: [], colors: null, expires: null }, { kind: 'b194C-grant', texts: [m[1]] }]);
  // Shiko and Narset, Unified
  if (l === "copy that spell if it targets a permanent or player, and you may choose new targets for the copy. if you don't copy a spell this way, draw a card")
    return done([{ kind: 'b194C-shiko' }]);
  // Breeches, the Blastmaker
  if ((m = s.match(/^you may sacrifice an artifact\. if you do, flip a coin\. when you win the flip, copy that spell\. you may choose new targets for the copy\. when you lose the flip, (.+?) deals damage equal to that spell's mana value to any target$/i)) && isSelf(m[1], sourceName)) {
    const a = c(`Flip a coin. If you win the flip, copy that spell. You may choose new targets for the copy. If you lose the flip, ${m[1]} deals damage equal to that spell's mana value to any target.`);
    return ok(a) && a.effects[0]?.kind === 'flip-coin' && a.effects.some(e => e.kind === 'copy-stack' && e.retarget)
      ? done([{ kind: 'b194C-sacrifice-then', bind: 'b194Cart', then: a.effects }], [{ kind: 'b194C-may-sacrifice', bind: 'b194Cart', filter: 'artifact' }, ...a.requirements]) : null;
  }
  // Kheru Spellsnatcher
  if (l === "counter target spell. if that spell is countered this way, exile it instead of putting it into its owner's graveyard. you may cast that card without paying its mana cost for as long as it remains exiled")
    return done([{ kind: 'b194C-clear-moved' }, { kind: 'counter-spell', bind: 'stack0', exile: true }, { kind: 'b194C-cast-free' }], [{ kind: 'stack-target', bind: 'stack0', scope: 'spell', label: 'target spell', spellFilter: null }]);
  // The Motherlode, Excavator
  if (/^you may pay (?:\{e\}){4}\. when you do, destroy target nonbasic land defending player controls, and creatures that player controls without flying can't block this turn$/.test(l)) {
    const a = c('You may pay {E}{E}{E}{E}. When you do, destroy target nonbasic land defending player controls.');
    if (!ok(a) || a.effects[0]?.kind !== 'may-pay' || a.effects.length !== 2) return null;
    return done([{ ...a.effects[0], skip: 2 }, a.effects[1], { kind: 'b194C-grounded-cant-block' }], a.requirements);
  }
  // Mirrorshell Crab (channel)
  if ((m = l.match(/^counter target spell or ability unless its controller pays (\{\d+\})$/))) {
    const a = c(`Counter target spell unless its controller pays ${m[1]}.`), any = c('Counter target spell, activated ability, or triggered ability.');
    if (!ok(a) || !ok(any) || a.effects[0]?.kind !== 'unless-pays' || a.effects[1]?.kind !== 'counter-spell' || any.effects[0]?.kind !== 'counter-any') return null;
    return done([a.effects[0], any.effects[0]], any.requirements);
  }
  // Divergent Transformations
  if (l === 'exile two target creatures. for each of those creatures, its controller reveals cards from the top of their library until they reveal a creature card, puts that card onto the battlefield, then shuffles the rest into their library')
    return done([{ kind: 'b194C-transform', bind: 'multi0' }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target creature', min: 2, max: 2, label: 'Choose two target creatures' }]);
  // Invasion of Tarkir
  if ((m = s.match(/^reveal any number of dragon cards from your hand\. when you do, (.+?) deals x plus 2 damage to any other target, where x is the number of cards revealed this way$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b194C-dragon-damage', bind: 'b194Cdrg', target: 'target0', plus: 2 }], [{ kind: 'target', bind: 'target0', scope: 'any other target', label: 'any other target', notSource: true }, { kind: 'b194C-reveal', bind: 'b194Cdrg', subtype: 'Dragon' }]);
  // Nalia de'Arnise ("if you have a full party" is read by the condition wrapper)
  if (l === 'put a +1/+1 counter on each creature you control and those creatures gain deathtouch until end of turn') {
    const a = c('Put a +1/+1 counter on each creature you control.'), b = c('Creatures you control gain deathtouch until end of turn.');
    return ok(a) && ok(b) && !a.requirements.length && !b.requirements.length ? done([...a.effects, ...b.effects]) : null;
  }
  // Vivien on the Hunt +1
  if ((m = l.match(/^mill (two|three|four|five|six) cards, then put any number of creature cards milled this way into your hand$/)))
    return done([{ kind: 'b194C-mill-take', bind: 'b194Cmill', amount: NUM[m[1]] }], [{ kind: 'b194C-mill-take', bind: 'b194Cmill', amount: NUM[m[1]] }]);
  // Printlifter Ooze
  if (/^create a 0\/0 green ooze creature token with trample\. the token enters with x \+1\/\+1 counters on it, where x is the number of other creatures you control$/.test(l)) {
    const a = c('Create a 0/0 green Ooze creature token with trample.');
    return ok(a) && a.effects[0]?.kind === 'create-token' ? done([{ kind: 'b194C-ooze', token: a.effects[0] }]) : null;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
/** b101-gy-cards with b194C: targets on the battlefield locked in as the spell or ability goes on the stack. */
export function gatherTargetB194C(game, ctx, req, bindings, ask, key, title, base, util) {
  const me = ctx.player, source = ctx.source || null;
  const fits = x => (req.b194C === 'stunned' ? isType(x.d, 'Creature') && Number(x.c.counters?.stun || 0) > 0
    : !isType(x.d, 'Land') && !(x.d?.name && !x.c.faceDownKind && x.d.name === req.except)) && canTarget(game, x.c, me, source);
  const rows = fieldOf(game).filter(fits).map(x => util.cardOption(game, x.c, x.p));
  if (!rows.length) {
    if (req.min) throw new GameError('There is no creature with a stun counter to target.');
    bindings[req.bind] = [];
    return true;
  }
  const picked = ask(key, () => ({ ...base, kind: 'choose-many', targeting: true, title, prompt: req.min ? `Choose ${req.label}.` : `Choose ${req.label}, or none.`, options: rows, min: req.min, max: 1 }));
  bindings[req.bind] = [].concat(picked || []).slice(0, 1);
  return true;
}

/** Choices made as the ability resolves. */
export function gatherB194C(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b194C-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const set = v => { bindings[req.bind] = v; return true; };
  const head_ = q => ({ ...base, playerId: q.playerId, cancellable: false, title: `${name} — ${q.displayName}` });
  const one = (sub, q, options, prompt) => ask(`${key}:${sub}`, () => ({ ...head_(q), kind: 'choose-one', prompt, options }));

  if (k === 'b194C-punish') {
    const out = {};
    for (const q of oppsOf(game, me.playerId)) {
      const perms = fieldOf(game).filter(x => x.ctrl === q.playerId && (req.filter !== 'nonland' || !isType(x.d, 'Land')));
      const hand = q.deck.hand || [];
      const options = [{ id: 'none', label: `Neither (take ${req.what})` }];
      if (perms.length) options.push({ id: 'sacrifice', label: req.filter === 'nonland' ? 'Sacrifice a nonland permanent' : 'Sacrifice a permanent' });
      if (hand.length) options.push({ id: 'discard', label: 'Discard a card' });
      const mode = options.length === 1 ? 'none' : one(`mode:${q.playerId}`, q, options, `${q.displayName}: sacrifice ${req.filter === 'nonland' ? 'a nonland permanent' : 'a permanent'}, discard a card, or take ${req.what}.`);
      let id = null;
      if (mode === 'sacrifice') id = perms.length === 1 ? perms[0].c.instanceId : one(`sac:${q.playerId}`, q, perms.map(x => util.cardOption(game, x.c, q)), 'Choose a permanent to sacrifice.');
      else if (mode === 'discard') id = hand.length === 1 ? hand[0].instanceId : ask(`${key}:disc:${q.playerId}`, () => ({ ...head_(q), private: true, kind: 'choose-one', prompt: 'Choose a card to discard.', options: hand.map(x => util.cardOption(game, x, q, 'Your hand')) }));
      out[q.playerId] = { mode: id ? mode : 'none', id };
    }
    return set(out);
  }
  if (k === 'b194C-may-sacrifice') {
    const rows = fieldOf(game).filter(x => x.ctrl === me.playerId && isType(x.d, 'Artifact')).map(x => util.cardOption(game, x.c, me));
    if (!rows.length) return set(null);
    const v = one('sac', me, [...rows, { id: 'no', label: 'Don\u2019t sacrifice' }], 'You may sacrifice an artifact. If you do, flip a coin.');
    return set(v === 'no' ? null : v);
  }
  if (k === 'b194C-reveal') {
    const hand = (me.deck.hand || []).filter(x => hasSub(util.defOf(game, x), req.subtype));
    if (!hand.length) return set([]);
    return set([].concat(ask(key, () => ({ ...base, cancellable: false, private: true, kind: 'choose-many', title, prompt: `Reveal any number of ${req.subtype} cards from your hand.`, options: hand.map(x => util.cardOption(game, x, me, 'Your hand')), min: 0, max: hand.length })) || []));
  }
  if (k === 'b194C-mill-take') {
    const rows = (me.deck.remainingLibrary || []).slice(0, req.amount);
    const creatures = rows.filter(x => isType(util.defOf(game, x), 'Creature'));
    if (!creatures.length) return set([]);
    const names = rows.map(x => util.defOf(game, x)?.name || 'a card').join(', ');
    return set([].concat(ask(key, () => ({ ...base, cancellable: false, kind: 'choose-many', title, prompt: `You mill ${names}. Put any number of the creature cards into your hand.`, options: creatures.map(x => util.cardOption(game, x, me, 'Milled')), min: 0, max: creatures.length })) || []));
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
export function applyB194C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId);
  const ids = () => [].concat(bindings[effect.bind] || []);
  const shuffle = p => { shuffleLibrary(p.deck); emit({ type: 'library-shuffled', playerId: p.playerId, controllerId: p.playerId }); notes.push(`${p.displayName} shuffles their library.`); };

  if (k === 'b194C-investigate') {
    const chosen = ids();
    const n = fieldOf(game).filter(x => chosen.includes(x.ctrl) && isType(x.d, 'Creature')).length;
    if (n) run([{ kind: 'create-token', amount: n, name: 'Clue', typeLine: 'Token Artifact — Clue', oracleText: '{2}, Sacrifice this artifact: Draw a card.' }]);
    else notes.push('Those players control no creatures.');
  } else if (k === 'b194C-punish') {
    const answers = bindings[effect.bind] || {};
    const src = onField(game, bindings.sourceId);
    const amount = effect.damage === 'power' ? Math.max(0, Number(src ? effectivePower(src.card, definitionFor(game, src.card), game) : bindings.eventLast?.power || 0)) : effect.damage;
    const spared = new Set();
    for (const p of oppsOf(game, controllerId)) {
      const a = answers[p.playerId];
      if (a?.mode === 'sacrifice' && onField(game, a.id)) {
        notes.push(`${p.displayName} sacrifices ${nameOf(game, onField(game, a.id).card)}.`);
        moveCard(game, a.id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
        spared.add(p.playerId);
      } else if (a?.mode === 'discard' && (p.deck.hand || []).some(x => x.instanceId === a.id)) {
        const card = locateCardInGame(game, a.id).card, d = definitionFor(game, card);
        notes.push(`${p.displayName} discards ${d?.name || 'a card'}.`);
        moveCard(game, a.id, 'graveyard', { moveReason: 'discard', onEvent: emit });
        emit({ type: 'discard', playerId: p.playerId, sourceId: a.id, definitionId: card.definitionId, typeLine: d?.typeLine || '' });
        spared.add(p.playerId);
      }
    }
    for (const p of oppsOf(game, controllerId))
      if (!spared.has(p.playerId) && amount > 0) run([{ kind: 'damage', amount, bind: '__b194Cp', sourceName: nameOf(game, locateCardInGame(game, bindings.sourceId)?.card) }], { __b194Cp: p.playerId });
  } else if (k === 'b194C-belbe') {
    const tally = game.b114Tally?.turn === game.turnNumber ? game.b114Tally.lifeLost || {} : {};
    const n = (game.players || []).filter(p => p.playerId !== controllerId && Number(tally[p.playerId] || 0) > 0).length;
    const active = playerOf(game, game.activePlayerId);
    if (n && active) run([{ kind: 'add-mana', color: 'C', amount: 2 * n }], null, active.playerId);
    else notes.push('No opponent has lost life this turn.');
  } else if (k === 'b194C-exile-same-name') {
    const target = onField(game, ids()[0]);
    if (!target) return;
    const def = definitionFor(game, target.card);
    if (isType(def, 'Land') || def?.name === effect.except) return;
    // A face-down permanent has no name, so nothing else shares it.
    const group = target.card.faceDownKind ? [target.card.instanceId] : fieldOf(game).filter(x => !x.c.faceDownKind && x.d?.name === def?.name).map(x => x.c.instanceId);
    for (const id of group) {
      const h = onField(game, id);
      if (!h) continue;
      notes.push(`${nameOf(game, h.card)} is exiled.`);
      moveCard(game, id, 'exile', { onEvent: emit });
    }
  } else if (k === 'b194C-counters-if-creature') {
    const h = onField(game, bindings[effect.bind]);
    if (h && isType(definitionFor(game, h.card), 'Creature')) run([{ kind: 'counter', bind: effect.bind, counter: '+1/+1', amount: effect.amount }]);
  } else if (k === 'b194C-shuffle-both') {
    const target = onField(game, ids()[0]);
    // The only target: if it is gone or has lost its stun counter, the whole ability does nothing.
    if (!target || !Number(target.card.counters?.stun || 0)) { notes.push('The target is no longer legal.'); return; }
    const owners = new Set();
    for (const id of [bindings.sourceId, target.card.instanceId]) {
      const h = onField(game, id);
      if (!h) continue;
      const owner = h.card.ownerId || h.player.playerId;
      notes.push(`${nameOf(game, h.card)} is shuffled into its owner's library.`);
      moveCard(game, id, 'library', { onEvent: emit });
      owners.add(owner);
    }
    for (const id of owners) { const p = playerOf(game, id); if (p) shuffle(p); }
  } else if (k === 'b194C-flashback-all') {
    let n = 0;
    for (const card of me?.deck?.graveyard || []) {
      const d = definitionFor(game, card);
      if (!/\b(?:Instant|Sorcery)\b/.test(head(d)) || !d.manaCost) continue;
      card.grantedFlashback = { turn: game.turnNumber, playerId: controllerId, cost: d.manaCost };
      n++;
    }
    notes.push(`${n} instant and sorcery card${n === 1 ? '' : 's'} gain flashback until end of turn.`);
  } else if (k === 'b194C-if-subtype') {
    const h = onField(game, bindings.sourceId);
    if (!h || !hasSub(definitionFor(game, h.card), effect.subtype)) { bindings.skipEffects = effect.skip; notes.push(`It isn't a ${effect.subtype}.`); }
  } else if (k === 'b194C-grant') {
    const h = onField(game, bindings.sourceId);
    if (!h) return;
    const add = effect.texts.filter(t => !(h.card.temporaryGrants || []).some(g => g.text === t));
    h.card.temporaryGrants = [...(h.card.temporaryGrants || []), ...add.map(text => ({ text, until: 'permanent', turn: game.turnNumber }))];
    h.card.grantedText = h.card.temporaryGrants.map(g => g.text);
  } else if (k === 'b194C-ring-end') {
    if (Number(me?.counters?.ringLevel || 0) >= 4) run([{ kind: 'game-result', win: false, forPlayerBind: 'eventPlayer' }]);
    else run([{ kind: 'ring-tempts' }]);
  } else if (k === 'b194C-shiko') {
    const obj = (game.stack || []).find(x => x.id === bindings.eventStackId);
    const chosen = obj ? (obj.castReqs || []).filter(r => ['target', 'multi-target', 'player', 'distribute'].includes(r.kind)).flatMap(r => {
      const v = obj.effectBindings?.[r.bind];
      return Array.isArray(v) || typeof v !== 'object' || !v ? [].concat(v || []) : Object.keys(v);
    }) : [];
    if (obj?.attachTo) chosen.push(obj.attachTo);
    const hits = chosen.some(id => playerOf(game, id) || onField(game, id));
    if (hits) run([{ kind: 'copy-stack', bind: 'eventStackId', soft: true, times: 1, retarget: true }]);
    else run([{ kind: 'draw', scope: 'you', amount: 1 }]);
  } else if (k === 'b194C-sacrifice-then') {
    const h = onField(game, bindings[effect.bind]);
    if (!h || (h.card.controllerId || h.player.playerId) !== controllerId) { notes.push('No artifact is sacrificed.'); return; }
    notes.push(`${me.displayName} sacrifices ${nameOf(game, h.card)}.`);
    moveCard(game, h.card.instanceId, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
    run(effect.then);
  } else if (k === 'b194C-clear-moved') {
    bindings.lastMoved = [];
  } else if (k === 'b194C-cast-free') {
    for (const id of [].concat(bindings.lastMoved || [])) {
      const h = locateCardInGame(game, id);
      if (h?.zone !== 'exile') continue;
      h.card.playPermission = { playerId: controllerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: true, free: true };
      notes.push(`${me.displayName} may cast ${nameOf(game, h.card)} without paying its mana cost while it stays exiled.`);
    }
  } else if (k === 'b194C-grounded-cant-block') {
    let n = 0;
    for (const x of fieldOf(game)) {
      if (x.ctrl !== bindings.defendingPlayer || !isType(x.d, 'Creature') || hasKeywordB194C(x, game)) continue;
      x.c.temporaryEffects = [...(x.c.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-block', expires: 'cleanup' }];
      n++;
    }
    notes.push(`${n} creature${n === 1 ? '' : 's'} without flying can't block this turn.`);
  } else if (k === 'b194C-transform') {
    const gone = [];
    for (const id of ids()) {
      const h = onField(game, id);
      if (!h || !isType(definitionFor(game, h.card), 'Creature')) continue;
      gone.push(h.card.controllerId || h.player.playerId);
      notes.push(`${nameOf(game, h.card)} is exiled.`);
      moveCard(game, id, 'exile', { onEvent: emit });
    }
    for (const pid of gone) {
      const p = playerOf(game, pid), lib = p?.deck?.remainingLibrary || [];
      const at = lib.findIndex(x => isType(definitionFor(game, x), 'Creature'));
      if (at >= 0) {
        const card = lib[at];
        notes.push(`${p.displayName} reveals ${at + 1} card${at ? 's' : ''} and puts ${nameOf(game, card)} onto the battlefield.`);
        moveCard(game, card.instanceId, 'battlefield', { controllerId: pid, onEvent: emit });
        emit({ type: 'enters-battlefield', sourceId: card.instanceId, definitionId: card.definitionId, controllerId: pid, ownerId: card.ownerId, typeLine: definitionFor(game, card)?.typeLine || '' });
      } else notes.push(`${p?.displayName || 'A player'} reveals no creature card.`);
      if (p) shuffle(p);
    }
  } else if (k === 'b194C-dragon-damage') {
    const shown = ids().filter(id => (me?.deck?.hand || []).some(x => x.instanceId === id));
    notes.push(`${me.displayName} reveals ${shown.length} Dragon card${shown.length === 1 ? '' : 's'}.`);
    run([{ kind: 'damage', amount: shown.length + effect.plus, bind: effect.target, sourceName: nameOf(game, locateCardInGame(game, bindings.sourceId)?.card) }]);
  } else if (k === 'b194C-mill-take') {
    const top = (me?.deck?.remainingLibrary || []).slice(0, effect.amount).map(x => x.instanceId);
    run([{ kind: 'mill', scope: 'you', amount: effect.amount }]);
    for (const id of ids()) {
      if (!top.includes(id) || locateCardInGame(game, id)?.zone !== 'graveyard') continue;
      notes.push(`${me.displayName} puts ${nameOf(game, locateCardInGame(game, id).card)} into their hand.`);
      moveCard(game, id, 'hand', { onEvent: emit });
    }
  } else if (k === 'b194C-ooze') {
    // "Other" creatures: every creature you control but the token being made.
    const n = fieldOf(game).filter(x => x.ctrl === controllerId && isType(x.d, 'Creature')).length;
    const before = [...(bindings.lastCreated || [])];
    run([{ ...effect.token }]);
    // The token enters with the counters (CR 122): put them on before anything checks a 0/0.
    if (n > 0) for (const id of (bindings.lastCreated || []).filter(x => !before.includes(x))) run([{ kind: 'counter', bind: '__b194Ct', counter: '+1/+1', amount: n }], { __b194Ct: id });
  }
}
const hasKeywordB194C = (x, game) => cardHasKeyword(x.c, x.d, 'flying', game);
