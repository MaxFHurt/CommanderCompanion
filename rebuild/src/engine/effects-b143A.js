// Phase 14 batch 33 (agent A): popular by-hand cards. All code here; effects.js has only hook lines.
//  - Death by Dragons ("Each player other than target player creates …")
//  - Blood Lust (toughness 5 or greater: +4/-4, otherwise +4/-(toughness - 1))
//  - Azorius Justiciar ("detain up to two target creatures your opponents control")
//  - Grip of Phyresis (gain control of the Equipment, make a Germ, attach that Equipment to it)
//  - Myr Servitor (each player returns all cards named <self> from their graveyard)
//  - Goblin Tinkerer (destroy an artifact; it deals damage equal to its mana value to this creature)
//  - Thran Forge (+1/+0 and becomes an artifact until end of turn)
//  - Mijae Djinn (flip a coin; on a loss remove this creature from combat and tap it)
//  - Hulkling ("if it has greater power or toughness than Hulkling": short name)
//  - Elven Warhounds ("put that creature on top of its owner's library")
//  - Renounce (sacrifice any number of permanents, gain 2 life for each)
//  - Sphere of Annihilation (exile it and everything with mana value up to its void counters)
import { effectivePower, effectiveToughness } from './combat.js';
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const NUM = { one: 1, two: 2, three: 3 };
const cardType = d => String(d?.typeLine || '').split('—')[0];
const mvOf = d => Number(d?.manaValue ?? d?.cmc ?? 0) || 0;
const reqCopy = (r, i) => (r.requirements || [])[i];

