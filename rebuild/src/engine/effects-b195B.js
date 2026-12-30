// Card rules batch 85 (agent B): popular cards still by hand (fifth pass). All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability
// resolves are asked by gatherB195B (hooked in ops.js, before the effects run).
import { definitionFor, locateCardInGame, moveCard, applyEffects } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { shuffleLibrary } from './deck.js';
import { attach } from '../game/attachments.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").replace(/ ([.,])/g, '$1').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const inOrder = (game, firstId) => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === firstId)); return [...all.slice(at), ...all.slice(0, at)]; };
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const subs = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const hasSub = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(subs(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut).map(c => ({ c, p, ctrl: c.controllerId || p.playerId, d: definitionFor(game, c) })));
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const opt = (game, c, sub) => { const d = definitionFor(game, c); return { id: c.instanceId, label: nameOf(game, c), sub: sub ?? (d?.typeLine || ''), instanceId: c.instanceId, definitionId: c.definitionId }; };
const isSelf = (subject, sourceName) => /^this (?:creature|permanent|enchantment|artifact)$/i.test(subject) || [sourceName, String(sourceName || '').split(',')[0]].some(n => n && n.toLowerCase() === subject.toLowerCase());
const isPermanentCard = d => /\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/.test(head(d));
const CARD_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'];
const typeCount = defs => CARD_TYPES.filter(t => defs.some(d => isType(d, t))).length;
const domainOf = (game, pid) => ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].filter(t => fieldOf(game).some(x => x.ctrl === pid && isType(x.d, 'Land') && hasSub(x.d, t))).length;
const gy = p => p?.deck?.graveyard || [];
const manaValueOf = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const lib = p => p?.deck?.remainingLibrary || [];

