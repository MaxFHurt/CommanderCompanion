// Phase 14 batch 69 (agent B, third pass: the last by-hand cards of the popularity list). All code here; other files have only hook lines.
//  - Plague Spores: "Destroy target nonblack creature and target land. They can't be regenerated." (two separate targets, both destroyed with noRegen)
//  - Loyal Cathar: "Return it to the battlefield transformed under your control at the beginning of the next end step." (b179B-return-transformed)
//  - Flay: "Target player discards a card at random. Then that player discards another card at random unless they pay {1}."
//  - Damage redirects ("The next N damage that would be dealt to X this turn is dealt to Y instead."):
//      Vassal's Duty (target legendary creature you control -> you), Daughter of Autumn (target white creature -> this creature),
//      Ward of Piety (enchanted creature -> any target), Mirrorwood Treefolk (the next time damage would be dealt to this creature -> any target),
//      Shimian Night Stalker (all damage to you by target attacking creature -> this creature).
//    The shield is an ordinary game.damagePrevention entry plus a `b179B` redirect; preventDamage (effects.js) and combatDamageAfterPrevention (combat.js)
//    queue what a redirect shield used, and flushRedirectB179B deals that damage to the new target after the prevention loop (it is again subject to shields).
//  - Soul Nova: "Exile target attacking creature and all Equipment attached to it."
//  - Wretched Banquet: "Destroy target creature if it has the least power or is tied for least power among creatures on the battlefield."
//  - Suicidal Charge: "Creatures your opponents control get -1/-1 until end of turn. Those creatures attack this turn if able."
//  - Raka Sanctuary: "If you control a white or blue permanent, this enchantment deals 1 damage to target creature. If you control a white permanent and a blue permanent, ... 3 damage instead."
//  - Sylvia Tilly: "You may pay {1} and exile a card from your graveyard. When you do, put a +1/+1 counter on target creature."
//  - Elkin Bottle: "Exile the top card of your library. Until the beginning of your next upkeep, you may play that card."
import { definitionFor, locateCardInGame, moveCard, applyEffects } from './effects.js';
import { effectivePower } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelf = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^(?:this (?:creature|spell|card|permanent|artifact|enchantment)|test card)$/i.test(name) || name === full || name === short); };
const isCreatureCard = (game, c) => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]);

