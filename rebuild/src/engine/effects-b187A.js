// Card rules batch 77 (agent A, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability resolves are
// custom requirement kinds (b187A-…); the graveyard targets of All Suns' Dawn are a cast-time b101-gy-cards requirement.
//  All Suns' Dawn, Sudden Demise, Pieces of the Puzzle, Huatli (Dinosaur Knight), Death or Glory, Swat Away, Covetous Elegy,
//  Bag of Tricks, True Polymorph, Mercurial Transformation, Reweave, Ral (Izzet Viceroy), Fire Giant's Fury, Spelljack,
//  Psychotic Episode, Agonizing Remorse, Mirror of Fate, Artisan of Forms, Exotic Pets.
import { definitionFor, locateCardInGame, moveCard, copyableDef } from './effects.js';
import { cardHasKeyword } from './combat.js';
import { shuffleLibrary } from './deck.js';
import { refreshManaSource } from './transactions.js';
import { applyB128C } from './effects-b128C.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const living = game => (game.players || []).filter(p => !p.eliminated);
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const head = d => String(d?.typeLine || '').split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const COLORS = [['W', 'white'], ['U', 'blue'], ['B', 'black'], ['R', 'red'], ['G', 'green']];
const PERMANENT_TYPES = ['Artifact', 'Creature', 'Enchantment', 'Land', 'Planeswalker', 'Battle'];
const ask = (kind, bind, extra = {}) => ({ kind, bind, ...extra });

