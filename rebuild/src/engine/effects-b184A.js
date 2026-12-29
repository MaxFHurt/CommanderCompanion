// Card rules batch 74 (agent A, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line. Choices that depend on the game as
// the spell or ability resolves are custom requirement kinds (b184A-…), gathered just before it resolves.
//  - Flux, Steal the Show, Mishra's Command: discard any number, then draw that many.
//  - Breakthrough: draw four, keep X.                          - Special Move (Foot Toss): damage, then sacrifice.
//  - Secret Identity (Reveal): a Hero with two keywords.       - Reality Acid: the enchanted permanent is sacrificed.
//  - Huatli, Radiant Champion −8: an emblem.                   - Wick: a Snail, or a counter on a Snail.
//  - Technomancer: mill, then artifact creatures back.         - Jadelight Spelunker: explore X times.
//  - Eivor: mill, then a Saga and/or a land.                   - Oildeep Gearhulk: take a card from a hand.
//  - Saheeli, the Gifted −7: copies of your artifacts.         - Loki, Lord of Misrule: your creatures become copies.
//  - Curse of Bounty: the attacker untaps too.                 - Kethek: sacrifice, reveal a smaller creature.
//  - Shellshock: damage each pick, Mutagens.                   - The Dalek Emperor: villainous choice.
//  - Runo Stromkirk: reveal and transform.                     - Elbrus: unattach and transform.
//  - ED-E: quest counters and cards.                         - Krothuss: an attacking copy, two of a sea creature.
import { definitionFor, locateCardInGame, moveCard, copyableDef, enterAttackingB130C } from './effects.js';
import { shuffleLibrary } from './deck.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const subOf = d => String(d?.typeLine || '').split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const changeling = d => /\bChangeling\b/i.test(String(d?.oracleText || '')) || (d?.keywords || []).some(k => /^changeling$/i.test(k));
const hasSub = (d, t) => subOf(d).trim().split(/\s+/).some(w => w.toLowerCase() === t.toLowerCase()) || (isType(d, 'Creature') && changeling(d));
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const alive = game => (game.players || []).filter(p => !p.eliminated);
// Opponents in turn order, starting after the player resolving the effect.
const oppsOf = (game, id) => { const a = alive(game), i = a.findIndex(p => p.playerId === id); return (i < 0 ? a : [...a.slice(i + 1), ...a.slice(0, i)]).filter(p => p.playerId !== id); };
const apnap = (game, id) => { const a = alive(game), i = a.findIndex(p => p.playerId === id); return i < 0 ? a : [...a.slice(i), ...a.slice(0, i)]; };
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const controls = (h, id) => !!h && (h.card.controllerId || h.player.playerId) === id;

