// Card rules batch 79 (agent A, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability resolves are
// custom requirement kinds (b189A-…).
//  Monomania, Addle, Klaw, Stinging Vitriol, Tsabo's Decree, Void, Judge Unworthy, Expel the Unworthy, Arrow Storm, Rules of Acquisition,
//  The End, Uncovered Clues, Might of the Old Ways, Alaborn Zealot, Silence the Believers, Sword-Point Diplomacy, Natural Balance,
//  Teferi's Realm, Tilonalli's Skinshifter, Wall of Deceit, Wood Sage, The Stone Brain, Daring Mechanic, Clash of Elements,
//  Worlds Within Worlds, Cry of the Carnarium. (Rocket Launcher's restriction is in activation-b64r.js.)
import { definitionFor, locateCardInGame, moveCard, copyableDef, conditionHolds, parseCondition } from './effects.js';
import { shuffleLibrary } from './deck.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
import { faceDownDefinition, FACE_DOWN_ID } from './face-down.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const living = game => (game.players || []).filter(p => !p.eliminated);
/** Living players in turn order, starting with `id`. */
const fromPlayer = (game, id) => { const all = living(game), i = Math.max(0, all.findIndex(p => p.playerId === id)); return [...all.slice(i), ...all.slice(0, i)]; };
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const hasSubtype = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(String(d?.typeLine || '').split('//')[0].split('\u2014').slice(1).join(' ')) || /(?:^|\n)Changeling\b/.test(String(d?.oracleText || ''));
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const COLOR = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const inZone = (p, zone, id) => (p?.deck?.[zone] || []).some(x => x.instanceId === id);
const namesOf = d => [String(d?.name || ''), ...String(d?.name || '').split(' // ')].map(n => n.trim().toLowerCase()).filter(Boolean);
const sameName = (d, name) => !!String(name || '').trim() && namesOf(d).includes(String(name).trim().toLowerCase());
const ask = (kind, bind, extra = {}) => ({ kind, bind, ...extra });
const player = (scope = 'player') => ({ kind: 'player', bind: 'player0', scope, label: scope === 'opponent' ? 'target opponent' : 'target player' });
const target = (scope, label = scope, extra = {}) => ({ kind: 'target', bind: 'target0', scope, label, ...extra });
const one = (kind, bind = kind.slice(5), requirements = []) => done([{ kind, bind }], [...requirements, ask(kind, bind)]);

