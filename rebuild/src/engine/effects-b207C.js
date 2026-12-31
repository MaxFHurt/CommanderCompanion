// Phase 14 batch 97, agent C: single-card and small-family wordings (whole-text readers).
//  - Dwarven Driller: "Destroy target land unless its controller has this creature deal 2 damage to them."
//  - Molten Influence: "Counter target instant or sorcery spell unless its controller has Molten Influence deal 4 damage to them."
//  - Predict: "Choose a card name, then target player mills a card. If a card with the chosen name was milled this way, …"
//  - Snag: "Prevent all combat damage that would be dealt by unblocked creatures this turn."
//  - Mirror Strike: redirect the combat damage an unblocked attacker would deal to you to its controller.
//  - Phenomenon Investigators (Doubt): "you may return a nonland permanent you own to your hand. If you do, draw a card."
//  - Visions of Dread: the target opponent puts a creature card of their choice from their graveyard onto your battlefield;
//    its flashback costs {X} less (greatest mana value of a commander you own on the battlefield or in the command zone).
//  - Disciple of Deceit: discard a nonland card, search for a card with the same mana value.
//  - Sigil of Myrkul: mill, then (four or more creature cards) a counter and deathtouch.
//  - Proteus Machine: turned face up, becomes the creature type of your choice.
//  - Moonlace: target spell or permanent becomes colorless.
//  - Nascent Metamorph: becomes a copy of the opponent's first revealed creature card until end of turn.
//  - Keldon Flamesage: look at the top X cards, exile an instant or sorcery and maybe cast it.
//  - Isperia the Inscrutable: name a card; if revealed, search for a creature with flying.
//  - Borderland Explorer: each player may discard, then may search for a basic land.
//  - Diminishing Returns: shuffle hands and graveyards, exile ten, each player draws up to seven.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower, cardHasKeyword } from './combat.js';
import { planMana, playerManaAvailability } from './rules.js';
import { shuffleLibrary } from './deck.js';
import { becomeCopyB155C } from './effects-b155C.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

const living = game => (game.players || []).filter(p => !p.eliminated);
const playerOf = (game, id) => living(game).find(p => p.playerId === id) || null;
const inOrder = game => { const all = game.players || [], at = Math.max(0, all.findIndex(p => p.playerId === game.activePlayerId)); return [...all.slice(at), ...all.slice(0, at)].filter(p => !p.eliminated); };
const typeLine = (game, c) => String(definitionFor(game, c)?.typeLine || '');
const isType = (game, c, t) => new RegExp(`\\b${t}\\b`).test(typeLine(game, c).split('—')[0]);
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down card' : definitionFor(game, c)?.name || 'a card');
const mvOf = (game, c) => Number(definitionFor(game, c)?.manaValue ?? definitionFor(game, c)?.cmc ?? 0);
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h?.zone === 'battlefield' ? h : null; };
const controllerOf = h => h.card.controllerId || h.player.playerId;

