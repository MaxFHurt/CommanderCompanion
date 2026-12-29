// Card rules batch 71 (agent B): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
//  - Luck Bobblehead, Zodiark, Old Stickfingers, Mirror March, Cleaver Skaab, Everything Comes to Dust, Demonic Junker,
//    Nanogene Conversion / Naga Fleshcrafter, Elder Brain, Gilgamesh, Subtlety, Gimli's Reckless Might, Urabrask,
//    Legion Loyalist, Nahiri's Lithoforming, Chandra, Hope's Beacon, Zur, Guardian Scalelord, Siphon Insight, Rammas Echor.
import { definitionFor, copyableDef, locateCardInGame, moveCard } from './effects.js';
import { canTarget } from '../game/requirements.js';
import { effectivePower } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const subOf = d => String(d?.typeLine || '').split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const controllerOfHit = h => h.card.controllerId || h.player?.playerId;
const shuffled = a => { const l = [...a]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const creatureTypes = d => new Set(subOf(d).trim().split(/\s+/).filter(Boolean).map(w => w.toLowerCase()));
const changeling = d => /\bChangeling\b/i.test(String(d?.oracleText || '')) || (d?.keywords || []).some(k => /^changeling$/i.test(k));

/** Whole-text reader: returns a compiled result or null. */
export function wholeB181B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const self = (kind, extra = {}) => done([{ kind, ...extra }]);
  const asked = (kind, bind, extra = {}, more = []) => done([{ kind, bind, ...extra }], [...more, { kind, bind, ...extra }]);
  let m;

  if (/^roll x six-sided dice, where x is the number of bobbleheads you control\. create a tapped treasure token for each even result\. if you rolled 6 exactly seven times, you win the game$/i.test(s)) {
    const t = c('Create a tapped Treasure token.');
    return ok(t) && t.effects.length === 1 && t.effects[0].kind === 'create-token' ? self('b181B-luck', { token: t.effects[0] }) : null;
  }
  if (/^each player sacrifices half the non-god creatures they control of their choice, rounded down$/i.test(s))
    return asked('b181B-half-nongod', 'halfB181B');
  if (/^reveal cards from the top of your library until you reveal x creature cards\. put all creature cards revealed this way into your graveyard, then put the rest on the bottom of your library in a random order$/i.test(s))
    return self('b181B-reveal-creatures');
  if (/^flip a coin until you lose a flip\. for each flip you won, create a token that's a copy of that creature\. those tokens gain haste\. exile them at the beginning of the next end step$/i.test(s)) {
    const d = c('Exile them at the beginning of the next end step.');
    return ok(d) && d.effects.length === 1 && d.effects[0].kind === 'delay' ? done([{ kind: 'b181B-march', after: d.effects[0] }]) : null;
  }
  if (/^create two tokens that are copies of the sacrificed creature$/i.test(s)) return self('b181B-copy-sacrificed', { n: 2 });
  if (/^exile all creatures except those that share a creature type with a creature that convoked this spell, all artifacts, and all enchantments$/i.test(s))
    return self('b181B-dust');
  if (/^for each player, destroy up to one target creature that player controls\. if a creature you controlled was destroyed this way, put two \+1\/\+1 counters on this vehicle$/i.test(s))
    return done([{ kind: 'b181B-junker', bind: 'oppB181B', mineBind: 'mineB181B' }], [
      { kind: 'per-opponent-up-to-one', bind: 'oppB181B', filter: 'creature', label: 'Up to one creature for each opponent' },
      { kind: 'target', bind: 'mineB181B', scope: 'target creature you control', label: 'up to one creature you control', optional: true }]);

  // "becomes a copy of that creature": Nanogene Conversion (every other creature) and Naga Fleshcrafter (yours, after a counter)
  if (/^choose target creature you control\. each other creature becomes a copy of that creature until end of turn, except it isn't legendary$/i.test(s))
    return done([{ kind: 'b181B-all-become', bind: 'target0', nonlegendary: true, yours: false }], [{ kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control' }]);
  if (/^put a \+1\/\+1 counter on target nonlegendary creature you control\. each other creature you control becomes a copy of that creature until end of turn(?:\. activate only as a sorcery)?$/i.test(s)) {
    const r = c('Put a +1/+1 counter on target nonlegendary creature you control.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.requirements.length !== 1) return null;
    return done([r.effects[0], { kind: 'b181B-all-become', bind: r.requirements[0].bind, yours: true }], r.requirements);
  }

  if (/^exile all cards from that player's hand, then they draw that many cards\. you may play lands and cast spells from among the exiled cards for as long as they remain exiled\. if you cast a spell this way, you may spend mana as though it were mana of any color to cast it$/i.test(s))
    return self('b181B-brain');
  if (/^look at the top six cards of your library\. you may put any number of equipment cards from among them onto the battlefield\. put the rest on the bottom of your library in a random order\. when you put one or more equipment onto the battlefield this way, you may attach one of them to a samurai you control$/i.test(s))
    return asked('b181B-gilgamesh', 'gilB181B');
  if (/^choose up to one target creature spell or planeswalker spell\. its owner puts it on their choice of the top or bottom of their library$/i.test(s))
    return done([{ kind: 'b181B-subtlety', bind: 'stack0', ownerBind: 'ownerB181B' }], [
      { kind: 'stack-target', bind: 'stack0', scope: 'spell', spellFilter: 'creature|planeswalker', label: 'creature or planeswalker spell', optional: true },
      { kind: 'b181B-subtlety', bind: 'ownerB181B', stackBind: 'stack0' }]);

  if (/^if creatures you control have total power 8 or greater, target attacking creature you control fights up to one target creature you don't control$/i.test(s)) {
    const cond = c('If creatures you control have total power 8 or greater, draw a card.'), f = c("Target creature you control fights up to one target creature you don't control.");
    if (!ok(cond) || cond.effects.length !== 2 || cond.effects[0].kind !== 'condition' || !ok(f) || f.effects.length !== 1 || f.effects[0].kind !== 'fight' || f.requirements.length !== 2) return null;
    const [mine, theirs] = f.requirements;
    return done([{ ...cond.effects[0], skip: 1, iv: true }, { ...f.effects[0], kind: 'b181B-fight' }],   // no second creature chosen: nothing happens
      [{ ...mine, scope: 'target attacking creature you control', label: 'target attacking creature you control', optional: false }, theirs]);
  }

  if (/^the next time they would draw a card this turn, instead they exile the top card of their library\. they may play it this turn$/i.test(s)) {
    const r = c('Exile the top card of your library. You may play it this turn.');
    return ok(r) && !r.requirements.length ? self('b181B-urabrask', { inner: r.effects, sourceName }) : null;
  }

  if (/^creatures you control gain first strike and trample until end of turn and can't be blocked by creature tokens this turn$/i.test(s)) {
    const r = c('Creatures you control gain first strike and trample until end of turn.');
    return ok(r) && !r.requirements.length ? done([...r.effects, { kind: 'b181B-no-token-blocks' }]) : null;
  }
  if (/^creatures you control with defender gain exalted until end of turn$/i.test(s)) {
    const r = c('Creatures you control with defender gain flying until end of turn.');
    return ok(r) && !r.requirements.length && r.effects.length === 1 && r.effects[0].kind === 'grant-keyword-each' && /defender/.test(r.effects[0].filter)
      ? done([{ ...r.effects[0], keyword: 'exalted' }]) : null;
  }

  if (/^sacrifice x lands\. for each land sacrificed this way, draw a card\. you may play x additional lands this turn\. lands you control enter tapped this turn$/i.test(s))
    return done([{ kind: 'b181B-lithoform', bind: 'landsB181B' }],
      [{ kind: 'card-selection', bind: 'landsB181B', filter: 'land', amount: 'X', label: 'sacrifice X lands' }]);

  if (/^exile the top five cards of your library\. until the end of your next turn, you may cast an instant or sorcery spell from among those exiled cards$/i.test(s))
    return self('b181B-exile-cast-one', { n: 5 });

  if (/^target non-aura enchantment you control becomes a creature in addition to its other types and has base power and base toughness each equal to its mana value$/i.test(s))
    return done([{ kind: 'b181B-animate-mv', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target non-aura enchantment you control', label: 'target non-Aura enchantment you control' }]);

  if (/^return target nonland permanent card with mana value x or less from your graveyard to the battlefield, where x is this creature's power$/i.test(s)) {
    const r = c('Return target nonland permanent card with mana value 3 or less from your graveyard to the battlefield.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.requirements.length !== 1) return null;
    const q = r.requirements[0];
    return done([r.effects[0]], [{ ...q, scope: q.scope.replace('mana value 3 or less', 'mana value x or less'), label: 'nonland permanent card with mana value up to this creature\u2019s power', xExpr: { kind: 'source-power' } }]);
  }

  // Unstable Amulet: the same "until you exile another card with this" permission as Furious Rise, with no condition
  if (/^exile the top card of your library\. you may play it until you exile another card with this artifact$/i.test(s))
    return self('b154C-furious-exile');

  if (/^look at the top two cards of target opponent's library\. exile one of them face down and put the other on the bottom of that library\. you may play the exiled card for as long as it remains exiled, and you may spend mana as though it were mana of any color to cast that spell$/i.test(s))
    return asked('b181B-siphon', 'siphonB181B', { playerBind: 'player0' }, [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }]);

  return null;
}

/** A token copy of definition `d` under player `who`. */
function copyOfDef(d, run, who) {
  const typeLine = String(d.typeLine || 'Creature');
  run([{ kind: 'create-token', amount: 1, name: d.name, typeLine: /^Token\b/.test(typeLine) ? typeLine : `Token ${typeLine}`, oracleText: d.oracleText || '', power: d.power, toughness: d.toughness, keywords: d.keywords || [], colors: d.colors || [] }], null, who);
}

const halfNonGod = (game, p) => (p.deck.battlefield || []).filter(c => { const d = definitionFor(game, c); return isType(d, 'Creature') && !/\bGod\b/.test(subOf(d)) && !changeling(d); });
const samurai = (game, p) => (p.deck.battlefield || []).filter(c => { const d = definitionFor(game, c); return isType(d, 'Creature') && (/\bSamurai\b/.test(subOf(d)) || changeling(d)); });

/** Apply: returns true when it handled the effect. */
export function applyB181B(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b181B-')) return false;
  const me = playerOf(game, controllerId);

  if (k === 'b181B-fight') {
    if (onField(game, bindings[effect.sourceBind]) && onField(game, bindings[effect.targetBind])) run([{ kind: 'fight', sourceBind: effect.sourceBind, targetBind: effect.targetBind }]);
    else notes.push('There are not two creatures to fight.');
    return true;
  }

  if (k === 'b181B-luck') {
    const n = (me.deck.battlefield || []).filter(c => /\bBobblehead\b/.test(subOf(definitionFor(game, c)))).length;
    const rolls = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6));
    notes.push(n ? `${me.displayName} rolls ${n}d6: ${rolls.join(', ')}.` : 'No dice are rolled.');
    for (const r of rolls) emitFx({ type: 'die-rolled', playerId: controllerId, controllerId, result: r, amount: r, sides: 6 });
    const even = rolls.filter(r => r % 2 === 0).length;
    if (even) run([{ ...effect.token, amount: even }]);
    if (rolls.filter(r => r === 6).length === 7) run([{ kind: 'game-result', win: true }]);
    return true;
  }

  if (k === 'b181B-half-nongod') {
    const raw = bindings[effect.bind] || {}, going = [];
    for (const p of (game.players || []).filter(q => !q.eliminated)) {
      const rows = halfNonGod(game, p), need = Math.floor(rows.length / 2);
      const ids = [...new Set([].concat(raw[p.playerId] || []))].filter(id => rows.some(c => c.instanceId === id));
      if (ids.length < need) throw new Error(`${p.displayName} must choose ${need} creature${need === 1 ? '' : 's'} to sacrifice.`);
      for (const id of ids.slice(0, need)) going.push([p, id]);
    }
    for (const [p, id] of going) {
      const h = onField(game, id);
      if (!h) continue;
      const n = nameOf(game, h.card);
      moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emitFx });
      notes.push(`${p.displayName} sacrifices ${n}.`);
    }
    return true;
  }

  if (k === 'b181B-reveal-creatures') {
    const spell = (game.stack || []).find(x => x.id === bindings.eventStackId);
    const x = Math.max(0, Number(bindings.castXB181B ?? spell?.effectBindings?.X ?? bindings.X ?? 0));
    const lib = me.deck.remainingLibrary || [], creatures = [], rest = [];
    for (const card of [...lib]) {
      if (creatures.length >= x) break;
      (isType(definitionFor(game, card), 'Creature') ? creatures : rest).push(card);
    }
    const revealed = creatures.length + rest.length;
    notes.push(revealed ? `${me.displayName} reveals ${[...creatures, ...rest].map(q => nameOf(game, q)).join(', ')}.` : 'No cards are revealed.');
    for (const card of creatures) moveCard(game, card.instanceId, 'graveyard', { onEvent: emitFx });
    for (const card of shuffled(rest)) moveCard(game, card.instanceId, 'library', { position: 'bottom', onEvent: emitFx });
    return true;
  }

  if (k === 'b181B-march') {
    run([{ kind: 'flip-coin', untilLose: true }]);
    const won = Number(bindings.flipsWon || 0);
    if (!won) return true;
    const hit = locateCardInGame(game, bindings.eventCard);
    if (!hit) { notes.push('The creature is gone, so there is nothing to copy.'); return true; }
    const d = copyableDef(game, hit.card), made = [];
    for (let i = 0; i < won; i++) {
      const before = (bindings.lastCreated || []).length;
      copyOfDef(d, run);
      made.push(...(bindings.lastCreated || []).slice(before));
    }
    for (const id of made) { const h = onField(game, id); if (h) h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'keyword', keyword: 'Haste', enabled: true }]; }
    bindings.lastCreated = made;
    if (made.length) run([effect.after]);
    return true;
  }

  if (k === 'b181B-copy-sacrificed') {
    const d = bindings.sacrificedDefB181B;
    if (!d) { notes.push('No creature was sacrificed, so nothing is copied.'); return true; }
    for (let i = 0; i < effect.n; i++) copyOfDef(d, run);
    return true;
  }

  if (k === 'b181B-dust') {
    const types = new Set(); let all = false;
    for (const id of bindings.convokedB181B || []) {
      const h = locateCardInGame(game, id); if (!h) continue;
      const d = definitionFor(game, h.card);
      if (changeling(d)) all = true;
      for (const t of creatureTypes(d)) types.add(t);
    }
    const out = [];
    for (const p of game.players || []) for (const card of p.deck.battlefield || []) {
      const d = definitionFor(game, card);
      const shares = () => changeling(d) ? (all || types.size > 0) : all ? creatureTypes(d).size > 0 : [...creatureTypes(d)].some(t => types.has(t));
      if (isType(d, 'Artifact') || isType(d, 'Enchantment') || (isType(d, 'Creature') && !shares())) out.push(card.instanceId);
    }
    for (const id of out) { const h = onField(game, id); if (!h) continue; const n = nameOf(game, h.card); moveCard(game, id, 'exile', { onEvent: emitFx }); notes.push(`${n} is exiled.`); }
    if (!out.length) notes.push('Nothing is exiled.');
    return true;
  }

  if (k === 'b181B-junker') {
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId), srcDef = src ? definitionFor(game, src.card) : null;
    const legal = (id, pid) => { const h = onField(game, id); return !!h && controllerOfHit(h) === pid && isType(definitionFor(game, h.card), 'Creature') && canTarget(game, h.card, me, srcDef); };
    const raw = bindings[effect.bind], theirs = Object.entries(raw && typeof raw === 'object' ? raw : {}).filter(([pid, id]) => id && legal(id, pid)).map(([, id]) => id);
    const mine = bindings[effect.mineBind] && legal(bindings[effect.mineBind], controllerId) ? bindings[effect.mineBind] : null;
    const ids = [...theirs, ...(mine ? [mine] : [])];
    if (!ids.length) { notes.push('No targets.'); return true; }
    run([{ kind: 'destroy-many', bind: '__b181Bdestroy' }], { __b181Bdestroy: ids });
    if (mine && !onField(game, mine)) run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 2 }]);
    return true;
  }

  if (k === 'b181B-all-become') {
    const chosen = onField(game, bindings[effect.bind]);
    if (!chosen || controllerOfHit(chosen) !== controllerId) { notes.push('The chosen creature is gone, so nothing changes.'); return true; }
    const d = copyableDef(game, chosen.card);
    const targets = [];
    for (const p of game.players || []) for (const card of p.deck.battlefield || []) {
      if (card.instanceId === chosen.card.instanceId || !isType(definitionFor(game, card), 'Creature')) continue;
      if (effect.yours && (card.controllerId || p.playerId) !== controllerId) continue;
      targets.push(card);
    }
    for (const card of targets) {
      if (card.copyDef && card.copyUntilTurn === undefined) card.b181BPriorCopy = card.copyDef;   // a permanent copy comes back at cleanup
      card.copyDef = { ...d, definitionId: card.definitionId, typeLine: effect.nonlegendary ? String(d.typeLine || '').replace(/\bLegendary\s+/i, '') : d.typeLine };
      card.copyUntilTurn = game.turnNumber;
    }
    notes.push(`${targets.length} creature${targets.length === 1 ? '' : 's'} become${targets.length === 1 ? 's' : ''} a copy of ${d.name} until end of turn.`);
    return true;
  }

  if (k === 'b181B-brain') {
    const who = playerOf(game, bindings.defendingPlayer || bindings.eventDefender);
    if (!who) { notes.push('No player was attacked.'); return true; }
    const hand = [...(who.deck.hand || [])];
    for (const card of hand) {
      const moved = moveCard(game, card.instanceId, 'exile', { onEvent: emitFx });
      moved.card.playPermission = { playerId: controllerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: false, free: false, anyMana: true };
    }
    notes.push(`${who.displayName} exiles ${hand.length} card${hand.length === 1 ? '' : 's'} from their hand.`);
    if (hand.length) { bindings.__b181Bdrawer = who.playerId; run([{ kind: 'draw', scope: 'you', amount: hand.length, forPlayerBind: '__b181Bdrawer' }]); }
    return true;
  }

  if (k === 'b181B-gilgamesh') {
    const pick = bindings[effect.bind] || {};
    const top = (me.deck.remainingLibrary || []).slice(0, 6);
    const put = top.filter(card => (pick.put || []).includes(card.instanceId) && /\bEquipment\b/.test(subOf(definitionFor(game, card))));
    for (const card of put) { const n = nameOf(game, card); moveCard(game, card.instanceId, 'battlefield', { controllerId, onEvent: emitFx }); notes.push(`${n} is put onto the battlefield.`); }
    for (const card of shuffled(top.filter(card => !put.includes(card)))) moveCard(game, card.instanceId, 'library', { position: 'bottom', onEvent: emitFx });
    if (put.some(card => card.instanceId === pick.equip) && samurai(game, me).some(card => card.instanceId === pick.host))
      run([{ kind: 'attach', equipmentBind: '__b181Beq', creatureBind: '__b181Bhost' }], { __b181Beq: pick.equip, __b181Bhost: pick.host });
    return true;
  }

  if (k === 'b181B-subtlety') {
    const id = bindings[effect.bind], where = bindings[effect.ownerBind];
    const i = (game.stack || []).findIndex(x => x.id === id);
    if (!id || i < 0 || !where) { notes.push('No spell is put into a library.'); return true; }
    const obj = game.stack[i];
    if (obj.kind !== 'spell' && obj.kind !== 'spell-copy') return true;
    const n = obj.card ? nameOf(game, obj.card) : obj.label || 'The spell';
    game.stack.splice(i, 1);
    if (obj.kind === 'spell-copy' || !obj.card) { notes.push(`The copy of ${n} ceases to exist.`); return true; }
    const owner = playerOf(game, obj.card.ownerId || obj.controllerId);
    delete obj.card.exileInsteadOfGraveyard;
    obj.card.zone = 'library'; obj.card.controllerId = owner.playerId;
    if (where === 'bottom') owner.deck.remainingLibrary.push(obj.card); else owner.deck.remainingLibrary.unshift(obj.card);
    notes.push(`${n} is put on the ${where} of its owner's library.`);
    return true;
  }

  if (k === 'b181B-urabrask') {
    const who = playerOf(game, bindings.eventPlayer);
    if (!who || who.playerId === controllerId) return true;
    game.drawReplacementsB149A = [...(game.drawReplacementsB149A || []), { playerId: who.playerId, turn: game.turnNumber, effects: effect.inner, sourceId: bindings.sourceId || null, sourceName: effect.sourceName }];
    notes.push(`${who.displayName}'s next draw this turn exiles the top card of their library instead.`);
    return true;
  }

  if (k === 'b181B-no-token-blocks') {
    for (const card of me.deck.battlefield || []) if (isType(definitionFor(game, card), 'Creature'))
      card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-be-blocked-by-tokens', expires: 'cleanup' }];
    notes.push("Your creatures can't be blocked by creature tokens this turn.");
    return true;
  }

  if (k === 'b181B-lithoform') {
    const x = Math.max(0, Number(bindings.X || 0));
    const lands = (me.deck.battlefield || []).filter(card => isType(definitionFor(game, card), 'Land'));
    const need = Math.min(x, lands.length);
    const ids = [...new Set([].concat(bindings[effect.bind] || []))].filter(id => lands.some(card => card.instanceId === id));
    if (ids.length < need) throw new Error(`Choose ${need} land${need === 1 ? '' : 's'} to sacrifice.`);
    for (const id of ids.slice(0, need)) { const n = nameOf(game, onField(game, id).card); moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emitFx }); notes.push(`${n} is sacrificed.`); }
    if (need) run([{ kind: 'draw', scope: 'you', amount: need }]);
    me.counters = me.counters || {};
    me.counters.extraLandPlaysThisTurn = Number(me.counters.extraLandPlaysThisTurn || 0) + x;
    me.landsEnterTappedTurnB181B = game.turnNumber;
    notes.push(`${me.displayName} may play ${x} additional land${x === 1 ? '' : 's'} this turn; lands they control enter tapped.`);
    return true;
  }

  if (k === 'b181B-exile-cast-one') {
    const cards = (me.deck.remainingLibrary || []).slice(0, effect.n);
    const group = `b181B:${game.turnNumber}:${cards[0]?.instanceId || ''}`;
    for (const card of cards) {
      const moved = moveCard(game, card.instanceId, 'exile', { onEvent: emitFx });
      const d = definitionFor(game, moved.card);
      if (isType(d, 'Instant') || isType(d, 'Sorcery'))
        moved.card.playPermission = { playerId: controllerId, until: 'next-turn', grantedTurn: game.turnNumber, castOnly: true, free: false, groupB181B: group };
    }
    notes.push(cards.length ? `Exiled: ${cards.map(q => nameOf(game, q)).join(', ')}. One instant or sorcery among them may be cast until the end of your next turn.` : 'The library is empty.');
    return true;
  }

  if (k === 'b181B-animate-mv') {
    const hit = onField(game, bindings[effect.bind]);
    const d = hit && definitionFor(game, hit.card);
    if (!hit || controllerOfHit(hit) !== controllerId || !isType(d, 'Enchantment') || /\bAura\b/.test(subOf(d))) { notes.push('The enchantment is no longer a legal target.'); return true; }
    const mv = Number(d?.manaValue ?? d?.cmc ?? 0);
    run([{ kind: 'animate', bind: '__b181Banim', power: mv, toughness: mv, addTypes: ['Creature'], subtypes: [], keywords: [], colors: null, expires: null }], { __b181Banim: hit.card.instanceId });
    return true;
  }

  if (k === 'b181B-siphon') {
    const who = playerOf(game, bindings[effect.playerBind]);
    const top = (who?.deck.remainingLibrary || []).slice(0, 2);
    if (!top.length) { notes.push('The library is empty.'); return true; }
    const card = top.find(q => q.instanceId === bindings[effect.bind]) || top[0];
    const other = top.find(q => q !== card);
    const moved = moveCard(game, card.instanceId, 'exile', { onEvent: emitFx });
    moved.card.playPermission = { playerId: controllerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: false, free: false, anyMana: true };
    if (other) moveCard(game, other.instanceId, 'library', { position: 'bottom', onEvent: emitFx });
    notes.push(`A card from ${who.displayName}'s library is exiled; you may play it for as long as it stays exiled.`);
    return true;
  }
  return false;
}