/** Whole-text reader: returns a compiled result or null. */
export function wholeB184A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const full = String(sourceName || '').toLowerCase().split(' // ')[0], short = full.split(',')[0];
  const self = w => { const a = String(w || '').toLowerCase(); return a === full || a === short || a === short.split(' ')[0] || /^(?:this creature|this artifact|this equipment|it)$/.test(a); };
  const asked = (kind, extra = {}, more = []) => { const bind = `${kind.slice(5)}184A`; return done([{ kind, bind, ...extra }], [...more, { kind, bind, ...extra, label: 'choose' }]); };
  const oppReq = { kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' };
  const playerReq = { kind: 'player', bind: 'player0', scope: 'any', label: 'Target player' };

  if (/^each player discards any number of cards, then draws that many cards(?:\. draw a card)?$/i.test(s)) {
    const a = asked('b184A-wheel', { who: 'each' });
    return /draw a card$/i.test(s) ? done([...a.effects, { kind: 'draw', scope: 'you', amount: 1 }], a.requirements) : a;
  }
  if (/^target player discards any number of cards, then draws that many cards$/i.test(s))
    return asked('b184A-wheel', { who: 'target', playerBind: 'player0' }, [playerReq]);
  if (/^choose target player\. they may discard up to x cards\. then they draw a card for each card discarded this way$/i.test(s))
    return asked('b184A-wheel', { who: 'target', playerBind: 'player0', upToX: true }, [playerReq]);

  if (/^draw four cards, then choose x cards in your hand and discard the rest$/i.test(s))
    return asked('b184A-keep', { draw: 4 }, [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }]);

  if (/^target creature you control deals damage equal to its power to any other target\. then sacrifice it$/i.test(s)) {
    const a = c('Target creature you control deals damage equal to its power to any target.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'damage-from-selected-creature' && a.requirements[1]?.excludeBind === a.requirements[0]?.bind
      ? done([a.effects[0], { kind: 'b184A-sacrifice', bind: a.requirements[0].bind }], a.requirements) : null;
  }

  if (/^until end of turn, target creature you control becomes a hero with base power and toughness 3\/4 and gains flying and vigilance$/i.test(s)) {
    const a = c('Until end of turn, target creature you control becomes a Citizen with base power and toughness 3/4 and gains hexproof.');   // the Conceal mode's shape ("Hero" is not in the older reader's type list)
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'b143B-becomes'
      ? done([{ ...a.effects[0], subtype: 'Hero', keywords: ['Flying', 'Vigilance'] }], a.requirements) : null;
  }

  if (/^enchanted permanent's controller sacrifices it$/i.test(s)) return done([{ kind: 'b184A-host-sacrifice' }]);

  if (/^you get an emblem with "whenever a creature you control enters, you may draw a card\."$/i.test(s))
    return done([{ kind: 'b183C-emblem', text: 'Whenever a creature you control enters, you may draw a card.', playerBind: null }]);

  if ((m = s.match(/^create a 1\/1 black snail creature token if you don't control a snail\. otherwise, put a \+1\/\+1 counter on a snail you control$/i))) {
    const a = c('Create a 1/1 black Snail creature token.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'create-token' ? asked('b184A-snail', { token: a.effects[0] }) : null;
  }

  if (/^mill three cards, then return any number of artifact creature cards with total mana value 6 or less from your graveyard to the battlefield$/i.test(s))
    return asked('b184A-revive', { mill: 3, total: 6 });

  if (/^it explores x times$/i.test(s)) return asked('b184A-explores');

  if (/^you mill that many cards\. you may put a saga card and\/or a land card from among them onto the battlefield$/i.test(s))
    return asked('b184A-eivor');

  if (/^look at target player's hand\. you may choose a card from it\. if you do, that player discards that card, then draws a card$/i.test(s))
    return asked('b184A-look-hand', { playerBind: 'player0' }, [playerReq]);

  if (/^for each artifact you control, create a token that's a copy of it\. those tokens gain haste\. exile those tokens at the beginning of the next end step$/i.test(s)) {
    const e = c('Create a token that\'s a copy of another target creature you control. Exile that token at the beginning of the next end step.');
    const delay = ok(e) ? e.effects.find(x => x.kind === 'delay') : null;
    return delay && delay.effects?.length === 1 && delay.effects[0].kind === 'exile-ids'
      ? done([{ kind: 'b184A-copy-artifacts' }, { kind: 'grant-keyword-recent', keyword: 'Haste', expires: null }, delay]) : null;
  }

  if (/^choose target creature you control\. each creature you control other than the chosen creature becomes a copy of that creature until end of turn, except it isn't legendary(?:\. activate only as a sorcery)?$/i.test(s))
    return done([{ kind: 'b184A-all-copy', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control' }]);

  if (/^untap all nonland permanents you control\. each opponent attacking that player untaps all nonland permanents they control$/i.test(s)) {
    const a = c('Untap all nonland permanents you control.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'untap-each' ? done([a.effects[0], { kind: 'b184A-attacker-untaps' }]) : null;
  }

  if (/^(?:you may )?sacrifice another creature\. if you do, reveal cards from the top of your library until you reveal a nonlegendary creature card with lesser mana value, put it onto the battlefield, then put the rest on the bottom of your library in a random order$/i.test(s))
    return asked('b184A-kethek');

  if (/^for each opponent, choose up to one target creature that player controls\. .{0,40}? deals x damage to each of those creatures\. you create a mutagen token for each creature dealt damage this way$/i.test(s)) {
    const a = c('Create a Mutagen token.');
    return ok(a) && a.effects[0].kind === 'create-token'
      ? done([{ kind: 'b184A-shellshock', bind: 'perOpp184A', token: a.effects[0] }],
        [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }, { kind: 'per-opponent-up-to-one', bind: 'perOpp184A', filter: 'creature', label: 'Up to one creature for each opponent' }]) : null;
  }

  if (/^each opponent faces a villainous choice \u2014 that player sacrifices a creature of their choice, or you create a 3\/3 black dalek artifact creature token with menace$/i.test(s)) {
    const a = c('Create a 3/3 black Dalek artifact creature token with menace.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'create-token' ? asked('b184A-dalek', { token: a.effects[0] }) : null;
  }

  if ((m = s.match(/^look at the top card of your library\. you may reveal that card\. if a creature card with mana value 6 or greater is revealed this way, transform (.+)$/i)))
    return self(m[1]) ? asked('b184A-runo') : null;

  if (/^create a tapped and attacking token that's a copy of another target attacking creature\. if that creature is a kraken, leviathan, octopus, or serpent, create two of those tokens instead$/i.test(s)) {
    const a = c('Untap another target attacking creature.');
    return ok(a) && a.requirements.length === 1 && a.requirements[0].kind === 'target' && /attacking/.test(a.requirements[0].scope)
      ? done([{ kind: 'b184A-attacking-copy', bind: a.requirements[0].bind }], a.requirements) : null;
  }

  if ((m = s.match(/^unattach (.+?), then transform it$/i)) && self(m[1]))
    return done([{ kind: 'unattach-self' }, { kind: 'transform', bind: 'sourceId' }]);

  if ((m = s.match(/^draw a card, then draw an additional card for each quest counter on (.+)$/i)) && self(m[1])) {
    const a = c(`Draw a card for each quest counter on ${m[1]}.`);
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'draw' ? done([{ kind: 'draw', scope: 'you', amount: 1 }, a.effects[0]]) : null;
  }
  return null;
}

// ---------------------------------------------------------------- conditions

/** ED-E: "the number of attacking creatures is greater than the number of quest counters on ED-E". */
export function parseConditionB184A(t) {
  return /^the number of attacking creatures is greater than the number of quest counters on (?:ed-e|it|this creature)$/i.test(t) ? { test: 'b184A-more-attackers', counter: 'quest', iv: true } : null;
}
export function conditionHoldsB184A(game, controllerId, effect, bindings) {
  if (effect.test !== 'b184A-more-attackers') return undefined;
  const hit = onField(game, bindings.sourceId);
  return (game.combatState?.attackers || []).length > Number(hit?.card?.counters?.[effect.counter] || 0);
}

// ---------------------------------------------------------------- choices (gathered just before it resolves)

export function gatherB184A(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b184A-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const row = (card, p, sub) => util.cardOption(game, card, p, sub);
  const d = card => definitionFor(game, card);
  const one = (sub, who, rows, prompt, extra = {}) => ask(`${key}:${sub}`, () => ({ ...base, playerId: who.playerId, cancellable: false, kind: 'choose-one', title: name, prompt, options: rows, ...extra }));
  const optional = (sub, who, rows, prompt, noneLabel = 'None', extra = {}) => (rows.length ? one(sub, who, rows, prompt, { allowNone: true, noneLabel, ...extra }) || null : null);
  const many = (sub, who, rows, min, max, prompt) => (rows.length && max > 0 ? [].concat(ask(`${key}:${sub}`, () => ({ ...base, playerId: who.playerId, cancellable: false, private: true, kind: 'choose-many', title: `${name} \u2014 ${who.displayName}`, prompt, options: rows, min: Math.min(min, rows.length), max: Math.min(max, rows.length) }))) : []);
  const confirm = (sub, prompt, yesLabel, noLabel) => !!ask(`${key}:${sub}`, () => ({ ...base, playerId: me.playerId, cancellable: false, private: true, kind: 'confirm', title: name, prompt, yesLabel, noLabel }));
  const set = v => { bindings[req.bind] = v; return true; };
  const X = Math.max(0, Math.floor(Number(bindings.X) || 0));

  if (k === 'b184A-wheel') {
    const players = req.who === 'each' ? apnap(game, me.playerId) : [playerOf(game, bindings[req.playerBind])].filter(p => p && !p.eliminated);
    const picks = {};
    for (const p of players) {
      const rows = (p.deck.hand || []).map(x => row(x, p, 'In hand'));
      picks[p.playerId] = many(p.playerId, p, rows, 0, req.upToX ? X : rows.length, `Discard any number of cards${req.upToX ? ` (up to ${X})` : ''}; you draw that many.`);
    }
    return set(picks);
  }
  if (k === 'b184A-keep') {
    // The cards about to be drawn are the top of the library; nothing else happens between the draw and the choice.
    const cards = [...(me.deck.hand || []), ...(me.deck.remainingLibrary || []).slice(0, req.draw)];
    const rows = cards.map(x => row(x, me, (me.deck.hand || []).includes(x) ? 'In hand' : 'About to be drawn'));
    const n = Math.min(X, rows.length);
    return set(n === rows.length ? rows.map(r => r.id) : many('keep', me, rows, n, n, `You draw ${req.draw} cards. Choose ${n} to keep; the rest are discarded.`));
  }
  if (k === 'b184A-snail') {
    const rows = (me.deck.battlefield || []).filter(x => !x.phasedOut && hasSub(d(x), 'Snail')).map(x => row(x, me, 'Battlefield'));
    return set(rows.length <= 1 ? rows[0]?.id || null : one('snail', me, rows, 'Which Snail gets the +1/+1 counter?'));
  }
  if (k === 'b184A-revive') {
    const cards = [...(me.deck.graveyard || []), ...(me.deck.remainingLibrary || []).slice(0, req.mill)].filter(x => isType(d(x), 'Artifact') && isType(d(x), 'Creature'));
    const ids = [];
    for (let i = 0; i < 100; i++) {
      const used = ids.reduce((n, id) => n + mv(d(cards.find(x => x.instanceId === id))), 0);
      const rows = cards.filter(x => !ids.includes(x.instanceId) && used + mv(d(x)) <= req.total).map(x => row(x, me, `Mana value ${mv(d(x))}${(me.deck.graveyard || []).includes(x) ? '' : ', about to be milled'}`));
      const pick = optional(`pick${i}`, me, rows, `Return artifact creature cards with total mana value ${req.total} or less (${req.total - used} left).`, 'Done');
      if (!pick || !rows.some(r => r.id === pick)) break;
      ids.push(pick);
    }
    return set(ids);
  }
  if (k === 'b184A-explores') {
    // Each explore is decided in turn: a land goes to the hand, a nonland card stays on top or goes to the graveyard.
    const lib = me.deck.remainingLibrary || [], choices = [];
    for (let i = 0, at = 0; i < X; i++) {
      const top = lib[at];
      if (!top || isType(d(top), 'Land')) { choices.push(false); if (top) at++; continue; }
      const toGrave = confirm(`explore${i}`, `Explore ${i + 1} of ${X}: you reveal ${d(top)?.name}. It is not a land, so the creature gets a +1/+1 counter. Put ${d(top)?.name} into your graveyard?`, 'Graveyard', 'Keep on top');
      choices.push(toGrave);
      if (toGrave) at++;
    }
    return set(choices);
  }
  if (k === 'b184A-eivor') {
    const n = Math.max(0, Math.floor(Number(bindings.eventAmount) || 0));
    const cards = (me.deck.remainingLibrary || []).slice(0, n);
    const saga = optional('saga', me, cards.filter(x => hasSub(d(x), 'Saga')).map(x => row(x, me, 'Milled')), 'Put a Saga card from among the milled cards onto the battlefield?');
    const land = optional('land', me, cards.filter(x => isType(d(x), 'Land') && x.instanceId !== saga).map(x => row(x, me, 'Milled')), 'Put a land card from among the milled cards onto the battlefield?');
    return set({ n, ids: [saga, land].filter(Boolean) });
  }
  if (k === 'b184A-look-hand') {
    const p = playerOf(game, bindings[req.playerBind]);
    const rows = p ? (p.deck.hand || []).map(x => row(x, p, `${p.displayName}'s hand`)) : [];
    return set(optional('card', me, rows, `${p?.displayName}'s hand: you may choose a card. They discard it, then draw a card.`, 'Choose nothing', { private: true }));
  }
  if (k === 'b184A-kethek') {
    const self = bindings.sourceId || ctx.source?.instanceId;
    const rows = (me.deck.battlefield || []).filter(x => !x.phasedOut && x.instanceId !== self && isType(d(x), 'Creature')).map(x => row(x, me, `Mana value ${mv(d(x))}`));
    return set(optional('sac', me, rows, 'Sacrifice another creature?', 'Don\u2019t sacrifice'));
  }
  if (k === 'b184A-dalek') {
    const picks = [];
    for (const p of oppsOf(game, me.playerId)) {
      const creatures = (p.deck.battlefield || []).filter(x => !x.phasedOut && isType(d(x), 'Creature'));
      const rows = [...creatures.map(x => row(x, p, 'Sacrifice this creature')), ...(creatures.length ? [] : [{ id: 'nothing', label: 'Sacrifice a creature (you control none)' }]), { id: 'token', label: `${me.displayName} creates a 3/3 Dalek token` }];
      picks.push({ playerId: p.playerId, pick: one(`dalek:${p.playerId}`, p, rows, 'Villainous choice: sacrifice a creature, or the Dalek token is created.') });
    }
    return set(picks);
  }
  if (k === 'b184A-runo') {
    const top = (me.deck.remainingLibrary || [])[0];
    if (!top) return set(false);
    return set(confirm('reveal', `The top card of your library is ${d(top)?.name} (mana value ${mv(d(top))}). Reveal it?`, 'Reveal it', 'Don\u2019t reveal'));
  }
  return false;
}

// ---------------------------------------------------------------- effects

export function applyB184A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const d = card => definitionFor(game, card);
  const chosen = effect.bind ? bindings[effect.bind] : null;
  const push = r => { if (Array.isArray(r)) notes.push(...r); };
  const put = (id, extra = {}) => moveCard(game, id, 'battlefield', { controllerId, onEvent: emit, ...extra });
  const sacrifice = id => { const h = onField(game, id); if (!h) return false; const who = playerOf(game, h.card.controllerId || h.player.playerId), n = nameOf(game, h.card); moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit }); notes.push(`${who?.displayName || 'A player'} sacrifices ${n}.`); return true; };
  const discard = (p, ids) => { if (ids.length) push(run([{ kind: 'discard', scope: 'you', amount: ids.length, cardIds: ids }], null, p.playerId)); };
  const draw = (p, n) => { if (n > 0) push(run([{ kind: 'draw', scope: 'you', amount: n }], null, p.playerId)); };
  const mill = n => { if (n > 0) push(run([{ kind: 'mill', scope: 'you', amount: n }])); };
  const inZone = (p, zone, id) => (p?.deck?.[zone] || []).some(x => x.instanceId === id);

  switch (effect.kind) {
    case 'b184A-wheel': {
      const counts = [];
      for (const [pid, raw] of Object.entries(chosen || {})) {
        const p = playerOf(game, pid);
        if (!p || p.eliminated) continue;
        const ids = [].concat(raw || []).filter(id => inZone(p, 'hand', id));
        discard(p, ids);
        counts.push([p, ids.length]);
      }
      for (const [p, n] of counts) draw(p, n);   // everyone discards first, then everyone draws
      return;
    }
    case 'b184A-keep': {
      draw(me, effect.draw);
      const keep = new Set([].concat(chosen || []));
      discard(me, (me.deck.hand || []).map(x => x.instanceId).filter(id => !keep.has(id)));
      return;
    }
    case 'b184A-sacrifice': {
      const id = bindings[effect.bind];
      if (controls(onField(game, id), controllerId)) sacrifice(id);
      return;
    }
    case 'b184A-host-sacrifice': {
      const host = bindings.eventLast?.attachedTo;
      if (!onField(game, host)) { notes.push('There is no enchanted permanent to sacrifice.'); return; }
      sacrifice(host);
      return;
    }
    case 'b184A-snail': {
      if (!(me.deck.battlefield || []).some(x => !x.phasedOut && hasSub(d(x), 'Snail'))) { push(run([effect.token])); return; }
      if (hasSub(onField(game, chosen) ? d(onField(game, chosen).card) : null, 'Snail')) push(run([{ kind: 'counter', bind: 'snailPick184A', counter: '+1/+1', amount: 1 }], { snailPick184A: chosen }));
      return;
    }
    case 'b184A-revive': {
      mill(effect.mill);
      let total = 0, back = 0;
      for (const id of [].concat(chosen || [])) {
        const card = (me.deck.graveyard || []).find(x => x.instanceId === id);
        if (!card || !isType(d(card), 'Artifact') || !isType(d(card), 'Creature') || total + mv(d(card)) > effect.total) continue;
        total += mv(d(card));
        const moved = put(id); back++;
        notes.push(`${nameOf(game, moved.card)} returns to the battlefield.`);
      }
      if (!back) notes.push('Nothing returns to the battlefield.');
      return;
    }
    case 'b184A-explores': {
      [].concat(chosen || []).forEach((toGrave, i) => push(run([{ kind: 'explore', bind: 'sourceId', choiceBind: `explore184A${i}` }], { [`explore184A${i}`]: !!toGrave })));
      return;
    }
    case 'b184A-eivor': {
      mill(chosen?.n || 0);
      for (const id of chosen?.ids || []) {
        if (!inZone(me, 'graveyard', id)) continue;
        const moved = put(id);
        notes.push(`${nameOf(game, moved.card)} is put onto the battlefield.`);
        // A Saga gets its first lore counter as it enters (ops.js addLore does this for one that was cast).
        if (hasSub(d(moved.card), 'Saga')) {
          moved.card.counters = { ...(moved.card.counters || {}), lore: 1 };
          emit({ type: 'lore-counter', sourceId: moved.card.instanceId, definitionId: moved.card.definitionId, controllerId, from: 0, to: 1 });
        }
      }
      return;
    }
    case 'b184A-look-hand': {
      const p = playerOf(game, bindings[effect.playerBind]);
      if (!p || !chosen || !inZone(p, 'hand', chosen)) { notes.push('No card is chosen.'); return; }
      discard(p, [chosen]);
      draw(p, 1);
      return;
    }
    case 'b184A-copy-artifacts': {
      const originals = (me.deck.battlefield || []).filter(x => !x.phasedOut && isType(d(x), 'Artifact')).map(x => x.instanceId), made = [];
      for (const id of originals) {
        if (!onField(game, id)) continue;
        const before = (bindings.lastCreated || []).length;
        bindings.copy184A = id;
        push(run([{ kind: 'copy-token', bind: 'copy184A' }]));
        made.push(...(bindings.lastCreated || []).slice(before));
      }
      // The haste and the delayed exile that follow take exactly these tokens.
      bindings.lastCreated = made;
      bindings.lastMoved = [];
      if (!made.length) bindings.eventCard = null;
      return;
    }
    case 'b184A-all-copy': {
      const h = onField(game, chosen);
      if (!controls(h, controllerId) || !isType(d(h.card), 'Creature')) { notes.push('The chosen creature is gone, so nothing changes.'); return; }
      const def = copyableDef(game, h.card);
      const typeLine = String(def.typeLine || '').replace(/\bLegendary\s+/i, '');
      let n = 0;
      for (const p of game.players || []) for (const card of p.deck.battlefield || []) {
        if (card === h.card || card.phasedOut || (card.controllerId || p.playerId) !== controllerId || !isType(d(card), 'Creature')) continue;
        if (card.copyDef && card.copyUntilTurn === undefined) card.b181BPriorCopy = card.copyDef;   // a permanent copy comes back at cleanup
        card.copyDef = { ...def, typeLine, definitionId: card.definitionId };
        card.copyUntilTurn = game.turnNumber;
        n++;
      }
      notes.push(`${n} other creature${n === 1 ? '' : 's'} become${n === 1 ? 's' : ''} a copy of ${def.name} until end of turn.`);
      return;
    }
    case 'b184A-attacker-untaps': {
      const p = playerOf(game, bindings.eventPlayer);
      if (!p || p.playerId === controllerId) return;
      push(run([{ kind: 'untap-each', scope: 'you', filter: 'nonland permanent' }], null, p.playerId));
      return;
    }
    case 'b184A-kethek': {
      const h = onField(game, chosen);
      if (!controls(h, controllerId) || chosen === bindings.sourceId) return;
      const limit = mv(d(h.card));
      sacrifice(chosen);
      const lib = me.deck.remainingLibrary || [];
      const at = lib.findIndex(x => isType(d(x), 'Creature') && !/\bLegendary\b/i.test(headOf(d(x))) && mv(d(x)) < limit);
      const seen = lib.slice(0, at < 0 ? lib.length : at), hit = at < 0 ? null : lib[at];
      if (hit) { const moved = put(hit.instanceId); notes.push(`${me.displayName} reveals ${nameOf(game, moved.card)} and puts it onto the battlefield.`); }
      else notes.push('No such creature card is revealed.');
      for (const x of seen) { const i = lib.indexOf(x); if (i >= 0) lib.splice(i, 1); }
      lib.push(...shuffleLibrary({ remainingLibrary: seen }).remainingLibrary);
      return;
    }
    case 'b184A-shellshock': {
      const x = Math.max(0, Math.floor(Number(bindings.X) || 0));
      let hurt = 0;
      for (const [pid, id] of Object.entries(chosen || {})) {
        const h = onField(game, id);
        if (!h || (h.card.controllerId || h.player.playerId) !== pid || !isType(d(h.card), 'Creature') || !x) continue;
        bindings.damageDealt = 0;
        push(run([{ kind: 'damage', bind: 'shock184A', amount: x, sourceName: d(locateCardInGame(game, bindings.sourceId)?.card)?.name || 'Shellshock' }], { shock184A: id }));
        if (bindings.damageDealt > 0) hurt++;
      }
      if (hurt) push(run([{ ...effect.token, amount: hurt }]));
      return;
    }
    case 'b184A-dalek': {
      for (const { playerId, pick } of chosen || []) {
        const p = playerOf(game, playerId);
        if (!p || p.eliminated) continue;
        if (pick === 'token') { push(run([effect.token])); continue; }
        if (controls(onField(game, pick), playerId)) sacrifice(pick);
      }
      return;
    }
    case 'b184A-attacking-copy': {
      const h = onField(game, chosen);
      if (!h) { notes.push('The creature is gone.'); return; }
      const n = ['Kraken', 'Leviathan', 'Octopus', 'Serpent'].some(t => hasSub(d(h.card), t)) ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const before = (bindings.lastCreated || []).length;
        push(run([{ kind: 'copy-token', bind: effect.bind, tapped: true }]));
        for (const id of (bindings.lastCreated || []).slice(before)) { const t = onField(game, id); if (t) enterAttackingB130C(game, controllerId, t.card, bindings); }
      }
      return;
    }
    case 'b184A-runo': {
      const top = (me.deck.remainingLibrary || [])[0];
      if (!chosen || !top) return;
      notes.push(`${me.displayName} reveals ${d(top)?.name}.`);
      if (isType(d(top), 'Creature') && mv(d(top)) >= 6) push(run([{ kind: 'transform', bind: 'sourceId' }]));
      return;
    }
    default:
      return;
  }
}
