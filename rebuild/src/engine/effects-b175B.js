// Phase 14 batch 65 (agent B, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Destructive Flow: "that player sacrifices a nonbasic land [of their choice]" (the existing "that player sacrifices a land" with a nonbasic filter).
//  - Torture Chamber / Molten Hydra: "It deals damage to <target> equal to the number of <kind> counters removed as a cost / this way."
//    (ops.js counts "Remove all <kind> counters from this …" before it is paid and leaves it in bindings.costCount)
//  - Casting of Bones: "Draw N cards, then discard M of them." (the cards about to be drawn are offered; the answer is applied by b158A-discard-unless)
//  - Xenic Poltergeist: "Until your next upkeep, target … becomes …" (read as "until your next turn": nothing can happen between the two)
//  - Geth, Thane of Contracts: "Return target creature card from your graveyard to the battlefield. It gains "If this creature would leave the battlefield, exile it instead …""
//  - Rites of Initiation: "Discard any number of cards at random. Creatures you control get +1/+0 until end of turn for each card discarded this way."
//  - Fertile Imagination: "Choose a card type. Target opponent reveals their hand. Create two 1/1 green Saproling creature tokens for each card of the chosen type revealed this way."
//  - Invoke the Ancients: "Create two 4/5 … tokens. For each of them, put your choice of a reach counter, a vigilance counter, or a trample counter on it." (one choice per token, asked up front)
//  - Covenant of Minds: "Reveal the top three cards of your library. Target opponent may choose to put those cards into your hand. If they don't, put those cards into your graveyard and draw five cards."
//  - Woodcaller Automaton: "If you cast it, untap target land you control. It becomes a Treefolk creature with haste and base power and toughness equal to this creature's power and toughness. It's still a land."
//  - Cloudseeder: "Create a 1/1 blue Faerie creature token named Cloud Sprite. It has flying and \"This token can block only creatures with flying.\"" (rules.js validateBlock enforces the block limit)
//  - Paralyze: "That player may pay {4}. If the player does, untap the creature." (the enchanted creature's controller pays; the b145B unless-pays way)
//  - Otherworldly Escort: "If it's not a Spirit, return it to the battlefield under its owner's control with four charge counters on it. It's a Spirit Detective."
//    (the dead creature's last-known types decide; it comes back as a Spirit Detective, which stops a second return)
//  - Soul of Emancipation: "Destroy up to three other target nonland permanents. For each of those permanents, its controller creates a 3/3 white Angel creature token with flying."
//    (one token per chosen permanent that was still there as it resolved, for the controller it had; an indestructible one still gives its controller a token)
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUMW = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const KW = ['flying', 'first strike', 'double strike', 'deathtouch', 'haste', 'hexproof', 'indestructible', 'lifelink', 'menace', 'reach', 'trample', 'vigilance'];
const CARD_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'];

