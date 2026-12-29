// Card rules batch 79 (agent C, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices that depend on the game as the spell
// or ability resolves are custom requirement kinds (b189C-…).
//  Pestilent Haze, Skulking Killer, Rakdos Riteknife, Venom, Venomous Fangs, Gemini Engine, Donatello's Science Lesson,
//  B'Elanna Torres, Primordial Ooze, Fossil Find, Nebuchadnezzar, Unnatural Hunger, Omen of Fire, Burning of Xinye,
//  Eye of Singularity, Circle of Confinement, Scent of Brine, Brine Seer, Ashnod's Cylix, Odds // Ends, Rohgahh of Kher Keep,
//  Necromentia, Lightning Reflexes, Parapet (Ashen Ghoul: activation-b64r.js).
import { definitionFor, locateCardInGame, moveCard, changeControl, exiledWith } from './effects.js';
import { effectivePower } from './combat.js';
import { shuffleLibrary } from './deck.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const head = d => String(d?.typeLine || '').split('—')[0];
const subs = d => String(d?.typeLine || '').split('—')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const changeling = d => /(?:^|\n)Changeling\b/i.test(String(d?.oracleText || '')) || (d?.keywords || []).some(k => /^changeling$/i.test(k));
const hasSub = (d, t) => new RegExp(`(^|\\s)${t}(\\s|$)`, 'i').test(subs(d).trim()) || (isType(d, 'Creature') && changeling(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const ctrlOf = h => h.card.controllerId || h.player.playerId;
const fieldOf = (game, pid) => (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => (c.controllerId || p.playerId) === pid && !c.phasedOut));
const allField = game => (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut).map(card => ({ card, player: p })));
const inOrder = (game, controllerId) => { const all = (game.players || []).filter(x => !x.eliminated); const at = Math.max(0, all.findIndex(x => x.playerId === controllerId)); return [...all.slice(at), ...all.slice(0, at)]; };
const oppsOf = (game, id) => inOrder(game, id).filter(p => p.playerId !== id);
const BASIC_NAMES = ['plains', 'island', 'swamp', 'mountain', 'forest', 'wastes', 'snow-covered plains', 'snow-covered island', 'snow-covered swamp', 'snow-covered mountain', 'snow-covered forest', 'snow-covered wastes'];
const cardName = (game, c) => (c?.faceDownKind ? '' : String(definitionFor(game, c)?.name || ''));
const namedAs = (game, c, n) => { const full = cardName(game, c).toLowerCase(), want = String(n || '').trim().toLowerCase(); return !!want && !!full && (full === want || full.split(' // ').includes(want)); };

// ---------------------------------------------------------------------------------------------
// The Mirage "flash, then sacrifice it at the next cleanup" line (Lightning Reflexes, Parapet).
export const MIRAGE_FLASH_B189C = /you may cast this spell as though it had flash\. if you cast it any time a sorcery couldn't have been cast, the controller of the permanent it becomes sacrifices it at the beginning of the next cleanup step\.?/i;

/** transactions.js hook, before the spell goes on the stack: remembers a cast made when a sorcery couldn't have been. */
export function noteCastB189C(game, player, card, definition) {
  if (!MIRAGE_FLASH_B189C.test(String(definition?.oracleText || '').replace(/’/g, "'"))) return;
  const sorceryTime = game.activePlayerId === player.playerId && ['precombat-main', 'postcombat-main'].includes(game.phase) && !(game.stack || []).length;
  if (sorceryTime) delete card.mirageB189C;
  else card.mirageB189C = true;
}
/** flow.js cleanup hook: sacrifices those permanents; true when something was sacrificed. */
export function cleanupB189C(game, onEvent, log) {
  let any = false;
  for (const { card, player } of allField(game).filter(x => x.card.mirageB189C)) {
    delete card.mirageB189C;
    const who = playerOf(game, card.controllerId || player.playerId), n = nameOf(game, card);
    moveCard(game, card.instanceId, 'graveyard', { onEvent, moveReason: 'sacrifice' });
    log(`${who?.displayName || 'A player'} sacrifices ${n}.`);
    any = true;
  }
  return any;
}

