// Phase 14 batch 42 (agent B, second pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Thieving Amalgam: "you manifest the top card of that player's library" (that player = the opponent whose upkeep it is)
//  - Doomsday Excruciator: "If it was cast, each player exiles all but the bottom six cards of their library face down."
//  - Great Unclean One: "each opponent loses 2 life. Then for each opponent who has less life than you, create a … token"
//  - Ruinous Intrusion: "Exile target artifact or enchantment. Put X +1/+1 counters on target creature you control, where X is the
//    mana value of the permanent exiled this way."
//  - Anikthea: exile up to one target non-Aura enchantment card from your graveyard; a token copy that is a 3/3 black Zombie creature
//  - Glamdring: "you may cast an instant or sorcery spell from your hand with mana value ≤ that damage without paying its mana cost"
//  - Sarkhan the Masterless: "each planeswalker you control becomes a 4/4 red Dragon creature and gains flying" until end of turn;
//    "each Dragon you control deals 1 damage to that creature" (every Dragon is the damage source)
//  - Chainer, Dementia Master: "Put target creature card from a graveyard onto the battlefield under your control. That creature is black and is a Nightmare in addition to its other creature types."
//  - Chainer's static "All Nightmares get +1/+1" (allAnthemB152B, read by combat.js; staticAutoB152B tells the audit)
//  - Brood Sliver: "its controller may create a … token" (the controller of the creature that dealt the damage, not the damaged player)
import { definitionFor, locateCardInGame, moveCard, cardMatchesFilter } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB152B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Thieving Amalgam (the upkeep's player is the trigger's player, as for Orochi Soul-Reaver)
  if (/^you manifest the top card of that player'?s library\.?$/i.test(s)) return done([{ kind: 'b151B-manifest-theirs' }]);
  // --- Doomsday Excruciator
  if ((m = s.match(/^if it was cast, each player exiles all but the bottom (one|two|three|four|five|six|seven|eight|nine|ten) cards? of their library face down\.?$/i))) {
    const c = compileFn('If it was cast, draw a card.', { sourceName });
    if (!ok(c) || c.effects.length !== 2 || c.effects[0].kind !== 'condition' || c.effects[0].test !== 'b110-card-flag' || c.effects[0].flag !== 'wasCast' || c.effects[0].skip !== 1) return null;
    return done([c.effects[0], { kind: 'b152B-exile-all-but-bottom', keep: NUMW[m[1].toLowerCase()] }]);
  }
  // --- Great Unclean One
  if ((m = s.match(/^each opponent loses (\d+) life\. then for each opponent who has less life than you, (create [^.]+?token[^.]*?)\.?$/i))) {
    const a = compileFn(`Each opponent loses ${m[1]} life.`, { sourceName }), t = compileFn(`${m[2]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'life' || !ok(t) || t.effects.length !== 1 || t.effects[0].kind !== 'create-token' || t.effects[0].forPlayerBind || t.requirements.length || a.requirements.length) return null;
    return done([a.effects[0], { kind: 'b152B-per-opponent-less-life', then: t.effects }]);
  }
  // --- Ruinous Intrusion
  if ((m = s.match(/^exile (target artifact or enchantment)\. put x \+1\/\+1 counters on (target creature you control), where x is the mana value of the permanent exiled this way\.?$/i))) {
    const a = compileFn(`Exile ${m[1]}.`, { sourceName }), b = compileFn(`Put a +1/+1 counter on ${m[2]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'exile' || a.requirements.length !== 1 || !ok(b) || b.effects.length !== 1 || b.effects[0].kind !== 'counter' || b.requirements.length !== 1) return null;
    const r1 = a.requirements[0], r2 = { ...b.requirements[0], bind: 'b152Btarget1' };
    if (r1.bind !== a.effects[0].bind || r1.bind === r2.bind) return null;
    return done([a.effects[0], { kind: 'b152B-counters-exiled-mv', bind: r2.bind, exiledBind: r1.bind }], [r1, r2]);
  }
  // --- Anikthea
  if ((m = s.match(/^exile up to one target (non-aura enchantment card from your graveyard)\. create a token that'?s a copy of that card, except it'?s a (\d+)\/(\d+) black (Zombie) creature in addition to its other types\.?$/i))) {
    const a = compileFn(`Exile target ${m[1]}. Create a token that's a copy of that card.`, { sourceName });
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'move-zone' || a.effects[0].to !== 'exile' || a.effects[1].kind !== 'copy-of' || a.requirements.length !== 1 || a.requirements[0].kind !== 'graveyard-target' || a.requirements[0].bind !== a.effects[0].bind) return null;
    const req = { ...a.requirements[0], optional: true, label: 'up to one target non-Aura enchantment card from your graveyard' };
    return done([{ kind: 'b152B-copy-as', exile: a.effects[0], copy: a.effects[1], power: Number(m[2]), toughness: Number(m[3]), subtype: m[4], exiledBind: a.effects[0].bind }], [req]);
  }
  // --- Glamdring: the damage is the trigger's amount (same wording as Minn, Wily Illusionist)
  if (/^(?:you may )?cast an instant or sorcery spell from your hand with mana value less than or equal to that damage without paying its mana cost\.?$/i.test(s)) {
    const a = compileFn('You may cast an instant or sorcery spell with mana value 3 or less from your hand without paying its mana cost.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'free-cast-hand' || a.requirements.length !== 1 || a.requirements[0].kind !== 'hand-card' || a.requirements[0].bind !== a.effects[0].bind || !/with mana value 3 or less$/.test(a.requirements[0].fitsWords || '')) return null;
    const req = { ...a.requirements[0], fitsWords: 'instant or sorcery with mana value EVENTAMOUNT or less', label: 'an instant or sorcery card with mana value up to the damage dealt, to cast free' };
    return done(a.effects, [req]);
  }
  // --- Sarkhan the Masterless +1
  if ((m = s.match(/^until end of turn, each planeswalker you control becomes an? (\d+)\/(\d+) (white|blue|black|red|green) ([A-Z][a-z]+) creature and gains (flying)\.?$/i)) && CREATURE_TYPES.includes(m[4])) {
    const a = compileFn(`Until end of turn, each land you control becomes a ${m[1]}/${m[2]} ${m[3]} ${m[4]} creature with ${m[5]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'animate-each' || a.effects[0].filter !== 'land' || a.effects[0].scope !== 'you' || a.effects[0].expires !== 'cleanup' || a.requirements.length) return null;
    return done([{ ...a.effects[0], filter: 'planeswalker' }]);
  }
  // --- Sarkhan the Masterless: each Dragon deals damage to the attacking creature (eventCard)
  if ((m = s.match(/^each ([A-Z][a-z]+) you control deals (\d+) damage to that creature\.?$/)) && CREATURE_TYPES.includes(m[1]))
    return done([{ kind: 'b152B-each-deal', filter: m[1].toLowerCase(), amount: Number(m[2]), sourceName }]);
  // --- Chainer, Dementia Master: the returned creature becomes black (its colours are replaced) and gains a subtype (permanently)
  if ((m = s.match(/^put target creature card from a graveyard onto the battlefield under your control\. that creature is (white|blue|black|red|green) and is an? ([A-Z][a-z]+) in addition to its other creature types\.?$/i)) && CREATURE_TYPES.includes(m[2])) {
    const a = compileFn('Put target creature card from a graveyard onto the battlefield under your control.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'return-from-graveyard' || a.effects[0].to !== 'battlefield' || a.requirements.length !== 1) return null;
    const COL = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
    return done([a.effects[0], { kind: 'animate', bind: '__lastMade', power: null, toughness: null, addTypes: [], subtypes: [m[2]], keywords: [], colors: [COL[m[1].toLowerCase()]], expires: null, typeOnly: true, subtypeOnly: true }], a.requirements);
  }
  // --- Brood Sliver: "its controller may create a … token" (Edric-style: the creature's controller decides and gets the token)
  if ((m = s.match(/^(?:its|that creature'?s) controller may (create [^.]+? tokens?)\.?$/i))) {
    const a = compileFn(`Its controller ${m[1].replace(/^create/i, 'creates')}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'create-token' || a.effects[0].forPlayerBind !== 'eventController' || a.requirements.length) return null;
    return done([{ kind: 'condition', test: 'chosen', bind: 'b152Bmay0', skip: 1 }, a.effects[0]], [{ kind: 'b49-they-may', bind: 'b152Bmay0', playerBind: 'eventController', label: 'Create the token?', biggest: false }]);
  }
  return null;
}

export function applyB152B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const controller = (game.players || []).find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b152B-exile-all-but-bottom': {
      for (const p of game.players || []) {
        if (p.eliminated) continue;
        const lib = p.deck?.remainingLibrary || [];
        const cut = lib.slice(0, Math.max(0, lib.length - effect.keep));
        for (const c of cut) { c.faceDownExile = true; moveCard(game, c.instanceId, 'exile', { onEvent: emit }); }
        notes.push(`${p.displayName} exiles ${cut.length} card${cut.length === 1 ? '' : 's'} from their library face down.`);
      }
      return true;
    }
    case 'b152B-per-opponent-less-life': {
      const mine = Number(controller?.life || 0);
      const n = (game.players || []).filter(p => !p.eliminated && p.playerId !== controllerId && Number(p.life || 0) < mine).length;
      notes.push(`${n} opponent${n === 1 ? ' has' : 's have'} less life than ${controller?.displayName || 'you'}.`);
      for (let i = 0; i < n; i++) notes.push(...applyFx(effect.then));
      return true;
    }
    case 'b152B-counters-exiled-mv': {
      const gone = locateCardInGame(game, bindings[effect.exiledBind]);
      const target = locateCardInGame(game, bindings[effect.bind]);
      if (!gone || gone.zone !== 'exile') { notes.push('Nothing was exiled, so no counters are put.'); return true; }
      const d = definitionFor(game, gone.card);
      const mv = gone.card.isToken ? 0 : Number(d?.manaValue ?? d?.cmc ?? 0);
      if (!target || target.zone !== 'battlefield') { notes.push('The target creature is gone.'); return true; }
      if (mv > 0) notes.push(...applyFx([{ kind: 'counter', bind: effect.bind, counter: '+1/+1', amount: mv }]));
      else notes.push('The exiled permanent had mana value 0.');
      return true;
    }
    case 'b152B-copy-as': {
      const id = bindings[effect.exiledBind];
      const hit0 = id ? locateCardInGame(game, id) : null;
      if (!hit0 || hit0.zone !== 'graveyard') { notes.push('No card was chosen, so nothing is exiled or copied.'); return true; }
      notes.push(...applyFx([effect.exile]));
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'exile') { notes.push('The card was not exiled, so no token is created.'); return true; }
      const before = (bindings.lastCreated || []).length;
      notes.push(...applyFx([{ ...effect.copy, bind: effect.exiledBind }]));
      const made = (bindings.lastCreated || []).slice(before)[0];
      if (!made) return true;
      bindings.__b152Bmade = made;
      notes.push(...applyFx([{ kind: 'animate', bind: '__b152Bmade', power: effect.power, toughness: effect.toughness, addTypes: ['Creature'], subtypes: [effect.subtype], keywords: [], colors: ['B'], expires: null }]));
      return true;
    }
    case 'b152B-each-deal': {
      const victim = bindings.eventCard ? locateCardInGame(game, bindings.eventCard) : null;
      if (!victim || victim.zone !== 'battlefield') { notes.push('The creature is gone.'); return true; }
      const srcs = (controller?.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, effect.filter));
      const keep = bindings.sourceId;
      for (const c of srcs) {
        bindings.sourceId = c.instanceId;
        notes.push(...applyFx([{ kind: 'damage', targetId: victim.card.instanceId, amount: effect.amount, sourceName: definitionFor(game, c)?.name || 'A Dragon' }]));
      }
      bindings.sourceId = keep;
      if (!srcs.length) notes.push('No creature of that type to deal damage.');
      return true;
    }
    default: return false;
  }
}

