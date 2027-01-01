// Card rules batch 103 (agent C): by-hand cards from the popularity list (tests/node/b413.mjs).
// God-Pharaoh's Gift, Atemsis, Slimefoot and Squee, Wrath of the Skies, Saheeli, Radiant Creator, Indoraptor,
// Biting-Palm Ninja, Quest for Ula's Temple, Furygale Flocking, Yidris, Under the Skin, Fix What's Broken, Ghouls' Night Out,
// The Eagles Are Coming!, One Last Job, Dead Man's Chest, Inside Information (Let's Play a Game: abilities.js / ops.js).
// Every reader matches its whole wording, so none can take over another card's line. Choices made as a spell or ability
// resolves are asked by gatherB213C (hooked in ops.js).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { manaValueOf } from './entry.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\u2019/g, "'").replace(/\u2014/g, '-').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const head = d => String(d?.typeLine || '').split(' // ')[0].split('\u2014')[0];
const subs = d => String(d?.typeLine || '').split(' // ')[0].split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const QUEST_TYPES = /\b(?:Kraken|Leviathan|Octopus|Serpent)\b/;

export function wholeB213C(text, c) {
  const l = norm(text).toLowerCase();
  // God-Pharaoh's Gift
  if (/^(?:you may )?exile a creature card from your graveyard\. if you do, create a token that's a copy of that card, except it's a 4\/4 black zombie\. it gains haste until end of turn$/.test(l))
    return done([{ kind: 'b213C-gift', bind: 'gift213C' }]);
  // Atemsis, All-Seeing
  if (/^(?:you may )?reveal your hand\. if cards with at least six different mana values are revealed this way, that player loses the game$/.test(l))
    return done([{ kind: 'b213C-atemsis', bind: 'atemsis213C' }]);
  // Slimefoot and Squee
  if (/^return this card (?:from your graveyard )?and up to one other target creature card from your graveyard to the battlefield(?:\. activate only as a sorcery)?$/.test(l)) {
    const a = c('Return up to one target creature card from your graveyard to the battlefield.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'return-from-graveyard' || a.requirements.length !== 1) return null;
    return done([{ kind: 'b213C-return-pair', bind: a.effects[0].bind }], [{ ...a.requirements[0], excludeBind: 'sourceId', label: 'up to one other target creature card in your graveyard' }]);
  }
  // Wrath of the Skies
  if (l === 'you get x {e}, then you may pay any amount of {e}. destroy each artifact, creature, and enchantment with mana value less than or equal to the amount of {e} paid this way'
    || l === 'you get x {e} , then you may pay any amount of {e}. destroy each artifact, creature, and enchantment with mana value less than or equal to the amount of {e} paid this way') {
    const a = c('You get X {E}.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'player-counter') return null;
    return done([a.effects[0], { kind: 'b213C-wrath', bind: 'wrath213C' }], a.requirements);
  }
  // Saheeli, Radiant Creator
  if (l === "you may pay {e}{e}{e}. when you do, create a token that's a copy of target permanent you control, except it's a 5/5 artifact creature in addition to its other types and has haste. sacrifice it at the beginning of the next end step") {
    const a = c("You may pay {E}{E}{E}. When you do, create a token that's a copy of target permanent you control, except it has haste. Sacrifice it at the beginning of the next end step.");
    const i = ok(a) ? a.effects.findIndex(e => e.kind === 'copy-token') : -1;
    if (i < 0 || a.effects[0]?.kind !== 'may-pay' || a.effects.at(-1)?.kind !== 'delay') return null;
    const effects = a.effects.map((e, n) => (n === i ? { ...e, except: { haste: true, artifact: true, b150B: { creature: true, power: 5, toughness: 5 } } } : e));
    return done(effects, a.requirements);
  }
  // Indoraptor, the Perfect Hybrid
  if (l === 'choose an opponent at random. indoraptor deals damage equal to its power to that player unless they sacrifice a nontoken creature of their choice')
    return done([{ kind: 'b213C-indoraptor', bind: 'raptor213C' }]);
  // Biting-Palm Ninja
  if (/^(?:you may )?remove a menace counter from it\. when you do, that player reveals their hand and you choose a nonland card from it\. exile that card$/.test(l))
    return done([{ kind: 'b213C-palm', bind: 'palm213C' }]);
  // Quest for Ula's Temple
  if (/^(?:you may )?look at the top card of your library\. if it's a creature card, you may reveal it and put a quest counter on this enchantment$/.test(l))
    return done([{ kind: 'b213C-quest-look', bind: 'quest213C' }]);
  if (/^if there are three or more quest counters on this enchantment, (?:you may )?put a kraken, leviathan, octopus, or serpent creature card from your hand onto the battlefield$/.test(l))
    return done([{ kind: 'b213C-quest-put', bind: 'questPut213C' }]);
  // Furygale Flocking
  if (l === 'for each opponent, create two 3/3 blue and red elemental creature tokens with flying that attack that opponent this turn if able. they gain haste until end of turn') {
    const a = c('Create two 3/3 blue and red Elemental creature tokens with flying. They gain haste until end of turn.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'create-token') return null;
    return done([{ kind: 'b213C-flock', token: a.effects[0] }]);
  }
  // Yidris, Maelstrom Wielder
  if (l === 'as you cast spells from your hand this turn, they gain cascade')
    return done([{ kind: 'b213C-cascade-hand' }]);
  // Under the Skin
  if (l === 'manifest dread. you may return a permanent card from your graveyard to your hand') {
    const a = c('Manifest dread.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'manifest' || !a.effects[0].dreadBind) return null;
    return done([a.effects[0], { kind: 'b213C-skin', bind: 'skin213C', dreadBind: a.effects[0].dreadBind }], a.requirements);
  }
  // Fix What's Broken (X is the life paid as it is cast)
  if (l === 'return each artifact and creature card with mana value x from your graveyard to the battlefield')
    return done([{ kind: 'b213C-fix' }]);
  // Ghouls' Night Out
  if (l === "for each player, choose a creature card in that player's graveyard. put those cards onto the battlefield under your control. they're black zombies in addition to their other colors and types and they gain decayed")
    return done([{ kind: 'b213C-ghouls', bind: 'ghouls213C' }]);
  // The Eagles Are Coming! (castText keeps the "instead" sentence only when kicked)
  { const m = /^choose target creature you own\. (if this spell was kicked, instead choose any number of target creatures you own\. )?return each chosen creature to your hand\. at the beginning of the next upkeep, create a 4\/4 white bird soldier creature token with flying for each creature returned to your hand this way$/.exec(l);
    if (m) {
      const a = c(m[1] ? "Return any number of target creatures you own to their owner's hand." : "Return target creature you own to its owner's hand.");
      const t = c('Create a 4/4 white Bird Soldier creature token with flying.');
      const bind = a?.requirements?.[0]?.bind;
      if (!ok(a) || !ok(t) || a.requirements.length !== 1 || t.effects[0]?.kind !== 'create-token' || !bind) return null;
      return done([{ kind: 'b213C-eagles', bind, token: t.effects[0] }], a.requirements);
    } }
  // One Last Job, third mode
  if (l === 'return target aura or equipment card from your graveyard to the battlefield attached to a creature you control') {
    const a = c('Return target Aura or Equipment card from your graveyard to the battlefield.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'return-from-graveyard' || a.requirements.length !== 1) return null;
    return done([{ kind: 'b213C-job', bind: a.effects[0].bind, hostBind: 'jobHost213C' }], a.requirements);
  }
  // Dead Man's Chest
  if (l === 'exile cards equal to its power from the top of its owner\'s library. you may cast spells from among those cards for as long as they remain exiled, and mana of any type can be spent to cast them') {
    const a = c("Exile the top three cards of that player's library. You may cast spells from among those cards for as long as they remain exiled, and mana of any type can be spent to cast them.");
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'impulse' || a.effects[1].kind !== 'b114-permit') return null;
    return done([{ kind: 'b213C-chest', then: a.effects }]);
  }
  // Inside Information
  if (l === 'exile the top x cards of target opponent\'s library. you may play those cards this turn. if you cast a spell this way, pay life equal to its mana value rather than pay its mana cost') {
    const a = c("Exile the top X cards of target opponent's library. You may play those cards this turn.");
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'impulse') return null;
    return done([{ kind: 'b213C-inside', then: a.effects[0] }], a.requirements);
  }
  return null;
}

// --- Choices made as it resolves ----------------------------------------------------------------------------------------
// Random picks are not Math.random here: the choices replay this step, so the pick is taken from the stack object's own id.
function hashB213C(game, top) {
  const s = `${top.id || ''}|${top.card?.instanceId || ''}|${game.turnNumber}|${(game.log || []).length}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}
const creaturesOf = (game, p) => (p.deck?.battlefield || []).filter(c => !c.phasedOut && isType(definitionFor(game, c), 'Creature'));
const sixValues = (game, p, sourceId) => new Set((p?.deck?.hand || []).filter(c => c.instanceId !== sourceId).map(c => manaValueOf(definitionFor(game, c)))).size >= 6;
const isPermanentCard = d => !!d && !/\b(?:Instant|Sorcery)\b/.test(head(d));

export function gatherB213C(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b213C-'))) {
    const source = top.name || top.sourceName || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: nameOf(game, c), sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, who, prompt, options, extra = {}) => ask(`b213C:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    const none = label => ({ id: 'none', label });
    const oneOrNone = (key, prompt, rows, skip) => (rows.length ? choose(key, you, prompt, [...rows.map(opt), none(skip)]) : null);
    if (e.kind === 'b213C-gift') {
      const rows = (you.deck.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature'));
      bindings[e.bind] = oneOrNone('gift', 'You may exile a creature card from your graveyard.', rows, 'Exile nothing');
    }
    if (e.kind === 'b213C-atemsis') {
      if (!sixValues(game, you, null)) continue;
      bindings[e.bind] = choose('atemsis', you, 'Your hand has six or more different mana values. Reveal it?', [{ id: 'reveal', label: 'Reveal your hand' }, none('Don\u2019t reveal')]);
    }
    if (e.kind === 'b213C-wrath') {
      const have = Number(you.counters?.energy || 0) + Math.max(0, Number(bindings.X || 0));
      bindings[e.bind] = ask('b213C:wrath', () => ({ playerId: you.playerId, cancellable: false, kind: 'number', source, title: source, prompt: `Pay any amount of energy (you will have ${have}). Artifacts, creatures and enchantments with that mana value or less are destroyed.`, min: 0, max: have }));
    }
    if (e.kind === 'b213C-indoraptor') {
      const opps = (game.players || []).filter(p => !p.eliminated && p.playerId !== you.playerId);
      if (!opps.length) continue;
      const them = opps[hashB213C(game, top) % opps.length];
      bindings.raptorPlayer213C = them.playerId;
      const rows = creaturesOf(game, them).filter(c => !c.token);
      bindings[e.bind] = rows.length ? choose('raptor', them, `${them.displayName} was chosen at random. Sacrifice a nontoken creature, or take damage from ${source}.`, [...rows.map(opt), none('Take the damage')], { private: false }) : null;
    }
    if (e.kind === 'b213C-palm') {
      const h = onField(game, bindings.sourceId), them = (game.players || []).find(p => p.playerId === bindings.eventPlayer);
      if (!h || !them || !(Number(h.card.counters?.menace || 0) > 0)) continue;
      const yes = choose('palm', you, 'Remove a menace counter from this creature?', [{ id: 'yes', label: 'Remove a counter' }, none('No')], { private: false });
      if (yes !== 'yes') continue;
      bindings.palmRemove213C = true;
      const rows = (them.deck.hand || []).filter(c => !isType(definitionFor(game, c), 'Land'));
      bindings[e.bind] = rows.length === 1 ? rows[0].instanceId : rows.length ? choose('palm-card', you, `Choose a nonland card from ${them.displayName}'s hand to exile.`, rows.map(opt)) : null;
    }
    if (e.kind === 'b213C-quest-look') {
      const card = (you.deck.remainingLibrary || [])[0];
      if (!card) continue;
      const creature = isType(definitionFor(game, card), 'Creature');
      bindings[e.bind] = choose('quest', you, `The top card of your library is ${nameOf(game, card)}.`, creature ? [{ id: 'reveal', label: 'Reveal it (quest counter)' }, none('Don\u2019t reveal')] : [none('OK')]);
    }
    if (e.kind === 'b213C-quest-put') {
      const h = locateCardInGame(game, bindings.sourceId);
      if (!h || h.zone !== 'battlefield' || Number(h.card.counters?.quest || 0) < 3) continue;
      const rows = (you.deck.hand || []).filter(c => { const d = definitionFor(game, c); return isType(d, 'Creature') && QUEST_TYPES.test(subs(d)); });
      bindings[e.bind] = oneOrNone('quest-put', 'You may put a Kraken, Leviathan, Octopus, or Serpent creature card from your hand onto the battlefield.', rows, 'Put nothing');
    }
    if (e.kind === 'b213C-ghouls') {
      const picks = [];
      for (const p of (game.players || []).filter(x => !x.eliminated)) {
        const rows = (p.deck.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature'));
        if (!rows.length) continue;
        const id = rows.length === 1 ? rows[0].instanceId : choose(`ghoul:${p.playerId}`, you, `Choose a creature card in ${p.displayName}\u2019s graveyard.`, rows.map(opt), { private: false });
        if (rows.some(c => c.instanceId === id)) picks.push(id);
      }
      bindings[e.bind] = picks;
    }
    if (e.kind === 'b213C-job') {
      const rows = creaturesOf(game, you);
      bindings[e.hostBind] = rows.length === 1 ? rows[0].instanceId : rows.length ? choose('job', you, 'Attach it to which creature you control?', rows.map(opt), { private: false }) : null;
    }
    if (e.kind === 'b213C-skin') {
      // The other card manifest dread looks at will be in the graveyard by the time of the return.
      const kept = bindings[e.dreadBind]?.manifest || bindings[e.dreadBind];   // the manifest-dread answer is {manifest: id}
      const other = (you.deck.remainingLibrary || []).slice(0, 2).filter(c => c.instanceId !== kept);
      const rows = [...(you.deck.graveyard || []), ...other].filter(c => isPermanentCard(definitionFor(game, c)));
      bindings[e.bind] = oneOrNone('skin', 'You may return a permanent card from your graveyard to your hand.', rows, 'Return nothing');
    }
  }
}

export function applyB213C(game, controllerId, effect, bindings, notes, applyFx, emit) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const inZone = (id, zone) => { const h = id && id !== 'none' && locateCardInGame(game, id); return h && h.zone === zone ? h : null; };
  switch (effect.kind) {
    case 'b213C-gift': {
      const id = bindings[effect.bind];
      if (!inZone(id, 'graveyard')) { notes.push('No card is exiled.'); break; }
      const before = (bindings.lastCreated || []).length;
      applyFx([{ kind: 'move-zone', bind: effect.bind, to: 'exile' }, { kind: 'b149C-gy-zombie-copy', bind: effect.bind }]);
      const made = (bindings.lastCreated || []).slice(before);
      if (made.length) applyFx([{ kind: 'grant-keyword', bind: 'giftToken213C', keyword: 'haste', enabled: true, expires: 'cleanup' }], { giftToken213C: made.at(-1) });
      break;
    }
    case 'b213C-atemsis': {
      if (bindings[effect.bind] !== 'reveal' || !sixValues(game, me, null)) break;
      notes.push(`${me?.displayName} reveals a hand with six or more different mana values.`);
      applyFx([{ kind: 'game-result', win: false, forPlayerBind: 'eventPlayer' }]);
      break;
    }
    case 'b213C-return-pair': {
      const id = bindings[effect.bind];
      if (inZone(bindings.sourceId, 'graveyard')) applyFx([{ kind: 'return-self-graveyard', tapped: false }]);
      if (inZone(id, 'graveyard') && id !== bindings.sourceId) applyFx([{ kind: 'return-from-graveyard', bind: effect.bind, to: 'battlefield', tapped: false }]);
      break;
    }
    case 'b213C-wrath': {
      const paid = Math.max(0, Math.min(Number(bindings[effect.bind] || 0), Number(me?.counters?.energy || 0)));
      if (me && paid) me.counters = { ...(me.counters || {}), energy: Number(me.counters.energy) - paid };
      notes.push(`${me?.displayName} pays ${paid} energy.`);
      applyFx([{ kind: 'b123B-mass', verb: 'destroy', types: ['artifact', 'creature', 'enchantment'], who: 'all', mvAtMost: paid }]);
      break;
    }
    case 'b213C-indoraptor': {
      const them = (game.players || []).find(p => p.playerId === bindings.raptorPlayer213C);
      if (!them) break;
      notes.push(`${them.displayName} is chosen at random.`);
      const picked = onField(game, bindings[effect.bind]);
      if (picked) { applyFx([{ kind: 'sacrifice-chosen', bind: 'raptorSac213C' }], { raptorSac213C: [picked.card.instanceId] }); break; }
      const h = locateCardInGame(game, bindings.sourceId);
      const power = !h ? 0 : h.zone === 'battlefield' ? effectivePower(h.card, definitionFor(game, h.card), game) : Number(h.card.lkiPowerB197A ?? definitionFor(game, h.card)?.power ?? 0);
      if (power > 0) applyFx([{ kind: 'damage', bind: 'raptorPlayer213C', amount: power }]);
      break;
    }
    case 'b213C-palm': {
      const h = onField(game, bindings.sourceId);
      if (!bindings.palmRemove213C || !h || !(Number(h.card.counters?.menace || 0) > 0)) break;
      applyFx([{ kind: 'remove-counter', bind: 'sourceId', counter: 'menace', amount: 1 }]);
      const card = inZone(bindings[effect.bind], 'hand');
      if (card) { moveCard(game, card.card.instanceId, 'exile', { onEvent: emit }); notes.push(`${nameOf(game, card.card)} is exiled from ${card.player.displayName}'s hand.`); }
      break;
    }
    case 'b213C-quest-look': {
      if (bindings[effect.bind] !== 'reveal') break;
      const card = (me?.deck?.remainingLibrary || [])[0];
      if (!card || !isType(definitionFor(game, card), 'Creature')) break;
      notes.push(`${me.displayName} reveals ${nameOf(game, card)}.`);
      if (onField(game, bindings.sourceId)) applyFx([{ kind: 'counter', bind: 'sourceId', counter: 'quest', amount: 1 }]);
      break;
    }
    case 'b213C-quest-put':
    case 'b213C-skin': {
      const back = effect.kind === 'b213C-skin';
      const hit = inZone(bindings[effect.bind], back ? 'graveyard' : 'hand');
      if (!hit) break;
      const name = nameOf(game, hit.card);
      moveCard(game, hit.card.instanceId, back ? 'hand' : 'battlefield', { controllerId, onEvent: emit });
      notes.push(back ? `${name} returns to ${me?.displayName}'s hand.` : `${me?.displayName} puts ${name} onto the battlefield.`);
      break;
    }
    case 'b213C-flock': {
      for (const p of (game.players || []).filter(x => !x.eliminated && x.playerId !== controllerId)) {
        const before = (bindings.lastCreated || []).length;
        applyFx([effect.token]);
        for (const id of (bindings.lastCreated || []).slice(before)) {
          const h = onField(game, id);
          if (h) h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'must-attack', playerId: p.playerId, expires: 'cleanup' }];
        }
      }
      break;
    }
    case 'b213C-cascade-hand': {
      if (me) me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b213C-cascade-hand', expires: 'cleanup' }];
      notes.push(`Spells ${me?.displayName} casts from hand this turn gain cascade.`);
      break;
    }
    case 'b213C-fix': {
      const x = Number(bindings.X || 0);
      const ids = (me?.deck?.graveyard || []).filter(c => { const d = definitionFor(game, c); return (isType(d, 'Artifact') || isType(d, 'Creature')) && manaValueOf(d) === x; }).map(c => c.instanceId);
      for (const id of ids) if (inZone(id, 'graveyard')) moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
      notes.push(`${ids.length} card${ids.length === 1 ? '' : 's'} with mana value ${x} return${ids.length === 1 ? 's' : ''} to the battlefield.`);
      break;
    }
    case 'b213C-ghouls': {
      const moved = [];
      for (const id of bindings[effect.bind] || []) {
        if (!inZone(id, 'graveyard')) continue;
        moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
        const h = onField(game, id);
        if (h) { h.card.decayedB213C = true; moved.push(id); }
      }
      bindings.lastMoved = moved;
      if (moved.length) applyFx([{ kind: 'b167B-zombify' }]);
      notes.push(`${moved.length} creature${moved.length === 1 ? '' : 's'} put onto the battlefield as black Zombies with decayed.`);
      break;
    }
    case 'b213C-eagles': {
      const ids = [...new Set([].concat(bindings[effect.bind] || []))];
      let back = 0;
      for (const id of ids) {
        const h = onField(game, id);
        if (!h || (h.card.ownerId || h.player.playerId) !== controllerId) continue;
        const token = !!h.card.token;
        moveCard(game, id, 'hand', { controllerId, onEvent: emit });
        if (token || inZone(id, 'hand')) back++;
      }
      // A token or a commander that did not reach the hand is not "returned to your hand" (a token does reach it first).
      if (back) applyFx([{ kind: 'delay', when: { event: 'upkeep', whose: 'any' }, effects: [{ ...effect.token, amount: back }], requirements: [] }]);
      break;
    }
    case 'b213C-job': {
      const card = inZone(bindings[effect.bind], 'graveyard');
      if (!card) break;
      const d = definitionFor(game, card.card), host = onField(game, bindings[effect.hostBind]);
      const aura = /\bAura\b/.test(subs(d));
      const fits = host && (!aura || /^Enchant creature(?: you control)?\s*(?:\(.*)?$/im.test(String(d?.oracleText || '')));
      if (aura && !fits) { notes.push(`${nameOf(game, card.card)} can\u2019t be attached to a creature you control, so it stays in the graveyard.`); break; }
      const id = card.card.instanceId;
      moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
      const now = onField(game, id);
      if (now && fits) now.card.attachedTo = host.card.instanceId;
      notes.push(`${nameOf(game, now?.card)} returns${fits ? ` attached to ${nameOf(game, host.card)}` : ''}.`);
      break;
    }
    case 'b213C-chest': {
      const dead = locateCardInGame(game, bindings.eventCard);
      const owner = dead?.card?.ownerId || dead?.player?.playerId;
      const power = dead ? Math.max(0, Number(dead.zone === 'battlefield' ? effectivePower(dead.card, definitionFor(game, dead.card), game) : dead.card.lkiPowerB197A ?? definitionFor(game, dead.card)?.power ?? 0) || 0) : 0;
      if (!owner || !power) break;
      applyFx([{ ...effect.then[0], amount: power, libPlayer: 'chestOwner213C' }, effect.then[1]], { chestOwner213C: owner });
      break;
    }
    case 'b213C-inside': {
      const all = () => (game.players || []).flatMap(p => p.deck.exile || []);
      const before = new Set(all().map(c => c.instanceId));
      applyFx([effect.then]);
      for (const card of all()) if (!before.has(card.instanceId) && card.playPermission) card.playPermission.lifeMvB213C = true;
      break;
    }
    default: break;
  }
}

/** transactions.js: Yidris gives cascade to each spell cast from hand (one instance per resolved trigger). */
export function cascadeHandB213C(player, from) {
  return from === 'hand' ? (player?.temporaryPermissions || []).filter(x => x?.kind === 'b213C-cascade-hand').length : 0;
}
