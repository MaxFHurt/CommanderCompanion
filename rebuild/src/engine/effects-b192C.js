// Card rules batch 82 (agent C, fifth pass): popular cards still by hand. All code here; other files have only hook lines. Every
// reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability resolves are
// custom requirement kinds (b192C-…, gathered through effects-catalog.js); graveyard targets are b101-gy-cards with b192C.
import { definitionFor, locateCardInGame, moveCard, isIndestructible, applyEffects } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { poisonGainB215C } from './effects-b215C.js';   // b215C

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'").replace(/ ([.,])/g, '$1').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const inOrder = (game, firstId) => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === firstId)); return [...all.slice(at), ...all.slice(0, at)]; };
const oppsOf = (game, id) => inOrder(game, id).filter(p => p.playerId !== id);
const head = d => String(d?.typeLine || '').split('//')[0].split('—')[0];
const subs = d => String(d?.typeLine || '').split('//')[0].split('—')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const changeling = d => /(?:^|\n)Changeling\b/i.test(String(d?.oracleText || ''));
const hasSub = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(subs(d)) || changeling(d);
const ctrlOf = (c, p) => c.controllerId || p.playerId;
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut).map(c => ({ c, p, ctrl: ctrlOf(c, p), d: definitionFor(game, c) })));
const label = (game, c) => (c?.faceDownKind ? 'a face-down card' : definitionFor(game, c)?.name || 'a card');
const mvOf = d => Number(d?.manaValue ?? d?.cmc ?? 0);

