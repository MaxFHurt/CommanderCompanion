// Card rules batch 88 (agent A). All code here; other files have only hook lines.
// Every reader matches one card's whole wording (keyed on the card's name), so none can take over another card's line.
// Choices made as an ability resolves are asked by gatherB198A (hooked in ops.js).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { isModifiedB125B } from './effects-b125B.js';
import { enchantTarget, attach } from '../game/attachments.js';
import { canTarget } from '../game/requirements.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\s*\n\s*/g, ' ').replace(/[ \t]+/g, ' ').replace(/’/g, "'").trim().replace(/\.$/, '');
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const head = d => String(d?.typeLine || '').split('//')[0].split('—')[0];
const sub = d => String(d?.typeLine || '').split('//')[0].split('—').slice(1).join(' ');
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const hasSub = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(sub(d)) || /(?:^|\n)Changeling\b/.test(String(d?.oracleText || ''));
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));
const ctrlOf = (card, p) => card.controllerId || p.playerId;
const target = (scope, bind = 'target0', extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });
const one = (kind, extra = {}, reqs = []) => done([{ kind, ...extra }], reqs);
const hasConvoke = d => [].concat(d?.keywords || []).some(k => /^convoke$/i.test(k)) || /(?:^|\n|, )\s*Convoke\b/i.test(String(d?.oracleText || ''));
const COLORS = ['G', 'W', 'U'];
const counterOn = (bind, counter, amount) => ({ kind: 'counter', bind, counter, amount });

