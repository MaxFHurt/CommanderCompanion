// Phase 15 batch 47 (agent A): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Old Man Willow: "you may sacrifice another creature or a token. When you do, …" (the older "another creature" reading with the filter widened to "creature or token")
//  - Flamehold Grappler: "copy the next spell you cast this turn when you cast it. You may choose new targets for the copy." (a player permission; transactions.js marks the spell, keyword-triggers.js queues one storm-style copy)
//  - Soulfire Grand Master: "The next time you cast an instant or sorcery spell from your hand this turn, put that card into your hand instead of into your graveyard as it resolves." (a player permission read in ops.js when the spell is cast)
//  - Dead Before Sunrise: "Until end of turn, outlaw creatures you control get +1/+0 and gain "{T}: This creature deals damage equal to its power to target creature.""
//  - Bolg of the North: "you may sacrifice another creature. When you do, Bolg deals damage equal to that creature's power to another target creature. If excess damage was dealt this way, amass Goblins X, where X is that excess damage." (the sacrificed creature's last power; excess from the damage event)
//  - Terrific Team-Up: "One or two target creatures you control each get +1/+0 until end of turn. They each deal damage equal to their power to target creature an opponent controls." (+ casting.js: "costs {2} less if you control a permanent with mana value 4 or greater")
//  - Forum Filibuster: "Create a 2/1 white and black Inkling creature token with flying. When you do, return up to one target Aura or Equipment card from your graveyard to the battlefield attached to that token." (a yes/no, then the card; the card is attached to the new token)
//  - Reckless Crew: "Create X 2/1 … tokens, where X is …. For each of those tokens, you may attach an Equipment you control to it." (one question per token before resolution: which Equipment, or none; gatherB157A)
//  - See the Unwritten: "Reveal the top eight cards of your library. You may put a creature card from among them onto the battlefield. Put the rest into your graveyard. Ferocious — If you control a creature with power 4 or greater, you may put two creature cards onto the battlefield instead of one." (two dig readings, each asked only when its condition says so)
//  - Genesis Storm: "Reveal cards from the top of your library until you reveal a nonland permanent card. You may put that card onto the battlefield. Then put all cards revealed this way that weren't put onto the battlefield on the bottom of your library in a random order." (the question shows the revealed card first: gatherB157A)
//  - Owen Grady, Raptor Trainer: "Put your choice of a reach, menace, trample, or haste counter on target Dinosaur." (a question for the counter kind before resolution)
//  - Return from Extinction (mode 2): "Return two target creature cards that share a creature type from your graveyard to your hand." (two questions: the first card, then one that shares a type with it)
//  - Loaming Shaman: "target player shuffles any number of target cards from their graveyard into their library." (a player, then any number of cards from that player's graveyard)
//  - Aid the Fallen, Season of Renewal: "Choose one or both —" (abilities.js modalSpellSpec; ops.js keeps two modes' clashing target binds apart)
//  - Dollhouse of Horrors: "Create a token that's a copy of the exiled card, except it's a 0/0 Construct artifact in addition to its other types and it has "This token gets +1/+1 for each Construct you control." It gains haste until end of turn."
import { definitionFor, locateCardInGame, moveCard, applyEffects, cardMatchesFilter, resolveAmount, parseCondition, copyableDef } from './effects.js';
import { cardFitsWords } from './effects-catalog.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