const EMBLEMS = ['Whenever you draw a card, exile target permanent an opponent controls.'];
const CHANDRA_EMBLEM = 'At the beginning of your upkeep, this emblem deals 1 damage to you.';

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB192C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase().replace(/^cast this spell only during combat on an opponent's turn\. /, '').replace(/\. activate only [^.]+$/, '');   // checked by rules.js and activation-b64r.js
  const c = t => compileFn(t, { sourceName });
  const is = n => String(sourceName || '') === n;
  let m, a;

  // Teferi, Hero of Dominaria
  if ((m = s.match(/^you get an emblem with "([^"]+)"$/i))) {
    const text = `${m[1].replace(/\.$/, '')}.`;
    if (EMBLEMS.includes(text)) return done([{ kind: 'emblem', text }]);
  }
  // Chandra, Awakened Inferno
  if (l === `each opponent gets an emblem with "${CHANDRA_EMBLEM.toLowerCase()}"` || l === `each opponent gets an emblem with "${CHANDRA_EMBLEM.toLowerCase().replace(/\.$/, '')}"`)
    return done([{ kind: 'b192C-each-emblem', text: CHANDRA_EMBLEM }]);
  if (l === 'this emblem deals 1 damage to you') return done([{ kind: 'b192C-emblem-damage', amount: 1 }]);

  // World at War
  if (l === "after the second main phase this turn, there's an additional combat phase followed by an additional main phase. at the beginning of that combat, untap all creatures that attacked this turn")
    return done([{ kind: 'b192C-late-combat' }]);
  // All-Out Assault
  if (l === "if it's your main phase, there is an additional combat phase after this phase followed by an additional main phase. when you next attack this turn, untap each creature you control")
    return done([{ kind: 'condition', test: 'b49-your-main', skip: 1 }, { kind: 'b192C-combat-main' }, { kind: 'b128C-watch', ev: 'attackers-declared', b192C: true, repeat: false, effects: [{ kind: 'untap-each', scope: 'you', filter: 'creature' }] }]);
  // Dalkovan Encampment: "Whenever you attack this turn, <no choices, no targets>"
  if ((m = s.match(/^whenever you attack this turn, (create .+)$/i))) {
    a = c(`${m[1].charAt(0).toUpperCase()}${m[1].slice(1)}.`);
    return ok(a) && !a.requirements.length && a.effects[0].kind === 'create-token' ? done([{ kind: 'b128C-watch', ev: 'attackers-declared', b192C: true, repeat: true, effects: a.effects }]) : null;
  }
  // Take the Bait
  if (l === 'prevent all combat damage that would be dealt to you and planeswalkers you control this turn. untap all attacking creatures and goad them. after this phase, there is an additional combat phase')
    return done([{ kind: 'b192C-shield-you-pw' }, { kind: 'b192C-untap-goad-attackers' }, { kind: 'extra-combat' }]);

  // Double Major / Storm of Saruman: a copy that isn't legendary.
  if (l === "copy target creature spell you control, except it isn't legendary if the spell is legendary") {
    a = c('Copy target creature spell you control.');
    return ok(a) && a.effects[0].kind === 'copy-stack' ? done([{ kind: 'b192C-copy-spell', bind: a.effects[0].bind }], a.requirements) : null;
  }
  if (l === "copy it, except the copy isn't legendary. you may choose new targets for the copy") return done([{ kind: 'b192C-copy-spell', bind: 'eventStackId', retarget: true }]);

  // Hallowed Haunting, Bonny Pall: a token whose size is counted by its own ability.
  if (/^create an? white spirit cleric creature token with "this token's power and toughness are each equal to the number of spirits you control\.?"$/.test(l))
    return done([{ kind: 'create-token', amount: 1, power: '*', toughness: '*', name: 'Spirit Cleric', typeLine: 'Token Creature — Spirit Cleric', keywords: [], colors: ['W'], oracleText: "This token's power and toughness are each equal to the number of Spirits you control." }]);
  if (/^create beau, a legendary blue ox creature token with "beau's power and toughness are each equal to the number of lands you control\.?"$/.test(l))
    return done([{ kind: 'create-token', amount: 1, power: '*', toughness: '*', name: 'Beau', typeLine: 'Token Legendary Creature — Ox', keywords: [], colors: ['U'], oracleText: "Beau's power and toughness are each equal to the number of lands you control." }]);
  if (l === 'draw a card, then you may put a land card from your hand or graveyard onto the battlefield')
    return done([{ kind: 'draw', scope: 'you', amount: 1 }, { kind: 'b192C-land-drop', bind: 'b192Cland' }], [{ kind: 'b192C-land-drop', bind: 'b192Cland', plusDraw: 1 }]);
  // Mutable Explorer
  if (l === 'create a tapped mutavault token')
    return done([{ kind: 'create-token', amount: 1, tapped: true, power: null, toughness: null, name: 'Mutavault', typeLine: 'Token Land', keywords: [], colors: [], oracleText: "{T}: Add {C}.\n{1}: This land becomes a 2/2 creature with all creature types until end of turn. It's still a land." }]);
  // Sozin's Comet
  if ((m = l.match(/^each creature you control gains firebending (\d+) until end of turn$/)))
    return done([{ kind: 'grant-keyword-each', scope: 'you', filter: 'creature', keyword: `firebending ${m[1]}`, expires: 'cleanup' }]);
  // ---- second wave
  // Rain of Filth
  if (l === 'until end of turn, lands you control gain "sacrifice this land: add {b}."' || l === 'until end of turn, lands you control gain "sacrifice this land: add {b}"')
    return done([{ kind: 'grant-text-each', filter: 'land', texts: ['Sacrifice this land: Add {B}.'], until: 'turn' }]);
  // Flayer of Loyalties
  if (l === 'gain control of target creature until end of turn. untap that creature. until end of turn, it has base power and toughness 10/10 and gains trample, annihilator 2, and haste') {
    a = c('Gain control of target creature until end of turn. Untap that creature. It gains trample and haste until end of turn.');
    if (!ok(a) || a.requirements.length !== 1 || a.effects.length !== 4) return null;
    const bind = a.requirements[0].bind;
    return done([...a.effects, { kind: 'animate', bind, power: 10, toughness: 10, addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }, { kind: 'grant-text', bind, texts: ['Annihilator 2'], until: 'turn' }], a.requirements);
  }
  // Éowyn, Fearless Knight
  if (l === "exile target creature an opponent controls with greater power. legendary creatures you control gain protection from each of that creature's colors until end of turn") {
    a = c("Exile target creature an opponent controls with power greater than this creature's power.");
    return ok(a) && a.requirements.length === 1 && a.effects.length === 1 && a.effects[0].kind === 'exile'
      ? done([{ kind: 'b192C-note-colors', bind: a.effects[0].bind }, a.effects[0], { kind: 'b192C-legends-protection' }], a.requirements) : null;
  }
  // Extract from Darkness
  if (l === 'each player mills two cards. then you put a creature card from a graveyard onto the battlefield under your control')
    return done([{ kind: 'mill', scope: 'each-player', amount: 2 }, { kind: 'b192C-raise', bind: 'b192Cpick' }], [{ kind: 'b192C-any-grave', bind: 'b192Cpick', plusMill: 2 }]);
  // Necromantic Selection
  if ((m = l.match(/^destroy all creatures, then return a creature card put into a graveyard this way to the battlefield under your control\. it's a black zombie in addition to its other colors and types(\. exile (?:this spell|necromantic selection))?$/))) {
    a = c('Destroy all creatures.');
    return ok(a) && a.effects.length === 1 && !a.requirements.length ? done([a.effects[0], { kind: 'b192C-raise', bind: 'b192Cpick', zombie: true }, ...(m[1] ? [{ kind: 'exile-self' }] : [])], [{ kind: 'b192C-doomed', bind: 'b192Cpick' }]) : null;
  }
  // Smile at Death, Reveillark
  if ((m = l.match(/^return up to two target creature cards with power 2 or less from your graveyard to the battlefield(\. put a \+1\/\+1 counter on each of those creatures)?$/)))
    return done([{ kind: 'b192C-gy-return', bind: 'b192Cgy', filter: 'power2', to: 'battlefield', counter: !!m[1] }], [{ kind: 'b101-gy-cards', b192C: 'power2', mine: true, max: 2, bind: 'b192Cgy', label: 'up to two target creature cards with power 2 or less' }]);
  // Heliod, the Radiant Dawn
  if (l === "return target enchantment card that isn't a god from your graveyard to your hand")
    return done([{ kind: 'b192C-gy-return', bind: 'b192Cgy', filter: 'nongod', to: 'hand' }], [{ kind: 'b101-gy-cards', b192C: 'nongod', mine: true, max: 1, min: 1, bind: 'b192Cgy', label: "target enchantment card that isn't a God" }]);
  // Abyssal Harvester
  if (l === "exile target creature card from a graveyard that was put there this turn. create a token that's a copy of it, except it's a nightmare in addition to its other types. then exile all other nightmare tokens you control")
    return done([{ kind: 'b192C-nightmare', bind: 'b192Cgy' }], [{ kind: 'b101-gy-cards', b192C: 'creature-this-turn', max: 1, min: 1, bind: 'b192Cgy', label: 'target creature card that was put into a graveyard this turn' }]);
  // High Perfect Morcant
  if (l === 'each opponent blights 1') return done([{ kind: 'b192C-each-blight', bind: 'b192Ceach' }], [{ kind: 'b192C-each-pick', bind: 'b192Ceach', prompt: 'Put a -1/-1 counter on a creature you control (blight 1).' }]);
  // Tempting Contract
  if (l === 'each opponent may create a treasure token. for each opponent who does, you create a treasure token') {
    a = c('Create a Treasure token.');
    return ok(a) && !a.requirements.length ? done([{ kind: 'b192C-contract', bind: 'b192Cyes', make: a.effects }], [{ kind: 'b192C-each-may', bind: 'b192Cyes', prompt: 'Create a Treasure token? If you do, the contract’s controller creates one too.', yes: 'Create a Treasure' }]) : null;
  }
  // White Plume Adventurer
  if (l === "untap a creature you control. if you've completed a dungeon, untap all creatures you control instead")
    return done([{ kind: 'b192C-plume', bind: 'b192Cpick' }], [{ kind: 'b192C-plume', bind: 'b192Cpick' }]);
  // Krark, the Thumbless
  if (l === "flip a coin. if you lose the flip, return that spell to its owner's hand. if you win the flip, copy that spell, and you may choose new targets for the copy") {
    a = c('Flip a coin. If you win the flip, copy that spell. You may choose new targets for the copy.');
    return ok(a) && !a.requirements.length && a.effects.length === 3 && a.effects[2].kind === 'copy-stack'
      ? done([...a.effects, { kind: 'condition', test: 'coin', won: false, skip: 1 }, { kind: 'b192C-spell-to-hand', bind: 'eventStackId' }]) : null;
  }
  // Geode Golem
  if ((m = l.match(/^(you may )?cast your commander from the command zone without paying its mana cost$/)))
    return done([{ kind: 'b192C-cast-commander', bind: 'b192Cpick' }], [{ kind: 'b192C-commander', bind: 'b192Cpick', may: !!m[1] }]);
  // Papalymo Totolymo
  if (l === 'each opponent who lost life this turn sacrifices a creature with the greatest power among creatures they control')
    return done([{ kind: 'sacrifice-chosen', bind: 'b192Cpick' }], [{ kind: 'b192C-bled-greatest', bind: 'b192Cpick' }]);
  // Astarion's Thirst
  if (l === 'exile target creature. put x +1/+1 counters on a commander creature you control, where x is the power of the creature exiled this way') {
    a = c('Exile target creature.');
    return ok(a) && a.requirements.length === 1 ? done([{ kind: 'b192C-thirst', bind: a.effects[0].bind, pick: 'b192Cpick' }], [...a.requirements, { kind: 'b192C-commander-creature', bind: 'b192Cpick', not: a.effects[0].bind }]) : null;
  }
  // Skullwinder
  if (l === 'return target card from your graveyard to your hand, then choose an opponent. that player returns a card from their graveyard to their hand') {
    a = c('Return target card from your graveyard to your hand.');
    return ok(a) && a.requirements.length === 1 ? done([...a.effects, { kind: 'b192C-own-return', bind: 'b192Cpick' }], [...a.requirements, { kind: 'b192C-opp-return', bind: 'b192Cpick' }]) : null;
  }
  // Spellstutter Sprite
  if (l === 'counter target spell with mana value x or less, where x is the number of faeries you control')
    return done([{ kind: 'b192C-stutter', bind: 'b192Cstack' }], [{ kind: 'b101-gy-cards', b192C: 'stutter', max: 1, min: 1, bind: 'b192Cstack', label: 'target spell with mana value less than or equal to the number of Faeries you control' }]);
  // Frontline Medic
  if (l === 'counter target spell with {x} in its mana cost unless its controller pays {3}') {
    a = c('Counter target spell unless its controller pays {3}.');
    const q = ok(a) && a.requirements.length === 1 && a.requirements[0].kind === 'stack-target' ? a.requirements[0] : null;
    return q ? done(a.effects, [{ kind: 'b101-gy-cards', b192C: 'x-spell', single: true, max: 1, min: 1, bind: q.bind, label: 'target spell with {X} in its mana cost' }]) : null;
  }
  // Riverchurn Monument, Communal Brewing
  if (l === 'any number of target players each mill two cards') return done([{ kind: 'b192C-each-of', bind: 'b192Cwho', what: 'mill', amount: 2 }], [{ kind: 'multi-target', bind: 'b192Cwho', scope: 'target player', min: 0, max: 99, label: 'Choose any number of target players' }]);
  if (l === 'any number of target players each mill cards equal to the number of cards in their graveyard') return done([{ kind: 'b192C-each-of', bind: 'b192Cwho', what: 'mill', amount: 'graveyard' }], [{ kind: 'multi-target', bind: 'b192Cwho', scope: 'target player', min: 0, max: 99, label: 'Choose any number of target players' }]);
  if (l === 'any number of target opponents each draw a card. put an ingredient counter on this enchantment, then put an ingredient counter on it for each card drawn this way')
    return done([{ kind: 'b192C-each-of', bind: 'b192Cwho', what: 'draw', amount: 1, counter: 'ingredient' }], [{ kind: 'multi-target', bind: 'b192Cwho', scope: 'target opponent', min: 0, max: 99, label: 'Choose any number of target opponents' }]);
  if (l === 'that creature enters with x additional +1/+1 counters on it, where x is the number of ingredient counters on this enchantment') return done([{ kind: 'b192C-spell-counters', counter: 'ingredient' }]);
  // Dread Summons
  if (l === 'each player mills x cards. for each creature card put into a graveyard this way, you create a tapped 2/2 black zombie creature token') {
    a = c('Each player mills X cards. Create a tapped 2/2 black Zombie creature token for each creature card put into a graveyard this way.');
    return ok(a) && a.effects.length === 2 && a.effects[1].tapped ? a : null;
  }
  // Abdel Adrian, Gorion's Ward
  if ((m = l.match(/^exile any number of other nonland permanents you control until (.+?) leaves the battlefield\. create a 1\/1 white soldier creature token for each permanent exiled this way$/)) && [String(sourceName).toLowerCase(), String(sourceName).split(',')[0].toLowerCase(), 'this creature'].includes(m[1])) {
    a = c('Create a 1/1 white Soldier creature token.');
    return ok(a) && a.effects.length === 1 && !a.requirements.length ? done([{ kind: 'b192C-adrian', bind: 'b192Cpick', make: a.effects[0] }], [{ kind: 'b192C-own-nonland', bind: 'b192Cpick' }]) : null;
  }
  // Thief of Sanity
  if (l === "look at the top three cards of that player's library, exile one of them face down, then put the rest into their graveyard. you may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell")
    return done([{ kind: 'b192C-thief', bind: 'b192Cpick' }], [{ kind: 'b192C-thief', bind: 'b192Cpick' }]);
  // Florian, Voldaren Scion
  if (l === 'look at the top x cards of your library, where x is the total amount of life your opponents lost this turn. exile one of those cards and put the rest on the bottom of your library in a random order. you may play the exiled card this turn')
    return done([{ kind: 'b192C-florian', bind: 'b192Cpick' }], [{ kind: 'b192C-florian', bind: 'b192Cpick' }]);
  // Diamond City
  if (l === 'move a shield counter from this land onto target creature')
    return done([{ kind: 'b192C-move-shield', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);
  // Tromell, Seymour's Butler
  if (l === 'proliferate x times, where x is the number of nontoken creatures you control that entered this turn') {
    a = c('Proliferate.');
    return ok(a) && a.effects.length === 1 ? done([{ kind: 'b192C-proliferate-x', bind: 'b192Cprol' }], [{ kind: 'b192C-proliferate-x', bind: 'b192Cprol' }]) : null;
  }
  return null;
}

// ---------------------------------------------------------------- shared by the questions and the effects
const cardPower = (game, c) => Number(definitionFor(game, c)?.power) || 0;
const GY_FITS = {
  power2: (game, c) => { const d = definitionFor(game, c); return isType(d, 'Creature') && cardPower(game, c) <= 2; },
  nongod: (game, c) => { const d = definitionFor(game, c); return isType(d, 'Enchantment') && !hasSub(d, 'God'); },
  'creature-this-turn': (game, c) => isType(definitionFor(game, c), 'Creature') && (c.gyTurnB185A === game.turnNumber || (game.gyAtTurnStartB185A?.turn === game.turnNumber && !(game.gyAtTurnStartB185A.ids || []).includes(c.instanceId)))
};
const stackMv = (game, x) => { const d = definitionFor(game, x.card); return mvOf(d) + (String(d?.manaCost || '').match(/\{X\}/g) || []).length * Number(x.xValue ?? x.effectBindings?.X ?? 0); };
const isSpell = x => (x.kind === 'spell' || x.kind === 'spell-copy') && !!x.card;
const faeries = (game, pid) => fieldOf(game).filter(x => x.ctrl === pid && !x.c.faceDownKind && hasSub(x.d, 'Faerie')).length;
const lostThisTurn = (game, pid) => { const x = game.lostLifeAmount?.[pid]; return x?.turn === game.turnNumber ? Number(x.n || 0) : 0; };
const bledTotal = (game, pid) => (game.players || []).filter(p => p.playerId !== pid).reduce((n, p) => n + lostThisTurn(game, p.playerId), 0);
const dungeonDone = p => Number(p?.dungeonsCompleted || p?.counters?.dungeonsCompleted || 0) > 0;
const commanderIds = p => new Set((p?.commanders || []).map(x => x.cardId));
const freshCreatures = (game, pid) => fieldOf(game).filter(x => x.ctrl === pid && !x.c.token && isType(x.d, 'Creature') && Number(x.c.enteredTurn ?? -1) === Number(game.turnNumber)).length;

// ---------------------------------------------------------------- cast-time picks (b101-gy-cards with b192C): graveyard cards or spells
export function gatherGyB192C(game, ctx, req, bindings, ask, key, title, base, util) {
  const me = ctx.player;
  let rows;
  if (req.b192C === 'stutter' || req.b192C === 'x-spell') {
    const n = req.b192C === 'stutter' ? faeries(game, me.playerId) : 0;
    rows = (game.stack || []).filter(isSpell).filter(x => (req.b192C === 'stutter' ? stackMv(game, x) <= n : /\{X\}/.test(String(definitionFor(game, x.card)?.manaCost || ''))))
      .map(x => ({ id: x.id, label: x.label || definitionFor(game, x.card)?.name || 'Spell', sub: `${playerOf(game, x.controllerId)?.displayName || ''} — spell on the stack`, definitionId: x.sourceDefinitionId }));
  } else {
    const fits = GY_FITS[req.b192C];
    rows = (req.mine ? [me] : living(game)).flatMap(p => (p.deck.graveyard || []).filter(x => fits(game, x)).map(x => util.cardOption(game, x, p, `${p.displayName}'s graveyard`)));
  }
  const got = rows.length ? [].concat(ask(key, () => ({ ...base, kind: 'choose-many', title, prompt: `Choose ${req.label}.`, min: Math.min(Number(req.min || 0), rows.length), max: Math.min(req.max, rows.length), targeting: true, options: rows })) || []) : [];
  bindings[req.bind] = req.single ? got[0] || null : got;
  return true;
}

// ---------------------------------------------------------------- choices made as the spell or ability resolves
export function gatherB192C(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b192C-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const set = v => { bindings[req.bind] = v; return true; };
  const row = (x, q, sub) => util.cardOption(game, x, q, sub);
  const one = (sub, q, rows, prompt, extra = {}) => (rows.length ? ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: name, prompt, options: rows, ...extra })) : null);

  if (k === 'b192C-land-drop') {
    const lib = (me.deck.remainingLibrary || []).slice(0, Number(req.plusDraw || 0));
    const lands = xs => (xs || []).filter(x => isType(definitionFor(game, x), 'Land'));
    const rows = [...lands(me.deck.hand).map(x => row(x, me, 'In your hand')), ...lands(lib).map(x => row(x, me, 'You draw this')), ...lands(me.deck.graveyard).map(x => row(x, me, 'In your graveyard'))];
    return set(one('land', me, rows, 'You may put a land card onto the battlefield.', { private: true, allowNone: true, noneLabel: 'None' }));
  }
  const field = (q, f = () => true) => fieldOf(game).filter(x => x.ctrl === q.playerId && f(x)).map(x => row(x.c, q, `Power ${effectivePower(x.c, x.d, game)}`));
  const creature = x => isType(x.d, 'Creature');
  if (k === 'b192C-any-grave') {
    const rows = living(game).flatMap(p => [...(p.deck.graveyard || []).map(x => [x, `${p.displayName}'s graveyard`]), ...(p.deck.remainingLibrary || []).slice(0, req.plusMill).map(x => [x, `${p.displayName} mills this`])]
      .filter(([x]) => isType(definitionFor(game, x), 'Creature')).map(([x, where]) => row(x, p, where)));
    return set(one('raise', me, rows, 'Choose a creature card to put onto the battlefield under your control.'));
  }
  if (k === 'b192C-doomed') {
    const rows = fieldOf(game).filter(x => creature(x) && !x.c.token && !x.c.faceDownKind && isType(game.cardDefinitions[x.c.definitionId], 'Creature') && !isIndestructible(x.c, x.d) && !Number(x.c.counters?.shield || 0) && !(x.c.replacementCounters?.regeneration))
      .map(x => row(x.c, x.p, `${x.p.displayName}'s creature`));
    return set(one('raise', me, rows, 'All creatures are destroyed. Choose the creature card to return to the battlefield under your control.'));
  }
  if (k === 'b192C-each-pick') {
    const out = {};
    for (const q of oppsOf(game, me.playerId)) {
      const rows = field(q, creature);
      if (rows.length) out[q.playerId] = rows.length === 1 ? rows[0].id : one(`pick:${q.playerId}`, q, rows, req.prompt, { title: `${name} — ${q.displayName}` });
    }
    return set(out);
  }
  if (k === 'b192C-each-may') {
    const yes = [];
    for (const q of oppsOf(game, me.playerId)) if (one(`may:${q.playerId}`, q, [{ id: 'yes', label: req.yes }, { id: 'no', label: 'No' }], req.prompt, { title: `${name} — ${q.displayName}` }) === 'yes') yes.push(q.playerId);
    return set(yes);
  }
  if (k === 'b192C-plume') {
    if (dungeonDone(me)) return set(null);
    return set(one('untap', me, field(me, creature).map(r => ({ ...r, sub: locateCardInGame(game, r.id)?.card.tapped ? 'Tapped' : 'Untapped' })), 'Untap a creature you control.'));
  }
  if (k === 'b192C-commander') {
    const ids = commanderIds(me), rows = (me.deck.commandZone || []).filter(x => ids.has(x.definitionId) || x.isCommander).map(x => row(x, me, 'In the command zone'));
    if (!rows.length) return set(null);
    return set(rows.length === 1 && !req.may ? rows[0].id : one('commander', me, rows, 'Cast your commander without paying its mana cost?', { allowNone: req.may, noneLabel: "Don't cast it" }));
  }
  if (k === 'b192C-bled-greatest') {
    const out = [];
    for (const q of oppsOf(game, me.playerId)) {
      if (!lostThisTurn(game, q.playerId)) continue;
      const mine = fieldOf(game).filter(x => x.ctrl === q.playerId && creature(x));
      if (!mine.length) continue;
      const top = Math.max(...mine.map(x => effectivePower(x.c, x.d, game))), tied = mine.filter(x => effectivePower(x.c, x.d, game) === top);
      out.push(tied.length === 1 ? tied[0].c.instanceId : one(`sac:${q.playerId}`, q, tied.map(x => row(x.c, q, `Power ${top}`)), `Sacrifice a creature with the greatest power (${top}).`, { title: `${name} — ${q.displayName}` }));
    }
    return set(out);
  }
  if (k === 'b192C-commander-creature') {
    const all = new Set((game.players || []).flatMap(p => [...commanderIds(p)]));
    const rows = fieldOf(game).filter(x => x.ctrl === me.playerId && creature(x) && !x.c.token && x.c.instanceId !== bindings[req.not] && (all.has(x.c.definitionId) || x.c.isCommander)).map(x => row(x.c, me, 'Commander'));
    return set(rows.length === 1 ? rows[0].id : one('commander', me, rows, 'Choose a commander creature you control to get the +1/+1 counters.'));
  }
  if (k === 'b192C-opp-return') {
    const opps = oppsOf(game, me.playerId);
    if (!opps.length) return set(null);
    const who = opps.length === 1 ? opps[0].playerId : one('who', me, opps.map(p => ({ id: p.playerId, label: p.displayName, sub: `${(p.deck.graveyard || []).length} cards in graveyard` })), 'Choose an opponent: they return a card from their graveyard to their hand.');
    const q = playerOf(game, who), rows = (q?.deck.graveyard || []).map(x => row(x, q, 'Your graveyard'));
    return set(rows.length ? one('back', q, rows, 'Return a card from your graveyard to your hand.', { title: `${name} — ${q.displayName}` }) : null);
  }
  if (k === 'b192C-own-nonland') {
    const rows = fieldOf(game).filter(x => x.ctrl === me.playerId && x.c.instanceId !== bindings.sourceId && !isType(x.d, 'Land')).map(x => row(x.c, me, head(x.d).trim()));
    return set(rows.length ? [].concat(ask(`${key}:exile`, () => ({ ...base, playerId: me.playerId, cancellable: false, kind: 'choose-many', title: name, prompt: 'Exile any number of other nonland permanents you control.', options: rows, min: 0, max: rows.length })) || []) : []);
  }
  if (k === 'b192C-thief' || k === 'b192C-florian') {
    const q = k === 'b192C-thief' ? playerOf(game, bindings.eventPlayer) : me;
    const rows = (q?.deck.remainingLibrary || []).slice(0, k === 'b192C-thief' ? 3 : bledTotal(game, me.playerId)).map(x => row(x, q, `Top of ${q.displayName}'s library`));
    return set(rows.length ? one('exile', me, rows, k === 'b192C-thief' ? 'Exile one of these face down; the rest go to their graveyard.' : 'Exile one of these; you may play it this turn. The rest go to the bottom.', { private: true }) : null);
  }
  if (k === 'b192C-proliferate-x') {
    const out = [];
    for (let i = 0, n = freshCreatures(game, me.playerId); i < n; i++) {
      const rows = [];
      for (const q of living(game)) {
        if (Number(q.poison || 0) > 0) rows.push({ id: `player|${q.playerId}|poison`, label: q.displayName, sub: `poison (${q.poison})` });
        for (const { c, d } of fieldOf(game).filter(x => x.p === q)) if (Object.values(c.counters || {}).some(v => Number(v) > 0)) rows.push({ id: c.instanceId, label: d?.name || 'A permanent', sub: Object.entries(c.counters).filter(([, v]) => Number(v) > 0).map(([t, v]) => `${t} (${v})`).join(', '), instanceId: c.instanceId, definitionId: c.definitionId });
      }
      out.push(rows.length ? [].concat(ask(`${key}:prol${i}`, () => ({ ...base, playerId: me.playerId, cancellable: false, kind: 'choose-many', title: name, prompt: `Proliferate (${i + 1} of ${n}): choose any number.`, options: rows, min: 0, max: rows.length })) || []) : []);
    }
    return set(out);
  }
  return set(null);
}

// ---------------------------------------------------------------- effects
export function applyB192C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, got = bindings[effect.bind];
  const me = playerOf(game, controllerId);
  const move = (id, to, opts = {}) => moveCard(game, id, to, { ...opts, onEvent: emit });

  if (k === 'b192C-each-emblem') {
    for (const q of oppsOf(game, controllerId)) run([{ kind: 'b183C-emblem', text: effect.text, playerBind: 'b192Cq' }], { b192Cq: q.playerId });
    return true;
  }
  if (k === 'b192C-emblem-damage') { run([{ kind: 'damage', amount: effect.amount, toController: true, sourceName: 'The emblem' }]); return true; }

  if (k === 'b192C-late-combat') {
    // The extra combat always follows the second main phase; what is granted later ("after this phase") comes before it.
    game.extraCombats = Number(game.extraCombats || 0) + 1;
    game.lateCombatsB192C = [...(game.lateCombatsB192C || []).filter(x => x.turn === game.turnNumber), { turn: game.turnNumber, controllerId, sourceId: bindings.sourceId || null }];
    notes.push('After the second main phase there is an additional combat phase and an additional main phase.');
    return true;
  }
  if (k === 'b192C-combat-main') {
    // From the first main phase: main, combat, main, combat, main is one more combat and main after the second main phase.
    if (['begin-combat', 'combat', 'end-combat'].includes(game.phase)) game.extraBeforeMain2 = Number(game.extraBeforeMain2 || 0) + 1;
    else game.extraCombats = Number(game.extraCombats || 0) + 1;
    notes.push('There is an additional combat phase and an additional main phase this turn.');
    return true;
  }
  if (k === 'b192C-shield-you-pw') {
    run([{ kind: 'prevent-combat', scope: 'you' }]);
    for (const { c, d } of fieldOf(game).filter(x => x.ctrl === controllerId && isType(x.d, 'Planeswalker'))) if (d) run([{ kind: 'prevent-combat', scope: 'to-card', bind: 'b192Cpw' }], { b192Cpw: c.instanceId });
    return true;
  }
  if (k === 'b192C-untap-goad-attackers') {
    for (const id of (game.combatState?.attackers || []).map(x => x.instanceId)) {
      const h = onField(game, id);
      if (!h) continue;
      if (h.card.tapped) { h.card.tapped = false; emit({ type: 'untapped', sourceId: id, controllerId: ctrlOf(h.card, h.player) }); }
      run([{ kind: 'goad', bind: 'b192Cg' }], { b192Cg: id });
    }
    return true;
  }
  if (k === 'b192C-untap-attacked') {
    for (const { c, ctrl, d } of fieldOf(game)) if (c.attackedTurn === game.turnNumber && isType(d, 'Creature') && c.tapped) { c.tapped = false; emit({ type: 'untapped', sourceId: c.instanceId, controllerId: ctrl }); }
    notes.push('All creatures that attacked this turn untap.');
    return true;
  }
  if (k === 'b192C-copy-spell') {
    const before = new Set((game.stack || []).map(x => x.id));
    run([{ kind: 'copy-stack', bind: effect.bind, soft: true, retarget: !!effect.retarget }]);
    for (const x of (game.stack || []).filter(y => !before.has(y.id) && y.kind === 'spell-copy' && y.card)) {
      const d = game.cardDefinitions[x.card.definitionId];
      if (!d || !/\bLegendary\b/i.test(d.typeLine || '')) continue;
      const id = `${x.card.definitionId}:nonlegendary-b192C`;
      if (!game.cardDefinitions[id]) game.cardDefinitions[id] = { ...d, definitionId: id, typeLine: String(d.typeLine).replace(/\bLegendary\s+/i, '') };
      x.card.definitionId = id;
      if (x.sourceDefinitionId) x.sourceDefinitionId = id;
    }
    return true;
  }
  if (k === 'b192C-land-drop') {
    const h = got && locateCardInGame(game, got);
    if (!h || !['hand', 'graveyard'].includes(h.zone)) return true;
    move(got, 'battlefield', { controllerId });
    notes.push(`${me?.displayName} puts ${label(game, h.card)} onto the battlefield.`);
    return true;
  }
  if (k === 'b192C-note-colors') { const h = onField(game, got); bindings.b192Ccolors = h ? (definitionFor(game, h.card)?.colors || []).slice() : null; return true; }
  if (k === 'b192C-legends-protection') {
    const W = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
    for (const c of bindings.b192Ccolors || []) if (W[c]) run([{ kind: 'grant-keyword-each', scope: 'you', filter: 'creature|type:legendary', keyword: `protection from ${W[c]}`, expires: 'cleanup' }]);
    return true;
  }
  if (k === 'b192C-raise') {
    const h = got && locateCardInGame(game, got);
    if (h?.zone !== 'graveyard') { notes.push('No creature card returns.'); return true; }
    move(got, 'battlefield', { controllerId });
    if (effect.zombie && onField(game, got)) run([{ kind: 'animate', bind: 'b192Cz', addTypes: [], subtypes: ['Zombie'], typeOnly: true, subtypeOnly: true, power: null, toughness: null, keywords: [], addColors: ['B'], colors: null, expires: null }], { b192Cz: got });
    notes.push(`${label(game, h.card)} enters the battlefield under ${me?.displayName}'s control.`);
    return true;
  }
  if (k === 'b192C-gy-return') {
    const back = [];
    for (const id of [].concat(got || [])) {
      const h = locateCardInGame(game, id);
      if (h?.zone !== 'graveyard' || !GY_FITS[effect.filter](game, h.card)) continue;
      move(id, effect.to, effect.to === 'battlefield' ? { controllerId } : {});
      back.push(id);
      notes.push(`${label(game, h.card)} returns to ${effect.to === 'battlefield' ? 'the battlefield' : "its owner's hand"}.`);
    }
    if (effect.counter) for (const id of back) if (onField(game, id)) run([{ kind: 'counter', bind: 'b192Cx', counter: '+1/+1', amount: 1 }], { b192Cx: id });
    return true;
  }
  if (k === 'b192C-nightmare') {
    const id = [].concat(got || [])[0], h = id && locateCardInGame(game, id);
    if (h?.zone !== 'graveyard') { notes.push('The target is no longer in a graveyard.'); return true; }
    const before = new Set((me.deck.battlefield || []).map(x => x.instanceId));
    move(id, 'exile');
    run([{ kind: 'copy-of', bind: 'b192Cx', amount: 1 }, { kind: 'animate', bind: '__lastMade', addTypes: [], subtypes: ['Nightmare'], typeOnly: true, subtypeOnly: true, power: null, toughness: null, keywords: [], colors: null, expires: null }], { b192Cx: id });
    for (const { c, ctrl, d } of fieldOf(game)) if (ctrl === controllerId && c.token && before.has(c.instanceId) && hasSub(d, 'Nightmare')) move(c.instanceId, 'exile');
    return true;
  }
  if (k === 'b192C-each-blight') {
    for (const [pid, id] of Object.entries(got || {})) { const h = onField(game, id); if (h && ctrlOf(h.card, h.player) === pid) run([{ kind: 'counter', bind: 'b192Cx', counter: '-1/-1', amount: 1 }], { b192Cx: id }); }
    return true;
  }
  if (k === 'b192C-contract') {
    const yes = [].concat(got || []);
    for (const pid of yes) run(effect.make, {}, pid);
    for (let i = 0; i < yes.length; i++) run(effect.make);
    if (!yes.length) notes.push('No opponent takes the contract.');
    return true;
  }
  if (k === 'b192C-plume') {
    if (dungeonDone(me)) run([{ kind: 'untap-each', scope: 'you', filter: 'creature' }]);
    else if (onField(game, got)) run([{ kind: 'untap', bind: 'b192Cx' }], { b192Cx: got });
    return true;
  }
  if (k === 'b192C-spell-to-hand') {
    if (!(game.stack || []).some(x => x.id === got && isSpell(x))) { notes.push('The spell is no longer on the stack.'); return true; }
    run([{ kind: 'bounce', bind: 'eventStackId' }]);
    return true;
  }
  if (k === 'b192C-cast-commander') {
    const c = got && (me.deck.commandZone || []).find(x => x.instanceId === got);
    if (!c) return true;
    game.flow = game.flow || {};
    game.flow.freeCastQueue = [...(game.flow.freeCastQueue || []), { playerId: controllerId, instanceId: got, cost: '', label: 'Cast without paying its mana cost' }];
    notes.push(`${me.displayName} casts ${label(game, c)} without paying its mana cost.`);
    return true;
  }
  if (k === 'b192C-thirst') {
    const h = onField(game, got);
    if (!h) { notes.push('The creature is no longer on the battlefield.'); return true; }
    const n = Math.max(0, effectivePower(h.card, definitionFor(game, h.card), game));
    run([{ kind: 'exile', bind: effect.bind }]);
    if (onField(game, got)) return true;
    if (n && onField(game, bindings[effect.pick])) run([{ kind: 'counter', bind: effect.pick, counter: '+1/+1', amount: n }]);
    return true;
  }
  if (k === 'b192C-own-return') {
    const h = got && locateCardInGame(game, got);
    if (h?.zone === 'graveyard') { move(got, 'hand'); notes.push(`${label(game, h.card)} returns to its owner's hand.`); }
    return true;
  }
  if (k === 'b192C-stutter') {
    const id = [].concat(got || [])[0], x = (game.stack || []).find(y => y.id === id && isSpell(y));
    if (!x || stackMv(game, x) > faeries(game, controllerId)) { notes.push('The target spell is no longer legal.'); return true; }
    run([{ kind: 'counter-spell', bind: 'b192Cx' }], { b192Cx: id });
    return true;
  }
  if (k === 'b192C-each-of') {
    let drawn = 0;
    for (const p of [].concat(got || []).map(id => playerOf(game, id)).filter(q => q && !q.eliminated)) {
      const n = effect.amount === 'graveyard' ? (p.deck.graveyard || []).length : effect.amount, had = p.deck.hand.length;
      if (n) run([{ kind: effect.what, scope: 'you', amount: n }], {}, p.playerId);
      drawn += Math.max(0, p.deck.hand.length - had);
    }
    if (effect.counter && onField(game, bindings.sourceId)) run([{ kind: 'counter', bind: 'sourceId', counter: effect.counter, amount: 1 }, ...(drawn ? [{ kind: 'counter', bind: 'sourceId', counter: effect.counter, amount: drawn }] : [])]);
    return true;
  }
  if (k === 'b192C-spell-counters') {
    const x = (game.stack || []).find(y => y.id === bindings.eventStackId && isSpell(y)), n = Number((locateCardInGame(game, bindings.sourceId)?.card.counters || {})[effect.counter] || 0);
    if (x && n) { x.card.entryCountersB185A = Number(x.card.entryCountersB185A || 0) + n; notes.push(`${label(game, x.card)} will enter with ${n} additional +1/+1 counter${n === 1 ? '' : 's'}.`); }
    return true;
  }
  if (k === 'b192C-adrian') {
    let n = 0;
    if (!onField(game, bindings.sourceId)) { notes.push('It has already left the battlefield: nothing is exiled.'); return true; }
    for (const id of [].concat(got || [])) { if (!onField(game, id)) continue; run([{ kind: 'exile', bind: 'b192Cx', untilLeaves: true }], { b192Cx: id }); if (!onField(game, id)) n++; }
    if (n) run([{ ...effect.make, amount: n }]);
    return true;
  }
  if (k === 'b192C-thief' || k === 'b192C-florian') {
    const thief = k === 'b192C-thief', q = thief ? playerOf(game, bindings.eventPlayer) : me;
    const top = (q?.deck.remainingLibrary || []).slice(0, thief ? 3 : bledTotal(game, controllerId)), card = top.find(x => x.instanceId === got) || top[0];
    if (!card) return true;
    if (thief) card.faceDownExile = true;
    const moved = move(card.instanceId, 'exile');
    if (thief && q !== me) {   // another player's card: kept with your exiled cards so you can cast it (as b114-permit does)
      const at = q.deck.exile.indexOf(moved.card);
      if (at >= 0) { q.deck.exile.splice(at, 1); me.deck.exile.push(moved.card); }
    }
    moved.card.playPermission = { playerId: controllerId, until: thief ? 'forever' : 'turn', grantedTurn: game.turnNumber, castOnly: thief, free: false, anyMana: thief };
    const rest = top.filter(x => x !== card);
    if (!thief) for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    for (const x of rest) move(x.instanceId, thief ? 'graveyard' : 'library', thief ? {} : { position: 'bottom' });
    notes.push(thief ? `${me.displayName} exiles a card face down from ${q.displayName}'s library.` : `${me.displayName} exiles ${label(game, card)} and may play it this turn.`);
    return true;
  }
  if (k === 'b192C-firebend') {
    const h = locateCardInGame(game, bindings.sourceId), n = typeof effect.amount === 'number' ? effect.amount : fireAmount(game, controllerId, effect.amount, h?.zone === 'battlefield' ? h.card : null, effect.power);
    if (!me || n <= 0) return true;
    run([{ kind: 'add-mana', amount: n, color: 'R' }]);
    const kept = me.fireManaB192C?.turn === game.turnNumber ? Number(me.fireManaB192C.n || 0) : 0;
    me.fireManaB192C = { turn: game.turnNumber, n: kept + n };
    notes.push(`${me.displayName} adds ${'{R}'.repeat(Math.min(n, 10))}${n > 10 ? ` (${n})` : ''}; it lasts until end of combat.`);
    return true;
  }
  if (k === 'b192C-move-shield') {
    const from = onField(game, bindings.sourceId), to = onField(game, got);
    if (!from || !to || !Number(from.card.counters?.shield || 0)) { notes.push('There is no shield counter to move.'); return true; }
    from.card.counters.shield = Number(from.card.counters.shield) - 1;
    if (!from.card.counters.shield) delete from.card.counters.shield;
    run([{ kind: 'counter', bind: effect.bind, counter: 'shield', amount: 1 }]);
    return true;
  }
  if (k === 'b192C-proliferate-x') {
    for (const ids of got || []) {
      for (const id of ids) {
        const pm = String(id).match(/^player\|(.+)\|poison$/);
        if (pm) { const q = playerOf(game, pm[1]); if (q && Number(q.poison || 0) > 0) q.poison = Number(q.poison) + poisonGainB215C(game, q, 1);   /* b215C: Melira */ continue; }
        const h = onField(game, id);
        for (const t of Object.keys(h?.card.counters || {})) if (Number(h.card.counters[t]) > 0) run([{ kind: 'counter', bind: 'b192Cx', counter: t, amount: 1 }], { b192Cx: id });
      }
      emit({ type: 'proliferate', controllerId });
    }
    return true;
  }
  return true;
}