// ---------------------------------------------------------------------------------------------
// triggers.js hook. Returns undefined when the wording is not one of these.
export const WORDING_B189C = /^(?:When|Whenever) (?:enchanted creature blocks or becomes blocked by a non-Wall creature|a permanent other than a basic land enters|an opponent casts a Vampire spell with the same name as a card exiled with this enchantment)\b/i;
export function triggerMatchB189C(game, row, t, event) {
  if (!WORDING_B189C.test(t)) return undefined;
  if (/^Whenever enchanted creature blocks or becomes blocked by a non-Wall creature$/i.test(t)) {
    if (event.type !== 'blocks' || !row.card.attachedTo) return false;
    const other = row.card.attachedTo === event.blockerId ? event.attackerId : row.card.attachedTo === event.attackerId ? event.blockerId : null;
    const h = onField(game, other);
    return !!h && !hasSub(definitionFor(game, h.card), 'Wall');
  }
  if (/^Whenever a permanent other than a basic land enters$/i.test(t)) {
    if (event.type !== 'enters-battlefield') return false;
    const h = onField(game, event.sourceId);
    if (!h) return false;
    const d = definitionFor(game, h.card);
    return !(isType(d, 'Land') && /\bBasic\b/.test(head(d)));
  }
  if (/^Whenever an opponent casts a Vampire spell with the same name as a card exiled with this enchantment$/i.test(t)) {
    if (event.type !== 'spell-cast' || event.controllerId === row.player.playerId) return false;
    const spell = (game.stack || []).find(x => x.id === event.stackId), d = spell?.card ? definitionFor(game, spell.card) : game.cardDefinitions?.[event.definitionId];
    if (!d || !(hasSub(d, 'Vampire') || changeling(d))) return false;
    return exiledWith(game, row.card.instanceId).some(c => cardName(game, c) === d.name);
  }
  return undefined;
}

