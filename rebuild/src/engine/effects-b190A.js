// Card rules batch 80 (agent A, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability resolves
// are asked by gatherB190A (hooked in ops.js, before the later gathers).
//  Donald Blake, Ghostfire, Hedron Alignment, Stangg, Kheru Lich Lord, Surprise Deployment, Archaic's Agony, Feast of Worms,
//  Specter's Shriek, Memory Theft, Nightsnare, Pulse of the Dross, Last Rites, Struggle for Sanity, Gruesome Discovery,
//  Shimian Specter, Perilous Predicament, Aven Warcraft, Test of Faith, Scars of the Veteran, Gabriel Angelfire,
//  Walking Desecration, False Memories, Time and Tide, Coils of the Medusa, Dreams of the Dead.
//  (Entropic Specter and Skyshroud War Beast: selfPtB190A, combat.js. Trap Runner: activationPartB190A, activation-b64r.js.)
import { definitionFor, locateCardInGame, moveCard, parseCondition, conditionHolds } from './effects.js';
import { excessB114 } from './effects-b114.js';
import { shuffleLibrary } from './deck.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const subtypesOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014').slice(1).join(' ');
const namesOf = d => [String(d?.name || ''), ...String(d?.name || '').split(' // ')].map(n => n.trim().toLowerCase()).filter(Boolean);
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const ctrlOf = (c, p) => c.controllerId || p.playerId;
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));
const creatureNow = (game, c) => isType(definitionFor(game, c), 'Creature') || (c.temporaryEffects || []).some(e => e?.kind === 'animate' && (e.addTypes || []).includes('Creature'));
const phasing = d => /(?:^|\n|,\s*)\s*Phasing\b/i.test(String(d?.oracleText || '').replace(/\([^()]*\)/g, ''));
const player = (scope = 'player') => ({ kind: 'player', bind: 'player0', scope, label: scope === 'opponent' ? 'target opponent' : 'target player' });
const target = (scope, bind = 'target0') => ({ kind: 'target', bind, scope, label: scope });
const COLOR_WORD = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
const cap = s => `${s[0].toUpperCase()}${s.slice(1)}`;
const isSelf = (words, sourceName) => /^(?:SELF|this (?:creature|permanent|card))$/i.test(words) || (!!sourceName && [String(sourceName), String(sourceName).split(' // ')[0], String(sourceName).split(' // ')[0].split(',')[0]].some(n => n.toLowerCase() === words.toLowerCase()));

