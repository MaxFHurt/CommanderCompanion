// Phase 14 batch 99, agent C: single cards from the sixth pass (tests/node/b402.mjs).
// Brain Pry, Dispossess, Diviner's Lockbox, Mindblaze, Rhystic Scrying, Harmonic Convergence, Sirocco, Serpentine Spike,
// Cytoshape, Rumbling Crescendo, Volrath's Laboratory, Steam Vines, Kudzu, Beacon of Destiny, Cho-Arrim Alchemist,
// Shieldmage Elder, Simic Basilisk, Menacing Ogre, Grenzo's Rebuttal, Dubious Challenge, Rakdos Augermage.
import { moveCard, locateCardInGame, definitionFor, copyableDef, isIndestructible } from './effects.js';
import { syncAttachments } from '../game/attachments.js';

const norm = t => String(t || '').replace(/[\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim();
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const ok = r => r && r.supported && !r.unsupported.length && r.effects.length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const living = game => (game.players || []).filter(p => !p.eliminated);
/** Players in turn order, starting with `first`. */
const inOrder = (game, first) => {
  const all = game.players || [], at = Math.max(0, all.findIndex(p => p.playerId === first));
  return all.map((_, i) => all[(at + i) % all.length]).filter(p => !p.eliminated);
};
const fieldHit = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const cardName = (game, c) => definitionFor(game, c)?.name || 'a card';
const types = (game, c) => String(definitionFor(game, c)?.typeLine || '').split(' // ')[0].split('—')[0];
const is = (game, c, type) => new RegExp(`\\b${type}\\b`).test(types(game, c));
const field = (game, p) => (p?.deck?.battlefield || []).filter(c => !c.phasedOut);
const controllerOf = (hit) => hit.card.controllerId || hit.player?.playerId;
const hasName = (game, c, said) => {
  const want = String(said || '').trim().toLowerCase(), n = String(cardName(game, c)).toLowerCase();
  return !!want && (n === want || n.split(' // ').includes(want));
};
const OGRE = 'b209C-ogre';

/** Whole-text readers, tried before the sentence-by-sentence compiler. */
export function wholeB209C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.replace(/\s*\([^()]*\)/g, '').toLowerCase().replace(/\.$/, '').replace(/\bself\b/g, sourceName.toLowerCase());
  const me = sourceName.toLowerCase();
  const self = `(?:this spell|this creature|this aura|this artifact|${me.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`;
  const c = t => compileFn(t, { sourceName });
  const aPlayer = (scope = 'player') => ({ kind: 'player', bind: 'player0', scope, label: scope === 'opponent' ? 'Target opponent' : 'Target player' });

  if (l === "choose a nonland card name. target player reveals their hand. that player discards a card with that name. if they can't, you draw a card")
    return done([{ kind: 'b209C-pry', playerBind: 'player0', pickBind: 'nameB209C' }], [aPlayer()]);

  if (l === 'choose a card name, then reveal the top card of your library. if that card has the chosen name, sacrifice this artifact and draw three cards'
    || l === 'choose a card name, then reveal the top card of your library. if that card has the chosen name, sacrifice this artifact and draw three cards. activate only as a sorcery')
    return done([{ kind: 'b209C-lockbox', pickBind: 'nameB209C' }]);

  if (new RegExp(`^choose a nonland card name and a number greater than 0\\. target player reveals their library\\. if that library contains exactly the chosen number of cards with the chosen name, ${self} deals 8 damage to that player\\. then that player shuffles$`).test(l))
    return done([{ kind: 'b209C-mindblaze', playerBind: 'player0', pickBind: 'nameB209C', sourceName }], [aPlayer()]);

  if (l === 'draw three cards. then if any player pays {2}, discard three cards')
    return done([{ kind: 'b209C-scrying', pickBind: 'scryB209C' }]);

  if (l === "put all enchantments on top of their owners' libraries")
    return done([{ kind: 'b209C-converge', pickBind: 'orderB209C' }]);

  if (l === 'target player reveals their hand. for each blue instant card revealed this way, that player discards that card unless they pay 4 life')
    return done([{ kind: 'b209C-sirocco', playerBind: 'player0', pickBind: 'paidB209C' }], [aPlayer()]);

  if (new RegExp(`^(?:devoid )?${self} deals 2 damage to target creature, 3 damage to another target creature, and 4 damage to a third target creature\\. if a creature dealt damage this way would die this turn, exile it instead$`).test(l))
    return done([{ kind: 'b209C-spike', bind: 'target0', restBind: 'multiB209C', sourceName }], [
      { kind: 'target', bind: 'target0', scope: 'target creature', label: 'Creature dealt 2 damage' },
      { kind: 'multi-target', bind: 'multiB209C', scope: 'target creature', min: 2, max: 2, excludeBind: 'target0', label: 'Two other creatures: the first takes 3 damage, the second 4' }]);

  if (l === 'choose a nonlegendary creature on the battlefield. target creature becomes a copy of that creature until end of turn')
    return done([{ kind: 'b209C-cytoshape', bind: 'target0', pickBind: 'modelB209C' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);

  if (l === 'destroy up to x target lands, where x is the number of verse counters on this enchantment') {
    const r = c('Destroy up to two target lands.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'multi-target') return null;
    return done(r.effects, [{ ...r.requirements[0], max: 'X', label: 'Choose up to as many lands as it had verse counters' }]);
  }

  if (l === 'create a 2/2 creature token of the chosen color and type')
    return done([{ kind: 'b209C-lab' }]);

  // Steam Vines / Kudzu: "it" is the enchanted land that became tapped.
  if (new RegExp(`^destroy it and ${self} deals 1 damage to that land's controller\\. that player attaches this aura to a land of their choice$`).test(l))
    return done([{ kind: 'b209C-vines', damage: 1, may: false, pickBind: 'landB209C', sourceName }]);
  if (l === "destroy it. that land's controller may attach this aura to a land of their choice")
    return done([{ kind: 'b209C-vines', damage: 0, may: true, pickBind: 'landB209C', sourceName }]);

  if (l === 'the next time a source of your choice would deal damage to you this turn, that damage is dealt to this creature instead'
    || l === `the next time a source of your choice would deal damage to you this turn, that damage is dealt to ${me} instead`)
    return done([{ kind: 'b179B-redirect', toController: true, srcBind: 'sourceB209C', amount: 99999, to: 'source', oneShot: true }],
      [{ kind: 'b110-pick-source', bind: 'sourceB209C', colors: [], label: 'a source of damage' }]);

  if (l === 'the next time a source of your choice would deal damage to you this turn, prevent that damage. you gain life equal to the damage prevented this way')
    return done([{ kind: 'b209C-reverse', bind: 'sourceB209C', source: sourceName }], [{ kind: 'b110-pick-source', bind: 'sourceB209C', colors: [], label: 'a source of damage' }]);

  if (l === 'prevent all damage target spell would deal this turn') {
    const r = c('Counter target spell.');
    if (!ok(r) || r.effects[0].kind !== 'counter-spell' || r.requirements.length !== 1) return null;
    return done([{ kind: 'b209C-hush', bind: r.requirements[0].bind }], r.requirements);
  }

  const bas = /^until end of turn, target creature with a \+1\/\+1 counter on it gains "whenever this creature deals combat damage to a creature, destroy that creature at end of combat\."?$/;
  if (bas.test(l)) {
    const r = c('Until end of turn, target creature gains "Whenever this creature deals combat damage to a creature, destroy that creature at end of combat."');
    if (!ok(r) || r.effects[0].kind !== 'grant-text' || r.requirements.length !== 1) return null;
    // requirements.js filters "with a counter on it" only; the +1/+1 kind is checked again as it resolves.
    return done([{ kind: 'b209C-basil', bind: r.requirements[0].bind, grant: r.effects[0] }], [{ ...r.requirements[0], scope: 'target creature with a +1/+1 counter on it' /* batch 99 review: requirements.js filters +1/+1 counters */, label: 'target creature with a +1/+1 counter on it' }]);
  }

  if (l === 'each player secretly chooses a number. then those numbers are revealed. each player with the highest number loses that much life. if you are one of those players, put two +1/+1 counters on this creature'
    || l === `each player secretly chooses a number. then those numbers are revealed. each player with the highest number loses that much life. if you are one of those players, put two +1/+1 counters on ${me}`)
    return done([{ kind: 'b209C-ogre-bid', pickBind: 'bidsB209C' }]);

  if (l === 'create a 4/4 red ogre creature token. starting with you, each player chooses an artifact, a creature, and a land from among the permanents controlled by the player to their left. destroy each permanent chosen this way') {
    const r = c('Create a 4/4 red Ogre creature token.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token') return null;
    return done([{ kind: 'b209C-rebuttal', pickBind: 'doomB209C', token: r.effects[0] }]);
  }

  if (l === 'look at the top ten cards of your library, exile up to two creature cards from among them, then shuffle. target opponent may choose one of the exiled cards and put it onto the battlefield under their control. put the rest onto the battlefield under your control')
    return done([{ kind: 'b209C-challenge', playerBind: 'player0', pickBind: 'challengeB209C' }], [aPlayer('opponent')]);

  if (l === "reveal your hand and discard a card of target opponent's choice. then that player reveals their hand and discards a card of your choice"
    || l === "reveal your hand and discard a card of target opponent's choice. then that player reveals their hand and discards a card of your choice. activate only as a sorcery")
    return done([{ kind: 'b209C-augermage', playerBind: 'player0', pickBind: 'augerB209C' }], [aPlayer('opponent')]);

  return null;
}

/** ops.js, as the spell or ability resolves: the choices made during resolution. */
export function gatherB209C(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b209C-') && x.pickBind)) {
    const source = top.name || top.sourceName || 'Card';
    const opt = (c, sub = '') => ({ id: c.instanceId, label: cardName(game, c), sub, instanceId: c.instanceId, definitionId: c.definitionId });
    const head = who => ({ playerId: who.playerId, cancellable: false, private: true, source, title: `${source} — ${who.displayName}` });
    const one = (key, who, prompt, options, extra = {}) => ask(`b209C:${key}`, () => ({ ...head(who), kind: 'choose-one', prompt, options, ...extra }));
    const many = (key, who, prompt, options, min, max) => [].concat(ask(`b209C:${key}`, () => ({ ...head(who), kind: 'choose-many', prompt, options, min, max })) || []);
    const none = { allowNone: true, noneLabel: 'None' };
    const sayName = (who, prompt) => {
      const seen = [...new Set((game.players || []).flatMap(p => ['battlefield', 'graveyard', 'exile'].flatMap(z => p.deck?.[z] || [])).map(c => cardName(game, c)))];
      return String(ask('b209C:name', () => ({ ...head(who), kind: 'text', prompt, suggestions: seen })) || '').trim();
    };
    const them = playerOf(game, bindings[e.playerBind]);
    switch (e.kind) {
      case 'b209C-pry':
        bindings[e.pickBind] = sayName(you, 'Choose a nonland card name.');
        break;
      case 'b209C-lockbox':
        bindings[e.pickBind] = sayName(you, 'Choose a card name.');
        break;
      case 'b209C-mindblaze': {
        const said = sayName(you, 'Choose a nonland card name.');
        const n = Number(ask('b209C:number', () => ({ ...head(you), private: false, kind: 'number', prompt: `How many cards named ${said} are in that library?`, min: 1, max: 99 })));
        bindings[e.pickBind] = { said, n };
        break;
      }
      case 'b209C-scrying': {
        let payer = null;
        for (const p of inOrder(game, game.activePlayerId || you.playerId)) {
          if (one(`pay:${p.playerId}`, p, `Pay {2} to make ${you.displayName} discard three cards?`, [{ id: 'yes', label: 'Pay {2}' }, { id: 'no', label: 'No' }], { private: false }) === 'yes') { payer = p.playerId; break; }
        }
        bindings[e.pickBind] = { payer, ids: [] };
        if (!payer) break;
        const coming = (you.deck.remainingLibrary || []).slice(0, 3);
        const rows = [...(you.deck.hand || []).filter(c => c.instanceId !== bindings.sourceId).map(c => opt(c, 'In your hand')), ...coming.map(c => opt(c, 'You draw this'))];
        bindings[e.pickBind].ids = rows.length <= 3 ? rows.map(r => r.id) : many('discard', you, 'Choose three cards to discard.', rows, 3, 3);
        break;
      }
      case 'b209C-converge': {
        const order = {};
        for (const p of inOrder(game, game.activePlayerId || you.playerId)) {
          const mine = living(game).flatMap(q => field(game, q)).filter(c => c.ownerId === p.playerId && !c.token && is(game, c, 'Enchantment'));
          if (mine.length > 1) order[p.playerId] = many(`order:${p.playerId}`, p, 'Choose the order. The first one you pick goes on top of your library.', mine.map(c => opt(c)), mine.length, mine.length);
        }
        bindings[e.pickBind] = order;
        break;
      }
      case 'b209C-sirocco': {
        const paid = [];
        let life = Number(them?.life || 0);
        for (const card of (them?.deck?.hand || []).filter(c => is(game, c, 'Instant') && (definitionFor(game, c)?.colors || []).includes('U'))) {
          if (life < 4) break;
          if (one(`life:${card.instanceId}`, them, `Pay 4 life to keep ${cardName(game, card)}? Otherwise you discard it.`, [{ id: 'yes', label: 'Pay 4 life' }, { id: 'no', label: 'Discard it' }]) !== 'yes') continue;
          paid.push(card.instanceId);
          life -= 4;
        }
        bindings[e.pickBind] = paid;
        break;
      }
      case 'b209C-cytoshape': {
        const rows = living(game).flatMap(q => field(game, q).filter(c => is(game, c, 'Creature') && !is(game, c, 'Legendary')).map(c => opt(c, `${q.displayName}'s creature`)));
        bindings[e.pickBind] = rows.length ? one('model', you, 'Choose a nonlegendary creature to copy.', rows, { private: false }) : null;
        break;
      }
      case 'b209C-vines': {
        const aura = fieldHit(game, bindings.sourceId), host = aura && fieldHit(game, aura.card.attachedTo);
        const who = host && playerOf(game, controllerOf(host));
        if (!who) { bindings[e.pickBind] = null; break; }
        const indestructible = isIndestructible(host.card, definitionFor(game, host.card), game);
        const rows = living(game).flatMap(q => field(game, q).filter(c => is(game, c, 'Land') && (indestructible || c.instanceId !== host.card.instanceId)).map(c => opt(c, `${q.displayName}'s land`)));
        bindings[e.pickBind] = { landId: host.card.instanceId, playerId: who.playerId, to: rows.length ? one('land', who, `${e.may ? 'You may attach' : 'Attach'} ${source} to a land.`, rows, { private: false, ...(e.may ? none : {}) }) : null };
        break;
      }
      case 'b209C-ogre-bid':
        bindings[e.pickBind] = inOrder(game, you.playerId).map(p => ({ playerId: p.playerId, n: Math.max(0, Math.floor(Number(ask(`b209C:bid:${p.playerId}`, () => ({ ...head(p), kind: 'number', prompt: 'Secretly choose a number.', min: 0, max: 999 }))) || 0)) }));
        break;
      case 'b209C-rebuttal': {
        const picks = [], order = inOrder(game, you.playerId);
        order.forEach((p, i) => {
          const left = order[(i + 1) % order.length];
          if (left.playerId === p.playerId) return;
          for (const type of ['Artifact', 'Creature', 'Land']) {
            const rows = field(game, left).filter(c => is(game, c, type)).map(c => opt(c, `${left.displayName}'s ${type.toLowerCase()}`));
            // The Ogre this spell makes first is on the battlefield when the choices are made.
            if (type === 'Creature' && left.playerId === you.playerId) rows.push({ id: OGRE, label: 'The new Ogre token', sub: `${left.displayName}'s creature` });
            if (!rows.length) continue;
            const id = rows.length === 1 ? rows[0].id : one(`${type}:${p.playerId}`, p, `Choose ${type === 'Artifact' ? 'an artifact' : `a ${type.toLowerCase()}`} ${left.displayName} controls. It will be destroyed.`, rows, { private: false });
            if (rows.some(r => r.id === id)) picks.push(id);
          }
        });
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b209C-challenge': {
        const seen = (you.deck.remainingLibrary || []).slice(0, 10);
        const all = seen.map(c => cardName(game, c)).join(', ') || 'nothing';
        const rows = seen.filter(c => is(game, c, 'Creature')).map(c => opt(c, 'Top ten cards'));
        const mine = rows.length ? many('exile', you, `You see: ${all}. Exile up to two creature cards.`, rows, 0, Math.min(2, rows.length)) : [];
        const theirs = them && mine.length ? one('take', them, 'You may put one of these onto the battlefield under your control.', rows.filter(r => mine.includes(r.id)), { private: false, ...none }) : null;
        bindings[e.pickBind] = { mine, theirs: mine.includes(theirs) ? theirs : null };
        break;
      }
      case 'b209C-augermage': {
        const got = { yours: null, theirs: null };
        const hand = (you.deck.hand || []).filter(c => c.instanceId !== bindings.sourceId);
        if (them && hand.length) got.yours = hand.length === 1 ? hand[0].instanceId : one('yours', them, `${you.displayName} reveals their hand. Choose the card they discard.`, hand.map(c => opt(c, `${you.displayName}'s hand`)));
        const other = them?.deck?.hand || [];
        if (other.length) got.theirs = other.length === 1 ? other[0].instanceId : one('theirs', you, `${them.displayName} reveals their hand. Choose the card they discard.`, other.map(c => opt(c, `${them.displayName}'s hand`)));
        bindings[e.pickBind] = got;
        break;
      }
      default: break;
    }
  }
}

/** Apply a b209C-* effect. `run(effects, extraBindings, controllerId)` applies further effects. */
export function applyB209C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  const me = playerOf(game, controllerId);
  const got = bindings[effect.pickBind];
  const them = effect.playerBind ? playerOf(game, bindings[effect.playerBind]) : null;
  const discard = (player, card) => {
    const definitionId = card.definitionId, typeLine = String(definitionFor(game, card)?.typeLine || ''), name = cardName(game, card);
    moveCard(game, card.instanceId, 'graveyard', { onEvent: emit });
    emit({ type: 'discard', playerId: player.playerId, sourceId: card.instanceId, definitionId, typeLine });
    notes.push(`${player.displayName} discards ${name}.`);
  };
  const reveal = (player, cards) => notes.push(`${player.displayName} reveals ${cards.length ? cards.map(c => cardName(game, c)).join(', ') : 'an empty hand'}.`);
  const inHand = (player, id) => (player?.deck?.hand || []).find(c => c.instanceId === id);

  if (k === 'b209C-pry') {
    if (!them) return;
    notes.push(`${me.displayName} names “${got}”.`);
    const hand = [...(them.deck.hand || [])];
    reveal(them, hand);
    const card = hand.find(c => hasName(game, c, got) && !is(game, c, 'Land'));
    if (card) discard(them, card); else run([{ kind: 'draw', scope: 'you', amount: 1 }]);
    return;
  }
  if (k === 'b209C-lockbox') {
    const topCard = me?.deck?.remainingLibrary?.[0];
    if (!topCard) { notes.push('The library is empty.'); return; }
    notes.push(`${me.displayName} names “${got}” and reveals ${cardName(game, topCard)}.`);
    if (!hasName(game, topCard, got)) return;
    const src = fieldHit(game, bindings.sourceId);
    if (src && controllerOf(src) === controllerId) run([{ kind: 'sacrifice', targetId: bindings.sourceId }]);
    run([{ kind: 'draw', scope: 'you', amount: 3 }]);
    return;
  }
  if (k === 'b209C-mindblaze') {
    if (!them || !got) return;
    const library = them.deck.remainingLibrary || [];
    const n = library.filter(c => hasName(game, c, got.said) && !is(game, c, 'Land')).length;
    notes.push(`${me.displayName} names “${got.said}” and ${got.n}. ${them.displayName} reveals their library: ${n} card${n === 1 ? '' : 's'} with that name.`);
    if (n === got.n) run([{ kind: 'damage', bind: effect.playerBind, amount: 8, sourceName: effect.sourceName }]);
    run([{ kind: 'shuffle', scope: 'you' }], null, them.playerId);
    return;
  }
  if (k === 'b209C-scrying') {
    run([{ kind: 'draw', scope: 'you', amount: 3 }]);
    if (!got?.payer) { notes.push('No player pays {2}.'); return; }
    const payer = playerOf(game, got.payer);
    notes.push(`${payer.displayName} pays {2}.`);
    for (const id of got.ids) { const card = inHand(me, id); if (card) discard(me, card); }
    return;
  }
  if (k === 'b209C-converge') {
    const all = living(game).flatMap(q => field(game, q)).filter(c => is(game, c, 'Enchantment'));
    const rank = c => { const o = got?.[c.ownerId] || [], i = o.indexOf(c.instanceId); return i < 0 ? o.length : i; };
    // The last card put on top ends up highest: move in reverse order of the owner's picks.
    for (const card of [...all].sort((a, b) => rank(b) - rank(a))) {
      notes.push(`${cardName(game, card)} is put on top of its owner's library.`);
      moveCard(game, card.instanceId, 'library', { position: 'top', onEvent: emit });
    }
    return;
  }
  if (k === 'b209C-sirocco') {
    if (!them) return;
    const hand = [...(them.deck.hand || [])];
    reveal(them, hand);
    const paid = new Set(got || []);
    for (const card of hand.filter(c => is(game, c, 'Instant') && (definitionFor(game, c)?.colors || []).includes('U'))) {
      if (paid.has(card.instanceId) && Number(them.life || 0) >= 4) {
        notes.push(`${them.displayName} pays 4 life to keep ${cardName(game, card)}.`);
        run([{ kind: 'life', scope: 'you', amount: 4, deltaSign: -1 }], null, them.playerId);
      } else discard(them, card);
    }
    return;
  }
  if (k === 'b209C-spike') {
    const rest = [].concat(bindings[effect.restBind] || []);
    const rows = [[bindings[effect.bind], 2], [rest[0], 3], [rest[1], 4]].filter(([id]) => fieldHit(game, id) && is(game, fieldHit(game, id).card, 'Creature'));
    for (const [id, amount] of rows) run([{ kind: 'damage', bind: 'spikeB209C', amount, exileIfDies: true, sourceName: effect.sourceName }], { spikeB209C: id });
    delete bindings.spikeB209C;
    return;
  }
  if (k === 'b209C-cytoshape') {
    const hit = fieldHit(game, bindings[effect.bind]), model = fieldHit(game, got);
    if (!hit || !model) { notes.push('There is no creature to copy.'); return; }
    const before = cardName(game, hit.card);
    hit.card.copyDef = { ...copyableDef(game, model.card), definitionId: hit.card.definitionId };
    hit.card.copyUntilTurn = game.turnNumber;
    notes.push(`${before} becomes a copy of ${cardName(game, model.card)} until end of turn.`);
    return;
  }
  if (k === 'b209C-basil') {
    const hit = fieldHit(game, bindings[effect.bind]);
    if (!hit || !(Number(hit.card.counters?.['+1/+1'] || 0) > 0)) { notes.push('The target has no +1/+1 counter.'); return; }
    run([effect.grant]);
    return;
  }
  if (k === 'b209C-lab') {
    const card = locateCardInGame(game, bindings.sourceId)?.card;
    const color = card?.chosenColor, type = String(card?.chosenCreatureType || '').trim();
    if (!color || !type) { notes.push('No color and creature type were chosen.'); return; }
    run([{ kind: 'create-token', amount: 1, power: 2, toughness: 2, name: type, typeLine: `Token Creature — ${type}`, keywords: [], colors: [color] }]);
    return;
  }
  if (k === 'b209C-vines') {
    const aura = fieldHit(game, bindings.sourceId);
    if (!got) { notes.push('The land is no longer enchanted.'); return; }
    const land = fieldHit(game, got.landId);
    const to = fieldHit(game, got.to);
    // Attach before the destroy is checked against the Aura: an Aura with no land goes to the graveyard.
    if (to && aura) aura.card.attachedTo = got.to;
    if (land) run([{ kind: 'destroy', bind: 'landB209Cgone' }], { landB209Cgone: got.landId });
    delete bindings.landB209Cgone;
    if (effect.damage) run([{ kind: 'damage', bind: 'vinesB209C', amount: effect.damage, sourceName: effect.sourceName }], { vinesB209C: got.playerId });
    delete bindings.vinesB209C;
    if (to && aura) notes.push(`${cardName(game, aura.card)} is attached to ${cardName(game, to.card)}.`);
    else if (aura && !fieldHit(game, got.landId)) { notes.push(`${cardName(game, aura.card)} has nothing to enchant and goes to the graveyard.`); moveCard(game, aura.card.instanceId, 'graveyard', { onEvent: emit }); }
    syncAttachments(game);
    return;
  }
  if (k === 'b209C-reverse') {
    const id = bindings[effect.bind];
    if (!id) { notes.push('There is no source to choose.'); return; }
    game.damagePrevention = game.damagePrevention || [];
    game.damagePrevention.push({ targetId: controllerId, sourceId: id, amount: 99999, oneShot: true, expires: 'cleanup', b207A: { playerId: controllerId, source: effect.source } });
    notes.push('The next damage from the chosen source is prevented.');
    return;
  }
  if (k === 'b209C-hush') {
    const spell = (game.stack || []).find(x => x.id === bindings[effect.bind]);
    if (!spell?.card) { notes.push('The spell is no longer on the stack.'); return; }
    game.damagePrevention = game.damagePrevention || [];
    game.damagePrevention.push({ anyTarget: true, sourceId: spell.card.instanceId, amount: 99999, expires: 'cleanup' });
    notes.push(`All damage ${cardName(game, spell.card)} would deal this turn is prevented.`);
    return;
  }
  if (k === 'b209C-ogre-bid') {
    const bids = got || [];
    if (!bids.length) return;
    const best = Math.max(...bids.map(b => b.n));
    notes.push(bids.map(b => `${playerOf(game, b.playerId)?.displayName}: ${b.n}`).join(', ') + '.');
    for (const b of bids.filter(x => x.n === best)) if (best > 0) run([{ kind: 'life', scope: 'you', amount: best, deltaSign: -1 }], null, b.playerId);
    if (bids.some(b => b.n === best && b.playerId === controllerId) && fieldHit(game, bindings.sourceId)) run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 2 }]);
    return;
  }
  if (k === 'b209C-rebuttal') {
    const tokens = () => (me?.deck?.battlefield || []).filter(c => c.token).map(c => c.instanceId);
    const before = new Set(tokens());
    run([effect.token]);
    const ogre = tokens().find(id => !before.has(id));
    const ids = [...new Set((got || []).map(id => (id === OGRE ? ogre : id)).filter(id => fieldHit(game, id)))];
    if (ids.length) run([{ kind: 'destroy-many', bind: 'doomedB209C' }], { doomedB209C: ids });
    delete bindings.doomedB209C;
    return;
  }
  if (k === 'b209C-challenge') {
    if (!got) return;
    const library = me.deck.remainingLibrary || [];
    for (const id of got.mine) if (library.some(c => c.instanceId === id)) moveCard(game, id, 'exile', { onEvent: emit });
    run([{ kind: 'shuffle', scope: 'you' }]);
    const enter = (id, who) => {
      const h = locateCardInGame(game, id);
      if (!h || h.zone !== 'exile') return;
      notes.push(`${cardName(game, h.card)} enters under ${playerOf(game, who)?.displayName}'s control.`);
      moveCard(game, id, 'battlefield', { controllerId: who, onEvent: emit });
    };
    if (got.theirs && them) enter(got.theirs, them.playerId);
    for (const id of got.mine.filter(x => x !== got.theirs)) enter(id, controllerId);
    return;
  }
  if (k === 'b209C-augermage') {
    if (!got) return;
    reveal(me, me.deck.hand || []);
    const mine = inHand(me, got.yours);
    if (mine) discard(me, mine);
    if (!them) return;
    reveal(them, them.deck.hand || []);
    const theirs = inHand(them, got.theirs);
    if (theirs) discard(them, theirs);
    return;
  }
}
