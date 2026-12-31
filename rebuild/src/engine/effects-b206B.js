// Phase 14 batch 96, agent B (card rules long tail). Whole-text readers and small hooks for single popular cards:
//  Intimidation Bolt, Dazzling Reflection, Waxing Moon, Renegade Bull, Mister Fantastic, Silumgar's Scorn,
//  Piercing Exhale, Price of Loyalty, Marut, Mythos of Illuna, Tunnel Vision, Bebop & Rocksteady,
//  Tempt with Immortality, Mirkwood Trapper, Curse of Chaos.
// A wording that is not read exactly returns null and stays by hand.
import { definitionFor, locateCardInGame, moveCard, preventDamage } from './effects.js';
import { effectivePower } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]*\n[ \t]*/g, ' ').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const isCreatureCard = d => /\bCreature\b/.test(head(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const target = (scope, label = scope, extra = {}) => ({ kind: 'target', bind: 'target0', scope, label, ...extra });

/** Whole-text reader: returns a compiled result or null. */
export function wholeB206B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const l = s.toLowerCase();
  const self = String(sourceName).toLowerCase();
  const is = (...lines) => lines.some(x => l === x.toLowerCase().replace(/SELF/gi, self) || l === x.toLowerCase());
  let m;

  // Intimidation Bolt
  if ((m = s.match(/^(.+? deals \d+ damage to target creature)\. Other creatures can't attack this turn$/i))) {
    const r = c(`${m[1]}.`);
    const bind = r?.requirements?.[0]?.bind;
    return ok(r) && r.requirements.length === 1 && bind ? done([...r.effects, { kind: 'b206B-others-cant-attack', bind }], r.requirements) : null;
  }
  // Dazzling Reflection
  if (is("You gain life equal to target creature's power. The next time that creature would deal damage this turn, prevent that damage"))
    return done([{ kind: 'b206B-reflect', bind: 'target0' }], [target('target creature', 'target creature')]);
  // Waxing Moon
  if (is('Transform up to one target Werewolf you control. Creatures you control gain trample until end of turn')) {
    const r = c('Creatures you control gain trample until end of turn.');
    return ok(r) && !r.requirements.length ? done([{ kind: 'transform', bind: 'target0' }, ...r.effects],
      [target('target Werewolf creature you control', 'up to one target Werewolf you control', { optional: true })]) : null;
  }
  // Renegade Bull: "exile up to one target instant or sorcery card from your graveyard and copy it. You may cast the copy …"
  if (is('exile up to one target instant or sorcery card from your graveyard and copy it. You may cast the copy without paying its mana cost')) {
    const r = c('Exile target instant or sorcery card from your graveyard. For each card exiled this way, copy it, and you may cast the copy without paying its mana cost.');
    if (!ok(r) || !(r.requirements || []).some(q => q.kind === 'graveyard-target')) return null;
    return done(r.effects, r.requirements.map(q => (q.kind === 'graveyard-target' ? { ...q, optional: true } : q)));
  }
  // Mister Fantastic: a triggered ability only, copied twice.
  if (is('Copy target triggered ability you control twice. You may choose new targets for the copies'))
    return done([{ kind: 'copy-stack', bind: 'stack0', retarget: true, times: 2 }],
      [{ kind: 'stack-target', bind: 'stack0', scope: 'ability', abilityKind: 'trigger', label: 'target triggered ability you control', yours: true }]);
  // Silumgar's Scorn (ops.js asks no payment once a Dragon was revealed or controlled as it was cast)
  if (is('Counter target spell unless its controller pays {1}. If you revealed a Dragon card or controlled a Dragon as you cast this spell, counter that spell instead')) {
    const r = c('Counter target spell unless its controller pays {1}.');
    return ok(r) && r.effects[0]?.kind === 'unless-pays' ? done(r.effects.map((e, i) => (i ? e : { ...e, b206BDragon: true })), r.requirements) : null;
  }
  // Piercing Exhale
  if ((m = s.match(/^(Target creature you control deals damage equal to its power to target creature or planeswalker)\. If a Dragon was beheld, surveil (\d+)$/i))) {
    const a = c(`${m[1]}.`), b = c(`Surveil ${m[2]}.`);
    return ok(a) && ok(b) ? done([...a.effects, { kind: 'b206B-if-beheld', skip: b.effects.length }, ...b.effects], [...a.requirements, ...b.requirements]) : null;
  }
  // Price of Loyalty
  if ((m = s.match(/^(Gain control of target creature until end of turn\. Untap that creature\. It gains haste until end of turn)\. If mana from a Treasure was spent to cast this spell, that creature gets \+(\d+)\/\+(\d+) until end of turn$/i))) {
    const r = c(`${m[1]}.`);
    const bind = r?.requirements?.[0]?.bind;
    return ok(r) && r.requirements.length === 1 && bind
      ? done([...r.effects, { kind: 'b206B-if-treasure', skip: 1 }, { kind: 'pump', bind, power: Number(m[2]), toughness: Number(m[3]), expires: 'cleanup' }], r.requirements) : null;
  }
  // Marut
  if (is('if mana from a Treasure was spent to cast it, create a Treasure token for each mana from a Treasure spent to cast it'))
    return done([{ kind: 'b206B-treasure-back' }]);
  // Mythos of Illuna
  if ((m = s.match(/^Create a token that's a copy of target permanent\. If \{R\}\{G\} was spent to cast this spell, instead create a token that's a copy of that permanent, except the token has "([^"]+)"$/i))) {
    const extra = m[1];
    return done([{ kind: 'b206B-mythos', bind: 'target0', extraText: extra }], [target('target permanent', 'target permanent')]);
  }
  // Tunnel Vision
  if (is("Choose a card name. Target player reveals cards from the top of their library until a card with that name is revealed. If it is, that player puts the rest of the revealed cards into their graveyard and puts the card with the chosen name on top of their library. Otherwise, the player shuffles"))
    return done([{ kind: 'b206B-tunnel', bind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }]);
  // Bebop & Rocksteady
  if (is('sacrifice a permanent unless you discard a card')) return done([{ kind: 'b206B-sac-or-discard' }]);
  // Tempt with Immortality
  if (/^(?:Tempting offer \u2014 )?Return a creature card from your graveyard to the battlefield\. Each opponent may return a creature card from their graveyard to the battlefield\. For each opponent who does, return a creature card from your graveyard to the battlefield$/i.test(s))
    return done([{ kind: 'b206B-tempt' }]);
  // Mirkwood Trapper
  if (/^(?:if they aren't attacking you, )?that player chooses an attacking creature\. It gets \+2\/\+0 until end of turn$/i.test(s))
    return done([{ kind: 'b206B-trapper', power: 2, toughness: 0, notMe: /^if they aren't attacking you, /i.test(s) }]);
  // Curse of Chaos
  if (is('that attacking player may discard a card. If the player does, they draw a card')) return done([{ kind: 'b206B-chaos' }]);
  return null;
}

/** ops.js: what a resolving spell knows about how it was cast. */
export function castInfoB206B(top, bindings) {
  if (top.kind !== 'spell') return;
  bindings.treasureManaB206B = top.isCopy ? 0 : Number(top.treasureManaB206B || 0);
  if (!top.isCopy && top.castStateB188C?.dragon) bindings.dragonB206B = true;
  // Piercing Exhale: no surveil cards to arrange when no Dragon was beheld.
  if ((top.effects || []).some(e => e.kind === 'b206B-if-beheld') && !beheldB206B(bindings)) top.resolveReqs = (top.resolveReqs || []).filter(r => r.kind !== 'surveil');
}
export const beheldB206B = bindings => !!(bindings?.revealedDragonB198B || bindings?.dragonB206B);

// ---- choices made as the spell or ability resolves (ops.js) ----
export function gatherB206B(game, top, player, bindings, ask) {
  const effects = top.effects || [];
  if (!effects.some(e => String(e.kind || '').startsWith('b206B-'))) return;
  const me = player.playerId;
  const d = c => definitionFor(game, c);
  const row = (c, label) => ({ id: c.instanceId, label: label || nameOf(game, c), sub: d(c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId });
  const one = (pid, key, prompt, options, extra = {}) => ask(key, () => ({ playerId: pid, cancellable: false, kind: 'choose-one', source: top.label, title: top.label || 'Effect', prompt, options, ...extra }));
  for (const e of effects) {
    if (e.kind === 'b206B-tunnel') bindings.b206Bname = String(ask('b206B-name', () => ({ playerId: me, cancellable: false, kind: 'text', source: top.label, title: top.label || 'Effect', prompt: 'Choose a card name.' })) || '').trim();
    if (e.kind === 'b206B-sac-or-discard') {
      const p = playerOf(game, me);
      const options = [...(p.deck.hand || []).map(c => ({ ...row(c, `Discard ${nameOf(game, c)}`), id: `d:${c.instanceId}` })),
        ...(p.deck.battlefield || []).filter(c => (c.controllerId || me) === me && !c.phasedOut).map(c => ({ ...row(c, `Sacrifice ${nameOf(game, c)}`), id: `s:${c.instanceId}` }))];
      bindings.b206Bchoice = options.length ? one(me, 'b206B-sac', 'Discard a card, or sacrifice a permanent.', options, { private: true }) : null;
    }
    if (e.kind === 'b206B-trapper') {
      const chooser = bindings.eventPlayer;
      const rows = (game.combatState?.attackers || []).map(a => onField(game, a.instanceId)).filter(Boolean).map(h => row(h.card));
      const atMe = (game.combatState?.attackers || []).some(a => a.defenderId === me);
      bindings.b206Bpick = playerOf(game, chooser) && rows.length && !(e.notMe && atMe) ? one(chooser, 'b206B-trap', `Choose an attacking creature: it gets +${e.power}/+${e.toughness} until end of turn.`, rows) : null;
    }
    if (e.kind === 'b206B-chaos') {
      const p = playerOf(game, bindings.eventPlayer);
      bindings.b206Bdiscard = p && !p.eliminated && (p.deck.hand || []).length
        ? one(p.playerId, 'b206B-chaos', 'You may discard a card. If you do, draw a card.', [{ id: 'none', label: 'Don\u2019t discard' }, ...p.deck.hand.map(c => row(c))], { private: true }) : 'none';
    }
    if (e.kind === 'b206B-tempt') {
      const creatures = p => (p.deck.graveyard || []).filter(c => isCreatureCard(d(c)));
      const mine = creatures(playerOf(game, me)), picks = [];
      const pickMine = key => {
        const rows = mine.filter(c => !picks.includes(c.instanceId));
        if (rows.length) picks.push(rows.length === 1 ? rows[0].instanceId : one(me, key, 'Return a creature card from your graveyard to the battlefield.', rows.map(c => row(c))));
      };
      pickMine('b206B-mine0');
      const theirs = [];
      let takers = 0;
      const order = living(game), at = order.findIndex(p => p.playerId === me);
      for (const q of [...order.slice(at + 1), ...order.slice(0, Math.max(0, at))]) {
        if (q.playerId === me) continue;
        const rows = creatures(q);
        if (!rows.length) continue;
        const id = one(q.playerId, `b206B-offer:${q.playerId}`, 'Tempting offer: you may return a creature card from your graveyard to the battlefield.', [{ id: 'none', label: 'Decline' }, ...rows.map(c => row(c))]);
        if (id && id !== 'none') { theirs.push({ id, playerId: q.playerId }); takers++; }
      }
      for (let n = 0; n < takers; n++) pickMine(`b206B-mine${n + 1}`);
      bindings.b206Btempt = [...picks.map(id => ({ id, playerId: me })), ...theirs];
    }
  }
}

// ---- resolution ----
export function applyB206B(game, controllerId, effect, bindings, notes, run, emit) {
  const you = playerOf(game, controllerId);
  switch (effect.kind) {
    case 'b206B-others-cant-attack': {
      // Also creatures that enter later this turn (rules.js asks otherCantAttackB206B).
      (game.noAttackB206B = (game.noAttackB206B || []).filter(x => x.turn === game.turnNumber)).push({ turn: game.turnNumber, except: bindings[effect.bind] || null });
      notes.push('Other creatures can\u2019t attack this turn.');
      return;
    }
    case 'b206B-reflect': {
      const h = onField(game, bindings[effect.bind]);
      if (!h) { notes.push('The creature is no longer on the battlefield.'); return; }
      const power = Math.max(0, Number(effectivePower(h.card, definitionFor(game, h.card), game)) || 0);
      if (power) run([{ kind: 'life', scope: 'you', amount: power, deltaSign: 1 }]);
      game.damagePrevention = game.damagePrevention || [];
      game.damagePrevention.push({ anyTarget: true, sourceId: h.card.instanceId, amount: 99999, oneShot: true, expires: 'cleanup' });
      notes.push(`The next damage ${nameOf(game, h.card)} would deal this turn is prevented.`);
      return;
    }
    case 'b206B-if-beheld':
      if (!beheldB206B(bindings)) bindings.skipEffects = Number(effect.skip || 0);
      return;
    case 'b206B-if-treasure':
      if (!(Number(bindings.treasureManaB206B || 0) > 0)) bindings.skipEffects = Number(effect.skip || 0);
      return;
    case 'b206B-treasure-back': {
      const h = onField(game, bindings.sourceId);
      const gone = game.treasureGoneB206B?.[bindings.sourceId];
      const n = Number(h ? h.card.treasureManaB206B || 0 : gone?.turn === game.turnNumber ? gone.n : 0);
      if (!n) { notes.push('No mana from a Treasure was spent to cast it.'); return; }
      run([{ kind: 'create-token', amount: n, name: 'Treasure', typeLine: 'Token Artifact \u2014 Treasure', oracleText: '{T}, Sacrifice this artifact: Add one mana of any color.' }]);
      return;
    }
    case 'b206B-mythos': {
      const spent = bindings.colorsSpentB190C || [];
      const rg = spent.includes('R') && spent.includes('G');
      run([{ kind: 'copy-token', bind: effect.bind, ...(rg ? { except: { extraText: effect.extraText } } : {}) }]);
      return;
    }
    case 'b206B-tunnel': {
      const p = playerOf(game, bindings[effect.bind]);
      if (!p) return;
      const want = String(bindings.b206Bname || '').toLowerCase();
      const lib = p.deck.remainingLibrary;
      const at = want ? lib.findIndex(c => { const n = String(definitionFor(game, c)?.name || '').toLowerCase(); return n === want || n.split(' // ')[0] === want; }) : -1;
      if (at < 0) {
        notes.push(`${p.displayName} reveals their library and finds no card with that name.`);
        run([{ kind: 'shuffle', forPlayerBind: effect.bind }]);
        return;
      }
      const hit = lib[at], before = lib.slice(0, at);
      for (const c of before) moveCard(game, c.instanceId, 'graveyard', { onEvent: emit, moveReason: 'reveal' });
      notes.push(`${p.displayName} reveals ${nameOf(game, hit)}: ${before.length} card${before.length === 1 ? '' : 's'} into the graveyard, and it stays on top.`);
      return;
    }
    case 'b206B-sac-or-discard': {
      const mode = String(bindings.b206Bchoice || '').slice(0, 1), id = String(bindings.b206Bchoice || '').slice(2);   // instance ids contain colons
      if (mode === 'd' && (you.deck.hand || []).some(c => c.instanceId === id)) { bindings.b206Bids = [id]; run([{ kind: 'discard', scope: 'you', amount: 1, cardsBind: 'b206Bids' }]); }
      else if (mode === 's' && onField(game, id)) { bindings.b206Bsac = id; run([{ kind: 'sacrifice', bind: 'b206Bsac' }]); }
      return;
    }
    case 'b206B-trapper': {
      const h = onField(game, bindings.b206Bpick);
      if (!h) return;
      run([{ kind: 'pump', bind: 'b206Bpick', power: effect.power, toughness: effect.toughness, expires: 'cleanup' }]);
      return;
    }
    case 'b206B-chaos': {
      const p = playerOf(game, bindings.eventPlayer), id = bindings.b206Bdiscard;
      if (!p || !id || id === 'none' || !(p.deck.hand || []).some(c => c.instanceId === id)) return;
      bindings.b206Bids = [id];
      run([{ kind: 'discard', scope: 'you', amount: 1, cardsBind: 'b206Bids', forPlayerBind: 'eventPlayer' }, { kind: 'draw', scope: 'you', amount: 1, forPlayerBind: 'eventPlayer' }]);
      return;
    }
    case 'b206B-tempt': {
      for (const x of bindings.b206Btempt || []) {
        const h = locateCardInGame(game, x.id);
        if (h?.zone !== 'graveyard') continue;
        moveCard(game, x.id, 'battlefield', { controllerId: x.playerId, onEvent: emit });
      }
      return;
    }
    default:
  }
}

/** rules.js: Intimidation Bolt's "Other creatures can't attack this turn". */
export function otherCantAttackB206B(game, card) {
  return (game.noAttackB206B || []).some(x => x.turn === game.turnNumber && x.except !== card?.instanceId);
}