// --- "All Nightmares get +1/+1": every creature of that type, whoever controls it (combat.js adds this to its anthems)
const ANTHEM_ALL = /^All ([A-Z][a-z]+) get ([+-]\d+)\/([+-]\d+)\.?$/;
function singularB152B(w) {
  for (const c of [w.replace(/ves$/, 'f'), w.replace(/ves$/, 'fe'), w.replace(/ies$/, 'y'), w.replace(/es$/, ''), w.replace(/s$/, '')]) if (c !== w && CREATURE_TYPES.includes(c)) return c;
  return null;
}
export function staticAutoB152B(line) {
  const m = String(line || '').replace(/\([^()]*\)/g, '').trim().match(ANTHEM_ALL);
  return !!(m && singularB152B(m[1]));
}
export function allAnthemB152B(game, card) {
  const out = { power: 0, toughness: 0 };
  const d = game && card ? definitionFor(game, card) : null;
  if (!d || !/\bCreature\b/.test(String(d.typeLine || '').split('—')[0])) return out;
  const subs = String(d.typeLine || '').split('—')[1] || '', changeling = /\bChangeling\b/.test(String(d.oracleText || '')) || (d.keywords || []).some(k => /^changeling$/i.test(k));
  for (const p of game.players || []) for (const source of p.deck?.battlefield || []) {
    const text = String(definitionFor(game, source)?.oracleText || '');
    if (!/^All [A-Z]/m.test(text)) continue;
    for (const l of text.split('\n')) {
      const m = l.replace(/\([^()]*\)/g, '').trim().match(ANTHEM_ALL), one = m && singularB152B(m[1]);
      if (one && (changeling || new RegExp(`\\b${one}\\b`).test(subs))) { out.power += Number(m[2]); out.toughness += Number(m[3]); }
    }
  }
  return out;
}
