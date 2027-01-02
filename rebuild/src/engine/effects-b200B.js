// Card rules batch 90 (agent B, fifth pass): by-hand cards from the popularity list. All code here; other files have only hook
// lines. Every reader is keyed on the card's name and matches its whole wording, so none can take over another card's line.
// Choices made as the spell or ability resolves (including other players' choices) are asked by gatherB200B (hooked in ops.js)
// and carried out by applyB200B.
//  Cursed Courtier, Diminisher Witch, Genju of the Falls, Genju of the Fens, Grim Javelineer, Builder's Bane, Hunters' Feast,
//  Brilliant Spectrum, Repeating Barrage, Soul Strings, Ageless Sentinels, Cyclone, Krovikan Horror, Pardic Dragon,
//  Creature Bond, Erica Ortegas, T'Pring, Hakim, Touch of Vitae, Run Wild, Divergent Growth, Elephant Resurgence.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { planMana, playerManaAvailability } from './rules.js';
import { enchantTarget } from '../game/attachments.js';
import { payMana } from './transactions.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'").trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const inOrder = (game, firstId) => { const all = living(game); const at = Math.max(0, all.findIndex(x => x.playerId === firstId)); return [...all.slice(at), ...all.slice(0, at)]; };
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const head = d => String(d?.typeLine || '').split('//')[0].split('—')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const planFor = (game, p, cost) => planMana(playerManaAvailability(p, game), cost, 0, { lifeAvailable: 0 });
const target = (scope, bind = 'target0', extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });
const hostOf = (game, sourceId) => { const h = onField(game, sourceId); return h?.card?.attachedTo ? onField(game, h.card.attachedTo) : null; };
/** A creature card put into the graveyard after this one lies above it (the graveyard is kept oldest first). */
const horrorReady = (game, sourceId) => {
  const h = sourceId && locateCardInGame(game, sourceId);
  if (h?.zone !== 'graveyard') return false;
  const gy = h.player.deck.graveyard, next = gy[gy.findIndex(c => c.instanceId === sourceId) + 1];
  return !!next && isType(definitionFor(game, next), 'Creature');
};
const FENS_ABILITY = '{B}: This creature gets +1/+1 until end of turn.';
const ELEPHANT_TEXT = "Elephant's power and toughness are each equal to the number of creature cards in your graveyard.";

