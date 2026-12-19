// Phase 14 batch 146 (agent C): whole-card readers for wordings the engine left by hand. All code here; effects.js has only hook lines.
//  - "<damage or pump on a target>. If <condition>, destroy that creature instead." (Dark Temper, Toxic Stench): the first sentence
//    runs when the condition fails, the destroy (with "can't be regenerated" when said) when it holds; one shared target.
//  - "Untap two target creatures. Each of them gets +1/+1 until end of turn." (Hope and Glory): the same two creatures.
//  - "… creatures you control also gain first strike …" (Sanctified Charge): "also" only says it adds to the sentence before.
//  - "Each creature with toughness greater than its power can't block this turn." (Immobilizer Eldrazi) and
//    "Each creature with mana value X can't attack or block this turn." (Droning Bureaucrats, X paid for the ability).
//  - "Choose a color. SELF deals damage to each player equal to the number of creatures of that color that player controls." (Searing Rays)
//  - "Exile target card from a graveyard. Its owner creates a … token." (Funeral Pyre): the token goes to the exiled card's OWNER.
//  - "Sacrifice a permanent that's one or more colors." (Ugin's Construct): the player chooses; nothing happens with no such permanent.
//  - "This creature deals N damage to any target chosen at random." (Goblin Test Pilot): random among targets that can be targeted.
//  - "Tap target untapped creature. It deals damage equal to its power to its controller." (Traitor's Roar)
//  - "Destroy target creature with mana value X. If that creature dies this way, SELF deals damage equal to the creature's power to
//    the creature's controller." (Kaervek's Purge): power and controller are read before it is destroyed.
import { locateCardInGame, definitionFor, moveCard, parseCondition, numberFromText } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { canTarget, canTargetPlayer } from '../game/requirements.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cap = s => s.replace(/^./, c => c.toUpperCase());
const NUMW = '(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|\\d+)';

/** cardMatchesFilter condition "permanent|b146c-colored" (the filter arrives lower-cased) */
export function condB146C(game, card, d, c) {
  if (c === 'b146c-colored') return (d?.colors || []).length > 0;
  return false;
}

