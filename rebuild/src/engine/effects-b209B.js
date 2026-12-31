// b209B (long tail, batch 99): whole-text readers for a few popular by-hand cards. Each regex is the card's exact wording.
//  - Turn the Tables / Captain's Maneuver / Vengeful Archon: damage redirects (effects-b179B.js shields).
//  - Brace for Impact: all damage to a multicolored creature is prevented and becomes +1/+1 counters.
//  - Broken Dam, Awakener Druid, Basalt Golem, Remove Enchantments, Tresserhorn's Lord, Oriss,
//    Mizzium Transreliquat, Academic Probation, Mythos of Vadrok, Relive the Past, Ogre Marauder.
import { moveCard, applyEffects, locateCardInGame, definitionFor } from './effects.js';
import { cardHasKeyword } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const defOf = (game, c) => game.cardDefinitions?.[c?.definitionId];
const typeOf = (game, c) => String(defOf(game, c)?.typeLine || '');
const nameOf = (game, c) => defOf(game, c)?.name || 'The card';
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const target = (bind, scope, extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });

export function wholeB209B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  let m;

  if (/^All combat damage that would be dealt to you this turn is dealt to target attacking creature instead$/i.test(s))
    return done([{ kind: 'b209B-tables', bind: 'target0' }], [target('target0', 'target attacking creature')]);

  if (/^The next X damage that would be dealt to target creature, planeswalker, or player this turn is dealt to another target creature, planeswalker, or player instead$/i.test(s))
    return done([{ kind: 'b209B-maneuver', bind: 'target0', toBind: 'target1' }],
      [target('target0', 'target creature, planeswalker, or player'), target('target1', 'target creature, planeswalker, or player', { excludeBind: 'target0', label: 'another target creature, planeswalker, or player' })]);

  if (/^Prevent the next X damage that would be dealt to you this turn\. If damage is prevented this way, this creature deals that much damage to target player or planeswalker$/i.test(s))
    return done([{ kind: 'b209B-archon', bind: 'target0' }], [target('target0', 'target player or planeswalker')]);

  if (/^Prevent all damage that would be dealt to target multicolored creature this turn\. For each 1 damage prevented this way, put a \+1\/\+1 counter on that creature$/i.test(s))
    return done([{ kind: 'b209B-brace', bind: 'target0' }], [target('target0', 'target multicolored creature')]);

  if (/^Tap one or two target creatures without horsemanship$/i.test(s))
    return done([{ kind: 'b209B-dam', bind: 'multi0' }],   // the target list does not filter horsemanship (requirements.js): checked as it resolves
      [{ kind: 'multi-target', bind: 'multi0', scope: 'target creatures without horsemanship', min: 1, max: 2, label: 'Choose one or two creatures without horsemanship' }]);

  if (/^target Forest becomes a 4\/5 green Treefolk creature for as long as this creature remains on the battlefield\. It's still a land$/i.test(s))
    return done([{ kind: 'b209B-awaken', bind: 'target0' }], [target('target0', 'target Forest')]);

  if (/^that creature's controller sacrifices it at end of combat\. If the player does, they create a 0\/2 colorless Wall artifact creature token with defender$/i.test(s)) {
    const t = c('Create a 0/2 colorless Wall artifact creature token with defender.');
    if (!ok(t) || t.requirements.length || t.effects.length !== 1) return null;
    return done([{ kind: 'b209B-golem', token: t.effects[0] }]);
  }

  if (/^Return to your hand all enchantments you both own and control, all Auras you own attached to permanents you control, and all Auras you own attached to attacking creatures your opponents control\. Then destroy all other enchantments you control, all other Auras attached to permanents you control, and all other Auras attached to attacking creatures your opponents control$/i.test(s))
    return done([{ kind: 'b209B-remove-enchantments' }]);

  if (/^sacrifice (?:him|it|Tresserhorn's Lord) unless you sacrifice three creatures, pay 3 life, and have target opponent draw three cards$/i.test(s))
    return done([{ kind: 'b209B-lord', bind: 'sacB209B', playerBind: 'player0' }],
      [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' },
        { kind: 'card-selection', bind: 'sacB209B', filter: 'creature', amount: 3, upTo: true, notSource: true, label: 'three creatures to sacrifice (choose none to sacrifice it instead)' }]);

  if (/^Target player can't cast spells this turn, and creatures that player controls can't attack this turn$/i.test(s)) {
    const t = c("Target player can't cast spells this turn.");
    if (!ok(t) || t.effects.length !== 1 || t.requirements.length !== 1 || t.requirements[0].kind !== 'player' || t.effects[0].kind !== 'b112-no-spells') return null;
    return done([t.effects[0], { kind: 'b209B-no-attack', bind: t.requirements[0].bind }], t.requirements);
  }

  // Ogre Marauder: the defending player may give up a creature; otherwise it can't be blocked.
  if (/^it gains ["\u201c]this creature can't be blocked\.?["\u201d] until end of turn unless defending player sacrifices a creature of their choice$/i.test(s))
    return done([{ kind: 'b209B-marauder', bind: 'sacB209B' }],
      [{ kind: 'card-selection', bind: 'sacB209B', playerBind: 'defendingPlayer', filter: 'creature', amount: 1, upTo: true, label: 'a creature to sacrifice (choose none and the attacker can\u2019t be blocked)' }]);

  // Decaying Soil keeps its Threshold ability, which is not applied, so that card stays by hand.
  if (/^exile a card from your graveyard$/i.test(s) && sourceName !== 'Decaying Soil')
    return done([{ kind: 'b209B-exile-own', bind: 'graveMulti0' }],
      [{ kind: 'graveyard-multi', bind: 'graveMulti0', filter: 'card', min: 1, max: 1, label: 'a card in your graveyard to exile' }]);

  if (/^This artifact becomes a copy of target artifact until end of turn$/i.test(s))
    return done([{ kind: 'b192A-mirror', bind: 'target0' }], [target('target0', 'target artifact')]);
  if (/^This artifact becomes a copy of target artifact, except it has this ability$/i.test(s))
    return done([{ kind: 'b180B-copy', bind: 'target0', lasting: true, keepAbility: '{1}{U}{R}: This artifact becomes a copy of target artifact, except it has this ability.' }],
      [target('target0', 'target artifact')]);

  if (/^Choose a nonland card name\. Opponents can't cast spells with the chosen name until your next turn$/i.test(s))
    return done([{ kind: 'b209B-ban', bind: 'nameB209B' }], [{ kind: 'b190B-ask', bind: 'nameB209B', mode: 'card-name' }]);
  if (/^Choose target nonland permanent\. Until your next turn, it can't attack or block, and its activated abilities can't be activated$/i.test(s)) {
    const t = c('Detain target nonland permanent an opponent controls.');
    if (!ok(t) || t.requirements.length !== 1) return null;
    return done(t.effects, [target(t.requirements[0].bind, 'target nonland permanent')]);
  }

  if (/^(?:Mythos of Vadrok|This spell) deals 5 damage divided as you choose among any number of target creatures and\/or planeswalkers\. If \{W\}\{U\} was spent to cast this spell, until your next turn, those permanents can't attack or block and their activated abilities can't be activated$/i.test(s)) {
    const d = c('Distribute 5 damage among any number of target creatures and/or planeswalkers.');
    const w = c('If {W}{U} was spent to cast this spell, draw a card.');
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'distribute' || d.requirements[0]?.kind !== 'multi-target' || !ok(w) || w.effects[0].kind !== 'condition' || w.effects[0].test !== 'b133C-spent') return null;
    return done([d.effects[0], { ...w.effects[0], skip: 1 }, { kind: 'b209B-detain-many', bind: d.requirements[0].bind }], d.requirements);
  }

  if ((m = s.match(/^Return up to one target artifact card, up to one target land card, and up to one target non-Aura enchantment card from your graveyard to the battlefield\. They are 5\/5 Elemental creatures in addition to their other types$/i))) {
    const requirements = ['artifact', 'land', 'non-Aura enchantment'].map((what, i) => ({ kind: 'graveyard-target', bind: `grave${i}`, scope: `target ${what} card in your graveyard`, label: `up to one target ${what} card`, optional: true }));
    return done([{ kind: 'b209B-relive', binds: ['grave0', 'grave1', 'grave2'] }], requirements);
  }
  return null;
}

/** A shield on `targetId` whose damage is dealt to `to` instead (effects-b179B.js). */
function redirect(game, controllerId, { targetId, amount, to, extra = {}, dealer = null }) {
  game.damagePrevention = game.damagePrevention || [];
  game.damagePrevention.push({ targetId, amount, expires: 'cleanup', b179B: { to, controllerId, ...(dealer ? { dealer, keep: true } : {}) }, ...extra });
}

export function applyB209B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind, me = game.players.find(p => p.playerId === controllerId);
  if (k === 'b209B-dam') {
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const h = onField(game, id);
      if (!h) continue;
      if (cardHasKeyword(h.card, definitionFor(game, h.card), 'horsemanship', game)) { notes.push(`${nameOf(game, h.card)} has horsemanship, so it is not a legal target.`); continue; }
      applyFx([{ kind: 'tap', targetId: id }]);
    }
    return;
  }
  if (k === 'b209B-tables') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) { notes.push('The attacking creature is gone, so nothing is redirected.'); return; }
    redirect(game, controllerId, { targetId: controllerId, amount: 999999, to: h.card.instanceId, extra: { b127A: { combatOnly: true } } });
    notes.push(`Combat damage to you this turn is dealt to ${nameOf(game, h.card)} instead.`);
    return;
  }
  if (k === 'b209B-maneuver') {
    const from = bindings[effect.bind], to = bindings[effect.toBind], amount = Number(bindings.X || 0);
    const live = id => !!id && (game.players.some(p => p.playerId === id && !p.eliminated) || !!onField(game, id));
    if (!live(from) || !live(to) || !(amount > 0)) { notes.push('Nothing is redirected.'); return; }
    redirect(game, controllerId, { targetId: from, amount, to });
    notes.push(`The next ${amount} damage to one target this turn is dealt to the other instead.`);
    return;
  }
  if (k === 'b209B-archon') {
    const to = bindings[effect.bind], amount = Number(bindings.X || 0);
    if (!to || !(amount > 0)) return;
    // The damage is dealt by this creature, and is prevented even if the chosen target can no longer be dealt damage.
    redirect(game, controllerId, { targetId: controllerId, amount, to, dealer: bindings.sourceId });
    notes.push(`The next ${amount} damage to you this turn is prevented and dealt to the chosen target.`);
    return;
  }
  if (k === 'b209B-brace') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) { notes.push('The target is no longer on the battlefield.'); return; }
    game.damagePrevention = game.damagePrevention || [];
    game.damagePrevention.push({ targetId: h.card.instanceId, amount: 999999, expires: 'cleanup', countersB190A: '+1/+1' });
    notes.push(`All damage to ${nameOf(game, h.card)} this turn is prevented and becomes +1/+1 counters.`);
    return;
  }
  if (k === 'b209B-awaken') {
    const h = onField(game, bindings[effect.bind]), src = onField(game, bindings.sourceId);
    if (!h || !src) { notes.push('Nothing is animated.'); return; }
    h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'animate', power: '4', toughness: '5', addTypes: ['Creature'], subtypes: ['Treefolk'], keywords: [], colors: ['G'], expires: 'while-source', whileSource: src.card.instanceId }];
    notes.push(`${nameOf(game, h.card)} becomes a 4/5 green Treefolk creature.`);
    return;
  }
  if (k === 'b209B-golem') {
    const id = bindings.thatCard, h = onField(game, id);
    if (!h || id === bindings.sourceId) return;
    applyFx([{ kind: 'delay', when: { event: 'end-combat', whose: 'any' }, effects: [{ kind: 'b209B-golem-sac', id, token: effect.token }], requirements: [] }]);
    return;
  }
  if (k === 'b209B-golem-sac') {
    const h = onField(game, effect.id);
    if (!h) { notes.push('The blocking creature is gone, so nothing is sacrificed.'); return; }
    const who = h.card.controllerId || h.player.playerId, name = nameOf(game, h.card);
    applyEffects(game, who, [{ kind: 'sacrifice', bind: 'goneB209B' }], { sourceId: null, goneB209B: effect.id, onEvent: emit });
    if (onField(game, effect.id)) return;
    applyEffects(game, who, [effect.token], { sourceId: null, onEvent: emit });
    notes.push(`${name} is sacrificed; its controller creates a Wall token.`);
    return;
  }
  if (k === 'b209B-remove-enchantments') {
    const rows = game.players.flatMap(p => (p.deck?.battlefield || []).map(card => ({ card, ctl: card.controllerId || p.playerId, owner: card.ownerId || p.playerId })));
    const byId = new Map(rows.map(r => [r.card.instanceId, r]));
    const attacking = new Set((game.combatState?.attackers || []).map(a => a.instanceId));
    const affected = rows.filter(r => {
      const type = typeOf(game, r.card);
      if (!/\bEnchantment\b/.test(type)) return false;
      const host = /\bAura\b/.test(type) && r.card.attachedTo ? byId.get(r.card.attachedTo) : null;
      return r.ctl === controllerId || (!!host && (host.ctl === controllerId || attacking.has(host.card.instanceId)));
    });
    // Those you own come back to your hand (you both control them, or they are your Auras on the listed permanents).
    for (const r of affected.filter(x => x.owner === controllerId)) {
      if (!onField(game, r.card.instanceId)) continue;
      const name = nameOf(game, r.card);
      moveCard(game, r.card.instanceId, 'hand', { onEvent: emit });
      notes.push(`${name} returns to your hand.`);
    }
    affected.filter(x => x.owner !== controllerId && onField(game, x.card.instanceId)).forEach((r, i) => {
      bindings[`goneB209B${i}`] = r.card.instanceId;
      applyFx([{ kind: 'destroy', bind: `goneB209B${i}` }]);
    });
    return;
  }
  if (k === 'b209B-lord') {
    const src = onField(game, bindings.sourceId);
    const picked = [].concat(bindings[effect.bind] || []).filter(id => { const h = onField(game, id); return h && id !== bindings.sourceId && (h.card.controllerId || h.player.playerId) === controllerId; });
    const them = game.players.find(p => p.playerId === bindings[effect.playerBind] && !p.eliminated);
    if (picked.length === 3 && Number(me.life || 0) >= 3 && them) {
      picked.forEach((id, i) => { bindings[`sacB209B${i}`] = id; });
      applyFx(picked.map((id, i) => ({ kind: 'sacrifice', bind: `sacB209B${i}` })));
      applyFx([{ kind: 'life', scope: 'you', amount: 3, deltaSign: -1 }]);
      applyEffects(game, them.playerId, [{ kind: 'draw', scope: 'you', amount: 3 }], { sourceId: null, onEvent: emit });
      notes.push('Three creatures and 3 life are paid, and the opponent draws three cards.');
    } else if (src) applyFx([{ kind: 'sacrifice', bind: 'sourceId' }]);
    return;
  }
  if (k === 'b209B-no-attack') {
    const who = bindings[effect.bind];
    if (!who) return;
    game.b174CNoAttack = { ...(game.b174CNoAttack || {}), [who]: game.turnNumber };
    notes.push('That player’s creatures can’t attack this turn.');
    return;
  }
  if (k === 'b209B-marauder') {
    const who = bindings.defendingPlayer;
    const id = [].concat(bindings[effect.bind] || [])[0], h = onField(game, id);
    if (h && who && (h.card.controllerId || h.player.playerId) === who) { applyEffects(game, who, [{ kind: 'sacrifice', bind: 'goneB209B' }], { sourceId: null, goneB209B: id, onEvent: emit }); if (!onField(game, id)) return; }
    const src = onField(game, bindings.sourceId);
    if (!src) return;
    applyFx([{ kind: 'combat-restriction', targetId: src.card.instanceId, restriction: 'cant-be-blocked', expires: 'cleanup' }]);
    notes.push(`${nameOf(game, src.card)} can't be blocked this turn.`);
    return;
  }
  if (k === 'b209B-exile-own') {
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const h = locateCardInGame(game, id);
      if (h?.zone !== 'graveyard') continue;
      const name = nameOf(game, h.card);
      moveCard(game, id, 'exile', { onEvent: emit });
      notes.push(`${name} is exiled.`);
    }
    return;
  }
  if (k === 'b209B-ban') {
    const n = bindings[effect.bind];
    if (!n) return;
    game.nameBansB190B = [...(game.nameBansB190B || []), { name: n, playerId: controllerId, turn: game.turnNumber, source: 'Academic Probation', opponentsOnly: true, spellsOnly: true }];
    notes.push(`Your opponents can't cast spells named ${n} until your next turn.`);
    return;
  }
  if (k === 'b209B-detain-many') {
    [].concat(bindings[effect.bind] || []).forEach((id, i) => {
      if (!onField(game, id)) return;
      bindings[`detB209B${i}`] = id;
      applyFx([{ kind: 'combat-restriction', bind: `detB209B${i}`, restriction: 'cant-attack-or-block', expires: 'your-next-turn' }, { kind: 'b110-detain', bind: `detB209B${i}` }]);
    });
    return;
  }
  if (k === 'b209B-relive') {
    const ids = [...new Set(effect.binds.map(b => bindings[b]).filter(Boolean))].filter(id => locateCardInGame(game, id)?.zone === 'graveyard');
    for (const id of ids) moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
    for (const id of ids) {
      const h = onField(game, id);
      if (!h) continue;
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'animate', power: '5', toughness: '5', addTypes: ['Creature'], subtypes: ['Elemental'], keywords: [], colors: null, expires: 'permanent' }];
      notes.push(`${nameOf(game, h.card)} returns as a 5/5 Elemental creature.`);
    }
  }
}