/** Whole-text readers. Returns a compile result or null. */
export function wholeB190A(text, compileFn, sourceName = '') {
  const s = norm(text);
  if (!s) return null;
  let m, r;
  // Donald Blake: the counters, then it loses its other creature types for the new ones (no duration).
  if ((m = s.match(/^put two \+1\/\+1 counters and a flying counter on (.+?)\. (?:He|She|It) becomes an? ([A-Z][a-z]+(?: [A-Z][a-z]+)*)$/i)) && isSelf(m[1], sourceName)) {
    const subs = m[2].split(' ');
    if (!subs.every(x => x === 'Hero' || CREATURE_TYPES.includes(x))) return null;   // Hero: the newest creature type
    return done([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 2 }, { kind: 'counter', bind: 'sourceId', counter: 'flying', amount: 1 },
      { kind: 'animate', bind: 'sourceId', addTypes: [], subtypes: subs, replaceSubtypes: true, keywords: [], colors: null, power: null, toughness: null, expires: null }]);
  }
  // Ghostfire: the card's colour (none) is already in its printed colours; only the other sentence does anything.
  if ((m = String(text).trim().match(/^(.+?) is colorless\.\n([^\n]+)$/)) && isSelf(m[1], sourceName) && m[2].startsWith(`${m[1]} deals `) && compileFn) {
    r = compileFn(m[2], { sourceName });
    return ok(r) ? r : null;
  }
  if ((m = s.match(/^(you may )?reveal your hand\. If you do, you win the game if you own a card named (.+?) in exile, in your hand, in your graveyard, and on the battlefield$/i)))
    return done([{ kind: 'b190A-four-zones', name: m[2], ...(m[1] ? { bind: 'may190A' } : {}) }], m[1] ? [{ kind: 'yes-no', bind: 'may190A', label: 'Reveal your hand?' }] : []);
  // Stangg: a token that is exiled when the source leaves, and the source is sacrificed when the token leaves.
  if ((m = s.match(/^(create .+? creature token)\. Exile that token when (.+?) leaves the battlefield\. Sacrifice \2 when that token leaves the battlefield$/i)) && isSelf(m[2], sourceName) && compileFn) {
    r = compileFn(`${cap(m[1])}.`, { sourceName });
    // The card's own name inside the token's name ("Stangg Twin") is put back.
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'create-token' && r.effects[0].amount === 1 && !r.requirements.length ? done([{ ...r.effects[0], name: String(r.effects[0].name || '').replace(/\b(?:SELFNAME|SELF)\b/g, String(sourceName).split(',')[0]) }, { kind: 'b190A-twin' }]) : null;
  }
  if ((m = s.match(/^(you may pay \{2\}\{B\}\. If you do, return a creature card at random from your graveyard to the battlefield)\. It gains flying, trample, and haste\. Exile that card at the beginning of your next end step\. If it would leave the battlefield, exile it instead of putting it anywhere else$/i)) && compileFn) {
    r = compileFn(`${m[1]}.`, { sourceName });
    return ok(r) && r.effects.length === 2 && r.effects[0].kind === 'may-pay' && r.effects[1].kind === 'b114-random-return' ? done([r.effects[0], { kind: 'b190A-raise-random', keywords: ['Flying', 'Trample', 'Haste'] }]) : null;
  }
  if (/^(?:Cast this spell only during combat\.\n)?you may put a nonwhite creature card from your hand onto the battlefield\. At the beginning of the next end step, return that creature to your hand$/i.test(s) && compileFn) {
    r = compileFn('You may put a nonwhite creature card from your hand onto the battlefield.', { sourceName });
    // Its hand-card filter does not read "nonwhite": the card is asked for here (gatherB190A) instead.
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'hand-to-battlefield-any' ? done([{ kind: 'b190A-deploy', bind: 'deploy190A' }]) : null;
  }
  // Archaic's Agony: the damage sentence is read as usual; then as many cards as the excess damage may be played.
  if ((m = s.match(/^(Converge — .+? deals X damage to target creature, where X is the number of colors of mana spent to cast this spell)\. Exile cards from the top of your library equal to the excess damage dealt to that creature this way\. You may play those cards until the end of your next turn$/i)) && compileFn) {
    r = compileFn(`${m[1]}.`, { sourceName });
    return ok(r) && r.effects.some(e => e.kind === 'damage') ? done([...r.effects, { kind: 'b190A-excess-impulse' }], r.requirements) : null;
  }
  if (/^destroy target land\. If that land was legendary, its controller sacrifices another land of their choice$/i.test(s))
    return done([{ kind: 'b190A-feast', bind: 'target0', pickBind: 'feast190A' }], [target('target land')]);
  if (/^target opponent reveals their hand\. You may choose a nonland card from it\. If you do, that player exiles that card\. If a nonblack card is exiled this way, exile a card from your hand$/i.test(s) && compileFn) {
    r = compileFn('Target opponent reveals their hand. You may choose a nonland card from it. If you do, that player exiles that card.', { sourceName });
    const e = r?.effects?.[0];
    return ok(r) && r.effects.length === 1 && e.kind === 'hand-pick-move' ? done([e, { kind: 'b190A-shriek', pickBind: e.cardsBind, ownBind: 'own190A' }], r.requirements) : null;
  }
  if (/^target opponent reveals their hand\. You choose a nonland card from it\. That player discards that card\. You may put a card that has an Adventure that player owns from exile into that player's graveyard$/i.test(s) && compileFn) {
    r = compileFn('Target opponent reveals their hand. You choose a nonland card from it. That player discards that card.', { sourceName });
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'hand-pick-move' ? done([...r.effects, { kind: 'b190A-adventure-gy', playerBind: r.effects[0].playerBind, pickBind: 'adventure190A' }], r.requirements) : null;
  }
  if (/^target opponent reveals their hand\. You may choose a nonland card from it\. If you do, that player discards that card\. If you don't, that player discards two cards$/i.test(s))
    return done([{ kind: 'b190A-nightsnare', playerBind: 'player0', pickBind: 'snare190A', elseBind: 'else190A' }], [player('opponent')]);
  if ((m = s.match(/^target player reveals three cards from their hand and you choose one of them\. That player discards that card\. Then if that player has more cards in hand than you, return (.+?) to its owner's hand$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b190A-pulse', playerBind: 'player0', revealBind: 'reveal190A', pickBind: 'pulse190A' }], [player()]);
  if (/^discard any number of cards\. Target player reveals their hand, then you choose a nonland card from it for each card discarded this way\. That player discards those cards$/i.test(s))
    return done([{ kind: 'b190A-rites', playerBind: 'player0', ownBind: 'own190A', pickBind: 'rites190A' }], [player()]);
  if (/^target opponent reveals their hand\. That player exiles a card from it, then you exile a card from it\. Repeat this process until all cards in that hand have been exiled\. That player returns the cards they exiled this way to their hand and puts the rest into their graveyard$/i.test(s))
    return done([{ kind: 'b190A-struggle', playerBind: 'player0', pickBind: 'struggle190A' }], [player('opponent')]);
  if (/^target player discards two cards\.\nMorbid — If a creature died this turn, instead that player reveals their hand, you choose two cards from it, then that player discards those cards$/i.test(s))
    return done([{ kind: 'b190A-morbid-discard', playerBind: 'player0', pickBind: 'morbid190A' }], [player()]);
  if (/^that player reveals their hand\. You choose a nonland card from it\. Search that player's graveyard, hand, and library for all cards with the same name as that card and exile them\. Then that player shuffles$/i.test(s))
    return done([{ kind: 'b190A-specter', pickBind: 'specter190A' }]);
  if (/^each opponent sacrifices an artifact creature and a nonartifact creature of their choice$/i.test(s))
    return done([{ kind: 'b190A-predicament', pickBind: 'predicament190A' }]);
  if (/^creatures you control get \+0\/\+2 until end of turn\.\nThreshold — If there are seven or more cards in your graveyard, choose a color\. Creatures you control also gain protection from the chosen color until end of turn$/i.test(s) && compileFn) {
    r = compileFn('Creatures you control get +0/+2 until end of turn.', { sourceName });
    return ok(r) && !r.requirements.length ? done([...r.effects, { kind: 'b190A-threshold-protect', colorBind: 'color190A' }]) : null;
  }
  if ((m = s.match(/^prevent the next (\d+) damage that would be dealt to target creature this turn\. For each 1 damage prevented this way, put a \+1\/\+1 counter on that creature$/i)))
    return done([{ kind: 'b190A-faith', bind: 'target0', amount: Number(m[1]) }], [target('target creature')]);
  if ((m = s.match(/^(?:You may exile a white card from your hand rather than pay this spell's mana cost\.\n)?(prevent the next \d+ damage that would be dealt to any target this turn)\. If it's a creature, put a \+0\/\+1 counter on it for each 1 damage prevented this way at the beginning of the next end step$/i)) && compileFn) {
    r = compileFn(`${cap(m[1])}.`, { sourceName });
    const e = r?.effects?.[0];
    return ok(r) && r.effects.length === 1 && e.kind === 'prevent-damage' && r.requirements.length === 1 ? done([{ ...e, countPrevented: true },
      { kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b190A-scar-counters', bind: e.bind, amount: { kind: 'b101-prevented', bind: e.bind } }], requirements: [] }], r.requirements) : null;
  }
  if ((m = s.match(/^choose flying, first strike, trample, or rampage 3\. (.+?) gains that ability until your next upkeep$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b190A-gain-choice', bind: 'ability190A', choices: ['Flying', 'First strike', 'Trample', 'Rampage 3'] }]);
  if (/^creatures of the creature type of your choice attack this turn if able$/i.test(s))
    return done([{ kind: 'b190A-type-attacks', bind: 'type190A' }]);
  if (/^mill seven cards\. At the beginning of the next end step, exile seven cards from your graveyard$/i.test(s))
    return done([{ kind: 'mill', scope: 'you', amount: 7 }, { kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b190A-exile-own-gy', amount: 7, pickBind: 'gy190A' }], requirements: [] }]);
  if (/^simultaneously, all phased-out creatures phase in and all creatures with phasing phase out$/i.test(s))
    return done([{ kind: 'b190A-time-and-tide' }]);
  if (/^destroy all non-Wall creatures blocking enchanted creature$/i.test(s))
    return done([{ kind: 'b190A-coils' }]);
  if ((m = s.match(/^(return target white or black creature card from your graveyard to the battlefield)\. That creature gains "(Cumulative upkeep \{2\})\." If the creature would leave the battlefield, exile it instead of putting it anywhere else$/i)) && compileFn) {
    r = compileFn(`${cap(m[1])}.`, { sourceName });
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'return-from-graveyard' ? done([r.effects[0], { kind: 'b190A-gains-upkeep', text: m[2] }, { kind: 'mark-exile-if-leaves' }], r.requirements) : null;
  }
  return null;
}

/** keyword-triggers-b49.js: keyword lines a permanent has been given (Gabriel Angelfire's rampage, Dreams of the Dead's cumulative upkeep). */
export function grantedKeywordTextB190A(card) {
  const lines = (card?.temporaryEffects || []).flatMap(e => e?.kind === 'b190A-keyword-text' ? [e.text] : e?.kind === 'keyword' && /^Rampage \d+$/.test(e.keyword || '') ? [e.keyword] : []);
  return lines.length ? `\n${lines.join('\n')}` : '';
}

/** combat.js: the two "chosen player" power/toughness lines. */
export function selfPtB190A(game, card, def) {
  const m = String(def?.oracleText || '').match(/(?:^|\n)[^\n]*?'s power and toughness are each equal to the number of (cards in the chosen player's hand|nonbasic lands the chosen player controls)\./i);
  if (!m) return 0;
  const p = playerOf(game, card?.chosenPlayerId);
  if (!p) return 0;
  if (/^cards/i.test(m[1])) return (p.deck?.hand || []).length;
  return fieldOf(game).filter(({ c, p: holder }) => { const d = definitionFor(game, c); return !c.phasedOut && ctrlOf(c, holder) === p.playerId && isType(d, 'Land') && !isType(d, 'Basic'); }).length;
}
export const STATIC_B190A = /^[^\n.]*?'s power and toughness are each equal to the number of (?:cards in the chosen player's hand|nonbasic lands the chosen player controls)\.$/i;

/** activation-b64r.js: one "Activate only …" part. */
export function activationPartB190A(part) {
  if (!/^during combat after blockers are declared$/i.test(part)) return null;
  return g => ((g.phase === 'declare-blockers' && !(g.flow?.blocks?.pending || []).length) || g.phase === 'combat-damage' || g.phase === 'end-combat') ? null : 'Only during combat after blockers are declared.';
}

/** ops.js, as the spell or ability resolves: the choices made during resolution. */
export function gatherB190A(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b190A-'))) {
    const source = top.name || top.sourceName || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const one = (key, who, prompt, options, extra = {}) => ask(`b190A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    const many = (key, who, prompt, options, min, max) => ask(`b190A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-many', private: true, source, title: source, prompt, options, min, max }));
    /** Exactly n of `cards` picked by `who` (all of them without asking when there are no more). */
    const exactly = (key, who, prompt, cards, n) => n <= 0 ? [] : cards.length <= n ? cards.map(c => c.instanceId) : [].concat(many(key, who, prompt, cards.map(opt), n, n) || []);
    const hand = p => (p?.deck?.hand || []).filter(c => c.instanceId !== bindings.sourceId);
    const them = playerOf(game, bindings[e.playerBind]);
    const nonland = p => hand(p).filter(c => !isType(definitionFor(game, c), 'Land'));
    switch (e.kind) {
      case 'b190A-feast': {
        const h = onField(game, bindings[e.bind]);
        if (!h) break;
        bindings.legendary190A = isType(definitionFor(game, h.card), 'Legendary');
        const who = playerOf(game, ctrlOf(h.card, h.player));
        if (!bindings.legendary190A || !who) break;
        const lands = fieldOf(game).filter(({ c, p }) => ctrlOf(c, p) === who.playerId && c.instanceId !== h.card.instanceId && !c.phasedOut && isType(definitionFor(game, c), 'Land')).map(x => x.c);
        bindings[e.pickBind] = lands.length > 1 ? one('feast', who, 'Sacrifice another land.', lands.map(opt), { private: false }) : lands[0]?.instanceId || null;
        break;
      }
      case 'b190A-shriek': {
        const picked = [].concat(bindings[e.pickBind] || [])[0];
        const h = picked && locateCardInGame(game, picked);
        if (!h || (definitionFor(game, h.card)?.colors || []).includes('B')) break;
        const mine = hand(you);
        bindings[e.ownBind] = mine.length > 1 ? one('shriek', you, 'Exile a card from your hand.', mine.map(opt)) : mine[0]?.instanceId || null;
        break;
      }
      case 'b190A-deploy': {
        const rows = hand(you).filter(c => { const d = definitionFor(game, c); return isType(d, 'Creature') && !(d?.colors || []).includes('W'); });
        if (rows.length) bindings[e.bind] = one('deploy', you, 'You may put a nonwhite creature card onto the battlefield.', rows.map(opt), { allowNone: true, noneLabel: 'None' });
        break;
      }
      case 'b190A-adventure-gy': {
        if (!them) break;
        const rows = (them.deck?.exile || []).filter(c => definitionFor(game, c)?.layout === 'adventure');
        if (rows.length) bindings[e.pickBind] = one('adventure', you, `You may put a card with an Adventure from ${them.displayName}'s exile into their graveyard.`, rows.map(opt), { allowNone: true, noneLabel: 'None', private: false });
        break;
      }
      case 'b190A-nightsnare': {
        if (!them) break;
        const rows = nonland(them);
        const got = rows.length ? one('snare', you, `${them.displayName}'s hand: you may choose a nonland card to discard. If you don't, they discard two cards.`, rows.map(opt), { allowNone: true, noneLabel: 'None' }) : null;
        if (rows.some(c => c.instanceId === got)) bindings[e.pickBind] = [got];
        else bindings[e.elseBind] = exactly('snare-two', them, 'Discard two cards.', hand(them), 2);
        break;
      }
      case 'b190A-pulse': {
        if (!them || !hand(them).length) break;
        const shown = exactly('pulse-reveal', them, 'Reveal three cards.', hand(them), 3);
        bindings[e.revealBind] = shown;
        const rows = hand(them).filter(c => shown.includes(c.instanceId));
        bindings[e.pickBind] = rows.length > 1 ? one('pulse', you, `Choose a card ${them.displayName} discards.`, rows.map(opt)) : rows[0]?.instanceId || null;
        break;
      }
      case 'b190A-rites': {
        if (!them) break;
        const mine = hand(you);
        const gone = mine.length ? [].concat(many('rites-own', you, 'Discard any number of cards.', mine.map(opt), 0, mine.length) || []) : [];
        bindings[e.ownBind] = gone;
        // What the target still holds once those cards are gone (you may target yourself).
        const rows = nonland(them).filter(c => !gone.includes(c.instanceId));
        bindings[e.pickBind] = exactly('rites', you, `Choose ${Math.min(gone.length, rows.length)} nonland card(s) from ${them.displayName}'s hand.`, rows, Math.min(gone.length, rows.length));
        break;
      }
      case 'b190A-struggle': {
        if (!them) break;
        let left = hand(them);
        const theirs = [], yours = [];
        for (let i = 0; left.length; i++) {
          const who = i % 2 ? you : them;
          const id = left.length > 1 ? one(`struggle:${i}`, who, `Exile a card from ${who === them ? 'your hand' : `${them.displayName}'s hand`}.`, left.map(opt)) : left[0].instanceId;
          const card = left.find(c => c.instanceId === id) || left[0];
          (i % 2 ? yours : theirs).push(card.instanceId);
          left = left.filter(c => c !== card);
        }
        bindings[e.pickBind] = { theirs, yours };
        break;
      }
      case 'b190A-morbid-discard': {
        if (!them) break;
        const cond = parseCondition('a creature died this turn');
        const morbid = !!cond && !!conditionHolds(game, you.playerId, cond, bindings);
        bindings[e.pickBind] = exactly('morbid', morbid ? you : them, morbid ? `Choose two cards ${them.displayName} discards.` : 'Discard two cards.', hand(them), 2);
        break;
      }
      case 'b190A-specter': {
        const p = playerOf(game, bindings.eventPlayer);
        if (!p) break;
        const rows = nonland(p);
        if (rows.length) bindings[e.pickBind] = rows.length > 1 ? one('specter', you, `${p.displayName}'s hand: choose a nonland card.`, rows.map(opt)) : rows[0].instanceId;
        break;
      }
      case 'b190A-predicament': {
        const picks = [];
        for (const p of living(game).filter(q => q.playerId !== you.playerId)) {
          const creatures = fieldOf(game).filter(({ c, p: holder }) => ctrlOf(c, holder) === p.playerId && !c.phasedOut && creatureNow(game, c)).map(x => x.c);
          for (const [key, fits, word] of [['art', c => isType(definitionFor(game, c), 'Artifact'), 'an artifact creature'], ['non', c => !isType(definitionFor(game, c), 'Artifact'), 'a nonartifact creature']]) {
            const rows = creatures.filter(fits);
            if (rows.length) picks.push(rows.length > 1 ? one(`sac-${key}:${p.playerId}`, p, `Sacrifice ${word}.`, rows.map(opt), { private: false }) : rows[0].instanceId);
          }
        }
        bindings[e.pickBind] = picks.filter(Boolean);
        break;
      }
      case 'b190A-threshold-protect':
        if ((you.deck?.graveyard || []).filter(c => c.instanceId !== bindings.sourceId).length >= 7)
          bindings[e.colorBind] = one('color', you, 'Choose a color.', Object.entries(COLOR_WORD).map(([id, w]) => ({ id, label: cap(w) })), { private: false });
        break;
      case 'b190A-gain-choice':
        bindings[e.bind] = one('ability', you, 'Choose the ability to gain.', e.choices.map(c => ({ id: c, label: c })), { private: false });
        break;
      case 'b190A-type-attacks': {
        const seen = new Set(fieldOf(game).filter(({ c }) => creatureNow(game, c)).flatMap(({ c }) => subtypesOf(definitionFor(game, c)).split(/\s+/)).filter(t => CREATURE_TYPES.includes(t)));
        bindings[e.bind] = one('type', you, 'Choose a creature type.', [...seen, ...CREATURE_TYPES.filter(t => !seen.has(t))].map(t => ({ id: t, label: t })), { private: false });
        break;
      }
      case 'b190A-exile-own-gy':
        bindings[e.pickBind] = exactly('gy', you, `Exile ${e.amount} cards from your graveyard.`, you.deck?.graveyard || [], e.amount);
        break;
      default: break;
    }
  }
}

export function applyB190A(game, controllerId, effect, bindings, notes, run, emit) {
  const you = playerOf(game, controllerId);
  const them = playerOf(game, bindings[effect.playerBind]);
  const list = v => [].concat(v || []).filter(Boolean);
  const inZone = (p, zone, id) => (p?.deck?.[zone] || []).some(c => c.instanceId === id);
  const discard = (p, ids) => {
    const real = list(ids).filter(id => inZone(p, 'hand', id));
    if (!real.length) return;
    bindings.cards190A = real;
    run([{ kind: 'discard', scope: 'you', amount: real.length, cardsBind: 'cards190A' }], p.playerId);
  };
  const exileFrom = (p, zone, ids) => { let n = 0; for (const id of list(ids)) if (inZone(p, zone, id)) { moveCard(game, id, 'exile', { onEvent: emit }); n++; } return n; };
  switch (effect.kind) {
    case 'b190A-four-zones': {
      if (effect.bind && !bindings[effect.bind]) return;
      const same = c => namesOf(definitionFor(game, c)).includes(effect.name.toLowerCase());
      const has = zone => (you?.deck?.[zone] || []).some(same);
      const field = fieldOf(game).some(({ c, p }) => (c.ownerId || p.playerId) === controllerId && !c.phasedOut && same(c));
      notes.push(`${you.displayName} reveals their hand.`);
      if (has('exile') && has('hand') && has('graveyard') && field) run([{ kind: 'game-result', win: true }]);
      return;
    }
    case 'b190A-twin': {
      const twin = list(bindings.lastCreated).at(-1);
      const src = bindings.sourceId;
      if (!twin || !onField(game, twin)) return;
      const srcHit = locateCardInGame(game, src);
      const sourceDefinitionId = srcHit?.card?.definitionId || null;
      const sourceName = srcHit ? nameOf(game, srcHit.card) : 'Delayed effect';
      const entry = (watched, fx) => ({ id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, when: { event: 'leaves-battlefield', b190A: { cardId: watched } }, effects: [fx], requirements: [], sourceId: src, sourceDefinitionId, sourceName });
      game.delayedTriggers = [...(game.delayedTriggers || []),
        ...(onField(game, src) ? [entry(src, { kind: 'exile-ids', ids: [twin] })] : []),
        entry(twin, { kind: 'sacrifice-ids', ids: [src] })];
      return;
    }
    case 'b190A-raise-random': {
      const pool = (you?.deck?.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature'));
      if (!pool.length) { notes.push('There is no creature card to return.'); return; }
      const id = pool[Math.floor(Math.random() * pool.length)].instanceId;
      moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
      const h = onField(game, id);
      if (!h) return;
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []), ...effect.keywords.map(keyword => ({ kind: 'keyword', keyword, enabled: true })), { kind: 'exile-if-leaves' }];
      notes.push(`${nameOf(game, h.card)} returns to the battlefield.`);
      run([{ kind: 'delay', when: { event: 'end-step', whose: 'owner', sameTurn: true }, effects: [{ kind: 'exile-ids', ids: [id] }], requirements: [] }]);
      return;
    }
    case 'b190A-deploy': {
      const id = list(bindings[effect.bind])[0];
      if (!id || !inZone(you, 'hand', id)) { notes.push('No creature card was put onto the battlefield.'); return; }
      moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
      const h = onField(game, id);
      if (!h) return;
      notes.push(`${nameOf(game, h.card)} is put onto the battlefield.`);
      run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'bounce-ids', ids: [id] }], requirements: [] }]);
      return;
    }
    case 'b190A-excess-impulse': {
      const n = excessB114(game, bindings);
      if (n > 0) run([{ kind: 'impulse', amount: n, until: 'next-turn', castOnly: false, free: false, chooseBind: null, libPlayer: null }]);
      return;
    }
    case 'b190A-feast': {
      if (!onField(game, bindings[effect.bind])) return;
      run([{ kind: 'destroy', bind: effect.bind }]);
      const id = list(bindings[effect.pickBind])[0];
      if (bindings.legendary190A && id && onField(game, id)) run([{ kind: 'sacrifice-ids', ids: [id] }]);
      return;
    }
    case 'b190A-shriek': exileFrom(you, 'hand', list(bindings[effect.ownBind]).slice(0, 1)); return;
    case 'b190A-adventure-gy': {
      const id = list(bindings[effect.pickBind])[0];
      if (id && inZone(them, 'exile', id)) { notes.push(`${nameOf(game, locateCardInGame(game, id).card)} is put into ${them.displayName}'s graveyard.`); moveCard(game, id, 'graveyard', { onEvent: emit }); }
      return;
    }
    case 'b190A-nightsnare': if (them) discard(them, list(bindings[effect.pickBind]).length ? bindings[effect.pickBind] : bindings[effect.elseBind]); return;
    case 'b190A-pulse': {
      if (!them) return;
      discard(them, bindings[effect.pickBind]);
      const count = p => (p.deck?.hand || []).filter(c => c.instanceId !== bindings.sourceId).length;
      if (count(them) > count(you)) run([{ kind: 'bounce', bind: 'sourceId' }]);
      return;
    }
    case 'b190A-rites': if (them) { discard(you, bindings[effect.ownBind]); discard(them, bindings[effect.pickBind]); } return;
    case 'b190A-morbid-discard': if (them) discard(them, bindings[effect.pickBind]); return;
    case 'b190A-struggle': {
      const got = bindings[effect.pickBind];
      if (!them || !got) return;
      const exiled = [...got.theirs, ...got.yours].filter(id => inZone(them, 'hand', id));
      exileFrom(them, 'hand', exiled);
      for (const id of exiled) if (inZone(them, 'exile', id)) moveCard(game, id, got.theirs.includes(id) ? 'hand' : 'graveyard', { onEvent: emit });
      notes.push(`${them.displayName} gets ${got.theirs.length} card(s) back; ${got.yours.length} go to their graveyard.`);
      return;
    }
    case 'b190A-specter': {
      const p = playerOf(game, bindings.eventPlayer);
      const id = list(bindings[effect.pickBind])[0];
      const h = p && id && inZone(p, 'hand', id) ? locateCardInGame(game, id) : null;
      if (!h) return;
      const names = namesOf(definitionFor(game, h.card));
      const same = c => namesOf(definitionFor(game, c)).some(n => names.includes(n));
      const label = nameOf(game, h.card);
      let n = 0;
      for (const zone of ['graveyard', 'hand']) n += exileFrom(p, zone, (p.deck?.[zone] || []).filter(same).map(c => c.instanceId));
      n += exileFrom(p, 'remainingLibrary', (p.deck?.remainingLibrary || []).filter(same).map(c => c.instanceId));
      shuffleLibrary(p.deck);
      notes.push(`${n} card(s) named ${label} are exiled.`);
      return;
    }
    case 'b190A-predicament': {
      const ids = list(bindings[effect.pickBind]).filter(id => onField(game, id));
      if (ids.length) run([{ kind: 'sacrifice-ids', ids }]);
      return;
    }
    case 'b190A-threshold-protect': {
      const word = COLOR_WORD[bindings[effect.colorBind]];
      if (word) run([{ kind: 'grant-keyword-each', scope: 'you', filter: 'creature', keyword: `protection from ${word}`, expires: 'cleanup' }]);
      return;
    }
    case 'b190A-faith': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) return;
      game.damagePrevention = game.damagePrevention || [];
      game.damagePrevention.push({ targetId: h.card.instanceId, amount: effect.amount, expires: 'cleanup', countersB190A: '+1/+1' });
      notes.push(`The next ${effect.amount} damage to ${nameOf(game, h.card)} is prevented, with a +1/+1 counter for each.`);
      return;
    }
    case 'b190A-scar-counters': {
      const id = effect.targetId || bindings[effect.bind];
      const h = onField(game, id);
      const n = Math.max(0, Number((game.preventedCount || {})[`${game.turnNumber}:${id}`] || 0));
      if (h && n && creatureNow(game, h.card)) run([{ kind: 'counter', targetId: id, counter: '+0/+1', amount: n }]);
      return;
    }
    case 'b190A-gain-choice': {
      const h = onField(game, bindings.sourceId);
      const k = bindings[effect.bind];
      if (!h || !effect.choices.includes(k)) return;
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'keyword', keyword: k, enabled: true, expires: `turn-start:${controllerId}` }];
      notes.push(`${nameOf(game, h.card)} gains ${k.toLowerCase()} until your next upkeep.`);
      return;
    }
    case 'b190A-type-attacks': {
      const type = bindings[effect.bind];
      if (!CREATURE_TYPES.includes(type)) return;
      const has = c => { const d = definitionFor(game, c); return new RegExp(`\\b${type}\\b`).test(subtypesOf(d)) || /(?:^|\n)Changeling\b/.test(String(d?.oracleText || '')) || (c.temporaryEffects || []).some(e => e?.kind === 'animate' && (e.subtypes || []).includes(type)); };
      for (const { c } of fieldOf(game).filter(x => creatureNow(game, x.c) && has(x.c))) run([{ kind: 'combat-restriction', targetId: c.instanceId, restriction: 'must-attack', expires: 'cleanup' }]);
      return;
    }
    case 'b190A-exile-own-gy': exileFrom(you, 'graveyard', bindings[effect.pickBind]); return;
    case 'b190A-time-and-tide': {
      const out = fieldOf(game).filter(({ c }) => creatureNow(game, c) && phasing(definitionFor(game, c))).map(x => x.c.instanceId);
      // The phased-out creatures, with the Auras and Equipment that left with them.
      const back = [];
      for (const p of game.players) for (const c of p.deck?.phasedOut || []) if (creatureNow(game, c)) back.push(c.instanceId);
      for (const p of game.players) for (const c of p.deck?.phasedOut || []) if (!back.includes(c.instanceId) && back.includes(c.attachedTo)) back.push(c.instanceId);
      if (out.length) { bindings.out190A = out; run([{ kind: 'phase-out', bind: 'out190A' }]); }
      let n = 0;
      for (const p of game.players) for (const c of [...(p.deck?.phasedOut || [])]) {
        if (!back.includes(c.instanceId)) continue;
        p.deck.phasedOut.splice(p.deck.phasedOut.indexOf(c), 1);
        delete c.phasedOut;
        p.deck.battlefield.push(c);
        emit({ type: 'phased-in', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: ctrlOf(c, p) });
        n++;
      }
      if (n) notes.push(`${n} permanent(s) phase in.`);
      return;
    }
    case 'b190A-coils': {
      const host = bindings.attachedB190A || onField(game, bindings.sourceId)?.card.attachedTo;
      if (!host) return;
      const ids = [...new Set(Object.values(game.combatState?.blocks || {}).flatMap(b => (b.assignments || []).filter(a => a.attackerId === host).map(a => a.blockerId)))]
        .filter(id => { const h = onField(game, id); if (!h) return false; const d = definitionFor(game, h.card); return !/\bWall\b/.test(subtypesOf(d)) && !/(?:^|\n)Changeling\b/.test(String(d?.oracleText || '')); });
      if (ids.length) { bindings.coils190A = ids; run([{ kind: 'destroy-many', bind: 'coils190A' }]); }
      return;
    }
    case 'b190A-gains-upkeep': {
      for (const id of bindings.lastMoved || []) { const h = onField(game, id); if (h) h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'b190A-keyword-text', text: effect.text }]; }
      return;
    }
    default: return;
  }
}

/** triggers.js dueDelayedTriggers: "… when that permanent leaves the battlefield" (Stangg and Stangg Twin). */
export function dueB190A(game, d, event) {
  const w = d?.when?.b190A;
  if (!w) return null;
  const hit = event?.type === 'leaves-battlefield' && event.sourceId === w.cardId;
  return { due: hit, keep: !hit };
}