/** Whole-text reader: returns a compiled result or null. */
export function wholeB179B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Plague Spores: two targets (a nonblack creature and a land); neither can be regenerated ----
  if (/^destroy target nonblack creature and target land\. they can't be regenerated$/i.test(s)) {
    const a = c('Destroy target nonblack creature.'), b = c('Destroy target land.');
    const ea = a?.effects?.[0], qa = a?.requirements?.[0], eb = b?.effects?.[0], qb = b?.requirements?.[0];
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || ea.kind !== 'destroy' || eb.kind !== 'destroy' || a.requirements.length !== 1 || b.requirements.length !== 1 || qa.kind !== 'target' || qb.kind !== 'target' || qa.bind !== ea.bind || qb.bind !== eb.bind) return null;
    const bind = 'targetB179B';
    return done([{ ...ea, noRegen: true }, { ...eb, bind, noRegen: true }], [qa, { ...qb, bind }]);
  }

  // ---- Loyal Cathar: the dying creature itself comes back transformed under its controller's control at the next end step ----
  if (/^(?:when this creature dies, )?return it to the battlefield transformed under your control at the beginning of the next end step$/i.test(s))
    return done([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b179B-return-transformed', fromBind: '__recent' }], requirements: [] }]);

  // ---- Flay ----
  if (/^target player discards a card at random\. then that player discards another card at random unless they pay \{1\}$/i.test(s)) {
    const a = c('Target player discards a card at random.');
    const e = a?.effects?.[0], q = a?.requirements?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'b101-discard-random' || a.requirements.length !== 1 || q.kind !== 'player' || e.forPlayerBind !== q.bind) return null;
    return done([e, { kind: 'unless-pays', cost: '{1}', xFromPower: false, payerBind: q.bind, skip: 1 }, { ...e }], a.requirements);
  }

  // ---- Damage redirects ----
  if ((m = s.match(/^the next (\d+) damage that would be dealt to (target legendary creature you control|target white creature|enchanted creature|this creature) this turn is dealt to (you|any target|this creature|[A-Z][^.]*?) instead$/i))){
    const amount = Number(m[1]), what = m[2].toLowerCase(), to = m[3];
    const toSelf = isSelf(to, sourceName) && !/^you$/i.test(to);
    let bind = '__attached', requirements = [];
    if (what.startsWith('target ')) {
      const t = c(`Destroy ${what}.`), e = t?.effects?.[0], q = t?.requirements?.[0];
      if (!ok(t) || t.effects.length !== 1 || e.kind !== 'destroy' || t.requirements.length !== 1 || q.kind !== 'target' || q.bind !== e.bind) return null;
      bind = q.bind; requirements = [q];
    } else if (what === 'this creature') bind = 'sourceId';
    let dest;
    if (/^you$/i.test(to)) dest = 'controller';
    else if (/^any target$/i.test(to)) {
      const t = c('Prevent the next 1 damage that would be dealt to any target this turn.'), q = t?.requirements?.[0];
      if (!ok(t) || t.requirements.length !== 1 || q.kind !== 'target' || q.scope !== 'any target') return null;
      const qb = { ...q, bind: 'targetDestB179B' };
      requirements = [...requirements, qb]; dest = { bind: qb.bind };
    } else if (toSelf) dest = 'source';
    else return null;
    if (what === 'this creature' && dest === 'source') return null;
    if (what === 'enchanted creature' && dest === 'source') return null;
    return done([{ kind: 'b179B-redirect', bind, amount, to: dest }], requirements);
  }
  if ((m = s.match(/^the next time damage would be dealt to this creature this turn, that damage is dealt to any target instead$/i))) {
    const t = c('Prevent the next 1 damage that would be dealt to any target this turn.'), q = t?.requirements?.[0];
    if (!ok(t) || t.requirements.length !== 1 || q.kind !== 'target' || q.scope !== 'any target') return null;
    const qb = { ...q, bind: 'targetDestB179B' };
    return done([{ kind: 'b179B-redirect', bind: 'sourceId', amount: 99999, oneShot: true, to: { bind: qb.bind } }], [qb]);
  }
  if ((m = s.match(/^all damage that would be dealt to you this turn by (target attacking creature) is dealt to (this creature|[A-Z][^.]*?) instead$/i)) && isSelf(m[2], sourceName)) {
    const t = c(`Destroy ${m[1]}.`), e = t?.effects?.[0], q = t?.requirements?.[0];
    if (!ok(t) || t.effects.length !== 1 || e.kind !== 'destroy' || t.requirements.length !== 1 || q.kind !== 'target' || q.bind !== e.bind) return null;
    return done([{ kind: 'b179B-redirect', toController: true, srcBind: q.bind, amount: 99999, to: 'source' }], [q]);
  }

  // ---- Soul Nova ----
  if (/^exile target attacking creature and all equipment attached to it$/i.test(s)) {
    const t = c('Exile target attacking creature.'), e = t?.effects?.[0], q = t?.requirements?.[0];
    if (!ok(t) || t.effects.length !== 1 || e.kind !== 'exile' || t.requirements.length !== 1 || q.kind !== 'target' || q.bind !== e.bind) return null;
    return done([{ kind: 'b179B-exile-with-equipment', bind: e.bind }], [q]);
  }

  // ---- Wretched Banquet ----
  if (/^destroy target creature if it has the least power or is tied for least power among creatures on the battlefield$/i.test(s)) {
    const t = c('Destroy target creature.'), e = t?.effects?.[0], q = t?.requirements?.[0];
    if (!ok(t) || t.effects.length !== 1 || e.kind !== 'destroy' || t.requirements.length !== 1 || q.kind !== 'target' || q.bind !== e.bind) return null;
    return done([{ kind: 'b179B-destroy-least-power', bind: e.bind }], [q]);
  }

  // ---- Suicidal Charge ----
  if (/^creatures your opponents control get -1\/-1 until end of turn\. those creatures attack this turn if able$/i.test(s)) {
    const a = c('Creatures your opponents control get -1/-1 until end of turn.'), b = c('Creatures your opponents control attack this turn if able.');
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.effects[0].kind !== 'pump-each' || b.effects[0].kind !== 'restrict-each' || a.requirements.length || b.requirements.length) return null;
    return done([a.effects[0], b.effects[0]]);
  }

  // ---- Raka Sanctuary: one damage with a white or a blue permanent; three with both ----
  if ((m = s.match(/^if you control a white or blue permanent, (this enchantment|[A-Z][^.]*?) deals 1 damage to target creature\. if you control a white permanent and a blue permanent, (?:this enchantment|[A-Z][^.]*?) deals 3 damage instead$/i)) && isSelf(m[1], sourceName)) {
    const a = c('If you control a white or blue permanent, this enchantment deals 1 damage to target creature.');
    const cond = a?.effects?.[0], dmg = a?.effects?.[1];
    if (!ok(a) || a.effects.length !== 2 || cond.kind !== 'condition' || dmg.kind !== 'damage' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || a.requirements[0].bind !== dmg.bind) return null;
    return done([cond, { kind: 'b179B-tier-damage', bind: dmg.bind, sourceName: dmg.sourceName }], a.requirements);
  }

  // ---- Sylvia Tilly: pay {1} first, then the optional graveyard exile; the counter follows only when both happened ----
  if (/^you may pay \{1\} and exile a card from your graveyard\. when you do, put a \+1\/\+1 counter on target creature$/i.test(s)) {
    const r = c('You may exile a card from your graveyard. If you do, put a +1/+1 counter on target creature.');
    if (!ok(r) || r.effects[0].kind !== 'b123A-start' || r.effects[r.effects.length - 1].kind !== 'counter') return null;
    return done([{ kind: 'may-pay', cost: '{1}', lifeCost: 0, skip: r.effects.length }, ...r.effects], r.requirements);
  }

  // ---- Elkin Bottle ----
  if (/^exile the top card of your library\. until the beginning of your next upkeep, you may play that card$/i.test(s)) {
    const r = c('Exile the top card of your library. Until the end of your next turn, you may play that card.');
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'impulse' || e.until !== 'next-turn' || e.castOnly || e.free || r.requirements.length) return null;
    return done([{ ...e, until: 'b175A-next-turn-start' }]);
  }
  return null;
}