/** Whole-text reader: returns a compiled result or null. */
export function wholeB175B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Destructive Flow ----
  if ((m = s.match(/^that player sacrifices an? (nonbasic land)(?: of their choice)?$/i))) {
    const r = c('That player sacrifices a land.');
    const e = ok(r) ? r.effects[0] : null, q = r?.requirements?.[0];
    if (!e || r.effects.length !== 1 || e.kind !== 'sacrifice-many' || e.playerBind !== 'eventPlayer' || r.requirements.length !== 1 || q.kind !== 'card-selection' || q.playerBind !== 'eventPlayer') return null;
    const filter = 'land|non:basic';
    return done([{ ...e, filter }], [{ ...q, filter, label: `Choose a ${m[1].toLowerCase()} to sacrifice` }]);
  }

  // ---- Torture Chamber / Molten Hydra ----
  if ((m = s.match(/^it deals damage to (target creature|any target|target creature or planeswalker|target player|target opponent) equal to the number of ([a-z+\/0-9-]+) counters removed (?:as a cost|this way)$/i))) {
    const r = c(`${sourceName} deals that much damage to ${m[1]}.`);
    const d = ok(r) ? r.effects[0] : null;
    if (!d || r.effects.length !== 1 || d.kind !== 'damage' || d.amount?.kind !== 'binding' || d.amount.bind !== 'eventAmount') return null;
    return done([{ kind: 'b175B-cost-damage', counter: m[2].toLowerCase(), inner: d }], r.requirements);
  }

  // ---- Casting of Bones ----
  if ((m = s.match(/^draw (a|one|two|three|four|five) cards?, then discard (a card|one|two) of them$/i))) {
    const n = NUMW[m[1].toLowerCase()], k = /card/i.test(m[2]) ? 1 : NUMW[m[2].toLowerCase()];
    const d = c(`Draw ${m[1]} ${n === 1 ? 'card' : 'cards'}.`);
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'draw' || d.effects[0].scope !== 'you' || d.requirements.length || k > n) return null;
    return done([d.effects[0], { kind: 'b158A-discard-unless', bind: 'b175Bdd' }], [{ kind: 'b175B-discard-drawn', bind: 'b175Bdd', draw: n, n: k, label: `discard ${k === 1 ? 'one of the cards you draw' : `${k} of the cards you draw`}` }]);
  }

  // ---- Xenic Poltergeist ----
  if ((m = s.match(/^until your next upkeep, (target [a-z ]+ becomes an? .+)$/i)) && /\bbecomes an? /i.test(m[1]) && !/\bupkeep\b/i.test(m[1])) {
    const r = c(`Until your next turn, ${m[1]}.`);
    const a = ok(r) ? r.effects.find(e => e.kind === 'animate') : null;
    if (!a || a.expires !== 'your-next-turn' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return r;
  }

  // ---- Geth, Thane of Contracts ----
  if ((m = s.match(/^(return target creature card from your graveyard to the battlefield)\. it gains "if this (?:creature|permanent) would leave the battlefield, exile it instead of putting it anywhere else\.?"\.?(?: activate only as a sorcery)?$/i))) {
    const r = c(`${m[1]}. If it would leave the battlefield, exile it instead of putting it anywhere else.${/activate only as a sorcery/i.test(s) ? ' Activate only as a sorcery.' : ''}`);   // the restriction is read by ops.js / legal.js
    if (!ok(r) || r.effects.length < 2 || r.effects[0].kind !== 'return-from-graveyard' || r.effects[0].to !== 'battlefield' || r.effects[1].kind !== 'mark-exile-if-leaves' || r.requirements.length !== 1) return null;
    return r;
  }

  // ---- Rites of Initiation ----
  if (/^discard any number of cards at random\. creatures you control get \+1\/\+0 until end of turn for each card discarded this way$/i.test(s)) {
    const r = c('Discard X cards at random. Creatures you control get +1/+0 until end of turn for each card discarded this way.');
    if (!ok(r) || r.effects.length !== 3 || r.effects[0].kind !== 'b101-discard-random' || r.effects[0].amount !== 'X' || r.effects[1].kind !== 'set-x' || r.effects[2].kind !== 'pump-each' || r.requirements.length) return null;
    return done([{ ...r.effects[0], amount: { kind: 'binding', bind: 'anyNumberB175B' } }, r.effects[1], r.effects[2]], [{ kind: 'b175B-any-number', bind: 'anyNumberB175B', label: 'how many cards to discard at random' }]);
  }

  // ---- Fertile Imagination ----
  if ((m = s.match(/^choose a card type\. (target opponent reveals their hand)\. create (two|three) (1\/1 green saproling creature tokens?) for each card of the chosen type revealed this way$/i))) {
    const rv = c(`${m[1]}.`), tk = c(`Create two ${m[3]}.`);
    if (!ok(rv) || rv.effects.length !== 1 || rv.effects[0].kind !== 'reveal-hand' || rv.requirements.length !== 1 || rv.requirements[0].kind !== 'player' || !ok(tk) || tk.effects.length !== 1 || tk.effects[0].kind !== 'create-token') return null;
    return done([rv.effects[0], { kind: 'b175B-tokens-per-type', playerBind: rv.effects[0].playerBind, typeBind: 'typeB175B', each: NUMW[m[2].toLowerCase()], token: { ...tk.effects[0] } }],
      [{ kind: 'b175B-card-type', bind: 'typeB175B', label: 'a card type' }, ...rv.requirements]);
  }

  // ---- Invoke the Ancients ----
  if ((m = s.match(/^create (two|three|four) (\d+\/\d+ [a-z ]+? creature tokens?)\. for each of them, put your choice of an? ([a-z ]+?) counter, an? ([a-z ]+?) counter, or an? ([a-z ]+?) counter on it$/i))) {
    const kinds = [m[3], m[4], m[5]].map(x => x.toLowerCase());
    if (!kinds.every(x => KW.includes(x))) return null;
    const r = c(`Create ${m[1]} ${m[2]}.`), n = NUMW[m[1].toLowerCase()];
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].amount !== n || r.requirements.length) return null;
    return done([{ kind: 'b175B-token-counters', token: r.effects[0], bind: 'ctrB175B' }], [{ kind: 'b175B-counter-each', bind: 'ctrB175B', n, options: kinds, label: 'a counter for each token' }]);
  }

  // ---- Covenant of Minds ----
  if (/^reveal the top three cards of your library\. target opponent may choose to put those cards into your hand\. if they don't, put those cards into your graveyard and draw five cards$/i.test(s))
    return done([{ kind: 'b175B-covenant', playerBind: 'player0', bind: 'covB175B', n: 3, draw: 5 }],
      [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }, { kind: 'b175B-opp-yes-no', bind: 'covB175B', playerBind: 'player0', n: 3, label: 'put the revealed cards into their hand?' }]);

  // ---- Woodcaller Automaton ----
  if ((m = s.match(/^(if you cast it, untap target land you control)\. it becomes an? ([a-z]+) creature with haste and base power and toughness equal to (?:this creature's|its) power and toughness\. it's still a land$/i)) && CREATURE_TYPES.includes(m[2].charAt(0).toUpperCase() + m[2].slice(1).toLowerCase())) {
    const r = c(`${m[1]}. It becomes a ${m[2]} creature with haste and base power and toughness 0/0. It's still a land.`);
    const i = ok(r) ? r.effects.findIndex(e => e.kind === 'animate') : -1;
    if (i < 0 || r.effects.length !== 3 || r.effects[0].kind !== 'condition' || r.effects[1].kind !== 'untap' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const a = r.effects[i];
    if (a.expires || (a.addTypes || []).join() !== 'Creature' || !(a.keywords || []).includes('Haste') || a.bind !== r.effects[1].bind) return null;
    return done([{ ...r.effects[0], skip: 2 }, r.effects[1], { kind: 'b175B-animate-like-source', fx: a }], r.requirements);   // not cast: neither the untap nor the animation
  }

  // ---- Otherworldly Escort ----
  if ((m = s.match(/^if it's not an? ([a-z]+), return it to the battlefield under its owner's control with (a|one|two|three|four|five) ([a-z]+) counters? on it\. it's an? ([a-z]+) ([a-z]+)$/i))
    && [m[1], m[4], m[5]].every(x => CREATURE_TYPES.includes(x.charAt(0).toUpperCase() + x.slice(1).toLowerCase())) && /^[a-z]+$/i.test(m[3]) && !/^[+-]/.test(m[3])) {
    const r = c("Return it to the battlefield under its owner's control with a +1/+1 counter on it.");
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'return-ids' || r.effects[1].kind !== 'counter' || r.effects[1].bind !== '__returned' || r.requirements.length) return null;
    const cap = x => x.charAt(0).toUpperCase() + x.slice(1).toLowerCase();
    return done([{ kind: 'b175B-guard-type', type: cap(m[1]), skip: 3 }, r.effects[0], { ...r.effects[1], counter: m[3].toLowerCase(), amount: NUMW[m[2].toLowerCase()] },
      { kind: 'animate', bind: '__returned', power: null, toughness: null, addTypes: [], subtypes: [cap(m[4]), cap(m[5])], replaceSubtypes: true, keywords: [], colors: null, expires: null }]);
  }

  // ---- Soul of Emancipation ----
  if ((m = s.match(/^(destroy up to three other target nonland permanents)\. for each of those permanents, its controller creates (an? [^.]+? creature token(?: with [a-z]+)?)$/i))) {
    const d = c(`${m[1]}.`), tk = c(`Create ${m[2]}.`);
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'destroy-many' || d.requirements.length !== 1 || d.requirements[0].kind !== 'multi-target' || d.requirements[0].max !== 3 || !d.requirements[0].notSource
      || !ok(tk) || tk.effects.length !== 1 || tk.effects[0].kind !== 'create-token' || tk.effects[0].amount !== 1 || tk.requirements.length) return null;
    return done([{ kind: 'b175B-destroy-then-tokens', bind: d.effects[0].bind, token: tk.effects[0] }], d.requirements);
  }

  // ---- Cloudseeder ----
  if ((m = s.match(/^create an? (1\/1 [a-z]+ [A-Za-z]+ creature) token named ([A-Z][A-Za-z' ]+?)\. it has flying and "(this token can block only creatures with flying)\.?"$/i))) {
    const r = c(`Create a ${m[1]} token with flying and "This token can block only creatures with flying."`);
    const e = ok(r) ? r.effects[0] : null;
    if (!e || r.effects.length !== 1 || e.kind !== 'create-token' || r.requirements.length || !(e.keywords || []).includes('flying') || !/block only creatures with flying/i.test(e.oracleText || '')) return null;
    return done([{ ...e, name: m[2] }]);
  }

  // ---- Paralyze ----
  if ((m = s.match(/^that player may pay (\{\d+\})\. if the player does, untap the creature$/i))) {
    const u = c('Untap enchanted creature.');
    if (!ok(u) || u.effects.length !== 1 || u.effects[0].kind !== 'untap' || u.effects[0].bind !== '__attached') return null;
    return done([{ kind: 'unless-pays', cost: m[1], payerBind: 'eventPlayer', skip: 1, b145Bdo: 'b175B-untap' }, u.effects[0]]);
  }
  return null;
}

/** Effect applier: returns true when handled. */
export function applyB175B(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b175B-')) return false;

  if (k === 'b175B-cost-damage') {
    // ops.js leaves what the "Remove all <kind> counters" cost removed in bindings.costCount
    const n = Math.max(0, Number(bindings.costCount ?? 0));
    if (!(n > 0)) { notes.push(`No ${effect.counter} counters were removed, so no damage is dealt.`); return true; }
    const saved = bindings.eventAmount;
    bindings.eventAmount = n;
    try { run([effect.inner]); } finally { bindings.eventAmount = saved; }
    return true;
  }

  if (k === 'b175B-tokens-per-type') {
    const q = (game.players || []).find(p => p.playerId === bindings[effect.playerBind]);
    const type = String(bindings[effect.typeBind] || '');
    if (!q || !CARD_TYPES.includes(type)) { notes.push('No card type or player was chosen.'); return true; }
    const rx = type === 'Kindred' ? /\b(?:Kindred|Tribal)\b/ : new RegExp(`\\b${type}\\b`);
    const hit = (q.deck?.hand || []).filter(c => rx.test(String(definitionFor(game, c)?.typeLine || '')));
    notes.push(`${q.displayName} reveals ${hit.length} ${type.toLowerCase()} card${hit.length === 1 ? '' : 's'}${hit.length ? `: ${hit.map(c => definitionFor(game, c)?.name || 'a card').join(', ')}` : ''}.`);
    if (hit.length) run([{ ...effect.token, amount: hit.length * effect.each }]);
    return true;
  }

  if (k === 'b175B-guard-type') {
    // the creature that died: its last-known creature types decide ("if it's not a Spirit")
    const types = String(bindings.eventTypeLine || '').split('\u2014').slice(1).join(' ');
    if (new RegExp(`\\b${effect.type}\\b`).test(types)) { bindings.skipEffects = effect.skip; notes.push(`It was a ${effect.type}, so it does not return.`); }
    return true;
  }

  if (k === 'b175B-destroy-then-tokens') {
    // "other": requirements.js still lists this creature among the choices of a multi-target pick; it is never destroyed
    const ids = [].concat(bindings[effect.bind] || []).filter(id => id !== bindings.sourceId);
    const owners = ids.map(id => { const hit = locateCardInGame(game, id); return hit && hit.zone === 'battlefield' ? (hit.card.controllerId || hit.player?.playerId || null) : null; });
    bindings.__b175Bids = ids;
    if (ids.length) run([{ kind: 'destroy-many', bind: '__b175Bids' }]);
    for (const pid of owners) {
      if (!pid) continue;
      bindings.__b175Bc = pid;
      run([{ ...effect.token, forPlayerBind: '__b175Bc' }]);
    }
    return true;
  }

  if (k === 'b175B-token-counters') {
    const before = (bindings.lastCreated || []).length;
    run([effect.token]);
    const ids = (bindings.lastCreated || []).slice(before), picks = [].concat(bindings[effect.bind] || []);
    ids.forEach((id, i) => {
      const kind = picks[Math.min(i, picks.length - 1)];
      if (!kind) return;
      bindings.__b175Bt = id;
      run([{ kind: 'counter', bind: '__b175Bt', counter: kind, amount: 1 }]);
    });
    return true;
  }

  if (k === 'b175B-covenant') {
    const me = (game.players || []).find(p => p.playerId === controllerId), opp = (game.players || []).find(p => p.playerId === bindings[effect.playerBind]);
    if (!me) return true;
    const cards = (me.deck?.remainingLibrary || []).slice(0, effect.n);
    notes.push(`${me.displayName} reveals ${cards.length ? cards.map(c => definitionFor(game, c)?.name || 'a card').join(', ') : 'no cards'}.`);
    if (opp && bindings[effect.bind] === 'yes') {
      for (const c of cards) moveCard(game, c.instanceId, 'hand', { onEvent: emit });
      notes.push(`${opp.displayName} has those cards put into ${me.displayName}'s hand.`);
    } else {
      for (const c of cards) moveCard(game, c.instanceId, 'graveyard', { onEvent: emit });
      notes.push(`${opp?.displayName || 'The opponent'} doesn't: the cards go to ${me.displayName}'s graveyard and ${me.displayName} draws ${effect.draw} cards.`);
      run([{ kind: 'draw', scope: 'you', amount: effect.draw }]);
    }
    return true;
  }

  if (k === 'b175B-animate-like-source') {
    // "base power and toughness equal to this creature's power and toughness": the source's power and toughness as it resolves
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    if (!src || src.zone !== 'battlefield') { notes.push('The source is gone, so the land does not become a creature.'); return true; }
    const d = definitionFor(game, src.card);
    const p = Math.max(0, Number(effectivePower(src.card, d, game)) || 0), t = Math.max(0, Number(effectiveToughness(src.card, d, game)) || 0);
    run([{ ...effect.fx, power: String(p), toughness: String(t) }]);
    return true;
  }
  return false;
}

/** Questions asked while the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB175B(game, ctx, req, bindings, ask, key, title, base, util) {
  if (!/^b175B-/.test(req.kind)) return false;
  const me = ctx?.player;
  if (req.kind === 'b175B-discard-drawn') {
    const coming = (me?.deck?.remainingLibrary || []).slice(0, Number(req.draw || 0));
    const need = Math.min(Number(req.n || 1), coming.length);
    if (!need) { bindings[req.bind] = []; return true; }
    bindings[req.bind] = need === coming.length ? coming.map(c => c.instanceId)
      : [].concat(ask(key, () => ({ ...base, cancellable: false, kind: 'choose-many', private: true, title, prompt: `Choose ${need} of the cards you are about to draw to discard.`, options: coming.map(c => util.cardOption(game, c, me, 'You draw this')), min: need, max: need })));
    return true;
  }
  if (req.kind === 'b175B-any-number') {
    const have = (me?.deck?.hand || []).filter(c => c.instanceId !== bindings.sourceId).length;
    bindings[req.bind] = have === 0 ? 0 : Math.max(0, Math.min(have, Number(ask(key, () => ({ ...base, cancellable: false, kind: 'number', title, prompt: `How many cards do you discard at random? (0 to ${have})`, min: 0, max: have })) ?? 0)));
    return true;
  }
  if (req.kind === 'b175B-card-type') {
    const pick = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title, prompt: 'Choose a card type.', options: CARD_TYPES.map(t => ({ id: t, label: t })) }));
    bindings[req.bind] = CARD_TYPES.includes(pick) ? pick : CARD_TYPES[0];
    return true;
  }
  if (req.kind === 'b175B-counter-each') {
    const picks = [];
    for (let i = 0; i < Number(req.n || 1); i++) {
      const pick = ask(`${key}:${i}`, () => ({ ...base, cancellable: false, kind: 'choose-one', title, prompt: `Token ${i + 1} of ${req.n}: choose the counter to put on it.`, options: req.options.map(o => ({ id: o, label: `A ${o} counter` })) }));
      picks.push(req.options.includes(pick) ? pick : req.options[0]);
    }
    bindings[req.bind] = picks;
    return true;
  }
  if (req.kind === 'b175B-opp-yes-no') {
    const opp = (game.players || []).find(p => p.playerId === bindings[req.playerBind]);
    if (!opp || !me) { bindings[req.bind] = 'no'; return true; }
    const cards = (me.deck?.remainingLibrary || []).slice(0, Number(req.n || 3)).map(c => util.defOf(game, c)?.name || 'a card');
    const pick = ask(key, () => ({ ...base, playerId: opp.playerId, cancellable: false, kind: 'choose-one', title: `${ctx?.sourceName || 'Covenant of Minds'} — ${opp.displayName}`,
      prompt: `${me.displayName} reveals ${cards.join(', ') || 'no cards'}. Put those cards into ${me.displayName}'s hand? If you don't, they go to ${me.displayName}'s graveyard and ${me.displayName} draws five cards.`,
      options: [{ id: 'yes', label: `Put them into ${me.displayName}'s hand` }, { id: 'no', label: 'No: they go to the graveyard and they draw five cards' }] }));
    bindings[req.bind] = pick === 'yes' ? 'yes' : 'no';
    return true;
  }
  return false;
}
