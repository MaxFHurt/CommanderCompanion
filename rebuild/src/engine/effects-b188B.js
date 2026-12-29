// Card rules batch 78 (agent B): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
//  - Lantern Flare, Laquatus's Creativity, Extinction, Elvish Soultiller, Riptide Shapeshifter, Tribal Forcemage.
//  - Balancing Act, Acquisitions Expert, Thieving Sprite, Innocent Traveler, Dromar, Teferi (phasing), Corpse Appraiser.
//  - Winterthorn Blessing, Markov Retribution, World Queller, Rambling Possum, Forgestoker Dragon, Meletis Charlatan, Khan.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { partySizeB188B } from './effects-b142A.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const subsOf = d => String(d?.typeLine || '').split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const hasSub = (d, t) => subsOf(d).toLowerCase().split(/\s+/).includes(String(t).toLowerCase()) || /\bChangeling\b/i.test(String(d?.oracleText || ''));
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
/** Living players in turn order, starting with `first`. */
const inOrder = (game, first) => { const all = game.players || [], i = Math.max(0, all.findIndex(p => p.playerId === first)); return [...all.slice(i), ...all.slice(0, i)].filter(p => !p.eliminated); };
const COLOR_LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const PERMANENT_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Land', 'Planeswalker'];

/** Whole-text reader: returns a compiled result or null. */
export function wholeB188B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const ask = (bind, mode, extra = {}) => ({ kind: 'b188B-ask', bind, mode, ...extra });
  const typed = (kind, extra = {}) => {
    const t = c('Choose a creature type.');
    return ok(t) && t.requirements.length === 1 && t.requirements[0].kind === 'creature-type-choice'
      ? done([{ kind, typeBind: t.requirements[0].bind, ...extra }], t.requirements) : null;
  };
  const asked = (kind, mode, reqs = [], extra = {}) => done([{ kind, bind: `${mode}B188B`, ...extra }], [...reqs, ask(`${mode}B188B`, mode, extra)]);

  // --- Lantern Flare (cast normally; the cleave wording has no last sentence and already reads)
  if (/^lantern flare deals x damage to target creature or planeswalker and you gain x life\. x is the number of creatures you control$/i.test(s))
    { const a = c('Lantern Flare deals X damage to target creature or planeswalker and you gain X life, where X is the number of creatures you control.'); return ok(a) && a.effects[0].kind === 'set-x' ? a : null; }
  // --- Laquatus's Creativity
  if (/^target player draws cards equal to the number of cards in their hand, then discards that many cards$/i.test(s))
    return asked('b188B-creativity', 'creativity', [{ kind: 'player', bind: 'playerB188B', scope: 'player', label: 'Target player' }], { playerBind: 'playerB188B' });
  // --- Extinction
  if (/^destroy all creatures of the creature type of your choice$/i.test(s)) return typed('b188B-extinction');
  // --- Elvish Soultiller
  if (/^choose a creature type\. shuffle all creature cards of that type from your graveyard into your library$/i.test(s)) return typed('b188B-soultiller');
  // --- Riptide Shapeshifter
  if (/^choose a creature type\. reveal cards from the top of your library until you reveal a creature card of that type\. put that card onto the battlefield and shuffle the rest into your library$/i.test(s)) return typed('b188B-reveal-type');
  // --- Tribal Forcemage
  if ((m = s.match(/^creatures of the creature type of your choice get \+(\d+)\/\+(\d+) and gain (trample|flying|haste|vigilance) until end of turn$/i)))
    return typed('b188B-type-pump', { power: Number(m[1]), toughness: Number(m[2]), keyword: m[3].toLowerCase() });
  // --- Balancing Act
  if (/^each player chooses a number of permanents they control equal to the number of permanents controlled by the player who controls the fewest, then sacrifices the rest\. each player discards cards the same way$/i.test(s))
    return asked('b188B-balance', 'balance');
  // --- Acquisitions Expert / Thieving Sprite
  if (/^target opponent reveals a number of cards from their hand equal to the number of creatures in your party\. you choose one of those cards\. that player discards that card$/i.test(s))
    return asked('b188B-reveal-discard', 'reveal', [{ kind: 'player', bind: 'playerB188B', scope: 'opponent', label: 'Target opponent' }], { playerBind: 'playerB188B', count: 'party' });
  if ((m = s.match(/^target player reveals x cards from their hand, where x is the number of (faeries) you control\. you choose one of those cards\. that player discards that card$/i)))
    return asked('b188B-reveal-discard', 'reveal', [{ kind: 'player', bind: 'playerB188B', scope: 'player', label: 'Target player' }], { playerBind: 'playerB188B', count: 'Faerie' });
  // --- Innocent Traveler
  if (/^any opponent may sacrifice a creature of their choice\. if no one does, transform this creature$/i.test(s)) {
    const t = c('Transform this creature.');
    return ok(t) && t.effects.length === 1 && t.effects[0].kind === 'transform' ? asked('b188B-traveler', 'traveler', [], { otherwise: t.effects[0] }) : null;
  }
  // --- Dromar, the Banisher (the colour is asked with the payment)
  if (/^you may pay \{2\}\{u\}\. if you do, choose a color, then return all creatures of that color to their owners' hands$/i.test(s)) {
    const a = c("You may pay {2}{U}. If you do, return all red creatures to their owners' hands.");
    return ok(a) && a.effects.length === 2 && a.effects[0].kind === 'may-pay' && a.effects[1].kind === 'zone-each' && !a.requirements.length
      ? done([a.effects[0], { kind: 'b188B-color-bounce', colorBind: 'colorB188B' }], [{ kind: 'color', bind: 'colorB188B', includeColorless: false, label: 'Choose a color' }]) : null;
  }
  // --- Teferi, Timeless Voyager
  if (/^each creature target opponent controls phases out\. until the end of your next turn, they can't phase in$/i.test(s))
    return done([{ kind: 'b188B-phase-lock', playerBind: 'playerB188B' }], [{ kind: 'player', bind: 'playerB188B', scope: 'opponent', label: 'Target opponent' }]);
  // --- Corpse Appraiser
  if (/^exile up to one target creature card from a graveyard\. if a card is put into exile this way, look at the top three cards of your library, then put one of those cards into your hand and the rest into your graveyard$/i.test(s)) {
    const a = c('Exile up to one target creature card from a graveyard.');
    return ok(a) && a.requirements.length === 1 && a.requirements[0].kind === 'graveyard-target' && a.requirements[0].optional
      ? asked('b188B-appraise', 'appraise', a.requirements, { from: a.requirements[0].bind }) : null;
  }
  // --- Winterthorn Blessing: two separate targets.
  if (/^put a \+1\/\+1 counter on up to one target creature you control\. tap up to one target creature you don't control, and that creature doesn't untap during its controller's next untap step$/i.test(s)) {
    const a = c('Put a +1/+1 counter on up to one target creature you control.');
    const b = c("Tap up to one target creature you don't control. That creature doesn't untap during its controller's next untap step.");
    if (!ok(a) || !ok(b) || a.requirements.length !== 1 || b.requirements.length !== 1 || !b.requirements[0].optional || b.effects.length !== 2) return null;
    const bind = 'tapB188B';
    return done([...a.effects, ...b.effects.map(e => ({ ...e, bind }))], [...a.requirements, { ...b.requirements[0], bind, label: "up to one target creature you don't control" }]);
  }
  // --- Markov Retribution (second mode)
  if (/^target vampire you control deals damage equal to its power to another target creature$/i.test(s)) {
    const a = c('Target creature you control deals damage equal to its power to another target creature.');
    if (!ok(a) || a.requirements.length !== 2 || a.requirements[1].excludeBind !== a.requirements[0].bind) return null;
    return done(a.effects, [{ ...a.requirements[0], scope: 'target vampire creature you control', label: 'Vampire you control' }, a.requirements[1]]);
  }
  // --- World Queller
  if (/^you may choose a card type\. if you do, each player sacrifices a permanent of their choice of that type$/i.test(s)) return asked('b188B-queller', 'queller');
  // --- Rambling Possum
  if ((m = s.match(/^it gets \+1\/\+2 until end of turn\. then you may return any number of creatures that saddled it this turn to their owner's hand$/i))) {
    const a = c('It gets +1/+2 until end of turn.');
    return ok(a) && !a.requirements.length ? done([...a.effects, { kind: 'b188B-possum', bind: 'possumB188B' }], [ask('possumB188B', 'possum')]) : null;
  }
  // --- Forgestoker Dragon
  if (/^(?:this creature|forgestoker dragon) deals 1 damage to target creature\. that creature can't block this combat(?:\. activate only if this creature is attacking)?$/i.test(s)) {
    const a = c('This creature deals 1 damage to target creature.');
    return ok(a) && a.effects.length === 1 && a.requirements.length === 1
      ? done([{ kind: 'combat-restriction', bind: a.requirements[0].bind, restriction: 'cant-block', expires: 'end-combat' }, ...a.effects], a.requirements) : null;
  }
  // --- Meletis Charlatan
  if (/^the controller of target instant or sorcery spell copies it\. that player may choose new targets for the copy$/i.test(s)) {
    const a = c('Copy target instant or sorcery spell. You may choose new targets for the copy.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'copy-stack' && a.requirements.length === 1
      ? done([{ kind: 'b188B-their-copy', bind: a.requirements[0].bind }], a.requirements) : null;
  }
  // --- Khan's enters trigger arrives with the card's next line (the permission) joined to it.
  if (/^you may sacrifice another creature or artifact\. if you do, draw two cards\. you may cast this card from exile$/i.test(s))
    return c('You may sacrifice another creature or artifact. If you do, draw two cards.');
  // --- Khan, Vengeful Heart: a casting permission (casting.js adds the exile cast); nothing happens as anything resolves.
  if (/^you may cast this card from exile$/i.test(s)) return done([{ kind: 'b188B-permission' }]);
  return null;
}

/** Choices made as the spell or ability resolves (requirement kind b188B-ask). */
export function gatherB188B(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b188B-ask') return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const def = x => definitionFor(game, x);
  const option = (x, q, where) => util.cardOption(game, x, q, where);
  const head = who => ({ ...base, playerId: who.playerId, cancellable: false, title: `${name} \u2014 ${who.displayName}` });
  const one = (k, who, prompt, rows, extra = {}) => ask(`${key}:${k}`, () => ({ ...head(who), kind: 'choose-one', prompt, options: rows, ...extra }));
  const exactly = (k, who, prompt, rows, n) => {
    if (n <= 0) return [];
    if (n >= rows.length) return rows.map(o => o.id);
    return [].concat(ask(`${key}:${k}`, () => ({ ...head(who), kind: 'choose-many', private: true, prompt, options: rows, min: n, max: n })) || []).filter(id => rows.some(o => o.id === id)).slice(0, n);
  };
  const order = inOrder(game, game.activePlayerId);
  bindings[req.bind] = null;

  if (req.mode === 'creativity') {
    const who = playerOf(game, bindings[req.playerBind]);
    if (!who) return true;
    const hand = (who.deck.hand || []).filter(x => x.instanceId !== bindings.sourceId);
    const n = hand.length, coming = (who.deck.remainingLibrary || []).slice(0, n);
    const rows = [...hand.map(x => option(x, who, 'Your hand')), ...coming.map(x => option(x, who, 'You draw this'))];
    bindings[req.bind] = { n, discard: exactly('discard', who, `Choose ${n} to discard (including the cards you are about to draw).`, rows, n) };
    return true;
  }
  if (req.mode === 'balance') {
    const sacrifice = [], discard = [];
    const step = (k, rowsOf, where, prompt, into) => {
      const rows = order.map(p => ({ p, cards: rowsOf(p) }));
      const least = Math.min(...rows.map(r => r.cards.length));
      for (const { p, cards } of rows) into.push(...exactly(`${k}:${p.playerId}`, p, `${prompt} ${cards.length - least}.`, cards.map(x => option(x, p, where)), cards.length - least));
    };
    const all = order.flatMap(p => p.deck.battlefield || []);
    step('perm', p => all.filter(x => (x.controllerId || p.playerId) === p.playerId && !x.phasedOut && (p.deck.battlefield || []).includes(x)), 'You control it', 'Sacrifice this many permanents:', sacrifice);
    step('hand', p => (p.deck.hand || []).filter(x => x.instanceId !== bindings.sourceId), 'In your hand', 'Discard this many cards:', discard);
    bindings[req.bind] = { sacrifice, discard };
    return true;
  }
  if (req.mode === 'reveal') {
    const who = playerOf(game, bindings[req.playerBind]);
    if (!who) return true;
    const faerie = (me.deck.battlefield || []).filter(x => !x.phasedOut && hasSub(def(x), 'Faerie')).length;
    const count = req.count === 'party' ? partySizeB188B(game, me.playerId) : faerie;
    const rows = (who.deck.hand || []).filter(x => x.instanceId !== bindings.sourceId).map(x => option(x, who, `${who.displayName}'s hand`));
    const shown = exactly('reveal', who, `Reveal ${Math.min(count, rows.length)} cards from your hand (${me.displayName} chooses one for you to discard).`, rows, Math.min(count, rows.length));
    if (!shown.length) return true;
    bindings[req.bind] = one('pick', me, `${who.displayName} revealed these. Choose one for them to discard.`, rows.filter(o => shown.includes(o.id)));
    return true;
  }
  if (req.mode === 'traveler') {
    const picks = [];
    for (const q of inOrder(game, me.playerId)) {
      if (q.playerId === me.playerId) continue;
      const rows = (q.deck.battlefield || []).filter(x => !x.phasedOut && isType(def(x), 'Creature')).map(x => option(x, q, 'You control it'));
      if (!rows.length) continue;
      const pick = one(q.playerId, q, 'You may sacrifice a creature. If no opponent does, the creature transforms.', rows, { allowNone: true, noneLabel: 'None' });
      if (rows.some(o => o.id === pick)) picks.push(pick);
    }
    bindings[req.bind] = picks;
    return true;
  }
  if (req.mode === 'appraise') {
    const hit = bindings[req.from] ? locateCardInGame(game, bindings[req.from]) : null;
    if (!hit || hit.zone !== 'graveyard') return true;
    // The exiled card leaves its graveyard before the look, so it cannot be among the three.
    const rows = (me.deck.remainingLibrary || []).slice(0, 3).map(x => option(x, me, 'Top of your library'));
    bindings[req.bind] = { seen: rows.map(o => o.id), take: exactly('take', me, 'Put one of these into your hand (the rest go to your graveyard).', rows, Math.min(1, rows.length))[0] || null };
    return true;
  }
  if (req.mode === 'queller') {
    const types = PERMANENT_TYPES.map(t => ({ id: t, label: t }));
    const type = one('type', me, 'You may choose a card type. Each player then sacrifices a permanent of that type.', types, { allowNone: true, noneLabel: 'None' });
    if (!PERMANENT_TYPES.includes(type)) return true;
    const picks = [];
    for (const q of order) {
      const rows = (q.deck.battlefield || []).filter(x => !x.phasedOut && isType(def(x), type)).map(x => option(x, q, 'You control it'));
      picks.push(...exactly(q.playerId, q, `Sacrifice a ${type.toLowerCase()}.`, rows, Math.min(1, rows.length)));
    }
    bindings[req.bind] = picks;
    return true;
  }
  if (req.mode === 'possum') {
    const src = locateCardInGame(game, bindings.sourceId);
    if (!src || src.card.saddledTurn !== game.turnNumber) return true;
    const ids = new Set(src.card.saddledBy || []);
    const rows = (game.players || []).flatMap(q => (q.deck.battlefield || []).filter(x => ids.has(x.instanceId) && !x.phasedOut && x.instanceId !== bindings.sourceId).map(x => option(x, q, 'It saddled this turn')));
    if (rows.length) bindings[req.bind] = [].concat(ask(`${key}:back`, () => ({ ...head(me), kind: 'choose-many', prompt: 'You may return any number of these to their owner\u2019s hand.', options: rows, min: 0, max: rows.length })) || []).filter(id => ids.has(id));
    return true;
  }
  return true;
}

/** flow.js untap step: a creature phased out by Teferi stays out until its lock's next turn has ended. */
export function phaseLockedB188B(game, card) {
  const lock = card.phaseLockB188B;
  if (!lock) return false;
  const by = playerOf(game, lock.by);
  if (!by || by.eliminated) return false;
  if (lock.seen === undefined && game.activePlayerId === lock.by && game.turnNumber > lock.set) lock.seen = game.turnNumber;   // "your next turn" has begun
  if (lock.seen !== undefined && game.turnNumber > lock.seen) return false;
  return true;
}
/** Every untap step: note when each lock's "your next turn" begins (also while the locked creature's controller is not untapping). */
export function tickPhaseLocksB188B(game) { for (const p of game.players || []) for (const x of p.deck.phasedOut || []) phaseLockedB188B(game, x); }

/** Apply a b188B-* effect. */
export function applyB188B(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b188B-')) return false;
  const me = playerOf(game, controllerId);
  const def = x => definitionFor(game, x);
  const nameOf = x => (x?.faceDownKind ? 'a face-down creature' : def(x)?.name || 'a card');
  const zoneOf = id => (id ? locateCardInGame(game, id) : null);
  const inZone = (id, zone) => { const h = zoneOf(id); return h && h.zone === zone ? h : null; };
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...extra, onEvent: emitFx });
  const field = () => (game.players || []).flatMap(p => (p.deck.battlefield || []).filter(x => !x.phasedOut));
  const sacrifice = ids => {
    for (const id of ids) {
      const h = inZone(id, 'battlefield');
      if (!h) continue;
      const n = nameOf(h.card), who = playerOf(game, h.card.controllerId || h.player.playerId);
      move(id, 'graveyard', { moveReason: 'sacrifice' });
      notes.push(`${who?.displayName || 'A player'} sacrifices ${n}.`);
    }
  };
  const discard = id => {
    const h = inZone(id, 'hand');
    if (!h) return;
    const n = nameOf(h.card), pid = h.player.playerId, definitionId = h.card.definitionId;
    move(id, 'graveyard');
    emitFx({ type: 'discard', playerId: pid, sourceId: id, definitionId });
    notes.push(`${h.player.displayName} discards ${n}.`);
  };
  const type = effect.typeBind ? String(bindings[effect.typeBind] || '') : '';
  const ofType = d => !!type && isType(d, 'Creature') && hasSub(d, type);
  if (!me) return true;

  if (k === 'b188B-permission') return true;
  if (k === 'b188B-creativity') {
    const got = bindings[effect.bind], who = playerOf(game, bindings[effect.playerBind]);
    if (!got || !who || !got.n) { notes.push('No cards to draw.'); return true; }
    run([{ kind: 'draw', scope: 'you', amount: got.n }], {}, who.playerId);
    for (const id of got.discard) discard(id);
    return true;
  }
  if (k === 'b188B-extinction') {
    const ids = field().filter(x => ofType(def(x))).map(x => x.instanceId);
    if (ids.length) run([{ kind: 'destroy-many', bind: '__b188Bx' }], { __b188Bx: ids });
    else notes.push(`There are no ${type} creatures.`);
    return true;
  }
  if (k === 'b188B-soultiller') {
    const ids = (me.deck.graveyard || []).filter(x => ofType(def(x))).map(x => x.instanceId);
    for (const id of ids) { notes.push(`${nameOf(zoneOf(id).card)} is shuffled into the library.`); move(id, 'library'); }
    run([{ kind: 'shuffle', scope: 'you' }]);
    return true;
  }
  if (k === 'b188B-reveal-type') {
    const lib = me.deck.remainingLibrary || [];
    const hit = lib.find(x => ofType(def(x)));
    notes.push(`${me.displayName} reveals ${lib.slice(0, hit ? lib.indexOf(hit) + 1 : lib.length).map(nameOf).join(', ') || 'no cards'}.`);
    if (hit) { notes.push(`${nameOf(hit)} is put onto the battlefield.`); move(hit.instanceId, 'battlefield', { controllerId }); }
    run([{ kind: 'shuffle', scope: 'you' }]);
    return true;
  }
  if (k === 'b188B-type-pump') {
    for (const x of field().filter(y => ofType(def(y))))
      run([{ kind: 'pump', bind: '__b188Bp', power: effect.power, toughness: effect.toughness, expires: 'cleanup' }, { kind: 'grant-keyword', bind: '__b188Bp', keyword: effect.keyword, enabled: true, expires: 'cleanup' }], { __b188Bp: x.instanceId });
    return true;
  }
  if (k === 'b188B-balance') {
    const got = bindings[effect.bind] || { sacrifice: [], discard: [] };
    sacrifice(got.sacrifice);
    for (const id of got.discard) discard(id);
    return true;
  }
  if (k === 'b188B-reveal-discard') { discard(bindings[effect.bind]); return true; }
  if (k === 'b188B-traveler') {
    const picks = (bindings[effect.bind] || []).filter(id => inZone(id, 'battlefield'));
    if (picks.length) sacrifice(picks);
    else if (inZone(bindings.sourceId, 'battlefield')) run([effect.otherwise]);
    return true;
  }
  if (k === 'b188B-color-bounce') {
    const letter = COLOR_LETTER[String(bindings[effect.colorBind] || '').toLowerCase()] || String(bindings[effect.colorBind] || '').toUpperCase();
    if (!/^[WUBRG]$/.test(letter)) { notes.push('No color was chosen.'); return true; }
    run([{ kind: 'zone-each', scope: 'all', filter: `creature|color:${letter}`, to: 'hand', destroy: false }]);
    return true;
  }
  if (k === 'b188B-phase-lock') {
    const who = playerOf(game, bindings[effect.playerBind]);
    if (!who) return true;
    const ids = field().filter(x => (x.controllerId || who.playerId) === who.playerId && (who.deck.battlefield || []).includes(x) && isType(def(x), 'Creature')).map(x => x.instanceId);
    const before = new Set((game.players || []).flatMap(p => p.deck.phasedOut || []));
    if (!ids.length) { notes.push(`${who.displayName} controls no creatures.`); return true; }
    run([{ kind: 'phase-out', bind: '__b188Bph' }], { __b188Bph: ids });
    for (const p of game.players || []) for (const x of p.deck.phasedOut || []) if (!before.has(x)) x.phaseLockB188B = { by: controllerId, set: game.turnNumber };
    return true;
  }
  if (k === 'b188B-appraise') {
    const got = bindings[effect.bind], id = bindings[effect.from];
    if (!got || !inZone(id, 'graveyard')) return true;
    notes.push(`${nameOf(zoneOf(id).card)} is exiled.`);
    move(id, 'exile');
    if (!inZone(id, 'exile')) return true;
    for (const x of got.seen) if (inZone(x, 'remainingLibrary')) move(x, x === got.take ? 'hand' : 'graveyard');
    return true;
  }
  if (k === 'b188B-queller') { sacrifice(bindings[effect.bind] || []); return true; }
  if (k === 'b188B-possum') {
    for (const id of bindings[effect.bind] || []) {
      const h = inZone(id, 'battlefield');
      if (!h) continue;
      notes.push(`${nameOf(h.card)} returns to its owner's hand.`);
      move(id, 'hand');
    }
    return true;
  }
  if (k === 'b188B-their-copy') {
    const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]);
    if (!obj) { notes.push('That spell is no longer on the stack.'); return true; }
    run([{ kind: 'copy-stack', bind: effect.bind, retarget: true }], {}, obj.controllerId);
    return true;
  }
  return true;
}
