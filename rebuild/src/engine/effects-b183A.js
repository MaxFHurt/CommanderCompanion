// Card rules batch 73 (agent A, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line. Choices that depend on the game as
// the spell or ability resolves are custom requirement kinds (b183A-…), gathered just before it resolves.
//  - Repay in Kind: each life total becomes the lowest.        - Door to Nothingness: target player loses the game.
//  - Ajani / Liliana / Kiora: end-step token emblems.          - Kiora +1: prevent damage to and by a permanent.
//  - Sage of Hours: an extra turn for each five counters.      - Behemoth of Vault 0: pay {E} to destroy.
//  - Midnight Tilling: mill, then a card from among them.      - Blood for Bones: two returns.
//  - Ravenous Rotbelly: sacrifice Zombies, opponents too.     - Dark Salvation: tokens, then shrink by their Zombies.
//  - Mana Clash, Attempted Murder: coins and dice.             - Lorthos: tap up to eight and hold them.
//  - Kassandra: fetch the named card.                          - Ezio: pay WUBRG, that player loses.
//  - Yidaro: fourth cycle puts it onto the battlefield.        - Admiral Brass: reanimated Pirate 4/4 with haste.
//  - Stonehorn Dignitary: skip the next combat phase.          - Overwhelming Victory: excess damage pump.
//  - Kamiz: double strike for a lesser attacker.               - Armed and Armored: Equipment to a Dwarf.
//  - Riveteers Charm: sacrifice the greatest mana value.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { shuffleLibrary } from './deck.js';
import { excessB114 } from './effects-b114.js';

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
const oppsOf = (game, id) => alive(game).filter(p => p.playerId !== id);
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB183A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const full = String(sourceName || '').toLowerCase(), short = full.split(',')[0].split(' ')[0];
  const self = name => { const a = String(name || '').toLowerCase(); return a === full || a === full.split(',')[0] || a === short || /^(?:this creature|this artifact|it)$/.test(a); };
  const playerReq = opponent => ({ kind: 'player', bind: 'player0', scope: opponent ? 'opponent' : 'player', label: opponent ? 'Target opponent' : 'Target player' });
  /** A requirement built by the older reader, so scopes and labels stay the engine's own. */
  const older = (t, kind) => { const r = c(t); return ok(r) && r.requirements.length === 1 && r.requirements[0].kind === kind ? r : null; };

  if (/^each player's life total becomes the lowest life total among all players$/i.test(s)) return done([{ kind: 'b183A-life-lowest' }]);

  if (/^target player loses the game$/i.test(s)) {
    const a = older('Target player gains 1 life.', 'player');
    return a ? done([{ kind: 'game-result', win: false, forPlayerBind: a.requirements[0].bind }], a.requirements) : null;
  }

  if ((m = s.match(/^you get an emblem with "(At the beginning of your end step, (create [^"]+?))\.?"$/i))) {
    const inner = c(`${m[2].charAt(0).toUpperCase()}${m[2].slice(1)}.`);
    return ok(inner) && !inner.requirements.length && inner.effects.every(e => e.kind === 'create-token' || e.kind === 'set-x') && inner.effects.some(e => e.kind === 'create-token')
      ? done([{ kind: 'emblem', text: `${m[1]}.` }]) : null;
  }

  if (/^until your next turn, prevent all damage that would be dealt to and dealt by target permanent an opponent controls$/i.test(s))
    return done([{ kind: 'b183A-mute', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target permanent an opponent controls', label: 'target permanent an opponent controls' }]);

  if (/^for each five counters removed (?:this way|as a cost), take an extra turn after this one$/i.test(s)) return done([{ kind: 'b183A-extra-turns', per: 5 }]);

  if (/^(?:you may )?pay an amount of \{E\} equal to target nonland permanent's mana value\. when you do, destroy that permanent$/i.test(s))
    return done([{ kind: 'b183A-pay-energy-destroy', bind: 'target0', mayBind: 'may183A' }], [
      { kind: 'target', bind: 'target0', scope: 'target nonland permanent', label: 'target nonland permanent' },
      { kind: 'yes-no', bind: 'may183A', label: 'Pay {E} equal to its mana value to destroy it?' }]);

  if ((m = s.match(/^mill (two|three|four|five|six|seven) cards, then you may (?:return|put) an? (permanent|creature|land|artifact|enchantment) card from among (?:them|the milled cards) (?:to|into) your hand$/i))) {
    const a = c(`Mill ${m[1]} cards. You may put a ${m[2].toLowerCase()} card from among them into your hand.`);
    return ok(a) && a.effects[0].kind === 'dig' && a.effects[0].rest?.mill ? a : null;
  }

  if (/^(?:as an additional cost to cast this spell, sacrifice a creature\. )?return a creature card from your graveyard to the battlefield, then return another creature card from your graveyard to your hand$/i.test(s))
    return done([{ kind: 'b183A-bones', bind: 'bones183A' }], [{ kind: 'b183A-bones', bind: 'bones183A', label: 'return' }]);

  if (/^(?:you may )?sacrifice up to three zombies\. when you sacrifice one or more zombies this way, each opponent sacrifices that many creatures of their choice$/i.test(s))
    return done([{ kind: 'b183A-rotbelly', bind: 'rot183A' }], [{ kind: 'b183A-rotbelly', bind: 'rot183A', label: 'sacrifice' }]);

  if (/^target player creates X 2\/2 black zombie creature tokens, then up to one target creature gets -1\/-1 until end of turn for each zombie that player controls$/i.test(s)) {
    const t = c('Create X 2/2 black Zombie creature tokens.');
    if (!ok(t) || t.effects.length !== 1 || t.effects[0].kind !== 'create-token' || t.effects[0].amount !== 'X') return null;
    return done([{ ...t.effects[0], forPlayerBind: 'player0' }, { kind: 'b183A-shrink', bind: 'target0', playerBind: 'player0' }], [
      ...(t.requirements.some(q => q.kind === 'number') ? t.requirements : []), playerReq(false),
      { kind: 'target', bind: 'target0', scope: 'target creature', label: 'up to one target creature', optional: true }]);
  }

  if ((m = s.match(/^you and target opponent each flip a coin\. (.+?) deals 1 damage to each player whose coin comes up tails\. repeat this process until both players' coins come up heads on the same flip$/i)) && self(m[1]))
    return done([{ kind: 'b183A-mana-clash', bind: 'player0', sourceName }], [playerReq(true)]);

  if (/^choose target creature\. roll X six-sided dice\. for each even result, put two -1\/-1 counters on that creature\. for each odd result, create a 1\/2 blue bird creature token with flying named storm crow$/i.test(s)) {
    const t = older('Put a -1/-1 counter on target creature.', 'target'), crow = c('Create a 1/2 blue Bird creature token with flying named Storm Crow.');
    if (!t || !ok(crow) || crow.effects.length !== 1 || crow.effects[0].kind !== 'create-token') return null;
    return done([{ kind: 'b183A-murder', bind: t.requirements[0].bind, token: crow.effects[0] }], t.requirements);
  }

  if (/^(?:you may )?pay \{8\}\. if you do, tap up to eight target permanents\. those permanents don't untap during their controllers' next untap steps$/i.test(s))
    return done([{ kind: 'may-pay', cost: '{8}', lifeCost: 0, skip: 1 }, { kind: 'b183A-tap-lock', bind: 'multi0' }],
      [{ kind: 'multi-target', bind: 'multi0', scope: 'target permanents', min: 0, max: 8, label: 'Choose up to 8 permanents' }]);

  if ((m = s.match(/^search your graveyard, hand, and library for a card named ([^,]+?), put it onto the battlefield, then shuffle$/i)))
    return done([{ kind: 'b183A-fetch-named', name: m[1] }]);

  if (/^(?:you may )?pay \{W\}\{U\}\{B\}\{R\}\{G\} if that player has 10 or less life\. when you do, that player loses the game$/i.test(s))
    return done([{ kind: 'may-pay', cost: '{W}{U}{B}{R}{G}', lifeCost: 0, skip: 1, b183AifLife: 10 }, { kind: 'game-result', win: false, forPlayerBind: 'eventPlayer' }]);

  if ((m = s.match(/^shuffle it into your library from your graveyard\. if you've cycled a card named (.+?) four or more times this game, put it onto the battlefield from your graveyard instead$/i))
    && m[1].toLowerCase() === full)
    return done([{ kind: 'b183A-yidaro', name: sourceName }]);

  if (/^(?:you may )?return target pirate creature card from your graveyard to the battlefield with a finality counter on it\. it has base power and toughness 4\/4\. it gains haste until end of turn$/i.test(s)) {
    const a = c('Return target Pirate creature card from your graveyard to the battlefield with a finality counter on it.');
    if (!ok(a) || a.requirements.length !== 1 || a.requirements[0].kind !== 'graveyard-target') return null;
    const bind = a.requirements[0].bind;
    return done([{ kind: 'b183A-brass', bind, inner: a.effects }], [{ ...a.requirements[0], optional: true }]);
  }

  if (/^target opponent skips their next combat phase$/i.test(s)) {
    const a = older('Target opponent loses 1 life.', 'player');
    return a ? done([{ kind: 'b183A-skip-combat', bind: a.requirements[0].bind }], a.requirements) : null;
  }

  if ((m = s.match(/^(.+?) deals (\d+) damage to target creature\. each creature you control gains trample and gets \+X\/\+0 until end of turn, where X is the amount of excess damage dealt this way$/i)) && self(m[1])) {
    const a = older(`${sourceName} deals ${m[2]} damage to target creature.`, 'target');
    return a && a.effects.length === 1 && a.effects[0].kind === 'damage' ? done([a.effects[0], { kind: 'b183A-excess-pump' }], a.requirements) : null;
  }

  if (/^target attacking creature can't be blocked this turn\. it connives\. then choose another attacking creature with lesser power\. that creature gains double strike until end of turn$/i.test(s)) {
    const a = c("Target attacking creature can't be blocked this turn. It connives.");
    if (!ok(a)) return null;
    const t = a.requirements.find(q => q.kind === 'target'), d = a.requirements.find(q => q.kind === 'discard-cards');
    if (!t || !d || a.requirements.length !== 2 || !/attacking/.test(t.scope)) return null;
    return done([...a.effects, { kind: 'b183A-double-strike', bind: 'lesser183A', targetBind: t.bind }],
      [...a.requirements, { kind: 'b183A-lesser', bind: 'lesser183A', targetBind: t.bind, discardBind: d.bind, label: 'double strike' }]);
  }

  if (/^vehicles you control become artifact creatures until end of turn\. choose a dwarf you control\. attach any number of equipment you control to it$/i.test(s)) {
    const a = c('Vehicles you control become artifact creatures until end of turn.');
    return ok(a) && !a.requirements.length ? done([...a.effects, { kind: 'b183A-arm', bind: 'arm183A' }], [{ kind: 'b183A-arm', bind: 'arm183A', label: 'arm' }]) : null;
  }

  if (/^target opponent sacrifices a creature or planeswalker they control with the greatest mana value among creatures and planeswalkers they control$/i.test(s))
    return done([{ kind: 'b183A-greatest', playerBind: 'player0', bind: 'great183A' }], [playerReq(true), { kind: 'b183A-greatest', bind: 'great183A', playerBind: 'player0', label: 'sacrifice' }]);

  return null;
}

// ---------------------------------------------------------------- choices (gathered just before it resolves)

export function gatherB183A(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b183A-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const row = (c, q, sub) => util.cardOption(game, c, q, sub);
  const one = (sub, rows, prompt, who = null) => ask(`${key}:${sub}`, () => ({ ...base, ...(who ? { playerId: who } : {}), cancellable: false, kind: 'choose-one', title: name, prompt, options: rows }));
  const many = (sub, rows, min, max, prompt, who = null) => (rows.length && max > 0 ? [].concat(ask(`${key}:${sub}`, () => ({ ...base, ...(who ? { playerId: who } : {}), cancellable: false, kind: 'choose-many', title: name, prompt, options: rows, min: Math.min(min, rows.length), max: Math.min(max, rows.length) }))) : []);
  const set = v => { bindings[req.bind] = v; return true; };
  const d = c => definitionFor(game, c);

  if (k === 'b183A-bones') {
    const rows = (me.deck.graveyard || []).filter(c => isType(d(c), 'Creature')).map(c => row(c, me, 'Your graveyard'));
    const first = rows.length <= 1 ? rows[0]?.id || null : one('field', rows, 'Which creature card returns to the battlefield?');
    const left = rows.filter(r => r.id !== first);
    const second = left.length <= 1 ? left[0]?.id || null : one('hand', left, 'Which other creature card returns to your hand?');
    return set({ field: first, hand: second });
  }
  if (k === 'b183A-rotbelly') {
    const mine = (me.deck.battlefield || []).filter(c => hasSub(d(c), 'Zombie')).map(c => row(c, me, 'Battlefield'));
    const sacs = many('mine', mine, 0, 3, 'Sacrifice up to three Zombies.');
    const theirs = {};
    for (const p of sacs.length ? oppsOf(game, me.playerId) : []) {
      const rows = (p.deck.battlefield || []).filter(c => isType(d(c), 'Creature')).map(c => row(c, p, 'Battlefield'));
      const n = Math.min(sacs.length, rows.length);
      theirs[p.playerId] = n === rows.length ? rows.map(r => r.id) : many(p.playerId, rows, n, n, `${p.displayName}: choose ${n} creature${n === 1 ? '' : 's'} to sacrifice.`, p.playerId);
    }
    return set({ mine: sacs, theirs });
  }
  if (k === 'b183A-lesser') {
    const hit = onField(game, bindings[req.targetBind]);
    if (!hit) return set(null);
    // It connives first: a discarded nonland card gives it a +1/+1 counter before "lesser power" is judged.
    const thrown = [].concat(bindings[req.discardBind] || []).map(id => locateCardInGame(game, id?.instanceId || id)?.card).filter(Boolean);
    const power = effectivePower(hit.card, d(hit.card), game) + (thrown.some(c => !isType(d(c), 'Land')) ? 1 : 0);
    const ids = (game.combatState?.attackers || []).map(a => a.instanceId).filter(id => id !== hit.card.instanceId);
    const rows = ids.map(id => onField(game, id)).filter(h => h && effectivePower(h.card, d(h.card), game) < power).map(h => row(h.card, h.player, 'Attacking'));
    return set(rows.length <= 1 ? rows[0]?.id || null : one('lesser', rows, 'Which other attacking creature with lesser power gains double strike?'));
  }
  if (k === 'b183A-arm') {
    const dwarves = (me.deck.battlefield || []).filter(c => hasSub(d(c), 'Dwarf') && (isType(d(c), 'Creature') || /\bVehicle\b/.test(subOf(d(c))))).map(c => row(c, me, 'Battlefield'));
    if (!dwarves.length) return set(null);
    const dwarf = dwarves.length === 1 ? dwarves[0].id : one('dwarf', dwarves, 'Choose a Dwarf you control.');
    const gear = (me.deck.battlefield || []).filter(c => /\bEquipment\b/.test(subOf(d(c))) && c.instanceId !== dwarf && c.attachedTo !== dwarf).map(c => row(c, me, 'Battlefield'));
    return set({ dwarf, gear: many('gear', gear, 0, gear.length, 'Attach any number of Equipment to it.') });
  }
  if (k === 'b183A-greatest') {
    const p = playerOf(game, bindings[req.playerBind]);
    const pool = p ? (p.deck.battlefield || []).filter(c => isType(d(c), 'Creature') || isType(d(c), 'Planeswalker')) : [];
    const top = Math.max(0, ...pool.map(c => mv(d(c))));
    const rows = pool.filter(c => mv(d(c)) === top).map(c => row(c, p, 'Battlefield'));
    return set(rows.length <= 1 ? rows[0]?.id || null : one('great', rows, `${p.displayName}: choose which to sacrifice.`, p.playerId));
  }
  return false;
}

// ---------------------------------------------------------------- effects

export function applyB183A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const d = c => definitionFor(game, c);
  const sac = id => { const h = onField(game, id); if (!h) return false; const who = playerOf(game, h.card.controllerId || h.player.playerId), n = nameOf(game, h.card); moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit }); notes.push(`${who?.displayName || 'A player'} sacrifices ${n}.`); return true; };
  const pushNotes = r => { if (Array.isArray(r)) notes.push(...r); };

  switch (effect.kind) {
    case 'b183A-life-lowest': {
      const low = Math.min(...alive(game).map(p => Number(p.life || 0)));
      for (const p of alive(game)) {
        const loss = Number(p.life || 0) - low;
        if (loss > 0 && !p.lifeLocked) { p.life = low; emit({ type: 'life-lost', playerId: p.playerId, amount: loss, sourceId: bindings.sourceId || null, controllerId }); }
      }
      notes.push(`Each player's life total becomes ${low}.`);
      return;
    }
    case 'b183A-mute': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) { notes.push('The permanent is no longer there.'); return; }
      const id = h.card.instanceId, expires = `turn-start:${controllerId}`;
      game.damagePrevention = [...(game.damagePrevention || []), { targetId: id, amount: 999999, expires }, { anyTarget: true, sourceId: id, amount: 999999, expires }];
      notes.push(`All damage to and by ${nameOf(game, h.card)} is prevented until your next turn.`);
      return;
    }
    case 'b183A-extra-turns': {
      const n = Math.floor(Number(bindings.costCount || 0) / effect.per);
      game.extraTurnQueue = game.extraTurnQueue || [];
      for (let i = 0; i < n; i++) game.extraTurnQueue.push(controllerId);
      notes.push(`${me.displayName} gets ${n} extra turn${n === 1 ? '' : 's'}.`);
      return;
    }
    case 'b183A-pay-energy-destroy': {
      const h = onField(game, bindings[effect.bind]);
      if (!h || !bindings[effect.mayBind]) { notes.push('Nothing was paid.'); return; }
      const cost = mv(d(h.card)), have = Number(me.counters?.energy || 0);
      if (have < cost) { notes.push(`Not enough {E} (${cost} needed): nothing was paid.`); return; }
      if (cost) { me.counters.energy = have - cost; }
      notes.push(`${me.displayName} pays ${cost} energy.`);
      pushNotes(run([{ kind: 'destroy', bind: 'hit183A' }], { hit183A: h.card.instanceId }));
      return;
    }
    case 'b183A-bones': {
      const pick = bindings[effect.bind] || {};
      const inGy = id => { const h = id && locateCardInGame(game, id); return h && h.zone === 'graveyard' && h.player.playerId === controllerId ? h : null; };
      const back = inGy(pick.hand);
      if (inGy(pick.field)) { notes.push(`${nameOf(game, inGy(pick.field).card)} returns to the battlefield.`); moveCard(game, pick.field, 'battlefield', { controllerId, onEvent: emit }); }
      if (back && pick.hand !== pick.field) { notes.push(`${nameOf(game, back.card)} returns to your hand.`); moveCard(game, pick.hand, 'hand', { onEvent: emit }); }
      return;
    }
    case 'b183A-rotbelly': {
      const pick = bindings[effect.bind] || {};
      let n = 0;
      for (const id of pick.mine || []) if (sac(id)) n++;
      if (!n) { notes.push('No Zombie was sacrificed.'); return; }
      for (const p of oppsOf(game, controllerId)) for (const id of (pick.theirs?.[p.playerId] || []).slice(0, n)) sac(id);
      return;
    }
    case 'b183A-shrink': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) { notes.push('No creature was chosen.'); return; }
      const who = playerOf(game, bindings[effect.playerBind]);
      const n = (who?.deck?.battlefield || []).filter(c => hasSub(d(c), 'Zombie')).length;
      if (n) h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'pt', power: -n, toughness: -n, expires: 'cleanup' }];
      notes.push(`${nameOf(game, h.card)} gets -${n}/-${n} until end of turn.`);
      return;
    }
    case 'b183A-mana-clash': {
      const foe = playerOf(game, bindings[effect.bind]);
      if (!foe) return;
      for (let round = 0; round < 200; round++) {
        const flips = [me, foe].map(p => ({ p, heads: Math.random() < 0.5 }));
        notes.push(flips.map(f => `${f.p.displayName} flips ${f.heads ? 'heads' : 'tails'}`).join(', ') + '.');
        if (flips.every(f => f.heads)) return;
        for (const f of flips) if (!f.heads && !f.p.eliminated) pushNotes(run([{ kind: 'damage', amount: 1, bind: 'flip183A', sourceName: effect.sourceName }], { flip183A: f.p.playerId }));
        if ([me, foe].some(p => Number(p.life || 0) <= 0)) return;   // someone has lost: the flips end there
      }
      return;
    }
    case 'b183A-murder': {
      let even = 0, odd = 0;
      const rolls = [];
      for (let i = 0; i < Math.max(0, Number(bindings.X || 0)); i++) {
        const r = 1 + Math.floor(Math.random() * 6);
        rolls.push(r); if (r % 2) odd++; else even++;
        emit({ type: 'die-rolled', playerId: controllerId, controllerId, result: r, amount: r, sides: 6 });
      }
      notes.push(`${me.displayName} rolls ${rolls.length ? rolls.join(', ') : 'no dice'}.`);
      if (even && onField(game, bindings[effect.bind])) pushNotes(run([{ kind: 'counter', bind: effect.bind, counter: '-1/-1', amount: 2 * even }]));
      if (odd) pushNotes(run([{ ...effect.token, amount: odd }]));
      return;
    }
    case 'b183A-tap-lock': {
      let n = 0;
      for (const id of [].concat(bindings[effect.bind] || [])) {
        const h = onField(game, id?.instanceId || id);
        if (!h) continue;
        h.card.tapped = true; n++;
        h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'skip-next-untap' }];
      }
      notes.push(`${n} permanent${n === 1 ? '' : 's'} tapped; ${n === 1 ? 'it doesn’t' : 'they don’t'} untap next untap step.`);
      return;
    }
    case 'b183A-fetch-named': {
      const want = effect.name.toLowerCase();
      const found = [me.deck.graveyard, me.deck.hand, me.deck.remainingLibrary].flatMap(z => z || []).find(c => String(d(c)?.name || '').toLowerCase() === want);
      if (found) { moveCard(game, found.instanceId, 'battlefield', { controllerId, onEvent: emit }); notes.push(`${effect.name} is put onto the battlefield.`); }
      else notes.push(`No card named ${effect.name} is in your graveyard, hand or library.`);
      shuffleLibrary(me.deck);
      emit({ type: 'library-shuffled', playerId: controllerId, controllerId });
      return;
    }
    case 'b183A-yidaro': {
      const h = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
      if (!h || h.zone !== 'graveyard') { notes.push('It is no longer in your graveyard.'); return; }
      const times = Number(playerOf(game, h.player.playerId)?.cycledB183A?.[String(effect.name).toLowerCase()] || 0);
      if (times >= 4) { moveCard(game, bindings.sourceId, 'battlefield', { controllerId, onEvent: emit }); notes.push(`${effect.name} was cycled ${times} times: it enters the battlefield.`); return; }
      moveCard(game, bindings.sourceId, 'library', { onEvent: emit });
      shuffleLibrary(h.player.deck);
      emit({ type: 'library-shuffled', playerId: h.player.playerId, controllerId: h.player.playerId });
      notes.push(`${effect.name} is shuffled into your library (cycled ${times} time${times === 1 ? '' : 's'}).`);
      return;
    }
    case 'b183A-brass': {
      const t = bindings[effect.bind] && locateCardInGame(game, bindings[effect.bind]);
      if (!t || t.zone !== 'graveyard') { notes.push('No Pirate card returns.'); return; }
      pushNotes(run(effect.inner));
      const h = onField(game, bindings[effect.bind]);
      if (!h) return;
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'animate', power: 4, toughness: 4, addTypes: [], subtypes: [], keywords: [], colors: null }, { kind: 'keyword', keyword: 'haste', enabled: true, expires: 'cleanup' }];
      return;
    }
    case 'b183A-skip-combat': {
      const p = playerOf(game, bindings[effect.bind]);
      if (!p) { notes.push('No player was chosen.'); return; }
      p.skipNextCombatB183A = true;
      notes.push(`${p.displayName} skips their next combat phase.`);
      return;
    }
    case 'b183A-excess-pump': {
      const x = excessB114(game, bindings);
      for (const c of me.deck.battlefield || []) {
        if (!isType(d(c), 'Creature')) continue;
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'keyword', keyword: 'trample', enabled: true, expires: 'cleanup' }, ...(x ? [{ kind: 'pt', power: x, toughness: 0, expires: 'cleanup' }] : [])];
      }
      notes.push(`Creatures you control gain trample and get +${x}/+0 until end of turn.`);
      return;
    }
    case 'b183A-double-strike': {
      const h = onField(game, bindings[effect.bind]), first = onField(game, bindings[effect.targetBind]);
      if (!h || !first || effectivePower(h.card, d(h.card), game) >= effectivePower(first.card, d(first.card), game)) { notes.push('No attacking creature with lesser power was chosen.'); return; }
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'keyword', keyword: 'double strike', enabled: true, expires: 'cleanup' }];
      notes.push(`${nameOf(game, h.card)} gains double strike until end of turn.`);
      return;
    }
    case 'b183A-arm': {
      const pick = bindings[effect.bind];
      if (!pick?.dwarf || !onField(game, pick.dwarf)) { notes.push('No Dwarf was chosen.'); return; }
      for (const id of pick.gear || []) if (onField(game, id)) pushNotes(run([{ kind: 'attach', equipmentId: id, creatureId: pick.dwarf }]));
      return;
    }
    case 'b183A-greatest': {
      if (!sac(bindings[effect.bind])) notes.push('There is nothing to sacrifice.');
      return;
    }
    default: notes.push('Unknown effect.');
  }
}