/** Whole-text reader: returns a compiled result or null. */
export function wholeB207C(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  if (!compileFn || !s) return null;
  const l = s.toLowerCase();
  const c = t => compileFn(t, { sourceName });
  const full = String(sourceName || '').split(' // ')[0], me = full.toLowerCase(), short = full.split(',')[0].toLowerCase();
  const self = w => ['this creature', 'it', me, short].includes(w);
  const asked = (kind, extra = {}, reqs = []) => done([{ kind, bind: kind, ...extra }], reqs);
  const playerReq = (opponent = false, bind = 'player0') => ({ kind: 'player', bind, scope: opponent ? 'opponent' : 'player', label: opponent ? 'target opponent' : 'target player' });
  let m;

  if ((m = l.match(/^destroy target land unless its controller has (.+?) deal (\d+) damage to them$/)) && self(m[1])) {
    const a = c('Destroy target land.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'destroy' ? done([{ kind: 'b207C-take', bind: 'b207C-take', targetBind: a.effects[0].bind, amount: Number(m[2]), hit: a.effects[0] }], a.requirements) : null;
  }
  if ((m = l.match(/^counter target instant or sorcery spell unless its controller has (.+?) deal (\d+) damage to them$/)) && self(m[1])) {
    const a = c('Counter target instant or sorcery spell.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'counter-spell' && a.requirements.length === 1 ? done([{ kind: 'b207C-take', bind: 'b207C-take', targetBind: a.effects[0].bind, amount: Number(m[2]), hit: a.effects[0], spell: true }], a.requirements) : null;
  }
  if (l === 'choose a card name, then target player mills a card. if a card with the chosen name was milled this way, you draw two cards. otherwise, you draw a card') {
    return done([{ kind: 'b207C-predict', playerBind: 'player0', nameBind: 'nameB207C' }], [playerReq(), { kind: 'b200C-name', bind: 'nameB207C' }]);
  }
  if (l === 'prevent all combat damage that would be dealt by unblocked creatures this turn') return done([{ kind: 'b207C-snag' }]);
  if (l === 'all combat damage that would be dealt to you this turn by target unblocked creature is dealt to its controller instead') {
    return done([{ kind: 'b207C-mirror', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target unblocked attacking creature' /* batch 97 review: requirements.js filters unblocked */, label: 'target unblocked creature' }]);
  }
  if (/^(?:you may )?return a nonland permanent you own to your hand\. if you do, draw a card$/.test(l)) return asked('b207C-bounce-own');
  if (l === 'target opponent puts a creature card of their choice from their graveyard onto the battlefield under your control') {
    return asked('b207C-visions', { playerBind: 'player0' }, [playerReq(true)]);
  }
  if (/^(?:you may )?discard a nonland card\. if you do, search your library for a card with the same mana value as that card, reveal it, put it into your hand, then shuffle$/.test(l)) return asked('b207C-disciple');
  if (me === 'sigil of myrkul' && l === 'mill a card. when you do, if there are four or more creature cards in your graveyard, put a +1/+1 counter on target creature you control and it gains deathtouch until end of turn') return asked('b207C-sigil');
  if (me === 'proteus machine' && /^(?:it|this creature) becomes the creature type of your choice$/.test(l)) {
    const a = c('This creature becomes the creature type of your choice until end of turn.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'animate' ? done([{ ...a.effects[0], expires: null }], a.requirements) : null;
  }
  if (l === 'target spell or permanent becomes colorless') {
    return done([{ kind: 'b207C-colorless', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target spell or permanent', label: 'target spell or permanent' }]);
  }
  if ((m = l.match(/^target opponent reveals cards from the top of their library until they reveal a creature card\. (.+?) becomes a copy of that card until end of turn\. then that player puts all cards revealed this way on the bottom of their library in a random order$/)) && self(m[1])) {
    return done([{ kind: 'b207C-metamorph', playerBind: 'player0' }], [playerReq(true)]);
  }
  if ((m = l.match(/^look at the top x cards of your library, where x is (.+?)'s power\. you may exile an instant or sorcery card with mana value x or less from among them\. put the rest on the bottom of your library in a random order\. you may cast the exiled card without paying its mana cost$/)) && self(m[1])) return asked('b207C-flamesage');
  if (l === 'choose a card name. that player reveals their hand. if a card with the chosen name is revealed this way, search your library for a creature card with flying, reveal it, put it into your hand, then shuffle') return asked('b207C-isperia');
  if (l === 'each player may discard a card. each player who discarded a card this way may search their library for a basic land card, reveal it, put it into their hand, then shuffle') return asked('b207C-explorer');
  if (l === 'each player shuffles their hand and graveyard into their library. you exile the top ten cards of your library. then each player draws up to seven cards') return asked('b207C-returns');
  return null;
}

// ---------------------------------------------------------------------------------------------
/** Is this card an attacker that nobody blocked (blocks already declared)? */
export function isUnblockedB207C(game, id) {
  const cs = game.combatState, a = cs?.attackers?.find(x => x.instanceId === id);
  if (!a || a.blocked === true) return false;
  if (!(a.blocksConfirmed || cs.blocks?.[a.defenderId]?.confirmed)) return false;
  return !Object.values(cs.blocks || {}).some(b => (b?.assignments || []).some(x => x.attackerId === id));
}

/** casting.js: "Flashback {…}. This spell costs {X} less to cast this way, where X is the greatest mana value of a commander you own …". */
export function flashbackReductionB207C(game, player, text) {
  if (!/Flashback (?:\{[^}]+\})+\. This spell costs \{X\} less to cast this way, where X is the greatest mana value of a commander you own on the battlefield or in the command zone/i.test(String(text || ''))) return 0;
  const mine = new Set((player.commanders || []).map(k => k.cardId));
  const cards = [...(player.deck.commandZone || []), ...(game.players || []).flatMap(p => p.deck.battlefield || [])]
    .filter(c => !c.token && mine.has(c.definitionId) && (c.ownerId || player.playerId) === player.playerId);
  return Math.max(0, ...cards.map(c => Number(game.cardDefinitions?.[c.definitionId]?.manaValue ?? game.cardDefinitions?.[c.definitionId]?.cmc ?? 0)));
}

/** combat.js: Snag. */
export function combatPreventsB207C(game, x, source) {
  return x.scope === 'b207C-unblocked' && isUnblockedB207C(game, source?.instanceId);
}

// ---------------------------------------------------------------------------------------------
/** ops.js: choices made as the spell or ability resolves (nothing changes until every question is answered). */
export function gatherB207C(game, top, you, bindings, ask, env) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b207C-') && x.bind)) {
    const source = top.name || top.sourceName || top.label || 'Card';
    const row = (c, sub) => ({ id: c.instanceId, label: nameOf(game, c), sub: sub || typeLine(game, c), instanceId: c.instanceId, definitionId: c.definitionId });
    const q = (key, who, spec) => ask(`b207C:${key}`, () => ({ playerId: who.playerId, cancellable: false, private: true, source, title: source, ...spec }));
    const one = (key, who, prompt, options, extra = {}) => q(key, who, { kind: 'choose-one', prompt, options, ...extra });
    const yes = (key, who, prompt) => !!q(key, who, { kind: 'confirm', prompt, yesLabel: 'Yes', noLabel: 'No' });
    const set = v => { bindings[e.bind] = v; };
    const skip = { id: 'skip', label: 'None' };
    const k = e.kind;
    const hand = p => p.deck.hand || [];
    const library = p => p.deck.remainingLibrary || [];

    if (k === 'b207C-take') {
      const spell = e.spell ? (game.stack || []).find(x => x.id === bindings[e.targetBind]) : null;
      const h = e.spell ? null : onField(game, bindings[e.targetBind]);
      const who = playerOf(game, spell ? (spell.controllerId || spell.playerId) : h ? controllerOf(h) : null);
      const what = spell ? (spell.label || 'your spell') : h ? nameOf(game, h.card) : '';
      set(who ? { take: yes('take', who, `Have ${source} deal ${e.amount} damage to you, so ${what} isn’t ${e.spell ? 'countered' : 'destroyed'}?`), pid: who.playerId } : null);
    } else if (k === 'b207C-bounce-own') {
      const rows = living(game).flatMap(p => (p.deck.battlefield || []).filter(c => (c.ownerId || p.playerId) === you.playerId && !isType(game, c, 'Land')).map(c => row(c)));
      const pick = rows.length ? one('bounce', you, 'Return a nonland permanent you own to your hand, then draw a card?', [...rows, skip]) : 'skip';
      set({ id: pick === 'skip' ? null : pick });
    } else if (k === 'b207C-visions') {
      const them = playerOf(game, bindings[e.playerBind]);
      const cards = them ? (them.deck.graveyard || []).filter(c => isType(game, c, 'Creature')) : [];
      set({ id: !cards.length ? null : cards.length === 1 ? cards[0].instanceId : one('visions', them, `Choose a creature card in your graveyard: it enters the battlefield under ${you.displayName}’s control.`, cards.map(c => row(c)), { private: false }) });
    } else if (k === 'b207C-disciple') {
      const cards = hand(you).filter(c => !isType(game, c, 'Land'));
      const drop = cards.length ? one('drop', you, 'Discard a nonland card to search for a card with the same mana value?', [...cards.map(c => row(c)), skip]) : 'skip';
      const card = cards.find(c => c.instanceId === drop);
      if (!card) { set({ drop: null }); continue; }
      const found = library(you).filter(c => mvOf(game, c) === mvOf(game, card));
      const pick = found.length ? one('find', you, `Choose a card with mana value ${mvOf(game, card)}.`, [...found.map(c => row(c)), skip]) : 'skip';
      set({ drop: card.instanceId, id: pick === 'skip' ? null : pick });
    } else if (k === 'b207C-sigil') {
      const top1 = library(you)[0];
      const count = (you.deck.graveyard || []).filter(c => isType(game, c, 'Creature')).length + (top1 && isType(game, top1, 'Creature') ? 1 : 0);
      const rows = (you.deck.battlefield || []).filter(c => isType(game, c, 'Creature') && !cardHasKeyword(c, definitionFor(game, c), 'shroud', game)).map(c => row(c));
      set({ id: count >= 4 && rows.length ? one('sigil', you, `${nameOf(game, top1)} is milled. Choose a creature you control for a +1/+1 counter and deathtouch.`, rows) : null });
    } else if (k === 'b207C-flamesage') {
      const h = onField(game, bindings.sourceId || top.sourceId);
      const x = Math.max(0, Number(h ? effectivePower(h.card, definitionFor(game, h.card), game) : bindings.eventLast?.power ?? 0) || 0);
      const looked = library(you).slice(0, x);
      const fits = looked.filter(c => (isType(game, c, 'Instant') || isType(game, c, 'Sorcery')) && mvOf(game, c) <= x);
      const pick = looked.length ? one('look', you, `The top ${looked.length} card(s): ${looked.map(c => nameOf(game, c)).join(', ')}. Exile an instant or sorcery with mana value ${x} or less?`, [...fits.map(c => row(c)), skip]) : 'skip';
      const id = fits.some(c => c.instanceId === pick) ? pick : null;
      set({ looked: looked.map(c => c.instanceId), id, cast: id ? yes('cast', you, `Cast ${nameOf(game, looked.find(c => c.instanceId === id))} without paying its mana cost?`) : false });
    } else if (k === 'b207C-isperia') {
      const them = playerOf(game, bindings.eventPlayer);
      const seen = [...new Set((game.players || []).flatMap(p => ['battlefield', 'graveyard', 'exile'].flatMap(z => p.deck?.[z] || [])).map(c => nameOf(game, c)))];
      const name = String(q('name', you, { kind: 'text', prompt: 'Choose a card name.', suggestions: seen }) || '').trim();
      const want = name.toLowerCase();
      const hit = !!them && !!want && hand(them).some(c => { const n = nameOf(game, c).toLowerCase(); return n === want || n.split(' // ').includes(want); });
      let id = null;
      if (hit) {
        const found = library(you).filter(c => isType(game, c, 'Creature') && (definitionFor(game, c)?.keywords || []).some(w => String(w).toLowerCase() === 'flying'));
        const pick = found.length ? one('find', you, `${them.displayName} has ${name}. Choose a creature card with flying.`, [...found.map(c => row(c)), skip]) : 'skip';
        id = pick === 'skip' ? null : pick;
      }
      set({ name, hit, id });
    } else if (k === 'b207C-explorer') {
      const rows = [];
      for (const p of inOrder(game)) {
        const drop = hand(p).length ? one(`drop:${p.playerId}`, p, 'Discard a card? If you do, you may search for a basic land card.', [...hand(p).map(c => row(c, 'Your hand')), skip]) : 'skip';
        if (hand(p).some(c => c.instanceId === drop)) rows.push({ pid: p.playerId, drop });
      }
      for (const r of rows) {
        const p = playerOf(game, r.pid), lands = library(p).filter(c => /\bBasic\b/.test(typeLine(game, c)) && isType(game, c, 'Land'));
        const pick = lands.length ? one(`land:${p.playerId}`, p, 'Choose a basic land card (or none).', [...lands.map(c => row(c)), skip]) : 'skip';
        r.land = pick === 'skip' ? null : pick;
      }
      set(rows);
    } else if (k === 'b207C-returns') {
      const out = {};
      for (const p of inOrder(game)) out[p.playerId] = Math.max(0, Math.min(7, Math.floor(Number(q(`n:${p.playerId}`, p, { kind: 'number', prompt: 'Draw how many cards after shuffling (up to seven)?', min: 0, max: 7, private: false })) || 0)));
      set(out);
    }
  }
}

// ---------------------------------------------------------------------------------------------
/** Apply. */
export function applyB207C(game, controllerId, effect, bindings, notes, nested, emit) {
  const k = effect.kind, got = bindings[effect.bind];
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const move = (id, zone, extra = {}) => moveCard(game, id, zone, { onEvent: emit, ...extra });
  const inZone = (p, zone, id) => (p?.deck?.[zone] || []).some(c => c.instanceId === id);
  const discard = (p, id) => {
    const card = (p.deck.hand || []).find(c => c.instanceId === id);
    if (!card) return false;
    const def = definitionFor(game, card), defId = card.definitionId, n = nameOf(game, card);
    move(id, 'graveyard', { moveReason: 'discard' });
    emit({ type: 'discard', playerId: p.playerId, sourceId: id, definitionId: defId, typeLine: def?.typeLine || '' });
    notes.push(`${p.displayName} discards ${n}.`);
    return true;
  };
  const fetch = (p, id) => {
    if (inZone(p, 'remainingLibrary', id)) { const n = nameOf(game, p.deck.remainingLibrary.find(c => c.instanceId === id)); move(id, 'hand'); notes.push(`${p.displayName} puts ${n} into their hand.`); }
    shuffleLibrary(p.deck);
  };

  if (k === 'b207C-take') {
    if (!got) return;
    const gone = effect.spell ? !(game.stack || []).some(x => x.id === bindings[effect.targetBind]) : !onField(game, bindings[effect.targetBind]);
    if (gone) return;
    if (got.take) {
      const src = (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId)?.card || locateCardInGame(game, bindings.sourceId)?.card;
      nested([{ kind: 'damage', amount: effect.amount, bind: '__b207Cv', sourceName: src ? nameOf(game, src) : 'A source' }], { __b207Cv: got.pid });
    } else nested([effect.hit]);
    return;
  }
  if (k === 'b207C-predict') {
    const p = playerOf(game, bindings[effect.playerBind]), name = String(bindings[effect.nameBind] || '').trim(), want = name.toLowerCase();
    if (!p) return;
    const top = p.deck.remainingLibrary?.[0], n = top ? nameOf(game, top) : '';
    nested([{ kind: 'mill', scope: 'you', amount: 1, bind: 'milledB207C' }], { milledB207C: p.playerId });
    const hit = !!top && !inZone(p, 'remainingLibrary', top.instanceId) && (n.toLowerCase() === want || n.toLowerCase().split(' // ').includes(want));
    notes.push(`${me.displayName} named ${name || 'no card'}: ${hit ? 'it was milled' : 'it was not milled'}.`);
    nested([{ kind: 'draw', scope: 'you', amount: hit ? 2 : 1 }]);
    return;
  }
  if (k === 'b207C-snag') {
    game.combatPrevention = (game.combatPrevention || []).filter(x => x.turn === game.turnNumber);
    game.combatPrevention.push({ turn: game.turnNumber, scope: 'b207C-unblocked', playerId: null, cardId: null });
    notes.push('All combat damage unblocked creatures would deal this turn is prevented.');
    return;
  }
  if (k === 'b207C-mirror') {
    const id = bindings[effect.bind], h = onField(game, id);
    if (!h || !isUnblockedB207C(game, id)) { notes.push('The target is not an unblocked creature.'); return; }
    game.damagePrevention = game.damagePrevention || [];
    game.damagePrevention.push({ targetId: controllerId, sourceId: id, amount: 999999, expires: 'cleanup', b127A: { combatOnly: true }, b179B: { to: controllerOf(h), controllerId } });
    notes.push(`Combat damage ${nameOf(game, h.card)} would deal to ${me.displayName} is dealt to its controller instead.`);
    return;
  }
  if (k === 'b207C-bounce-own') {
    const h = onField(game, got?.id);
    if (!h) return;
    notes.push(`${nameOf(game, h.card)} returns to ${me.displayName}’s hand.`);
    move(got.id, 'hand');
    nested([{ kind: 'draw', scope: 'you', amount: 1 }]);
    return;
  }
  if (k === 'b207C-visions') {
    const p = playerOf(game, bindings[effect.playerBind]);
    if (!got?.id || !inZone(p, 'graveyard', got.id)) { notes.push('There is no creature card to return.'); return; }
    notes.push(`${nameOf(game, p.deck.graveyard.find(c => c.instanceId === got.id))} enters the battlefield under ${me.displayName}’s control.`);
    move(got.id, 'battlefield', { controllerId });
    return;
  }
  if (k === 'b207C-disciple') {
    if (!got?.drop || !discard(me, got.drop)) return;
    fetch(me, got.id);
    return;
  }
  if (k === 'b207C-sigil') {
    nested([{ kind: 'mill', scope: 'you', amount: 1 }]);
    if ((me.deck.graveyard || []).filter(c => isType(game, c, 'Creature')).length < 4) return;
    const h = onField(game, got?.id);
    if (!h || controllerOf(h) !== controllerId) return;
    nested([{ kind: 'counter', bind: '__b207Cs', counter: '+1/+1', amount: 1 }, { kind: 'grant-keyword', bind: '__b207Cs', keyword: 'deathtouch', enabled: true, expires: 'cleanup' }], { __b207Cs: got.id });
    return;
  }
  if (k === 'b207C-colorless') {
    const id = bindings[effect.bind];
    const card = (game.stack || []).find(x => x.id === id)?.card || onField(game, id)?.card;
    if (!card) { notes.push('The target is gone.'); return; }
    card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: [], colorOnly: true }];
    notes.push(`${nameOf(game, card)} becomes colorless.`);
    return;
  }
  if (k === 'b207C-metamorph') {
    const p = playerOf(game, bindings[effect.playerBind]);
    if (!p) return;
    const lib = p.deck.remainingLibrary || [];
    const at = lib.findIndex(c => isType(game, c, 'Creature'));
    const revealed = at < 0 ? lib.slice() : lib.slice(0, at + 1);
    if (!revealed.length) return;
    notes.push(`${p.displayName} reveals ${revealed.map(c => nameOf(game, c)).join(', ')}.`);
    const src = onField(game, bindings.sourceId);
    if (at >= 0 && src) { const def = definitionFor(game, lib[at]); becomeCopyB155C(game, src.card, def); notes.push(`It becomes a copy of ${def.name} until end of turn.`); }
    lib.splice(0, revealed.length);
    lib.push(...revealed.map(c => ({ c, r: Math.random() })).sort((a, b) => a.r - b.r).map(x => x.c));
    return;
  }
  if (k === 'b207C-flamesage') {
    if (!got) return;
    const lib = me.deck.remainingLibrary || [];
    if (got.id && inZone(me, 'remainingLibrary', got.id)) {
      notes.push(`${me.displayName} exiles ${nameOf(game, lib.find(c => c.instanceId === got.id))}.`);
      move(got.id, 'exile');
      if (got.cast) { game.flow = game.flow || {}; game.flow.freeCastQueue = game.flow.freeCastQueue || []; game.flow.freeCastQueue.push({ playerId: controllerId, instanceId: got.id }); }
    }
    const rest = lib.filter(c => got.looked.includes(c.instanceId));
    for (const c of rest) lib.splice(lib.indexOf(c), 1);
    lib.push(...rest.map(c => ({ c, r: Math.random() })).sort((a, b) => a.r - b.r).map(x => x.c));
    return;
  }
  if (k === 'b207C-isperia') {
    const them = playerOf(game, bindings.eventPlayer);
    if (!got || !them) return;
    notes.push(`${me.displayName} names ${got.name || 'no card'}. ${them.displayName} reveals: ${(them.deck.hand || []).map(c => nameOf(game, c)).join(', ') || 'no cards'}.`);
    if (got.hit) fetch(me, got.id);
    return;
  }
  if (k === 'b207C-explorer') {
    const done1 = [];
    for (const r of got || []) { const p = playerOf(game, r.pid); if (p && discard(p, r.drop)) done1.push({ p, land: r.land }); }
    for (const { p, land } of done1) fetch(p, land);
    return;
  }
  if (k === 'b207C-returns') {
    for (const p of inOrder(game)) {
      for (const id of [...(p.deck.hand || []), ...(p.deck.graveyard || [])].map(c => c.instanceId)) move(id, 'library');
      shuffleLibrary(p.deck);
    }
    for (const c of (me.deck.remainingLibrary || []).slice(0, 10)) move(c.instanceId, 'exile');
    notes.push(`${me.displayName} exiles the top ten cards of their library.`);
    for (const p of inOrder(game)) { const n = Math.max(0, Number(got?.[p.playerId] || 0)); if (n) nested([{ kind: 'draw', scope: 'you', amount: n }], undefined, p.playerId); }
  }
}