// ---- redirect shields (called from effects.js preventDamage and combat.js combatDamageAfterPrevention) ----

/** Does a redirect shield still have somewhere to send its damage? (effects-b111.js shieldFitsB111) */
export function shieldFitsB179B(game, shield) {
  const to = shield.b179B?.to;
  if (!to) return false;
  if (shield.b179B.keep) return true;   // b209B: Vengeful Archon prevents the damage even if its target is gone
  const p = (game.players || []).find(x => x.playerId === to);
  if (p) return !p.eliminated;
  const hit = locateCardInGame(game, to);
  return !!hit && hit.zone === 'battlefield' && /\b(?:Creature|Planeswalker|Battle)\b/.test(String(definitionFor(game, hit.card)?.typeLine || ''));
}

/** A redirect shield took `used` damage: remember it, to be dealt to the new target once the prevention loop ends. */
export function queueRedirectB179B(game, shield, used, sourceId) {
  if (!(used > 0)) return;
  (game.pendingRedirectB179B = game.pendingRedirectB179B || []).push({ amount: used, to: shield.b179B.to, controllerId: shield.b179B.controllerId, sourceId: shield.b179B.dealer || sourceId || null });   // b209B: dealer (Vengeful Archon deals it itself)
}

export function flushRedirectB179B(game) {
  const list = game.pendingRedirectB179B;
  if (!list?.length) return;
  game.pendingRedirectB179B = [];
  for (const r of list) {
    const src = r.sourceId ? locateCardInGame(game, r.sourceId) : null;
    const controllerId = src?.card?.controllerId || src?.player?.playerId || r.controllerId;
    try { applyEffects(game, controllerId, [{ kind: 'damage', amount: r.amount, targetId: r.to, sourceName: src ? (definitionFor(game, src.card)?.name || 'A source') : 'A source' }], { sourceId: r.sourceId }); }
    catch { /* the new target is no longer legal: nothing more is dealt */ }
  }
}

