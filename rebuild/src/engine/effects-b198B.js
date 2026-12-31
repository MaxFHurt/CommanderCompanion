// Card rules batch 88 (agent B): popular cards still by hand (fifth pass). All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability
// resolves are asked by gatherB198B (hooked in ops.js, before the effects run).
import { definitionFor, locateCardInGame, moveCard, exiledWith } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { candidatesFor, protectedFrom } from '../game/requirements.js';
import { enchantTarget, attach } from '../game/attachments.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\u2019/g, "'").replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const lib = p => p?.deck?.remainingLibrary || [];
const manaValueOf = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
/** Damage that would be lethal: what a creature's toughness still allows, or a planeswalker's loyalty. */
function lethalB198B(game, card) {
  const d = definitionFor(game, card);
  if (!isType(d, 'Creature')) return Number(card.counters?.loyalty || 0);
  return Math.max(0, effectiveToughness(card, d, game) - Number(card.damageMarked || 0));
}
/** An Aura card that can enchant this permanent as it is put onto the battlefield. */
function auraFits(game, aura, host, me) {
  const d = definitionFor(game, aura), words = enchantTarget(d);
  if (!words) return false;
  const h = definitionFor(game, host);
  const want = words.replace(/ you control$/, '');
  if (/ you control$/.test(words) && (host.controllerId || me) !== me) return false;
  if (!(want === 'creature' || want === 'permanent' || want === 'creature or planeswalker')) return false;
  return !protectedFrom(game, host, aura);
}
const shuffled = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Each opponent's reveal for Gift of Perfection: the cards from the top down to the first creature card. */
function reveals(game, me) {
  return living(game).filter(p => p.playerId !== me).map(p => {
    const all = lib(p), at = all.findIndex(c => isType(definitionFor(game, c), 'Creature'));
    return { p, cards: at < 0 ? [...all] : all.slice(0, at + 1), creature: at < 0 ? null : all[at] };
  });
}