export function wholeB143A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/^Strange new worlds — /, '');   // Branching Timeline's ability word
  let m;
  if (!compileFn || !s) return null;
  const short = String(sourceName || '').split(',')[0].trim();
  const isSelf = w => /^(?:this (?:creature|permanent|artifact|enchantment|card))$/i.test(w) || (!!short && (w === sourceName || w === short));

  // Death by Dragons: "Each player other than target player creates a 5/5 red Dragon creature token with flying."
  if ((m = s.match(/^each player other than target player (creates .+)$/i))) {
    const r = compileFn(`Each player ${m[1]}`, { sourceName });
    const f = (r.effects || [])[0];
    if (!ok(r) || r.effects.length !== 1 || f.kind !== 'for-each-player' || f.opponents || f.effects.length !== 1 || f.effects[0].kind !== 'create-token' || (r.requirements || []).length) return null;
    return { effects: [{ kind: 'b143A-each-other-player', bind: 'player0', effects: f.effects }], requirements: [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' }], unsupported: [], supported: true };
  }

  // Blood Lust: "If target creature has toughness 5 or greater, it gets +4/-4 until end of turn. Otherwise, it gets +4/-X until end of turn, where X is its toughness minus 1."
  if ((m = s.match(/^if target creature has toughness (\d+) or greater, it gets ([+-]\d+)\/([+-]\d+) until end of turn\. otherwise, it gets ([+-]\d+)\/-x until end of turn, where x is its toughness minus (\d+)\.?$/i)) && m[2] === m[4]) {
    const r = compileFn(`Target creature gets ${m[2]}/${m[3]} until end of turn.`, { sourceName });
    const p = (r.effects || [])[0];
    if (!ok(r) || r.effects.length !== 1 || p.kind !== 'pump' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b143A-pump-by-toughness', bind: p.bind, min: Number(m[1]), power: Number(m[2]), toughnessBig: Number(m[3]), minus: Number(m[5]) }], requirements: r.requirements, unsupported: [], supported: true };
  }

  // Azorius Justiciar: "Detain up to two target creatures your opponents control."
  if ((m = s.match(/^detain up to (one|two|three) target creatures your opponents control\.?$/i))) {
    const r = compileFn(`Tap up to ${m[1]} target creatures your opponents control.`, { sourceName });
    const t = (r.effects || [])[0];
    if (!ok(r) || r.effects.length !== 1 || t.kind !== 'tap-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'multi-target') return null;
    return { effects: [{ kind: 'b143A-detain-many', bind: t.bind }], requirements: r.requirements, unsupported: [], supported: true };
  }

  // Grip of Phyresis: "Gain control of target Equipment, then create a 0/0 black Phyrexian Germ creature token and attach that Equipment to it."
  if ((m = s.match(/^gain control of target equipment, then (create an? 0\/0 [a-z ]+ creature token) and attach that equipment to it\.?$/i))) {
    const a = compileFn('Gain control of target Equipment.', { sourceName }), b = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'gain-control' || a.requirements.length !== 1 || b.effects.length !== 1 || b.effects[0].kind !== 'create-token' || b.requirements.length) return null;
    return { effects: [...a.effects, ...b.effects, { kind: 'b143A-attach-target-new', equipBind: a.effects[0].bind }], requirements: a.requirements, unsupported: [], supported: true };
  }

  // Myr Servitor: "[If this creature is on the battlefield,] each player returns all cards named Myr Servitor from their graveyard to the battlefield."
  if ((m = s.match(/^(?:if (?:this creature|this permanent|this artifact) is on the battlefield, )?each player returns all cards named (.+?) from their graveyard to the battlefield\.?$/i)) && (m[1] === sourceName || m[1] === short)) {
    return { effects: [{ kind: 'b143A-return-named-each', name: m[1], needSource: /^if /i.test(s) }], requirements: [], unsupported: [], supported: true };
  }

  // Goblin Tinkerer: "Destroy target artifact. That artifact deals damage equal to its mana value to this creature."
  if (/^destroy target artifact\. that artifact deals damage equal to its mana value to this creature\.?$/i.test(s)) {
    const r = compileFn('Destroy target artifact.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b143A-destroy-then-damage-self', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }

  // Thran Forge: "Until end of turn, target nonartifact creature gets +1/+0 and becomes an artifact in addition to its other types."
  if ((m = s.match(/^until end of turn, target (nonartifact creature) gets ([+-]\d+\/[+-]\d+) and becomes an artifact in addition to its other types\.?$/i))) {
    const a = compileFn(`Target creature gets ${m[2]} until end of turn.`, { sourceName }), b = compileFn(`Target ${m[1]} becomes an artifact in addition to its other types until end of turn.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'pump' || b.effects.length !== 1 || b.effects[0].kind !== 'animate' || a.requirements.length !== 1 || b.requirements.length !== 1) return null;
    const bind = b.effects[0].bind;
    return { effects: [{ ...a.effects[0], bind }, b.effects[0]], requirements: b.requirements, unsupported: [], supported: true };
  }

  // Mijae Djinn: "Flip a coin. If you lose the flip, remove this creature from combat and tap it."
  if ((m = s.match(/^flip a coin\. if you lose the flip, remove (this creature|.+?) from combat and tap it\.?$/i)) && isSelf(m[1])) {
    const r = compileFn('Flip a coin. If you lose the flip, tap this creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 3 || r.effects[0].kind !== 'flip-coin' || r.effects[1].kind !== 'condition' || r.effects[1].test !== 'coin' || r.effects[1].won !== false || r.effects[2].kind !== 'tap') return null;
    return { effects: [r.effects[0], { ...r.effects[1], skip: 2 }, { kind: 'remove-from-combat', bind: 'sourceId', untap: false }, r.effects[2]], requirements: [], unsupported: [], supported: true };
  }

  // Hulkling: "If it has greater power or toughness than Hulkling, put a +1/+1 counter on Hulkling." (short name)
  if ((m = s.match(/^if it has greater power or toughness than (.+?), put a \+1\/\+1 counter on (.+?)\.?$/i)) && short && m[1] === short && m[2] === short) {
    const r = compileFn('If it has greater power or toughness than this creature, put a +1/+1 counter on this creature.', { sourceName });
    return ok(r) ? r : null;
  }

  // Elven Warhounds: "Put that creature on top of its owner's library." ("that creature" = the other creature in the block)
  if (/^put that creature on top of its owner's library\.?$/i.test(s))
    return { effects: [{ kind: 'to-library', bind: 'thatCard', position: 'top' }], requirements: [], unsupported: [], supported: true };

  // Renounce: "Sacrifice any number of permanents. You gain 2 life for each permanent sacrificed this way."
  if ((m = s.match(/^sacrifice any number of permanents\. you gain (\d+) life for each permanent sacrificed this way\.?$/i))) {
    return { effects: [{ kind: 'b143A-renounce', bind: 'cards0', life: Number(m[1]) }], requirements: [{ kind: 'card-selection', bind: 'cards0', scope: 'you', filter: 'permanent', amount: 99, upTo: true, playerBind: null, label: 'any number of permanents to sacrifice' }], unsupported: [], supported: true };
  }

  // Sphere of Annihilation: "exile this artifact, all creatures and planeswalkers with mana value less than or equal to the number of void counters on it, and all creature and planeswalker cards in graveyards with mana value less than or equal to the number of void counters on it."
  if (/^exile this artifact, all creatures and planeswalkers with mana value less than or equal to the number of void counters on it, and all creature and planeswalker cards in graveyards with mana value less than or equal to the number of void counters on it\.?$/i.test(s))
    return { effects: [{ kind: 'b143A-sphere' }], requirements: [], unsupported: [], supported: true };

  // Lorehold Apprentice: "Until end of turn, Spirit creatures you control gain "{T}: …"" (the creatures there now).
  if ((m = s.match(/^[Uu]ntil end of turn, ([A-Z][a-z]+) creatures you control gain ("[^"]+")\.?$/)) && CREATURE_TYPES.includes(m[1])) {
    const r = compileFn(`Until end of turn, creatures you control gain ${m[2]}`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'grant-text-each' || r.effects[0].filter !== 'creature' || r.requirements.length) return null;
    return { effects: [{ ...r.effects[0], filter: `${m[1].toLowerCase()} creature` }], requirements: [], unsupported: [], supported: true };
  }

  // Ace, Fearless Rebel: "You may sacrifice an artifact. When you do, put a +1/+1 counter on Ace, then it fights up to one target creature defending player controls."
  {
    const t = short ? s.split(short).join('this creature') : s;
    if ((m = t.match(/^you may sacrifice an? (artifact|creature|land|enchantment)\. when you do, put a \+1\/\+1 counter on this creature, then (?:it|this creature) fights up to one target creature defending player controls\.?$/i))) {
      const r = compileFn(`You may sacrifice ${/^[aeiou]/i.test(m[1]) ? 'an' : 'a'} ${m[1]}. When you do, this creature fights up to one target creature defending player controls.`, { sourceName });
      const at = (r.effects || []).findIndex(e => e.kind === 'fight'), c = (r.effects || [])[at - 1];
      if (!ok(r) || at < 1 || !c || c.kind !== 'condition' || c.test !== 'done' || c.skip !== 1 || r.effects.filter(e => e.kind === 'fight').length !== 1) return null;
      const effects = [...r.effects]; effects.splice(at - 1, 2, { ...c, skip: 2 }, { kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }, { ...r.effects[at], bind: r.effects[at].targetBind, optionalTarget: true });   // "up to one": no target, no fight
      const gate = effects.findIndex(e => e.kind === 'condition' && e.test === 'chosen');
      if (gate < 0 || effects[gate].skip !== 3) return null;
      effects[gate] = { ...effects[gate], skip: 4 };   // the counter joins the "if you do" part
      return { effects, requirements: r.requirements, unsupported: [], supported: true };
    }
  }

  // Branching Timeline: reveal the top X (X = differently named lands you control); permanents enter tapped, the rest go to the bottom in a random order.
  if (/^reveal the top x cards of your library, where x is the number of differently named lands you control\. put all permanent cards revealed this way onto the battlefield tapped and the rest on the bottom of your library in a random order\.?$/i.test(s))
    return { effects: [{ kind: 'b143A-branching-timeline' }], requirements: [], unsupported: [], supported: true };

  // Gruesome Menagerie: "Choose a creature card with mana value 1 in your graveyard, then do the same for creature cards with mana value 2 and 3. Return those cards to the battlefield."
  if ((m = s.match(/^choose a creature card with mana value (\d+) in your graveyard, then do the same for creature cards with mana value (\d+) and (\d+)\. return those cards to the battlefield\.?$/i))) {
    const effects = [], requirements = [];
    for (const [i, v] of [m[1], m[2], m[3]].entries()) {
      const r = compileFn(`Return target creature card with mana value ${v} from your graveyard to the battlefield.`, { sourceName });
      if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-target') return null;
      const bind = `grave${i}`;
      effects.push({ ...r.effects[0], bind, optionalTarget: true }); requirements.push({ ...r.requirements[0], bind, optional: true, label: `a creature card with mana value ${v} in your graveyard` });
    }
    return { effects, requirements, unsupported: [], supported: true };
  }

  return null;
}

/** Apply. Returns true when it handled the effect. applyFx(effects, playerId?) runs ordinary effects with the same bindings. */
export function applyB143A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b143A-each-other-player': {
      const skip = bindings[effect.bind];
      if (!skip) { notes.push('No player was chosen.'); return true; }
      for (const p of (game.players || []).filter(q => !q.eliminated && q.playerId !== skip)) notes.push(...applyFx(effect.effects, p.playerId));
      return true;
    }
    case 'b143A-pump-by-toughness': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      const t = effectiveToughness(hit.card, definitionFor(game, hit.card), game);
      const toughness = t >= effect.min ? effect.toughnessBig : -Math.max(0, t - effect.minus);
      notes.push(...applyFx([{ kind: 'pump', bind: effect.bind, power: effect.power, toughness, expires: 'cleanup' }]));
      return true;
    }
    case 'b143A-detain-many': {
      const raw = bindings[effect.bind] || [];
      const ids = Array.isArray(raw) ? raw : [raw];
      let n = 0;
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') continue;
        const expires = `turn-start:${controllerId}`;
        hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-attack-or-block', expires }, { kind: 'detained', expires }];
        n++;
      }
      notes.push(`${n} creature${n === 1 ? ' is' : 's are'} detained until your next turn.`);
      return true;
    }
    case 'b143A-attach-target-new': {
      const id = [...(bindings.lastCreated || [])].pop();
      const eq = locateCardInGame(game, bindings[effect.equipBind]);
      if (!id || !locateCardInGame(game, id) || locateCardInGame(game, id).zone !== 'battlefield') { notes.push('No token was created, so nothing is attached.'); return true; }
      if (!eq || eq.zone !== 'battlefield') { notes.push('The Equipment is not on the battlefield, so it is not attached.'); return true; }
      bindings.__b143Anew = id;
      notes.push(...applyFx([{ kind: 'attach', equipmentBind: effect.equipBind, creatureBind: '__b143Anew' }]));
      return true;
    }
    case 'b143A-return-named-each': {
      if (effect.needSource) {
        const src = locateCardInGame(game, bindings.sourceId);
        if (!src || src.zone !== 'battlefield') { notes.push('The source is no longer on the battlefield, so nothing happens.'); return true; }
      }
      let n = 0;
      for (const p of (game.players || []).filter(q => !q.eliminated)) {
        for (const c of [...(p.deck?.graveyard || [])]) {
          if (c.token || definitionFor(game, c)?.name !== effect.name) continue;
          moveCard(game, c.instanceId, 'battlefield', { controllerId: c.ownerId || p.playerId, onEvent: emit });
          n++;
        }
      }
      notes.push(`${n} card${n === 1 ? '' : 's'} named ${effect.name} return${n === 1 ? 's' : ''} to the battlefield.`);
      return true;
    }
    case 'b143A-destroy-then-damage-self': {
      const art = locateCardInGame(game, bindings[effect.bind]);
      if (!art || art.zone !== 'battlefield') { notes.push('The artifact is no longer on the battlefield.'); return true; }
      const mv = mvOf(definitionFor(game, art.card)), artId = art.card.instanceId;
      notes.push(...applyFx([{ kind: 'destroy', bind: effect.bind }]));
      const self = locateCardInGame(game, bindings.sourceId);
      if (!self || self.zone !== 'battlefield') { notes.push('This creature is no longer on the battlefield, so it is dealt no damage.'); return true; }
      if (mv > 0) {
        // The artifact is the source of the damage (it may already be in a graveyard).
        const prevSource = bindings.sourceId;
        bindings.__b143Aself = prevSource; bindings.sourceId = artId;
        try { notes.push(...applyFx([{ kind: 'damage', amount: mv, bind: '__b143Aself', sourceName: definitionFor(game, art.card)?.name || 'The artifact' }])); } finally { bindings.sourceId = prevSource; }
      }
      return true;
    }
    case 'b143A-renounce': {
      const raw = bindings[effect.bind] || [];
      const ids = Array.isArray(raw) ? raw : (raw[controllerId] || []);
      let n = 0;
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player?.playerId) !== controllerId) continue;
        moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
        n++;
      }
      notes.push(`${me?.displayName || 'You'} sacrifice${n === 1 ? 's' : ''} ${n} permanent${n === 1 ? '' : 's'}.`);
      if (n) notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: n * effect.life, deltaSign: 1 }]));
      return true;
    }
    case 'b143A-sphere': {
      const src = locateCardInGame(game, bindings.sourceId);
      const x = Number(src?.card?.counters?.void || bindings.eventLast?.counters?.void || 0);
      let n = 0;
      if (src && src.zone === 'battlefield') { moveCard(game, src.card.instanceId, 'exile', { onEvent: emit }); n++; }
      const hits = c => { const d = definitionFor(game, c), t = cardType(d); return /\b(?:Creature|Planeswalker)\b/.test(t) && mvOf(d) <= x; };
      // Exile all at once: collect first, then move.
      const ids = [];
      for (const p of game.players || []) {
        for (const c of p.deck?.battlefield || []) if (c.instanceId !== bindings.sourceId && hits(c)) ids.push(c.instanceId);
        for (const c of p.deck?.graveyard || []) if (hits(c)) ids.push(c.instanceId);
      }
      for (const id of ids) { const h = locateCardInGame(game, id); if (h) { moveCard(game, id, 'exile', { onEvent: emit }); n++; } }
      notes.push(`${n} card${n === 1 ? ' is' : 's are'} exiled (mana value ${x} or less).`);
      return true;
    }
    case 'b143A-branching-timeline': {
      const names = new Set();
      for (const c of me?.deck?.battlefield || []) { const d = definitionFor(game, c); if (/\bLand\b/.test(cardType(d))) names.add(d?.name); }
      const lib = me?.deck?.remainingLibrary || [];
      const top = lib.slice(0, names.size);
      if (!top.length) { notes.push('No cards are revealed.'); return true; }
      notes.push(`${me.displayName} reveals ${top.map(c => definitionFor(game, c)?.name || 'a card').join(', ')}.`);
      const perm = top.filter(c => !/\b(?:Instant|Sorcery)\b/.test(cardType(definitionFor(game, c))));
      const rest = top.filter(c => !perm.includes(c)).map(c => c.instanceId);
      for (const c of perm) moveCard(game, c.instanceId, 'battlefield', { controllerId, tapped: true, onEvent: emit });
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      for (const id of rest) moveCard(game, id, 'library', { position: 'bottom', onEvent: emit });
      return true;
    }
    default: return false;
  }
}