/** effects.js: a cast trigger is read on its own; it is not part of what the spell does as it resolves. */
export function stripCastLineB195B(text) {
  return String(text ?? '').replace(/^When you cast this spell, copy it for each other instant and sorcery spell you've cast this turn\. You may choose new targets for the copies\.\n/, '');
}

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB195B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/^(?:will of the council|delirium|landfall|domain) \u2014 /i, '');
  if (!compileFn || !s) return null;
  const l = s.toLowerCase();
  const c = t => compileFn(t, { sourceName });
  let m;
  const one = kind => done([{ kind }]);

  // Breaching Leviathan
  if (l === "if you cast it from your hand, tap all nonblue creatures. those creatures don't untap during their controllers' next untap steps") return one('b195B-leviathan');
  // Stillness in Motion
  if (l === 'mill three cards. then if your library has no cards in it, exile this enchantment and put five cards from your graveyard on top of your library in any order') return one('b195B-stillness');
  // Cruel Reality
  if (l === "that player sacrifices a creature or planeswalker of their choice. if the player can't, they lose 5 life") return one('b195B-cruel');
  // Magister of Worth
  if (l === 'starting with you, each player votes for grace or condemnation. if grace gets more votes, each player returns each creature card from their graveyard to the battlefield. if condemnation gets more votes or the vote is tied, destroy all creatures other than this creature') {
    const wipe = c('Destroy all creatures other than this creature.');
    return ok(wipe) && wipe.effects.length === 1 ? done([{ kind: 'b195B-magister', wipe: wipe.effects[0] }]) : null;
  }
  // Sail into the West
  if ((m = s.match(/^starting with you, each player votes for return or embark\. if return gets more votes, each player returns up to two cards from their graveyard to their hand, then you exile (.+?)\. if embark gets more votes or the vote is tied, each player may discard their hand and draw seven cards$/i)) && isSelf(m[1], sourceName)) return one('b195B-sail');
  // Khorvath's Fury
  if ((m = s.match(/^for each player, choose friend or foe\. each friend discards all cards from their hand, then draws that many cards plus one\. (.+?) deals damage to each foe equal to the number of cards in their hand$/i)) && isSelf(m[1], sourceName)) return one('b195B-khorvath');
  // Pox
  if (l === 'each player loses a third of their life, then discards a third of the cards in their hand, then sacrifices a third of the creatures they control of their choice, then sacrifices a third of the lands they control of their choice. round up each time') return one('b195B-pox');
  // Curator of Destinies
  if (l === 'look at the top five cards of your library and separate them into a face-down pile and a face-up pile. an opponent chooses one of those piles. put that pile into your hand and the other into your graveyard') return one('b195B-curator');
  // Zameck Guildmage
  if (l === 'this turn, each creature you control enters with an additional +1/+1 counter on it') return one('b195B-zameck');
  // Trench Behemoth
  if (l === "target creature an opponent controls attacks during its controller's next combat phase if able")
    return done([{ kind: 'b195B-must-next', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature an opponent controls', label: 'target creature an opponent controls' }]);
  // Excava, the Risen Past
  if ((m = s.match(/^(return up to one target artifact, creature, or non-aura enchantment card with mana value 3 or less from your graveyard to the battlefield with a finality counter on it)\. it's a 1\/1 spirit creature with flying in addition to its other types$/i))) {
    const a = c(`${m[1]}.`);
    return ok(a) && a.requirements.length === 1 && a.requirements[0].kind === 'graveyard-target' && a.effects[0]?.kind === 'return-from-graveyard'
      ? done([...a.effects, { kind: 'b195B-spirit', bind: a.requirements[0].bind }], a.requirements) : null;
  }
  // Winter, Cynical Opportunist
  if (l === 'you may exile any number of cards from your graveyard with four or more card types among them. if you do, put a permanent card from among them onto the battlefield with a finality counter on it') return one('b195B-winter');
  // Draco
  if (l === 'sacrifice this creature unless you pay {10}. this cost is reduced by {2} for each basic land type among lands you control') return one('b195B-draco');
  // Foe-Razer Regent ("it" is the creature that fought)
  if (l === 'put two +1/+1 counters on it at the beginning of the next end step') {
    const d = c('At the beginning of the next end step, draw a card.');
    return ok(d) && d.effects[0]?.kind === 'delay' && sourceName === 'Foe-Razer Regent' ? done([{ ...d.effects[0], effects: [{ kind: 'counter', bind: 'eventCard', counter: '+1/+1', amount: 2 }] }]) : null;
  }
  // Venture Forth
  if ((m = s.match(/^exile cards from the top of your library until you exile a land card\. put that card onto the battlefield and the rest on the bottom of your library in a random order\. (exile .+? with three time counters on it)$/i))) {
    const x = c(`${m[1]}.`);
    return ok(x) && x.effects[0]?.kind === 'exile-self-suspend' ? done([{ kind: 'b195B-venture' }, x.effects[0]]) : null;
  }
  // Flickerform
  if (l === "exile enchanted creature and all auras attached to it. at the beginning of the next end step, return that card to the battlefield under its owner's control. if you do, return the other cards exiled this way to the battlefield under their owners' control attached to that creature") {
    const d = c('At the beginning of the next end step, draw a card.');
    return ok(d) && d.effects[0]?.kind === 'delay' ? done([{ kind: 'b195B-flicker', delay: d.effects[0] }]) : null;
  }
  // Show of Confidence (its cast trigger)
  if (l === "copy it for each other instant and sorcery spell you've cast this turn. you may choose new targets for the copies") return one('b195B-confidence');
  // Counterpoint, Reinterpret
  if (l === "counter target spell. you may cast a creature, instant, sorcery, or planeswalker spell from your graveyard with mana value less than or equal to that spell's mana value without paying its mana cost" ||
      l === 'counter target spell. you may cast a spell with equal or lesser mana value from your hand without paying its mana cost') {
    const a = c('Counter target spell.');
    return ok(a) && a.effects[0]?.kind === 'counter-spell' && a.requirements.length === 1
      ? done([{ kind: 'b195B-pick-cast', bind: a.effects[0].bind, from: l.includes('graveyard') ? 'graveyard' : 'hand' }, a.effects[0], { kind: 'b195B-free-cast' }], a.requirements) : null;
  }
  // Dire-Strain Rampage
  if (l === 'destroy target artifact, enchantment, or land. if a land was destroyed this way, its controller may search their library for up to two basic land cards, put them onto the battlefield tapped, then shuffle. otherwise, its controller may search their library for a basic land card, put it onto the battlefield tapped, then shuffle') {
    const a = c('Destroy target artifact, enchantment, or land.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'destroy' && a.requirements.length === 1 ? done([{ kind: 'b195B-rampage', bind: a.effects[0].bind, destroy: a.effects[0] }], a.requirements) : null;
  }
  // Boreas Charger
  if (l === 'choose an opponent who controls more lands than you. search your library for a number of plains cards equal to the difference, reveal those cards, put one of them onto the battlefield tapped and the rest into your hand, then shuffle') return one('b195B-boreas');
  // Ria Ivor, Bane of Bladehold
  if ((m = s.match(/^the next time target creature would deal combat damage to one or more players this combat, prevent that damage\. if damage is prevented this way, create that many (1\/1 colorless phyrexian mite artifact creature tokens with toxic 1 and "this token can't block\.?")$/i))) {
    const t = c('Create a 1/1 colorless Phyrexian Mite artifact creature token with toxic 1 and "This token can\'t block."');
    return ok(t) && t.effects[0]?.kind === 'create-token' ? done([{ kind: 'b195B-ria', bind: 'target0', token: t.effects[0] }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]) : null;
  }
  // Savage Summoning (its own "can't be countered" is read by the engine from the card)
  if (l.replace(/^this spell can't be countered\. /, '') === "the next creature spell you cast this turn can be cast as though it had flash. that spell can't be countered. that creature enters with an additional +1/+1 counter on it") return one('b195B-summoning');
  // Even the Score (the cost line is applied by casting.js)
  if (/^this spell costs \{u\}\{u\}\{u\} less to cast if an opponent has drawn four or more cards this turn\. draw x cards$/.test(l)) return c('Draw X cards.');
  // Tayam, Luminous Enigma
  if (l === 'mill three cards, then return a permanent card with mana value 3 or less from your graveyard to the battlefield') return one('b195B-tayam');
  // Baba Lysaga, Night Witch
  if (l === 'if there were three or more card types among the sacrificed permanents, each opponent loses 3 life, you gain 3 life, and you draw three cards') return one('b195B-baba');
  // Mathas, Fiend Seeker
  if ((m = s.match(/^put a bounty counter on target creature an opponent controls\. for as long as that creature has a bounty counter on it, it has "when this creature dies, each opponent draws a card and gains 2 life\.?"$/i))) {
    const a = c('Put a bounty counter on target creature an opponent controls.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'counter' && a.requirements.length === 1 ? done([a.effects[0], { kind: 'b195B-bounty', bind: a.effects[0].bind }], a.requirements) : null;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
/** Choices made as the effect resolves (hooked in ops.js). */
export function gatherB195B(game, top, you, bindings, ask, util = {}) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b195B-'))) {
    const source = top.name || top.sourceName || 'Card';
    const head_ = who => ({ playerId: who.playerId, cancellable: false, source, title: `${source} \u2014 ${who.displayName}` });
    const one = (k, who, prompt, options, extra = {}) => { const v = ask(`b195B:${k}`, () => ({ ...head_(who), kind: 'choose-one', prompt, options, ...extra })); return options.some(o => o.id === v) ? v : options[0]?.id ?? null; };
    const many = (k, who, prompt, options, min, max, extra = {}) => (!options.length || max <= 0 ? [] : [].concat(ask(`b195B:${k}`, () => ({ ...head_(who), kind: 'choose-many', prompt, options, min, max, ...extra })) || []).filter(id => options.some(o => o.id === id)).slice(0, max));
    /** Exactly n of `cards`, chosen by `who`; no question when all of them are needed. */
    const exactly = (k, who, prompt, cards, n, sub, extra = {}) => {
      if (n <= 0) return [];
      if (cards.length <= n) return cards.map(x => x.instanceId);
      const got = many(k, who, prompt, cards.map(x => opt(game, x, sub)), n, n, extra);
      for (const x of cards) if (got.length < n && !got.includes(x.instanceId)) got.push(x.instanceId);
      return got;
    };
    const voting = (words) => {
      const votes = {};
      for (const q of inOrder(game, you.playerId)) {
        const tally = Object.values(votes);
        votes[q.playerId] = one(`vote:${q.playerId}`, q, `${q.displayName}: vote for ${words[0]} or ${words[1]}.${tally.length ? ` So far: ${words.map(w => `${w} ${tally.filter(v => v === w).length}`).join(', ')}.` : ''}`, words.map(w => ({ id: w, label: w[0].toUpperCase() + w.slice(1) })));
      }
      return Object.values(votes);
    };
    switch (e.kind) {
      case 'b195B-stillness': {
        if (lib(you).length > 3) break;
        const cards = [...gy(you), ...lib(you).slice(0, 3)];
        bindings.b195Btop = cards.length <= 1 ? cards.map(x => x.instanceId)
          : many('still', you, `Your library will be empty: pick ${Math.min(5, cards.length)} cards to put on top of it. The first you pick goes on top.`, cards.map(x => opt(game, x)), Math.min(5, cards.length), Math.min(5, cards.length));
        break;
      }
      case 'b195B-cruel': {
        const q = playerOf(game, bindings.eventPlayer);
        if (!q) break;
        const cards = fieldOf(game).filter(x => x.ctrl === q.playerId && (isType(x.d, 'Creature') || isType(x.d, 'Planeswalker'))).map(x => x.c);
        if (cards.length) bindings.b195Bpick = exactly('cruel', q, 'Sacrifice a creature or planeswalker.', cards, 1);
        break;
      }
      case 'b195B-magister': bindings.b195Bvotes = voting(['grace', 'condemnation']); break;
      case 'b195B-sail': {
        const votes = voting(['return', 'embark']);
        const ret = votes.filter(v => v === 'return').length > votes.filter(v => v === 'embark').length;
        const picks = {};
        for (const q of inOrder(game, you.playerId)) {
          if (ret) picks[q.playerId] = many(`sail:${q.playerId}`, q, 'Return up to two cards from your graveyard to your hand.', gy(q).map(x => opt(game, x)), 0, Math.min(2, gy(q).length));
          else picks[q.playerId] = one(`embark:${q.playerId}`, q, `${q.displayName}: discard your hand (${q.deck.hand.length} cards) and draw seven?`, [{ id: 'yes', label: 'Discard and draw seven' }, { id: 'no', label: 'Keep your hand' }]) === 'yes';
        }
        bindings.b195Bsail = { ret, picks };
        break;
      }
      case 'b195B-khorvath': {
        const out = {};
        for (const q of inOrder(game, you.playerId))
          out[q.playerId] = one(`friend:${q.playerId}`, you, `${q.displayName}: friend or foe?`, [{ id: 'friend', label: 'Friend (discards their hand, draws that many plus one)' }, { id: 'foe', label: 'Foe (takes damage equal to their hand size)' }]);
        bindings.b195Bsides = out;
        break;
      }
      case 'b195B-pox': {
        const order = inOrder(game, game.activePlayerId || you.playerId), plan = {};
        const third = n => Math.ceil(Math.max(0, n) / 3);
        for (const q of order) {
          const hand = q.deck.hand || [];
          plan[q.playerId] = { discard: exactly(`pox-d:${q.playerId}`, q, `Discard ${third(hand.length)} card${third(hand.length) === 1 ? '' : 's'}.`, hand, third(hand.length), 'Your hand', { private: true }) };
        }
        for (const q of order) {
          const cr = fieldOf(game).filter(x => x.ctrl === q.playerId && isType(x.d, 'Creature')).map(x => x.c);
          plan[q.playerId].creatures = exactly(`pox-c:${q.playerId}`, q, `Sacrifice ${third(cr.length)} creature${third(cr.length) === 1 ? '' : 's'}.`, cr, third(cr.length));
        }
        for (const q of order) {
          // a land creature already chosen is gone before the lands are counted
          const gone = plan[q.playerId].creatures;
          const lands = fieldOf(game).filter(x => x.ctrl === q.playerId && isType(x.d, 'Land') && !gone.includes(x.c.instanceId)).map(x => x.c);
          plan[q.playerId].lands = exactly(`pox-l:${q.playerId}`, q, `Sacrifice ${third(lands.length)} land${third(lands.length) === 1 ? '' : 's'}.`, lands, third(lands.length));
        }
        bindings.b195Bpox = plan;
        break;
      }
      case 'b195B-curator': {
        const cards = lib(you).slice(0, 5);
        if (!cards.length) break;
        const down = many('cur-down', you, 'Choose the cards for the face-down pile; the rest form the face-up pile.', cards.map(x => opt(game, x)), 0, cards.length, { private: true });
        const opps = inOrder(game, you.playerId).filter(q => q.playerId !== you.playerId);
        let pick = 'down';
        if (opps.length) {
          const whoId = opps.length === 1 ? opps[0].playerId : one('cur-who', you, 'Which opponent chooses a pile?', opps.map(q => ({ id: q.playerId, label: q.displayName, playerId: q.playerId })));
          const who = playerOf(game, whoId) || opps[0];
          const up = cards.filter(x => !down.includes(x.instanceId)).map(x => nameOf(game, x));
          pick = one('cur-pick', who, `Choose the pile that goes to ${you.displayName}'s hand (the other goes to their graveyard).`,
            [{ id: 'down', label: `Face-down pile (${down.length} card${down.length === 1 ? '' : 's'})` }, { id: 'up', label: `Face-up pile: ${up.join(', ') || 'empty'}` }]);
        }
        bindings.b195Bpiles = { down, all: cards.map(x => x.instanceId), pick };
        break;
      }
      case 'b195B-winter': {
        const cards = gy(you);
        if (typeCount(cards.map(x => definitionFor(game, x))) < 4) break;
        const picked = many('winter', you, 'You may exile cards with four or more card types among them (choose none to decline).', cards.map(x => opt(game, x)), 0, cards.length);
        const mine = cards.filter(x => picked.includes(x.instanceId));
        if (typeCount(mine.map(x => definitionFor(game, x))) < 4) break;
        const perms = mine.filter(x => isPermanentCard(definitionFor(game, x)));
        const put = perms.length ? (perms.length === 1 ? perms[0].instanceId : one('winter-put', you, 'Put which permanent card onto the battlefield?', perms.map(x => opt(game, x)))) : null;
        bindings.b195Bwinter = { picked, put };
        break;
      }
      case 'b195B-draco': {
        const cost = `{${Math.max(0, 10 - 2 * domainOf(game, you.playerId))}}`;
        if (cost === '{0}') { bindings.b195Bpaid = true; break; }
        const plan = util.planMana(you, cost);
        const v = one('draco', you, `Pay ${cost}? Otherwise sacrifice ${source}.`, [{ id: 'pay', label: `Pay ${cost}`, disabled: !plan.ok }, { id: 'no', label: 'Don\u2019t pay (sacrifice it)' }]);
        if (v === 'pay' && plan.ok) { util.pay(you, plan, `${you.displayName} pays ${cost}.`); bindings.b195Bpaid = true; }
        break;
      }
      case 'b195B-tayam': {
        const cards = [...gy(you), ...lib(you).slice(0, 3)].filter(x => { const d = definitionFor(game, x); return isPermanentCard(d) && manaValueOf(d) <= 3; });
        if (cards.length) bindings.b195Btayam = cards.length === 1 ? cards[0].instanceId : one('tayam', you, 'Mill three cards, then return which permanent card with mana value 3 or less to the battlefield?', cards.map(x => opt(game, x)));
        break;
      }
      case 'b195B-pick-cast': {
        const spell = (game.stack || []).find(x => x.id === bindings[e.bind]);
        if (!spell) break;
        const d0 = definitionFor(game, spell.card) || {};
        const max = manaValueOf(d0) + Number(spell.effectBindings?.X || 0) * (String(d0.manaCost || '').match(/\{X\}/g) || []).length;
        const pool = e.from === 'graveyard' ? gy(you).filter(x => /\b(?:Creature|Instant|Sorcery|Planeswalker)\b/.test(head(definitionFor(game, x)))) : (you.deck.hand || []).filter(x => !isType(definitionFor(game, x), 'Land'));
        const rows = pool.filter(x => manaValueOf(definitionFor(game, x)) <= max && x.instanceId !== top.card?.instanceId);
        if (!rows.length) break;
        const v = one('pick-cast', you, `You may cast a spell with mana value ${max} or less from your ${e.from} without paying its mana cost.`, [{ id: 'no', label: 'Don\u2019t cast' }, ...rows.map(x => opt(game, x))], { private: true });
        if (v && v !== 'no') bindings.b195Bfree = v;
        break;
      }
      case 'b195B-rampage': {
        const hit = onField(game, bindings[e.bind]);
        if (!hit) break;
        const q = playerOf(game, hit.card.controllerId || hit.player.playerId), n = isType(definitionFor(game, hit.card), 'Land') ? 2 : 1;
        const rows = lib(q).filter(x => { const d = definitionFor(game, x); return isType(d, 'Basic') && isType(d, 'Land'); });
        bindings.b195Bsearch = rows.length ? many('rampage', q, `Search your library for ${n === 2 ? 'up to two basic land cards' : 'a basic land card'} (choose none to skip).`, rows.map(x => opt(game, x)), 0, Math.min(n, rows.length), { private: true }) : [];
        break;
      }
      case 'b195B-boreas': {
        const mineLands = fieldOf(game).filter(x => x.ctrl === you.playerId && isType(x.d, 'Land')).length;
        const behind = inOrder(game, you.playerId).map(q => ({ q, diff: fieldOf(game).filter(x => x.ctrl === q.playerId && isType(x.d, 'Land')).length - mineLands })).filter(x => x.q.playerId !== you.playerId && x.diff > 0);
        if (!behind.length) break;
        const whoId = behind.length === 1 ? behind[0].q.playerId : one('boreas-who', you, 'Choose an opponent who controls more lands than you.', behind.map(x => ({ id: x.q.playerId, label: `${x.q.displayName} (${x.diff} more)`, playerId: x.q.playerId })));
        const diff = (behind.find(x => x.q.playerId === whoId) || behind[0]).diff;
        const rows = lib(you).filter(x => hasSub(definitionFor(game, x), 'Plains'));
        const got = rows.length ? many('boreas', you, `Search for up to ${diff} Plains card${diff === 1 ? '' : 's'}.`, rows.map(x => opt(game, x)), 0, Math.min(diff, rows.length), { private: true }) : [];
        const put = got.length > 1 ? one('boreas-put', you, 'Which one goes onto the battlefield tapped? The rest go to your hand.', got.map(id => opt(game, rows.find(x => x.instanceId === id)))) : got[0] || null;
        bindings.b195Bboreas = { got, put };
        break;
      }
      default: break;
    }
  }
}

// ---------------------------------------------------------------------------------------------
export function applyB195B(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId);
  const move = (id, to, extra = {}) => { if (locateCardInGame(game, id)) moveCard(game, id, to, { onEvent: emit, ...extra }); };
  const enterFor = (id, ownerId) => move(id, 'battlefield', { controllerId: ownerId });
  const sacrifice = id => { if (onField(game, id)) move(id, 'graveyard', { moveReason: 'sacrifice' }); };

  if (k === 'b195B-leviathan') {
    const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId)?.card : null;
    const from = src ? (src.castFromZone || (src.wasCast ? 'hand' : null)) : null;
    if (from !== 'hand') { notes.push('It was not cast from your hand: nothing happens.'); return true; }
    const hit = fieldOf(game).filter(x => isType(x.d, 'Creature') && !(x.d?.colors || []).includes('U'));
    hit.forEach((x, i) => { const key = `__b195Btap${i}`; bindings[key] = x.c.instanceId; run([{ kind: 'tap', bind: key }, { kind: 'skip-untap', bind: key }]); });
  } else if (k === 'b195B-stillness') {
    run([{ kind: 'mill', scope: 'you', amount: 3 }]);
    if (lib(me).length) return true;
    if (onField(game, bindings.sourceId)) move(bindings.sourceId, 'exile');
    const chosen = [].concat(bindings.b195Btop || []).filter(id => gy(me).some(x => x.instanceId === id));
    for (const x of gy(me)) if (chosen.length < 5 && !chosen.includes(x.instanceId)) chosen.push(x.instanceId);
    for (const id of chosen.slice(0, 5).reverse()) {   // put on the bottom first, then lift to the top: the first pick ends on top
      move(id, 'library');
      const at = lib(me).findIndex(x => x.instanceId === id);
      if (at > 0) lib(me).unshift(...lib(me).splice(at, 1));
    }
    notes.push(`${me.displayName} puts ${Math.min(5, chosen.length)} card(s) from the graveyard on top of their library.`);
  } else if (k === 'b195B-cruel') {
    const q = playerOf(game, bindings.eventPlayer);
    if (!q) return true;
    const ids = [].concat(bindings.b195Bpick || []).filter(id => onField(game, id));
    if (ids.length) { sacrifice(ids[0]); notes.push(`${q.displayName} sacrifices a permanent.`); }
    else { bindings.__b195Bq = q.playerId; run([{ kind: 'life', scope: 'player', bind: '__b195Bq', amount: 5, deltaSign: -1 }]); }
  } else if (k === 'b195B-magister') {
    const votes = [].concat(bindings.b195Bvotes || []);
    if (votes.filter(v => v === 'grace').length > votes.filter(v => v === 'condemnation').length) {
      notes.push('Grace wins the vote.');
      const back = living(game).flatMap(p => gy(p).filter(x => !x.token && isType(definitionFor(game, x), 'Creature')).map(x => [x.instanceId, x.ownerId || p.playerId]));
      for (const [id, owner] of back) enterFor(id, owner);
    } else { notes.push('Condemnation wins the vote.'); run([effect.wipe]); }
  } else if (k === 'b195B-sail') {
    const { ret, picks = {} } = bindings.b195Bsail || {};
    if (ret) {
      for (const p of inOrder(game, controllerId)) for (const id of picks[p.playerId] || []) if (gy(p).some(x => x.instanceId === id)) move(id, 'hand');
      run([{ kind: 'exile-self' }]);
    } else for (const p of inOrder(game, controllerId)) if (picks[p.playerId]) {
      bindings.__b195Bp = p.playerId;
      run([{ kind: 'discard-hand', scope: 'player', bind: '__b195Bp' }, { kind: 'draw', scope: 'player', bind: '__b195Bp', amount: 7 }]);
    }
  } else if (k === 'b195B-khorvath') {
    const sides = bindings.b195Bsides || {};
    for (const p of inOrder(game, controllerId).filter(x => sides[x.playerId] === 'friend')) {
      const n = p.deck.hand.length; bindings.__b195Bp = p.playerId;
      run([{ kind: 'discard-hand', scope: 'player', bind: '__b195Bp' }, { kind: 'draw', scope: 'player', bind: '__b195Bp', amount: n + 1 }]);
    }
    for (const p of inOrder(game, controllerId).filter(x => sides[x.playerId] === 'foe')) {
      const n = p.deck.hand.length; bindings.__b195Bp = p.playerId;
      if (n > 0) run([{ kind: 'damage', bind: '__b195Bp', amount: n }]);
    }
  } else if (k === 'b195B-pox') {
    const plan = bindings.b195Bpox || {}, order = inOrder(game, game.activePlayerId || controllerId);
    for (const p of order) {
      const n = Math.ceil(Math.max(0, Number(p.life || 0)) / 3);
      if (n) { bindings.__b195Bp = p.playerId; run([{ kind: 'life', scope: 'player', bind: '__b195Bp', amount: n, deltaSign: -1 }]); }
    }
    for (const p of order) {
      const ids = (plan[p.playerId]?.discard || []).filter(id => p.deck.hand.some(x => x.instanceId === id));
      if (ids.length) { bindings.__b195Bp = p.playerId; bindings.__b195Bd = ids; run([{ kind: 'discard', scope: 'player', bind: '__b195Bp', cardsBind: '__b195Bd', amount: ids.length }]); }
    }
    for (const what of ['creatures', 'lands']) for (const p of order) for (const id of plan[p.playerId]?.[what] || []) sacrifice(id);
  } else if (k === 'b195B-curator') {
    const piles = bindings.b195Bpiles;
    if (!piles) return true;
    const toHand = piles.all.filter(id => piles.down.includes(id) === (piles.pick === 'down'));
    for (const id of piles.all) move(id, toHand.includes(id) ? 'hand' : 'graveyard');
    notes.push(`${me.displayName} puts ${toHand.length} card(s) into their hand and ${piles.all.length - toHand.length} into their graveyard.`);
  } else if (k === 'b195B-zameck') {
    game.entryB195B = [...(game.entryB195B || []).filter(x => x.turn === game.turnNumber), { turn: game.turnNumber, playerId: controllerId }];
    notes.push('Creatures you control enter with an additional +1/+1 counter this turn.');
  } else if (k === 'b195B-must-next') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) return true;
    const ctrl = h.card.controllerId || h.player.playerId;
    h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'must-attack', expires: 'b195B-combat', b195Bof: ctrl }];
    notes.push(`${nameOf(game, h.card)} attacks during its controller's next combat phase if able.`);
  } else if (k === 'b195B-spirit') {
    if (!onField(game, bindings[effect.bind])) return true;
    run([{ kind: 'animate', bind: effect.bind, power: 1, toughness: 1, addTypes: ['Creature'], subtypes: ['Spirit'], keywords: ['Flying'], colors: null, expires: null }]);
  } else if (k === 'b195B-winter') {
    const w = bindings.b195Bwinter;
    if (!w) return true;
    for (const id of w.picked) if (gy(me).some(x => x.instanceId === id)) move(id, 'exile');
    if (w.put && locateCardInGame(game, w.put)?.zone === 'exile') {
      move(w.put, 'battlefield', { controllerId });
      if (onField(game, w.put)) { bindings.__b195Bw = w.put; run([{ kind: 'counter', bind: '__b195Bw', counter: 'finality', amount: 1 }]); }
    }
  } else if (k === 'b195B-draco') {
    if (!bindings.b195Bpaid && onField(game, bindings.sourceId)) { notes.push('The cost is not paid.'); sacrifice(bindings.sourceId); }
  } else if (k === 'b195B-venture') {
    const rest = [];
    let found = null;
    while (lib(me).length && !found) {
      const x = lib(me)[0];
      move(x.instanceId, 'exile');
      if (isType(definitionFor(game, x), 'Land')) found = x.instanceId; else rest.push(x.instanceId);
    }
    if (found) enterFor(found, controllerId);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    for (const id of rest) move(id, 'library');
    notes.push(`${me.displayName} exiles ${rest.length + (found ? 1 : 0)} card(s)${found ? ' and puts a land onto the battlefield' : ''}.`);
  } else if (k === 'b195B-flicker') {
    const src = locateCardInGame(game, bindings.sourceId)?.card;
    const h = src?.attachedTo ? onField(game, src.attachedTo) : null;
    if (!h) { notes.push('It is not attached to a creature.'); return true; }
    const host = h.card.instanceId;
    const auras = fieldOf(game).filter(x => x.c.attachedTo === host && hasSub(x.d, 'Aura')).map(x => x.c.instanceId);
    const token = !!h.card.token;
    move(host, 'exile');
    for (const id of auras) if (locateCardInGame(game, id)?.zone === 'battlefield') move(id, 'exile');
    // the Auras may already have left with the creature (state-based): take them from the graveyard into exile
    for (const id of auras) if (locateCardInGame(game, id)?.zone === 'graveyard') move(id, 'exile');
    if (!token) run([{ ...effect.delay, effects: [{ kind: 'b195B-flicker-return', host, auras }] }]);
  } else if (k === 'b195B-flicker-return') {
    const host = locateCardInGame(game, effect.host);
    if (!host || host.zone !== 'exile') { notes.push('The exiled card is gone: nothing returns.'); return true; }
    enterFor(effect.host, host.card.ownerId || host.player?.playerId);
    if (!onField(game, effect.host)) return true;
    for (const id of effect.auras || []) {
      const a = locateCardInGame(game, id);
      if (!a || a.zone !== 'exile') continue;
      enterFor(id, a.card.ownerId || a.player?.playerId);
      attach(game, id, effect.host);
    }
  } else if (k === 'b195B-tayam') {
    run([{ kind: 'mill', scope: 'you', amount: 3 }]);
    let id = bindings.b195Btayam;
    if (!gy(me).some(x => x.instanceId === id)) id = gy(me).find(x => { const d = definitionFor(game, x); return isPermanentCard(d) && manaValueOf(d) <= 3; })?.instanceId;
    if (id) enterFor(id, controllerId);
  } else if (k === 'b195B-baba') {
    if (Number(bindings.b195Btypes || 0) < 3) { notes.push('Fewer than three card types were sacrificed.'); return true; }
    run([{ kind: 'life', scope: 'opponents', amount: 3, deltaSign: -1 }, { kind: 'life', scope: 'you', amount: 3, deltaSign: 1 }, { kind: 'draw', scope: 'you', amount: 3 }]);
  } else if (k === 'b195B-confidence') {
    const obj = (game.stack || []).find(x => x.id === bindings.eventStackId);
    if (!obj) { notes.push('That spell is no longer on the stack.'); return true; }
    const n = (me.counters?.castThisTurn || []).filter(x => /\b(?:Instant|Sorcery)\b/.test(String(x.typeLine || ''))).length - 1;
    if (n < 1) { notes.push('You cast no other instant or sorcery this turn: no copies.'); return true; }
    run([{ kind: 'copy-stack', bind: 'eventStackId', soft: true, times: n, retarget: true }]);
  } else if (k === 'b195B-pick-cast') {
    // chosen in gatherB195B, cast after the counter (b195B-free-cast)
  } else if (k === 'b195B-free-cast') {
    const id = bindings.b195Bfree, hit = id && locateCardInGame(game, id);
    if (hit && (hit.zone === 'hand' || hit.zone === 'graveyard') && game.flow) game.flow.freeCastQueue = [...(game.flow.freeCastQueue || []), { playerId: controllerId, instanceId: id }];
  } else if (k === 'b195B-rampage') {
    const hit = onField(game, bindings[effect.bind]);
    if (!hit) return true;
    const q = playerOf(game, hit.card.controllerId || hit.player.playerId), land = isType(definitionFor(game, hit.card), 'Land');
    run([effect.destroy]);
    const destroyed = !onField(game, hit.card.instanceId);
    const ids = [].concat(bindings.b195Bsearch || []).filter(id => lib(q).some(x => x.instanceId === id)).slice(0, land && destroyed ? 2 : 1);
    for (const id of ids) { enterFor(id, q.playerId); const h = onField(game, id); if (h) h.card.tapped = true; }
    if (ids.length) { shuffleLibrary(q.deck); emit({ type: 'library-shuffled', playerId: q.playerId, controllerId: q.playerId }); notes.push(`${q.displayName} searches for ${ids.length} basic land${ids.length === 1 ? '' : 's'}.`); }
  } else if (k === 'b195B-boreas') {
    const b = bindings.b195Bboreas;
    if (!b) return true;
    for (const id of b.got.filter(x => lib(me).some(c => c.instanceId === x))) {
      if (id === b.put) { enterFor(id, controllerId); const h = onField(game, id); if (h) h.card.tapped = true; }
      else move(id, 'hand');
    }
    shuffleLibrary(me.deck); emit({ type: 'library-shuffled', playerId: controllerId, controllerId });
    notes.push(`${me.displayName} searches for ${b.got.length} Plains.`);
  } else if (k === 'b195B-ria') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) return true;
    game.damagePrevention = [...(game.damagePrevention || []), { anyTarget: true, sourceId: h.card.instanceId, amount: 999999, oneShot: true, expires: 'cleanup', b195B: { controllerId, token: effect.token } }];
  } else if (k === 'b195B-summoning') {
    me.summonB195B = [...(me.summonB195B || []).filter(x => x.turn === game.turnNumber), { turn: game.turnNumber }];
    notes.push('Your next creature spell this turn has flash, can\u2019t be countered and enters with a +1/+1 counter.');
  } else if (k === 'b195B-bounty') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) return true;
    const line = 'When this creature dies with its bounty, each opponent draws a card and gains 2 life.';
    if (!(h.card.temporaryGrants || []).some(x => x.text === line)) h.card.temporaryGrants = [...(h.card.temporaryGrants || []), { text: line, until: 'permanent', turn: game.turnNumber }];
  }
  return true;
}