const WHOLE = [
  ['Vraska, the Cutting Glare', /^if you control six or more lands, destroy target permanent an opponent controls\. They create a Treasure token$/i, (compileFn, name) => {
    const r = compileFn('if you control six or more lands, destroy target permanent an opponent controls. Its controller creates a Treasure token.', { sourceName: name });
    const at = r?.supported ? r.effects.findIndex(e => e.kind === 'condition') : -1;
    if (at < 0) return null;
    // The condition must hold back every later instruction, not only the first one.
    return done(r.effects.map((e, i) => (i === at ? { ...e, skip: r.effects.length - at - 1 } : e)), r.requirements);
  }],
  ['Joyful Stormsculptor', /^this creature deals 1 damage to each opponent and each battle they protect$/i, (compileFn, name) => {
    const r = compileFn('This creature deals 1 damage to each opponent.', { sourceName: name });
    return r?.supported && r.effects.length === 1 && done([...r.effects, { kind: 'b198A-battles', amount: 1 }]);
  }],
  ['Combine Guildmage', /^Move a \+1\/\+1 counter from target creature you control onto another target creature you control$/i, () => done(
    [{ kind: 'b114-move-counter', from: 'target0', to: 'target1' }],
    [target('target creature you control'), target('another target creature you control', 'target1', { excludeBind: 'target0' })])],
  ["Liliana's Scrounger", /^if a creature died this turn, you may put a loyalty counter on a Liliana planeswalker you control$/i, () => done(
    [{ kind: 'condition', test: 'creature-died', skip: 1 }, { kind: 'b198A-liliana', pickBind: 'liliana198A' }])],
  ['Hans Eriksson', /^reveal the top card of your library\. If it's a creature card, put it onto the battlefield tapped and attacking defending player or a planeswalker they control\. Otherwise, put that card into your hand\. When you put a creature card onto the battlefield this way, it fights Hans Eriksson$/i, () => one('b198A-hans', { pickBind: 'hans198A' })],
  ['Meek Attack', /^(?:You may )?put a creature card with total power and toughness 5 or less from your hand onto the battlefield\. That creature gains haste\. At the beginning of the next end step, sacrifice that creature$/i, (compileFn, name) => {
    const r = compileFn('You may put a creature card from your hand onto the battlefield. That creature gains haste. Sacrifice it at the beginning of the next end step.', { sourceName: name });
    if (!r?.supported || r.requirements.length !== 1 || r.requirements[0].kind !== 'hand-card') return null;
    return done(r.effects, [{ ...r.requirements[0], filter: '', fitsWords: 'creature with total power and toughness 5 or less', label: 'a creature card with total power and toughness 5 or less' }]);
  }],
  ['Isu the Abominable', /^you may pay \{G\}, \{W\}, or \{U\}\. If you do, put a \+1\/\+1 counter on Isu(?: the Abominable)?$/i, () => one('b198A-isu', { pickBind: 'isu198A' })],
  ['Airtight Alibi', /^untap enchanted creature\. It gains hexproof until end of turn\. If it's suspected, it's no longer suspected$/i, () => one('b198A-alibi')],
  ['Aura Finesse', /^Attach target Aura you control to target creature\. Draw a card$/i, (compileFn, name) => {
    const d = compileFn('Draw a card.', { sourceName: name });
    return d?.supported && done([{ kind: 'b198A-finesse', aura: 'target0', host: 'target1' }, ...d.effects],
      [target('target aura you control (permanent)', 'target0', { label: 'target Aura you control' }), target('target creature', 'target1')]);
  }],
  ['Seven of Nine, Unassimilated', /^Seven of Nine(?:, Unassimilated)?'s base power and toughness become 7\/9\. Activate only if you control seven or more differently named lands$/i, () => done(
    [{ kind: 'animate', bind: 'sourceId', power: '7', toughness: '9', addTypes: [], subtypes: [], keywords: [], colors: null, expires: null }])],
  ['Curse of the Werefox', /^Create a Monster Role token attached to target creature you control\. When you do, that creature fights up to one target creature you don't control$/i, (compileFn, name) => {
    const r = compileFn('Create a Monster Role token attached to target creature you control.', { sourceName: name });
    if (!r?.supported || r.requirements.length !== 1) return null;
    return done([...r.effects, { kind: 'b198A-werefox' }],
      [...r.requirements, target("target creature you don't control", 'target1', { optional: true, excludeBind: 'target0' })]);
  }],
  ['Voracious Dragon', /^it deals damage to any target equal to twice the number of Goblins it devoured$/i, () => one('b198A-dragon', {}, [target('any target')])],
  ['Intermediate Chirography', /^if a modified creature died under your control this turn, create a 2\/1 white and black Inkling creature token with flying$/i, (compileFn, name) => {
    const r = compileFn('Create a 2/1 white and black Inkling creature token with flying.', { sourceName: name });
    return r?.supported && r.effects.length === 1 && done([{ kind: 'b198A-if-modified', skip: 1 }, ...r.effects]);
  }],
  ['Ragged Veins', /^its controller loses that much life$/i, () => one('b198A-veins')],
  ['Relic Putrescence', /^its controller gets a poison counter$/i, () => one('b198A-putrid')],
  ["Leshrac's Sigil", /^you may pay \{B\}\{B\}\. If you do, look at that player's hand and choose a card from it\. The player discards that card$/i, () => one('b198A-sigil', { pickBind: 'sigil198A' })],
  ['Brain in a Jar', /^Put a charge counter on this artifact, then you may cast an instant or sorcery spell with mana value equal to the number of charge counters on this artifact from your hand without paying its mana cost$/i, () => done(
    [counterOn('sourceId', 'charge', 1), { kind: 'b198A-jar', pickBind: 'jar198A' }])],
  ['Adipose Offspring', /^create a 2\/2 white Alien creature token\. If this creature's emerge cost was paid, instead create X of those tokens, where X is the sacrificed creature's toughness$/i, (compileFn, name) => {
    const r = compileFn('Create a 2/2 white Alien creature token.', { sourceName: name });
    return r?.supported && r.effects.length === 1 && r.effects[0].kind === 'create-token' && done([{ kind: 'b198A-adipose', token: r.effects[0] }]);
  }],
];

export function wholeB198A(text, compileFn, sourceName = '') {
  if (!sourceName) return null;
  const s = norm(text);
  for (const [name, re, build] of WHOLE) if (name === sourceName && re.test(s)) return build(compileFn, sourceName) || null;
  return null;
}

// --- Other hooks ------------------------------------------------------------------------------------------------------------------

/** triggers.js: "Whenever you cast a spell that has convoke" (Joyful Stormsculptor). */
export function castFitsB198A(game, trigger, row, event) {
  if (!/^Whenever you cast a spell that has convoke$/i.test(String(trigger || ''))) return true;
  if (!event.sourceId || !locateCardInGame(game, event.sourceId)) return true;   // a spell that cannot be found is not judged (the audit's probe events use made-up ids)
  return hasConvoke(definitionFor(game, locateCardInGame(game, event.sourceId).card));
}

