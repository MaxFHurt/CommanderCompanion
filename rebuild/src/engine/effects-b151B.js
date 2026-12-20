// Phase 14 batch 41 (agent B, second pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Karazikar: "you and the attacking player each draw a card and lose 1 life" (the attacking player is the trigger's player)
//  - Amalia Benavides Aguirre: "SELF explores. Then destroy all other creatures if its power is exactly 20." (its power after exploring)
//  - Heirloom Blade: reveal until a creature card that shares a creature type with the creature that died; it goes to hand, the rest to the bottom
//  - Apex of Power: "If this spell was cast from your hand, add ten mana of any one color." (number words above three)
//  - Banefire: "If X is 5 or more, this spell can't be countered and the damage can't be prevented."
//    (transactions.js marks the spell uncounterable; the damage is unpreventable only when X is 5 or more)
//  - Minn, Wily Illusionist: put a permanent card (not an Aura) with mana value ≤ the dead creature's power from hand onto the battlefield
//  - Azure Beastbinder: up to one target artifact/creature/planeswalker loses all abilities until your next turn; a creature also has base 2/2
//  - Orochi Soul-Reaver: "create a Treasure token and manifest the top card of that player's library" (+ triggers.js: one trigger per damaged player)
//  - Scroll of Fate: "Manifest a card from your hand."
import { definitionFor, locateCardInGame, moveCard, catalogHelpers as H } from './effects.js';
import { effectivePower } from './combat.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NUMW = { four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB151B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const self = `(?:${esc(sourceName)}|this creature|this permanent)`;
  // --- Karazikar: the attacking player is the trigger's player (eventPlayer)
  if (/^you and the attacking player each draw a card and lose 1 life\.?$/i.test(s)) {
    const a = compileFn('Draw a card. You lose 1 life.', { sourceName }), b = compileFn('That player draws a card. That player loses 1 life.', { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 2 || b.effects.length !== 2 || a.requirements.length || b.requirements.length) return null;
    if (!b.effects.every(e => e.forPlayerBind === 'eventPlayer') || a.effects.some(e => e.forPlayerBind)) return null;
    return done([a.effects[0], a.effects[1], b.effects[0], b.effects[1]]);
  }
  // --- Amalia Benavides Aguirre
  if ((m = s.match(new RegExp(`^(${self}) explores\\. then destroy all other creatures if its power is exactly (\\d+)\\.?$`, 'i')))) {
    const a = compileFn(`${m[1]} explores.`, { sourceName }), d = compileFn('Destroy all other creatures.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'explore' || a.effects[0].bind !== 'sourceId' || !ok(d) || d.effects.length !== 1 || d.requirements.length) return null;
    return done([a.effects[0], { kind: 'b151B-destroy-if-power', n: Number(m[2]), then: d.effects }], a.requirements);
  }
  // --- Heirloom Blade
  if (/^(?:you may )?reveal cards from the top of your library until you reveal a creature card that shares a creature type with it\. put that card into your hand and the rest on the bottom of your library in a random order\.?$/i.test(s))
    return done([{ kind: 'b151B-reveal-shares' }]);
  // --- Apex of Power: "add ten mana of any one color" (the older reader knows two and three)
  if ((m = s.match(/\badd (four|five|six|seven|eight|nine|ten) mana of any one colou?r\b/i)) && /^(?:.*\. )?if this spell was cast from your hand, add \w+ mana of any one color\.?$/i.test(s)) {
    const n = NUMW[m[1].toLowerCase()];
    const a = compileFn(s.replace(m[0], 'add three mana of any one color'), { sourceName });
    const at = a?.effects?.findIndex(e => e.kind === 'add-mana');
    if (!ok(a) || at < 0 || a.effects[at].amount !== 3 || a.effects[at - 1]?.kind !== 'condition' || a.effects[at - 1].test !== 'b113-cast-from' || a.effects[at - 1].zone !== 'hand') return null;
    const effects = a.effects.map((e, i) => (i === at ? { ...e, amount: n } : e));
    return done(effects, a.requirements);
  }
  // --- Banefire
  if ((m = s.match(/^(.+?) deals X damage to any target\. if X is 5 or more, this spell can'?t be countered and the damage can'?t be prevented\.?$/i)) && (m[1] === sourceName || /^this spell$/i.test(m[1]))) {
    const a = compileFn(`${m[1]} deals X damage to any target.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'damage' || a.effects[0].amount !== 'X') return null;
    return done([{ kind: 'b151B-unpreventable-x', on: true, min: 5 }, a.effects[0], { kind: 'b151B-unpreventable-x', on: false }], a.requirements);
  }
  // --- Minn, Wily Illusionist: the creature's power is the trigger's amount (ops.js), Auras stay out (they would enter attached to nothing)
  if (/^(?:you may )?put a permanent card with mana value less than or equal to that creature'?s power from your hand onto the battlefield\.?$/i.test(s))
    return done([{ kind: 'hand-to-battlefield', bind: 'b151Bhand0', optionalTarget: true }], [{ kind: 'hand-card', bind: 'b151Bhand0', fitsWords: 'nonaura permanent with mana value EVENTAMOUNT or less', label: 'a permanent card (not an Aura) with mana value up to that creature\'s power' }]);
  // --- Azure Beastbinder
  if ((m = s.match(/^up to one target (artifact, creature, or planeswalker) an opponent controls loses all abilities until your next turn\. if it'?s a creature, it also has base power and toughness (\d+)\/(\d+) until your next turn\.?$/i))) {
    const a = compileFn(`Destroy up to one target ${m[1]} an opponent controls.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'destroy' || a.requirements.length !== 1 || a.requirements[0].bind !== a.effects[0].bind || !a.requirements[0].optional) return null;
    return done([{ kind: 'b151B-lose-abilities', bind: a.effects[0].bind, power: Number(m[2]), toughness: Number(m[3]) }], a.requirements);
  }
  // --- Orochi Soul-Reaver: the player dealt combat damage is the trigger's player; I manifest the top card of THEIR library
  if (/^create a treasure token and manifest the top card of that player'?s library\.?$/i.test(s)) {
    const a = compileFn('Create a Treasure token.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'create-token' || a.requirements.length) return null;
    return done([a.effects[0], { kind: 'b151B-manifest-theirs' }]);
  }
  // --- Scroll of Fate
  if (/^manifest a card from your hand\.?$/i.test(s))
    return done([{ kind: 'b151B-manifest-hand', bind: 'b151Bhand0' }], [{ kind: 'hand-card', bind: 'b151Bhand0', label: 'a card from your hand to manifest' }]);
  return null;
}

const subtypes = tl => String(tl || '').split('—')[1]?.trim().split(/\s+/).filter(Boolean) || [];
const isChangeling = d => /\bchangeling\b/i.test(`${(d?.keywords || []).join(' ')} ${d?.oracleText || ''}`);

export function applyB151B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const controller = (game.players || []).find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b151B-destroy-if-power': {
      const hit = locateCardInGame(game, bindings.sourceId);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The creature is gone: nothing is destroyed.'); return true; }
      const d = definitionFor(game, hit.card), p = Number(effectivePower(hit.card, d, game));
      if (p !== effect.n) { notes.push(`${d?.name || 'The creature'} has power ${p}, not exactly ${effect.n}.`); return true; }
      notes.push(...applyFx(effect.then));
      return true;
    }
    case 'b151B-reveal-shares': {
      const lib = controller?.deck?.remainingLibrary || [];
      const dead = bindings.eventCard ? definitionFor(game, locateCardInGame(game, bindings.eventCard)?.card) : null;
      const deadTypes = subtypes(bindings.eventTypeLine || dead?.typeLine), deadChange = isChangeling(dead) && /\bCreature\b/.test(bindings.eventTypeLine || dead?.typeLine || '');
      const shares = d => {
        if (!/\bCreature\b/.test(String(d?.typeLine || ''))) return false;
        const mine = subtypes(d.typeLine);
        if (deadChange) return mine.length > 0 || isChangeling(d);
        return (isChangeling(d) && deadTypes.length > 0) || mine.some(t => deadTypes.includes(t));
      };
      const revealed = []; let found = null;
      for (const c of lib) { revealed.push(c); if (shares(definitionFor(game, c))) { found = c; break; } }
      const rest = revealed.filter(c => c !== found);
      if (found) moveCard(game, found.instanceId, 'hand', { onEvent: emit });
      for (const c of rest) { const k = lib.indexOf(c); if (k >= 0) lib.splice(k, 1); }
      for (let j = rest.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [rest[j], rest[k]] = [rest[k], rest[j]]; }
      lib.push(...rest);
      bindings.lastMoved = found ? [found.instanceId] : [];
      notes.push(`${controller?.displayName || 'A player'} reveals ${revealed.length} card${revealed.length === 1 ? '' : 's'}${found ? ` and puts ${definitionFor(game, found)?.name || 'a creature card'} into their hand` : ' and finds no creature sharing a type'}.`);
      return true;
    }
    case 'b151B-unpreventable-x': {
      if (effect.on) {
        if (Number(bindings.X || 0) >= effect.min) { bindings.__b151BUnprev = true; applyFx([{ kind: 'b118B-unpreventable', on: true }]); }
      } else if (bindings.__b151BUnprev) { bindings.__b151BUnprev = false; applyFx([{ kind: 'b118B-unpreventable', on: false }]); }
      return true;
    }
    case 'b151B-lose-abilities': {
      const hit = bindings[effect.bind] ? locateCardInGame(game, bindings[effect.bind]) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('No permanent was chosen.'); return true; }
      const expires = `turn-start:${controllerId}`, d = definitionFor(game, hit.card);
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', loseAbilities: true, addTypes: [], subtypes: [], keywords: [], colors: null, expires }];
      if (/\bCreature\b/.test(String(d?.typeLine || ''))) hit.card.temporaryEffects.push({ kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, power: effect.power, toughness: effect.toughness, expires });
      notes.push(`${d?.name || 'The permanent'} loses all abilities until your next turn${/\bCreature\b/.test(String(d?.typeLine || '')) ? ` and has base power and toughness ${effect.power}/${effect.toughness}` : ''}.`);
      return true;
    }
    case 'b151B-manifest-theirs': {
      const victim = (game.players || []).find(p => p.playerId === bindings.eventPlayer);
      const pick = victim?.deck?.remainingLibrary?.[0];
      if (!victim || !pick) { notes.push('There is no card to manifest.'); return true; }
      const d = definitionFor(game, pick);
      moveCard(game, pick.instanceId, 'battlefield', { controllerId, onEvent: emit });
      const now = locateCardInGame(game, pick.instanceId)?.card || pick;
      bindings.lastCreated = [...(bindings.lastCreated || []), pick.instanceId];
      game.cardDefinitions['face-down-2-2'] = game.cardDefinitions['face-down-2-2'] || H.faceDown();
      now.realDefinitionId = now.definitionId; now.definitionId = 'face-down-2-2'; now.faceDownKind = 'manifest';
      now.castFlags = { turnUpCost: /\bCreature\b/.test(d?.typeLine || '') ? d?.manaCost || null : null };
      notes.push(`${controller?.displayName || 'A player'} manifests the top card of ${victim.displayName}'s library.`);
      return true;
    }
    case 'b151B-manifest-hand': {
      const id = bindings[effect.bind], i = controller?.deck?.hand?.findIndex(c => c.instanceId === id);
      if (id == null || i == null || i < 0) { notes.push('No card was manifested.'); return true; }
      const real = controller.deck.hand[i], d = definitionFor(game, real);
      moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
      const now = locateCardInGame(game, id)?.card || real;
      bindings.lastCreated = [...(bindings.lastCreated || []), id];
      game.cardDefinitions['face-down-2-2'] = game.cardDefinitions['face-down-2-2'] || H.faceDown();
      now.realDefinitionId = now.definitionId; now.definitionId = 'face-down-2-2'; now.faceDownKind = 'manifest';
      now.castFlags = { turnUpCost: /\bCreature\b/.test(d?.typeLine || '') ? d?.manaCost || null : null };
      notes.push(`${controller.displayName} manifests a card from their hand.`);
      return true;
    }
    default: return false;
  }
}