export function wholeB146C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const self = `(?:${esc(sourceName)}|this (?:spell|creature|permanent|artifact|enchantment)|SELFNAME)`;

  // --- Dark Temper / Toxic Stench: "<S1>. [Threshold — ]If <cond>, [instead] destroy (the|that) creature [instead]. [It can't be regenerated.]"
  if ((m = s.match(/^(.+?\.) (?:[A-Z][a-z]+ — )?If ([^,.]+), (?:instead destroy|destroy) (?:the|that) creature(?: instead)?\.(?: (It can't be regenerated\.))?$/))) {
    const base = compileFn(m[1], { sourceName });
    const cond = parseCondition(m[2]);
    const tg = (base?.requirements || []);
    const e0 = base?.effects?.[0];
    if (!ok(base) || !cond || base.effects.length !== 1 || tg.length !== 1 || tg[0].kind !== 'target' || !e0 || e0.bind !== tg[0].bind || !['damage', 'pump'].includes(e0.kind)) return null;
    if (!/creature/i.test(tg[0].scope || '') || /\bif\b|\bunless\b/i.test(tg[0].scope || '')) return null;
    const destroy = { kind: 'destroy', bind: e0.bind, ...(m[3] ? { noRegen: true } : {}) };
    return done([{ kind: 'condition', ...cond, negate: true, skip: 1 }, e0, { kind: 'condition', ...cond, skip: 1, failNote: ' ' }, destroy], base.requirements);
  }

  // --- Hope and Glory: "Untap two target creatures. Each of them gets +1/+1 until end of turn."
  if ((m = s.match(/^Untap (two|three) target creatures\. Each of them gets ([+-]\d+)\/([+-]\d+) until end of turn\.$/))) {
    const a = compileFn(`Untap ${m[1]} target creatures.`, { sourceName });
    const b = compileFn(`${cap(m[1])} target creatures each get ${m[2]}/${m[3]} until end of turn.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'untap-many' || b.effects.length !== 1 || b.effects[0].kind !== 'b101-each-bound' || a.requirements.length !== 1 || a.requirements[0].kind !== 'multi-target' || b.requirements.length !== 1) return null;
    return done([a.effects[0], { ...b.effects[0], bind: a.effects[0].bind }], a.requirements);
  }

  // --- Sanctified Charge: "Creatures you control get +2/+1 until end of turn. White creatures you control also gain first strike until end of turn."
  if (/^[^.]+\. [A-Za-z ]+ creatures you control also gain [a-z ]+ until end of turn\.$/.test(s) && /^Creatures you control get/.test(s)) {
    const r = compileFn(s.replace(' also gain ', ' gain '), { sourceName });
    if (ok(r) && r.effects.length === 2 && r.effects[0].kind === 'pump-each' && r.effects[1].kind === 'grant-keyword-each') return r;
    return null;
  }

  // --- Immobilizer Eldrazi: "Each creature with toughness greater than its power can't block this turn."
  if (/^Each creature with toughness greater than its power can't block this turn\.$/i.test(s)) return done([{ kind: 'b146C-cant', pred: 'tough>power', restriction: 'cant-block' }]);
  // --- Droning Bureaucrats: "Each creature with mana value X can't attack or block this turn." (X chosen for the ability)
  if (/^Each creature with mana value X can't attack or block this turn\.$/i.test(s)) return done([{ kind: 'b146C-cant', pred: 'mv=X', restriction: 'cant-attack-or-block' }]);

  // --- Searing Rays
  if (new RegExp(`^Choose a color\\. ${self} deals damage to each player equal to the number of creatures of that color that player controls\\.$`, 'i').test(s)) {
    const c = compileFn('Choose a color.', { sourceName });
    if (!ok(c) || c.effects.length !== 1 || c.effects[0].kind !== 'choose-color') return null;
    return done([{ kind: 'b146C-rays', colorBind: c.effects[0].colorBind, sourceName }], c.requirements);   // a spell's color is only asked (choose-color needs a permanent)
  }

  // --- Funeral Pyre: "Exile target card from a graveyard. Its owner creates a <token>."
  if ((m = s.match(/^(Exile target card from a graveyard\.) Its owner creates (.+\.)$/))) {
    const a = compileFn(m[1], { sourceName });
    const t = compileFn(`Create ${m[2]}`, { sourceName });
    if (!ok(a) || !ok(t) || a.effects.length !== 1 || a.effects[0].kind !== 'move-zone' || a.effects[0].to !== 'exile' || a.requirements.length !== 1 || a.requirements[0].kind !== 'graveyard-target' || t.requirements.length || t.effects.some(e => e.kind !== 'create-token')) return null;
    return done([{ kind: 'b146C-owner-token', first: a.effects[0], bind: a.effects[0].bind, token: t.effects }], a.requirements);
  }

  // --- Ugin's Construct: "Sacrifice a permanent that's one or more colors."
  if (/^Sacrifice a permanent that's one or more colors\.$/i.test(s)) {
    const r = compileFn('Sacrifice a nonland permanent.', { sourceName });
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'sacrifice-many' || e.filter !== 'nonland permanent' || r.requirements.length !== 1 || q.kind !== 'card-selection' || q.filter !== 'nonland permanent') return null;
    return done([{ ...e, filter: 'permanent|b146c-colored' }], [{ ...q, filter: 'permanent|b146c-colored', label: 'a colored permanent to sacrifice' }]);
  }

  // --- Goblin Test Pilot: "This creature deals 2 damage to any target chosen at random."
  if ((m = s.match(new RegExp(`^${self} deals (\\w+) damage to any target chosen at random\\.$`, 'i'))) && numberFromText(m[1]) != null)
    return done([{ kind: 'b146C-random-damage', amount: numberFromText(m[1]), sourceName }]);

  // --- Traitor's Roar: "Tap target untapped creature. It deals damage equal to its power to its controller."
  if (/^Tap target untapped creature\. It deals damage equal to its power to its controller\.$/i.test(s)) {
    const a = compileFn('Tap target untapped creature.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'tap' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target') return null;
    return done([a.effects[0], { kind: 'b146C-hits-controller', bind: a.effects[0].bind, sourceName: 'That creature' }], a.requirements);
  }

  // --- Kaervek's Purge
  if (new RegExp(`^(Destroy target creature with mana value X\\.) If that creature dies this way, ${self} deals damage equal to the creature's power to the creature's controller\\.$`, 'i').test(s)) {
    const a = compileFn('Destroy target creature with mana value X.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'destroy' || a.requirements.filter(r => r.kind === 'target').length !== 1) return null;
    return done([{ kind: 'b146C-destroy-power', bind: a.effects[0].bind, sourceName }], a.requirements);
  }

  // --- Essence Filter: "Destroy all enchantments or all nonwhite enchantments." (the player picks which)
  if ((m = s.match(/^Destroy all (enchantments|artifacts|creatures) or all non(white|blue|black|red|green) \1\.$/i))) {
    const a = compileFn(`Destroy all ${m[1]}.`, { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'zone-each' || !e.destroy || !e.filter || a.requirements.length) return null;
    const code = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[2].toLowerCase()];
    return done([{ kind: 'b146C-either', bind: 'b146Cwhich', all: e, some: { ...e, filter: `${e.filter}|noncolor:${code}` } }],
      [{ kind: 'yes-no', bind: 'b146Cwhich', label: `Destroy ALL ${m[1]}? (No: only the non${m[2].toLowerCase()} ones)` }]);
  }

  // --- Magma Mine / Heliophial / Shrine of Burning Rage: "It deals damage equal to the number of <kind> counters on it to any target." (an ability of the permanent that sacrificed itself)
  if ((m = s.match(/^It deals damage equal to the number of ([a-z+\/0-9-]+) counters on it to any target\.$/i)) && !/^[+-]/.test(m[1])) {
    const a = compileFn(`This artifact deals damage equal to the number of ${m[1]} counters on it to any target.`, { sourceName });
    if (ok(a) && a.effects.length === 2 && a.effects[0].kind === 'set-x' && a.effects[0].amount?.kind === 'b101-source-counters' && a.effects[1].kind === 'damage') return a;
    return null;
  }

  // --- Pah-Wraith: "Creatures you control get +X/+0 until end of turn, where X is the number of differently named lands you control."
  if ((m = s.match(/^Creatures you control get \+X\/\+0 until end of turn, where X is the number of (differently named lands you control)\.$/i))) {
    const a = compileFn('Creatures you control get +X/+0 until end of turn, where X is the number of Forests you control.', { sourceName });
    const b = compileFn(`Draw X cards, where X is the number of ${m[1]}.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 2 || a.effects[0].kind !== 'set-x' || a.effects[1].kind !== 'pump-each' || b.effects[0]?.kind !== 'set-x' || !b.effects[0].amount?.distinctNames) return null;
    return done([b.effects[0], a.effects[1]]);
  }

  // --- Auriok Survivors: "[You may ]return target Equipment card from your graveyard to the battlefield. If you do, you may attach it to this creature."
  if ((m = s.match(/^((?:You may r|R)eturn target Equipment card from your graveyard to the battlefield\.) If you do, you may attach it to (?:this creature|SELFNAME|this permanent)\.$/i))) {
    const a = compileFn(cap(m[1]), { sourceName });
    const ret = a?.effects?.find(e => e.kind === 'return-from-graveyard');
    if (!ok(a) || !ret || ret.to !== 'battlefield' || a.effects.some(e => !['condition', 'return-from-graveyard'].includes(e.kind))) return null;
    const mayBind = a.effects.find(e => e.kind === 'condition' && e.test === 'chosen')?.bind || null;
    return done([...a.effects, { kind: 'b146C-attach-returned', bind: ret.bind, mayBind, askBind: 'b146Cattach' }],
      [...a.requirements, { kind: 'yes-no', bind: 'b146Cattach', label: `Attach the returned Equipment to ${sourceName}?` }]);
  }
  return null;
}

const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const creatureNow = (game, c) => /\bCreature\b/.test(definitionFor(game, c)?.typeLine || '');

/** run: (effects, playerId?, extraBindings?) => notes (effects.js applyEffectsUnsafe) */
export function applyB146C(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b146C-')) return false;

  if (k === 'b146C-either') {
    notes.push(...run([bindings[effect.bind] ? effect.all : effect.some]));
    return true;
  }

  if (k === 'b146C-attach-returned') {
    const id = bindings[effect.bind];
    const hit = id ? locateCardInGame(game, id) : null;
    const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    const returned = (effect.mayBind ? !!bindings[effect.mayBind] : true) && hit && hit.zone === 'battlefield' && /\bEquipment\b/.test(definitionFor(game, hit.card)?.typeLine || '');
    if (!returned) { bindings.__notDone = true; notes.push('No Equipment came back, so nothing is attached.'); return true; }
    if (!bindings[effect.askBind]) return true;
    if (!src || src.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield, so the Equipment is not attached.'); return true; }
    notes.push(...run([{ kind: 'attach', equipmentId: hit.card.instanceId, creatureId: src.card.instanceId }]));
    return true;
  }

  if (k === 'b146C-cant') {
    let n = 0;
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      if (!creatureNow(game, c)) continue;
      const d = definitionFor(game, c);
      const hit = effect.pred === 'tough>power'
        ? Number(effectiveToughness(c, d, game)) > Number(effectivePower(c, d, game))
        : effect.pred === 'mv=X' ? Number(d?.manaValue ?? d?.cmc ?? 0) === Math.max(0, Number(bindings.X) || 0) : false;
      if (!hit) continue;
      c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'combat-restriction', restriction: effect.restriction, expires: 'cleanup' }]; n++;
    }
    notes.push(`${n} creature${n === 1 ? '' : 's'} can't ${effect.restriction === 'cant-block' ? 'block' : 'attack or block'} this turn.`);
    return true;
  }

  if (k === 'b146C-rays') {
    const color = String(bindings[effect.colorBind] || '').toUpperCase();
    if (!color) { notes.push('No color was chosen.'); return true; }
    for (const p of (game.players || []).filter(q => !q.eliminated)) {
      const n = (p.deck?.battlefield || []).filter(c => creatureNow(game, c) && (definitionFor(game, c)?.colors || []).includes(color)).length;
      if (!n) continue;
      bindings.__b146t = p.playerId;
      notes.push(...run([{ kind: 'damage', amount: n, bind: '__b146t', sourceName: effect.sourceName }]));
    }
    delete bindings.__b146t;
    return true;
  }

  if (k === 'b146C-owner-token') {
    const id = bindings[effect.bind];
    const before = id ? locateCardInGame(game, id) : null;
    const owner = before?.card?.ownerId || before?.player?.playerId || null;
    notes.push(...run([effect.first]));
    const after = id ? locateCardInGame(game, id) : null;
    if (owner && after && after.zone === 'exile' && playerOf(game, owner)) notes.push(...run(effect.token, owner));
    else notes.push('The card was not exiled, so no token is created.');
    return true;
  }

  if (k === 'b146C-random-damage') {
    const me = playerOf(game, controllerId);
    const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    const source = { colors: src ? (definitionFor(game, src.card)?.colors || []) : [] };
    const pool = [];
    for (const p of (game.players || []).filter(q => !q.eliminated)) {
      if (canTargetPlayer(game, p, me, source)) pool.push(p.playerId);
      for (const c of p.deck?.battlefield || []) if (/\b(?:Creature|Planeswalker|Battle)\b/.test(definitionFor(game, c)?.typeLine || '') && canTarget(game, c, me, source)) pool.push(c.instanceId);
    }
    if (!pool.length) { notes.push('There was no legal target.'); return true; }
    bindings.__b146t = pool[Math.floor(Math.random() * pool.length)];
    notes.push(...run([{ kind: 'damage', amount: effect.amount, bind: '__b146t', sourceName: effect.sourceName }]));
    delete bindings.__b146t;
    return true;
  }

  if (k === 'b146C-hits-controller') {
    const hit = bindings[effect.bind] ? locateCardInGame(game, bindings[effect.bind]) : null;
    if (!hit || hit.zone !== 'battlefield' || !creatureNow(game, hit.card)) { notes.push('That creature is no longer there, so it deals no damage.'); return true; }
    const owner = hit.card.controllerId || hit.player?.playerId;
    const power = Math.max(0, Number(effectivePower(hit.card, definitionFor(game, hit.card), game)) || 0);
    if (!owner || !power) return true;
    const outer = bindings.sourceId;
    bindings.sourceId = hit.card.instanceId; bindings.__b146t = owner;
    try { notes.push(...run([{ kind: 'damage', amount: power, bind: '__b146t', sourceName: effect.sourceName }], owner)); }
    finally { bindings.sourceId = outer; delete bindings.__b146t; }
    return true;
  }

  if (k === 'b146C-destroy-power') {
    const id = bindings[effect.bind];
    const hit = id ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer there.'); return true; }
    const owner = hit.card.controllerId || hit.player?.playerId;
    const power = Math.max(0, Number(effectivePower(hit.card, definitionFor(game, hit.card), game)) || 0);
    notes.push(...run([{ kind: 'destroy', bind: effect.bind }]));
    const after = locateCardInGame(game, id);
    const died = after ? after.zone === 'graveyard' : !!hit.card.token;   // a token that was destroyed is gone; exile or hand is not "dies"
    if (died && owner && power) { bindings.__b146t = owner; notes.push(...run([{ kind: 'damage', amount: power, bind: '__b146t', sourceName: effect.sourceName }])); delete bindings.__b146t; }
    return true;
  }
  return false;
}