/** Questions asked while the effect resolves. */
export function gatherB181B(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b181B-')) return false;
  const me = ctx?.player, name = ctx?.sourceName || 'Effect';
  const row = (c, q, sub) => util.cardOption(game, c, q, sub);

  if (k === 'b181B-half-nongod') {
    const chosen = {};
    for (const p of (game.players || []).filter(q => !q.eliminated)) {
      const rows = halfNonGod(game, p).map(c => row(c, p)), need = Math.floor(rows.length / 2);
      chosen[p.playerId] = !need ? [] : ask(`${key}:${p.playerId}`, () => ({ ...base, playerId: p.playerId, cancellable: false, kind: 'choose-many', title: `${name} — ${p.displayName}`, prompt: `${p.displayName}: choose ${need} non-God creature${need === 1 ? '' : 's'} to sacrifice.`, options: rows, min: need, max: need }));
    }
    bindings[req.bind] = chosen;
    return true;
  }

  if (k === 'b181B-gilgamesh') {
    const top = (me.deck.remainingLibrary || []).slice(0, 6);
    const rows = top.filter(c => /\bEquipment\b/.test(subOf(definitionFor(game, c)))).map(c => row(c, me, 'Top of library'));
    const answer = { put: [], equip: null, host: null };
    bindings[req.bind] = answer;
    if (!rows.length) return true;
    const who = { ...base, cancellable: false, private: true };
    answer.put = ask(`${key}:put`, () => ({ ...who, kind: 'choose-many', title: `${name} — Equipment`, prompt: `Top six: ${top.map(c => nameOf(game, c)).join(', ')}. Put any number of Equipment onto the battlefield.`, options: rows, min: 0, max: rows.length }));
    const hosts = samurai(game, me).map(c => row(c, me));
    if (!answer.put.length || !hosts.length) return true;
    answer.equip = ask(`${key}:equip`, () => ({ ...who, kind: 'choose-one', title: `${name} — attach`, prompt: 'Attach one of them to a Samurai you control?', options: rows.filter(r => answer.put.includes(r.id)), allowNone: true, noneLabel: 'Attach nothing' }));
    if (answer.equip) answer.host = hosts.length === 1 ? hosts[0].id : ask(`${key}:host`, () => ({ ...who, kind: 'choose-one', title: `${name} — attach`, prompt: 'Choose a Samurai you control.', options: hosts }));
    return true;
  }

  if (k === 'b181B-subtlety') {
    const obj = (game.stack || []).find(x => x.id === bindings[req.stackBind]);
    bindings[req.bind] = null;
    if (!obj) return true;
    const label = obj.card ? nameOf(game, obj.card) : obj.label || 'the spell';
    const yes = ask(`${key}:may`, () => ({ ...base, cancellable: false, kind: 'confirm', title: name, prompt: `Put ${label} into its owner's library?`, yesLabel: 'Yes', noLabel: 'No' }));
    if (!yes) return true;
    const owner = playerOf(game, obj.card?.ownerId || obj.controllerId) || me;
    const top = ask(`${key}:where`, () => ({ ...base, playerId: owner.playerId, cancellable: false, kind: 'confirm', title: name, prompt: `${owner.displayName}: put ${label} on the top of your library? (No puts it on the bottom.)`, yesLabel: 'Top', noLabel: 'Bottom' }));
    bindings[req.bind] = top ? 'top' : 'bottom';
    return true;
  }

  if (k === 'b181B-siphon') {
    const who = playerOf(game, bindings[req.playerBind]);
    const rows = (who?.deck.remainingLibrary || []).slice(0, 2).map(c => row(c, who, `Top of ${who.displayName}'s library`));
    bindings[req.bind] = rows.length < 2 ? rows[0]?.id || null
      : ask(`${key}:exile`, () => ({ ...base, cancellable: false, private: true, kind: 'choose-one', title: name, prompt: 'Choose the card to exile; the other goes to the bottom of that library.', options: rows }));
    return true;
  }
  return false;
}
