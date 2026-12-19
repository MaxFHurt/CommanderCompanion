// Phase 14 batch 148 (agent B): whole-text readers for wordings the engine left by hand. All code here; effects.js has only hook lines.
//  - Unnerving Assault: two "… if {C} was spent to cast this spell" halves joined by "and".
//  - Return of the Nightstalkers: "Return all X permanent cards from your graveyard to the battlefield. Then destroy all Ys you control."
//  - Rakalite: a prevent-next-damage shield, then "Return this artifact to its owner's hand at the beginning of the next end step."
//  - Chimeric Sphere: "becomes a 3/2 Construct artifact creature and loses flying."  Chariot of the Sun: "gains flying and has base toughness 1."
//  - Saprazzan Outrigger: "Put it on top of its owner's library at end of combat."
//  - Elvish Healer: prevent 1 to any target, 2 instead if it is a green creature.
//  - Selfless Exorcist: exile a creature card from a graveyard; THAT card deals damage equal to its power to this creature.
//  - Disorder: damage to each white creature and each player who controls a white creature (players counted before the damage).
//  - Reign of Terror: "Destroy all green creatures or all white creatures. They can't be regenerated. You lose 2 life for each …" (asked as yes/no).
//  - Hint of Insanity / Trapfinder's Trick: discards chosen by the rules text, not the player.
//  - Kamahl's Sledge: Threshold "instead" = the same damage to the creature plus the same damage to its controller.
//  - Street Sweeper: destroy all Auras attached to target land.  Parallax Inhibitor: a fade counter on each permanent with fading you control.
//  - Psychic Transfer: exchange life totals only if the difference is within the limit.
//  - Wild Mammoth / Thoughtbound Primoc: the player who controls the most creatures (Wizards) gains control of this creature.
import { locateCardInGame, definitionFor, cardMatchesFilter } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const COLOR_LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };

export function wholeB148B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const self = `(?:${esc(sourceName)}|this (?:spell|creature|permanent|artifact|enchantment)|SELFNAME)`;

  // --- Unnerving Assault: "Creatures your opponents control get -1/-0 until end of turn if {U} was spent to cast this spell, and creatures you control get +1/+0 …if {R} …"
  if ((m = s.match(/^(Creatures your opponents control get [^,]+? if \{[WUBRG]\} was spent to cast this spell), and (creatures you control get [^,]+? if \{[WUBRG]\} was spent to cast this spell)\.?$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName }), b = compileFn(`${cap(m[2])}.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 2 || b.effects.length !== 2 || a.requirements.length || b.requirements.length) return null;
    if (a.effects[0].kind !== 'condition' || b.effects[0].kind !== 'condition' || a.effects[0].skip !== 1 || b.effects[0].skip !== 1) return null;
    return done([...a.effects, ...b.effects]);
  }

  // --- Return of the Nightstalkers: a creature subtype, so "permanent cards" are just its cards.
  if ((m = s.match(/^Return all ([A-Z][a-z]+) permanent cards from your graveyard to the battlefield\. Then (destroy all [A-Za-z]+ you control)\.?$/))) {
    const a = compileFn(`Return all ${m[1]} cards from your graveyard to the battlefield.`, { sourceName }), b = compileFn(`${cap(m[2])}.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.requirements.length || b.requirements.length) return null;
    if (a.effects[0].kind !== 'graveyard-zone-each' || !/^b120B:/.test(a.effects[0].filter || '')) return null;
    return done([a.effects[0], b.effects[0]]);
  }

  // --- Rakalite: the shield, then this artifact returns to its owner's hand at the next end step.
  if ((m = s.match(new RegExp(`^(Prevent the next \\d+ damage that would be dealt to [^.]+? this turn)\\. Return ${self} to its owner's hand at the beginning of the next end step\\.?$`, 'i')))) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'prevent-damage') return null;
    return done([a.effects[0], { kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'bounce', bind: 'sourceId', soft: true }], requirements: [] }], a.requirements);
  }

  // --- Chimeric Sphere: "Until end of turn, this artifact becomes a 3/2 Construct artifact creature and loses flying."
  if ((m = s.match(/^(Until end of turn, (?:this \w+|SELFNAME) becomes an? \d+\/\d+ [A-Za-z ]+? creature) and loses (flying|reach|trample|first strike|haste|vigilance|menace)\.?$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'animate' || a.effects[0].bind !== 'sourceId') return null;
    return done([a.effects[0], { kind: 'grant-keyword', bind: 'sourceId', keyword: m[2].toLowerCase(), enabled: false, expires: 'cleanup' }]);
  }

  // --- Chariot of the Sun: "Until end of turn, target creature you control gains flying and has base toughness 1."
  if ((m = s.match(/^Until end of turn, (target creature you control) gains (flying|reach|trample|first strike|haste|vigilance|menace|lifelink|deathtouch) and has base toughness (\d+)\.?$/i))) {
    return done([{ kind: 'grant-keyword', bind: 'target0', keyword: m[2].toLowerCase(), enabled: true, expires: 'cleanup' },
      { kind: 'animate', bind: 'target0', power: null, toughness: m[3], addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }],
    [{ kind: 'target', bind: 'target0', scope: m[1].toLowerCase(), label: cap(m[1]) }]);
  }

  // --- Saprazzan Outrigger: "put it on top of its owner's library at end of combat."
  if (new RegExp(`^Put (?:it|${self}) on top of its owner's library at end of combat\\.?$`, 'i').test(s))
    return done([{ kind: 'delay', when: { event: 'end-combat', whose: 'any' }, effects: [{ kind: 'source-to-library-top' }], requirements: [] }]);

  // --- Elvish Healer: "Prevent the next 1 damage that would be dealt to any target this turn. If it's a green creature, prevent the next 2 damage instead."
  if ((m = s.match(/^(Prevent the next (\d+) damage that would be dealt to any target this turn)\. If it'?s an? (white|blue|black|red|green) creature, prevent the next (\d+) damage instead\.?$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'prevent-damage' || a.requirements.length !== 1) return null;
    return done([{ kind: 'b148B-prevent-colored', bind: a.effects[0].bind, base: Number(m[2]), color: COLOR_LETTER[m[3].toLowerCase()], instead: Number(m[4]) }], a.requirements);
  }

  // --- Selfless Exorcist: "Exile target creature card from a graveyard. That card deals damage equal to its power to this creature."
  if (new RegExp(`^Exile target creature card from a graveyard\\. That card deals damage equal to its power to (?:${self}|this creature)\\.?$`, 'i').test(s)) {
    const a = compileFn('Exile target creature card from a graveyard.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'move-zone' || a.requirements.length !== 1 || a.requirements[0].kind !== 'graveyard-target') return null;
    return done([a.effects[0], { kind: 'b148B-card-power-damage', bind: a.effects[0].bind }], a.requirements);
  }

  // --- Disorder: "Disorder deals 2 damage to each white creature and each player who controls a white creature."
  if ((m = s.match(new RegExp(`^(${self}) deals (\\d+) damage to each (white|blue|black|red|green) creature and each player who controls an? (white|blue|black|red|green) creature\\.?$`, 'i'))) && m[3].toLowerCase() === m[4].toLowerCase()) {
    const a = compileFn(`${m[1]} deals ${m[2]} damage to each ${m[3]} creature.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'damage-each') return null;
    return done([{ kind: 'b148B-disorder', damage: a.effects[0], filter: a.effects[0].filter, amount: Number(m[2]), sourceName }]);
  }

  // --- Reign of Terror: "Destroy all green creatures or all white creatures. They can't be regenerated. You lose 2 life for each creature that died this way."
  if ((m = s.match(/^Destroy all (white|blue|black|red|green) creatures or all (white|blue|black|red|green) creatures\. They can'?t be regenerated\. You lose (\d+) life for each creature that died this way\.?$/i))) {
    const mk = c => compileFn(`Destroy all ${c} creatures. They can't be regenerated. You lose ${m[3]} life for each creature destroyed this way.`, { sourceName });
    const a = mk(m[1].toLowerCase()), b = mk(m[2].toLowerCase());
    if (!ok(a) || !ok(b) || a.effects.length !== 2 || b.effects.length !== 2 || a.requirements.length || b.requirements.length) return null;
    return done([{ kind: 'b148B-pick', bind: 'b148Bpick', yes: a.effects, no: b.effects }],
      [{ kind: 'yes-no', bind: 'b148Bpick', label: `Destroy all ${m[1].toLowerCase()} creatures? (No: destroy all ${m[2].toLowerCase()} creatures instead.)` }]);
  }

  // --- Hint of Insanity: "Target player reveals their hand. That player discards all nonland cards with the same name as another card in their hand."
  if (/^Target player reveals their hand\. That player discards all nonland cards with the same name as another card in their hand\.?$/i.test(s))
    return done([{ kind: 'reveal-hand', playerBind: 'player0', scope: null }, { kind: 'b148B-discard-same-name', playerBind: 'player0' }],
      [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }]);

  // --- Trapfinder's Trick: "Target player reveals their hand and discards all Trap cards."
  if ((m = s.match(/^Target player reveals their hand and discards all ([A-Z][a-z]+) cards\.?$/))) {
    return done([{ kind: 'reveal-hand', playerBind: 'player0', scope: null }, { kind: 'b148B-discard-type', playerBind: 'player0', word: m[1] }],
      [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }]);
  }

  // --- Kamahl's Sledge: "<S> deals 4 damage to target creature. Threshold — If there are seven or more cards in your graveyard, instead <S> deals 4 damage to that creature and 4 damage to that creature's controller."
  if ((m = s.match(new RegExp(`^(${self}) deals (\\d+) damage to target creature\\. Threshold — If there are seven or more cards in your graveyard, instead ${self} deals (\\d+) damage to that creature and (\\d+) damage to that creature's controller\\.?$`, 'i'))) && m[2] === m[3]) {
    const a = compileFn(`${m[1]} deals ${m[2]} damage to target creature and ${m[4]} damage to that creature's controller.`, { sourceName });
    const c = compileFn('If there are seven or more cards in your graveyard, you gain 1 life.', { sourceName });
    if (!ok(a) || !ok(c) || a.effects.length !== 3 || a.requirements.length !== 1 || a.effects[0].kind !== 'remember-controller' || c.effects[0].test !== 'graveyard-count' || c.effects[0].min !== 7) return null;
    return done([a.effects[0], a.effects[1], { ...c.effects[0], skip: 1 }, a.effects[2]], a.requirements);
  }

  // --- Street Sweeper: "destroy all Auras attached to target land."
  if (/^Destroy all Auras attached to target land\.?$/i.test(s))
    return done([{ kind: 'b148B-destroy-auras', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target land', label: 'Target land' }]);

  // --- Parallax Inhibitor: "Put a fade counter on each permanent with fading you control."
  if (/^Put a fade counter on each permanent with fading you control\.?$/i.test(s))
    return done([{ kind: 'b148B-fade-all' }]);

  // --- Psychic Transfer: "If the difference between your life total and target player's life total is 5 or less, exchange life totals with that player."
  if ((m = s.match(/^If the difference between your life total and target player'?s life total is (\d+) or less, exchange life totals with that player\.?$/i)))
    return done([{ kind: 'b148B-gap-exchange', playerBind: 'player0', max: Number(m[1]) }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }]);

  // --- Wild Mammoth / Thoughtbound Primoc: the player who controls the most creatures (Wizards) gains control of this creature.
  if ((m = s.match(new RegExp(`^(?:If )?a player controls more ([A-Za-z]+) than each other player, the player who controls the most \\1 gains control of (?:${self}|this creature)\\.?$`, 'i')))) {
    const word = m[1].toLowerCase() === 'creatures' ? 'creature' : m[1].replace(/s$/i, '');
    return done([{ kind: 'b148B-control-most', filter: word === 'creature' ? 'creature' : `b120B:${cap(word)}` }]);
  }

  // --- Port Inspector: "you may look at defending player's hand." (information only: the hand is shown in the log)
  if (/^(?:You may )?look at defending player'?s hand\.?$/i.test(s))
    return done([{ kind: 'reveal-hand', playerBind: 'defendingPlayer', scope: null }]);

  // --- Retromancer: "this creature deals 3 damage to that spell or ability's controller." (becomes-target trigger: eventPlayer is who targeted it)
  if ((m = s.match(new RegExp(`^(${self}) deals (\\d+) damage to that (?:spell or ability|spell|ability)'s controller\\.?$`, 'i')))) {
    const a = compileFn(`${m[1]} deals ${m[2]} damage to that player.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'damage' || a.effects[0].bind !== 'eventPlayer') return null;
    return done(a.effects);
  }
  return null;
}

const typeOf = (game, c) => definitionFor(game, c)?.typeLine || '';
const ctrlOf = (game, c) => c.controllerId || (game.players || []).find(p => (p.deck?.battlefield || []).includes(c))?.playerId;

function discardCards(game, player, cards, bindings, emit) {
  for (const c of cards) {
    const i = player.deck.hand.indexOf(c);
    if (i < 0) continue;
    player.deck.hand.splice(i, 1);
    c.zone = 'graveyard'; player.deck.graveyard.push(c);
    emit({ type: 'discard', playerId: player.playerId, sourceId: c.instanceId, definitionId: c.definitionId, typeLine: typeOf(game, c) });
  }
}

export function applyB148B(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b148B-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);

  if (k === 'b148B-pick') {
    const yes = bindings[effect.bind] === true || bindings[effect.bind] === 'yes';
    notes.push(...run(yes ? effect.yes : effect.no));
    return true;
  }

  if (k === 'b148B-prevent-colored') {
    const id = bindings[effect.bind];
    const hit = id ? locateCardInGame(game, id) : null;
    const green = !!hit && hit.zone === 'battlefield' && /\bCreature\b/.test(typeOf(game, hit.card)) && cardMatchesFilter(game, hit.card, `creature|anycolor:${effect.color}`);
    notes.push(...run([{ kind: 'prevent-damage', bind: effect.bind, amount: green ? effect.instead : effect.base, expires: 'cleanup' }]));
    return true;
  }

  if (k === 'b148B-card-power-damage') {
    const id = bindings[effect.bind];
    const hit = id ? locateCardInGame(game, id) : null;
    const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    if (!hit || hit.zone !== 'exile') { notes.push('No card was exiled, so no damage is dealt.'); return true; }
    const d = definitionFor(game, hit.card);
    const n = Math.max(0, Number.parseInt(d?.power, 10) || 0);
    if (!src || src.zone !== 'battlefield') return true;
    if (n) notes.push(...run([{ kind: 'damage', amount: n, bind: 'sourceId', sourceName: d?.name || 'The card' }]));
    return true;
  }

  if (k === 'b148B-disorder') {
    const owners = new Set();
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) if (cardMatchesFilter(game, c, effect.filter)) owners.add(ctrlOf(game, c) || p.playerId);
    notes.push(...run([effect.damage]));
    let i = 0;
    for (const id of owners) {
      const bind = `b148Bp${i++}`;
      bindings[bind] = id;
      notes.push(...run([{ kind: 'damage', amount: effect.amount, bind, sourceName: effect.sourceName }]));
    }
    return true;
  }

  if (k === 'b148B-discard-same-name' || k === 'b148B-discard-type') {
    const p = (game.players || []).find(q => q.playerId === bindings[effect.playerBind]);
    if (!p) return true;
    const hand = p.deck.hand || [];
    let rows;
    if (k === 'b148B-discard-type') rows = hand.filter(c => new RegExp(`\\b${esc(effect.word)}\\b`).test(typeOf(game, c)));
    else {
      const count = {};
      for (const c of hand) { const n = definitionFor(game, c)?.name; count[n] = (count[n] || 0) + 1; }
      rows = hand.filter(c => !/\bLand\b/.test(typeOf(game, c)) && count[definitionFor(game, c)?.name] > 1);
    }
    const names = rows.map(c => definitionFor(game, c)?.name || 'a card');
    discardCards(game, p, rows, bindings, e => emit(e));
    bindings.discardedThisWay = Number(bindings.discardedThisWay || 0) + rows.length;
    notes.push(rows.length ? `${p.displayName} discards ${names.join(', ')}.` : `${p.displayName} discards nothing.`);
    return true;
  }

  if (k === 'b148B-destroy-auras') {
    const landId = bindings[effect.bind];
    if (!landId) return true;
    const auras = [];
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) if (c.attachedTo === landId && /\bAura\b/.test(typeOf(game, c))) auras.push(c.instanceId);
    auras.forEach((id, i) => { bindings[`b148Ba${i}`] = id; notes.push(...run([{ kind: 'destroy', bind: `b148Ba${i}` }])); });
    if (!auras.length) notes.push('No Auras are attached to that land.');
    return true;
  }

  if (k === 'b148B-fade-all') {
    const ids = (me?.deck?.battlefield || []).filter(c => /\bFading\b/i.test(String(definitionFor(game, c)?.oracleText || ""))).map(c => c.instanceId);
    ids.forEach((id, i) => { bindings[`b148Bf${i}`] = id; notes.push(...run([{ kind: 'counter', bind: `b148Bf${i}`, counter: 'fade', amount: 1 }])); });
    if (!ids.length) notes.push('You control no permanents with fading.');
    return true;
  }

  if (k === 'b148B-gap-exchange') {
    const q = (game.players || []).find(p => p.playerId === bindings[effect.playerBind]);
    if (!me || !q || q === me) { if (q === me) notes.push('Exchanging life totals with yourself changes nothing.'); return true; }
    if (Math.abs(Number(me.life) - Number(q.life)) > effect.max) { notes.push(`The life totals differ by more than ${effect.max}, so nothing happens.`); return true; }
    notes.push(...run([{ kind: 'exchange-life', playerBind: effect.playerBind }]));
    return true;
  }

  if (k === 'b148B-control-most') {
    const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    if (!src || src.zone !== 'battlefield') return true;
    const counts = new Map();
    for (const p of (game.players || []).filter(q => !q.eliminated)) counts.set(p.playerId, 0);
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      const who = ctrlOf(game, c) || p.playerId;
      if (counts.has(who) && cardMatchesFilter(game, c, effect.filter)) counts.set(who, counts.get(who) + 1);
    }
    const rows = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    if (!rows.length || (rows.length > 1 && rows[0][1] === rows[1][1]) || rows[0][1] === 0) { notes.push('No player controls more than each other player.'); return true; }
    if (rows[0][0] === ctrlOf(game, src.card)) { notes.push('Its controller already controls the most.'); return true; }
    notes.push(...run([{ kind: 'gain-control', bind: 'sourceId', controllerId: rows[0][0], untilEndOfTurn: false }]));
    return true;
  }
  return false;
}