// ---------------------------------------------------------------- hooks in triggers.js / flow / phase
/** ops.js, activation costs never paid before: "Remove three counters from among creatures you control" (Tayam) and "Sacrifice up to
 *  three permanents" (Baba Lysaga; the source itself is not offered, it has to tap). Returns why it can't be paid, or null. */
export function costB195B(game, player, card, ability, { costMoveIds, costRemoveCounters, bindings, ask, base, force, name }) {
  const cost = String(ability.cost || '');
  const mine = (player.deck.battlefield || []).filter(c => !c.phasedOut);
  if (/\bRemove three counters from among creatures you control\b/i.test(cost)) {
    const creatures = mine.filter(c => isType(definitionFor(game, c), 'Creature'));
    const left = new Map(creatures.map(c => [c.instanceId, { ...(c.counters || {}) }]));
    const total = [...left.values()].reduce((n, x) => n + Object.values(x).reduce((a, v) => a + Math.max(0, Number(v) || 0), 0), 0);
    if (total < 3 && !force) return `${name} needs three counters among creatures you control.`;
    const taken = new Map();
    for (let n = 0; n < Math.min(3, total); n++) {
      const rows = creatures.flatMap(c => Object.entries(left.get(c.instanceId)).filter(([, v]) => Number(v) > 0).map(([kind, v]) => ({ id: `${c.instanceId}|${kind}`, label: `${nameOf(game, c)}: ${kind} counter (${v})`, instanceId: c.instanceId, definitionId: c.definitionId })));
      const v = rows.length === 1 ? rows[0].id : ask(`cost:b195B-counter${n}`, () => ({ ...base, kind: 'choose-one', title: `${name} \u2014 pay cost`, prompt: `Remove which counter? (${n + 1} of 3)`, options: rows }));
      const [id, kind] = String(rows.some(r => r.id === v) ? v : rows[0].id).split('|');
      left.get(id)[kind] -= 1;
      taken.set(`${id}|${kind}`, (taken.get(`${id}|${kind}`) || 0) + 1);
    }
    for (const [key, amount] of taken) { const [cardId, counter] = key.split('|'); costRemoveCounters.push({ counter, amount, cardId }); }
  }
  if (/\bSacrifice up to three permanents\b/i.test(cost)) {
    const rows = mine.filter(c => c.instanceId !== card.instanceId && !costMoveIds.includes(c.instanceId));
    const picked = rows.length ? [].concat(ask('cost:b195B-sacrifice', () => ({ ...base, kind: 'choose-many', title: `${name} \u2014 pay cost`, prompt: 'Sacrifice up to three permanents.', options: rows.map(c => opt(game, c)), min: 0, max: Math.min(3, rows.length) })) || []).filter(id => rows.some(c => c.instanceId === id)).slice(0, 3) : [];
    bindings.b195Btypes = typeCount(rows.filter(c => picked.includes(c.instanceId)).map(c => definitionFor(game, c)));
    costMoveIds.push(...picked);
  }
  return null;
}

