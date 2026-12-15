// Phase 14 batch 16 (B): readers for single wordings the long-tail audit still left by hand. All effect kinds are named b126B-….
//   - "Your life total becomes equal to your starting life total." (Oketra's Last Mercy)
//   - "SELF deals damage equal to the number of cards in target player's hand to that player." (Tibalt, the Fiend-Blooded)
//   - "Target player sacrifices an attacking or blocking creature of their choice." (Celestial Flare)
//   - "Untap all creatures and gain control of them until end of turn." (Insurrection)
//   - "The next instant or sorcery spell you cast this turn can't be countered." (Overmaster)
//   - "Exile SELF and each creature your opponents control." (Gideon, the Oathsworn)
//   - "SELF deals damage to you equal to the number of cards revealed this way." (Madcap Experiment, Audacious Reshapers)
//   - "… get +X/+X until end of turn, where X is your devotion to COLOR." (Klothys's Design)
//   - "Counter target spell if you control more creatures than that spell's controller." (Unified Will)
//   - "SELF deals damage to that land's controller equal to the number of land cards in that player's graveyard." (Roiling Terrain)
//   - "Return to your hand all creature cards in your graveyard that were put there from the battlefield this turn." (Gleancrawler, No Rest for the Wicked)
//   - "SELF gets +X/+X until end of turn, where X is the milled card's mana value." (Mindshrieker)
//   - "If <condition>, also <instruction>": "also" only says "in addition"; read as the plain "If <condition>, <instruction>".
import { definitionFor, moveCard, applyEffects } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

export const QUICK_B126B = /starting life total|number of cards in target player's hand to that player|sacrifices an attacking or blocking creature|^untap all creatures and gain control of them|^the next instant or sorcery spell you cast this turn can'?t be countered|and each creature your opponents control\.?$|number of cards revealed this way\.?$|where X is your devotion to|^counter target spell if you control more creatures than that spell's controller|^converge — |^for each creature you control that's an? [A-Z]|^it deals damage equal to its power to the player or planeswalker it's attacking|discard your hand and draw cards equal to the damage dealt to target opponent this turn|^have your life total become the number of charge counters on|^take an extra turn after this one if an opponent cast|at the beginning of the next end step\.?$|^nonland permanents your opponents control lose indestructible|^until end of turn, .+ gets? [+-]\d+\/[+-]\d+ for each |, also |if its (?:power|toughness) is \d+\.?$|where X is the milled card's mana value|were put there from the battlefield this turn\.?$/i;

const alive = game => (game.players || []).filter(p => !p.eliminated);
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** "this creature" / "this permanent" / the card's own name or the short name before the comma ("Gideon", "Tibalt"). */
function selfWords(sourceName) {
  const full = String(sourceName || '').trim(), short = full.split(/,| \/\/ /)[0].trim();
  const names = [...new Set([full, short])].filter(n => n.length > 2).map(esc);
  return `(?:SELFNAME|this (?:creature|permanent|artifact|enchantment|planeswalker|spell|card|land|Equipment|Aura|Vehicle|sorcery|instant)${names.length ? `|${names.join('|')}` : ''})`;
}
const via = (compile, text, sourceName) => { const r = compile(text, { sourceName }); return r.supported && !r.unsupported.length ? r : null; };