// ---------------------------------------------------------------------------------------------
// [card name, whole wording, build(compileFn, sourceName, match)]
const own = (kind, extra = {}, reqs = []) => done([{ kind, bind: kind, ...extra }], reqs);
const grantText = (scope, texts, extra = {}) => ({ kind: 'b200B-grant', bind: 'target0', scope, texts, ...extra });
const WHOLE = [
  ['Cursed Courtier', /^create a cursed role token attached to it$/i, () => done([{ kind: 'b116B-role', role: 'cursed', hostBind: 'sourceId' }])],
  ['Diminisher Witch', /^if it was bargained, create a cursed role token attached to target creature an opponent controls( \. if you control another role on it.*)?$/i, c => {
    const a = c('If it was bargained, draw a card.');
    return ok(a) && a.effects[0].kind === 'condition' ? done([{ ...a.effects[0], skip: 1 }, { kind: 'b116B-role', role: 'cursed', hostBind: 'target0' }], [target('target creature an opponent controls')]) : null;
  }],
  ['Genju of the Falls', /^enchanted island becomes a 3\/2 blue spirit creature with flying until end of turn\. it's still a land$/i, () => own('b200B-genju', { power: 3, toughness: 2, colors: ['U'], keywords: ['flying'] })],
  ['Genju of the Spires', /^enchanted mountain becomes a 6\/1 red spirit creature until end of turn\. it's still a land$/i, () => own('b200B-genju', { power: 6, toughness: 1, colors: ['R'], keywords: [] })],   // b216C
  ['Genju of the Fens', /^until end of turn, enchanted swamp becomes a 2\/2 black spirit creature with "\{B\}: this creature gets \+1\/\+1 until end of turn\." it's still a land$/i, () => own('b200B-genju', { power: 2, toughness: 2, colors: ['B'], keywords: [], text: FENS_ABILITY })],
  ['Grim Javelineer', /^target attacking creature gets \+1\/\+0 until end of turn\. when that creature dies this turn, surveil 1$/i, c => {
    const a = c('Target attacking creature gets +1/+0 until end of turn.');
    return ok(a) && a.effects.length === 1 && a.requirements.length === 1 ? done([a.effects[0], { kind: 'b128C-watch', ev: 'dies', bind: a.effects[0].bind, effects: [{ kind: 'b200B-surveil' }] }], a.requirements) : null;
  }],
  ["Builder's Bane", /^destroy X target artifacts\. builder's bane deals damage to each player equal to the number of artifacts they controlled that were put into a graveyard this way$/i, c => {
    const a = c('Destroy X target artifacts.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'destroy-many' ? done([{ kind: 'b200B-bane', bind: a.effects[0].bind, destroy: a.effects[0] }], a.requirements) : null;
  }],
  ["Hunters' Feast", /^any number of target players each gain 6 life$/i, () => done([{ kind: 'b200B-feast', bind: 'multi0', amount: 6 }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target player', min: 0, max: 99, label: 'Choose any number of players' }])],
  // Brilliant Spectrum: the cards about to be drawn can be discarded too.
  ['Brilliant Spectrum', /^(?:converge — )?draw X cards, where X is the number of colors of mana spent to cast this spell\. then discard two cards$/i, c => {
    const a = c('Draw X cards, where X is the number of colors of mana spent to cast this spell.'), b = c('Discard two cards.');
    return ok(a) && ok(b) && !a.requirements.length && b.requirements.length === 1 && b.requirements[0].kind === 'discard-cards'
      ? done([...a.effects.filter(x => x.kind !== 'set-x'), ...b.effects], [{ ...b.requirements[0], plusDrawBind: 'X', xExpr: { kind: 'b101-colors-spent' } }]) : null;
  }],
  // Repeating Barrage: the second line is its own ability (rules.js reads it, activation restriction and all).
  ['Repeating Barrage', /^repeating barrage deals 3 damage to any target\. (?:raid — )?\{3\}\{R\}\{R\}: return this card from your graveyard to your hand(?:\. activate only if you attacked this turn)?$/i, c => c('Repeating Barrage deals 3 damage to any target.')],
  ['Soul Strings', /^return two target creature cards from your graveyard to your hand unless any player pays \{X\}$/i, c => {
    const a = c('Return two target creature cards from your graveyard to your hand.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'graveyard-to-hand-many' ? done([{ kind: 'b200B-strings', bind: 'b200B-strings', move: a.effects[0] }], a.requirements) : null;
  }],
  ['Ageless Sentinels', /^it becomes a bird giant, and it loses defender(?: \. this effect lasts indefinitely)?$/i, () => done([
    { kind: 'animate', bind: 'sourceId', addTypes: [], subtypes: ['Bird', 'Giant'], replaceSubtypes: true, keywords: [], colors: null, power: null, toughness: null, expires: null },
    { kind: 'grant-keyword', bind: 'sourceId', keyword: 'defender', enabled: false, expires: 'permanent' }])],
  ['Cyclone', /^put a wind counter on this enchantment, then sacrifice this enchantment unless you pay \{G\} for each wind counter on it\. if you pay, this enchantment deals damage equal to the number of wind counters on it to each creature and each player$/i, c => {
    const a = c('This enchantment deals 1 damage to each creature and each player.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'damage-each' ? own('b200B-cyclone', { damage: a.effects[0] }) : null;
  }],
  ['Krovikan Horror', /^if this card is in your graveyard with a creature card directly above it, you may return this card to your hand$/i, () => own('b200B-horror')],
  ['Pardic Dragon', /^if this card is suspended, that player may put a time counter on this card$/i, () => own('b200B-pardic')],
  ['Creature Bond', /^this aura deals damage equal to that creature's toughness to the creature's controller$/i, () => own('b200B-bond')],
  ['Erica Ortegas, Plucky Pilot', /^you may put a land card from your hand onto the battlefield\. if you do, return a land you control to its owner's hand at the beginning of the next end step$/i, c => {
    const a = c('At the beginning of the next end step, draw a card.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'delay' ? own('b200B-erica', { later: { ...a.effects[0], effects: [{ kind: 'b200B-bounce' }] } }) : null;
  }],
  ["T'Pring, Never Parted", /^choose another target creature you control and target creature an opponent controls\. you may have the chosen creatures fight each other\. whenever a creature that fought this way dies this turn, you draw a card$/i, c => {
    const a = c('Draw a card.');
    return ok(a) ? done([{ kind: 'b200B-tpring', bind: 'target0', other: 'target1', may: 'mayFight200B', draw: a.effects }], [
      target('target creature you control', 'target0', { notSource: true }), target('target creature an opponent controls', 'target1'),
      { kind: 'yes-no', bind: 'mayFight200B', label: 'Have the chosen creatures fight each other?' }]) : null;
  }],
  ['Hakim, Loreweaver', /^return target aura card from your graveyard to the battlefield attached to (?:hakim|hakim, loreweaver|this creature|SELF|SELFNAME)(?:\. activate only during your upkeep and only if hakim isn't enchanted)?$/i, () =>
    done([{ kind: 'b200B-hakim-return', bind: 'target0' }], [{ kind: 'graveyard-target', bind: 'target0', scope: 'target Aura card in your graveyard', label: 'target Aura card in your graveyard' }])],
  ['Hakim, Loreweaver', /^destroy all auras attached to (?:hakim|hakim, loreweaver|this creature|SELF|SELFNAME)$/i, () => own('b200B-hakim-destroy')],
  // Granted quoted abilities, until end of turn.
  ['Touch of Vitae', /^until end of turn, target creature gains haste and "\{0\}: untap this creature\. activate only once\." draw a card at the beginning of the next turn's upkeep$/i, c => {
    const a = c('Target creature gains haste until end of turn.'), b = c("Draw a card at the beginning of the next turn's upkeep.");
    return ok(a) && ok(b) && a.requirements.length === 1 ? done([a.effects[0], grantText('target', ['{0}: Untap this creature. Activate only once.'], { bind: a.effects[0].bind }), ...b.effects], a.requirements) : null;
  }],
  ['Run Wild', /^until end of turn, target creature gains trample and "\{G\}: regenerate this creature\."$/i, c => {
    const a = c('Target creature gains trample until end of turn.');
    return ok(a) && a.requirements.length === 1 ? done([a.effects[0], grantText('target', ['{G}: Regenerate this creature.'], { bind: a.effects[0].bind })], a.requirements) : null;
  }],
  ['Divergent Growth', /^until end of turn, lands you control gain "\{T\}: add one mana of any color\."$/i, () => done([grantText('lands', ['{T}: Add one mana of any color.'])])],
  ['Elephant Resurgence', /^each player creates a green elephant creature token\. those creatures have "this token's power and toughness are each equal to the number of creature cards in its controller's graveyard\."$/i, () => own('b200B-elephants')],
];

/** Whole-text reader: returns a compiled result or null. */
export function wholeB200B(text, compileFn, sourceName = '') {
  if (!compileFn || !sourceName) return null;
  const s = norm(text);
  for (const [name, re, build] of WHOLE) if (name === sourceName && re.test(s)) return build(t => compileFn(t, { sourceName }), sourceName) || null;
  return null;
}

// ---------------------------------------------------------------------------------------------
// Choices made as it resolves (ops.js).
export function gatherB200B(game, top, you, bindings, ask) {
  const yesNo = [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }];
  const card = (c, sub) => ({ id: c.instanceId, label: nameOf(game, c), sub, instanceId: c.instanceId, definitionId: c.definitionId });
  const one = (key, who, title, prompt, options, extra = {}) => ask(key, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', source: title, title, prompt, options, ...extra }));
  for (const e of top.effects || []) {
    const k = e?.kind;
    if (k === 'b200B-surveil') {
      const next = you.deck.remainingLibrary?.[0];
      if (next) bindings.b200Bsurveil = one('b200B:surveil', you, 'Surveil 1', `Top card: ${nameOf(game, next)}.`, [{ id: 'top', label: 'Keep on top' }, { id: 'gy', label: 'Put into graveyard' }], { private: true });
    } else if (k === 'b200B-strings') {
      const cost = `{${Math.max(0, Number(bindings.X) || 0)}}`;
      bindings.b200Bpayer = null;
      for (const q of inOrder(game, game.activePlayerId)) {
        if (!planFor(game, q, cost).ok) continue;
        if (one(`b200B:strings:${q.playerId}`, q, `Soul Strings — pay ${cost}?`, `If any player pays ${cost}, the creature cards are not returned.`, [{ id: 'yes', label: `Pay ${cost}` }, { id: 'no', label: 'Don’t pay' }]) === 'yes') { bindings.b200Bpayer = q.playerId; break; }
      }
    } else if (k === 'b200B-cyclone') {
      const h = onField(game, bindings.sourceId);
      bindings.b200Bpay = false;
      if (!h) continue;
      const cost = '{G}'.repeat(Number(h.card.counters?.wind || 0) + 1);
      if (planFor(game, you, cost).ok) bindings.b200Bpay = one('b200B:cyclone', you, `Cyclone — pay ${cost}?`, 'Pay, and it deals that much damage to each creature and player. Otherwise it is sacrificed.', [{ id: 'yes', label: 'Pay' }, { id: 'no', label: 'Don’t pay' }]) === 'yes';
    } else if (k === 'b200B-horror') {
      bindings.b200Bhorror = horrorReady(game, bindings.sourceId) && one('b200B:horror', you, 'Krovikan Horror', 'Return Krovikan Horror to your hand?', yesNo) === 'yes';
    } else if (k === 'b200B-pardic') {
      const h = bindings.sourceId && locateCardInGame(game, bindings.sourceId), them = playerOf(game, bindings.eventPlayer);
      bindings.b200Bpardic = !!them && h?.zone === 'exile' && !!h.card.suspended && one('b200B:pardic', them, 'Pardic Dragon', 'Put a time counter on the suspended Pardic Dragon?', yesNo) === 'yes';
    } else if (k === 'b200B-erica') {
      const lands = (you.deck.hand || []).filter(c => isType(definitionFor(game, c), 'Land'));
      bindings.b200Bland = lands.length ? one('b200B:erica', you, 'Erica Ortegas', 'Put a land card from your hand onto the battlefield?', [...lands.map(c => card(c, 'Your hand')), { id: 'none', label: 'No card' }], { private: true }) : 'none';
    } else if (k === 'b200B-bounce') {
      const lands = (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut && (c.controllerId || p.playerId) === you.playerId && isType(definitionFor(game, c), 'Land')));
      bindings.b200Bbounce = lands.length > 1 ? one('b200B:bounce', you, 'Erica Ortegas', 'Return a land you control to its owner’s hand.', lands.map(c => card(c, c.tapped ? 'Tapped' : 'Untapped'))) : lands[0]?.instanceId || null;
    }
  }
}

// ---------------------------------------------------------------------------------------------
export function applyB200B(game, controllerId, effect, bindings, notes, apply, emit) {
  const you = playerOf(game, controllerId);
  const move = (id, to, extra = {}) => moveCard(game, id, to, { onEvent: emit, ...extra });
  const grant = (card, texts) => {
    for (const text of texts) {
      card.temporaryGrants = [...(card.temporaryGrants || []), { text, until: 'turn', turn: game.turnNumber }];
      card.grantedText = [...(card.grantedText || []), text];
    }
  };
  switch (effect.kind) {
    case 'b200B-genju': {
      const host = hostOf(game, bindings.sourceId);
      if (!host) return;
      apply([{ kind: 'animate', bind: 'host200B', power: effect.power, toughness: effect.toughness, addTypes: ['Creature'], subtypes: ['Spirit'], keywords: effect.keywords, colors: effect.colors, expires: 'cleanup' }], { host200B: host.card.instanceId });
      if (effect.text) grant(host.card, [effect.text]);
      return;
    }
    case 'b200B-surveil': {
      const next = you?.deck?.remainingLibrary?.[0];
      if (!next) return;
      if (bindings.b200Bsurveil === 'gy') { move(next.instanceId, 'graveyard'); notes.push(`${you.displayName} surveils 1 and puts ${nameOf(game, next)} into their graveyard.`); }
      else notes.push(`${you.displayName} surveils 1.`);
      emit({ type: 'surveil', playerId: you.playerId, controllerId: you.playerId, amount: 1 });
      return;
    }
    case 'b200B-bane': {
      const ids = [].concat(bindings[effect.bind] || []).filter(Boolean);
      const before = new Map(ids.map(id => { const h = onField(game, id); return h ? [id, h.card.controllerId || h.player.playerId] : null; }).filter(Boolean));
      const gone = new Set(), onEvent = bindings.onEvent;
      bindings.onEvent = e => { if (e.type === 'leaves-battlefield' && e.destination === 'graveyard' && before.has(e.sourceId)) gone.add(e.sourceId); onEvent?.(e); };
      try { apply([effect.destroy]); } finally { bindings.onEvent = onEvent; }
      for (const p of inOrder(game, game.activePlayerId)) {
        const n = [...gone].filter(id => before.get(id) === p.playerId).length;
        if (n) apply([{ kind: 'damage', bind: 'hit200B', amount: n }], { hit200B: p.playerId });
      }
      return;
    }
    case 'b200B-feast':
      for (const id of [].concat(bindings[effect.bind] || []).filter(Boolean))
        apply([{ kind: 'life', scope: 'you', amount: effect.amount, deltaSign: 1, bind: 'who200B' }], { who200B: id });
      return;
    case 'b200B-strings': {
      const q = bindings.b200Bpayer && playerOf(game, bindings.b200Bpayer);
      if (q) {
        const cost = `{${Math.max(0, Number(bindings.X) || 0)}}`, plan = planFor(game, q, cost);
        if (plan.ok) { payMana(game, q, plan.chosen); notes.push(`${q.displayName} pays ${cost}.`); return; }
      }
      apply([effect.move]);
      return;
    }
    case 'b200B-cyclone': {
      const h = onField(game, bindings.sourceId);
      if (!h) return;
      h.card.counters = h.card.counters || {};
      h.card.counters.wind = Number(h.card.counters.wind || 0) + 1;
      const n = h.card.counters.wind, cost = '{G}'.repeat(n), plan = planFor(game, you, cost);
      if (bindings.b200Bpay && plan.ok) {
        payMana(game, you, plan.chosen);
        notes.push(`${you.displayName} pays ${cost}.`);
        apply([{ ...effect.damage, amount: n }]);
      } else if ((h.card.controllerId || h.player.playerId) === controllerId) {
        notes.push('Cyclone is sacrificed.');
        move(bindings.sourceId, 'graveyard', { moveReason: 'sacrifice' });
      }
      return;
    }
    case 'b200B-horror':
      if (bindings.b200Bhorror && horrorReady(game, bindings.sourceId)) { move(bindings.sourceId, 'hand'); notes.push('Krovikan Horror returns to its owner’s hand.'); }
      return;
    case 'b200B-pardic': {
      const h = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
      if (!bindings.b200Bpardic || h?.zone !== 'exile' || !h.card.suspended) return;
      h.card.counters = h.card.counters || {};
      h.card.counters.time = Number(h.card.counters.time || 0) + 1;
      notes.push(`A time counter is put on Pardic Dragon (${h.card.counters.time}).`);
      return;
    }
    case 'b200B-bond': {
      const toughness = Number(bindings.eventLast?.toughness);
      if (!bindings.eventPlayer || !(toughness > 0)) return;
      apply([{ kind: 'damage', bind: 'hit200B', amount: toughness }], { hit200B: bindings.eventPlayer });
      return;
    }
    case 'b200B-erica': {
      const h = bindings.b200Bland && bindings.b200Bland !== 'none' && locateCardInGame(game, bindings.b200Bland);
      if (!h || h.zone !== 'hand') return;
      move(h.card.instanceId, 'battlefield', { controllerId });
      notes.push(`${nameOf(game, h.card)} enters the battlefield.`);
      apply([effect.later]);
      return;
    }
    case 'b200B-bounce': {
      const h = onField(game, bindings.b200Bbounce);
      if (!h) return;
      const n = nameOf(game, h.card);
      move(h.card.instanceId, 'hand');
      notes.push(`${n} returns to its owner’s hand.`);
      return;
    }
    case 'b200B-tpring': {
      const a = onField(game, bindings[effect.bind]), b = onField(game, bindings[effect.other]);
      if (!bindings[effect.may] || !a || !b || !isType(definitionFor(game, a.card), 'Creature') || !isType(definitionFor(game, b.card), 'Creature')) return;
      apply([{ kind: 'fight', sourceBind: effect.bind, targetBind: effect.other }]);
      apply([effect.bind, effect.other].map(bind => ({ kind: 'b128C-watch', ev: 'dies', bind, effects: effect.draw })));
      return;
    }
    case 'b200B-hakim-return': {
      const me = onField(game, bindings.sourceId), h = bindings[effect.bind] && locateCardInGame(game, bindings[effect.bind]);
      if (!h || h.zone !== 'graveyard') return;
      const d = definitionFor(game, h.card), what = enchantTarget(d);
      if (!me || !/^(?:creature|permanent|creature or [a-z]+|[a-z]+ or creature)(?: you control)?$/.test(what || '')) { notes.push(`${d?.name || 'That Aura'} can't be attached, so it stays in the graveyard.`); return; }
      move(h.card.instanceId, 'battlefield', { controllerId });
      const now = onField(game, h.card.instanceId);
      if (now) now.card.attachedTo = me.card.instanceId;
      notes.push(`${d?.name || 'An Aura'} returns attached to ${nameOf(game, me.card)}.`);
      return;
    }
    case 'b200B-hakim-destroy': {
      if (!onField(game, bindings.sourceId)) return;
      const auras = (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => c.attachedTo === bindings.sourceId && /\bAura\b/.test(definitionFor(game, c)?.typeLine || '')));
      for (const c of auras) apply([{ kind: 'destroy', bind: 'aura200B' }], { aura200B: c.instanceId });
      return;
    }
    case 'b200B-grant': {
      const cards = effect.scope === 'lands'
        ? (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut && (c.controllerId || p.playerId) === controllerId && isType(definitionFor(game, c), 'Land')))
        : [onField(game, bindings[effect.bind])?.card].filter(Boolean);
      for (const c of cards) grant(c, effect.texts);
      return;
    }
    case 'b200B-elephants':
      for (const p of inOrder(game, game.activePlayerId))
        apply([{ kind: 'create-token', amount: 1, name: 'Elephant', typeLine: 'Token Creature — Elephant', power: '*', toughness: '*', colors: ['G'], keywords: [], oracleText: ELEPHANT_TEXT }], {}, p.playerId);
      return;
    default:
  }
}

/** triggers.js: the Genju Auras of Island and Swamp (still attached as the land moves), and Krovikan Horror's "directly above" condition. */
export function triggerMatchB200B(game, trigger, row, event) {
  if (GENJU_B200B.test(String(trigger || ''))) return event.type === 'leaves-battlefield' && event.destination === 'graveyard' && !!row.card?.attachedTo && event.sourceId === row.card.attachedTo;
  if (row.definition?.name === 'Krovikan Horror' && /^At the beginning of the end step$/i.test(String(trigger || ''))) return event.type === 'end-step' && horrorReady(game, row.card.instanceId) ? undefined : false;
  return undefined;
}
/** activation-b64r.js: Hakim "… and only if Hakim isn't enchanted". */
export function activationPartB200B(part) {
  if (!/^if (?:hakim|this creature) isn['’]t enchanted$/i.test(part)) return null;
  return (game, player, card) => ((game.players || []).some(p => (p.deck?.battlefield || []).some(c => c.attachedTo === card.instanceId && /\bAura\b/.test(definitionFor(game, c)?.typeLine || ''))) ? 'Only while it is not enchanted.' : null);
}
export const GENJU_B200B = /^When enchanted (?:Island|Swamp|Mountain) is put into a graveyard$/i;   // b216C: Genju of the Spires