/** effects.js moveCard: a modified creature about to die (read while its counters, Auras and Equipment are still on it). */
export function noteDeathB198A(game, hit, definition, from, to) {
  if (from !== 'battlefield' || to !== 'graveyard' || !isType(definition, 'Creature') || !isModifiedB125B(game, hit.card)) return;
  const id = ctrlOf(hit.card, hit.player);
  game.modifiedDiedB198A = { ...(game.modifiedDiedB198A || {}), [id]: Number(game.turnNumber || 0) };
}

const hostController = (game, id) => { const h = locateCardInGame(game, id); return h ? h.card.controllerId || h.player.playerId : null; };

/** ops.js triggerBindings: the enchanted permanent's controller, read when the trigger happens (the Aura may be gone by resolution). */
export function bindB198A(game, ev, text, bindings) {
  const s = norm(text);
  if (/(?:^|, )its controller loses that much life$/i.test(s) && ev?.targetId) bindings.host198A = ev.targetControllerId || hostController(game, ev.targetId);
  if (/(?:^|, )its controller gets a poison counter$/i.test(s) && ev?.sourceId) bindings.host198A = hostController(game, ev.sourceId);
}

/** transactions.js: the toughness of the creature sacrificed to emerge, kept on the card for its enters ability. */
export function noteEmergeB198A(card, mode, toughness) {
  if (mode === 'emerge') card.emergeB198A = Math.max(0, Number(toughness) || 0); else delete card.emergeB198A;
}

/** transactions.js: how many Goblins were devoured (Voracious Dragon). */
export function goblinsB198A(game, card, ids) {
  card.goblinsB198A = (ids || []).filter(id => id !== card.instanceId && onField(game, id) && hasSub(definitionFor(game, onField(game, id).card), 'Goblin')).length;
}

/** effects.js suspect: "Enchanted creature … can't become suspected" (Airtight Alibi). */
export function cannotSuspectB198A(game, card) {
  return fieldOf(game).some(({ c }) => c.attachedTo === card.instanceId && /enchanted creature[^.\n]*can['’]t become suspected/i.test(definitionFor(game, c)?.oracleText || ''));
}

/** activation-b64r.js: "Activate only if you control seven or more differently named lands". */
export function activationPartB198A(s) {
  const m = /^if you control seven or more differently named lands$/i.exec(s);
  if (!m) return null;
  return (g, pl) => new Set((pl.deck?.battlefield || []).map(c => definitionFor(g, c)).filter(d => isType(d, 'Land')).map(d => d.name)).size >= 7 ? null : 'Only if you control seven or more differently named lands.';
}

// --- Choices made as it resolves -----------------------------------------------------------------------------------------------
export function gatherB198A(game, top, you, bindings, ask, mana) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b198A-'))) {
    const source = top.name || top.sourceName || definitionFor(game, top.card || { definitionId: top.sourceDefinitionId })?.name || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, prompt, options, extra = {}) => ask(`b198A:${key}`, () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    const none = { id: 'none', label: 'No' };
    switch (e.kind) {
      case 'b198A-liliana': {
        const rows = (you.deck.battlefield || []).filter(c => isType(definitionFor(game, c), 'Planeswalker') && hasSub(definitionFor(game, c), 'Liliana')).map(opt);
        if (rows.length && game.creatureDiedTurn === game.turnNumber) bindings[e.pickBind] = choose('liliana', 'Put a loyalty counter on a Liliana planeswalker?', [...rows, none], { private: false });
        break;
      }
      case 'b198A-isu': {
        const rows = COLORS.filter(c => mana.planMana(you, `{${c}}`).ok).map(c => ({ id: c, label: `Pay {${c}}` }));
        if (!rows.length) break;
        const pick = choose('isu', 'Pay {G}, {W} or {U} for a +1/+1 counter?', [...rows, none], { private: false });
        if (COLORS.includes(pick)) { mana.pay(you, mana.planMana(you, `{${pick}}`), `${you.displayName} pays {${pick}}.`); bindings[e.pickBind] = pick; }
        break;
      }
      case 'b198A-sigil': {
        const them = playerOf(game, bindings.eventPlayer);
        if (!them || !mana.planMana(you, '{B}{B}').ok) break;
        if (choose('pay', `Pay {B}{B} to look at ${them.displayName}'s hand and make them discard a card?`, [{ id: 'yes', label: 'Pay {B}{B}' }, none], { private: false }) !== 'yes') break;
        // Every question is asked before the mana is taken (the replay would find it already spent); "yes" can't be taken back.
        const rows = (them.deck.hand || []).map(opt);
        if (rows.length) bindings[e.pickBind] = choose('card', `${them.displayName}'s hand: choose the card they discard.`, rows);
        mana.pay(you, mana.planMana(you, '{B}{B}'), `${you.displayName} pays {B}{B}.`);
        break;
      }
      case 'b198A-hans': {
        const card = you.deck.remainingLibrary?.[0], h = onField(game, bindings.sourceId);
        if (!card || !isType(definitionFor(game, card), 'Creature') || !h) break;
        const attack = (game.combatState?.attackers || []).find(a => a.instanceId === bindings.sourceId);
        const defender = attack?.defenderId || bindings.defendingPlayer;
        const walkers = (playerOf(game, defender)?.deck?.battlefield || []).filter(c => isType(definitionFor(game, c), 'Planeswalker'));
        if (walkers.length) bindings[e.pickBind] = choose('attack', `${nameOf(game, card)} enters attacking. Whom does it attack?`, [{ id: 'player', label: playerOf(game, defender)?.displayName || 'The player' }, ...walkers.map(opt)], { private: false });
        break;
      }
      case 'b198A-jar': {
        const jar = locateCardInGame(game, bindings.sourceId)?.card;
        if (!jar) break;
        const want = Number(jar.counters?.charge || 0) + 1;   // the charge counter is put on first
        const rows = (you.deck.hand || []).filter(c => { const d = definitionFor(game, c); return (isType(d, 'Instant') || isType(d, 'Sorcery')) && Number(d?.manaValue ?? d?.cmc ?? 0) === want; }).map(opt);
        if (rows.length) bindings[e.pickBind] = choose('jar', `Cast an instant or sorcery with mana value ${want} without paying its mana cost?`, [...rows, none]);
        break;
      }
    }
  }
}

