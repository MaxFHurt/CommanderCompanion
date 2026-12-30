// Card rules batch 72 (agent B): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line. Choices that depend on the
// game as the spell or ability resolves are custom requirement kinds (b182B-…), gathered just before it resolves.
import { definitionFor, copyableDef, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const subOf = d => String(d?.typeLine || '').split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const alive = game => (game.players || []).filter(p => !p.eliminated);
const oppsOf = (game, id) => alive(game).filter(p => p.playerId !== id);
const changeling = d => /\bChangeling\b/i.test(String(d?.oracleText || '')) || (d?.keywords || []).some(k => /^changeling$/i.test(k));
const creatureTypes = d => new Set(subOf(d).trim().split(/\s+/).filter(Boolean).map(w => w.toLowerCase()));
const hasType = (d, t) => creatureTypes(d).has(String(t).toLowerCase()) || changeling(d);
const creaturesOf = (game, p) => (p.deck.battlefield || []).filter(c => isType(definitionFor(game, c), 'Creature'));
const shuffled = a => { const l = [...a]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const isAura = d => /\bAura\b/.test(subOf(d));
const PERMANENT = /\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/;
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

// Emblem triggers the engine plays (triggers.js lists the emblem as a source). Only wordings checked one by one.
const EMBLEM_TRIGGERS = /^(?:Whenever you gain life, target opponent loses that much life|Whenever an artifact you control enters, this emblem deals 3 damage to any target|Whenever you cast a spell, exile target permanent|At the beginning of combat on your turn, put three \+1\/\+1 counters on target artifact you control\. If it's not a creature, it becomes a 0\/0 Robot artifact creature|Whenever an artifact is put into your graveyard from the battlefield, return that card to the battlefield at the beginning of the next end step)\.?$/i;

/** Whole-text reader: returns a compiled result or null. */
export function wholeB182B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const asked = (kind, extra = {}, req = {}) => done([{ kind, bind: `${kind}0`, ...extra }], [{ kind, bind: `${kind}0`, label: 'choose', ...req }]);
  let m;

  if (/^reveal the top card of your library and put it into your hand\. you lose life equal to that card's mana value if this creature isn't saddled\. otherwise, each opponent loses that much life$/i.test(s))
    return done([{ kind: 'b182B-bronco' }]);
  if (/^look at the top three cards of your library\. put one of those cards into your hand, one on top of your library, and one on the bottom of your library$/i.test(s))
    return asked('b182B-telling');
  if (/^choose an opponent\. you and that player each create three 1\/1 white spirit creature tokens with flying\. choose an opponent\. you gain 2 life for each creature you control and that player gains 2 life for each creature they control$/i.test(s)) {
    const t = c('Create three 1/1 white Spirit creature tokens with flying.');
    return ok(t) && t.effects.length === 1 && t.effects[0].kind === 'create-token'
      ? done([{ kind: 'b182B-offering', aBind: 'oppAb182B', bBind: 'oppBb182B', token: t.effects[0] }], [
        { kind: 'b182B-opponent', bind: 'oppAb182B', label: 'the opponent who also gets Spirits' },
        { kind: 'b182B-opponent', bind: 'oppBb182B', label: 'the opponent who also gains life' }]) : null;
  }
  if (/^look at the top x cards of your library\. you may put any number of land and\/or legendary permanent cards with mana value x or less from among them onto the battlefield\. put the rest into your graveyard$/i.test(s))
    return asked('b182B-vow');
  if (/^choose a creature type\. for each creature you control of the chosen type, create a token that's a copy of that creature\. those tokens gain haste\. exile them at the beginning of the next end step$/i.test(s)) {
    const t = c('Choose a creature type.'), x = c('Exile them at the beginning of the next end step.');
    return ok(t) && ok(x) && x.effects[0].kind === 'delay' ? done([...t.effects, { kind: 'b182B-charge', typeBind: t.requirements[0].bind, after: x.effects[0] }], t.requirements) : null;
  }
  if (/^each player exiles all cards from their hand face down and draws seven cards\. at the beginning of the next end step, each player discards their hand and returns to their hand each card they exiled (?:this way|as a cost)$/i.test(s)) {
    const x = c('Exile them at the beginning of the next end step.');
    return ok(x) && x.effects[0].kind === 'delay' ? done([{ kind: 'b182B-jar', after: x.effects[0] }]) : null;
  }
  if (/^for each opponent, choose a nonland permanent that player controls\. destroy one of them chosen at random$/i.test(s))
    return asked('b182B-defiler');
  if (/^return one or two target creatures and\/or enchantments you own to your hand$/i.test(s))
    return done([{ kind: 'b182B-bounce-mine', bind: 'mine182B' }], [{ kind: 'multi-target', bind: 'mine182B', scope: 'target creature or enchantment you own', min: 1, max: 2, label: 'one or two creatures and/or enchantments you own' }]);
  if ((m = s.match(/^destroy up to x target (artifacts and\/or enchantments|artifacts|enchantments)$/i))) {
    const what = /and/i.test(m[1]) ? 'artifact or enchantment' : m[1].toLowerCase().replace(/s$/, '');
    return done([{ kind: 'destroy-many', bind: 'many182B' }], [{ kind: 'multi-target', bind: 'many182B', scope: `target ${what}`, min: 0, max: 'X', label: `up to X ${m[1].toLowerCase()}` }]);
  }
  if (/^gain control of x target creatures and\/or planeswalkers$/i.test(s))
    return done([{ kind: 'b182B-steal', bind: 'many182B' }], [{ kind: 'multi-target', bind: 'many182B', scope: 'target creature or planeswalker', min: 'X', max: 'X', label: 'X creatures and/or planeswalkers' }]);
  if (/^exile up to twice x target cards from graveyards$/i.test(s))
    return asked('b182B-erebos');
  if (/^choose any number of target creature and\/or planeswalker cards in graveyards\. (?:~|this spell|command the dreadhorde) deals damage to you equal to the total mana value of those cards\. put them onto the battlefield under your control$/i.test(s))
    return asked('b182B-dreadhorde', { sourceName });
  if (/^exile up to that many target cards from their graveyard\. put a \+1\/\+1 counter on this creature for each creature card exiled this way\. you gain 1 life for each noncreature card exiled this way$/i.test(s))
    return asked('b182B-froghemoth');
  if (/^earthbend 3\. then each creature you control with power less than or equal to that land's power gains hexproof and indestructible until end of turn\. you gain hexproof until end of turn$/i.test(s)) {
    const e = c('Earthbend 3.'), y = c('You gain hexproof until end of turn.');
    if (!ok(e) || !ok(y) || e.requirements.length !== 1 || y.requirements.length) return null;
    return done([...e.effects, { kind: 'b182B-earthshape', bind: e.requirements[0].bind }, ...y.effects], e.requirements);
  }
  if (/^sacrifice x zombies, then reveal cards from the top of your library until you reveal a number of zombie creature cards equal to the number of zombies sacrificed this way\. put those cards onto the battlefield and the rest on the bottom of your library in a random order$/i.test(s))
    return asked('b182B-laboratory');
  if (/^(?:you may )?sacrifice a creature\. if you do, look at the top x cards of your library, where x is that creature's mana value\. you may put a creature card from among them onto the battlefield\. put the rest on the bottom of your library in a random order$/i.test(s))
    return asked('b182B-industrial');
  if (/^draw a card\. then you may exile an artifact or creature card from your hand\. if you do, create a token that's a copy of the exiled card, except it's a 3\/3 golem artifact creature in addition to its other types$/i.test(s))
    return asked('b182B-nexus');
  if (/^for each player, you choose a creature that player controls\. then each player sacrifices all other creatures they control that don't share a creature type with the chosen creature they control$/i.test(s))
    return asked('b182B-winnowing');
  if (/^exile target nonland permanent an opponent controls and all tokens that player controls with the same name as that permanent$/i.test(s))
    return done([{ kind: 'b182B-legions', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target nonland permanent an opponent controls', label: 'target nonland permanent an opponent controls' }]);
  if (/^two target players exchange life totals\. you create an x\/x colorless horror artifact creature token, where x is the difference between those players' life totals$/i.test(s)) {
    const r = c('Two target players exchange life totals.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b171C-swap-life') return null;
    return done([r.effects[0], { kind: 'b182B-horror', aBind: r.effects[0].aBind, bBind: r.effects[0].bBind }], r.requirements);
  }
  if (/^exile each opponent's graveyard\. when you do, choose up to one target creature card exiled this way\. create a token that's a copy of that card, except it's an artifact and it loses all other card types$/i.test(s))
    return asked('b182B-magicite');
  if ((m = s.match(/^create a 3\/3 green beast creature token\. put your choice of a reach counter, a vigilance counter, or a trample counter on it$/i))) {
    const t = c('Create a 3/3 green Beast creature token.');
    return ok(t) && t.effects.length === 1 && t.effects[0].kind === 'create-token'
      ? done([t.effects[0], { kind: 'b182B-counter-made', bind: 'kind182B' }], [{ kind: 'choose-text', bind: 'kind182B', options: ['reach', 'vigilance', 'trample'], label: 'Which counter does the Beast get?' }]) : null;
  }
  // Chandra, Spark Hunter: the older reading offered no Vehicle ("target Vehicle" names no card type) and never ended.
  if (/^choose up to one target vehicle you control\. until end of turn, it becomes an artifact creature and gains haste$/i.test(s))
    return done([{ kind: 'b182B-cart', bind: 'cart182B' }], [{ kind: 'target', bind: 'cart182B', scope: 'target vehicle artifact you control', label: 'up to one Vehicle you control', optional: true }]);
  if (/^creatures can't be blocked this turn$/i.test(s)) return done([{ kind: 'b182B-no-blocks' }]);
  if ((m = s.match(/^you get an emblem with "([^"]+)"$/i)) && EMBLEM_TRIGGERS.test(m[1]))
    return done([{ kind: 'emblem', text: m[1] }]);
  if (/^target artifact creature's controller sacrifices it\. that player may search their library for a noncreature artifact card, put it onto the battlefield, then shuffle$/i.test(s))
    return done([{ kind: 'b182B-arcum', bind: 'target0', pickBind: 'arcum182B' }], [{ kind: 'target', bind: 'target0', scope: 'target artifact creature', label: 'target artifact creature' }, { kind: 'b182B-arcum', bind: 'arcum182B', targetBind: 'target0', label: 'search' }]);
  if (/^defending player chooses a nonlegendary creature card in your graveyard\. you return that card to the battlefield with an additional \+1\/\+1 counter on it\. the creature is a vampire in addition to its other types$/i.test(s))
    return asked('b182B-drana');
  if (/^(?:you may )?exile any number of non-angel creatures you control until this creature leaves the battlefield$/i.test(s))
    return asked('b182B-protector');
  if (/^choose target permanent card in your graveyard\. if it has mana value 3 or less, you may put it onto the battlefield\. if you don't put it onto the battlefield, put it into your hand\. you gain 3 life$/i.test(s)) {
    const y = c('You gain 3 life.');
    return ok(y) && !y.requirements.length ? done([{ kind: 'b182B-rebirth', bind: 'grave0', mayBind: 'may182B' }, ...y.effects], [
      { kind: 'graveyard-target', bind: 'grave0', scope: 'target permanent card in your graveyard', label: 'target permanent card in your graveyard' },
      { kind: 'b182B-rebirth', bind: 'may182B', targetBind: 'grave0', label: 'battlefield?' }]) : null;
  }
  if (/^look at that many cards from the top of your library\. you may put one of them into your hand\. then put any number of land cards from among them onto the battlefield tapped and the rest into your graveyard$/i.test(s))
    return asked('b182B-choco');
  if (/^return target card of the chosen type from your graveyard to your hand$/i.test(s))
    return asked('b182B-pennant');

  return null;
}

// ---------------------------------------------------------------- choices (gathered just before it resolves)

export function gatherB182B(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b182B-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const row = (c, q, sub) => util.cardOption(game, c, q, sub);
  const one = (sub, rows, prompt, extra = {}) => ask(`${key}:${sub}`, () => ({ ...base, cancellable: false, kind: 'choose-one', title: `${name}`, prompt, options: rows, ...extra }));
  const many = (sub, rows, min, max, prompt, extra = {}) => (rows.length && max > 0 ? ask(`${key}:${sub}`, () => ({ ...base, cancellable: false, kind: 'choose-many', title: `${name}`, prompt, options: rows, min: Math.min(min, rows.length), max: Math.min(max, rows.length), ...extra })) : []);
  const gy = (pred, players = alive(game)) => players.flatMap(p => (p.deck.graveyard || []).filter(c => pred(definitionFor(game, c), c)).map(c => row(c, p, `${p.displayName}'s graveyard`)));
  const top = n => (me.deck.remainingLibrary || []).slice(0, Math.max(0, n));
  const set = v => { bindings[req.bind] = v; return true; };

  if (k === 'b182B-telling') {
    const cards = top(3);
    if (!cards.length) return set({});
    const rows = cards.map(c => row(c, me, 'Top of library'));
    const hand = rows.length === 1 ? rows[0].id : one('hand', rows, 'Which card goes into your hand?', { private: true });
    const left = rows.filter(r => r.id !== hand);
    const keep = left.length <= 1 ? left[0]?.id || null : one('top', left, 'Which card goes on top of your library? The other goes on the bottom.', { private: true });
    return set({ hand, keep, ids: cards.map(c => c.instanceId) });
  }
  if (k === 'b182B-opponent') {
    const rows = oppsOf(game, me.playerId).map(p => ({ id: p.playerId, label: p.displayName }));
    return set(rows.length <= 1 ? rows[0]?.id || null : one('opp', rows, `Choose ${req.label}.`));
  }
  if (k === 'b182B-vow') {
    const x = Math.max(0, Number(bindings.X || 0));
    const fits = d => mv(d) <= x && !isAura(d) && (isType(d, 'Land') || (/\bLegendary\b/.test(headOf(d)) && PERMANENT.test(headOf(d))));
    const rows = top(x).filter(c => fits(definitionFor(game, c))).map(c => row(c, me, 'Top of library'));
    return set({ ids: many('pick', rows, 0, rows.length, 'Put any number of these lands and legendary permanents onto the battlefield.', { private: true }), seen: top(x).map(c => c.instanceId) });
  }
  if (k === 'b182B-defiler') {
    const out = [];
    for (const p of oppsOf(game, me.playerId)) {
      const rows = (p.deck.battlefield || []).filter(c => !isType(definitionFor(game, c), 'Land')).map(c => row(c, p, p.displayName));
      if (rows.length) out.push(rows.length === 1 ? rows[0].id : one(p.playerId, rows, `Choose a nonland permanent ${p.displayName} controls.`));
    }
    return set(out);
  }
  if (k === 'b182B-erebos') {
    const rows = gy(() => true);
    return set(many('pick', rows, 0, 2 * Number(bindings.X || 0), 'Exile up to twice X cards from graveyards.'));
  }
  if (k === 'b182B-dreadhorde') {
    const rows = gy(d => isType(d, 'Creature') || isType(d, 'Planeswalker'));
    return set(many('pick', rows, 0, rows.length, 'Choose any number of creature and planeswalker cards. You take damage equal to their total mana value.'));
  }
  if (k === 'b182B-froghemoth') {
    const p = playerOf(game, bindings.eventPlayer);
    const rows = p ? gy(() => true, [p]) : [];
    return set(many('pick', rows, 0, Number(bindings.eventAmount || 0), 'Exile up to that many cards from their graveyard.'));
  }
  if (k === 'b182B-laboratory') {
    const rows = (me.deck.battlefield || []).filter(c => hasType(definitionFor(game, c), 'Zombie')).map(c => row(c, me));
    const need = Math.min(Math.max(0, Number(bindings.X || 0)), rows.length);
    return set(need === rows.length ? rows.map(r => r.id) : many('pick', rows, need, need, `Choose ${need} Zombies to sacrifice.`));
  }
  if (k === 'b182B-industrial') {
    const rows = creaturesOf(game, me).map(c => row(c, me));
    const sac = rows.length ? one('sac', rows, 'You may sacrifice a creature.', { allowNone: true, noneLabel: 'Don\u2019t sacrifice' }) : null;
    if (!sac) return set({});
    const h = onField(game, sac);
    const x = h && !h.card.faceDownKind ? mv(definitionFor(game, h.card)) : 0;
    const cards = top(x), pickRows = cards.filter(c => isType(definitionFor(game, c), 'Creature')).map(c => row(c, me, 'Top of library'));
    const pick = pickRows.length ? one('pick', pickRows, 'You may put a creature card onto the battlefield.', { allowNone: true, noneLabel: 'None', private: true }) : null;
    return set({ sac, pick, x });
  }
  if (k === 'b182B-nexus') {
    const hand = [...(me.deck.hand || []), ...top(1)];
    const rows = hand.filter(c => { const d = definitionFor(game, c); return isType(d, 'Artifact') || isType(d, 'Creature'); }).map(c => row(c, me, (me.deck.hand || []).includes(c) ? 'Your hand' : 'You draw this'));
    return set(rows.length ? one('pick', rows, 'You may exile an artifact or creature card from your hand.', { allowNone: true, noneLabel: 'None', private: true }) : null);
  }
  if (k === 'b182B-winnowing') {
    const chosen = {};
    for (const p of alive(game)) {
      const rows = creaturesOf(game, p).map(c => row(c, p, p.displayName));
      if (rows.length) chosen[p.playerId] = rows.length === 1 ? rows[0].id : one(p.playerId, rows, `Choose a creature ${p.displayName} controls.`);
    }
    return set(chosen);
  }
  if (k === 'b182B-magicite') {
    const rows = gy(d => isType(d, 'Creature'), oppsOf(game, me.playerId));
    return set(rows.length ? one('pick', rows, 'Choose up to one creature card from an opponent\u2019s graveyard to copy.', { allowNone: true, noneLabel: 'None' }) : null);
  }
  if (k === 'b182B-cart') {
    if (chosen && onField(game, chosen)) run([{ kind: 'animate', bind: effect.bind, power: null, toughness: null, addTypes: ['Creature', 'Artifact'], subtypes: [], keywords: [], colors: null, expires: 'cleanup', subtypeOnly: false }, { kind: 'grant-keyword', bind: effect.bind, keyword: 'Haste', enabled: true, expires: 'cleanup' }]);
    return true;
  }
  if (k === 'b182B-arcum') {
    const h = onField(game, bindings[req.targetBind]);
    const p = h && playerOf(game, h.card.controllerId || h.player.playerId);
    if (!p) return set({});
    const yes = ask(`${key}:may`, () => ({ ...base, playerId: p.playerId, cancellable: false, kind: 'confirm', title: name, prompt: `${p.displayName}: search your library for a noncreature artifact card and put it onto the battlefield?`, yesLabel: 'Search', noLabel: 'No' }));
    if (!yes) return set({ search: false });
    const rows = (p.deck.remainingLibrary || []).filter(c => { const d = definitionFor(game, c); return isType(d, 'Artifact') && !isType(d, 'Creature'); }).map(c => row(c, p, definitionFor(game, c)?.typeLine || ''));
    const pick = rows.length ? ask(`${key}:pick`, () => ({ ...base, playerId: p.playerId, cancellable: false, private: true, kind: 'choose-one', title: `${name} — search your library`, prompt: 'Choose a noncreature artifact card.', options: rows, allowNone: true, noneLabel: 'None', searchable: true })) : null;
    return set({ search: true, pick, who: p.playerId });
  }
  if (k === 'b182B-drana') {
    const rows = gy(d => isType(d, 'Creature') && !/\bLegendary\b/.test(headOf(d)), [me]);
    const chooser = playerOf(game, bindings.defendingPlayer) || oppsOf(game, me.playerId)[0];
    return set(rows.length ? rows.length === 1 || !chooser ? rows[0].id : ask(`${key}:pick`, () => ({ ...base, playerId: chooser.playerId, cancellable: false, kind: 'choose-one', title: name, prompt: `${chooser.displayName}: choose a creature card in ${me.displayName}'s graveyard. It returns to the battlefield.`, options: rows })) : null);
  }
  if (k === 'b182B-protector') {
    const rows = creaturesOf(game, me).filter(c => c.instanceId !== bindings.sourceId && !hasType(definitionFor(game, c), 'Angel')).map(c => row(c, me));
    return set(many('pick', rows, 0, rows.length, 'Exile any number of your non-Angel creatures until this leaves the battlefield.'));
  }
  if (k === 'b182B-rebirth') {
    const hit = locateCardInGame(game, bindings[req.targetBind]);
    const d = hit && definitionFor(game, hit.card);
    if (!d || mv(d) > 3 || isAura(d)) return set(false);
    return set(!!ask(`${key}:may`, () => ({ ...base, cancellable: false, kind: 'confirm', title: name, prompt: `Put ${d.name} onto the battlefield? (No puts it into your hand.)`, yesLabel: 'Battlefield', noLabel: 'Hand' })));
  }
  if (k === 'b182B-choco') {
    const x = Math.max(0, Number(bindings.eventAmount || 0));
    const cards = top(x), rows = cards.map(c => row(c, me, 'Top of library'));
    const hand = rows.length ? one('hand', rows, 'You may put one of these into your hand.', { allowNone: true, noneLabel: 'None', private: true }) : null;
    const lands = cards.filter(c => c.instanceId !== hand && isType(definitionFor(game, c), 'Land')).map(c => row(c, me, 'Top of library'));
    return set({ hand, lands: many('lands', lands, 0, lands.length, 'Put any number of these lands onto the battlefield tapped. The rest go to your graveyard.', { private: true }), seen: cards.map(c => c.instanceId) });
  }
  if (k === 'b182B-pennant') {
    const src = locateCardInGame(game, bindings.sourceId);
    const t = src?.card.chosenCreatureType;
    const rows = t ? gy(d => hasType(d, t), [me]) : [];
    if (!rows.length) throw new Error(`There is no ${t || 'chosen-type'} card in your graveyard.`);
    return set(one('pick', rows, `Choose a ${t} card in your graveyard.`));
  }
  return false;
}

// ---------------------------------------------------------------- effects

/** A token under player `who` that copies definition `d`, with `over` replacing values. */
function copyToken(d, run, who, over = {}) {
  const typeLine = String(over.typeLine || d.typeLine || 'Creature');
  run([{ kind: 'create-token', amount: 1, name: d.name, typeLine: /^Token\b/.test(typeLine) ? typeLine : `Token ${typeLine}`, oracleText: d.oracleText || '', power: 'power' in over ? over.power : d.power, toughness: 'toughness' in over ? over.toughness : d.toughness, keywords: d.keywords || [], colors: d.colors || [] }], null, who);
}

export function applyB182B(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b182B-')) return false;
  const me = playerOf(game, controllerId);
  const chosen = bindings[effect.bind];
  const toZone = (id, zone, opts = {}) => moveCard(game, id, zone, { ...opts, onEvent: emitFx });
  const enter = (id, opts = {}) => { toZone(id, 'battlefield', { controllerId, ...opts }); return onField(game, id); };
  const inZone = (id, zone) => { const z = locateCardInGame(game, id)?.zone; return z === zone || (zone === 'library' && z === 'remainingLibrary'); };
  const sacrifice = (id, p) => {
    const h = onField(game, id);
    if (!h || (h.card.controllerId || h.player.playerId) !== p.playerId) return false;
    const n = nameOf(game, h.card);
    toZone(id, 'graveyard', { moveReason: 'sacrifice' });
    notes.push(`${p.displayName} sacrifices ${n}.`);
    return true;
  };
  const libBottom = ids => { for (const id of shuffled(ids)) if (inZone(id, 'library')) toZone(id, 'library', { position: 'bottom' }); };

  if (k === 'b182B-bronco') {
    const card = (me.deck.remainingLibrary || [])[0];
    if (!card) { notes.push('The library is empty.'); return true; }
    const d = definitionFor(game, card), n = mv(d);
    notes.push(`${me.displayName} reveals ${d?.name || 'a card'} (mana value ${n}).`);
    const src = locateCardInGame(game, bindings.sourceId), saddled = src?.card.saddledTurn === game.turnNumber;
    toZone(card.instanceId, 'hand');
    if (n) run([{ kind: 'life', scope: saddled ? 'each-opponent' : 'you', amount: n, deltaSign: -1 }]);
    return true;
  }
  if (k === 'b182B-telling') {
    const lib = me.deck.remainingLibrary || [];
    if (chosen?.hand) toZone(chosen.hand, 'hand');
    for (const id of chosen?.ids || []) if (id !== chosen.hand && id !== chosen.keep && inZone(id, 'library')) toZone(id, 'library', { position: 'bottom' });
    const i = lib.findIndex(c => c.instanceId === chosen?.keep);
    if (i > 0) lib.unshift(...lib.splice(i, 1));
    notes.push(`${me.displayName} puts one card into their hand, one on top and one on the bottom of their library.`);
    return true;
  }
  if (k === 'b182B-offering') {
    const a = playerOf(game, bindings[effect.aBind]), b = playerOf(game, bindings[effect.bBind]);
    run([effect.token]);
    if (a) run([effect.token], null, a.playerId);
    const mine = creaturesOf(game, me).length, theirs = b ? creaturesOf(game, b).length : 0;
    if (mine) run([{ kind: 'life', scope: 'you', amount: 2 * mine, deltaSign: 1 }]);
    if (theirs) run([{ kind: 'life', scope: 'you', amount: 2 * theirs, deltaSign: 1 }], null, b.playerId);
    return true;
  }
  if (k === 'b182B-vow') {
    for (const id of chosen?.ids || []) if (inZone(id, 'library')) enter(id);
    for (const id of chosen?.seen || []) if (inZone(id, 'library')) toZone(id, 'graveyard');
    return true;
  }
  if (k === 'b182B-charge') {
    const type = bindings[effect.typeBind], made = [];
    for (const card of creaturesOf(game, me).filter(c => hasType(definitionFor(game, c), type))) {
      const before = (bindings.lastCreated || []).length;
      bindings.charge182B = card.instanceId;
      run([{ kind: 'copy-token', bind: 'charge182B' }]);
      made.push(...(bindings.lastCreated || []).slice(before));
    }
    for (const id of made) { const h = onField(game, id); if (h) h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'keyword', keyword: 'Haste', enabled: true }]; }
    bindings.lastCreated = made;
    if (made.length) run([effect.after]);
    return true;
  }
  if (k === 'b182B-jar') {
    const held = {};
    for (const p of alive(game)) {
      held[p.playerId] = (p.deck.hand || []).map(c => c.instanceId);
      for (const id of held[p.playerId]) { const h = locateCardInGame(game, id); if (h) h.card.faceDownExile = true; toZone(id, 'exile'); }
    }
    for (const p of alive(game)) run([{ kind: 'draw', scope: 'you', amount: 7 }], null, p.playerId);
    run([{ ...effect.after, effects: [{ kind: 'b182B-jar-back', held }] }]);
    return true;
  }
  if (k === 'b182B-jar-back') {
    run([{ kind: 'discard-hand', scope: 'each-player' }]);
    for (const p of alive(game)) for (const id of effect.held[p.playerId] || []) if ((p.deck.exile || []).some(c => c.instanceId === id)) { const h = locateCardInGame(game, id); h.card.faceDownExile = false; toZone(id, 'hand'); }
    notes.push('Each player takes back the cards they exiled.');
    return true;
  }
  if (k === 'b182B-defiler') {
    const ids = [].concat(chosen || []).filter(id => onField(game, id));
    if (!ids.length) { notes.push('There is nothing to destroy.'); return true; }
    bindings.random182B = ids[Math.floor(Math.random() * ids.length)];
    run([{ kind: 'destroy', bind: 'random182B' }]);
    return true;
  }
  if (k === 'b182B-bounce-mine') {
    for (const id of [].concat(chosen || [])) { const h = onField(game, id); if (h && (h.card.ownerId ?? h.player.playerId) === controllerId) toZone(id, 'hand'); }
    return true;
  }
  if (k === 'b182B-steal') {
    for (const id of [].concat(chosen || [])) if (onField(game, id)) { bindings.steal182B = id; run([{ kind: 'gain-control', bind: 'steal182B', untilEndOfTurn: false }]); }
    return true;
  }
  if (k === 'b182B-erebos') {
    let n = 0;
    for (const id of [].concat(chosen || [])) if (inZone(id, 'graveyard')) { toZone(id, 'exile'); n++; }
    notes.push(`${n} graveyard card${n === 1 ? '' : 's'} exiled.`);
    return true;
  }
  if (k === 'b182B-dreadhorde') {
    const ids = [].concat(chosen || []).filter(id => inZone(id, 'graveyard'));
    const total = ids.reduce((n, id) => n + mv(definitionFor(game, locateCardInGame(game, id).card)), 0);
    if (total) { bindings.me182B = controllerId; run([{ kind: 'damage', amount: total, bind: 'me182B', sourceName: effect.sourceName }]); }
    for (const id of ids) if (inZone(id, 'graveyard')) enter(id);
    return true;
  }
  if (k === 'b182B-froghemoth') {
    let creatures = 0, other = 0;
    for (const id of [].concat(chosen || [])) if (inZone(id, 'graveyard')) {
      if (isType(definitionFor(game, locateCardInGame(game, id).card), 'Creature')) creatures++; else other++;
      toZone(id, 'exile');
    }
    notes.push(`${creatures + other} card${creatures + other === 1 ? '' : 's'} exiled from the graveyard.`);
    if (creatures && onField(game, bindings.sourceId)) { bindings.self182B = bindings.sourceId; run([{ kind: 'counter', bind: 'self182B', counter: '+1/+1', amount: creatures }]); }
    if (other) run([{ kind: 'life', scope: 'you', amount: other, deltaSign: 1 }]);
    return true;
  }
  if (k === 'b182B-earthshape') {
    const land = onField(game, chosen);
    if (!land) return true;
    const power = card => effectivePower(card, definitionFor(game, card), game);
    const limit = power(land.card);
    const fit = creaturesOf(game, me).filter(c => power(c) <= limit);
    for (const card of fit) card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'keyword', keyword: 'Hexproof', enabled: true, expires: 'cleanup' }, { kind: 'keyword', keyword: 'Indestructible', enabled: true, expires: 'cleanup' }];
    notes.push(`${fit.length} creature${fit.length === 1 ? ' gains' : 's gain'} hexproof and indestructible.`);
    return true;
  }
  if (k === 'b182B-laboratory') {
    let n = 0;
    for (const id of [].concat(chosen || [])) if (sacrifice(id, me)) n++;
    const found = [], rest = [];
    for (const card of [...(me.deck.remainingLibrary || [])]) {
      if (found.length >= n) break;
      const d = definitionFor(game, card);
      (isType(d, 'Creature') && hasType(d, 'Zombie') ? found : rest).push(card.instanceId);
    }
    if (found.length + rest.length) notes.push(`${me.displayName} reveals ${found.length + rest.length} cards.`);
    for (const id of found) enter(id);
    libBottom(rest);
    return true;
  }
  if (k === 'b182B-industrial') {
    if (!chosen?.sac || !sacrifice(chosen.sac, me)) return true;
    const seen = (me.deck.remainingLibrary || []).slice(0, chosen.x).map(c => c.instanceId);
    if (chosen.pick && seen.includes(chosen.pick)) enter(chosen.pick);
    libBottom(seen.filter(id => id !== chosen.pick));
    return true;
  }
  if (k === 'b182B-nexus') {
    run([{ kind: 'draw', scope: 'you', amount: 1 }]);
    if (!chosen || !(me.deck.hand || []).some(c => c.instanceId === chosen)) return true;
    const h = locateCardInGame(game, chosen), d = copyableDef(game, h.card);
    toZone(chosen, 'exile');
    const [head, sub = ''] = String(d.typeLine || '').split('\u2014').map(x => x.trim());
    const types = head.replace(/\bArtifact\b|\bCreature\b/g, '').trim();
    const subs = /\bGolem\b/.test(sub) ? sub : `${sub} Golem`.trim();
    copyToken(d, run, null, { typeLine: `${types ? `${types} ` : ''}Artifact Creature \u2014 ${subs}`, power: '3', toughness: '3' });
    return true;
  }
  if (k === 'b182B-winnowing') {
    const going = [];
    for (const p of alive(game)) {
      const keep = onField(game, chosen?.[p.playerId]);
      if (!keep) continue;
      const kd = definitionFor(game, keep.card), types = creatureTypes(kd);
      const shares = d => (changeling(kd) && (creatureTypes(d).size || changeling(d))) || (changeling(d) && types.size) || [...creatureTypes(d)].some(t => types.has(t));
      for (const card of creaturesOf(game, p)) if (card.instanceId !== keep.card.instanceId && !shares(definitionFor(game, card))) going.push([p, card.instanceId]);
    }
    for (const [p, id] of going) sacrifice(id, p);
    return true;
  }
  if (k === 'b182B-legions') {
    const h = onField(game, chosen);
    if (!h) return true;
    const ctl = playerOf(game, h.card.controllerId || h.player.playerId);
    const n = h.card.faceDownKind ? null : definitionFor(game, h.card)?.name;
    const same = n ? (ctl.deck.battlefield || []).filter(c => c.token && c.instanceId !== chosen && !c.faceDownKind && definitionFor(game, c)?.name === n).map(c => c.instanceId) : [];
    for (const id of [chosen, ...same]) if (onField(game, id)) { notes.push(`${nameOf(game, onField(game, id).card)} is exiled.`); toZone(id, 'exile'); }
    return true;
  }
  if (k === 'b182B-horror') {
    const a = playerOf(game, bindings[effect.aBind]), b = playerOf(game, bindings[effect.bBind]);
    if (!a || !b) return true;
    const x = Math.abs(Number(a.life || 0) - Number(b.life || 0));
    run([{ kind: 'create-token', amount: 1, power: x, toughness: x, name: 'Horror', typeLine: 'Token Artifact Creature \u2014 Horror', keywords: [], colors: [] }]);
    return true;
  }
  if (k === 'b182B-magicite') {
    const hit = chosen ? locateCardInGame(game, chosen) : null;
    const d = hit && hit.zone === 'graveyard' ? copyableDef(game, hit.card) : null;
    run([{ kind: 'exile-graveyards', scope: 'opponents' }]);
    if (!d || !inZone(chosen, 'exile')) return true;
    const [head, sub = ''] = String(d.typeLine || '').split('\u2014').map(x => x.trim());
    const supers = (head.match(/\b(?:Legendary|Basic|Snow)\b/g) || []).join(' ');
    // Losing the creature (and other) card types loses their subtypes too; artifact subtypes stay.
    const subs = sub.split(/\s+/).filter(w => /^(?:Equipment|Vehicle|Fortification|Food|Clue|Treasure|Blood|Gold|Map|Contraption|Attraction|Spacecraft)$/.test(w)).join(' ');
    copyToken(d, run, null, { typeLine: `${supers ? `${supers} ` : ''}Artifact${subs ? ` \u2014 ${subs}` : ''}` });
    return true;
  }
  if (k === 'b182B-counter-made') {
    const id = (bindings.lastCreated || []).slice(-1)[0];
    if (id && onField(game, id)) { bindings.made182B = id; run([{ kind: 'counter', bind: 'made182B', counter: chosen, amount: 1 }]); }
    return true;
  }
  if (k === 'b182B-no-blocks') {
    // All creatures, including ones that arrive later this turn (rules.js reads the turn flag); those here now are marked too.
    game.noBlocksTurnB182B = game.turnNumber;
    for (const p of alive(game)) for (const card of creaturesOf(game, p)) card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-be-blocked', expires: 'cleanup' }];
    notes.push('Creatures can\u2019t be blocked this turn.');
    return true;
  }
  if (k === 'b182B-cart') {
    if (chosen && onField(game, chosen)) run([{ kind: 'animate', bind: effect.bind, power: null, toughness: null, addTypes: ['Creature', 'Artifact'], subtypes: [], keywords: [], colors: null, expires: 'cleanup', subtypeOnly: false }, { kind: 'grant-keyword', bind: effect.bind, keyword: 'Haste', enabled: true, expires: 'cleanup' }]);
    return true;
  }
  if (k === 'b182B-arcum') {
    const h = onField(game, chosen), pick = bindings[effect.pickBind];
    if (!h) return true;
    const p = playerOf(game, h.card.controllerId || h.player.playerId);
    sacrifice(chosen, p);
    if (!pick?.search || pick.who !== p.playerId) return true;
    if (pick.pick && (p.deck.remainingLibrary || []).some(c => c.instanceId === pick.pick)) toZone(pick.pick, 'battlefield', { controllerId: p.playerId });
    run([{ kind: 'shuffle' }], null, p.playerId);
    return true;
  }
  if (k === 'b182B-drana') {
    if (!chosen || !inZone(chosen, 'graveyard')) return true;
    const h = enter(chosen);
    if (!h) return true;
    bindings.drana182B = chosen;
    run([{ kind: 'counter', bind: 'drana182B', counter: '+1/+1', amount: 1 }, { kind: 'animate', bind: 'drana182B', power: null, toughness: null, addTypes: [], subtypes: ['Vampire'], keywords: [], colors: null, expires: null, subtypeOnly: true }]);
    return true;
  }
  if (k === 'b182B-protector') {
    // "until this creature leaves": if it has already left, nothing is exiled
    if (!onField(game, bindings.sourceId)) return true;
    for (const id of [].concat(chosen || [])) if (onField(game, id)) { bindings.prot182B = id; run([{ kind: 'exile', bind: 'prot182B', untilLeaves: true }]); }
    return true;
  }
  if (k === 'b182B-rebirth') {
    if (!inZone(chosen, 'graveyard')) return true;
    if (bindings[effect.mayBind]) enter(chosen); else toZone(chosen, 'hand');
    return true;
  }
  if (k === 'b182B-choco') {
    if (!chosen) return true;
    if (chosen.hand && inZone(chosen.hand, 'library')) toZone(chosen.hand, 'hand');
    for (const id of chosen.lands || []) if (inZone(id, 'library')) enter(id, { tapped: true });
    for (const id of chosen.seen || []) if (inZone(id, 'library')) toZone(id, 'graveyard');
    return true;
  }
  if (k === 'b182B-pennant') {
    if (chosen && inZone(chosen, 'graveyard')) toZone(chosen, 'hand');
    return true;
  }
  return true;
}
