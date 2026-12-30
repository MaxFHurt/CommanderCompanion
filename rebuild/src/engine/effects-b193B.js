// Card rules batch 83 (agent B, fifth pass): popular cards still by hand. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
import { definitionFor, locateCardInGame, moveCard, checkLethal } from './effects.js';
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
  // Sword of the Paruns
  if (/^(?:you may )?tap or untap equipped creature$/i.test(s)) return done([{ kind: 'b193B-paruns', bind: 'paruns193B' }]);
  // Prismari Charm: "one or two targets" is one at least.
  if ((m = s.match(/^(.+?) deals (\d+) damage to each of one or two targets$/i)) && self(m[1])) {
    const a = c(`${sourceName} deals ${m[2]} damage to each of up to two targets.`);
    return ok(a) && a.requirements.length === 1 && a.requirements[0].kind === 'multi-target' ? done(a.effects, [{ ...a.requirements[0], min: 1, label: 'Choose one or two targets' }]) : null;
  }
  // Magma Opus: the last line is its ability from the hand (legal.js offers it), never part of the spell.
  if ((m = s.match(/^(magma opus deals 4 damage divided .+? draw two cards\.) \{u\/r\}\{u\/r\}, discard this card: create a treasure token$/i))) {
    const a = c(m[1]);
    return ok(a) ? a : null;
  }
  // Cache Grab
  if (/^mill four cards\. you may put a permanent card from among the cards milled this way into your hand\. if you control a squirrel or returned a squirrel card to your hand this way, create a food token$/i.test(s)) {
    const a = c('Mill four cards. You may put a permanent card from among them into your hand.'), food = c('Create a Food token.');
    return ok(a) && ok(food) && a.effects.length === 1 && a.effects[0].kind === 'dig'
      ? done([{ kind: 'b193B-hand-before' }, ...a.effects, { kind: 'b193B-squirrel', food: food.effects }], a.requirements) : null;
  }
  // Reflector Mage: the name is read before the creature leaves.
  if ((m = s.match(/^(return target creature an opponent controls to its owner's hand)\. that creature's owner can't cast spells with the same name as that creature until your next turn$/i))) {
    const a = c(`${m[1]}.`);
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'bounce' && a.requirements.length === 1 ? done([{ kind: 'b193B-name-lock', bind: a.requirements[0].bind }, ...a.effects], a.requirements) : null;
  }
  // Heartless Act (second mode)
  if (/^remove up to three counters from target creature$/i.test(s))
    return done([{ kind: 'b193B-strip', bind: 'target0', picks: 'strip193B' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);
  // Perplex
  if (/^counter target spell unless its controller discards their hand$/i.test(s)) {
    const a = c('Counter target spell.');
    return ok(a) && a.requirements.length === 1 ? done([{ kind: 'b193B-perplex', bind: 'plex193B', targetBind: a.requirements[0].bind, counter: a.effects }], a.requirements) : null;
  }
  // Cream of the Crop
  if ((m = s.match(/^(you may )?look at the top x cards of your library, where x is that creature's power\. if you do, put one of those cards on top of your library and the rest on the bottom of your library in any order$/i)))
    return done([{ kind: 'b193B-crop', bind: 'crop193B', may: !!m[1] }]);
  // Sauron's Ransom
  if (/^choose an opponent\. they look at the top four cards of your library and separate them into a face-down pile and a face-up pile\. put one pile into your hand and the other into your graveyard\. the ring tempts you$/i.test(s)) {
    const ring = c('The Ring tempts you.');
    return ok(ring) && !ring.requirements.length ? done([{ kind: 'b193B-ransom', bind: 'ransom193B' }, ...ring.effects]) : null;
  }
  // Reluctant Role Model
  if (/^(?:at the beginning of your second main phase, )?if this creature is tapped, put a flying, lifelink, or \+1\/\+1 counter on it$/i.test(s)) {
    const a = c('If this creature is tapped, put a +1/+1 counter on it.');
    return ok(a) && a.effects.length === 2 && a.effects[0].kind === 'condition' && a.effects[1].kind === 'counter' && !a.requirements.length
      ? done([a.effects[0], { kind: 'b193B-role', bind: 'role193B', put: a.effects[1] }]) : null;
  }
  // Shadow, Mysterious Assassin
  if (/^(?:you may )?sacrifice another nonland permanent\. if you do, draw two cards and each opponent loses life equal to the mana value of the sacrificed permanent$/i.test(s)) {
    const a = c('Draw two cards.');
    return ok(a) && !a.requirements.length ? done([{ kind: 'b193B-shadow', bind: 'shadow193B', draw: a.effects }]) : null;
  }
  // Star Athlete
  if ((m = s.match(/^choose up to one target nonland permanent\. its controller may sacrifice it\. if they don't, (.+?) deals 5 damage to that player$/i)) && (self(m[1]) || /^this creature$/i.test(m[1])))
    return done([{ kind: 'b193B-athlete', bind: 'athlete193B', targetBind: 'target0', sourceName }], [{ kind: 'target', bind: 'target0', scope: 'target nonland permanent', label: 'up to one target nonland permanent', optional: true }]);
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
      case 'b193B-paruns': {
        const sword = onField(game, top.sourceId), h = sword && onField(game, sword.card.attachedTo);
        bindings[e.bind] = h ? one('paruns', you, `${nameOf(game, h.card)} is ${h.card.tapped ? 'tapped' : 'untapped'}.`, [{ id: 'none', label: 'Leave it' }, h.card.tapped ? { id: 'untap', label: 'Untap it' } : { id: 'tap', label: 'Tap it' }]) || 'none' : 'none';
        break;
      }
      case 'b193B-strip': {
        const h = onField(game, bindings[e.bind]);
        const rows = h ? Object.entries(h.card.counters || {}).flatMap(([kind, n]) => Array.from({ length: Math.min(3, Math.max(0, Number(n))) }, (_, i) => ({ id: `${kind}#${i}`, label: `${kind} counter`, sub: nameOf(game, h.card) }))) : [];
        bindings[e.picks] = many('strip', you, 'Remove up to three counters.', rows, 0, Math.min(3, rows.length));
        break;
      }
      case 'b193B-perplex': {
        const spell = (game.stack || []).find(x => x.id === bindings[e.targetBind]), them = spell && playerOf(game, spell.controllerId);
        if (!them) break;
        const n = (them.deck.hand || []).length;
        bindings[e.bind] = one('plex', them, `${them.displayName}: discard your hand (${n} card${n === 1 ? '' : 's'}), or your spell is countered.`, [{ id: 'counter', label: 'Let it be countered' }, { id: 'discard', label: 'Discard your hand' }]) || 'counter';
        break;
      }
      case 'b193B-crop': {
        const h = bindings.eventCard ? locateCardInGame(game, bindings.eventCard) : null;
        const n = h ? Math.max(0, powerOf(game, h.card)) : 0;
        const cards = (you.deck.remainingLibrary || []).slice(0, n);
        if (!cards.length) break;
        if (e.may && one('crop:may', you, `Look at the top ${cards.length} card${cards.length === 1 ? '' : 's'} of your library?`, [{ id: 'yes', label: 'Look' }, { id: 'no', label: 'Don\u2019t' }]) !== 'yes') break;
        bindings[e.bind] = { seen: cards.map(x => x.instanceId), top: one('crop:top', you, 'Which card goes on top? The rest go to the bottom.', cards.map(x => opt(game, x, 'Top of your library')), { private: true }) || cards[0].instanceId };
        break;
      }
      case 'b193B-ransom': {
        const cards = (you.deck.remainingLibrary || []).slice(0, 4);
        const rows = opponents().map(p => ({ id: p.playerId, label: p.displayName, playerId: p.playerId }));
        if (!cards.length || !rows.length) break;
        const them = playerOf(game, rows.length === 1 ? rows[0].id : one('ransom:who', you, 'Choose the opponent who splits the cards.', rows) || rows[0].id);
        const down = many('ransom:split', them, `${them.displayName}: choose the cards for the face-down pile; the rest are face up.`, cards.map(x => opt(game, x, `Top of ${you.displayName}'s library`)), 0, cards.length, { private: true });
        const up = cards.filter(x => !down.includes(x.instanceId));
        const piles = [{ id: 'down', label: `Face-down pile (${down.length} card${down.length === 1 ? '' : 's'})` }, { id: 'up', label: `Face-up pile: ${up.map(x => nameOf(game, x)).join(', ') || 'no cards'}` }];
        const which = one('ransom:pile', you, 'Which pile goes to your hand? The other goes to your graveyard.', piles) || 'up';
        const ids = up.map(x => x.instanceId);
        bindings[e.bind] = which === 'down' ? { hand: down, graveyard: ids } : { hand: ids, graveyard: down };
        break;
      }
      case 'b193B-role':
        bindings[e.bind] = one('role', you, 'Which counter?', [{ id: '+1/+1', label: '+1/+1 counter' }, { id: 'flying', label: 'Flying counter' }, { id: 'lifelink', label: 'Lifelink counter' }]) || '+1/+1';
        break;
      case 'b193B-shadow': {
        const cards = permanents(you).filter(x => x.instanceId !== top.sourceId && (x.faceDownKind || !isType(definitionFor(game, x), 'Land')));
        bindings[e.bind] = cards.length ? one('shadow', you, 'You may sacrifice another nonland permanent.', cards.map(x => opt(game, x, 'Battlefield')), { allowNone: true, noneLabel: 'Don\u2019t sacrifice' }) : null;
        break;
      }
      case 'b193B-athlete': {
        const h = onField(game, bindings[e.targetBind]);
        if (!h) break;
        const them = playerOf(game, h.card.controllerId || h.player.playerId);
        bindings[e.bind] = one('athlete', them, `${them.displayName}: sacrifice ${nameOf(game, h.card)}, or take 5 damage.`, [{ id: 'keep', label: 'Take 5 damage' }, { id: 'sacrifice', label: `Sacrifice ${nameOf(game, h.card)}` }]) || 'keep';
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
    case 'b193B-paruns': {
      const sword = onField(game, bindings.sourceId), h = sword && onField(game, sword.card.attachedTo), what = bindings[effect.bind];
      if (h && (what === 'tap' || what === 'untap')) run([{ kind: what, targetId: h.card.instanceId }]);
      return;
    }
    case 'b193B-hand-before':
      bindings.handB193B = (me.deck.hand || []).map(x => x.instanceId);
      return;
    case 'b193B-squirrel': {
      const squirrel = x => { if (x.faceDownKind) return false; const d = definitionFor(game, x); return /\bSquirrel\b/.test(String(d?.typeLine || '')) || /(?:^|\n)Changeling\b/i.test(d?.oracleText || ''); };
      const returned = (me.deck.hand || []).some(x => !(bindings.handB193B || []).includes(x.instanceId) && squirrel(x));
      const controls = permanents(me).some(x => !x.faceDownKind && (squirrel(x) && (isType(definitionFor(game, x), 'Creature') || /\bSquirrel\b/.test(definitionFor(game, x).typeLine))));
      if (returned || controls) run(effect.food);
      return;
    }
    case 'b193B-name-lock': {
      const h = onField(game, bindings[effect.bind]);
      if (!h || h.card.faceDownKind) return;
      const name = definitionFor(game, h.card)?.name, owner = h.card.ownerId || h.player.playerId;
      if (name) { game.nameLocksB193B = [...(game.nameLocksB193B || []), { playerId: owner, name, casterId: controllerId, since: Number(game.turnNumber) }]; notes.push(`${playerOf(game, owner)?.displayName || 'That player'} can't cast spells named ${name} until ${me.displayName}'s next turn.`); }
      return;
    }
    case 'b193B-strip': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) return;
      const removed = {};
      for (const id of bindings[effect.picks] || []) {
        const kind = id.slice(0, id.lastIndexOf('#'));
        if (Number(h.card.counters?.[kind] || 0) < 1) continue;
        h.card.counters[kind] -= 1; if (!h.card.counters[kind]) delete h.card.counters[kind];
        removed[kind] = (removed[kind] || 0) + 1;
      }
      for (const [kind, n] of Object.entries(removed)) notes.push(`${n} ${kind} counter${n === 1 ? '' : 's'} removed from ${nameOf(game, h.card)}.`);
      if (Object.keys(removed).length) checkLethal(game, h.card.instanceId, notes, bindings);
      return;
    }
    case 'b193B-perplex': {
      const spell = (game.stack || []).find(x => x.id === bindings[effect.targetBind]);
      if (!spell) return;
      if (bindings[effect.bind] !== 'discard') { run(effect.counter); return; }
      const them = playerOf(game, spell.controllerId), ids = (them.deck.hand || []).map(x => x.instanceId);
      if (ids.length) run([{ kind: 'discard', playerId: them.playerId, amount: ids.length, cardIds: ids }]);
      notes.push(`${them.displayName} discards their hand; the spell is not countered.`);
      return;
    }
    case 'b193B-crop': {
      const plan = bindings[effect.bind];
      if (!plan) return;
      const lib = me.deck.remainingLibrary;
      const taken = plan.seen.map(id => lib.find(x => x.instanceId === id)).filter(Boolean);
      for (const x of taken) lib.splice(lib.indexOf(x), 1);
      lib.push(...taken.filter(x => x.instanceId !== plan.top));
      const first = taken.find(x => x.instanceId === plan.top);
      if (first) lib.unshift(first);
      notes.push(`${me.displayName} puts one card on top of their library and the rest on the bottom.`);
      return;
    }
    case 'b193B-ransom': {
      const plan = bindings[effect.bind];
      if (!plan) return;
      for (const id of plan.hand) move(id, 'hand');
      for (const id of plan.graveyard) move(id, 'graveyard');
      notes.push(`${me.displayName} puts ${plan.hand.length} card${plan.hand.length === 1 ? '' : 's'} into their hand and ${plan.graveyard.length} into their graveyard.`);
      return;
    }
    case 'b193B-role':
      run([{ ...effect.put, counter: bindings[effect.bind] || '+1/+1' }]);
      return;
    case 'b193B-shadow': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) return;
      const mv = h.card.faceDownKind ? 0 : mvOf(definitionFor(game, h.card));
      sacrifice(h.card.instanceId);
      run(effect.draw);
      for (const p of apnap(game)) if (p.playerId !== controllerId && mv > 0) run([{ kind: 'life', scope: 'you', amount: mv, deltaSign: -1 }], null, p.playerId);
      return;
    }
    case 'b193B-athlete': {
      const h = onField(game, bindings[effect.targetBind]);
      if (!h) return;
      const them = h.card.controllerId || h.player.playerId;
      if (bindings[effect.bind] === 'sacrifice') sacrifice(h.card.instanceId);
      else run([{ kind: 'damage', targetId: them, amount: 5, sourceName: effect.sourceName }]);
      return;
    }
    default: break;
  }
}

/** casting.js: Reflector Mage. */
export function nameLockB193B(game, player, def) {
  if (!(game.nameLocksB193B || []).length || !def?.name) return null;
  const mine = String(def.name).split(' // ');
  const live = game.nameLocksB193B.some(l => {
    if (l.playerId !== player?.playerId || !String(l.name).split(' // ').some(n => mine.includes(n))) return false;
    const current = game.activePlayerId === l.casterId ? Number(game.turnNumber) : Number(playerOf(game, l.casterId)?.lastTurnB189A ?? -1);   // the Mage's controller's most recent turn
    return !(current > l.since);
  });
  return live ? `A spell named ${def.name} can\u2019t be cast until the next turn of the player who returned it.` : null;
}

/** combat.js: Sword of the Paruns. "As long as equipped creature is tapped, tapped creatures you control get +2/+0." (and +0/+2 untapped) */
const PARUNS = /As long as equipped creature is tapped, tapped creatures you control get \+2\/\+0\.\s+As long as equipped creature is untapped, untapped creatures you control get \+0\/\+2\./i;
export function parunsB193B(game, card, def, definitionOf) {
  const out = { power: 0, toughness: 0 };
  if (!game || !card || (!card.faceDownKind && !isType(def, 'Creature'))) return out;
  const me = playerOf(game, card.controllerId);
  const mine = me?.deck?.battlefield || [];
  if (!mine.some(c => c.instanceId === card.instanceId)) return out;
  for (const sword of mine) {
    if (sword.phasedOut || sword.faceDownKind || !sword.attachedTo || !PARUNS.test(definitionOf(game, sword)?.oracleText || '')) continue;
    const host = playersOf(game).flatMap(p => p.deck?.battlefield || []).find(c => c.instanceId === sword.attachedTo);
    if (!host || !!host.tapped !== !!card.tapped) continue;
    if (host.tapped) out.power += 2; else out.toughness += 2;
  }
  return out;
}

/** triggers.js: Norin the Wary. */
export function triggerMatchB193B(game, t, event) {
  if (/^When a player casts a spell or a creature attacks$/i.test(t)) return event.type === 'spell-cast' || event.type === 'attacks';
  return undefined;
}