// ---------------------------------------------------------------- activation-b64r.js: "Activate only if …"
export function activationPartB192C(s) {
  if (/^if two or more creatures entered the battlefield under your control this turn$/i.test(s))
    return (g, pl) => ((g.turnTally?.turn === g.turnNumber ? g.turnTally.entered : null) || []).filter(x => x.controllerId === pl.playerId && /\bCreature\b/.test(String(x.typeLine).split('—')[0])).length >= 2 ? null : 'Only if two or more creatures entered under your control this turn.';
  if (/^if an opponent was dealt combat damage by a legendary creature this turn$/i.test(s))
    return (g, pl) => ((g.turnTally?.turn === g.turnNumber ? g.turnTally.combatHits : null) || []).some(x => x.playerId !== pl.playerId && /\bLegendary\b/.test(x.typeLine)) ? null : 'Only if a legendary creature dealt combat damage to an opponent this turn.';
  return null;
}

// ---------------------------------------------------------------- watchers (effects-b128C.js): "whenever you attack this turn"
export function fitsB192C(w, ev, controllerId) {
  if (!w.b192C) return undefined;
  return ev?.type === 'attackers-declared' && ev.controllerId === controllerId && (ev.attackers || []).length > 0;
}

// ---------------------------------------------------------------- flow.js: an extra combat phase begins after a main phase
/** `left`: how many such combats were waiting, this one included. Returns the delayed effect to queue, or null. */
export function lateCombatB192C(game, left) {
  const rows = (game.lateCombatsB192C || []).filter(x => x.turn === game.turnNumber);
  if (!rows.length || left > rows.length) return;
  const r = rows.pop();
  game.lateCombatsB192C = rows;
  applyEffects(game, r.controllerId, [{ kind: 'delay', when: { event: 'begin-combat', sameTurn: true }, effects: [{ kind: 'b192C-untap-attacked' }], requirements: [] }], { sourceId: r.sourceId });
}