/** triggers.js: Zameck Guildmage's "this turn, each creature you control enters with an additional +1/+1 counter". */
export function entryCountersB195B(game, event) {
  if (event?.type !== 'enters-battlefield' || !event.sourceId) return;
  const h = onField(game, event.sourceId);
  if (!h) return;
  const ctrl = h.card.controllerId || h.player.playerId;
  const summoned = Number(h.card.summonedB195B || 0);   // Savage Summoning: stamped as the spell was cast
  delete h.card.summonedB195B;
  if (!isType(definitionFor(game, h.card), 'Creature')) return;
  const n = summoned + (game.entryB195B || []).filter(x => x.turn === game.turnNumber && x.playerId === ctrl).length;
  if (n) h.card.counters = { ...(h.card.counters || {}), '+1/+1': Number(h.card.counters?.['+1/+1'] || 0) + n };
}

export const WORDING_B195B = /^Whenever a creature you control fights$|^When this creature dies with its bounty$/i;

/** triggers.js: the fight event (Foe-Razer Regent) and Mathas's bounty. */
export function triggerMatchB195B(game, row, t, event) {
  if (/^Whenever a creature you control fights$/i.test(t)) {
    if (event.type !== 'b195B-fight') return false;
    return event.controllerId === row.player.playerId;
  }
  if (/^When this creature dies with its bounty$/i.test(t))
    return event.type === 'dies' && event.sourceId === row.card?.instanceId && Number(event.last?.counters?.bounty || 0) > 0;
  return undefined;
}