/** ops.js hook: Primordial Ooze pays {X}, X being the counters it has once this ability's own counter is on it. */
export function mayPayCostB189C(game, mayPay, sourceId) {
  if (!mayPay?.b189Cooze) return mayPay;
  const h = onField(game, sourceId);
  return { ...mayPay, cost: `{${Number(h?.card.counters?.['+1/+1'] || 0) + (h ? 1 : 0)}}` };
}

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB189C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase(), is = n => String(sourceName || '') === n;
  const c = t => compileFn(t, { sourceName });
  const asked = (kind, extra = {}) => done([{ kind, bind: 'b189C' }], [{ kind, bind: 'b189C', ...extra }]);
  const playerReq = (opponent = false) => ({ kind: 'player', bind: 'player0', scope: opponent ? 'opponent' : 'player', label: opponent ? 'target opponent' : 'target player' });
  const targeted = (kind, opponent = false) => done([{ kind, bind: 'b189C' }], [playerReq(opponent), { kind, bind: 'b189C', playerBind: 'player0' }]);

  if (l === 'remove two loyalty counters from each planeswalker') return done([{ kind: 'b189C-haze' }]);
  if (l === 'target creature an opponent controls gets -2/-2 until end of turn if that opponent controls no other creatures') {
    const a = c('Target creature an opponent controls gets -2/-2 until end of turn.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'pump' && a.requirements.length === 1 ? done([{ kind: 'b189C-lonely', bind: a.effects[0].bind }], a.requirements) : null;
  }
  if (l === 'put a blood counter on rakdos riteknife') return done([{ kind: 'b189C-blood' }]);   // the ability it gives the equipped creature
  if (l === 'target player sacrifices a permanent of their choice for each blood counter on this equipment') return targeted('b189C-riteknife');
  if (l === 'destroy the other creature') return is('Venomous Fangs') ? done([{ kind: 'b189C-destroy', bind: 'thatCard' }]) : null;
  if (l === 'destroy the other creature at end of combat') return is('Venom') ? done([{ kind: 'b189C-venom' }]) : null;
  if (l === "create a colorless construct artifact creature token named twin that's attacking. its power is equal to this creature's power and its toughness is equal to this creature's toughness. sacrifice the token at end of combat")
    return done([{ kind: 'b189C-twin' }]);
  if (l === 'tap up to two target creatures. up to two target players each draw a card') {
    const a = c('Tap up to two target creatures.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'tap-many'
      ? done([a.effects[0], { kind: 'b189C-lesson', bind: 'b189C' }], [...a.requirements, { kind: 'b189C-lesson', bind: 'b189C' }]) : null;
  }
  if (l === "surveil 2, then you may reveal the top card of your library. if an artifact card is revealed this way, draw a card. if you don't draw a card this way, put two +1/+1 counters on b'elanna torres") {
    const a = c('Surveil 2.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'surveil'
      ? done([a.effects[0], { kind: 'b189C-torres', bind: 'b189C' }], [...a.requirements, { kind: 'b189C-torres', bind: 'b189C', surveilBind: a.effects[0].bind }]) : null;
  }
  if (l === "put a +1/+1 counter on this creature. then you may pay {x}, where x is the number of +1/+1 counters on it. if you don't, tap this creature and it deals x damage to you")
    return done([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }, { kind: 'may-pay', cost: '{0}', lifeCost: 0, skip: 1, invert: true, b189Cooze: true }, { kind: 'b189C-ooze' }]);
  if (l === 'return a card at random from your graveyard to your hand, then reorder your graveyard as you choose') {
    // Keeping the order it has is one of the orders you may choose.
    const a = c('Return a card at random from your graveyard to your hand.');
    return ok(a) ? done(a.effects, a.requirements) : null;
  }
  if (l === 'choose a card name. target opponent reveals x cards at random from their hand. then that player discards all cards with that name revealed this way. activate only during your turn'
    || l === 'choose a card name. target opponent reveals x cards at random from their hand. then that player discards all cards with that name revealed this way') return targeted('b189C-neb', true);
  if (is('Unnatural Hunger') && /^(?:this aura|unnatural hunger) deals damage equal to that creature's power to that player unless they sacrifice another creature of their choice$/.test(l)) return asked('b189C-hunger');
  if (l === "return all islands to their owners' hands. each player sacrifices a plains or a white permanent of their choice for each white permanent they control") {
    const a = c("Return all Islands to their owners' hands.");
    return ok(a) && a.effects.length === 1 ? done([a.effects[0], { kind: 'b189C-sacrifice', bind: 'b189C' }], [{ kind: 'b189C-omen', bind: 'b189C' }]) : null;
  }
  if (l === 'you destroy four lands you control, then target opponent destroys four lands they control. then burning of xinye deals 4 damage to each creature') {
    const a = c(`${sourceName} deals 4 damage to each creature.`);
    return ok(a) && !a.requirements.length
      ? done([{ kind: 'b189C-burn', bind: 'b189C' }, ...a.effects], [playerReq(true), { kind: 'b189C-burn', bind: 'b189C', playerBind: 'player0' }]) : null;
  }
  if (/^destroy each permanent with the same name as another permanent, except for basic lands(?:\. they can't be regenerated)?$/.test(l)) return done([{ kind: 'b189C-singular' }]);
  if (is('Eye of Singularity') && /^destroy all other permanents with that name(?:\. they can't be regenerated)?$/.test(l)) return done([{ kind: 'b189C-singular-name' }]);
  if (l === 'reveal any number of blue cards in your hand. counter target spell unless its controller pays {1} for each card revealed this way') {
    const a = c('Counter target spell unless its controller pays {1}.');
    return ok(a) && a.effects.length === 2 && a.effects[0].kind === 'unless-pays' && a.effects[1].kind === 'counter-spell'
      ? done([{ ...a.effects[0], b189Cscent: true }, a.effects[1]], [...a.requirements, { kind: 'b189C-scent', bind: 'revealedB189C' }]) : null;
  }
  if (l === 'target player looks at the top three cards of their library, puts one of them back on top of their library, then exiles the rest') return targeted('b189C-cylix');
  if (l === 'flip a coin. if it comes up heads, counter target instant or sorcery spell. if it comes up tails, copy that spell and you may choose new targets for the copy') {
    const a = c('Counter target instant or sorcery spell.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'counter-spell') return null;
    const bind = a.effects[0].bind;
    return done([{ kind: 'flip-coin' }, { kind: 'condition', test: 'coin', won: true, skip: 1 }, a.effects[0], { kind: 'condition', test: 'coin', won: false, skip: 1 }, { kind: 'copy-stack', bind, retarget: true }], a.requirements);
  }
  if (l === 'target player sacrifices two attacking creatures of their choice') return targeted('b189C-ends');
  {
    const tail = "if you don't, tap rohgahh of kher keep and all creatures named kobolds of kher keep, then an opponent gains control of them";
    if (l === `you may pay {r}{r}{r}. ${tail}` || l === `pay {r}{r}{r}. ${tail}`)
      return done([{ kind: 'may-pay', cost: '{R}{R}{R}', lifeCost: 0, skip: 1, invert: true }, { kind: 'b189C-rohgahh', bind: 'b189C' }], [{ kind: 'b189C-rohgahh', bind: 'b189C' }]);
  }
  if (l === "choose a card name other than a basic land card name. search target opponent's graveyard, hand, and library for any number of cards with that name and exile them. that player shuffles, then creates a 2/2 black zombie creature token for each card exiled from their hand this way")
    return targeted('b189C-necro', true);
  return null;
}

// ---------------------------------------------------------------------------------------------
/** Questions asked as the spell or ability resolves (hooked from effects-catalog.js gatherRequirement). */
export function gatherB189C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (!String(req.kind).startsWith('b189C-')) return false;
  const me = ctx?.player, name = ctx?.sourceName || 'Effect';
  const opt = (c, p, sub) => util.cardOption(game, c, p, sub);
  const one = (k, player, options, prompt, { none = false, noneLabel = 'None' } = {}) => {
    if (!options.length) return null;
    const pick = ask(k, () => ({ ...base, playerId: player.playerId, cancellable: false, kind: 'choose-one', private: true, title: `${name} — ${player.displayName}`, prompt, options, ...(none ? { allowNone: true, noneLabel } : {}) }));
    if (options.some(o => o.id === pick)) return pick;
    return none ? null : options[0].id;
  };
  const many = (k, player, options, min, max, prompt) => {
    if (!options.length || max <= 0) return [];
    const got = [].concat(ask(k, () => ({ ...base, playerId: player.playerId, cancellable: false, kind: 'choose-many', private: true, title: `${name} — ${player.displayName}`, prompt, options, min, max })) || []).filter(id => options.some(o => o.id === id));
    return [...new Set(got)].slice(0, max);
  };
  // exactly n of them (all of them when there are no more than n)
  const exactly = (k, player, options, n, prompt) => {
    if (options.length <= n) return options.map(o => o.id);
    const got = many(k, player, options, n, n, prompt);
    for (const o of options) if (got.length < n && !got.includes(o.id)) got.push(o.id);
    return got;
  };
  const them = req.playerBind ? playerOf(game, bindings[req.playerBind]) : null;
  const set = v => { bindings[req.bind] = v; return true; };
  const askName = (prompt, list) => String(ask(`${key}:name`, () => ({ ...base, playerId: me.playerId, cancellable: false, kind: 'text', title: `${name} — ${me.displayName}`, prompt, suggestions: list, private: true })) || '').trim();
  const publicNames = () => [...new Set((game.players || []).flatMap(p => ['battlefield', 'graveyard', 'exile'].flatMap(z => p.deck?.[z] || [])).map(c => cardName(game, c)).filter(Boolean))];

  if (req.kind === 'b189C-riteknife') {
    const n = Number(bindings.bloodB189C || 0);
    if (!them || !n) return set({ ids: [] });
    return set({ ids: exactly(key, them, fieldOf(game, them.playerId).map(c => opt(c, them, 'You control it')), n, `Sacrifice ${n} permanent${n === 1 ? '' : 's'}.`) });
  }
  if (req.kind === 'b189C-lesson') {
    const rows = inOrder(game, me.playerId).filter(q => q.playerId === me.playerId || !q.hexproof).map(q => ({ id: q.playerId, label: q.displayName, playerId: q.playerId }));
    return set({ players: many(key, me, rows, 0, Math.min(2, rows.length), 'Up to two target players each draw a card.') });
  }
  if (req.kind === 'b189C-torres') {
    const reveal = ask(key, () => ({ ...base, playerId: me.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${me.displayName}`, prompt: 'After surveilling, reveal the top card of your library? (An artifact card is drawn; otherwise two +1/+1 counters.)', options: [{ id: 'yes', label: 'Reveal it' }, { id: 'no', label: 'Don’t reveal' }] }));
    return set({ reveal: reveal === 'yes' });
  }
  if (req.kind === 'b189C-neb') {
    if (!them) return set(null);
    return set({ playerId: them.playerId, name: askName('Choose a card name.', publicNames()) });
  }
  if (req.kind === 'b189C-hunger') {
    const aura = onField(game, bindings.sourceId), host = aura && onField(game, aura.card.attachedTo);
    if (!host) return set(null);
    const q = playerOf(game, ctrlOf(host));
    const rows = fieldOf(game, q.playerId).filter(c => c.instanceId !== host.card.instanceId && isType(definitionFor(game, c), 'Creature')).map(c => opt(c, q, 'You control it'));
    const power = Math.max(0, Number(effectivePower(host.card, definitionFor(game, host.card), game)) || 0);
    return set({ playerId: q.playerId, pick: one(key, q, rows, `Sacrifice another creature, or be dealt ${power} damage.`, { none: true, noneLabel: `Take ${power} damage` }) });
  }
  if (req.kind === 'b189C-omen') {
    const ids = [];
    for (const q of inOrder(game, me.playerId)) {
      // The Islands are returned first: they are neither counted nor offered.
      const stay = fieldOf(game, q.playerId).filter(c => !hasSub(definitionFor(game, c), 'Island'));
      const white = c => (definitionFor(game, c)?.colors || []).includes('W');
      const n = stay.filter(white).length;
      if (!n) continue;
      const rows = stay.filter(c => white(c) || hasSub(definitionFor(game, c), 'Plains')).map(c => opt(c, q, 'You control it'));
      ids.push(...exactly(`${key}:${q.playerId}`, q, rows, n, `Sacrifice ${n} Plains or white permanent${n === 1 ? '' : 's'}.`));
    }
    return set({ ids });
  }
  if (req.kind === 'b189C-burn') {
    const lands = p => fieldOf(game, p.playerId).filter(c => isType(definitionFor(game, c), 'Land')).map(c => opt(c, p, 'You control it'));
    const mine = exactly(`${key}:mine`, me, lands(me), 4, 'Destroy four lands you control.');
    const theirs = them ? exactly(`${key}:theirs`, them, lands(them), 4, 'Destroy four lands you control.') : [];
    return set({ ids: [...mine, ...theirs] });
  }
  if (req.kind === 'b189C-scent') {
    const rows = (me.deck?.hand || []).filter(c => (definitionFor(game, c)?.colors || []).includes('U')).map(c => opt(c, me, 'In your hand'));
    return set(many(key, me, rows, 0, rows.length, 'Reveal any number of blue cards: the spell’s controller must pay {1} for each.'));
  }
  if (req.kind === 'b189C-cylix') {
    if (!them) return set(null);
    const top = (them.deck?.remainingLibrary || []).slice(0, 3);
    return set({ playerId: them.playerId, ids: top.map(c => c.instanceId), keep: one(key, them, top.map(c => opt(c, them, 'Top of your library')), 'Put one back on top. The others are exiled.') });
  }
  if (req.kind === 'b189C-ends') {
    if (!them) return set({ ids: [] });
    const attacking = new Set((game.combatState?.attackers || []).map(a => a.instanceId));
    const rows = fieldOf(game, them.playerId).filter(c => attacking.has(c.instanceId) && isType(definitionFor(game, c), 'Creature')).map(c => opt(c, them, 'Attacking'));
    return set({ ids: exactly(key, them, rows, 2, 'Sacrifice two attacking creatures.') });
  }
  if (req.kind === 'b189C-rohgahh') {
    const opps = oppsOf(game, me.playerId);
    return set({ playerId: opps.length <= 1 ? opps[0]?.playerId || null : one(key, me, opps.map(q => ({ id: q.playerId, label: q.displayName, playerId: q.playerId })), 'If you don’t pay, which opponent gains control?') });
  }
  if (req.kind === 'b189C-necro') {
    if (!them) return set(null);
    let n = askName('Choose a card name other than a basic land card name.', publicNames());
    if (BASIC_NAMES.includes(n.toLowerCase())) n = '';
    const rows = ['graveyard', 'hand', 'remainingLibrary'].flatMap(z => (them.deck?.[z] || []).filter(c => namedAs(game, c, n)).map(c => opt(c, them, z === 'remainingLibrary' ? 'In their library' : `In their ${z}`)));
    return set({ playerId: them.playerId, ids: many(key, me, rows, 0, rows.length, `Exile any number of cards named ${n || '(none)'}. Each one from their hand gives them a 2/2 Zombie.`) });
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
/** effects.js: applies a b189C effect. */
export function applyB189C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId), got = effect.bind ? bindings[effect.bind] : null;
  const move = (id, zone, opts = {}) => moveCard(game, id, zone, { onEvent: e => emit(e), ...opts });
  const sacrifice = id => {
    const h = onField(game, id);
    if (!h) return false;
    const n = nameOf(game, h.card), who = playerOf(game, ctrlOf(h));
    move(id, 'graveyard', { moveReason: 'sacrifice' });
    notes.push(`${who?.displayName || 'A player'} sacrifices ${n}.`);
    return true;
  };
  const destroy = (ids, noRegen = false) => { for (const id of ids) if (onField(game, id)) run([{ kind: 'destroy', bind: '__b189Cd', ...(noRegen ? { noRegen: true } : {}) }], { __b189Cd: id }); };
  const discard = id => {
    const h = locateCardInGame(game, id);
    if (!h || h.zone !== 'hand') return;
    const n = nameOf(game, h.card), pid = h.player.playerId, definitionId = h.card.definitionId;
    move(id, 'graveyard');
    emit({ type: 'discard', playerId: pid, sourceId: id, definitionId });
    notes.push(`${h.player.displayName} discards ${n}.`);
  };

  if (k === 'b189C-blood') {
    // The Equipment on this creature; when the creature paid for it with itself, the only Riteknife its controller has.
    const knives = allField(game).filter(({ card }) => namedAs(game, card, 'Rakdos Riteknife')).map(x => x.card);
    const on = knives.find(c => c.attachedTo === bindings.sourceId), mine = knives.filter(c => fieldOf(game, controllerId).includes(c));
    const knife = on || (mine.length === 1 ? mine[0] : null);
    if (knife) run([{ kind: 'counter', bind: '__b189Ck', counter: 'blood', amount: 1 }], { __b189Ck: knife.instanceId });
    return true;
  }
  if (k === 'b189C-haze') {
    for (const { card } of allField(game)) {
      const d = definitionFor(game, card);
      if (!isType(d, 'Planeswalker')) continue;
      const have = Number(card.counters?.loyalty || 0), off = Math.min(2, have);
      if (!off) continue;
      card.counters = { ...card.counters, loyalty: have - off };
      notes.push(`${d.name} loses ${off} loyalty counter${off === 1 ? '' : 's'}.`);
    }
    return true;
  }
  if (k === 'b189C-lonely') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) return true;
    const who = ctrlOf(h);
    if (who === controllerId) return true;
    if (fieldOf(game, who).some(c => c.instanceId !== h.card.instanceId && isType(definitionFor(game, c), 'Creature'))) { notes.push('That opponent controls another creature: nothing happens.'); return true; }
    run([{ kind: 'pump', bind: effect.bind, power: -2, toughness: -2, expires: 'cleanup' }]);
    return true;
  }
  if (k === 'b189C-riteknife' || k === 'b189C-sacrifice' || k === 'b189C-ends') {
    for (const id of got?.ids || []) sacrifice(id);
    return true;
  }
  if (k === 'b189C-destroy') {
    const id = effect.targetId || bindings[effect.bind];
    if (id && id !== bindings.sourceId) destroy([id]);
    return true;
  }
  if (k === 'b189C-venom') {
    const h = onField(game, bindings.thatCard);
    if (h) run([{ kind: 'delay', when: { event: 'end-combat' }, effects: [{ kind: 'b189C-destroy', targetId: h.card.instanceId }] }]);
    return true;
  }
  if (k === 'b189C-twin') {
    const h = locateCardInGame(game, bindings.sourceId);
    if (!h) return true;
    const d = definitionFor(game, h.card), live = h.zone === 'battlefield';
    const power = Number(live ? effectivePower(h.card, d, game) : d?.power) || 0;
    const toughness = Number(live ? Number(d?.toughness || 0) + Number(h.card.counters?.['+1/+1'] || 0) - Number(h.card.counters?.['-1/-1'] || 0) + (h.card.temporaryEffects || []).reduce((n, e) => n + (e.kind === 'pump' ? Number(e.toughness || 0) : 0), 0) : d?.toughness) || 0;
    const had = new Set(allField(game).map(x => x.card.instanceId));
    run([{ kind: 'create-token', amount: 1, power, toughness, name: 'Twin', typeLine: 'Token Artifact Creature — Construct', keywords: [], colors: [], attacking: true, tapped: false }]);
    for (const { card } of allField(game)) if (!had.has(card.instanceId) && card.token) run([{ kind: 'delay', when: { event: 'end-combat' }, effects: [{ kind: 'b189C-sac-token', targetId: card.instanceId }] }]);
    return true;
  }
  if (k === 'b189C-sac-token') {
    const h = onField(game, effect.targetId);
    if (h && ctrlOf(h) === controllerId) sacrifice(effect.targetId);
    return true;
  }
  if (k === 'b189C-lesson') {
    for (const pid of got?.players || []) run([{ kind: 'draw', scope: 'you', amount: 1, bind: '__b189Cp' }], { __b189Cp: pid });
    return true;
  }
  if (k === 'b189C-torres') {
    const card = (me.deck?.remainingLibrary || [])[0];
    let drew = false;
    if (got?.reveal && card) {
      const d = definitionFor(game, card);
      notes.push(`${me.displayName} reveals ${d?.name || 'a card'}.`);
      if (isType(d, 'Artifact')) { run([{ kind: 'draw', scope: 'you', amount: 1 }]); drew = locateCardInGame(game, card.instanceId)?.zone === 'hand'; }
    }
    if (!drew && onField(game, bindings.sourceId)) run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 2 }]);
    return true;
  }
  if (k === 'b189C-ooze') {
    const h = onField(game, bindings.sourceId);
    if (!h) return true;
    const x = Number(h.card.counters?.['+1/+1'] || 0);
    run([{ kind: 'tap', bind: 'sourceId' }]);
    if (x) run([{ kind: 'damage', bind: '__b189Cp', amount: x }], { __b189Cp: controllerId });
    return true;
  }
  if (k === 'b189C-neb') {
    const q = got && playerOf(game, got.playerId);
    if (!q) return true;
    const pool = [...(q.deck?.hand || [])], shown = [];
    for (let n = Math.max(0, Number(bindings.X || 0)); n > 0 && pool.length; n--) shown.push(...pool.splice(Math.floor(Math.random() * pool.length), 1));
    notes.push(`${q.displayName} reveals ${shown.map(c => nameOf(game, c)).join(', ') || 'no cards'} (named: ${got.name || 'nothing'}).`);
    for (const c of shown.filter(x => namedAs(game, x, got.name))) discard(c.instanceId);
    return true;
  }
  if (k === 'b189C-hunger') {
    if (!got) return true;
    const aura = onField(game, bindings.sourceId), host = aura && onField(game, aura.card.attachedTo);
    if (got.pick && sacrifice(got.pick)) return true;
    const power = host ? Math.max(0, Number(effectivePower(host.card, definitionFor(game, host.card), game)) || 0) : 0;
    if (power) run([{ kind: 'damage', bind: '__b189Cp', amount: power }], { __b189Cp: got.playerId });
    return true;
  }
  if (k === 'b189C-burn') {
    destroy(got?.ids || []);
    return true;
  }
  if (k === 'b189C-singular' || k === 'b189C-singular-name') {
    const rows = allField(game);
    let ids;
    if (k === 'b189C-singular') {
      const count = {};
      for (const { card } of rows) { const n = cardName(game, card); if (n) count[n] = (count[n] || 0) + 1; }
      ids = rows.filter(({ card }) => { const d = definitionFor(game, card); return count[cardName(game, card)] > 1 && !(isType(d, 'Land') && /\bBasic\b/.test(head(d))); }).map(x => x.card.instanceId);
    } else {
      const entered = locateCardInGame(game, bindings.eventCard), n = entered && cardName(game, entered.card);
      ids = n ? rows.filter(({ card }) => card.instanceId !== bindings.eventCard && cardName(game, card) === n).map(x => x.card.instanceId) : [];
    }
    destroy(ids, true);
    return true;
  }
  if (k === 'b189C-cylix') {
    const q = got && playerOf(game, got.playerId);
    if (!q) return true;
    for (const id of got.ids) if (id !== got.keep && locateCardInGame(game, id)?.zone === 'remainingLibrary') { notes.push(`${q.displayName} exiles ${nameOf(game, locateCardInGame(game, id).card)}.`); move(id, 'exile'); }
    return true;
  }
  if (k === 'b189C-rohgahh') {
    const to = got && playerOf(game, got.playerId);
    const ids = allField(game).filter(({ card }) => card.instanceId === bindings.sourceId || (namedAs(game, card, 'Kobolds of Kher Keep') && isType(definitionFor(game, card), 'Creature'))).map(x => x.card.instanceId);
    for (const id of ids) { const h = onField(game, id); if (h) h.card.tapped = true; }
    if (to) for (const id of ids) { const h = onField(game, id); if (h && ctrlOf(h) !== to.playerId) changeControl(game, id, to.playerId, { bindings }); }
    notes.push(`${to?.displayName || 'An opponent'} gains control of them.`);
    return true;
  }
  if (k === 'b189C-necro') {
    const q = got && playerOf(game, got.playerId);
    if (!q) return true;
    let fromHand = 0;
    for (const id of got.ids || []) {
      const h = locateCardInGame(game, id);
      if (!h || !['graveyard', 'hand', 'remainingLibrary'].includes(h.zone)) continue;
      if (h.zone === 'hand') fromHand++;
      notes.push(`${nameOf(game, h.card)} is exiled.`);
      move(id, 'exile');
    }
    shuffleLibrary(q.deck);
    emit({ type: 'library-shuffled', playerId: q.playerId, controllerId: q.playerId });
    if (fromHand) run([{ kind: 'create-token', amount: fromHand, power: 2, toughness: 2, name: 'Zombie', typeLine: 'Token Creature — Zombie', keywords: [], colors: ['B'] }], {}, q.playerId);
    return true;
  }
  return false;
}