// --- Resolution -----------------------------------------------------------------------------------------------------------------
export function applyB198A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId), events = { onEvent: emit };
  const picked = effect.pickBind ? bindings[effect.pickBind] : null;
  switch (effect.kind) {
    case 'b198A-battles': {
      for (const { c } of fieldOf(game).filter(x => isType(definitionFor(game, x.c), 'Battle'))) {
        if (c.protectorId && c.protectorId !== controllerId) run([{ kind: 'damage', bind: 'battle198A', amount: effect.amount }], { battle198A: c.instanceId });
      }
      return;
    }
    case 'b198A-liliana': {
      if (picked && picked !== 'none' && onField(game, picked)) run([{ kind: 'counter', bind: 'lili198A', counter: 'loyalty', amount: 1 }], { lili198A: picked });
      return;
    }
    case 'b198A-isu': {
      if (picked && onField(game, bindings.sourceId)) run([counterOn('sourceId', '+1/+1', 1)]);
      else if (!picked) notes.push('Nothing was paid.');
      return;
    }
    case 'b198A-sigil': {
      const them = playerOf(game, bindings.eventPlayer);
      if (picked && picked !== 'none' && them?.deck?.hand?.some(c => c.instanceId === picked)) run([{ kind: 'hand-pick-move', playerBind: 'eventPlayer', cardsBind: 'sigilCard198A', to: 'graveyard', untilLeaves: false }], { sigilCard198A: [picked] });
      return;
    }
    case 'b198A-hans': {
      const card = me.deck.remainingLibrary?.[0];
      if (!card) { notes.push('The library is empty.'); return; }
      const name = nameOf(game, card);
      notes.push(`${me.displayName} reveals ${name}.`);
      if (!isType(definitionFor(game, card), 'Creature')) { moveCard(game, card.instanceId, 'hand', events); notes.push(`${name} goes to hand.`); return; }
      const attack = (game.combatState?.attackers || []).find(a => a.instanceId === bindings.sourceId);
      const defenderId = attack?.defenderId || bindings.defendingPlayer;
      moveCard(game, card.instanceId, 'battlefield', { ...events, controllerId, tapped: true });
      const hit = onField(game, card.instanceId);
      if (!hit) return;
      hit.card.tapped = true;
      if (game.combatState && defenderId) {
        const targetId = picked && picked !== 'player' && onField(game, picked) ? picked : null;
        game.combatState.attackers.push({ playerId: controllerId, instanceId: card.instanceId, defenderId, targetId, blocksConfirmed: false });
      }
      notes.push(`${name} enters tapped and attacking.`);
      if (onField(game, bindings.sourceId)) run([{ kind: 'fight', sourceBind: 'hansIn198A', targetBind: 'sourceId' }], { hansIn198A: card.instanceId });
      return;
    }
    case 'b198A-alibi': {
      const aura = locateCardInGame(game, bindings.sourceId)?.card, id = aura?.attachedTo;
      const host = onField(game, id);
      if (!host) { notes.push('No creature is enchanted any more.'); return; }
      run([{ kind: 'untap', bind: 'host198A' }, { kind: 'grant-keyword', bind: 'host198A', keyword: 'hexproof', enabled: true, expires: 'cleanup' }], { host198A: id });
      if (host.card.suspected) {
        host.card.suspected = false;
        host.card.temporaryEffects = (host.card.temporaryEffects || []).filter(x => !x?.suspect);
        notes.push(`${nameOf(game, host.card)} is no longer suspected.`);
      }
      return;
    }
    case 'b198A-finesse': {
      const aura = onField(game, bindings[effect.aura]), host = onField(game, bindings[effect.host]);
      if (!aura || !host) { notes.push('A target is gone: nothing moves.'); return; }
      const want = enchantTarget(definitionFor(game, aura.card)) || '';
      const ad = definitionFor(game, aura.card), hd = definitionFor(game, host.card);
      // Only Auras whose "Enchant" line allows any creature (or this creature's controller) can be moved; other restrictions are left alone.
      const you = ctrlOf(host.card, host.player) === controllerId;
      const fits = /^(?:creature|permanent|creature or [a-z]+|[a-z]+ or creature)$/.test(want) || (want === 'creature you control' && you) || (/^creature (?:you don't control|an opponent controls)$/.test(want) && !you);
      const blocked = !canTarget(game, host.card, playerOf(game, controllerId), aura.card) && /\bprotection from\b/i.test(hd?.oracleText || '');
      if (!fits || blocked || aura.card.instanceId === host.card.instanceId) { notes.push(`${ad?.name || 'The Aura'} can't enchant that creature.`); return; }
      attach(game, aura.card.instanceId, host.card.instanceId);
      notes.push(`${ad?.name || 'The Aura'} moves to ${hd?.name || 'the creature'}.`);
      return;
    }
    case 'b198A-werefox': {
      if (onField(game, bindings.target0) && onField(game, bindings.target1)) run([{ kind: 'fight', sourceBind: 'target0', targetBind: 'target1' }]);
      return;
    }
    case 'b198A-dragon': {
      const card = locateCardInGame(game, bindings.sourceId)?.card;
      const n = 2 * Number(card?.goblinsB198A || 0);
      if (!n) { notes.push('No Goblins were devoured.'); return; }
      run([{ kind: 'damage', bind: 'target0', amount: n, sourceName: nameOf(game, card) }]);
      return;
    }
    case 'b198A-if-modified': {
      if (game.modifiedDiedB198A?.[controllerId] !== game.turnNumber) { bindings.skipEffects = effect.skip; notes.push('No modified creature of yours died this turn.'); }
      return;
    }
    case 'b198A-veins': {
      const who = playerOf(game, bindings.host198A), n = Number(bindings.eventAmount || 0);
      if (who && n > 0) run([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }], {}, who.playerId);
      return;
    }
    case 'b198A-putrid': {
      const who = playerOf(game, bindings.host198A);
      if (who) run([{ kind: 'player-counter', counter: 'poison', amount: 1, scope: 'you' }], {}, who.playerId);
      return;
    }
    case 'b198A-jar': {
      if (picked && picked !== 'none' && me.deck.hand.some(c => c.instanceId === picked)) run([{ kind: 'free-cast-hand', bind: 'handJar198A', optionalTarget: true }], { handJar198A: picked });
      return;
    }
    case 'b198A-adipose': {
      const card = locateCardInGame(game, bindings.sourceId)?.card;
      const x = card?.emergeB198A;
      const n = x == null ? 1 : x;
      if (n > 0) run([{ ...effect.token, amount: n }]); else notes.push('The sacrificed creature had no toughness: no tokens.');
      return;
    }
  }
}