export function compileB126B(c, reqCount = 0, sourceName = 'This card', compile) {
  const t = String(c || '').trim().replace(/\.$/, '');
  const self = selfWords(sourceName);
  let m;
  // Oketra's Last Mercy
  if (/^your life total becomes equal to your starting life total$/i.test(t)) return { effects: [{ kind: 'b126B-set-life-start' }], requirements: [] };
  // Tibalt, the Fiend-Blooded: the damage is the size of that player's hand as it resolves
  if (new RegExp(`^${self} deals damage equal to the number of cards in target player's hand to that player$`, 'i').test(t)) {
    const r = via(compile, `This permanent deals damage to target player equal to the number of cards in their hand.`, sourceName);
    return r && r.effects.length === 2 && r.effects[1].kind === 'damage' ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Celestial Flare: they choose which attacking or blocking creature (the filter "combatant" is either)
  if (/^target player sacrifices an attacking or blocking creature of their choice$/i.test(t)) {
    const r = via(compile, 'Target player sacrifices an attacking creature of their choice.', sourceName);
    if (!r || r.effects.length !== 1 || r.effects[0].kind !== 'b115B-chosen-move' || r.effects[0].filter !== 'creature|attacking') return null;
    const fix = o => (o && o.filter === 'creature|attacking' ? { ...o, filter: 'creature|combatant' } : o);
    return { effects: r.effects.map(fix), requirements: r.requirements.map(fix) };
  }
  // Insurrection: the same two instructions as Tibalt's "Gain control of all creatures until end of turn. Untap them."
  if (/^untap all creatures and gain control of them until end of turn$/i.test(t)) {
    const r = via(compile, 'Gain control of all creatures until end of turn. Untap them.', sourceName);
    return r && r.effects.length === 2 && r.effects[0].kind === 'gain-control-each' ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Overmaster
  if (/^the next instant or sorcery spell you cast this turn can'?t be countered$/i.test(t)) return { effects: [{ kind: 'b126B-next-uncounterable', types: 'Instant|Sorcery' }], requirements: [] };
  // Gideon, the Oathsworn
  if (new RegExp(`^exile ${self} and each creature your opponents control$`, 'i').test(t))
    return { effects: [{ kind: 'exile-self' }, { kind: 'zone-each', scope: 'opponents', filter: 'creature', to: 'exile', destroy: false }], requirements: [] };
  // Madcap Experiment, Audacious Reshapers: after "Reveal cards from the top of your library until you reveal …"
  if (new RegExp(`^${self} deals damage to you equal to the number of cards revealed this way$`, 'i').test(t)) return { effects: [{ kind: 'b126B-damage-revealed' }], requirements: [] };
  // Klothys's Design: read as the same pump counted by creatures, then swap the amount for devotion
  if ((m = t.match(/^(.+?),? where X is your devotion to (white|blue|black|red|green)$/i)) && /\+X\/\+X until end of turn$/i.test(m[1])) {
    const r = via(compile, `${m[1]}, where X is the number of creatures you control.`, sourceName);
    if (!r || r.effects.length !== 2 || r.effects[0].kind !== 'set-x') return null;
    const color = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[2].toLowerCase()];
    return { effects: [{ ...r.effects[0], amount: { kind: 'devotion', color } }, r.effects[1]], requirements: r.requirements };
  }
  // Unified Will
  if (/^counter target spell if you control more creatures than that spell's controller$/i.test(t)) {
    const r = via(compile, 'Counter target spell.', sourceName);
    if (!r || r.effects.length !== 1 || r.effects[0].kind !== 'counter-spell') return null;
    return { effects: [{ kind: 'b126B-counter-if-more-creatures', bind: r.effects[0].bind }], requirements: r.requirements };
  }
  // Gleancrawler, No Rest for the Wicked
  if (/^return to your hand all creature cards in your graveyard that were put there from the battlefield this turn$/i.test(t)) return { effects: [{ kind: 'b126B-return-died' }], requirements: [] };
  // Mindshrieker: after "Target player mills a card."
  if (new RegExp(`^${self} gets \\+X/\\+X until end of turn, where X is the milled card's mana value$`, 'i').test(t))
    return { effects: [{ kind: 'set-x', amount: { kind: 'b126B-milled-mv' } }, { kind: 'pump', bind: 'sourceId', power: '+X', toughness: '+X', expires: 'cleanup' }], requirements: [] };
  // Savage Swipe: "Target creature you control gets +2/+2 until end of turn if its power is 2." (the target, not a later one)
  if ((m = t.match(/^(target creature you control gets [+-]\d+\/[+-]\d+ until end of turn) if its (power|toughness) is (\d+)$/i))) {
    const r = via(compile, `${m[1]}.`, sourceName);
    if (!r || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || !r.effects[0].bind || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'condition', test: 'b113-ref-stat', stat: m[2].toLowerCase(), n: Number(m[3]), exact: true, bind: r.effects[0].bind, skip: 1 }, r.effects[0]], requirements: r.requirements };
  }
  // "Converge — <effect>": the label changes nothing; the number of colors of mana spent is read by the ordinary wording (Painful Truths, Brilliant Spectrum, Unified Front,
  // Sweep the Skies, Infuse with the Elements, Roilmage's Trick, Arcane Omens). A target that swallowed an "if …" rider (Prismatic Ending, Exert Influence) is not read.
  if ((m = t.match(/^converge — (.+)$/i))) {
    const r = via(compile, `${m[1]}.`, sourceName);
    if (!r || !r.effects.length || r.requirements.some(q => / if |where /i.test(`${q.scope || ''} ${q.label || ''}`))) return null;
    if (r.effects.some(e => !['set-x', 'draw', 'life', 'create-token', 'counter', 'pump-each', 'discard'].includes(e.kind))) return null;   // only the plain readings above (not a search with a mana value limit: Bring to Light)
    if (r.effects.some(e => e.kind === 'create-token' && e.power === 0 && e.toughness === 0)) return null;   // Snarl Song: the tokens would die before the counters come
    if (r.effects.some(e => e.kind === 'draw') && r.effects.every(e => e.kind === 'set-x' || (e.kind === 'draw' && e.amount === 'X'))) return null;   // Brilliant Spectrum: a plain "Draw X cards" is followed by "Then discard two cards", chosen before the drawn cards are known
    return { effects: r.effects, requirements: r.requirements };
  }
  // Hollowhenge Overlord: "for each creature you control that's a Wolf or a Werewolf, create …" counts creatures of those types only
  if ((m = t.match(/^for each creature you control that's an? ([A-Z][a-z]+)(?: or an? ([A-Z][a-z]+))?, (create .+)$/)) && [m[1], m[2]].filter(Boolean).every(w => CREATURE_TYPES.includes(w))) {
    const r = via(compile, `${m[3]} for each ${[m[1], m[2]].filter(Boolean).join(' or ')} you control.`, sourceName);
    const e = r?.effects?.[0];
    if (!r || r.effects.length !== 1 || e.kind !== 'create-token' || e.amount?.kind !== 'b101-n' || !e.amount.alts?.length) return null;
    return { effects: [{ ...e, amount: { ...e.amount, alts: e.amount.alts.map(a => ({ ...a, types: ['creature'] })) } }], requirements: [] };
  }
  // Mage Slayer: "it" is the creature that attacked
  if (/^it deals damage equal to its power to the player or planeswalker it's attacking$/i.test(t)) return { effects: [{ kind: 'b126B-attacker-power-damage' }], requirements: [] };
  // Knollspine Dragon
  if (/^(?:you may )?discard your hand and draw cards equal to the damage dealt to target opponent this turn$/i.test(t))
    return { effects: [{ kind: 'discard-hand', scope: 'you' }, { kind: 'draw', scope: 'you', amount: { kind: 'b124A-dealt-to', playerBind: `player${reqCount}` } }], requirements: [{ kind: 'player', bind: `player${reqCount}`, scope: 'opponent', label: 'target opponent' }] };
  // "Until end of turn, SELF gets +1/+1 for each permanent card in your graveyard." (Gran Pulse Ochu), "Until end of turn, target creature gains trample and gets +1/+0 for each card you've drawn this turn." (Fists of Flame): the duration first
  if ((m = t.match(/^until end of turn, (.+? gets? [+-]\d+\/[+-]\d+) (for each .+)$/i))) {
    const r = via(compile, `${m[1]} until end of turn ${m[2]}.`, sourceName);
    return r && r.effects.length >= 2 && r.effects[0].kind === 'set-x' ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Eternity Vessel
  if (new RegExp(`^have your life total become the number of charge counters on ${self}$`, 'i').test(t))
    return { effects: [{ kind: 'set-life', scope: 'you', amount: { kind: 'b114-counters-on', bind: 'sourceId', counter: 'charge' } }], requirements: [] };
  // Seedtime
  if ((m = t.match(/^take an extra turn after this one if an opponent cast an? (white|blue|black|red|green) spell this turn$/i)))
    return { effects: [{ kind: 'b126B-extra-turn-if-opp-cast', color: { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[1].toLowerCase()] }], requirements: [] };
  // Ideas Unbound: the same delayed discard as "At the beginning of the next end step, discard three cards."
  if ((m = t.match(/^(discard (?:a|one|two|three|four|five|\d+) cards?) at the beginning of the next end step$/i))) {
    const r = via(compile, `At the beginning of the next end step, ${m[1]}.`, sourceName);
    return r && r.effects.length === 1 && r.effects[0].kind === 'delay' ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Exterminatus
  if (/^nonland permanents your opponents control lose indestructible until end of turn$/i.test(t))
    return { effects: [{ kind: 'grant-keyword-each', scope: 'opponents', filter: 'nonland permanent', keyword: 'indestructible', enabled: false, expires: 'cleanup' }], requirements: [] };
  // "If X is 10 or more, also create X 4/4 …" (Finale of Glory): "also" changes nothing here (not for "each other creature": Moment of Glory)
  if ((m = t.match(/^(if X is \w+ or (?:more|less)), also (.+)$/i))) {
    const r = via(compile, `${m[1]}, ${m[2]}.`, sourceName);
    return r ? { effects: r.effects, requirements: r.requirements } : null;
  }
  return null;
}

/** "Destroy target land, then SELF deals damage to that land's controller equal to the number of land cards in that player's graveyard." (Roiling Terrain):
 *  read whole, before the "then" split, so the second half can name the controller of the land destroyed by the first. */
export function compileThenB126B(clause, sourceName, compile) {
  const t = String(clause || '').trim().replace(/\.$/, '');
  const self = selfWords(sourceName);
  if (!new RegExp(`^destroy target land, then ${self} deals damage to that land's controller equal to the number of land cards in that player's graveyard$`, 'i').test(t)) return null;
  const r = via(compile, 'Destroy target land.', sourceName);
  if (!r || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.requirements.length !== 1) return null;
  const bind = r.effects[0].bind, as = `controllerOf${bind}`;
  return { effects: [{ kind: 'remember-controller', bind, as }, r.effects[0], { kind: 'b126B-damage-land-controller', playerBind: as, sourceName }], requirements: r.requirements, unsupported: [] };
}

export function amountB126B(game, controllerId, amount, bindings) {
  if (amount.kind === 'b126B-milled-mv') {
    const ev = [...(bindings.__log || [])].reverse().find(e => e.type === 'mill' && e.definitionId);
    const d = ev ? game.cardDefinitions?.[ev.definitionId] : null;
    return Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0));
  }
  return 0;
}

const creatureCount = (game, playerId) => alive(game).flatMap(p => p.deck?.battlefield || []).filter(c => (c.controllerId || c.ownerId) === playerId && /\bCreature\b/.test(definitionFor(game, c)?.typeLine || '')).length;

export function applyB126B(game, controllerId, effect, bindings, notes, emit = () => {}) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b126B-set-life-start': {
      const start = Number(game.rules?.startingLife || me?.startingLife || 40);
      notes.push(...applyEffects(game, controllerId, [{ kind: 'set-life', scope: 'you', amount: start }], bindings));
      return true;
    }
    case 'b126B-next-uncounterable': {
      if (!me) return true;
      me.temporaryPermissions = me.temporaryPermissions || [];
      me.temporaryPermissions.push({ kind: 'next-uncounterable', types: effect.types, expires: 'cleanup' });
      notes.push('The next instant or sorcery spell cast this turn can’t be countered.');
      return true;
    }
    case 'b126B-damage-revealed': {
      const n = Math.max(0, Number(bindings.b126BRevealed || 0));
      if (!n) { notes.push('No cards were revealed, so no damage.'); return true; }
      notes.push(...applyEffects(game, controllerId, [{ kind: 'damage', amount: n, bind: 'b126BMe', sourceName: effect.sourceName }], { ...bindings, b126BMe: controllerId }));
      return true;
    }
    case 'b126B-attacker-power-damage': {
      const a = (game.combatState?.attackers || []).find(x => x.instanceId === bindings.eventCard);
      if (!a) { notes.push('That creature is not attacking.'); return true; }
      bindings.b126BTarget = a.targetId || a.defenderId;
      notes.push(...applyEffects(game, controllerId, [{ kind: 'damage-from-creature', sourceBind: 'eventCard', targetBind: 'b126BTarget' }], bindings));
      return true;
    }
    case 'b126B-extra-turn-if-opp-cast': {
      const hit = (game.players || []).some(p => p.playerId !== controllerId && !p.eliminated && (p.counters?.castThisTurn || []).some(x => (x.colors || []).includes(effect.color)));
      if (hit) notes.push(...applyEffects(game, controllerId, [{ kind: 'extra-turn', playerBind: null }], bindings));
      else notes.push('No opponent cast a spell of that color this turn, so no extra turn.');
      return true;
    }
    case 'b126B-damage-land-controller': {
      const pid = bindings[effect.playerBind], p = (game.players || []).find(x => x.playerId === pid);
      if (!p) { notes.push('No one to deal damage to.'); return true; }
      const n = (p.deck?.graveyard || []).filter(c => /\bLand\b/.test(definitionFor(game, c)?.typeLine || '')).length;
      if (n > 0) notes.push(...applyEffects(game, controllerId, [{ kind: 'damage', amount: n, bind: 'b126BP', sourceName: effect.sourceName }], { ...bindings, b126BP: pid }));
      else notes.push(`${p.displayName} has no land cards in their graveyard.`);
      return true;
    }
    case 'b126B-counter-if-more-creatures': {
      const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]);
      if (!obj) throw new Error('The targeted spell is no longer on the stack.');
      const mine = creatureCount(game, controllerId), theirs = creatureCount(game, obj.controllerId);
      if (mine > theirs) notes.push(...applyEffects(game, controllerId, [{ kind: 'counter-spell', bind: effect.bind }], bindings));
      else notes.push(`You control ${mine} creature${mine === 1 ? '' : 's'}, not more than the ${theirs} the spell's controller controls: the spell is not countered.`);
      return true;
    }
    case 'b126B-return-died': {
      if (!me) return true;
      const T = game.b114Tally?.turn === Number(game.turnNumber || 0) ? game.b114Tally : {};
      const last = new Map();
      for (const r of T.toGraveyard || []) if (r.id) last.set(r.id, r);
      const cards = (me.deck.graveyard || []).filter(c => last.get(c.instanceId)?.from === 'battlefield' && /\bCreature\b/.test(definitionFor(game, c)?.typeLine || ''));
      for (const c of cards) moveCard(game, c.instanceId, 'hand', { onEvent: emit });
      notes.push(cards.length ? `${cards.map(c => definitionFor(game, c)?.name || 'A card').join(', ')} return${cards.length === 1 ? 's' : ''} to your hand.` : 'No creature card was put into your graveyard from the battlefield this turn.');
      return true;
    }
    default: return false;
  }
}
