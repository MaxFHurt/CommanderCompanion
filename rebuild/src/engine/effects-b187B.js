// Card rules batch 77 (agent B): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
//  - Alpha Brawl, Divine Gambit, Riddle of Lightning, Macabre Mockery, Agadeem Occultist, Goblin Festival.
//  - Mistford River Turtle, Ulrich's Kindred, Nemesis Phoenix, Powerful Broker, Visionary's Dance.
//  - Airlift Chaplain, Permeating Mass, Spined Sliver, Thoughts of Ruin, Kayla's Reconstruction, Hawkeye.
//  - Confront the Past, Rogues' Gallery, Treacherous Urge, Bathe in Light, M'Baku, Obscura/Riveteers Confluence modes, Borborygmos and Fblthp.
import { definitionFor, locateCardInGame, moveCard, checkLethal, markDamage, preventDamage } from './effects.js';
import { effectivePower } from './combat.js';
import { activationOnlyReasonB64R } from './activation-b64r.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const subsOf = d => String(d?.typeLine || '').split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const hasSub = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(subsOf(d)) || /\bChangeling\b/i.test(String(d?.oracleText || ''));
const isAura = d => /\bAura\b/i.test(subsOf(d));
const isPermanentCard = d => /\b(?:Artifact|Battle|Creature|Enchantment|Land|Planeswalker)\b/.test(headOf(d));
const mvOf = d => Number(d?.manaValue ?? d?.cmc ?? 0) || 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const living = game => (game.players || []).filter(p => !p.eliminated);
/** Living players starting with the active player (APNAP). */
const apnap = game => { const all = game.players || [], i = Math.max(0, all.findIndex(p => p.playerId === game.activePlayerId)); return [...all.slice(i), ...all.slice(0, i)].filter(p => !p.eliminated); };
const COLOR_NAMES = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB187B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const ask = (bind, mode, extra = {}) => ({ kind: 'b187B-ask', bind, mode, ...extra });
  /** The one target requirement of an older reading, with its scope replaced. */
  const scoped = (r, scope, extra = {}) => ({ ...r, scope, label: scope, ...extra });

  // --- Alpha Brawl
  if (/^target creature an opponent controls deals damage equal to its power to each other creature that player controls, then each of those creatures deals damage equal to its power to that creature$/i.test(s)) {
    const a = c('Destroy target creature an opponent controls.');
    return ok(a) && a.requirements.length === 1 ? done([{ kind: 'b187B-brawl', bind: a.requirements[0].bind }], a.requirements) : null;
  }
  // --- Divine Gambit
  if (/^exile target artifact, creature, or enchantment an opponent controls\. that player may put a permanent card from their hand onto the battlefield$/i.test(s)) {
    const a = c('Exile target artifact, creature, or enchantment an opponent controls.');
    return ok(a) && a.requirements.length === 1 ? done([{ kind: 'b187B-gambit', bind: a.requirements[0].bind, pickBind: 'gambitB187B' }], [...a.requirements, ask('gambitB187B', 'gambit', { from: a.requirements[0].bind })]) : null;
  }
  // --- Riddle of Lightning
  if (/^choose any target\. scry 3, then reveal the top card of your library\. riddle of lightning deals damage equal to that card's mana value to that permanent or player$/i.test(s)) {
    const sc = c('Scry 3.');
    return ok(sc) ? done([...sc.effects, { kind: 'b187B-riddle', bind: 'riddleB187B' }], [{ kind: 'target', bind: 'riddleB187B', scope: 'any target', label: 'any target' }, ...sc.requirements]) : null;
  }
  // --- Macabre Mockery: the own-graveyard wording already reads; only the graveyard differs.
  if ((m = s.match(/^put target creature card from an opponent's graveyard onto the battlefield under your control\. (it gets \+2\/\+0 and gains haste until end of turn\. sacrifice it at the beginning of the next end step)$/i))) {
    const a = c(`Return target creature card from your graveyard to the battlefield. ${m[1].charAt(0).toUpperCase()}${m[1].slice(1)}.`);
    const g = c("Put target creature card from an opponent's graveyard onto the battlefield under your control.");
    if (!ok(a) || !ok(g) || a.requirements[0]?.kind !== 'graveyard-target' || g.requirements[0]?.kind !== 'graveyard-target' || a.effects[0]?.kind !== 'return-from-graveyard') return null;
    return done(a.effects, [{ ...g.requirements[0], bind: a.requirements[0].bind }]);
  }
  // --- Agadeem Occultist
  if (/^put target creature card from an opponent's graveyard onto the battlefield under your control if its mana value is less than or equal to the number of allies you control$/i.test(s)) {
    const g = c("Put target creature card from an opponent's graveyard onto the battlefield under your control.");
    if (!ok(g) || g.effects.length !== 1 || g.requirements[0]?.kind !== 'graveyard-target') return null;
    return done([{ kind: 'b187B-ally-reanimate', bind: g.requirements[0].bind, then: g.effects }], g.requirements);
  }
  // --- Goblin Festival (the opponent is picked up front: the pick is only used on a lost flip)
  if (/^this enchantment deals 1 damage to any target\. flip a coin\. if you lose the flip, choose one of your opponents\. that player gains control of this enchantment$/i.test(s)) {
    const a = c('This enchantment deals 1 damage to any target.'), f = c('Flip a coin. If you lose the flip, sacrifice this enchantment.');
    if (!ok(a) || !ok(f) || f.effects.length !== 3 || f.effects[1].kind !== 'condition') return null;
    return done([...a.effects, f.effects[0], f.effects[1], { kind: 'b101-give-control', playerBind: 'festivalB187B' }],
      [...a.requirements, { kind: 'player', bind: 'festivalB187B', scope: 'opponent', notTargeted: true, label: 'opponent who gets it if you lose the flip' }]);
  }
  // --- Mistford River Turtle
  if (/^another target attacking non-human creature can't be blocked this turn$/i.test(s)) {
    const a = c("Another target attacking creature can't be blocked this turn.");
    return ok(a) && a.requirements.length === 1 && a.requirements[0].notSource ? done(a.effects, [scoped(a.requirements[0], 'target attacking non-human creature')]) : null;
  }
  // --- Ulrich's Kindred
  if (/^target attacking wolf or werewolf gains indestructible until end of turn$/i.test(s)) {
    const a = c('Target attacking creature gains indestructible until end of turn.');
    return ok(a) && a.requirements.length === 1 ? done(a.effects, [scoped(a.requirements[0], 'target wolf or werewolf creature attacking')]) : null;
  }
  // --- Nemesis Phoenix (the two activation limits are read by activation-b64r.js)
  if (/^return this card from your graveyard to the battlefield tapped and attacking\. activate only during the declare attackers step and only if you're attacking two or more opponents$/i.test(s))
    return done([{ kind: 'b160A-return-self-attacking' }]);
  // --- Powerful Broker ("Activate only as a sorcery" is enforced by legal.js)
  if ((m = s.match(/^(for each kind of counter on target permanent or player, give that permanent or player another counter of that kind)\. activate only as a sorcery$/i))) {
    const a = c(`${m[1]}.`);
    return ok(a) ? done(a.effects, a.requirements) : null;
  }
  // --- Visionary's Dance: the second line is the card's own ability from the hand, not part of the spell.
  if (/^create two 3\/3 blue and red elemental creature tokens with flying\. \{2\}, discard this card: look at the top two cards of your library\. put one of them into your hand and the other into your graveyard$/i.test(s)) {
    const a = c('Create two 3/3 blue and red Elemental creature tokens with flying.');
    return ok(a) ? done(a.effects, a.requirements) : null;
  }
  // --- Airlift Chaplain
  if (/^mill three cards\. you may put a plains card or a creature card with mana value 3 or less from among the cards milled this way into your hand\. if you don't, put a \+1\/\+1 counter on this creature$/i.test(s))
    return done([{ kind: 'b187B-chaplain', bind: 'chaplainB187B' }], [ask('chaplainB187B', 'chaplain')]);
  // --- Permeating Mass
  if (/^that creature becomes a copy of this creature$/i.test(s) && String(sourceName) === 'Permeating Mass') return done([{ kind: 'b187B-mass' }]);
  // --- Spined Sliver
  if (/^that sliver gets \+1\/\+1 until end of turn for each creature blocking it$/i.test(s)) return done([{ kind: 'b187B-sliver' }]);
  // --- Thoughts of Ruin
  if (/^each player sacrifices a land of their choice for each card in your hand$/i.test(s))
    return done([{ kind: 'b187B-ruin', bind: 'ruinB187B' }], [ask('ruinB187B', 'ruin')]);
  // --- Kayla's Reconstruction
  if (/^look at the top seven cards of your library\. put up to x artifact and\/or creature cards with mana value 3 or less from among them onto the battlefield\. put the rest on the bottom of your library in a random order$/i.test(s)) {
    const x = c('Draw X cards.');
    if (!ok(x) || x.requirements[0]?.kind !== 'number') return null;
    return done([{ kind: 'b187B-kayla', bind: 'kaylaB187B' }], [x.requirements[0], ask('kaylaB187B', 'kayla')]);
  }
  // --- Hawkeye
  if (/^if hawkeye dealt damage to it this turn, draw a card$/i.test(s)) {
    const a = c('Draw a card.');
    return ok(a) ? done([{ kind: 'b187B-if-damaged', then: a.effects }]) : null;
  }
  // --- Confront the Past (second mode)
  if (/^remove twice x loyalty counters from target planeswalker an opponent controls$/i.test(s)) {
    const a = c('Remove 2 loyalty counters from target planeswalker an opponent controls.'), x = c('Draw X cards.');
    if (!ok(a) || a.effects[0]?.kind !== 'remove-counter' || !ok(x) || x.requirements[0]?.kind !== 'number') return null;
    return done([{ ...a.effects[0], amount: { kind: 'times', n: 2, of: 'X' } }], [x.requirements[0], ...a.requirements]);
  }
  // --- Rogues' Gallery
  if (/^for each color, return up to one target creature card of that color from your graveyard to your hand$/i.test(s)) {
    const reqs = [];
    for (const color of Object.values(COLOR_NAMES)) {
      const a = c(`Return up to one target ${color} creature card from your graveyard to your hand.`);
      if (!ok(a) || a.requirements[0]?.kind !== 'graveyard-target' || !a.requirements[0].optional) return null;
      reqs.push({ ...a.requirements[0], bind: `gallery${color}B187B` });
    }
    return done([{ kind: 'b187B-gallery', binds: reqs.map(r => r.bind) }], reqs);
  }
  // --- Treacherous Urge
  if (/^target opponent reveals their hand\. you may put a creature card from it onto the battlefield under your control\. that creature gains haste\. sacrifice it at the beginning of the next end step$/i.test(s)) {
    const a = c('Return target creature card from your graveyard to the battlefield. It gains haste until end of turn. Sacrifice it at the beginning of the next end step.');
    const delay = ok(a) ? a.effects.find(e => e.kind === 'delay') : null;
    if (!delay) return null;
    return done([{ kind: 'b187B-urge', bind: 'urgeB187B', playerBind: 'urgePlayerB187B', then: delay }],
      [{ kind: 'player', bind: 'urgePlayerB187B', scope: 'opponent', label: 'target opponent' }, ask('urgeB187B', 'urge', { playerBind: 'urgePlayerB187B' })]);
  }
  // --- Bathe in Light
  if (/^(?:radiance \u2014 )?choose a color\. target creature and each other creature that shares a color with it gain protection from the chosen color until end of turn$/i.test(s)) {
    const a = c('Choose a color. Target creature gains protection from the chosen color until end of turn.');
    const color = ok(a) ? { kind: 'color', bind: 'color0', includeColorless: false, label: 'Choose a color' } : null /* batch 77 review: the sub-reading now asks its colour as a word (b110-pick-color) */, target = ok(a) ? a.requirements.find(r => r.kind === 'target') : null;
    return color && target ? done([{ kind: 'b187B-bathe', bind: target.bind, colorBind: color.bind }], [color, target]) : null;
  }
  // --- M'Baku
  if (/^if there is no monarch, target opponent becomes the monarch$/i.test(s))
    return done([{ kind: 'b187B-crown', playerBind: 'crownB187B' }], [{ kind: 'player', bind: 'crownB187B', scope: 'opponent', label: 'target opponent' }]);
  if (/^if that player is the monarch, that creature gets \+1\/\+1 and gains trample until end of turn$/i.test(s)) {
    const a = c('That creature gets +1/+1 and gains trample until end of turn.');
    return ok(a) ? done([{ kind: 'b187B-if-monarch-attacked', then: a.effects.map(e => ({ ...e, bind: 'eventCard' })) }]) : null;
  }
  // --- Obscura Confluence (third mode)
  if (/^target player returns a creature card from their graveyard to their hand$/i.test(s))
    return done([{ kind: 'b187B-their-raise', bind: 'raiseB187B', playerBind: 'raisePlayerB187B' }],
      [{ kind: 'player', bind: 'raisePlayerB187B', scope: 'player', label: 'target player' }, ask('raiseB187B', 'raise', { playerBind: 'raisePlayerB187B' })]);
  // --- Riveteers Confluence (third mode)
  if (/^you may put a land card from your hand or graveyard onto the battlefield tapped$/i.test(s))
    return done([{ kind: 'b187B-land', bind: 'landB187B' }], [ask('landB187B', 'land')]);
  // --- Borborygmos and Fblthp
  if (/^draw a card, then you may discard any number of land cards\. when you discard one or more cards this way, borborygmos and fblthp deals twice that much damage to target creature$/i.test(s))
    return done([{ kind: 'b187B-borbo', bind: 'borboB187B' }], [ask('borboB187B', 'borbo')]);
  if (/^put borborygmos and fblthp into its owner's library third from the top$/i.test(s))
    return done([{ kind: 'b187B-third' }]);
  return null;
}

/** An "Activate only …" limit of an ability used from the graveyard (rules.js only checks those of permanents): why not, or null. */
export function graveyardLimitB187B(game, player, ability) {
  if (!/\battacking two or more opponents\b/i.test(String(ability?.text || ''))) return null;
  return activationOnlyReasonB64R(game, player, null, ability);
}

/** Choices made as the spell or ability resolves (requirement kind b187B-ask). */
export function gatherB187B(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b187B-ask') return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const option = (x, q, where) => util.cardOption(game, x, q, where);
  const head = who => ({ ...base, playerId: who.playerId, cancellable: false, title: `${name} \u2014 ${who.displayName}` });
  const one = (k, who, prompt, rows, extra = {}) => ask(`${key}:${k}`, () => ({ ...head(who), kind: 'choose-one', prompt, options: rows, ...extra }));
  const many = (k, who, prompt, rows, min, max, extra = {}) => [].concat(ask(`${key}:${k}`, () => ({ ...head(who), kind: 'choose-many', prompt, options: rows, min, max, ...extra })) || []);
  const may = (k, who, prompt, rows, extra = {}) => (rows.length ? one(k, who, prompt, rows, { private: true, allowNone: true, noneLabel: 'None', ...extra }) || null : null);
  const def = x => definitionFor(game, x);
  bindings[req.bind] = null;

  if (req.mode === 'gambit') {
    const hit = locateCardInGame(game, bindings[req.from]);
    if (!hit || hit.zone !== 'battlefield') return true;
    const who = hit.player;
    bindings[req.bind] = may('gambit', who, 'You may put a permanent card from your hand onto the battlefield.', (who.deck.hand || []).filter(x => isPermanentCard(def(x)) && !isAura(def(x))).map(x => option(x, who, 'Your hand')));
    return true;
  }
  if (req.mode === 'chaplain') {
    const top = (me.deck.remainingLibrary || []).slice(0, 3);
    const rows = top.filter(x => { const d = def(x); return hasSub(d, 'Plains') || (isType(d, 'Creature') && mvOf(d) <= 3); }).map(x => option(x, me, 'Milled'));
    bindings[req.bind] = may('pick', me, `You will mill: ${top.map(x => def(x)?.name || 'a card').join(', ') || 'nothing'}. You may put one of these into your hand (otherwise: a +1/+1 counter).`, rows);
    return true;
  }
  if (req.mode === 'ruin') {
    const n = (me.deck.hand || []).length, picks = {};
    for (const q of apnap(game)) {
      const lands = (q.deck.battlefield || []).filter(x => isType(def(x), 'Land'));
      if (!n || !lands.length) picks[q.playerId] = [];
      else if (lands.length <= n) picks[q.playerId] = lands.map(x => x.instanceId);
      else picks[q.playerId] = many(`lands:${q.playerId}`, q, `Choose ${n} land${n === 1 ? '' : 's'} to sacrifice.`, lands.map(x => option(x, q)), n, n);
    }
    bindings[req.bind] = picks;
    return true;
  }
  if (req.mode === 'kayla') {
    const top = (me.deck.remainingLibrary || []).slice(0, 7);
    const rows = top.filter(x => { const d = def(x); return (isType(d, 'Artifact') || isType(d, 'Creature')) && mvOf(d) <= 3; }).map(x => option(x, me, 'Top seven'));
    const max = Math.min(Math.max(0, Number(bindings.X) || 0), rows.length);
    bindings[req.bind] = max ? many('pick', me, `Top seven: ${top.map(x => def(x)?.name || 'a card').join(', ')}. Put up to ${max} of these onto the battlefield.`, rows, 0, max, { private: true }) : [];
    return true;
  }
  if (req.mode === 'urge') {
    const who = playerOf(game, bindings[req.playerBind]);
    if (!who) return true;
    const hand = who.deck.hand || [];
    bindings[req.bind] = may('pick', me, `${who.displayName}'s hand: ${hand.map(x => def(x)?.name || 'a card').join(', ') || 'empty'}. You may put a creature card from it onto the battlefield under your control.`,
      hand.filter(x => isType(def(x), 'Creature')).map(x => option(x, who, `${who.displayName}'s hand`)));
    return true;
  }
  if (req.mode === 'raise') {
    const who = playerOf(game, bindings[req.playerBind]);
    if (!who) return true;
    const rows = (who.deck.graveyard || []).filter(x => isType(def(x), 'Creature')).map(x => option(x, who, 'Your graveyard'));
    if (rows.length) bindings[req.bind] = one('pick', who, 'Return a creature card from your graveyard to your hand.', rows) || rows[0].id;
    return true;
  }
  if (req.mode === 'land') {
    const lands = list => (list || []).filter(x => isType(def(x), 'Land'));
    const rows = [...lands(me.deck.hand).map(x => option(x, me, 'Your hand')), ...lands(me.deck.graveyard).map(x => option(x, me, 'Your graveyard'))];
    bindings[req.bind] = may('pick', me, 'You may put a land card from your hand or graveyard onto the battlefield tapped.', rows);
    return true;
  }
  if (req.mode === 'borbo') {
    const next = (me.deck.remainingLibrary || [])[0];   // the card about to be drawn may be discarded too
    const rows = [...(me.deck.hand || []).map(x => [x, 'Your hand']), ...(next ? [[next, 'The card you draw']] : [])].filter(([x]) => isType(def(x), 'Land')).map(([x, where]) => option(x, me, where));
    const lands = rows.length ? many('lands', me, `You draw ${next ? def(next)?.name || 'a card' : 'nothing'}. You may discard any number of land cards.`, rows, 0, rows.length, { private: true }) : [];
    let target = null;
    if (lands.length) {
      const creatures = util.candidatesFor(game, { kind: 'target', scope: 'target creature', label: 'target creature' }, me, ctx.source);
      if (creatures.length) target = one('target', me, `Deal ${2 * lands.length} damage to which creature?`, creatures) || creatures[0].id;
    }
    bindings[req.bind] = { lands, target };
    return true;
  }
  return true;
}

/** Applies a b187B-* effect. `run(effects, extraBindings, controllerId)` applies further effects; `emitFx` emits events. */
export function applyB187B(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b187B-')) return false;
  const me = playerOf(game, controllerId);
  const def = x => definitionFor(game, x);
  const nameOf = x => def(x)?.name || 'a card';
  const zoneOf = id => (id ? locateCardInGame(game, id) : null);
  const inZone = (id, zone) => { const h = zoneOf(id); return h && h.zone === zone ? h : null; };
  const onField = id => inZone(id, 'battlefield');
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...extra, onEvent: emitFx });
  if (!me) return true;

  if (k === 'b187B-brawl') {
    const h = onField(bindings[effect.bind]);
    if (!h || !isType(def(h.card), 'Creature')) { notes.push('The target is no longer on the battlefield.'); return true; }
    const a = h.card, others = (h.player.deck.battlefield || []).filter(x => x !== a && isType(def(x), 'Creature'));
    // Both halves happen before anything dies (no state-based actions in between), so every power is read and all damage dealt first.
    const out = effectivePower(a, def(a), game);
    const back = others.map(x => [x, effectivePower(x, def(x), game)]);
    const deal = (src, to, n) => {
      const dealt = preventDamage(game, to.instanceId, Math.max(0, n), src.instanceId);
      markDamage(game, to, dealt);
      if (dealt) emitFx({ type: 'damage-permanent', targetId: to.instanceId, amount: dealt, sourceId: src.instanceId, definitionId: src.definitionId, controllerId: src.controllerId || h.player.playerId });
      notes.push(`${nameOf(src)} deals ${dealt} damage to ${nameOf(to)}.`);
    };
    for (const x of others) deal(a, x, out);
    for (const [x, p] of back) deal(x, a, p);
    for (const x of [...others, a]) checkLethal(game, x.instanceId, notes, bindings);
    return true;
  }
  if (k === 'b187B-gambit') {
    const h = onField(bindings[effect.bind]);
    if (!h) { notes.push('The target is no longer on the battlefield.'); return true; }
    const who = h.player;
    run([{ kind: 'exile', bind: effect.bind }]);
    const pick = bindings[effect.pickBind];
    if (inZone(pick, 'hand')?.player === who) { notes.push(`${who.displayName} puts ${nameOf(zoneOf(pick).card)} onto the battlefield.`); move(pick, 'battlefield', { controllerId: who.playerId }); }
    return true;
  }
  if (k === 'b187B-riddle') {
    const top = (me.deck.remainingLibrary || [])[0];
    if (!top) { notes.push('No card to reveal: no damage.'); return true; }
    const n = mvOf(def(top));
    notes.push(`${me.displayName} reveals ${nameOf(top)} (mana value ${n}).`);
    if (n > 0) run([{ kind: 'damage', amount: n, bind: effect.bind, sourceName: 'Riddle of Lightning' }]);
    return true;
  }
  if (k === 'b187B-ally-reanimate') {
    const h = inZone(bindings[effect.bind], 'graveyard');
    if (!h || h.player === me) { notes.push('The target is no longer in an opponent’s graveyard.'); return true; }
    const allies = (me.deck.battlefield || []).filter(x => hasSub(def(x), 'Ally')).length;
    if (mvOf(def(h.card)) > allies) { notes.push(`${nameOf(h.card)} has mana value ${mvOf(def(h.card))}, more than your ${allies} Allies.`); return true; }
    run(effect.then);
    return true;
  }
  if (k === 'b187B-chaplain') {
    bindings.lastMoved = [];
    run([{ kind: 'mill', scope: 'you', amount: 3 }]);
    const pick = bindings[effect.bind], h = inZone(pick, 'graveyard');
    if (h && h.player === me) { notes.push(`${nameOf(h.card)} goes to ${me.displayName}'s hand.`); move(pick, 'hand'); return true; }
    if (onField(bindings.sourceId)) run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }]);
    return true;
  }
  if (k === 'b187B-mass') {
    const to = onField(bindings.thatCard), from = zoneOf(bindings.sourceId);
    if (!to || !from || to.card === from.card || !isType(def(to.card), 'Creature') || !['battlefield', 'graveyard'].includes(from.zone)) { notes.push('Nothing is copied.'); return true; }
    run([{ kind: 'b180B-copy', on: 'thatCard', from: 'eventCard', card: from.zone === 'graveyard', lasting: true }], { eventCard: bindings.sourceId });
    return true;
  }
  if (k === 'b187B-sliver') {
    const h = onField(bindings.eventCard);
    if (!h) { notes.push('That Sliver is no longer on the battlefield.'); return true; }
    const ids = new Set(Object.values(game.combatState?.blocks || {}).flatMap(b => (b.assignments || []).filter(a => a.attackerId === h.card.instanceId).map(a => a.blockerId)));
    const n = [...ids].filter(onField).length;
    if (n) run([{ kind: 'pump', bind: 'eventCard', power: `+${n}`, toughness: `+${n}`, expires: 'cleanup' }]);
    return true;
  }
  if (k === 'b187B-ruin') {
    const picks = bindings[effect.bind] || {};
    for (const q of apnap(game)) for (const id of picks[q.playerId] || []) {
      const h = onField(id);
      if (!h || h.player !== q) continue;
      notes.push(`${q.displayName} sacrifices ${nameOf(h.card)}.`);
      move(id, 'graveyard', { moveReason: 'sacrifice' });
    }
    return true;
  }
  if (k === 'b187B-kayla') {
    const top = (me.deck.remainingLibrary || []).slice(0, 7);
    const take = [].concat(bindings[effect.bind] || []).filter(id => top.some(x => x.instanceId === id)).slice(0, Math.max(0, Number(bindings.X) || 0));
    const rest = top.filter(x => !take.includes(x.instanceId));
    for (const x of rest) { const at = me.deck.remainingLibrary.indexOf(x); if (at >= 0) me.deck.remainingLibrary.splice(at, 1); }
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    me.deck.remainingLibrary.push(...rest);
    for (const id of take) { notes.push(`${nameOf(zoneOf(id).card)} enters the battlefield.`); move(id, 'battlefield', { controllerId }); }
    return true;
  }
  if (k === 'b187B-if-damaged') {
    if ((bindings.eventDamagedByB179C || []).includes(bindings.sourceId)) run(effect.then);
    else notes.push('It was not dealt damage by this creature this turn.');
    return true;
  }
  if (k === 'b187B-gallery') {
    for (const bind of effect.binds) {
      const h = inZone([].concat(bindings[bind] || [])[0], 'graveyard');
      if (h && h.player === me) { notes.push(`${nameOf(h.card)} returns to ${me.displayName}'s hand.`); move(h.card.instanceId, 'hand'); }
    }
    return true;
  }
  if (k === 'b187B-urge') {
    const who = playerOf(game, bindings[effect.playerBind]);
    if (!who) return true;
    notes.push(`${who.displayName} reveals: ${(who.deck.hand || []).map(nameOf).join(', ') || 'no cards'}.`);
    const pick = bindings[effect.bind], h = inZone(pick, 'hand');
    if (!h || h.player !== who) return true;
    notes.push(`${nameOf(h.card)} enters under ${me.displayName}'s control.`);
    move(pick, 'battlefield', { controllerId });
    if (!onField(pick)) return true;
    run([{ kind: 'grant-keyword', bind: '__urgeB187B', keyword: 'haste', enabled: true, expires: null }], { __urgeB187B: pick });
    bindings.lastCreated = []; bindings.lastMoved = [pick];   // what the delayed "sacrifice it" takes
    run([effect.then]);
    return true;
  }
  if (k === 'b187B-bathe') {
    const h = onField(bindings[effect.bind]);
    const word = COLOR_NAMES[String(bindings[effect.colorBind] || '').toUpperCase()] || String(bindings[effect.colorBind] || '').toLowerCase();
    if (!h || !Object.values(COLOR_NAMES).includes(word)) { notes.push('Nothing gains protection.'); return true; }
    const colors = def(h.card)?.colors || [];
    const all = living(game).flatMap(q => q.deck.battlefield || []).filter(x => x === h.card || (isType(def(x), 'Creature') && (def(x)?.colors || []).some(col => colors.includes(col))));
    for (const x of all) run([{ kind: 'grant-keyword', bind: '__batheB187B', keyword: `protection from ${word}`, enabled: true, expires: 'cleanup' }], { __batheB187B: x.instanceId });
    return true;
  }
  if (k === 'b187B-crown') {
    if (living(game).some(p => (p.statuses || []).some(x => /^monarch$/i.test(x)))) { notes.push('There is already a monarch.'); return true; }
    const who = playerOf(game, bindings[effect.playerBind]);
    if (who && !who.eliminated) run([{ kind: 'designation', status: 'Monarch' }], {}, who.playerId);
    return true;
  }
  if (k === 'b187B-if-monarch-attacked') {
    const attack = (game.combatState?.attackers || []).find(a => a.instanceId === bindings.eventCard);
    const who = playerOf(game, bindings.defendingPlayer);
    // "attacks one of your opponents": an attack on a planeswalker is not an attack on the player.
    if (!attack?.targetId && (who?.statuses || []).some(x => /^monarch$/i.test(x)) && onField(bindings.eventCard)) run(effect.then);
    return true;
  }
  if (k === 'b187B-their-raise') {
    const who = playerOf(game, bindings[effect.playerBind]), h = inZone(bindings[effect.bind], 'graveyard');
    if (who && h && h.player === who) { notes.push(`${who.displayName} returns ${nameOf(h.card)} to their hand.`); move(h.card.instanceId, 'hand'); }
    return true;
  }
  if (k === 'b187B-land') {
    const h = zoneOf(bindings[effect.bind]);
    if (h && h.player === me && (h.zone === 'hand' || h.zone === 'graveyard')) { notes.push(`${nameOf(h.card)} enters the battlefield tapped.`); move(h.card.instanceId, 'battlefield', { controllerId, tapped: true }); }
    return true;
  }
  if (k === 'b187B-borbo') {
    const pick = bindings[effect.bind] || {};
    run([{ kind: 'draw', scope: 'you', amount: 1 }]);
    let n = 0;
    for (const id of pick.lands || []) {
      const h = inZone(id, 'hand');
      if (!h || h.player !== me) continue;
      move(id, 'graveyard', { moveReason: 'discard' });
      emitFx({ type: 'discard', playerId: controllerId, sourceId: id, definitionId: h.card.definitionId, typeLine: def(h.card)?.typeLine || '' });
      notes.push(`${me.displayName} discards ${nameOf(h.card)}.`);
      n++;
    }
    if (n && onField(pick.target)) run([{ kind: 'damage', amount: 2 * n, bind: '__borboB187B', sourceName: 'Borborygmos and Fblthp' }], { __borboB187B: pick.target });
    return true;
  }
  if (k === 'b187B-third') {
    const h = onField(bindings.sourceId);
    if (!h) { notes.push('It is no longer on the battlefield.'); return true; }
    const card = h.card, ownerId = card.ownerId;
    move(card.instanceId, 'library');
    const lib = playerOf(game, ownerId)?.deck.remainingLibrary;
    const at = lib ? lib.findIndex(x => x.instanceId === card.instanceId) : -1;
    if (at >= 0) { const [x] = lib.splice(at, 1); lib.splice(Math.min(2, lib.length), 0, x); }
    notes.push(`${nameOf(card)} is put third from the top of its owner's library.`);
    return true;
  }
  return true;
}