/** Whole-text reader: returns a compiled result or null. */
export function wholeB187A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase();
  const c = t => compileFn(t, { sourceName });
  let m;

  if (/^for each color, return up to one target card of that color from your graveyard to your hand\. exile all suns' dawn$/.test(l)) {
    const binds = COLORS.map(([k]) => `sun${k}B187A`);
    return done([{ kind: 'b187A-suns', binds }, { kind: 'exile-self' }],
      COLORS.map(([color, word], i) => ({ kind: 'b101-gy-cards', b187A: 'color', color, others: binds.slice(0, i), bind: binds[i], label: `up to one target ${word} card` })));
  }
  if (/^choose a color\. sudden demise deals x damage to each creature of the chosen color$/.test(l))
    return done([{ kind: 'b187A-demise', bind: 'color0', sourceName }], [{ kind: 'color', bind: 'color0', includeColorless: false, label: 'Choose a color' }]);
  if (l === 'reveal the top five cards of your library. put up to two instant and/or sorcery cards from among them into your hand and the rest into your graveyard') {
    const a = c('Reveal the top five cards of your library. Put up to two instant or sorcery cards from among them into your hand and the rest into your graveyard.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'dig' ? done(a.effects, a.requirements) : null;
  }
  if (l === "target dinosaur you control deals damage equal to its power to target creature you don't control") {
    const a = c("Target creature you control deals damage equal to its power to target creature you don't control.");
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'damage-from-selected-creature') return null;
    return done(a.effects, a.requirements.map((r, i) => (i === 0 ? { ...r, scope: 'target dinosaur creature you control', label: 'target Dinosaur you control' } : r)));
  }
  if (l === "separate all creature cards in your graveyard into two piles. exile the pile of an opponent's choice and return the other to the battlefield")
    return done([{ kind: 'b187A-glory', bind: 'glory187A' }], [ask('b187A-glory', 'glory187A')]);
  if (/^(?:this spell costs \{2\} less to cast if a creature is attacking you\. )?the owner of target spell or creature puts it on their choice of the top or bottom of their library$/.test(l))
    return done([{ kind: 'b187A-swat', bind: 'where187A', targetBind: 'target0' }],
      [{ kind: 'target', bind: 'target0', scope: 'target spell or creature', label: 'target spell or creature' }, ask('b187A-swat', 'where187A', { targetBind: 'target0' })]);
  if (l === 'each player chooses up to two creatures they control, then sacrifices the rest. then you create a tapped treasure token for each creature your opponents control') {
    const t = c('Create a tapped Treasure token.');
    if (!ok(t) || t.effects.length !== 1 || t.effects[0].kind !== 'create-token') return null;
    return done([{ kind: 'b187A-elegy', bind: 'elegy187A', token: t.effects[0] }], [ask('b187A-elegy', 'elegy187A')]);
  }
  if (l === 'roll a d8. reveal cards from the top of your library until you reveal a creature card with mana value equal to the result. put that card onto the battlefield and the rest on the bottom of your library in a random order')
    return done([{ kind: 'roll-die', sides: 8 }, { kind: 'b187A-tricks' }]);
  if (l === 'target artifact or creature becomes a copy of another target artifact or creature')
    return done([{ kind: 'b187A-polymorph', bind: 'target0', fromBind: 'target1' }],
      [{ kind: 'target', bind: 'target0', scope: 'target artifact or creature', label: 'target artifact or creature that changes' },
        { kind: 'target', bind: 'target1', scope: 'target artifact or creature', label: 'another target artifact or creature to copy', excludeBind: 'target0' }]);
  if (l === 'until end of turn, target nonland permanent loses all abilities and becomes your choice of a blue frog creature with base power and toughness 1/1 or a blue octopus creature with base power and toughness 4/4') {
    const forms = ['Frog with base power and toughness 1/1', 'Octopus with base power and toughness 4/4'].map(f => c(`Until end of turn, target creature loses all abilities and becomes a blue ${f}.`));
    if (!forms.every(a => ok(a) && a.requirements.length === 1)) return null;
    return done([{ kind: 'b187A-mercurial', bind: 'form187A', forms: { frog: forms[0].effects, octopus: forms[1].effects } }],
      [{ ...forms[0].requirements[0], scope: 'target nonland permanent', label: 'target nonland permanent' }, ask('b187A-form', 'form187A')]);
  }
  if (l === "target permanent's controller sacrifices it. if the player does, they reveal cards from the top of their library until they reveal a permanent card that shares a card type with the sacrificed permanent, put that card onto the battlefield, then shuffle")
    return done([{ kind: 'b187A-reweave', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target permanent', label: 'target permanent' }]);
  if (l === 'you get an emblem with "whenever you cast an instant or sorcery spell, this emblem deals 4 damage to any target and you draw two cards."'
    || l === 'you get an emblem with "whenever you cast an instant or sorcery spell, this emblem deals 4 damage to any target and you draw two cards"') {
    const inner = c('This emblem deals 4 damage to any target and you draw two cards.');
    return ok(inner) ? done([{ kind: 'emblem', text: 'Whenever you cast an instant or sorcery spell, this emblem deals 4 damage to any target and you draw two cards.' }]) : null;
  }
  if (l === 'target giant you control gets +2/+2 and gains trample until end of turn. whenever it deals combat damage to a player this turn, exile that many cards from the top of your library. until the end of your next turn, you may play those cards') {
    const a = c('Target creature you control gets +2/+2 and gains trample until end of turn.');
    const b = c('Exile that many cards from the top of your library. Until the end of your next turn, you may play those cards.');
    if (!ok(a) || !ok(b) || a.requirements.length !== 1 || b.requirements.length || b.effects[0].kind !== 'impulse') return null;
    // "that many" is the damage the watched creature dealt (the watcher's event)
    b.effects[0] = { ...b.effects[0], amount: { kind: 'binding', bind: 'eventAmount' } };
    return done([...a.effects, { kind: 'b187A-fury', bind: a.requirements[0].bind, effects: b.effects }],
      [{ ...a.requirements[0], scope: 'target giant creature you control', label: 'target Giant you control' }]);
  }
  if (/^counter target spell\. if that spell is countered this way, exile it instead of putting it into its owner's graveyard\. you may play it without paying its mana cost for as long as it remains exiled$/.test(l)) {
    const a = c("Counter target spell. If that spell is countered this way, exile it instead of putting it into its owner's graveyard.");
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'counter-spell') return null;
    return done([{ kind: 'b187A-jack-mark', bind: a.effects[0].bind }, a.effects[0], { kind: 'b187A-jack-permit' }], a.requirements);
  }
  if (l === 'target player reveals their hand and the top card of their library. you choose a card revealed this way. that player puts the chosen card on the bottom of their library')
    return done([{ kind: 'b187A-episode', bind: 'episode187A' }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' }, ask('b187A-episode', 'episode187A')]);
  if (l === 'target opponent reveals their hand. you choose a nonland card from it or a card from their graveyard. exile that card. you lose 1 life')
    return done([{ kind: 'b187A-remorse', bind: 'remorse187A' }, { kind: 'life', scope: 'you', amount: 1, deltaSign: -1 }],
      [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }, ask('b187A-remorse', 'remorse187A')]);
  if (l === 'choose up to seven face-up exiled cards you own. exile all the cards from your library, then put the chosen cards on top of your library')
    return done([{ kind: 'b187A-fate', bind: 'fate187A' }], [ask('b187A-fate', 'fate187A')]);
  if (l === 'you may have this creature become a copy of target creature, except it has this ability')
    return done([{ kind: 'condition', test: 'chosen', bind: 'mayDo187A', skip: 1 }, { kind: 'b187A-artisan', bind: 'target0' }],
      [{ kind: 'yes-no', bind: 'mayDo187A', label: 'Become a copy of the target creature?' }, { kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);
  if ((m = l.match(/^create two 1\/1 blue fish creature tokens with "this token can't be blocked\." then for each kind of counter among creatures you control, put a counter of that kind on either of those tokens$/))) {
    const t = c('Create two 1/1 blue Fish creature tokens with "This token can\'t be blocked."');
    if (!ok(t) || t.effects.length !== 1 || t.effects[0].kind !== 'create-token') return null;
    return done([{ kind: 'b187A-pets', bind: 'pets187A', token: t.effects[0] }], [ask('b187A-pets', 'pets187A')]);
  }
  return null;
}

// ---------------------------------------------------------------- cast-time graveyard targets (b101-gy-cards with b187A)

export function gatherGyB187A(game, ctx, req, bindings, askFn, key, title, base, util) {
  const me = ctx.player;
  const taken = (req.others || []).flatMap(b => [].concat(bindings[b] || []));
  const rows = (me.deck.graveyard || []).filter(x => !taken.includes(x.instanceId) && x.instanceId !== bindings.sourceId && (definitionFor(game, x)?.colors || []).includes(req.color));
  bindings[req.bind] = rows.length ? [].concat(askFn(key, () => ({ ...base, kind: 'choose-many', title, prompt: `Choose ${req.label}.`, min: 0, max: 1, options: rows.map(x => util.cardOption(game, x, me, 'Your graveyard')) })) || []) : [];
  return true;
}

// ---------------------------------------------------------------- choices made as the spell or ability resolves

const counterKinds = (game, playerId) => [...new Set((playerOf(game, playerId)?.deck.battlefield || []).filter(x => isType(definitionFor(game, x), 'Creature'))
  .flatMap(x => Object.entries(x.counters || {}).filter(([, n]) => Number(n) > 0).map(([k]) => k)))];

export function gatherB187A(game, ctx, req, bindings, askFn, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b187A-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const set = v => { bindings[req.bind] = v; return true; };
  const row = (x, q, sub) => util.cardOption(game, x, q, sub);
  const one = (sub, q, rows, prompt, extra = {}) => askFn(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: name, prompt, options: rows, ...extra }));
  const many = (sub, q, rows, min, max, prompt, extra = {}) => (rows.length && max > 0 ? [].concat(askFn(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', title: name, prompt, options: rows, min, max, ...extra })) || []) : []);
  const opponents = () => living(game).filter(p => p.playerId !== me.playerId);

  if (k === 'b187A-glory') {
    const cards = (me.deck.graveyard || []).filter(x => isType(definitionFor(game, x), 'Creature'));
    if (!cards.length) return set(null);
    const a = many('pileA', me, cards.map(x => row(x, me, 'Your graveyard')), 0, cards.length, 'Separate your creature cards into two piles: choose the first pile (the rest form the second).');
    const b = cards.map(x => x.instanceId).filter(id => !a.includes(id));
    const opps = opponents();
    if (!opps.length) return set({ exile: a, back: b });
    const who = opps.length === 1 ? opps[0] : playerOf(game, one('who', me, opps.map(p => ({ id: p.playerId, label: p.displayName, playerId: p.playerId })), 'Which opponent chooses the pile to exile?'));
    const label = ids => (ids.length ? ids.map(id => nameOf(game, cards.find(x => x.instanceId === id))).join(', ') : 'nothing');
    const which = one('pile', who, [{ id: 'a', label: `Exile: ${label(a)}` }, { id: 'b', label: `Exile: ${label(b)}` }], `${me.displayName} returns the other pile to the battlefield. Which pile is exiled?`);
    return set(which === 'a' ? { exile: a, back: b } : { exile: b, back: a });
  }
  if (k === 'b187A-swat') {
    const id = bindings[req.targetBind];
    const spell = (game.stack || []).find(x => x.id === id), card = spell ? spell.card : onField(game, id)?.card;
    const owner = card && playerOf(game, card.ownerId || spell?.controllerId);
    if (!owner) return set(null);
    return set(one('where', owner, [{ id: 'top', label: 'On top of your library' }, { id: 'bottom', label: 'On the bottom of your library' }], `Put ${nameOf(game, card)} where?`));
  }
  if (k === 'b187A-elegy') {
    const order = living(game), start = Math.max(0, order.findIndex(p => p.playerId === game.activePlayerId));
    const keep = {};
    for (const q of [...order.slice(start), ...order.slice(0, start)]) {
      const rows = (q.deck.battlefield || []).filter(x => isType(definitionFor(game, x), 'Creature')).map(x => row(x, q));
      keep[q.playerId] = many(`keep-${q.playerId}`, q, rows, 0, Math.min(2, rows.length), 'Choose up to two creatures to keep. You sacrifice the rest.');
    }
    return set(keep);
  }
  if (k === 'b187A-form') return set(one('form', me, [{ id: 'frog', label: 'Blue Frog 1/1' }, { id: 'octopus', label: 'Blue Octopus 4/4' }], 'What does it become?'));
  if (k === 'b187A-episode') {
    const who = playerOf(game, bindings.player0);
    if (!who) return set(null);
    const top = (who.deck.remainingLibrary || [])[0];
    const rows = [...(who.deck.hand || []).map(x => row(x, who, 'Their hand')), ...(top ? [row(top, who, 'Top of their library')] : [])];
    if (!rows.length) return set(null);
    return set(one('card', me, rows, `${who.displayName} reveals these. Choose one to put on the bottom of their library.`, { private: false }));
  }
  if (k === 'b187A-remorse') {
    const who = playerOf(game, bindings.player0);
    if (!who) return set(null);
    const rows = [...(who.deck.hand || []).filter(x => !isType(definitionFor(game, x), 'Land')).map(x => row(x, who, 'Their hand')), ...(who.deck.graveyard || []).map(x => row(x, who, 'Their graveyard'))];
    const hand = (who.deck.hand || []).map(x => nameOf(game, x)).join(', ') || 'no cards';
    if (!rows.length) return set(null);
    return set(one('card', me, rows, `${who.displayName}'s hand: ${hand}. Choose a card to exile.`, { private: false }));
  }
  if (k === 'b187A-fate') {
    const rows = (me.deck.exile || []).filter(x => !x.token && !x.faceDown && !x.faceDownKind && !x.faceDownExile && x.ownerId === me.playerId).map(x => row(x, me, 'Your exile'));
    return set(many('pick', me, rows, 0, Math.min(7, rows.length), 'Choose up to seven cards to put on top of your library. The first one chosen goes on top.'));
  }
  if (k === 'b187A-pets') {
    const picks = counterKinds(game, me.playerId).map(kind => [kind, one(`kind-${kind}`, me, [{ id: '0', label: 'First Fish' }, { id: '1', label: 'Second Fish' }], `Which new Fish gets the ${kind} counter?`)]);
    return set(picks);
  }
  return false;
}

// ---------------------------------------------------------------- effects

export function applyB187A(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  const me = playerOf(game, controllerId);
  const chosen = bindings[effect.bind];
  const toZone = (id, zone, opts = {}) => moveCard(game, id, zone, { ...opts, onEvent: emitFx });
  const inZone = (p, zone, id) => (p?.deck?.[zone] || []).some(x => x.instanceId === id);

  if (k === 'b187A-suns') {
    const ids = [...new Set(effect.binds.flatMap(b => [].concat(bindings[b] || [])))].filter(id => inZone(me, 'graveyard', id));
    for (const id of ids) toZone(id, 'hand');
    notes.push(`${me.displayName} returns ${ids.length} card${ids.length === 1 ? '' : 's'} to their hand.`);
    return true;
  }
  if (k === 'b187A-demise') {
    if (chosen) run([{ kind: 'damage-each', amount: 'X', filter: `creature|color:${chosen}`, creatures: 'all', players: null, sourceName: effect.sourceName }]);
    return true;
  }
  if (k === 'b187A-glory') {
    if (!chosen) return true;
    for (const id of chosen.exile) if (inZone(me, 'graveyard', id)) toZone(id, 'exile');
    for (const id of chosen.back) if (inZone(me, 'graveyard', id)) toZone(id, 'battlefield', { controllerId });
    notes.push(`${me.displayName} returns ${chosen.back.length} and exiles ${chosen.exile.length} creature card(s).`);
    return true;
  }
  if (k === 'b187A-swat') {
    if (!chosen) return true;
    const id = bindings[effect.targetBind], i = (game.stack || []).findIndex(x => x.id === id);
    if (i >= 0) {
      const [obj] = game.stack.splice(i, 1);
      const owner = playerOf(game, obj.card?.ownerId || obj.controllerId);
      if (obj.kind === 'spell' && owner) {
        delete obj.card.exileInsteadOfGraveyard;
        obj.card.zone = 'library'; obj.card.controllerId = owner.playerId;
        if (chosen === 'top') owner.deck.remainingLibrary.unshift(obj.card); else owner.deck.remainingLibrary.push(obj.card);
      }
      notes.push(`${obj.label || nameOf(game, obj.card)} goes to the ${chosen} of its owner's library.`);
    } else if (onField(game, id)) {
      notes.push(`${nameOf(game, onField(game, id).card)} goes to the ${chosen} of its owner's library.`);
      toZone(id, 'library', { position: chosen });
    }
    return true;
  }
  if (k === 'b187A-elegy') {
    if (!chosen) return true;
    const lose = living(game).flatMap(q => (q.deck.battlefield || []).filter(x => isType(definitionFor(game, x), 'Creature') && !(chosen[q.playerId] || []).includes(x.instanceId)).map(x => x.instanceId));
    for (const id of lose) if (onField(game, id)) toZone(id, 'graveyard', { moveReason: 'sacrifice' });
    notes.push(`${lose.length} creature(s) are sacrificed.`);
    const n = living(game).filter(q => q.playerId !== controllerId).reduce((t, q) => t + (q.deck.battlefield || []).filter(x => isType(definitionFor(game, x), 'Creature')).length, 0);
    if (n) run([{ ...effect.token, amount: n }]);
    return true;
  }
  if (k === 'b187A-tricks') {
    const lib = me.deck.remainingLibrary, want = Number(bindings.dieResult);
    let n = 0, found = null;
    while (n < lib.length) { const d = definitionFor(game, lib[n]); n++; if (isType(d, 'Creature') && Number(d?.manaValue ?? d?.cmc ?? 0) === want) { found = lib[n - 1]; break; } }
    const rest = lib.splice(0, n).filter(x => x !== found);
    if (found) lib.unshift(found);
    for (let j = rest.length - 1; j > 0; j--) { const r = Math.floor(Math.random() * (j + 1)); [rest[j], rest[r]] = [rest[r], rest[j]]; }
    lib.push(...rest);
    if (found) { notes.push(`${me.displayName} reveals ${nameOf(game, found)} and puts it onto the battlefield.`); toZone(found.instanceId, 'battlefield', { controllerId }); }
    else notes.push(`${me.displayName} reveals no creature card with mana value ${want}.`);
    return true;
  }
  if (k === 'b187A-polymorph' || k === 'b187A-artisan') {
    const a = onField(game, k === 'b187A-artisan' ? bindings.sourceId : chosen), b = onField(game, bindings[k === 'b187A-artisan' ? effect.bind : effect.fromBind]);
    if (!a || !b || a.card === b.card) { notes.push('Nothing is copied.'); return true; }
    const before = nameOf(game, a.card);
    const keep = k === 'b187A-artisan' ? String(definitionFor(game, a.card)?.oracleText || '').split('\n').find(line => /become a copy of target creature, except it has this ability/i.test(line)) : null;
    const base = copyableDef(game, b.card);
    a.card.copyDef = { ...base, definitionId: a.card.definitionId, oracleText: [base.oracleText, keep].filter(Boolean).join('\n') };
    delete a.card.copyUntilTurn;
    refreshManaSource(game, a.player, a.card);
    notes.push(`${before} becomes a copy of ${nameOf(game, b.card)}.`);
    return true;
  }
  if (k === 'b187A-mercurial') {
    const forms = effect.forms[chosen];
    if (forms) run(forms);
    return true;
  }
  if (k === 'b187A-reweave') {
    const hit = onField(game, chosen);
    if (!hit) return true;
    const types = PERMANENT_TYPES.filter(t => isType(definitionFor(game, hit.card), t)), who = hit.player;
    notes.push(`${who.displayName} sacrifices ${nameOf(game, hit.card)}.`);
    toZone(chosen, 'graveyard', { moveReason: 'sacrifice' });
    if (onField(game, chosen)) return true;
    const lib = who.deck.remainingLibrary;
    const found = lib.find(x => types.some(t => isType(definitionFor(game, x), t)));
    if (found) { notes.push(`${who.displayName} reveals ${nameOf(game, found)} and puts it onto the battlefield.`); toZone(found.instanceId, 'battlefield', { controllerId: who.playerId }); }
    shuffleLibrary(who.deck);
    return true;
  }
  if (k === 'b187A-fury') {
    const id = bindings[effect.bind];
    if (!onField(game, id)) return true;
    applyB128C(game, controllerId, { kind: 'b128C-watch', ev: 'combat-damage-player', repeat: true, self: true, effects: effect.effects }, { ...bindings, sourceId: id }, notes);
    return true;
  }
  if (k === 'b187A-jack-mark') { const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]); bindings.b187Ajacked = obj?.kind === 'spell' ? obj.card.instanceId : null; return true; }
  if (k === 'b187A-jack-permit') {
    const h = bindings.b187Ajacked && locateCardInGame(game, bindings.b187Ajacked);
    if (h && h.zone === 'exile') { h.card.playPermission = { playerId: controllerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: false, free: true }; notes.push(`${me.displayName} may play ${nameOf(game, h.card)} without paying its mana cost.`); }
    return true;
  }
  if (k === 'b187A-episode') {
    const who = playerOf(game, bindings.player0);
    if (!who || !chosen) return true;
    if (inZone(who, 'hand', chosen) || inZone(who, 'remainingLibrary', chosen)) {
      const h = locateCardInGame(game, chosen);
      notes.push(`${who.displayName} puts ${nameOf(game, h.card)} on the bottom of their library.`);
      const [card] = h.array.splice(h.index, 1);
      card.zone = 'library'; who.deck.remainingLibrary.push(card);
    }
    return true;
  }
  if (k === 'b187A-remorse') {
    const who = playerOf(game, bindings.player0);
    if (chosen && (inZone(who, 'hand', chosen) || inZone(who, 'graveyard', chosen))) { notes.push(`${nameOf(game, locateCardInGame(game, chosen).card)} is exiled.`); toZone(chosen, 'exile'); }
    return true;
  }
  if (k === 'b187A-fate') {
    const ids = [].concat(chosen || []).filter(id => inZone(me, 'exile', id)).slice(0, 7);
    for (const x of [...(me.deck.remainingLibrary || [])]) toZone(x.instanceId, 'exile');
    for (const id of [...ids].reverse()) toZone(id, 'library', { position: 'top' });
    notes.push(`${me.displayName} exiles their library and puts ${ids.length} card(s) on top of it.`);
    return true;
  }
  if (k === 'b187A-pets') {
    const before = new Set((me.deck.battlefield || []).map(x => x.instanceId));
    run([effect.token]);
    const fish = (me.deck.battlefield || []).filter(x => !before.has(x.instanceId)).map(x => x.instanceId);
    for (const [kind, which] of chosen || []) {
      const id = fish[Number(which)] || fish[0];
      if (id) run([{ kind: 'counter', bind: 'b187Afish', counter: kind, amount: 1 }], { b187Afish: id });
    }
    return true;
  }
  return false;
}

/** Swat Away: "This spell costs {2} less to cast if a creature is attacking you." (casting.js costChanges) */
export function costLessB187A(game, player, def) {
  if (!/This spell costs \{2\} less to cast if a creature is attacking you\./i.test(String(def?.oracleText || ''))) return 0;
  return (game.combatState?.attackers || []).some(a => a.defenderId === player.playerId && !a.targetId && onField(game, a.instanceId)) ? 2 : 0;
}

/** Viral Spawning: "Corrupted — … this card is in your graveyard, it has flashback {2}{G}." (casting.js castModes) */
export function corruptedFlashbackB187A(game, player, def) {
  const m = String(def?.oracleText || '').match(/(?:^|\n)Corrupted \u2014 As long as an opponent has three or more poison counters and this card is in your graveyard, it has flashback ((?:\{[^}]+\})+)/i);
  return m && (game.players || []).some(q => !q.eliminated && q.playerId !== player.playerId && Number(q.poison || 0) >= 3) ? m[1] : null;
}