/** Apply. Returns true when it handled the effect. */
export function applyB179B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b179B-return-transformed': {
      const ids = effect.ids || [bindings.eventCard].filter(Boolean);
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard, so it does not return.'); continue; }
        if ((game.cardDefinitions?.[hit.card.definitionId]?.cardFaces || []).length > 1) hit.card.activeFaceIndex = 1;
        moveCard(game, id, 'battlefield', { controllerId, onEvent: e => emit(e.type === 'enters-battlefield' ? { ...e, transformed: true } : e) });
        notes.push(`${definitionFor(game, hit.card)?.name || 'The card'} returns to the battlefield transformed.`);
      }
      return true;
    }
    case 'b179B-redirect': {
      const before = (game.damagePrevention || []).length;
      applyFx([{ kind: 'prevent-damage', ...(effect.toController ? { toController: true } : { bind: effect.bind }), amount: effect.amount, expires: 'cleanup' }]);
      const sh = (game.damagePrevention || [])[(game.damagePrevention || []).length - 1];
      if (!sh || (game.damagePrevention || []).length <= before) return true;
      const to = effect.to === 'controller' ? controllerId : effect.to === 'source' ? bindings.sourceId : bindings[effect.to?.bind];
      if (!to) { game.damagePrevention.pop(); notes.push('No new target was chosen, so the damage is not redirected.'); return true; }
      if (effect.oneShot) sh.oneShot = true;
      if (effect.srcBind) { if (!bindings[effect.srcBind]) { game.damagePrevention.pop(); return true; } sh.sourceId = bindings[effect.srcBind]; }
      sh.b179B = { to, controllerId };
      notes.push('The next damage to it this turn is dealt to another target instead.');
      return true;
    }
    case 'b179B-exile-with-equipment': {
      const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      const gear = [];
      for (const p of game.players || []) for (const x of p.deck?.battlefield || []) if (x.attachedTo === id && /\bEquipment\b/.test(String(definitionFor(game, x)?.typeLine || ''))) gear.push(x.instanceId);
      moveCard(game, id, 'exile', { onEvent: emit });
      notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} is exiled.`);
      for (const g of gear) {
        const gh = locateCardInGame(game, g);
        if (gh?.zone !== 'battlefield') continue;
        moveCard(game, g, 'exile', { onEvent: emit });
        notes.push(`${definitionFor(game, gh.card)?.name || 'The Equipment'} is exiled.`);
      }
      return true;
    }
    case 'b179B-destroy-least-power': {
      const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      let least = Infinity;
      for (const p of game.players || []) for (const x of p.deck?.battlefield || []) if (isCreatureCard(game, x)) least = Math.min(least, Number(effectivePower(x, definitionFor(game, x), game) || 0));
      const mine = Number(effectivePower(hit.card, definitionFor(game, hit.card), game) || 0);
      if (mine > least) { notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} does not have the least power, so it is not destroyed.`); return true; }
      applyFx([{ kind: 'destroy', bind: effect.bind }]);
      return true;
    }
    case 'b179B-tier-damage': {
      const colors = new Set();
      for (const x of (game.players.find(p => p.playerId === controllerId)?.deck?.battlefield || [])) for (const col of definitionFor(game, x)?.colors || []) colors.add(String(col).toUpperCase().slice(0, 1));
      const white = colors.has('W'), blue = colors.has('U');
      const amount = white && blue ? 3 : 1;
      applyFx([{ kind: 'damage', amount, bind: effect.bind, sourceName: effect.sourceName }]);
      return true;
    }
  }
  return false;
}