/** Whole-text reader: returns a compiled result or null. */
export function wholeB157A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // --- Old Man Willow: "you may sacrifice another creature or a token. When you do, <rest>"
  if ((m = s.match(/^(you may )?sacrifice another creature or an? token\. (When you do, .+)$/i))) {
    const a = compileFn(`${m[1] || ''}sacrifice another creature. ${m[2]}`, { sourceName });
    if (!ok(a)) return null;
    const sac = a.effects.find(e => e.kind === 'sacrifice-many');
    if (!sac || sac.filter !== 'creature' || !sac.notSource) return null;
    const q = a.requirements.find(r => r.kind === 'card-selection' && r.bind === sac.bind);
    if (!q) return null;
    return {
      ...a,
      effects: a.effects.map(e => (e === sac ? { ...e, filter: 'creature or token' } : e)),
      requirements: a.requirements.map(r => (r === q ? { ...r, filter: 'creature or token', label: 'another creature or a token to sacrifice' } : r.kind === 'yes-no' ? { ...r, label: 'sacrifice another creature or a token?' } : r))
    };
  }

  // --- Dollhouse of Horrors: copy of the card exiled as the cost, a 0/0 Construct artifact that counts Constructs, with haste this turn
  if (/^create a token that'?s a copy of the exiled card, except it'?s a 0\/0 construct artifact in addition to its other types and it has "this token gets \+1\/\+1 for each construct you control\."? it gains haste until end of turn\.?(?: activate only as a sorcery\.?)?$/i.test(s)) {
    return done([{ kind: 'b157A-construct-copy' }]);
  }

  // --- Bolg of the North
  if ((m = s.match(/^you may sacrifice another creature\. when you do, (.+?) deals damage equal to that creature'?s power to another target creature\. if excess damage was dealt this way, amass goblins x, where x is that excess damage\.?$/i))) {
    const a = compileFn(`you may sacrifice another creature. When you do, ${m[1]} deals damage equal to that creature's power to another target creature.`, { sourceName });
    if (!ok(a) || a.effects.length !== 4) return null;
    const [c1, sac, c2, dmg] = a.effects;
    if (c1.kind !== 'condition' || sac.kind !== 'sacrifice-many' || c2.kind !== 'condition' || dmg.kind !== 'damage' || dmg.amount?.kind !== 'event-card-power' || !dmg.bind) return null;
    return { ...a, effects: [c1, sac, c2, { ...dmg, amount: { kind: 'binding', bind: 'sacrificedPower' } }, { kind: 'condition', test: 'b114-way-excess', skip: 1 }, { kind: 'amass', type: 'Goblins', amount: { kind: 'b114-excess' } }] };
  }

  // --- Return from Extinction (mode 2)
  if (/^return two target creature cards that share a creature type from your graveyard to your hand\.?$/i.test(s)) {
    return done([{ kind: 'b157A-return-pair', bind: 'b157Apair0' }], [{ kind: 'b157A-pair-share-type', bind: 'b157Apair0', label: 'two creature cards that share a creature type' }]);
  }

  // --- Loaming Shaman
  if (/^target player shuffles any number of target cards from their graveyard into their library\.?$/i.test(s)) {
    return done([{ kind: 'b157A-shuffle-gy-cards', playerBind: 'player0', bind: 'b157Agy0' }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' }, { kind: 'b157A-gy-of-player', bind: 'b157Agy0', playerBind: 'player0', label: 'any number of cards from their graveyard' }]);
  }

  // --- Genesis Storm
  if ((m = s.replace(/^when you cast this spell, copy it for each time you've cast your commander from the command zone this game\.(?: you may choose new targets for the copies\.)? /i, '').match(/^reveal cards from the top of your library until you reveal an? ([a-z ]+?) card\. you may put that card onto the battlefield\. then put all cards revealed this way that weren'?t put onto the battlefield on the bottom of your library in a random order\.?$/i))) {
    const probe = compileFn(`Reveal cards from the top of your library until you reveal a ${m[1]} card. Put that card onto the battlefield and the rest on the bottom of your library in a random order.`, { sourceName });
    if (!ok(probe) || probe.effects.length !== 1 || probe.effects[0].kind !== 'reveal-until' || probe.effects[0].dest?.to !== 'battlefield' || probe.effects[0].rest !== 'bottom') return null;
    return done([{ kind: 'b157A-reveal-until-may', filter: probe.effects[0].filter, bind: 'b157Aput0' }], [{ kind: 'b157A-reveal-until-ask', bind: 'b157Aput0', filter: probe.effects[0].filter }]);
  }

  // --- Owen Grady, Raptor Trainer
  if ((m = s.match(/^put your choice of an? ([a-z]+(?:, (?:or )?[a-z]+)+|[a-z]+ or [a-z]+) counter on (target [A-Z][a-z]+(?: you control)?)\.(?: activate only as a sorcery\.?)?$/i))) {
    const kinds = m[1].split(/,\s*(?:or\s+)?|\s+or\s+/).map(x => x.trim().toLowerCase()).filter(Boolean);
    if (kinds.length < 2 || !kinds.every(k => /^(?:flying|first strike|double strike|deathtouch|haste|hexproof|indestructible|lifelink|menace|reach|shadow|trample|vigilance)$/.test(k))) return null;
    const a = compileFn(`Put a ${kinds[0]} counter on ${m[2]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'counter' || a.effects[0].amount !== 1 || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || a.requirements[0].bind !== a.effects[0].bind) return null;
    return done([{ ...a.effects[0], counter: null, counterBind: 'b157Akind0', kind: 'b157A-counter-choice' }], [...a.requirements, { kind: 'b157A-choose-from', bind: 'b157Akind0', options: kinds, label: `Choose a counter: ${kinds.join(', ')}` }]);
  }

  // --- See the Unwritten
  if ((m = s.match(/^(reveal the top (\w+) cards of your library)\. you may put a creature card from among them onto the battlefield\. put the rest into your graveyard\. (?:ferocious [—-] )?if you control (a creature with power 4 or greater), you may put two creature cards onto the battlefield instead of one\.?$/i))) {
    const a = compileFn(`${m[1]}. You may put a creature card from among them onto the battlefield. Put the rest into your graveyard.`, { sourceName });
    const b = compileFn(`${m[1]}. You may put two creature cards from among them onto the battlefield. Put the rest into your graveyard.`, { sourceName });
    const cond = parseCondition(`you control ${m[3]}`);
    if (!ok(a) || !ok(b) || !cond || a.effects.length !== 1 || b.effects.length !== 1 || a.effects[0].kind !== 'dig' || b.effects[0].kind !== 'dig' || a.requirements.length !== 1 || b.requirements.length !== 1) return null;
    if (a.effects[0].picks?.length !== 1 || a.effects[0].picks[0].max !== 1 || b.effects[0].picks?.length !== 1 || b.effects[0].picks[0].max !== 2) return null;
    const b2 = 'b157Adig1', d2 = { ...b.effects[0], bind: b2 }, q2 = { ...b.requirements[0], bind: b2, onlyIf: cond };
    return done([{ kind: 'condition', ...cond, negate: true, skip: 1 }, a.effects[0], { kind: 'condition', ...cond, skip: 1 }, d2], [{ ...a.requirements[0], onlyIf: { ...cond, negate: true } }, q2]);
  }

  // --- Forum Filibuster
  if ((m = s.match(/^(create an? .+? creature token(?: with [a-z, ]+)?)\. when you do, return up to one target (Aura or Equipment|Aura|Equipment) card from your graveyard to the battlefield attached to that token\.?$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'create-token' || a.effects[0].amount !== 1 || a.requirements.length) return null;
    const g = compileFn(`Return target ${m[2]} card from your graveyard to the battlefield.`, { sourceName });
    if (!ok(g) || g.effects.length !== 1 || g.effects[0].kind !== 'return-from-graveyard' || g.requirements.length !== 1 || g.requirements[0].kind !== 'graveyard-target') return null;
    const gb = g.requirements[0].bind, yb = 'b157Ayes0';
    return done([a.effects[0], { kind: 'condition', test: 'chosen', bind: yb, skip: 1 }, { kind: 'b157A-return-attached', ret: g.effects[0] }],
      [{ kind: 'yes-no', bind: yb, label: `Return an ${m[2]} card from your graveyard attached to the new token?` }, { ...g.requirements[0], optional: true, onlyIf: { test: 'chosen', bind: yb } }]);
  }

  // --- Reckless Crew
  if ((m = s.match(/^(create x .+? tokens, where x is .+?)\. for each of those tokens, you may attach an Equipment you control to it\.?$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'set-x' || a.effects[1].kind !== 'create-token' || a.effects[1].amount !== 'X' || a.requirements.length) return null;
    return done([...a.effects, { kind: 'b157A-attach-each-new', bind: 'b157Apicks0' }], [{ kind: 'b157A-attach-each', bind: 'b157Apicks0', amount: a.effects[0].amount }]);
  }

  // --- Terrific Team-Up
  if (/^one or two target creatures you control each get \+1\/\+0 until end of turn\. they each deal damage equal to their power to target creature an opponent controls\.?$/i.test(s)) {
    const a = compileFn('One or two target creatures you control each get +1/+0 until end of turn.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'b101-each-bound' || a.requirements.length !== 1 || a.requirements[0].kind !== 'multi-target' || a.requirements[0].min !== 1 || a.requirements[0].max !== 2) return null;
    return done([...a.effects, { kind: 'b157A-each-deal', bind: a.requirements[0].bind, targetBind: 'target1' }], [...a.requirements, { kind: 'target', bind: 'target1', scope: 'target creature an opponent controls', label: 'target creature an opponent controls' }]);
  }

  // --- Flamehold Grappler
  if (/^copy the next spell you cast this turn when you cast it\.?(?: you may choose new targets for the copy\.?)?$/i.test(s)) return done([{ kind: 'b157A-next-copy' }]);

  // --- Soulfire Grand Master
  if (/^the next time you cast an instant or sorcery spell from your hand this turn, put that card into your hand instead of into your graveyard as it resolves\.?$/i.test(s)) return done([{ kind: 'b157A-next-return' }]);

  // --- Dead Before Sunrise
  if ((m = s.match(/^until end of turn, outlaw creatures you control get \+1\/\+0 and gain "(\{T\}: This creature deals damage equal to its power to target creature\.)"\.?$/i))) {
    return done([{ kind: 'pump-each', scope: 'you', filter: OUTLAW, power: 1, toughness: 0, expires: 'cleanup' }, { kind: 'b157A-grant-each', filter: OUTLAW, text: m[1] }]);
  }
  return null;
}
const OUTLAW = 'creature|anysub:Assassin,Mercenary,Pirate,Rogue,Warlock';

/** Effect dispatcher: returns true when it handled the effect. */
export function applyB157A(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b157A-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  if (k === 'b157A-construct-copy') {
    const id = [].concat(bindings.lastMoved || [])[0];
    const hit = id ? locateCardInGame(game, id) : null;
    const d = hit ? copyableDef(game, hit.card) : null;
    if (!d) { notes.push('There is nothing to copy.'); return true; }
    run([{ kind: 'create-token', amount: 1, name: d.name, typeLine: 'Token Artifact Creature — Construct', oracleText: `${d.oracleText || ''}\nThis token gets +1/+1 for each Construct you control.`, power: '0', toughness: '0', keywords: [...(d.keywords || [])], colors: d.colors || [], tempKeywords: ['Haste'] }]);
    notes.push(`${me?.displayName || 'You'} create a token copy of ${d.name}, a 0/0 Construct artifact.`);
    return true;
  }
  if (k === 'b157A-next-copy') {
    if (me) me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b157A-next-copy', expires: 'cleanup' }];
    notes.push('The next spell you cast this turn will be copied when you cast it.');
    return true;
  }
  if (k === 'b157A-next-return') {
    if (me) me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b157A-next-return', expires: 'cleanup' }];
    notes.push('The next instant or sorcery spell you cast from your hand this turn returns to your hand as it resolves.');
    return true;
  }
  if (k === 'b157A-return-attached') {
    const gid = bindings[effect.ret.bind];
    if (!gid) { notes.push('Nothing was returned.'); return true; }
    const tok = [].concat(bindings.lastCreated || []).slice(-1)[0];
    run([effect.ret]);
    const back = locateCardInGame(game, gid), host = tok && locateCardInGame(game, tok);
    if (!back || back.zone !== 'battlefield') { notes.push('The card did not return.'); return true; }
    if (!host || host.zone !== 'battlefield') { notes.push('The token is gone, so it stays unattached.'); return true; }
    bindings.__b157Aatt = gid; bindings.__b157Ahost = tok;
    run([{ kind: 'attach', equipmentBind: '__b157Aatt', creatureBind: '__b157Ahost' }]);
    return true;
  }
  if (k === 'b157A-attach-each-new') {
    // the tokens just made, in order, each with the Equipment its controller picked for it (none: nothing)
    const toks = [].concat(bindings.lastCreated || []).slice(-Math.max(0, Number(bindings.X) || 0) || undefined), picks = [].concat(bindings[effect.bind] || []);
    let n = 0;
    for (let i = 0; i < toks.length; i++) {
      const eq = picks[i];
      if (!eq || eq === 'none') continue;
      const e = locateCardInGame(game, eq), t = locateCardInGame(game, toks[i]);
      if (!e || e.zone !== 'battlefield' || !t || t.zone !== 'battlefield') continue;
      bindings.__b157Aeq = eq; bindings.__b157Atk = toks[i];
      run([{ kind: 'attach', equipmentBind: '__b157Aeq', creatureBind: '__b157Atk' }]);
      n++;
    }
    notes.push(n ? `${n} Equipment attached to the new tokens.` : 'No Equipment was attached.');
    return true;
  }
  if (k === 'b157A-reveal-until-may') {
    const lib = me?.deck?.remainingLibrary || [];
    const at = lib.findIndex(c => cardFitsWords(definitionFor(game, c), effect.filter));
    const revealed = at < 0 ? [...lib] : lib.slice(0, at + 1), hit = at < 0 ? null : lib[at];
    const put = !!hit && bindings[effect.bind] === 'yes';
    if (put) moveCard(game, hit.instanceId, 'battlefield', { controllerId, onEvent: emit });
    const rest = revealed.filter(c => !(put && c === hit));
    for (const c of rest) { const i = lib.indexOf(c); if (i >= 0) lib.splice(i, 1); }
    for (let j = rest.length - 1; j > 0; j--) { const i = Math.floor(Math.random() * (j + 1)); [rest[j], rest[i]] = [rest[i], rest[j]]; }
    lib.push(...rest);
    bindings.lastMoved = put ? [hit.instanceId] : [];
    notes.push(hit ? `${me.displayName} reveals ${revealed.length} card${revealed.length === 1 ? '' : 's'}, ending with ${definitionFor(game, hit)?.name}${put ? ', and puts it onto the battlefield' : ''}.` : `${me.displayName} reveals their whole library and finds no ${effect.filter} card.`);
    return true;
  }
  if (k === 'b157A-counter-choice') {
    const kind = bindings[effect.counterBind];
    if (!kind) { notes.push('No counter was chosen.'); return true; }
    run([{ kind: 'counter', bind: effect.bind, counter: kind, amount: effect.amount }]);
    return true;
  }
  if (k === 'b157A-return-pair') {
    const ids = [].concat(bindings[effect.bind] || []).filter(Boolean);
    let n = 0;
    for (const id of ids) { const h = locateCardInGame(game, id); if (h && h.zone === 'graveyard') { moveCard(game, id, 'hand', { onEvent: emit }); n++; } }
    notes.push(n ? `${n} creature card${n === 1 ? '' : 's'} return to hand.` : 'No creature cards were returned.');
    return true;
  }
  if (k === 'b157A-shuffle-gy-cards') {
    const pid = [].concat(bindings[effect.playerBind] || [])[0], owner = (game.players || []).find(p => p.playerId === pid);
    const ids = [].concat(bindings[effect.bind] || []).filter(Boolean);
    let n = 0;
    for (const id of ids) { const h = locateCardInGame(game, id); if (h && h.zone === 'graveyard' && owner && h.player?.playerId === owner.playerId) { moveCard(game, id, 'library', { onEvent: emit }); n++; } }
    if (owner) { const lib = owner.deck.remainingLibrary; for (let j = lib.length - 1; j > 0; j--) { const i = Math.floor(Math.random() * (j + 1)); [lib[j], lib[i]] = [lib[i], lib[j]]; } }
    notes.push(`${n} card${n === 1 ? '' : 's'} shuffled from ${owner?.displayName || 'the'} graveyard into the library.`);
    return true;
  }
  if (k === 'b157A-each-deal') {
    // each chosen creature that is still on the battlefield deals damage equal to its power to the one target (the target already gone: nothing more)
    const raw = bindings[effect.bind], ids = Array.isArray(raw) ? raw : raw ? [raw] : [], targetId = bindings[effect.targetBind];
    let n = 0;
    for (const id of ids) {
      const src = locateCardInGame(game, id), tgt = locateCardInGame(game, targetId);
      if (!src || src.zone !== 'battlefield' || !tgt || tgt.zone !== 'battlefield') continue;
      run([{ kind: 'damage-from-selected-creature', sourceId: id, targetId }]);
      n++;
    }
    if (!n) notes.push('No creature could deal damage.');
    return true;
  }
  if (k === 'b157A-grant-each') {
    const cards = (me?.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, effect.filter));
    for (const card of cards) {
      card.temporaryGrants = [...(card.temporaryGrants || []), { text: effect.text, until: 'turn', turn: game.turnNumber }];
      card.grantedText = [...(card.grantedText || []), effect.text];
    }
    notes.push(`${cards.length} outlaw creature${cards.length === 1 ? '' : 's'} gain "${effect.text}" until end of turn.`);
    return true;
  }
  return false;
}

/** Questions asked before the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB157A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind === 'b157A-choose-from') {
    bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title, prompt: req.label, options: req.options.map(o => ({ id: o, label: `${o[0].toUpperCase()}${o.slice(1)}` })) }));
    return true;
  }
  if (req.kind === 'b157A-pair-share-type') {
    const me = ctx?.player, gy = (me?.deck?.graveyard || []).filter(c => /\bCreature\b/.test(String(util.defOf(game, c)?.typeLine || '').split('\u2014')[0]));
    const typesOf = c => { const d = util.defOf(game, c); return { ling: /\bchangeling\b/i.test(`${d?.oracleText || ''} ${(d?.keywords || []).join(' ')}`), set: new Set(String(d?.typeLine || '').split('\u2014')[1]?.trim().split(/\s+/).filter(Boolean) || []) }; };
    const shares = (a, b) => { const x = typesOf(a), y = typesOf(b); if (x.ling && (y.ling || y.set.size)) return true; if (y.ling && x.set.size) return true; return [...x.set].some(t => y.set.has(t)); };
    const firsts = gy.filter(a => gy.some(b => b !== a && shares(a, b)));
    if (!firsts.length) { bindings[req.bind] = []; return true; }
    const first = ask(`${key}:1`, () => ({ ...base, kind: 'choose-one', title, prompt: 'Choose the first creature card (the second must share a creature type with it).', options: firsts.map(c => util.cardOption(game, c, me, 'Graveyard')) }));
    const seconds = gy.filter(b => b.instanceId !== first && shares(gy.find(c => c.instanceId === first), b));
    const second = ask(`${key}:2`, () => ({ ...base, kind: 'choose-one', title, prompt: 'Choose the second creature card, sharing a creature type with the first.', options: seconds.map(c => util.cardOption(game, c, me, 'Graveyard')) }));
    bindings[req.bind] = [first, second];
    return true;
  }
  if (req.kind === 'b157A-gy-of-player') {
    const q = (game.players || []).find(p => p.playerId === [].concat(bindings[req.playerBind] || [])[0]), rows = q?.deck?.graveyard || [];
    bindings[req.bind] = !rows.length ? [] : ask(key, () => ({ ...base, kind: 'choose-many', title, prompt: `Choose any number of cards from ${q.displayName}'s graveyard to shuffle into their library.`, min: 0, max: rows.length, options: rows.map(c => util.cardOption(game, c, q, 'Graveyard')) }));
    return true;
  }
  if (req.kind === 'b157A-reveal-until-ask') {
    const me = ctx?.player, lib = me?.deck?.remainingLibrary || [];
    const at = lib.findIndex(c => cardFitsWords(util.defOf(game, c), req.filter));
    if (at < 0) { bindings[req.bind] = 'no'; return true; }
    const shown = lib.slice(0, at + 1).map(c => util.defOf(game, c)?.name || 'a card');
    bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', private: false, title, prompt: `You reveal ${shown.length} card${shown.length === 1 ? '' : 's'}: ${shown.join(', ')}. Put ${shown[shown.length - 1]} onto the battlefield?`, options: [{ id: 'yes', label: 'Put it onto the battlefield' }, { id: 'no', label: 'Don\u2019t' }] })) === 'yes' ? 'yes' : 'no';
    return true;
  }
  if (req.kind !== 'b157A-attach-each') return false;
  const me = ctx?.player;
  const n = Math.max(0, Number(resolveAmount(game, me.playerId, req.amount, { ...bindings, sourceId: bindings.sourceId })) || 0);
  const eqs = (me?.deck?.battlefield || []).filter(c => /\bEquipment\b/.test(String(util.defOf(game, c)?.typeLine || '')));
  const picks = [];
  if (eqs.length) for (let i = 0; i < n; i++) {
    const pick = ask(`${key}:${i}`, () => ({ ...base, cancellable: false, kind: 'choose-one', title: `${ctx?.sourceName || 'Effect'} — token ${i + 1} of ${n}`, prompt: `Attach an Equipment you control to token ${i + 1}?`, options: [{ id: 'none', label: 'Don\u2019t attach' }, ...eqs.map(c => util.cardOption(game, c, me))] }));
    picks.push(pick === 'none' ? null : pick);
  }
  bindings[req.bind] = picks;
  return true;
}