// ---------------------------------------------------------------- combat.js: Hallowed Haunting's Spirits (Beau is read by effects-b125C.js)
export function cdaB192C(game, card, text, controllerOf) {
  if (!/ are each equal to the number of Spirits you control/.test(text)) return 0;
  const what = /(?:^|\n)This token's power and toughness are each equal to the number of Spirits you control\./.test(text) ? 'Spirit' : null;
  const me = what && controllerOf(game, card);
  return me ? (me.deck?.battlefield || []).filter(c => { const d = definitionFor(game, c); return !c.phasedOut && !c.faceDownKind && hasSub(d, what); }).length : 0;
}

/** flow.js: does this player hold an instant that could copy the spell on top of the stack right now (Double Major, See Double)?
 *  Without this the caster was never asked to respond to their own spell, so those cards could not copy it. */
export function canCopyB192C(game, player, playCheck) {
  const top = (game.stack || [])[(game.stack || []).length - 1];
  if (!player || top?.kind !== 'spell' || !top.card) return false;
  const line = head(definitionFor(game, top.card)).toLowerCase();
  // b213B: Myojin of Cryptic Dreams with an indestructible counter answers its controller's own permanent spell.
  if (top.controllerId === player.playerId && /\b(?:artifact|creature|enchantment|planeswalker|battle)\b/.test(line) && (player.deck?.battlefield || []).some(c => !c.phasedOut && Number(c.counters?.indestructible || 0) > 0 && definitionFor(game, c)?.name === 'Myojin of Cryptic Dreams')) return true;
  // b211B: an untapped Lithoform Engine answers its controller's own spell (without this the caster never holds priority).
  if (top.controllerId === player.playerId && (player.deck?.battlefield || []).some(c => !c.tapped && !c.phasedOut && definitionFor(game, c)?.name === 'Lithoform Engine')) return true;
  return (player.deck?.hand || []).some(c => {
    const d = definitionFor(game, c), m = isType(d, 'Instant') && String(d?.oracleText || '').match(/\bcopy target ((?:[a-z]+ )*?)spell\b( you control)?/i);
    if (!m || (m[2] && top.controllerId !== player.playerId)) return false;
    const types = m[1].toLowerCase().split(/ or | /).filter(Boolean);
    return (!types.length || types.some(t => line.includes(t))) && playCheck(game, player, c).legal;
  });
}