/** Put a card onto the battlefield under `me` with a +1/+1 counter; it is a Borg artifact creature and nothing else. */
function assimilate(game, me, id, notes, emit, apply) {
  moveCard(game, id, 'battlefield', { controllerId: me, onEvent: emit });
  const hit = onField(game, id);
  if (!hit) return;
  hit.card.counters = hit.card.counters || {};
  hit.card.counters['+1/+1'] = Number(hit.card.counters['+1/+1'] || 0) + 1;
  hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', addTypes: ['Artifact'], subtypes: ['Borg'], replaceSubtypes: true, keywords: [], colors: null, power: null, toughness: null }];
  notes.push(`${nameOf(game, hit.card)} is assimilated: a Borg artifact creature with a +1/+1 counter, under ${playerOf(game, me)?.displayName || 'your'} control.`);
}

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB198B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase(), me = String(sourceName).toLowerCase();
  const c = t => compileFn(t, { sourceName });
  const one = (kind, extra = {}) => done([{ kind, ...extra }]);
  let m;

  // Summon the School: the spell makes the tokens; the other line is an ability of the card in the graveyard (legal.js abilityZone).
  if ((m = s.match(/^(Create two 1\/1 blue Merfolk Wizard creature tokens)\. Tap four untapped Merfolk you control: Return this card from your graveyard to your hand$/i))) {
    const r = c(`${m[1]}.`);
    return ok(r) ? done(r.effects, r.requirements) : null;
  }
  // Serene Master: the attacker it blocks is the only creature "blocking or blocked by it".
  if (l === "exchange its power and the power of target creature it's blocking until end of combat") {
    return done([{ kind: 'b198B-exchange-power', bind: 'b198Bblocked' }],
      [{ kind: 'target', bind: 'b198Bblocked', scope: 'target creature blocking or blocked by it', label: "target creature it's blocking" }]);
  }
  // Pollen Lullaby
  if ((m = s.match(/^(Prevent all combat damage that would be dealt this turn)\. (Clash with an opponent)\. If you win, creatures that player controls don't untap during the player's next untap step$/i))) {
    const r = c(`${m[1]}. ${m[2]}.`);
    return ok(r) && r.effects.some(e => e.kind === 'clash') ? done([...r.effects, { kind: 'b198B-clash-lock', bind: r.effects.find(e => e.kind === 'clash').bind }], r.requirements) : null;
  }
  // Borg Queen
  if (/^assimilate target creature card from an opponent's graveyard$/i.test(s)) {
    return done([{ kind: 'b198B-assimilate', bind: 'b198Bdead' }],
      [{ kind: 'graveyard-target', bind: 'b198Bdead', scope: "target creature card in an opponent's graveyard", label: "target creature card in an opponent's graveyard" }]);
  }
  // Gift of Perfection
  if (l === 'each opponent reveals cards from the top of their library until they reveal a creature card. assimilate one of the creature cards revealed this way. then each opponent puts the other cards they revealed this way on the bottom of their library in a random order') return one('b198B-gift');
  // Nita: the b151A Dire Fleet Daredevil words, with the ability's timing restriction (legal.js reads that from the ability).
  if ((m = s.match(/^(Exile target instant or sorcery card from an opponent's graveyard\. You may cast it this turn, and mana of any type can be spent to cast that spell\. If that spell would be put into (?:a|your) graveyard, exile it instead)\. Activate only as a sorcery$/i))) {
    const r = c(`${m[1]}.`);
    return ok(r) && r.effects.some(e => e.exileInstead) ? done(r.effects, r.requirements) : null;
  }
  // Obscura Interceptor: the connive, then the reflexive return (nothing else can join the stack in between).
  if (l === "it connives. when it connives this way, return up to one target spell to its owner's hand") {
    const a = c('It connives.'), b = c("Return up to one target spell to its owner's hand.");
    return ok(a) && ok(b) && b.requirements[0]?.kind === 'stack-target' ? done([...a.effects, ...b.effects.map(e => ({ ...e, bind: 'b198Bspell' }))], [...a.requirements, { kind: 'stack-target', bind: 'b198Bspell', scope: 'spell', label: 'up to one target spell', optional: true }]) : null;
  }
  // "<This> deals damage equal to his power to any other target" (Iron Fist's granted ability).
  if ((m = l.match(/^(.+?) deals damage equal to (?:his|her|its|their) power to any other target$/)) && (m[1] === me || m[1] === me.split(',')[0] || m[1] === 'this creature')) {
    const r = c('This creature deals damage equal to its power to any target.');
    return ok(r) && r.requirements.length === 1 ? done(r.effects, [{ ...r.requirements[0], notSource: true, label: 'any other target' }]) : null;
  }
  // Iron Fist: it has the ability until end of turn.
  if ((m = s.match(/^(.+?) gains "(\{T\}: [^"]+ deals damage equal to (?:his|her|its|their) power to any other target)" until end of turn$/i)) && m[1].toLowerCase() === me.split(',')[0]) {
    return done([{ kind: 'grant-text', bind: 'sourceId', texts: [`${m[2]}.`], until: 'turn' }]);
  }
  // Brain Gorgers: a player's sacrifice counters the spell (cast trigger).
  if (l === `any player may sacrifice a creature of their choice. if a player does, counter ${me}`) {
    return done([{ kind: 'b161C-any-player', bind: 'b198Bany', skip: 1 }, { kind: 'b198B-counter-self' }],
      [{ kind: 'b161C-any-player', bind: 'b198Bany', how: 'sacrifice', n: 1, type: 'creature', label: 'sacrifice a creature' }]);
  }
  // Saproling Burst
  if ((m = s.match(/^(Create a green Saproling creature token)\. It has "This token's power and toughness are each equal to the number of fade counters on (.+?)\."?$/i)) && m[2].toLowerCase() === me) return one('b198B-burst-token');
  if (l === "destroy all tokens created with this enchantment. they can't be regenerated") return one('b198B-burst-end');
  // Psychic Rebuttal
  if (l === 'counter target instant or sorcery spell that targets you. spell mastery \u2014 if there are two or more instant and/or sorcery cards in your graveyard, you may copy the spell countered this way. you may choose new targets for the copy') {
    return done([{ kind: 'b198B-psychic', bind: 'b198Bspell' }], [{ kind: 'stack-target', bind: 'b198Bspell', scope: 'spell', spellFilter: 'instant|sorcery', targetsFilter: 'you', label: 'target instant or sorcery spell that targets you' }]);
  }
  // Cheering Fanatic
  if (l === 'choose a card name. spells with the chosen name cost {1} less to cast this turn') return one('b198B-cheap-name');
  // Unleash the Inferno
  if ((m = l.match(/^(.+?) deals (\d+) damage to target creature or planeswalker\. when it deals excess damage this way, destroy target artifact or enchantment an opponent controls with mana value less than or equal to that amount of excess damage$/)) && m[1] === me) {
    return done([{ kind: 'b198B-inferno', bind: 'target0', amount: Number(m[2]) }],
      [{ kind: 'target', bind: 'target0', scope: 'target creature or planeswalker', label: 'target creature or planeswalker' }]);
  }
  // Kayla's Music Box
  if (l === 'look at the top card of your library, then exile it face down') return one('b198B-box-exile');
  if (l === `until end of turn, you may play cards you own exiled with ${me}`) return one('b198B-box-play');
  // Lamplight Phoenix
  if (l.replace(/^you may /, '') === 'exile it and collect evidence 4. if you do, return this card to the battlefield tapped') return one('b198B-phoenix', { need: 4 });
  // Arcane Artisan
  if (l === "target player draws a card, then exiles a card from their hand. if a creature card is exiled this way, that player creates a token that's a copy of that card") {
    return done([{ kind: 'b198B-artisan', playerBind: 'b198Bp' }], [{ kind: 'player', bind: 'b198Bp', label: 'target player' }]);
  }
  if (l === 'exile all tokens created with it at the beginning of the next end step') {
    return done([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b198B-artisan-end' }], requirements: [] }]);
  }
  // Sea Gate Stormcaller
  if (l === 'copy the next instant or sorcery spell with mana value 2 or less you cast this turn when you cast it. if this creature was kicked, copy that spell twice instead. you may choose new targets for the copies') return one('b198B-stormcaller');
  // Distended Mindbender
  if (l === 'target opponent reveals their hand. you choose from it a nonland card with mana value 3 or less and a card with mana value 4 or greater. that player discards those cards') {
    return done([{ kind: 'b198B-mindbender', playerBind: 'b198Bp' }], [{ kind: 'player', bind: 'b198Bp', scope: 'opponent', label: 'target opponent' }]);
  }
  // U.S.S. Farragut
  if (l.replace(/^you may /, '') === 'put a creature card from your hand onto the battlefield. that creature gains haste. at the beginning of the next end step, put it on the bottom of your library. when you do, draw a card') {
    const r = c('Put a creature card from your hand onto the battlefield.');
    const e = r?.effects?.[0];
    return ok(r) && r.effects.length === 1 && e.kind === 'hand-to-battlefield-any' && r.requirements.length === 1 ? done([e, { kind: 'b198B-farragut', bind: e.bind }], r.requirements) : null;
  }
  // Murasa Sproutling
  if (l === 'if it was kicked, return target card with a kicker ability from your graveyard to your hand') return one('b198B-sproutling');
  // Boonweaver Giant
  if (l.replace(/^you may /, '') === 'search your graveyard, hand, and/or library for an aura card and put it onto the battlefield attached to this creature. if you search your library this way, shuffle') return one('b198B-boonweaver');
  return null;
}

// ---------------------------------------------------------------------------------------------
/** ops.js hook: choices made as it resolves. */
export function gatherB198B(game, top, player, bindings, ask) {
  const effects = top.effects || [];
  const base = { playerId: player.playerId, cancellable: false, source: top.label };
  if (effects.some(e => e.kind === 'b198B-gift')) {
    const rows = reveals(game, player.playerId).filter(r => r.creature);
    bindings.b198Bgift = rows.length > 1 ? ask('b198B-gift', () => ({ ...base, kind: 'choose-one', title: 'Gift of Perfection', prompt: 'Assimilate one of the revealed creature cards.',
      options: rows.map(r => ({ id: r.creature.instanceId, label: nameOf(game, r.creature), sub: `${r.p.displayName}'s library`, instanceId: r.creature.instanceId, definitionId: r.creature.definitionId })) })) : rows[0]?.creature.instanceId || null;
  }
  const src = bindings.sourceId, me = player.playerId;
  const d = c => definitionFor(game, c);
  const row = (c, sub) => ({ id: c.instanceId, label: nameOf(game, c), sub: sub || d(c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId });
  const one = (key, prompt, rows, extra = {}) => ask(key, () => ({ ...base, kind: 'choose-one', title: top.label || 'Effect', prompt, options: rows, ...extra }));
  for (const e of effects) {
    if (e.kind === 'b198B-psychic') {
      const obj = (game.stack || []).find(x => x.id === bindings[e.bind]);
      const mastery = (player.deck.graveyard || []).filter(c => /\b(?:Instant|Sorcery)\b/.test(head(d(c)))).length >= 2;
      bindings.b198Bcopy = obj && mastery ? one('b198B-mastery', 'Spell mastery: copy the spell you counter?', [{ id: 'yes', label: 'Copy it' }, { id: 'no', label: 'No copy' }]) === 'yes' : false;
    }
    if (e.kind === 'b198B-cheap-name') bindings.b198Bname = String(ask('b198B-name', () => ({ ...base, kind: 'text', title: top.label || 'Effect', prompt: 'Choose a card name.' })) || '').trim();
    if (e.kind === 'b198B-inferno') {
      const hit = onField(game, bindings[e.bind]);
      const excess = hit ? e.amount - lethalB198B(game, hit.card) : 0;
      const rows = excess > 0 ? candidatesFor(game, { kind: 'target', scope: 'target artifact or enchantment an opponent controls' }, player, locateCardInGame(game, src)?.card || null)
        .filter(r => { const h = onField(game, r.id); return h && h.card.instanceId !== bindings[e.bind] && manaValueOf(d(h.card)) <= excess; }) : [];
      bindings.b198Bbreak = rows.length ? one('b198B-inferno', `${excess} excess damage: destroy an artifact or enchantment with mana value ${excess} or less.`, rows) : null;
    }
    if (e.kind === 'b198B-phoenix') {
      const mine = locateCardInGame(game, src);
      const rows = (player.deck.graveyard || []).filter(c => c.instanceId !== src);
      const total = rows.reduce((n, c) => n + manaValueOf(d(c)), 0);
      bindings.b198Bevidence = mine?.zone === 'graveyard' && total >= e.need ? [].concat(ask('b198B-evidence', () => ({ ...base, kind: 'choose-many', title: top.label || 'Effect', prompt: `You may exile this card and collect evidence ${e.need}: choose other cards with total mana value ${e.need} or more, or none.`, options: rows.map(c => row(c, `Mana value ${manaValueOf(d(c))}`)), min: 0, max: rows.length })) || []) : [];
    }
    if (e.kind === 'b198B-artisan') {
      const who = playerOf(game, bindings[e.playerBind]);
      const pool = who ? [...(who.deck.hand || []), ...lib(who).slice(0, 1)] : [];
      bindings.b198Bgiven = pool.length ? ask('b198B-artisan', () => ({ ...base, playerId: who.playerId, private: true, kind: 'choose-one', title: top.label || 'Effect', prompt: 'You draw a card, then exile a card from your hand. Choose the card to exile (including the one you draw).', options: pool.map(c => row(c)) })) : null;
    }
    if (e.kind === 'b198B-mindbender') {
      const who = playerOf(game, bindings[e.playerBind]);
      const hand = who?.deck?.hand || [];
      const ids = [];
      for (const [key, test, words] of [['low', c => !isType(d(c), 'Land') && manaValueOf(d(c)) <= 3, 'a nonland card with mana value 3 or less'], ['high', c => manaValueOf(d(c)) >= 4, 'a card with mana value 4 or greater']]) {
        const rows = hand.filter(c => !ids.includes(c.instanceId) && test(c)).map(c => row(c));
        if (rows.length) ids.push(rows.length === 1 ? rows[0].id : one(`b198B-mind-${key}`, `${who.displayName}'s hand: choose ${words}.`, rows, { private: true }));
      }
      bindings.b198Bids = ids;
    }
    if (e.kind === 'b198B-sproutling') {
      const source = locateCardInGame(game, src)?.card;
      const rows = source?.kicked ? (player.deck.graveyard || []).filter(c => /(?:^|\n)\s*(?:Multikicker|Kicker)\b/.test(String(d(c)?.oracleText || ''))).map(c => row(c)) : [];
      bindings.b198Bkick = rows.length ? one('b198B-sproutling', 'Return a card with a kicker ability to your hand.', rows) : null;
    }
    if (e.kind === 'b198B-boonweaver') {
      const host = onField(game, src);
      const zones = [['your graveyard', player.deck.graveyard], ['your hand', player.deck.hand], ['your library', lib(player)]];
      const rows = host ? zones.flatMap(([z, list]) => (list || []).filter(c => auraFits(game, c, host.card, me)).map(c => row(c, `In ${z}`))) : [];
      bindings.b198Baura = host ? one('b198B-boon', 'Search for an Aura card to attach to it, or none.', [{ id: 'none', label: 'No Aura' }, ...rows], { private: true }) : null;
    }
  }
}

// ---------------------------------------------------------------------------------------------
export function applyB198B(game, controllerId, effect, bindings, notes, apply, emit) {
  const me = playerOf(game, controllerId), src = bindings.sourceId;
  const def = c => definitionFor(game, c);
  if (effect.kind === 'b198B-psychic') {
    const id = bindings[effect.bind];
    if (!(game.stack || []).some(x => x.id === id)) { notes.push('That spell is no longer on the stack.'); return true; }
    const before = new Set(game.stack.map(x => x.id));
    if (bindings.b198Bcopy) apply([{ kind: 'copy-stack', bind: effect.bind, retarget: true }]);
    apply([{ kind: 'counter-spell', bind: effect.bind }]);
    if ((game.stack || []).some(x => x.id === id)) game.stack = game.stack.filter(x => before.has(x.id));   // it couldn't be countered: nothing was "countered this way"
    return true;
  }
  if (effect.kind === 'b198B-cheap-name') {
    const name = bindings.b198Bname;
    if (!name) { notes.push('No name was chosen.'); return true; }
    game.cheapNameB198B = [...(game.cheapNameB198B || []).filter(x => x.turn === game.turnNumber), { turn: game.turnNumber, name }];
    notes.push(`Spells named ${name} cost {1} less to cast this turn.`);
    return true;
  }
  if (effect.kind === 'b198B-inferno') {
    const hit = onField(game, bindings[effect.bind]);
    if (!hit) { notes.push('That permanent is no longer on the battlefield.'); return true; }
    const lethal = lethalB198B(game, hit.card), before = Number(hit.card.damageMarked || 0);
    apply([{ kind: 'damage', bind: effect.bind, amount: effect.amount, sourceName: def(locateCardInGame(game, src)?.card)?.name || 'Unleash the Inferno' }]);
    const after = onField(game, hit.card.instanceId);
    const dealt = after && /\bCreature\b/.test(head(def(after.card))) ? Number(after.card.damageMarked || 0) - before : effect.amount;
    const pick = bindings.b198Bbreak, target = onField(game, pick);
    if (target && manaValueOf(def(target.card)) <= dealt - lethal) apply([{ kind: 'destroy', bind: 'b198Bbreak' }]);
    return true;
  }
  if (effect.kind === 'b198B-box-exile') {
    const c = lib(me)[0];
    if (!c) return true;
    moveCard(game, c.instanceId, 'exile', { onEvent: emit });
    const moved = locateCardInGame(game, c.instanceId);
    if (moved) moved.card.hiddenExile = true;
    notes.push(`${me.displayName} exiles the top card of their library face down.`);
    return true;
  }
  if (effect.kind === 'b198B-box-play') {
    const cards = exiledWith(game, src).filter(c => c.ownerId === controllerId);
    for (const c of cards) c.playPermission = { playerId: controllerId, until: 'turn', grantedTurn: game.turnNumber };
    notes.push(cards.length ? `${me.displayName} may play ${plural(cards.length, 'card')} exiled with it this turn.` : 'No cards are exiled with it.');
    return true;
  }
  if (effect.kind === 'b198B-phoenix') {
    const ids = [].concat(bindings.b198Bevidence || []).filter(id => locateCardInGame(game, id)?.zone === 'graveyard' && id !== src);
    const total = ids.reduce((n, id) => n + manaValueOf(def(locateCardInGame(game, id).card)), 0);
    if (total < effect.need || locateCardInGame(game, src)?.zone !== 'graveyard') { notes.push('No evidence is collected.'); return true; }
    moveCard(game, src, 'exile', { onEvent: emit });
    for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
    emit({ type: 'collect-evidence', playerId: controllerId, controllerId, sourceId: src });
    moveCard(game, src, 'battlefield', { controllerId, tapped: true, onEvent: emit });
    notes.push('It returns to the battlefield tapped.');
    return true;
  }
  if (effect.kind === 'b198B-artisan') {
    const who = playerOf(game, bindings[effect.playerBind]);
    if (!who) return true;
    apply([{ kind: 'draw', scope: 'you', amount: 1 }], null, who.playerId);
    const hit = locateCardInGame(game, bindings.b198Bgiven);
    if (!hit || hit.zone !== 'hand' || hit.player?.playerId !== who.playerId) { notes.push('No card is exiled.'); return true; }
    const creature = isType(def(hit.card), 'Creature'), name = nameOf(game, hit.card);
    moveCard(game, hit.card.instanceId, 'exile', { onEvent: emit });
    notes.push(`${who.displayName} exiles ${name}.`);
    if (!creature) return true;
    const before = new Set(game.players.flatMap(p => p.deck.battlefield.map(c => c.instanceId)));
    bindings.__b198Bcard = hit.card.instanceId;
    apply([{ kind: 'copy-token', bind: '__b198Bcard', amount: 1, anyZone: true }], null, who.playerId);
    for (const c of game.players.flatMap(p => p.deck.battlefield)) if (!before.has(c.instanceId) && c.token) c.artisanB198B = src;
    return true;
  }
  if (effect.kind === 'b198B-artisan-end') {
    for (const c of game.players.flatMap(p => [...p.deck.battlefield]).filter(x => x.artisanB198B === src)) { bindings.__b198Bt = c.instanceId; apply([{ kind: 'exile', bind: '__b198Bt' }]); }
    return true;
  }
  if (effect.kind === 'b198B-stormcaller') {
    const kicked = !!locateCardInGame(game, src)?.card?.kicked;
    me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b159A-next-copy', types: 'Instant|Sorcery', maxMvB198B: 2, ...(kicked ? { copies: 2 } : {}), expires: 'cleanup' }];
    notes.push(`The next instant or sorcery with mana value 2 or less you cast this turn is copied${kicked ? ' twice' : ''}.`);
    return true;
  }
  if (effect.kind === 'b198B-mindbender') {
    const who = playerOf(game, bindings[effect.playerBind]);
    if (!who) return true;
    notes.push(`${who.displayName} reveals ${(who.deck.hand || []).map(c => nameOf(game, c)).join(', ') || 'an empty hand'}.`);
    const ids = [].concat(bindings.b198Bids || []).filter(Boolean);
    if (ids.length) apply([{ kind: 'discard', scope: 'you', amount: ids.length, cardsBind: 'b198Bids', forPlayerBind: effect.playerBind }]);
    return true;
  }
  if (effect.kind === 'b198B-farragut') {
    const hit = onField(game, bindings[effect.bind]);
    if (!hit) return true;
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'keyword', keyword: 'Haste', enabled: true }];
    apply([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'b198B-bottom', id: hit.card.instanceId }], requirements: [] }]);
    return true;
  }
  if (effect.kind === 'b198B-bottom') {
    if (!onField(game, effect.id)) return true;
    notes.push(`${nameOf(game, onField(game, effect.id).card)} goes to the bottom of its owner's library.`);
    moveCard(game, effect.id, 'library', { position: 'bottom', onEvent: emit });
    apply([{ kind: 'draw', scope: 'you', amount: 1 }]);
    return true;
  }
  if (effect.kind === 'b198B-sproutling') {
    const hit = locateCardInGame(game, bindings.b198Bkick);
    if (hit?.zone !== 'graveyard') return true;
    notes.push(`${nameOf(game, hit.card)} returns to ${me.displayName}'s hand.`);
    moveCard(game, hit.card.instanceId, 'hand', { onEvent: emit });
    return true;
  }
  if (effect.kind === 'b198B-boonweaver') {
    const pick = bindings.b198Baura, host = onField(game, src);
    if (pick === null || pick === undefined) return true;
    const searched = lib(me).length > 0;
    const hit = pick !== 'none' && host && locateCardInGame(game, pick);
    if (hit && ['graveyard', 'hand', 'library', 'remainingLibrary'].includes(hit.zone) && auraFits(game, hit.card, host.card, controllerId)) {
      moveCard(game, pick, 'battlefield', { controllerId, onEvent: emit });
      attach(game, pick, host.card.instanceId);
      notes.push(`${nameOf(game, hit.card)} enters attached to ${nameOf(game, host.card)}.`);
    }
    if (searched) me.deck.remainingLibrary = shuffled(lib(me));
    return true;
  }
  if (effect.kind === 'b198B-exchange-power') {
    const self = onField(game, bindings.sourceId), other = onField(game, bindings[effect.bind]);
    if (!self || !other) { notes.push('Nothing is exchanged.'); return true; }
    const power = h => effectivePower(h.card, definitionFor(game, h.card), game);
    const mine = power(self), theirs = power(other);
    for (const [h, d] of [[self, theirs - mine], [other, mine - theirs]]) h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'pt', power: d, toughness: 0, expires: 'end-combat' }];
    notes.push(`${nameOf(game, self.card)} and ${nameOf(game, other.card)} exchange power until end of combat (${theirs} and ${mine}).`);
    return true;
  }
  if (effect.kind === 'b198B-clash-lock') {
    const r = bindings[effect.bind] || {}, opp = playerOf(game, r.opponent);
    if (!r.won || !opp) return true;
    opp.skipNextUntap = [...new Set([...(opp.skipNextUntap || []), 'Creature'])];   // flow.js untapStep
    notes.push(`${opp.displayName}'s creatures don't untap during their next untap step.`);
    return true;
  }
  if (effect.kind === 'b198B-assimilate') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (hit?.zone !== 'graveyard') { notes.push('The card is no longer in that graveyard.'); return true; }
    assimilate(game, controllerId, id, notes, emit, apply);
    return true;
  }
  if (effect.kind === 'b198B-counter-self') {
    const obj = (game.stack || []).find(x => x.kind === 'spell' && x.card?.instanceId === bindings.sourceId);
    if (!obj) return true;
    bindings.__b198Bself = obj.id;
    apply([{ kind: 'counter-spell', bind: '__b198Bself' }]);
    return true;
  }
  if (effect.kind === 'b198B-burst-token') {
    const before = new Set(game.players.flatMap(p => p.deck.battlefield.map(c => c.instanceId)));
    apply([{ kind: 'create-token', amount: 1, name: 'Saproling', power: 0, toughness: 0, colors: ['G'], typeLine: 'Token Creature \u2014 Saproling', keywords: [], marksB198B: true }]);
    for (const c of game.players.flatMap(p => p.deck.battlefield)) if (!before.has(c.instanceId) && c.token) c.burstB198B = bindings.sourceId;
    return true;
  }
  if (effect.kind === 'b198B-burst-end') {
    for (const c of game.players.flatMap(p => [...p.deck.battlefield]).filter(x => x.burstB198B === bindings.sourceId)) {
      bindings.__b198Bt = c.instanceId;
      apply([{ kind: 'destroy', bind: '__b198Bt', noRegen: true }]);
    }
    return true;
  }
  if (effect.kind === 'b198B-gift') {
    const rows = reveals(game, controllerId);
    const pick = bindings.b198Bgift;
    for (const r of rows) notes.push(`${r.p.displayName} reveals ${r.cards.map(x => nameOf(game, x)).join(', ') || 'no cards'}.`);
    const chosen = rows.find(r => r.creature?.instanceId === pick);
    if (chosen) assimilate(game, controllerId, pick, notes, emit, apply);
    for (const r of rows) {
      const rest = shuffled(r.cards.filter(x => x.instanceId !== pick));
      const ids = new Set(rest.map(x => x.instanceId));
      r.p.deck.remainingLibrary = [...lib(r.p).filter(x => !ids.has(x.instanceId)), ...rest];
    }
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
// Casting (casting.js / ops.js): Voltage Surge's optional artifact sacrifice, Dragonlord's Prerogative's optional reveal.
export const optionalArtifactB198B = text => /As an additional cost to cast this spell, you may sacrifice an artifact\./i.test(String(text || ''));
const DRAGON_LINE = /If you revealed a Dragon card or controlled a Dragon as you cast this spell, this spell can['\u2019]?t be countered\.[ \t]*/i;
/** ops.js castText: what the resolving spell says, with its additional cost paid or not. */
export function castTextB198B(t, original, paid) {
  let s = t.replace(new RegExp(DRAGON_LINE.source, 'gi'), '');
  if (!optionalArtifactB198B(original)) return s;
  const m = s.match(/If this spell['\u2019]?s additional cost was paid, [^.]+? deals (\d+) damage instead\./i);
  if (!m) return s;
  s = s.replace(m[0], '').replace(/[ \t]+(?=\n|$)/g, '');
  return paid ? s.replace(/deals \d+ damage/i, `deals ${m[1]} damage`) : s;
}
const isDragon = d => !!d && (/\bDragon\b/.test(String(d.typeLine || '').split('//')[0].split('\u2014')[1] || '') || /\bChangeling\b/.test(String(d.oracleText || '')));
/** ops.js: "you may reveal a Dragon card from your hand" (not asked when a Dragon you control already covers it). */
export function revealDragonB198B(game, player, card, def, ask) {
  if (!/As an additional cost to cast this spell, you may (?:reveal a Dragon card from your hand|behold a Dragon)\b/i.test(String(def.oracleText || ''))) return false;   // b206B: also behold (Piercing Exhale)
  if ((player.deck.battlefield || []).some(c => isDragon(definitionFor(game, c)))) return false;
  const rows = (player.deck.hand || []).filter(c => c.instanceId !== card.instanceId && isDragon(definitionFor(game, c)));
  if (!rows.length) return false;
  const pick = ask('cost:reveal-dragon', () => ({ playerId: player.playerId, cancellable: true, private: true, kind: 'choose-one', source: def.name, title: `${def.name} \u2014 additional cost`, prompt: DRAGON_LINE.test(String(def.oracleText || '')) ? "You may reveal a Dragon card from your hand; then this spell can't be countered." : 'You may reveal a Dragon card from your hand.' /* b206B */,
    options: [{ id: 'none', label: 'Reveal nothing' }, ...rows.map(c => ({ id: c.instanceId, label: nameOf(game, c), instanceId: c.instanceId, definitionId: c.definitionId }))] }));
  return rows.some(c => c.instanceId === pick);
}
/** effects-b186C.js uncounterableB186C: the Dragon was revealed, or one was controlled as the spell was cast. */
export function uncounterableB198B(obj, text) {
  return DRAGON_LINE.test(String(text)) && !!(obj?.effectBindings?.revealedDragonB198B || obj?.castStateB188C?.dragon);
}

/** combat.js: a Saproling Burst token's power and toughness (the fade counters on the Burst; 0 once it has left). */
export function burstSizeB198B(game, card) {
  if (!card?.burstB198B) return null;
  const hit = onField(game, card.burstB198B);
  return hit ? Number(hit.card.counters?.fade || 0) : 0;
}

/** effects.js compileEffectText: a "target spell" that is only bounced is a spell on the stack, not a permanent. */
export function spellBounceB198B(r) {
  const spell = q => q.kind === 'target' && /^target spell(?: you don't control)?$/i.test(String(q.scope || '').replace(/\u2019/g, "'"));
  if (!r?.supported || !(r.requirements || []).some(spell)) return r;
  return { ...r, requirements: r.requirements.map(q => {
    if (!spell(q) || !(r.effects || []).some(e => e.kind === 'bounce' && e.bind === q.bind)) return q;
    return { kind: 'stack-target', bind: q.bind, scope: 'spell', label: q.label, ...(/you don/i.test(q.scope) ? { notYours: true } : {}), ...(q.optional ? { optional: true } : {}) };
  }) };
}

/** transactions.js: Sea Gate Stormcaller only copies a spell with mana value 2 or less (its X counts on the stack). */
export function fitsMvB198B(permission, def, obj) {
  if (permission?.maxMvB198B === undefined) return true;
  const xs = (String(def?.manaCost || '').match(/\{X\}/g) || []).length;
  return manaValueOf(def) + xs * Number(obj?.effectBindings?.X || 0) <= permission.maxMvB198B;
}
/** casting.js costChanges: Cheering Fanatic's chosen name. */
export function costLessB198B(game, def) {
  const names = String(def?.name || '').toLowerCase().split(' // ');
  return (game.cheapNameB198B || []).filter(x => x.turn === game.turnNumber && [String(def?.name || '').toLowerCase(), ...names].includes(String(x.name).toLowerCase())).length;
}