/** Whole-text reader: returns a compiled result or null. */
export function wholeB189A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase();
  const c = t => compileFn(t, { sourceName });
  const self = String(sourceName || '').toLowerCase();
  let m;

  if (l === 'target player chooses a card in their hand and discards the rest') return one('b189A-keep', 'keep189A', [player()]);
  if (l === 'choose a color. target player reveals their hand and you choose a card of that color from it. that player discards that card')
    return done([{ kind: 'b189A-discard-one', bind: 'addle189A' }],
      [{ kind: 'color', bind: 'color189A', includeColorless: false, label: 'Choose a color' }, player(), ask('b189A-addle', 'addle189A')]);
  if (l === 'target player reveals a number of cards from their hand equal to one plus the number of creature cards in your graveyard. you choose one of them. that player discards that card')
    return done([{ kind: 'b189A-discard-one', bind: 'klaw189A' }], [player(), ask('b189A-klaw', 'klaw189A')]);
  if ((m = l.match(/^(.+?) deals (\d+) damage to target opponent\. that player reveals their hand\. you choose a nonland card from it\. they discard that card$/)) && m[1] === self)
    return done([{ kind: 'damage', amount: Number(m[2]), bind: 'player0', sourceName }, { kind: 'b189A-discard-one', bind: 'vitriol189A' }],
      [player('opponent'), ask('b189A-vitriol', 'vitriol189A')]);
  if (l === "choose a creature type. target player reveals their hand and discards all creature cards of that type. then destroy all creatures of that type that player controls. they can't be regenerated")
    return done([{ kind: 'b189A-decree', bind: 'type189A' }], [player(), ask('b189A-type', 'type189A')]);
  if (l === 'choose a number. destroy all artifacts and creatures with mana value equal to that number. then target player reveals their hand and discards all nonland cards with mana value equal to the number')
    return done([{ kind: 'b189A-void', bind: 'number189A' }], [player(), ask('b189A-number', 'number189A')]);
  if ((m = l.match(/^choose target attacking or blocking creature\. scry 3, then reveal the top card of your library\. (.+?) deals damage equal to that card's mana value to that creature$/)) && m[1] === self) {
    const sc = c('Scry 3.');
    return ok(sc) && sc.effects.length === 1 && sc.effects[0].kind === 'scry'
      ? done([...sc.effects, { kind: 'b189A-judge', bind: 'target0', sourceName }], [target('target attacking or blocking creature'), ...sc.requirements]) : null;
  }
  if ((m = l.match(/^choose target creature with mana value 3 or less\.( if this spell was kicked, instead choose target creature\.)? exile the chosen creature, then its controller gains life equal to its mana value$/))) {
    const e = c('Exile target creature. Its controller gains life equal to its mana value.');
    if (!ok(e) || e.requirements.length !== 1) return null;
    const scope = m[1] ? 'target creature' : 'target creature with mana value 3 or less';
    return done(e.effects, [{ ...e.requirements[0], scope, label: scope }]);
  }
  if ((m = l.match(/^(.+?) deals 4 damage to any target\. raid \u2014 if you attacked this turn, instead (.+?) deals 5 damage to that permanent or player and the damage can't be prevented$/)) && m[1] === self && m[2] === self) {
    const d = c(`${sourceName} deals 4 damage to any target.`);
    return ok(d) && d.effects.length === 1 && d.effects[0].kind === 'damage' ? done([{ kind: 'b189A-storm', bind: d.effects[0].bind, sourceName }], d.requirements) : null;
  }
  if ((m = l.match(/^(?:follow the 3rd rule \u2014 )?gain control of target nonland permanent an opponent controls\. that opponent draws three cards$/)))
    return done([{ kind: 'b189A-acquire', bind: 'target0' }], [target('target nonland permanent an opponent controls')]);
  if (l.match(/^(?:follow the 98th rule \u2014 )?target opponent gains control of target nonland permanent you control\. if they do, you draw three cards$/))
    return done([{ kind: 'b189A-give', bind: 'target0' }], [player('opponent'), target('target nonland permanent you control')]);
  if (l === "exile target creature or planeswalker. search its controller's graveyard, hand, and library for any number of cards with the same name as that permanent and exile them. that player shuffles, then draws a card for each card exiled from their hand this way")
    return done([{ kind: 'b189A-end', bind: 'end189A', targetBind: 'target0' }], [target('target creature or planeswalker'), ask('b189A-end', 'end189A')]);
  if (l === 'look at the top four cards of your library. you may reveal up to two instant and/or sorcery cards from among them and put the revealed cards into your hand. put the rest on the bottom of your library in any order') {
    const d = c('Look at the top four cards of your library. You may reveal an instant or sorcery card from among them and put it into your hand. Put the rest on the bottom of your library in any order.');
    if (!ok(d) || d.effects[0].kind !== 'dig' || d.requirements[0]?.kind !== 'dig') return null;
    const two = x => ({ ...x, picks: x.picks.map(p => ({ ...p, max: 2 })) });
    return done([two(d.effects[0])], [two(d.requirements[0])]);
  }
  if (l === 'target creature gets +2/+2 until end of turn. coven \u2014 then if you control three or more creatures with different powers, draw a card') {
    const r = c('Target creature gets +2/+2 until end of turn. Then if you control three or more creatures with different powers, draw a card.');
    return ok(r) && r.effects.some(e => e.test === 'b49-different-powers') ? done(r.effects, r.requirements) : null;
  }
  if (self === 'alaborn zealot' && l === 'destroy both creatures')
    return done([{ kind: 'b189A-both' }]);
  if (l === 'exile any number of target creatures and all auras attached to them')
    return done([{ kind: 'b189A-silence', bind: 'targets189A' }],
      [{ kind: 'multi-target', bind: 'targets189A', scope: 'target creature', min: 0, max: 99, label: 'any number of target creatures' }]);
  if (l === 'reveal the top three cards of your library. for each of those cards, put that card into your hand unless any opponent pays 3 life. then exile the rest')
    return one('b189A-diplomacy', 'diplomacy189A');
  if (l === 'each player who controls six or more lands chooses five lands they control and sacrifices the rest. each player who controls four or fewer lands may search their library for up to x basic land cards and put them onto the battlefield, where x is five minus the number of lands they control. then each player who searched their library this way shuffles')
    return one('b189A-balance', 'balance189A');
  if (l === 'that player chooses artifact, creature, land, or non-aura enchantment. all nontoken permanents of that type phase out')
    return one('b189A-realm', 'realm189A');
  if (l === 'it becomes a copy of another target nonlegendary attacking creature until end of turn')
    return done([{ kind: 'b189A-shift', bind: 'target0' }], [target('target nonlegendary attacking creature', 'another target nonlegendary attacking creature', { notSource: true })]);
  if (l === 'turn this creature face down') return done([{ kind: 'b189A-face-down' }]);
  if (l === 'choose a creature card name. reveal the top four cards of your library and put all of them with that name into your hand. put the rest into your graveyard')
    return one('b189A-sage', 'sage189A');
  if (l.replace(/\. activate only as a sorcery$/, '') === "choose a card name. search target opponent's graveyard, hand, and library for up to four cards with that name and exile them. that player shuffles, then draws a card for each card exiled from their hand this way")
    return done([{ kind: 'b189A-brain', bind: 'brain189A' }], [player('opponent'), ask('b189A-brain', 'brain189A')]);
  // requirements.js reads "vehicle or mount creature" as: a Vehicle, or a Mount creature (every Mount is one).
  if (l === 'put a +1/+1 counter on target mount or vehicle') {
    const r = c('Put a +1/+1 counter on target creature.');
    return ok(r) && r.requirements.length === 1 ? done(r.effects, [{ ...r.requirements[0], scope: 'target vehicle or mount creature', label: 'target Mount or Vehicle' }]) : null;
  }
  if ((m = l.match(/^choose target nonland permanent\. its owner may put it on top of their library\. if they do, (.+?) deals 2 damage to them\. if they didn't put the card on top of their library, they put it on the bottom$/)) && m[1] === self)
    return done([{ kind: 'b189A-clash', bind: 'clash189A', targetBind: 'target0', sourceName }], [target('target nonland permanent'), ask('b189A-clash', 'clash189A', { targetBind: 'target0' })]);
  if ((m = l.match(/^exile all creatures\. each player may put any number of creature cards from their hand onto the battlefield\. then put all cards exiled this way into their owners' hands\. exile (.+)$/)) && m[1] === self)
    return done([{ kind: 'b189A-worlds', bind: 'worlds189A' }, { kind: 'exile-self' }], [ask('b189A-worlds', 'worlds189A')]);
  if (l === 'all creatures get -2/-2 until end of turn. exile all creature cards in all graveyards that were put there from the battlefield this turn. if a creature would die this turn, exile it instead') {
    const r = c('All creatures get -2/-2 until end of turn. If a creature would die this turn, exile it instead.');
    return ok(r) && r.effects.length === 2 ? done([r.effects[0], { kind: 'b189A-carnarium' }, r.effects[1]], r.requirements) : null;
  }
  return null;
}

// ---------------------------------------------------------------- choices made as the spell or ability resolves

export function gatherB189A(game, ctx, req, bindings, askFn, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b189A-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const set = v => { bindings[req.bind] = v; return true; };
  const row = (x, q, sub) => util.cardOption(game, x, q, sub);
  const pickOne = (sub, q, rows, prompt, extra = {}) => askFn(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: name, prompt, options: rows, ...extra }));
  const many = (sub, q, rows, min, max, prompt, extra = {}) => (rows.length && max > 0 ? [].concat(askFn(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', title: name, prompt, options: rows, min, max, ...extra })) || []) : []);
  const word = (sub, q, extra) => String(askFn(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'text', title: name, ...extra })) || '').trim();
  const them = () => playerOf(game, bindings.player0);
  const hand = q => q?.deck?.hand || [];
  const listed = q => hand(q).map(x => nameOf(game, x)).join(', ') || 'no cards';
  /** I pick one card among `cards` of `q`'s hand, having seen the whole hand. */
  const fromTheirs = (q, cards) => (cards.length ? pickOne('pick', me, cards.map(x => row(x, q, 'Their hand')), `${q.displayName}'s hand: ${listed(q)}. Choose the card they discard.`, { private: true }) : null);

  if (k === 'b189A-keep') {
    const q = them();
    if (!hand(q).length) return set(null);
    return set(hand(q).length === 1 ? hand(q)[0].instanceId : pickOne('keep', q, hand(q).map(x => row(x, q, 'Your hand')), 'Choose the card you keep. You discard the rest.', { private: true }));
  }
  if (k === 'b189A-addle') {
    const q = them(), colour = String(bindings.color189A || '').toUpperCase(), letter = COLOR[colour.toLowerCase()] || colour;
    return set(q ? fromTheirs(q, hand(q).filter(x => (definitionFor(game, x)?.colors || []).includes(letter))) : null);
  }
  if (k === 'b189A-vitriol') { const q = them(); return set(q ? fromTheirs(q, hand(q).filter(x => !isType(definitionFor(game, x), 'Land'))) : null); }
  if (k === 'b189A-klaw') {
    const q = them();
    if (!hand(q).length) return set(null);
    const n = 1 + (me.deck.graveyard || []).filter(x => isType(definitionFor(game, x), 'Creature')).length;
    const ids = n >= hand(q).length ? hand(q).map(x => x.instanceId) : many('reveal', q, hand(q).map(x => row(x, q, 'Your hand')), n, n, `Choose ${n} card(s) to reveal.`, { private: true });
    const shown = hand(q).filter(x => ids.includes(x.instanceId));
    return set(shown.length ? pickOne('pick', me, shown.map(x => row(x, q, 'Revealed')), 'Choose the card they discard.') : null);
  }
  if (k === 'b189A-type') return set(word('type', me, { prompt: 'Choose a creature type', suggestions: CREATURE_TYPES, mustMatchSuggestion: true }));
  if (k === 'b189A-number') return set(Number(askFn(`${key}:number`, () => ({ ...base, playerId: me.playerId, cancellable: false, kind: 'number', title: name, prompt: 'Choose a number.', min: 0, max: 99 }))) || 0);
  if (k === 'b189A-end') {
    const hit = bindings.target0 && locateCardInGame(game, bindings.target0);
    if (!hit || hit.zone !== 'battlefield') return set([]);
    const q = playerOf(game, hit.card.controllerId) || hit.player, wanted = definitionFor(game, hit.card)?.name;
    if (hit.card.faceDownKind) return set([]);   // a face-down permanent has no name
    const rows = [['graveyard', 'Graveyard'], ['hand', 'Hand'], ['remainingLibrary', 'Library']]
      .flatMap(([z, label]) => (q.deck[z] || []).filter(x => sameName(definitionFor(game, x), wanted)).map(x => row(x, q, label)));
    return set(many('search', me, rows, 0, rows.length, `Exile any number of cards named ${wanted} from ${q.displayName}'s graveyard, hand and library.`, { private: true }));
  }
  if (k === 'b189A-brain') {
    const q = them();
    if (!q) return set(null);
    const chosen = word('name', me, { prompt: 'Choose a card name.' });
    const rows = [['graveyard', 'Graveyard'], ['hand', 'Hand'], ['remainingLibrary', 'Library']]
      .flatMap(([z, label]) => (q.deck[z] || []).filter(x => sameName(definitionFor(game, x), chosen)).map(x => row(x, q, label)));
    const ids = many('search', me, rows, 0, Math.min(4, rows.length), `${q.displayName}'s hand: ${listed(q)}. Exile up to four cards named ${chosen}.`, { private: true });
    return set({ chosen, ids });
  }
  if (k === 'b189A-diplomacy') {
    const top = (me.deck.remainingLibrary || []).slice(0, 3), life = new Map(), out = [];
    top.forEach((card, i) => {
      let payer = null;
      for (const q of fromPlayer(game, me.playerId).filter(p => p.playerId !== me.playerId)) {
        const left = life.has(q.playerId) ? life.get(q.playerId) : Number(q.life || 0);
        if (left < 3) continue;
        const a = askFn(`${key}:${i}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: name,
          prompt: `Revealed: ${top.map(x => nameOf(game, x)).join(', ')}. Pay 3 life to exile ${nameOf(game, card)}? Otherwise ${me.displayName} puts it into their hand (unless another opponent pays).`, options: [{ id: 'no', label: 'Don\u2019t pay' }, { id: 'yes', label: 'Pay 3 life' }] }));
        if (a === 'yes') { payer = q.playerId; life.set(q.playerId, left - 3); break; }
      }
      out.push({ id: card.instanceId, payer });
    });
    return set(out);
  }
  if (k === 'b189A-balance') {
    const out = [];
    for (const q of fromPlayer(game, game.activePlayerId)) {
      const lands = (q.deck.battlefield || []).filter(x => isType(definitionFor(game, x), 'Land'));
      if (lands.length >= 6) {
        const kept = many(`keep:${q.playerId}`, q, lands.map(x => row(x, q)), 5, 5, 'Choose the five lands you keep. The rest are sacrificed.');
        out.push({ playerId: q.playerId, sacrifice: lands.map(x => x.instanceId).filter(id => !kept.includes(id)), search: null });
      } else if (lands.length <= 4) {
        const yes = pickOne(`may:${q.playerId}`, q, [{ id: 'yes', label: 'Search' }, { id: 'no', label: 'Don\u2019t search' }], `You may search your library for up to ${5 - lands.length} basic land card(s) and put them onto the battlefield.`);
        if (yes !== 'yes') continue;
        const basics = (q.deck.remainingLibrary || []).filter(x => { const d = definitionFor(game, x); return isType(d, 'Basic') && isType(d, 'Land'); });
        out.push({ playerId: q.playerId, sacrifice: [], search: many(`find:${q.playerId}`, q, basics.map(x => row(x, q, 'Your library')), 0, Math.min(5 - lands.length, basics.length), 'Choose basic land cards to put onto the battlefield.', { private: true }) });
      }
    }
    return set(out);
  }
  if (k === 'b189A-realm') {
    const q = playerOf(game, bindings.eventPlayer) || playerOf(game, game.activePlayerId);
    return set(pickOne('type', q, [{ id: 'Artifact', label: 'Artifact' }, { id: 'Creature', label: 'Creature' }, { id: 'Land', label: 'Land' }, { id: 'Enchantment', label: 'Non-Aura enchantment' }], 'Choose a type. All nontoken permanents of that type phase out.'));
  }
  if (k === 'b189A-sage') {
    const chosen = word('name', me, { prompt: 'Choose a creature card name.' });
    return set(chosen);
  }
  if (k === 'b189A-clash') {
    const hit = bindings[req.targetBind] && locateCardInGame(game, bindings[req.targetBind]);
    if (!hit || hit.zone !== 'battlefield') return set(null);
    const q = playerOf(game, hit.card.ownerId) || hit.player;
    return set(pickOne('top', q, [{ id: 'top', label: 'Put it on top of my library (and take 2 damage)' }, { id: 'bottom', label: 'It goes to the bottom' }], `${nameOf(game, hit.card)}: put it on top of your library?`));
  }
  if (k === 'b189A-worlds') {
    const out = [];
    for (const q of fromPlayer(game, game.activePlayerId)) {
      const rows = hand(q).filter(x => isType(definitionFor(game, x), 'Creature')).map(x => row(x, q, 'Your hand'));
      out.push(...many(`put:${q.playerId}`, q, rows, 0, rows.length, 'Put any number of creature cards from your hand onto the battlefield.', { private: true }).map(id => ({ id, playerId: q.playerId })));
    }
    return set(out);
  }
  return false;
}

// ---------------------------------------------------------------- effects

export function applyB189A(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  const me = playerOf(game, controllerId);
  const chosen = bindings[effect.bind];
  const toZone = (id, zone, opts = {}) => moveCard(game, id, zone, { ...opts, onEvent: emitFx });
  const them = () => playerOf(game, bindings.player0);
  const field = id => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
  const discard = (who, ids) => { const have = ids.filter(id => inZone(who, 'hand', id)); if (have.length) run([{ kind: 'discard', scope: 'you', amount: have.length, bind: 'player0', cardsBind: 'cards189A' }], { cards189A: have }); };
  const permanents = () => living(game).flatMap(p => p.deck.battlefield || []);

  if (k === 'b189A-keep') { const q = them(); if (q && chosen) discard(q, (q.deck.hand || []).map(x => x.instanceId).filter(id => id !== chosen)); return true; }
  if (k === 'b189A-discard-one') {
    const q = them();
    if (q) notes.push(`${q.displayName} reveals their hand.`);
    if (q && chosen) discard(q, [chosen]);
    return true;
  }
  if (k === 'b189A-decree') {
    const q = them(), type = String(chosen || '').trim();
    if (!q || !type) return true;
    const fits = x => { const d = definitionFor(game, x); return isType(d, 'Creature') && hasSubtype(d, type); };
    notes.push(`${type} is chosen. ${q.displayName} reveals their hand.`);
    discard(q, (q.deck.hand || []).filter(fits).map(x => x.instanceId));
    const ids = permanents().filter(x => x.controllerId === q.playerId && !x.faceDownKind && fits(x)).map(x => x.instanceId);
    if (ids.length) run([{ kind: 'destroy-many', bind: 'destroy189A', noRegen: true }], { destroy189A: ids });
    return true;
  }
  if (k === 'b189A-void') {
    const q = them(), n = Number(chosen || 0);
    const ids = permanents().filter(x => { const d = definitionFor(game, x); return (isType(d, 'Artifact') || isType(d, 'Creature')) && mv(d) === n; }).map(x => x.instanceId);
    notes.push(`The chosen number is ${n}.`);
    if (ids.length) run([{ kind: 'destroy-many', bind: 'destroy189A' }], { destroy189A: ids });
    if (q) { notes.push(`${q.displayName} reveals their hand.`); discard(q, (q.deck.hand || []).filter(x => { const d = definitionFor(game, x); return !isType(d, 'Land') && mv(d) === n; }).map(x => x.instanceId)); }
    return true;
  }
  if (k === 'b189A-judge') {
    const top = (me.deck.remainingLibrary || [])[0];
    if (!top) return true;
    const n = mv(definitionFor(game, top));
    notes.push(`${me.displayName} reveals ${nameOf(game, top)} (mana value ${n}).`);
    if (field(chosen) && n > 0) run([{ kind: 'damage', amount: n, bind: 'dmg189A', sourceName: effect.sourceName }], { dmg189A: chosen });
    return true;
  }
  if (k === 'b189A-storm') {
    const raid = conditionHolds(game, controllerId, { kind: 'condition', ...parseCondition('you attacked this turn') }, bindings);
    const was = game.unpreventableTurn;
    if (raid) game.unpreventableTurn = game.turnNumber;   // only this damage
    run([{ kind: 'damage', amount: raid ? 5 : 4, bind: effect.bind, sourceName: effect.sourceName }]);
    if (raid) game.unpreventableTurn = was;
    return true;
  }
  if (k === 'b189A-acquire') {
    const hit = field(chosen);
    if (!hit) return true;
    const was = hit.card.controllerId;
    run([{ kind: 'gain-control', bind: effect.bind }]);
    if (was !== controllerId) run([{ kind: 'draw', scope: 'you', amount: 3 }], null, was);
    return true;
  }
  if (k === 'b189A-give') {
    const q = them(), hit = field(chosen);
    if (!q || !hit || hit.card.controllerId !== controllerId) return true;
    run([{ kind: 'gain-control', bind: effect.bind, controllerId: q.playerId }]);
    if (field(chosen)?.card.controllerId === q.playerId) run([{ kind: 'draw', scope: 'you', amount: 3 }]);
    return true;
  }
  if (k === 'b189A-end') {
    const hit = field(bindings[effect.targetBind]);
    if (!hit) return true;
    const q = playerOf(game, hit.card.controllerId) || hit.player;
    run([{ kind: 'exile', bind: effect.targetBind }]);
    const ids = [].concat(chosen || []).filter(id => ['graveyard', 'hand', 'remainingLibrary'].some(z => inZone(q, z, id)));
    const fromHand = ids.filter(id => inZone(q, 'hand', id)).length;
    for (const id of ids) toZone(id, 'exile');
    notes.push(`${ids.length} card(s) with that name are exiled; ${q.displayName} shuffles.`);
    shuffleLibrary(q.deck);
    if (fromHand) run([{ kind: 'draw', scope: 'you', amount: fromHand }], null, q.playerId);
    return true;
  }
  if (k === 'b189A-brain') {
    const q = them();
    if (!q || !chosen) return true;
    const ids = [].concat(chosen.ids || []).slice(0, 4).filter(id => ['graveyard', 'hand', 'remainingLibrary'].some(z => inZone(q, z, id)));
    const fromHand = ids.filter(id => inZone(q, 'hand', id)).length;
    notes.push(`${chosen.chosen || 'A name'} is chosen; ${ids.length} card(s) are exiled.`);
    for (const id of ids) toZone(id, 'exile');
    shuffleLibrary(q.deck);
    if (fromHand) run([{ kind: 'draw', scope: 'you', amount: fromHand }], null, q.playerId);
    return true;
  }
  if (k === 'b189A-both') {
    const ids = [bindings.sourceId, bindings.thatCard].filter(id => field(id));
    if (ids.length) run([{ kind: 'destroy-many', bind: 'destroy189A' }], { destroy189A: [...new Set(ids)] });
    return true;
  }
  if (k === 'b189A-silence') {
    const ids = [].concat(chosen || []).filter(id => field(id));
    const auras = permanents().filter(x => ids.includes(x.attachedTo) && hasSubtype(definitionFor(game, x), 'Aura')).map(x => x.instanceId);
    if (ids.length) run([{ kind: 'exile-many', bind: 'exile189A' }], { exile189A: [...ids, ...auras] });
    return true;
  }
  if (k === 'b189A-diplomacy') {
    for (const { id, payer } of [].concat(chosen || [])) {
      if (!inZone(me, 'remainingLibrary', id)) continue;
      const what = nameOf(game, locateCardInGame(game, id).card);
      if (payer) { run([{ kind: 'life', scope: 'you', amount: 3, deltaSign: -1 }], null, payer); notes.push(`${playerOf(game, payer).displayName} pays 3 life: ${what} is exiled.`); toZone(id, 'exile'); }
      else { notes.push(`${me.displayName} puts ${what} into their hand.`); toZone(id, 'hand'); }
    }
    return true;
  }
  if (k === 'b189A-balance') {
    for (const r of [].concat(chosen || [])) {
      const q = playerOf(game, r.playerId);
      const lost = r.sacrifice.filter(id => field(id));
      if (lost.length) run([{ kind: 'sacrifice-many', scope: 'you', amount: lost.length, filter: 'land', bind: 'sac189A' }], { sac189A: lost }, r.playerId);
      if (r.search) {
        for (const id of r.search) if (inZone(q, 'remainingLibrary', id)) toZone(id, 'battlefield', { controllerId: r.playerId });
        shuffleLibrary(q.deck);
        notes.push(`${q.displayName} searches, puts ${r.search.length} land(s) onto the battlefield and shuffles.`);
      }
    }
    return true;
  }
  if (k === 'b189A-realm') {
    const ids = permanents().filter(x => { const d = definitionFor(game, x); return !x.token && chosen && isType(d, chosen) && !(chosen === 'Enchantment' && hasSubtype(d, 'Aura')); }).map(x => x.instanceId);
    if (ids.length) run([{ kind: 'phase-out', bind: 'phase189A' }], { phase189A: ids });
    return true;
  }
  if (k === 'b189A-shift') {
    const src = field(bindings.sourceId), t = field(chosen);
    if (!src || !t || t.card.instanceId === src.card.instanceId) { notes.push('Nothing is copied.'); return true; }
    const def = copyableDef(game, t.card);
    if (!def) return true;
    const before = nameOf(game, src.card);
    src.card.copyDef = { ...def, definitionId: src.card.definitionId, keywords: [...(def.keywords || [])] };
    src.card.copyUntilTurn = game.turnNumber;
    notes.push(`${before} becomes a copy of ${def.name} until end of turn.`);
    return true;
  }
  if (k === 'b189A-face-down') {
    const hit = field(bindings.sourceId);
    if (!hit || hit.card.realDefinitionId || hit.card.faceDownKind) return true;
    const card = hit.card, printed = definitionFor(game, card);
    if (printed?.cardFaces?.length > 1) { notes.push('A double-faced card can\u2019t be turned face down.'); return true; }
    const up = String(printed?.oracleText || '').match(/(?:^|\n)\s*(?:Megam|M)orph ((?:\{[^}]+\})+)/i);
    notes.push(`${printed?.name || 'It'} is turned face down.`);
    game.cardDefinitions[FACE_DOWN_ID] = game.cardDefinitions[FACE_DOWN_ID] || faceDownDefinition('morph');
    card.realDefinitionId = card.definitionId; card.definitionId = FACE_DOWN_ID; card.faceDownKind = 'morph';
    card.castFlags = { ...(card.castFlags || {}), turnUpCost: up ? up[1] : null };
    return true;
  }
  if (k === 'b189A-sage') {
    const top = (me.deck.remainingLibrary || []).slice(0, 4).map(x => x.instanceId);
    for (const id of top) {
      const d = definitionFor(game, locateCardInGame(game, id).card);
      const hit = sameName(d, chosen);
      notes.push(`${d?.name || 'A card'} is revealed and put into ${me.displayName}'s ${hit ? 'hand' : 'graveyard'}.`);
      toZone(id, hit ? 'hand' : 'graveyard');
    }
    return true;
  }
  if (k === 'b189A-clash') {
    const hit = field(bindings[effect.targetBind]);
    if (!hit || !chosen) return true;
    const owner = playerOf(game, hit.card.ownerId) || hit.player, id = hit.card.instanceId, token = !!hit.card.token, what = nameOf(game, hit.card);
    notes.push(`${what} goes to the ${chosen} of ${owner.displayName}'s library.`);
    toZone(id, 'library', { position: chosen });
    if (chosen === 'top') run([{ kind: 'damage', amount: 2, bind: 'dmg189A', sourceName: effect.sourceName }], { dmg189A: owner.playerId });
    if (token) notes.push('(The token ceases to exist.)');
    return true;
  }
  if (k === 'b189A-worlds') {
    const creatures = permanents().filter(x => isType(definitionFor(game, x), 'Creature')).map(x => x.instanceId);
    if (creatures.length) run([{ kind: 'exile-many', bind: 'exile189A' }], { exile189A: creatures });
    for (const { id, playerId } of [].concat(chosen || [])) if (inZone(playerOf(game, playerId), 'hand', id)) toZone(id, 'battlefield', { controllerId: playerId });
    for (const p of game.players) for (const x of [...(p.deck.exile || [])]) if (creatures.includes(x.instanceId)) toZone(x.instanceId, 'hand');
    return true;
  }
  if (k === 'b189A-carnarium') {
    for (const p of game.players) for (const x of [...(p.deck.graveyard || [])]) {
      if (x.fromBattlefieldTurn !== game.turnNumber || !isType(definitionFor(game, x), 'Creature')) continue;
      notes.push(`${nameOf(game, x)} is exiled from the graveyard.`);
      toZone(x.instanceId, 'exile');
    }
    return true;
  }
  return true;
}

/** casting.js costChanges: "This spell costs {2} less to cast if your life total is 5 or less." (The End; the line was never applied) */
export function costLessB189A(player, def) {
  const m = String(def?.oracleText || '').match(/(?:^|\n)This spell costs \{(\d+)\} less to cast if your life total is (\d+) or less\./i);
  return m && Number(player?.life ?? Infinity) <= Number(m[2]) ? Number(m[1]) : 0;
}