/** phase.js: a "must attack next combat" effect ends once its creature's controller has had that combat. */
export function cleanupEndCombatB195B(game) {
  for (const p of game.players || []) for (const c of p.deck?.battlefield || [])
    if (c.temporaryEffects?.length) c.temporaryEffects = c.temporaryEffects.filter(e => !(e?.expires === 'b195B-combat' && e.b195Bof === game.activePlayerId));
  if (game.damagePrevention?.length) game.damagePrevention = game.damagePrevention.filter(s => !s.b195B);   // Ria Ivor: "this combat"
}

/** combat.js / effects.js: Ria Ivor's shield prevented damage: that many Mite tokens. */
export function preventedB195B(game, shield, used) {
  if (!shield.b195B || used <= 0) return;
  applyEffects(game, shield.b195B.controllerId, [{ ...shield.b195B.token, amount: used }], { sourceId: null });
}

/** casting.js: Savage Summoning gives the next creature spell flash. */
export function flashModesB195B(game, player, def, modes) {
  if (!(player?.summonB195B || []).some(x => x.turn === game.turnNumber) || !isType(def, 'Creature')) return modes;
  return modes.map(m => ({ ...m, flash: true }));
}

/** transactions.js: the creature spell that uses Savage Summoning up. */
export function spellCastB195B(game, player, card, def, stackObject) {
  const n = (player.summonB195B || []).filter(x => x.turn === game.turnNumber).length;
  if (!n || !isType(def, 'Creature')) return;
  delete player.summonB195B;
  stackObject.cantBeCountered = true;
  card.summonedB195B = n;
}

/** casting.js: "This spell costs {U}{U}{U} less to cast if an opponent has drawn four or more cards this turn." (Even the Score) */
export function colorLessB195B(game, player, def, cost) {
  if (!/(?:^|\n)This spell costs \{U\}\{U\}\{U\} less to cast if an opponent has drawn four or more cards this turn\./.test(String(def?.oracleText || ''))) return cost;
  const draws = game.turnTally?.turn === Number(game.turnNumber || 0) ? game.turnTally.draws || {} : {};
  if (!(game.players || []).some(q => q.playerId !== player.playerId && !q.eliminated && Number(draws[q.playerId] || 0) >= 4)) return cost;
  let left = 3;
  return String(cost).replace(/\{U\}/g, s => (left-- > 0 ? '' : s));
}