// ---------------------------------------------------------------- rules.js: "You may cast … spells as though they had flash" on a permanent
// Until now these lines were counted as read but nothing gave the permission (Leyline of Anticipation, Vedalken Orrery, Yeva …).
const COLOR_OF = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const spellFits = (def, group) => group.split(' ').filter(Boolean).every(w0 => {
  const w = w0.toLowerCase(), line = head(def);
  if (COLOR_OF[w]) return (def.colors || []).includes(COLOR_OF[w]);
  if (w === 'colorless') return !(def.colors || []).length;
  if (w === 'historic') return /\b(?:Artifact|Legendary)\b/.test(line) || /\bSaga\b/.test(subs(def));
  if (/^non(?:creature|artifact|land)$/.test(w)) return !isType(def, w.slice(3));
  if (/^(?:artifact|creature|enchantment|instant|sorcery|planeswalker|legendary|battle)$/.test(w)) return isType(def, w);
  return /^[A-Z][a-z]+$/.test(w0) && hasSub(def, w0);
});
export function staticFlashB192C(game, player, def) {
  if (!def || !game?.players) return false;
  for (const { c, d, ctrl } of fieldOf(game)) {
    if (c.faceDownKind || !/as though (?:they|it) had flash/i.test(String(d?.oracleText || ''))) continue;
    const mine = ctrl === player?.playerId;
    for (const raw of String(d.oracleText).replace(/\([^()]*\)/g, '').split('\n')) {
      const t = raw.trim().replace(/’/g, "'").replace(/^[A-Z][A-Za-z' ]* — /, '');
      if (mine && (/^You may cast the first creature spell you cast each turn as though it had flash\.$/i.test(t) || /^The first creature spell you cast each turn costs \{\d+\} less to cast and can be cast as though it had flash\.$/i.test(t))) {
        if (isType(def, 'Creature') && !(player.counters?.castThisTurn || []).some(x => /\bCreature\b/.test(String(x.typeLine || '')))) return true;
        continue;
      }
      const m = t.match(/^(?:(As long as|During) (.+?), )?(you|any player|players) may cast (?:(.+?) )?spells( with enchant creature)? as though they had flash\.?$/i);
      if (!m || (/^you$/i.test(m[3]) && !mine)) continue;
      if (m[2]) {
        const w = m[2].toLowerCase(), power = () => effectivePower(c, d, game);
        const met = /^during$/i.test(m[1]) ? w === "each opponent's end step" && game.activePlayerId !== ctrl && game.phase === 'end-step'
          : / is tapped$/.test(w) ? !!c.tapped : /'s power is even$/.test(w) ? power() % 2 === 0 : /'s power is odd$/.test(w) ? Math.abs(power() % 2) === 1
            : w === 'an opponent has cast a spell this turn' ? living(game).some(p => p.playerId !== ctrl && (p.counters?.castThisTurn || []).length > 0) : false;
        if (!met) continue;
      }
      if (m[5] && !/(?:^|\n)Enchant creature(?: |$|\n)/i.test(String(def.oracleText || ''))) continue;
      if (!m[4] || m[4].replace(/ spells\b/g, '').split(/, and |, | and /).some(g => spellFits(def, g))) return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------- triggers.js: "enters with counters" for lands, and "… you control enters with an additional counter"
// These lines were counted as read, but a land played or put onto the battlefield got none of its counters (Gemstone Mine, the Vivid
// lands, Diamond City) and no permanent gave its additional counter (Tromell, Renata, Oona's Blackguard, Metallic Mimic …).
const HOW_MANY = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const subjectFits = (words, def, card) => {
  const w = words.trim();
  if (!w) return isType(def, 'Creature');
  return w.split(/\s+/).every(x0 => {
    const x = x0.toLowerCase();
    if (/^creatures?$/.test(x)) return isType(def, 'Creature');
    if (/^planeswalkers?$/.test(x)) return isType(def, 'Planeswalker');
    if (x === 'legendary') return isType(def, 'Legendary');
    if (x === 'nontoken') return !card.token;
    if (x === 'colorless') return !(def.colors || []).length;
    if (/^non-/.test(x)) return !hasSub(def, x0.slice(4));
    return hasSub(def, x0.replace(/^Faeries$/, 'Faerie').replace(/^Elves$/, 'Elf').replace(/s$/, ''));
  });
};
const ENTRY_LINE = /^(?:As long as (an opponent lost life this turn), )?(?:each |other )?(?:other )?([A-Za-z' -]*?) ?you control( of the chosen type| that's a Wolf or a Werewolf)? enters? with (?:(an|two) additional|a number of additional) (\+1\/\+1|loyalty|vigilance|charge) counters? on (?:it|them)(?: for each (.+?)| equal to (.+?))?\.?$/i;
export function entryCountersB192C(game, event) {
  if (event?.type !== 'enters-battlefield' || !event.sourceId) return;
  const h = onField(game, event.sourceId);
  if (!h || h.card.faceDownKind) return;
  const card = h.card, def = definitionFor(game, card), mine = ctrlOf(card, h.player);
  const put = (k, n) => { if (n > 0) card.counters = { ...(card.counters || {}), [k]: Number(card.counters?.[k] || 0) + n }; };
  if (isType(def, 'Land') && !card.wasCast && !Object.values(card.counters || {}).some(v => Number(v) > 0)) {
    const m = String(def.oracleText || '').replace(/\([^()]*\)/g, '').match(/(?:^|\n)This land enters (?:tapped )?with (an?|one|two|three|four|five) ([a-z]+) counters? on it\./);
    if (m) put(m[2], HOW_MANY[m[1]]);
  }
  for (const { c, d } of fieldOf(game).filter(x => x.ctrl === mine && x.c !== card && !x.c.faceDownKind)) {
    if (!/ enters? with (?:an|two|a number of) additional /i.test(String(d?.oracleText || ''))) continue;
    for (const raw of String(d.oracleText).replace(/\([^()]*\)/g, '').split('\n')) {
      const m = raw.trim().replace(/’/g, "'").match(ENTRY_LINE);
      if (!m || !subjectFits(m[2], def, card)) continue;
      if (m[1] && !oppsOf(game, mine).some(p => lostThisTurn(game, p.playerId) > 0)) continue;
      if (m[3] === ' of the chosen type' ? !(c.chosenCreatureType && hasSub(def, c.chosenCreatureType)) : m[3] && !(hasSub(def, 'Wolf') || hasSub(def, 'Werewolf'))) continue;
      let n = m[4] ? HOW_MANY[m[4].toLowerCase()] : 1;
      if (m[6]) {
        const each = m[6].toLowerCase(), already = m[6].match(/^([A-Z][a-z]+) you already control$/);
        n *= already ? fieldOf(game).filter(x => x.ctrl === mine && x.c !== card && hasSub(x.d, already[1])).length
          : each === 'opponent who lost life this turn' ? oppsOf(game, mine).filter(p => lostThisTurn(game, p.playerId) > 0).length
            : each === 'land that entered the battlefield under your control this turn' ? ((game.turnTally?.turn === game.turnNumber ? game.turnTally.entered : null) || []).filter(x => x.controllerId === mine && /\bLand\b/.test(String(x.typeLine).split('—')[0])).length
              : each === 'creature that died under your control this turn' ? ((game.turnTally?.turn === game.turnNumber ? game.turnTally.died : null) || []).filter(x => x.controllerId === mine && /\bCreature\b/.test(x.typeLine)).length : 0;
      } else if (m[7]) n = / toughness$/.test(m[7]) ? effectiveToughness(c, d, game) : 0;
      put(m[5].toLowerCase(), n);
    }
  }
}

// ---------------------------------------------------------------- casting.js: "… spells you cast cost {1} less to cast for each …" on a permanent
/** How many times the reduction counts (1 when the line has no "for each", or one counted elsewhere). `src` is the permanent with the line. */
export function lessForEachB192C(game, player, src, def, line) {
  const m = String(line || '').replace(/’/g, "'").match(/less to cast for each (.+?)\.?\s*$/i);
  if (!m) return 1;
  const w = m[1].toLowerCase(), me = player.playerId, sd = definitionFor(game, src), mine = fieldOf(game).filter(x => x.ctrl === me);
  const tally = game.turnTally?.turn === Number(game.turnNumber || 0) ? game.turnTally : null;
  let r;
  if (w === 'card your opponents have drawn this turn') return oppsOf(game, me).reduce((n, p) => n + Number(tally?.draws?.[p.playerId] || 0), 0);   // Heliod, the Warped Eclipse
  if (w === '1 life your opponents have lost this turn') return bledTotal(game, me);   // Rakdos, Lord of Riots
  if (w === 'experience counter you have') return Number(player.counters?.experience || 0);   // Mizzix of the Izmagnus
  if (w === 'creature token you control') return mine.filter(x => x.c.token && isType(x.d, 'Creature')).length;   // Magnus the Red
  if (w === 'ally you control') return mine.filter(x => hasSub(x.d, 'Ally')).length;   // Sokka, Swordmaster
  if (w === 'creature you control with a +1/+1 counter on it') return mine.filter(x => isType(x.d, 'Creature') && Number(x.c.counters?.['+1/+1'] || 0) > 0).length;   // Hamza, Guardian of Arashin
  if (w === 'creature you control with power 4 or greater') return mine.filter(x => isType(x.d, 'Creature') && effectivePower(x.c, x.d, game) >= 4).length;   // Temur Battlecrier
  if (w === "time you've cast a commander from the command zone this game") return (player.commanders || []).reduce((n, x) => n + Number(x.castCount || 0), 0);   // Font of Magic
  if (w === 'card with the same name as that spell in your graveyard') return (player.deck?.graveyard || []).filter(c => definitionFor(game, c)?.name === def?.name).length;   // Locket of Yesterdays
  if ((r = w.match(/^(\+1\/\+1|oil) counter on (.+)$/)) && (/^this (?:creature|artifact)$/.test(r[2]) || String(sd?.name || '').toLowerCase().startsWith(r[2]))) return Number(src.counters?.[r[1]] || 0);   // Animar, Herald of War, Mindsplice Apparatus
  return 1;
}

// ---------------------------------------------------------------- Firebending N: "Whenever this creature attacks, add N {R}. This mana lasts until end of combat."
/** X of "Firebending X, where X is …", counted as the ability resolves; a creature that has left uses the power it attacked with. */
function fireAmount(game, controllerId, what, card, lastPower) {
  if (what === 'power') return Math.max(0, card ? effectivePower(card, definitionFor(game, card), game) : Number(lastPower || 0));
  if (what === 'experience') return Number(playerOf(game, controllerId)?.counters?.experience || 0);
  if (what === 'creatures') return fieldOf(game).filter(x => x.ctrl === controllerId && isType(x.d, 'Creature')).length;
  return 0;
}
/** keyword-triggers-b49.js: every firebending ability of an attacking creature (each triggers separately). */
export function firebendingB192C(game, card, def, controllerId) {
  const out = [], name = String(def?.name || '').split(',')[0].toLowerCase();
  for (const raw of String(def?.oracleText || '').replace(/\([^()]*\)/g, '').split('\n')) {
    const t = raw.trim().replace(/’/g, "'");
    let m = t.match(/^(?:[a-z ]+, )*firebending (\d+)(?:, [a-z ]+)*\.?$/i);
    if (m) { out.push(Number(m[1])); continue; }
    if ((m = t.match(/^firebending X, where X is (.+?)\.?$/i))) {
      const w = m[1].toLowerCase();
      if (w === 'the number of experience counters you have') out.push('experience');
      else if (w === 'the number of creatures you control') out.push('creatures');
      else if (w === "this creature's power" || w === `${name}'s power`) out.push('power');
      continue;
    }
    if ((m = t.match(/^this creature has firebending (\d+) as long as there's a Lesson card in your graveyard\.?$/i)) && (playerOf(game, controllerId)?.deck.graveyard || []).some(c => hasSub(definitionFor(game, c), 'Lesson'))) out.push(Number(m[1]));
  }
  if (!out.length && card.token) for (const k of def?.keywords || []) { const m = String(k).match(/^firebending (\d+)$/i); if (m) out.push(Number(m[1])); }
  for (const e of card.temporaryEffects || []) { const m = e?.kind === 'keyword' && e.enabled !== false && String(e.keyword || '').match(/^firebending (\d+)$/i); if (m) out.push(Number(m[1])); }
  return out.map(amount => ({ label: typeof amount === 'number' ? `Firebending ${amount} — add ${'{R}'.repeat(Math.min(amount, 10))}. This mana lasts until end of combat.` : 'Firebending X — add X {R}. This mana lasts until end of combat.', effects: [{ kind: 'b192C-firebend', amount, power: effectivePower(card, def, game) }] }));
}
/** transactions.js resetManaAtBoundary: firebending mana stays through the steps of the same combat. Call before mana empties; the returned function puts it back. */
export function keepFireManaB192C(game, nextPhase) {
  const kept = (game.players || []).filter(p => p.fireManaB192C).map(p => ({ p, n: p.fireManaB192C.turn === game.turnNumber && p.keepManaTurn !== game.turnNumber ? Math.min(Number(p.fireManaB192C.n || 0), Number(p.mana?.floating?.R || 0)) : 0 }));
  const same = ['combat', 'declare-attackers', 'declare-blockers', 'combat-damage', 'first-strike-damage', 'end-combat'].includes(nextPhase);
  return () => {
    for (const { p, n } of kept) {
      if (!same || !n) { if (!same || p.keepManaTurn !== game.turnNumber) delete p.fireManaB192C; continue; }
      p.fireManaB192C.n = n;
      p.mana.floating.R = Number(p.mana.floating.R || 0) + n;
      p.mana.available.R = Number(p.mana.available.R || 0) + n;
    }
  };
}
