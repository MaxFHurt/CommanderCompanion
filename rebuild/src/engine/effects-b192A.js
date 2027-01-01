// Card rules batch 82 (agent A): the most popular cards still by hand, fifth pass. All code here; other files have only hook lines.
// Every reader matches one card's whole wording (keyed on the card's name), so none can take over another card's line.
// Choices made as the spell or ability resolves are asked by gatherB192A (hooked in ops.js).
import { drawnB205B } from './effects-b205B.js';   // b205B
import { definitionFor, locateCardInGame, moveCard, copyableDef, preventDamage } from './effects.js';
import { effectivePower, effectiveToughness, cardHasKeyword, lifeFixed } from './combat.js';
import { goadersOf } from './rules.js';
import { candidatesFor, protectedFrom } from '../game/requirements.js';
import { attach, enchantTarget } from '../game/attachments.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
import { poisonGainB215C } from './effects-b215C.js';   // b215C

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.$/, '');
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const subLine = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const ctrlOf = (c, p) => c.controllerId || p.playerId;
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));
/** The permanents a player controls (phased-out ones don't exist). */
const controlled = (game, pid) => fieldOf(game).filter(({ c, p }) => !c.phasedOut && ctrlOf(c, p) === pid).map(x => x.c);
const creaturesOf = (game, pid) => controlled(game, pid).filter(c => isType(definitionFor(game, c), 'Creature'));
/** Players in turn order starting with the active player. */
const apnap = game => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === game.activePlayerId)); return [...all.slice(at), ...all.slice(0, at)]; };
const target = (scope, bind = 'target0', extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });
const player = (opponent = false) => ({ kind: 'player', bind: 'player0', scope: opponent ? 'opponent' : 'player', label: opponent ? 'target opponent' : 'target player' });
const one = (kind, extra = {}, reqs = []) => done([{ kind, ...extra }], reqs);
const ODRIC = ['first strike', 'flying', 'deathtouch', 'double strike', 'haste', 'hexproof', 'indestructible', 'lifelink', 'menace', 'reach', 'skulk', 'trample', 'vigilance'];
/** A compiled sub-reading with no choices of its own, or null. */
const plain = (compileFn, text, sourceName) => { const r = compileFn(text, { sourceName }); return r?.supported && !(r.requirements || []).length && r.effects?.length ? r.effects : null; };

const WHOLE = [
  ['Odric, Lunarch Marshal', /^creatures you control gain first strike until end of turn if a creature you control has first strike\. The same is true for flying, deathtouch, double strike, haste, hexproof, indestructible, lifelink, menace, reach, skulk, trample, and vigilance$/i, () => one('b192A-odric')],
  ['Return of the Wildspeaker', /^Draw cards equal to the greatest power among non-Human creatures you control$/i, () => one('b192A-wildspeaker')],
  ['Vengeful Ancestor', /^it deals 1 damage to its controller$/i, () => one('b192A-goad-ping')],
  ['Past in Flames', /^Each instant and sorcery card in your graveyard gains flashback until end of turn\. The flashback cost is equal to its mana cost$/i, () => one('b192A-past')],
  ['Will of the Jeskai', /^Each instant and sorcery card in your graveyard gains flashback until end of turn(?:\. The flashback cost is equal to its mana cost)?$/i, () => one('b192A-past')],
  ['Run Away Together', /^Choose two target creatures controlled by different players\. Return those creatures to their owners' hands$/i, (compileFn, sn) => {
    const r = compileFn('Return two target creatures controlled by different players to their owners\' hands.', { sourceName: sn });
    return r?.supported ? r : null;
  }],
  ['Mirage Mirror', /^(?:This artifact|SELF|Mirage Mirror) becomes a copy of target artifact, creature, enchantment, or land until end of turn$/i, () => one('b192A-mirror', { bind: 'target0' }, [target('target artifact, creature, enchantment, or land')])],
  ['Pest Infestation', /^Destroy up to X target artifacts and\/or enchantments\. Create twice X 1\/1 black and green Pest creature tokens with "When this token dies, you gain 1 life\."?$/i, (compileFn, sn) => {
    const made = compileFn('Create X 1/1 black and green Pest creature tokens with "When this token dies, you gain 1 life."', { sourceName: sn });
    const tok = made?.supported && made.effects?.length === 1 && made.effects[0].kind === 'create-token' ? made.effects[0] : null;
    if (!tok) return null;
    return done([{ kind: 'destroy-many', bind: 'multi0' }, { ...tok, amount: { kind: 'times', n: 2, of: 'X' } }],
      [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }, { kind: 'multi-target', bind: 'multi0', scope: 'target artifacts and/or enchantments', min: 0, max: 'X', label: 'Choose up to X artifacts and/or enchantments' }]);
  }],
  ['Call the Coppercoats', /^(?:Strive — This spell costs \{1\}\{W\} more to cast for each target beyond the first\. )?Choose any number of target opponents\. Create X 1\/1 white Human Soldier creature tokens, where X is the number of creatures those opponents control$/i, (compileFn, sn) => {
    const made = compileFn('Create X 1/1 white Human Soldier creature tokens.', { sourceName: sn });
    const tok = made?.supported && made.effects?.length === 1 && made.effects[0].kind === 'create-token' ? made.effects[0] : null;
    return tok ? done([{ kind: 'b192A-coppercoats', bind: 'multi0', token: tok }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target opponents', min: 0, max: 99, label: 'Choose any number of target opponents' }]) : null;
  }],
  ['Tree of Perdition', /^Exchange target opponent's life total with (?:this creature|SELF|Tree of Perdition)'s toughness$/i, () => one('b192A-perdition', { playerBind: 'player0' }, [player(true)])],
  ['Tempt with Bunnies', /^(?:Tempting Offer — )?Draw a card and create a 1\/1 white Rabbit creature token\. Then each opponent may draw a card and create a 1\/1 white Rabbit creature token\. For each opponent who does, you draw a card and you create a 1\/1 white Rabbit creature token$/i, (compileFn, sn) => {
    const gift = plain(compileFn, 'Draw a card and create a 1/1 white Rabbit creature token.', sn);
    return gift ? one('b192A-tempt', { gift, askBind: 'tempt192A', title: 'draw a card and create a 1/1 white Rabbit creature token' }) : null;
  }],
  ['Archfiend of Depravity', /^that player chooses up to two creatures they control, then sacrifices the rest$/i, () => one('b192A-archfiend', { pickBind: 'keep192A' })],
  ['Single Combat', /^Each player chooses a creature or planeswalker they control, then sacrifices the rest\. Players can't cast creature or planeswalker spells until the end of your next turn$/i, () => one('b192A-single-combat', { pickBind: 'champion192A' })],
  ['Lethal Scheme', /^(?:Convoke\n)?Destroy target creature or planeswalker\. Each creature that convoked this spell connives$/i, () => done(
    [{ kind: 'destroy', bind: 'target0' }, { kind: 'b192A-convokers-connive' }], [target('target creature or planeswalker')])],
  ["Hunter's Insight", /^Choose target creature you control\. Whenever that creature deals combat damage to a player or planeswalker this turn, draw that many cards$/i, () => one('b192A-insight', { bind: 'target0' }, [target('target creature you control')])],
  // The whole modal ability (the audit reads it as one text; ops.js runs the chosen mode's text through the two readings below).
  ['Aetheric Amplifier', /^Choose one\. Activate only as a sorcery\.\s*\n• Double the number of each kind of counter on target permanent\.\s*\n• Double the number of each kind of counter you have$/i, () => one('note', { text: '' })],
  ['Aetheric Amplifier', /^Double the number of each kind of counter on target permanent$/i, () => one('b192A-double-permanent', { bind: 'target0' }, [target('target permanent')])],
  ['Aetheric Amplifier', /^Double the number of each kind of counter you have$/i, () => one('b192A-double-player')],
  ['Gonti, Lord of Luxury', /^look at the top four cards of target opponent's library, exile one of them face down, then put the rest on the bottom of that library in a random order\. You may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell$/i, () => one('b192A-gonti', { playerBind: 'player0', pickBind: 'pick192A', n: 4 }, [player(true)])]
  ,
  ['Eerie Ultimatum', /^Return any number of permanent cards with different names from your graveyard to the battlefield$/i, () => one('b192A-eerie', { pickBind: 'eerie192A' })],
  ['Genesis Wave', /^Reveal the top X cards of your library\. You may put any number of permanent cards with mana value X or less from among them onto the battlefield\. Then put all cards revealed this way that weren't put onto the battlefield into your graveyard$/i, () => done(
    [{ kind: 'b192A-wave', pickBind: 'wave192A' }], [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }])],
  ['Lively Dirge', /^Return up to two creature cards with total mana value 4 or less from your graveyard to the battlefield$/i, () => one('b192A-dirge', { pickBind: 'dirge192A' })],
  ["Patriarch's Bidding", /^Each player chooses a creature type\. Each player returns all creature cards of a type chosen this way from their graveyard to the battlefield$/i, () => one('b192A-bidding', { pickBind: 'bidding192A' })],
  ['Wild Magic Surge', /^Destroy target permanent an opponent controls\. Its controller reveals cards from the top of their library until they reveal a permanent card that shares a card type with that permanent\. They put that card onto the battlefield and the rest on the bottom of their library in a random order$/i, () => done(
    [{ kind: 'b192A-surge', bind: 'target0', pickBind: 'host192A' }], [target('target permanent an opponent controls')])],
  ['Akiri, Fearless Voyager', /^You may unattach an Equipment from a creature you control\. If you do, tap that creature and it gains indestructible until end of turn$/i, () => one('b192A-akiri', { pickBind: 'unattach192A' })],
  ['Brudiclad, Telchor Engineer', /^create a 2\/1 blue Phyrexian Myr artifact creature token\. Then you may choose a token you control\. If you do, each other token you control becomes a copy of that token$/i, (compileFn, sn) => {
    const made = plain(compileFn, 'Create a 2/1 blue Phyrexian Myr artifact creature token.', sn);
    return made ? done([...made, { kind: 'b192A-brudiclad', pickBind: 'model192A' }]) : null;
  }],
  ['Seize the Spotlight', /^Each opponent chooses fame or fortune\. For each player who chose fame, gain control of a creature that player controls until end of turn\. Untap those creatures and they gain haste until end of turn\. For each player who chose fortune, you draw a card and create a Treasure token$/i, (compileFn, sn) => {
    const fortune = plain(compileFn, 'Draw a card and create a Treasure token.', sn), steal = compileFn('Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn.', { sourceName: sn });
    return fortune && steal?.supported && steal.requirements.length === 1 ? one('b192A-spotlight', { fortune, steal: steal.effects, stealBind: steal.requirements[0].bind, pickBind: 'spot192A' }) : null;
  }],
  ['The Eternal Wanderer', /^Exile up to one target artifact or creature\. Return that card to the battlefield under its owner's control at the beginning of that player's next end step$/i, () => done(
    [{ kind: 'b192A-wander', bind: 'target0' }], [target('target artifact or creature', 'target0', { optional: true, label: 'up to one target artifact or creature' })])],
  ['The Eternal Wanderer', /^For each player, choose a creature that player controls\. Each player sacrifices all creatures they control not chosen this way$/i, () => one('b192A-wander-choose', { pickBind: 'spared192A' })],
  // Daretti's emblem (its trigger's text; the emblem is the source).
  ['Daretti, Scrap Savant emblem', /^return that card to the battlefield at the beginning of the next end step$/i, () => one('b192A-emblem-return')],
  // The "gift wasn't promised" wording (castText leaves this one when no gift is promised).
  ['Parting Gust', /^Exile target nontoken creature\. Return that card to the battlefield under its owner's control with a \+1\/\+1 counter on it at the beginning of the next end step$/i, () => done(
    [{ kind: 'b192A-gust', bind: 'target0' }], [target('target nontoken creature')])],
  ['Summon: Fenrir', /^(?:Heavenward Howl — )?When you next cast a creature spell this turn, that creature enters with an additional \+1\/\+1 counter on it$/i, () => one('b192A-next-creature')],
  ['Gift of Immortality', /^return that card to the battlefield under its owner's control\. Return this card to the battlefield attached to that creature at the beginning of the next end step$/i, () => one('b192A-immortal')],
  ['Ugin, the Ineffable', /^Exile the top card of your library face down and look at it\. Create a 2\/2 colorless Spirit creature token\. When that token leaves the battlefield, put the exiled card into your hand$/i, (compileFn, sn) => {
    const made = plain(compileFn, 'Create a 2/2 colorless Spirit creature token.', sn);
    return made && made.length === 1 && made[0].kind === 'create-token' ? one('b192A-ugin', { token: made[0] }) : null;
  }],
  ['Baleful Mastery', /^(?:You may pay \{1\}\{B\} rather than pay this spell's mana cost\.\s+)?If the \{1\}\{B\} cost was paid, an opponent draws a card\.\s+Exile target creature or planeswalker$/i, () => done(
    [{ kind: 'b192A-mastery', pickBind: 'foe192A' }, { kind: 'exile', bind: 'target0' }], [target('target creature or planeswalker')])],
  ['Anticausal Vestige', /^draw a card, then you may put a permanent card with mana value less than or equal to the number of lands you control from your hand onto the battlefield tapped$/i, () => one('b192A-vestige', { pickBind: 'vestige192A' })],
  ['Ardenn, Intrepid Archaeologist', /^you may attach any number of Auras and Equipment you control to target permanent or player$/i, () => done(
    [{ kind: 'b192A-ardenn', bind: 'target0', pickBind: 'gear192A' }], [target('target permanent or player')])],
  ['Deflecting Palm', /^The next time a source of your choice would deal damage to you this turn, prevent that damage\. If damage is prevented this way, (?:Deflecting Palm|SELF) deals that much damage to that source's controller$/i, () => one('b192A-palm', { pickBind: 'source192A' })],
  ['Well of Lost Dreams', /^you may pay \{X\}, where X is less than or equal to the amount of life you gained\. If you do, draw X cards$/i, () => one('b192A-well')],
  ['Breena, the Demagogue', /^if that opponent has more life than another of your opponents, that attacking player draws a card and you put two \+1\/\+1 counters on a creature you control$/i, () => one('b192A-breena', { pickBind: 'breena192A' })]
];

export function wholeB192A(text, compileFn, sourceName = '') {
  if (!sourceName) return null;
  const s = norm(text);
  for (const [name, re, build] of WHOLE) if (name === sourceName && re.test(s)) return build(compileFn, sourceName);
  return null;
}

// --- Triggers -------------------------------------------------------------------------------------------------------------------
export const WORDING_B192A = /^Whenever (?:a goaded creature attacks|a player attacks one of your opponents)$/i;
/** triggers.js generalMatch: undefined when the wording is not one of these. */
export function triggerMatchB192A(game, t, event, row) {
  if (!WORDING_B192A.test(t)) return undefined;
  if (/attacks one of your opponents/i.test(t)) {
    // batch 82 review: only Breena has the life check; Ellie, Brick Master and Combat Calligrapher keep the general match.
    if (!/if that opponent has more life than another of your opponents/i.test(String(row?.definition?.oracleText || ''))) return undefined;
    // Breena: one trigger per attacked opponent, and only if they have more life than another of your opponents.
    const mine = row?.player?.playerId, them = playerOf(game, event.defenderId);
    return event.type === 'attacked-player' && !!(event.directAttackers || []).length && !!them && them.playerId !== mine
      && living(game).some(p => p.playerId !== mine && p.playerId !== them.playerId && Number(p.life) < Number(them.life));
  }
  if (event.type !== 'attacks') return false;
  const hit = onField(game, event.sourceId);
  return !!hit && goadersOf(game, hit.card, ctrlOf(hit.card, hit.player)).size > 0;
}

/** preventDamage (effects.js): Deflecting Palm deals what it prevented to the source's controller. */
export function preventedB192A(game, shield, sourceId, used) {
  const x = shield.b192A;
  if (!x || used <= 0) return;
  const hit = sourceId ? locateCardInGame(game, sourceId) : null;
  const spell = (game.stack || []).find(s => s.card?.instanceId === sourceId);
  if (x.redOnly) { const card = spell?.card || hit?.card; if (!card || !(definitionFor(game, card)?.colors || []).includes('R')) return; }   // b200A
  if (x.drawB205B) drawnB205B(game, x.drawB205B, used);   // b205B: New Way Forward
  const who = playerOf(game, spell ? spell.controllerId : hit ? (hit.card.controllerId || hit.player.playerId) : null);
  if (!who || who.eliminated) return;
  const dealt = preventDamage(game, who.playerId, used, x.sourceId);
  if (!dealt || lifeFixed(game, who)) return;
  who.life = Math.max(0, Number(who.life || 0) - dealt);
  game.log?.unshift?.({ text: `${x.name || 'Deflecting Palm'} deals ${dealt} damage to ${who.displayName}.`, turn: game.turnNumber, at: new Date().toISOString() });
}

// --- Cast locks -----------------------------------------------------------------------------------------------------------------
/** Single Combat: no creature or planeswalker spells until the end of its caster's next turn (casting.js). */
export function castLockB192A(game, def) {
  if (!(game.castLocksB192A || []).length || !/\b(?:Creature|Planeswalker)\b/.test(head(def))) return null;
  const live = game.castLocksB192A.some(l => {
    const last = Number(playerOf(game, l.playerId)?.lastTurnB189A ?? -1);   // the caster's most recent turn (flow.js)
    const current = game.activePlayerId === l.playerId ? Number(game.turnNumber) : last;
    return !(current > l.since && Number(game.turnNumber) > current);
  });
  return live ? 'Single Combat stops creature and planeswalker spells.' : null;
}

// --- Helpers for permanents put onto the battlefield -------------------------------------------------------------------------
const PERMANENT = /\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/;
const isAura = d => /\bAura\b/.test(subLine(d));
/** Permanents this Aura card could be attached to if `pid` put it onto the battlefield (its Enchant line and protection). */
export function auraHosts(game, card, pid) {
  const def = definitionFor(game, card), who = playerOf(game, pid);
  return candidatesFor(game, { kind: 'choose-permanent', scope: `target ${enchantTarget(def)}` }, who, card).filter(r => {
    const h = onField(game, r.id);
    return h && !protectedFrom(game, h.card, { ...card, controllerId: pid, ...def });
  });
}
/** The host of every Aura among `cards`, chosen by the player who puts it onto the battlefield, before anything moves. */
export function askHosts(game, cards, pid, key, choose) {
  const hosts = {};
  for (const c of cards.filter(x => isAura(definitionFor(game, x)))) {
    const rows = auraHosts(game, c, pid);
    if (rows.length) hosts[c.instanceId] = rows.length === 1 ? rows[0].id : choose(`${key}:${c.instanceId}`, playerOf(game, pid), `Attach ${nameOf(game, c)} to what?`, rows, { private: false });
  }
  return hosts;
}
/** Put these cards onto the battlefield at once, each under `ctrlFor(card)`. An Aura with nothing to enchant stays where it is. */
export function enterAll(game, ids, ctrlFor, hosts, notes, events) {
  const moved = [];
  for (const id of ids) {
    const h = locateCardInGame(game, id); if (!h) continue;
    const d = definitionFor(game, h.card), n = d?.name || 'A card';
    if (isAura(d) && !onField(game, hosts?.[id])) { notes.push(`${n} has nothing to enchant and stays where it is.`); continue; }
    moveCard(game, id, 'battlefield', { controllerId: ctrlFor(h), ...events });
    if (isAura(d)) attach(game, id, hosts[id]);
    moved.push(id); notes.push(`${n} enters the battlefield.`);
  }
  return moved;
}
const surgeTypes = d => ['Artifact', 'Creature', 'Enchantment', 'Land', 'Planeswalker', 'Battle'].filter(t => isType(d, t));
/** The first card in this library that is a permanent card sharing a type with `types` (its index, or -1). */
const surgeFind = (game, lib, types) => lib.findIndex(c => { const d = definitionFor(game, c); return PERMANENT.test(head(d)) && types.some(t => isType(d, t)); });
const creatureTypesOf = d => (/\b(?:Creature|Kindred)\b/.test(head(d)) ? subLine(d).trim().split(/\s+/).filter(Boolean) : []);
const hasType = (d, t) => (d?.keywords || []).includes('Changeling') || creatureTypesOf(d).includes(t);

/** Can this Aura or Equipment be attached to that permanent or player? */
export function canAttach(game, card, dest) {
  const d = definitionFor(game, card), h = onField(game, dest), who = playerOf(game, dest);
  if (/\bEquipment\b/.test(subLine(d))) return !!h && isType(definitionFor(game, h.card), 'Creature') && !protectedFrom(game, h.card, { ...card, ...d });
  if (!isAura(d)) return false;
  const what = enchantTarget(d);
  if (who) return (/^player\b/.test(what) || (/^opponent\b/.test(what) && who.playerId !== (card.controllerId || null)));
  return !/^(?:player|opponent)\b/.test(what) && auraHosts(game, card, card.controllerId).some(r => r.id === dest);
}

// --- Questions asked as the effect resolves -------------------------------------------------------------------------------------
export function gatherB192A(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b192A-'))) {
    const source = top.name || top.sourceName || definitionFor(game, top.card || { definitionId: top.sourceDefinitionId })?.name || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, who, prompt, options, extra = {}) => ask(`b192A:${key}`, () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    switch (e.kind) {
      case 'b192A-tempt': {
        const picks = {};
        for (const p of apnap(game).filter(q => q.playerId !== you.playerId))
          picks[p.playerId] = choose(`tempt:${p.playerId}`, p, `${p.displayName}: ${e.title}?`, [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }], { private: false }) === 'yes';
        bindings[e.askBind] = picks;
        break;
      }
      case 'b192A-archfiend': {
        const who = playerOf(game, bindings.eventPlayer), rows = who ? creaturesOf(game, who.playerId) : [];
        if (rows.length > 2) bindings[e.pickBind] = [].concat(ask('b192A:archfiend', () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-many', source, title: source, prompt: `${who.displayName}: choose up to two creatures to keep. The rest are sacrificed.`, options: rows.map(opt), min: 0, max: 2 }))).slice(0, 2);
        else bindings[e.pickBind] = rows.map(c => c.instanceId);
        break;
      }
      case 'b192A-single-combat': {
        const keep = [];
        for (const p of apnap(game)) {
          const rows = controlled(game, p.playerId).filter(c => { const d = definitionFor(game, c); return isType(d, 'Creature') || isType(d, 'Planeswalker'); });
          if (!rows.length) continue;
          keep.push(rows.length === 1 ? rows[0].instanceId : choose(`champion:${p.playerId}`, p, `${p.displayName}: choose the creature or planeswalker to keep.`, rows.map(opt), { private: false }));
        }
        bindings[e.pickBind] = keep;
        break;
      }
      case 'b192A-gonti': {
        const them = playerOf(game, bindings[e.playerBind]), rows = (them?.deck?.remainingLibrary || []).slice(0, e.n);
        if (rows.length) bindings[e.pickBind] = rows.length === 1 ? rows[0].instanceId : choose('gonti', you, `Choose a card from the top of ${them.displayName}'s library to exile. You may cast it.`, rows.map(opt));
        break;
      }
      case 'b192A-eerie': {
        const rows = (you.deck?.graveyard || []).filter(c => PERMANENT.test(head(definitionFor(game, c))));
        let picks = rows.length ? [].concat(ask('b192A:eerie', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-many', source, title: source, prompt: 'Return any number of permanent cards with different names.', options: rows.map(opt), min: 0, max: rows.length }))) : [];
        const names = new Set();
        picks = picks.filter(id => { const c = rows.find(x => x.instanceId === id); if (!c) return false; const n = nameOf(game, c); if (names.has(n)) return false; names.add(n); return true; });
        bindings[e.pickBind] = { picks, hosts: askHosts(game, rows.filter(c => picks.includes(c.instanceId)), you.playerId, 'eerie-host', choose) };
        break;
      }
      case 'b192A-wave': {
        const X = Number(bindings.X || 0), top = (you.deck?.remainingLibrary || []).slice(0, X);
        const rows = top.filter(c => { const d = definitionFor(game, c); return PERMANENT.test(head(d)) && Number(d?.manaValue ?? d?.cmc ?? 0) <= X; });
        const picks = rows.length ? [].concat(ask('b192A:wave', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-many', private: true, source, title: source, prompt: `You reveal ${top.map(c => nameOf(game, c)).join(', ')}. Put any number of these onto the battlefield.`, options: rows.map(opt), min: 0, max: rows.length }))) : [];
        bindings[e.pickBind] = { picks, hosts: askHosts(game, rows.filter(c => picks.includes(c.instanceId)), you.playerId, 'wave-host', choose) };
        break;
      }
      case 'b192A-dirge': {
        const mv = c => Number(definitionFor(game, c)?.manaValue ?? definitionFor(game, c)?.cmc ?? 0);
        const rows = (you.deck?.graveyard || []).filter(c => isType(definitionFor(game, c), 'Creature') && mv(c) <= 4);
        const picks = rows.length ? [].concat(ask('b192A:dirge', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-many', source, title: source, prompt: 'Return up to two creature cards with total mana value 4 or less.', options: rows.map(c => ({ ...opt(c), sub: `Mana value ${mv(c)}` })), min: 0, max: Math.min(2, rows.length) }))) : [];
        let total = 0;
        bindings[e.pickBind] = picks.slice(0, 2).filter(id => { const c = rows.find(x => x.instanceId === id); if (!c || total + mv(c) > 4) return false; total += mv(c); return true; });
        break;
      }
      case 'b192A-bidding': {
        const picks = [];
        for (const p of apnap(game)) {
          const mine = (p.deck?.graveyard || []).flatMap(c => creatureTypesOf(definitionFor(game, c)));
          const count = t => mine.filter(x => x === t).length;
          const options = [...CREATURE_TYPES].sort((a, b) => count(b) - count(a) || a.localeCompare(b)).map(t => ({ id: t, label: t, sub: count(t) ? `${count(t)} in your graveyard` : '' }));
          picks.push(choose(`bidding:${p.playerId}`, p, `${p.displayName}: choose a creature type.`, options, { private: false, searchable: true }));
        }
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b192A-surge': {
        const h = onField(game, bindings[e.bind]); if (!h) break;
        const them = playerOf(game, ctrlOf(h.card, h.player)), types = surgeTypes(definitionFor(game, h.card)), lib = them?.deck?.remainingLibrary || [];
        const at = surgeFind(game, lib, types);
        // An Aura found this way: its controller chooses what it enchants (not the permanent about to be destroyed).
        if (at >= 0 && isAura(definitionFor(game, lib[at]))) {
          const rows = auraHosts(game, lib[at], them.playerId).filter(r => r.id !== h.card.instanceId);
          if (rows.length) bindings[e.pickBind] = rows.length === 1 ? rows[0].id : choose('surge-host', them, `Attach ${nameOf(game, lib[at])} to what?`, rows, { private: false });
        }
        break;
      }
      case 'b192A-akiri': {
        const rows = fieldOf(game).map(x => x.c).filter(c => { const host = onField(game, c.attachedTo); return /\bEquipment\b/.test(subLine(definitionFor(game, c))) && host && ctrlOf(host.card, host.player) === you.playerId && isType(definitionFor(game, host.card), 'Creature'); });
        if (rows.length) bindings[e.pickBind] = choose('akiri', you, 'Unattach which Equipment? (You may choose none.)', [...rows.map(c => ({ ...opt(c), sub: `On ${nameOf(game, onField(game, c.attachedTo).card)}` })), { id: 'none', label: 'None' }], { private: false });
        break;
      }
      case 'b192A-brudiclad': {
        // The new Myr isn't there yet: it is offered too.
        const rows = controlled(game, you.playerId).filter(c => c.token);
        bindings[e.pickBind] = choose('brudiclad', you, 'Choose a token for your other tokens to copy. (You may choose none.)', [...rows.map(opt), { id: 'new-myr', label: 'The new 2/1 Phyrexian Myr' }, { id: 'none', label: 'None' }], { private: false });
        break;
      }
      case 'b192A-spotlight': {
        const picks = {};
        for (const p of apnap(game).filter(q => q.playerId !== you.playerId))
          picks[p.playerId] = { fame: choose(`spot:${p.playerId}`, p, `${p.displayName}: fame or fortune?`, [{ id: 'fame', label: 'Fame (they take one of your creatures until end of turn)' }, { id: 'fortune', label: 'Fortune (they draw a card and create a Treasure)' }], { private: false }) === 'fame' };
        for (const [pid, v] of Object.entries(picks)) {
          const rows = v.fame ? creaturesOf(game, pid) : [];
          if (rows.length) v.creature = rows.length === 1 ? rows[0].instanceId : choose(`spot-take:${pid}`, you, `Gain control of which of ${playerOf(game, pid).displayName}'s creatures?`, rows.map(opt), { private: false });
        }
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b192A-wander-choose': {
        const picks = [];
        for (const p of apnap(game)) {
          const rows = creaturesOf(game, p.playerId);
          if (rows.length) picks.push(rows.length === 1 ? rows[0].instanceId : choose(`spare:${p.playerId}`, you, `Choose the creature ${p.displayName} keeps.`, rows.map(opt), { private: false }));
        }
        bindings[e.pickBind] = picks;
        break;
      }
      case 'b192A-mastery': {
        if (top.castMode !== 'alt-cost') break;
        const foes = apnap(game).filter(p => p.playerId !== you.playerId);
        bindings[e.pickBind] = foes.length === 1 ? foes[0].playerId : choose('mastery', you, 'Which opponent draws a card?', foes.map(p => ({ id: p.playerId, label: p.displayName })), { private: false });
        break;
      }
      case 'b192A-vestige': {
        const lands = controlled(game, you.playerId).filter(c => isType(definitionFor(game, c), 'Land')).length;
        const rows = [...(you.deck?.hand || []), ...(you.deck?.remainingLibrary || []).slice(0, 1)].filter(c => { const d = definitionFor(game, c); return PERMANENT.test(head(d)) && Number(d?.manaValue ?? d?.cmc ?? 0) <= lands; });
        if (!rows.length) break;
        const id = choose('vestige', you, 'Put a permanent card onto the battlefield tapped? (The card you are about to draw is included.)', [...rows.map(opt), { id: 'none', label: 'None' }]);
        const card = rows.find(c => c.instanceId === id);
        bindings[e.pickBind] = card ? { id, hosts: askHosts(game, [card], you.playerId, 'vestige-host', choose) } : null;
        break;
      }
      case 'b192A-ardenn': {
        const dest = bindings[e.bind], isPlayer = !!playerOf(game, dest), h = onField(game, dest);
        const rows = controlled(game, you.playerId).filter(c => c.instanceId !== dest && c.attachedTo !== dest && canAttach(game, c, dest));
        if ((!isPlayer && !h) || !rows.length) break;
        bindings[e.pickBind] = [].concat(ask('b192A:ardenn', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-many', source, title: source, prompt: 'Attach any number of these.', options: rows.map(opt), min: 0, max: rows.length })));
        break;
      }
      case 'b192A-palm': {
        const rows = fieldOf(game).map(x => x.c);
        for (const x of game.stack || []) if (x.kind === 'spell' && x.card && x !== top && x.id !== top.id) rows.push(x.card);
        if (rows.length) bindings[e.pickBind] = choose('palm', you, 'Choose a source.', rows.map(opt), { private: false });
        break;
      }
      case 'b192A-breena': {
        const rows = creaturesOf(game, you.playerId);
        if (rows.length) bindings[e.pickBind] = rows.length === 1 ? rows[0].instanceId : choose('breena', you, 'Put two +1/+1 counters on which creature?', rows.map(opt), { private: false });
        break;
      }
      default: break;
    }
  }
}

// --- Effects ----------------------------------------------------------------------------------------------------------------------
export function applyB192A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId), events = { onEvent: emit };
  const sacrifice = c => { const n = nameOf(game, c); moveCard(game, c.instanceId, 'graveyard', { moveReason: 'sacrifice', ...events }); notes.push(`${n} is sacrificed.`); };
  switch (effect.kind) {
    case 'b192A-odric': {
      const mine = creaturesOf(game, controllerId);
      // Which keywords the creatures have is read before any is granted (one effect).
      const has = ODRIC.filter(k => mine.some(c => cardHasKeyword(c, definitionFor(game, c), k, game)));
      if (has.length) run(has.map(keyword => ({ kind: 'grant-keyword-each', scope: 'you', filter: 'creature', keyword, expires: 'cleanup' })));
      else notes.push('No creature you control has any of those keywords.');
      return;
    }
    case 'b192A-wildspeaker': {
      const n = Math.max(0, ...creaturesOf(game, controllerId).filter(c => { const d = definitionFor(game, c); return !/\bHuman\b/.test(subLine(d)) && !(d?.keywords || []).includes('Changeling'); }).map(c => effectivePower(c, definitionFor(game, c), game)), 0);
      if (n > 0) run([{ kind: 'draw', scope: 'you', amount: n }]); else notes.push('No cards are drawn.');
      return;
    }
    case 'b192A-goad-ping': {
      const hit = bindings.eventCard && locateCardInGame(game, bindings.eventCard);
      const them = playerOf(game, hit?.zone === 'battlefield' ? ctrlOf(hit.card, hit.player) : bindings.eventPlayer);
      if (!hit || !them) return;
      const dealt = preventDamage(game, them.playerId, 1, hit.card.instanceId);
      if (!dealt || lifeFixed(game, them)) { notes.push('No damage is dealt.'); return; }
      them.life = Math.max(0, Number(them.life || 0) - dealt);
      emit({ type: 'damage-player', playerId: them.playerId, amount: dealt, sourceId: hit.card.instanceId, controllerId: them.playerId, combat: false });
      notes.push(`${nameOf(game, hit.card)} deals ${dealt} damage to ${them.displayName}.`);
      return;
    }
    case 'b192A-past': {
      let n = 0;
      for (const c of me?.deck?.graveyard || []) {
        const d = definitionFor(game, c);
        if (!/\b(?:Instant|Sorcery)\b/.test(head(d))) continue;
        c.grantedFlashback = { turn: game.turnNumber, playerId: controllerId }; n++;
      }
      notes.push(n ? `${n} instant and sorcery card${n === 1 ? ' gains' : 's gain'} flashback until end of turn.` : 'No instant or sorcery card is in your graveyard.');
      return;
    }
    case 'b192A-mirror': {
      const src = onField(game, bindings.sourceId), t = onField(game, bindings[effect.bind]);
      if (!src || !t || t.card.instanceId === src.card.instanceId) { notes.push('Nothing is copied.'); return; }
      const base = copyableDef(game, t.card);
      if (!base) { notes.push('Nothing is copied.'); return; }
      const card = src.card, before = nameOf(game, card);
      if (card.copyDef && card.copyUntilTurn === undefined) card.b181BPriorCopy = card.copyDef;   // a permanent copy comes back at cleanup
      card.copyDef = { ...base, definitionId: card.definitionId, keywords: [...(base.keywords || [])] };
      card.copyUntilTurn = game.turnNumber;
      notes.push(`${before} becomes a copy of ${base.name} until end of turn.`);
      return;
    }
    case 'b192A-coppercoats': {
      const ids = [].concat(bindings[effect.bind] || []);
      const n = ids.reduce((sum, id) => sum + (playerOf(game, id) && !playerOf(game, id).eliminated ? creaturesOf(game, id).length : 0), 0);
      if (n > 0) run([{ ...effect.token, amount: n }]); else notes.push('No tokens are created.');
      return;
    }
    case 'b192A-perdition': {
      const src = onField(game, bindings.sourceId), them = playerOf(game, bindings[effect.playerBind]);
      if (!src || !them || them.eliminated) { notes.push('Nothing is exchanged.'); return; }
      const life = Number(them.life || 0), tough = effectiveToughness(src.card, definitionFor(game, src.card), game);
      if (life === tough) { notes.push('The two numbers are already equal.'); return; }
      run([{ kind: 'life', scope: 'you', amount: Math.abs(tough - life), deltaSign: tough > life ? 1 : -1, bind: effect.playerBind }]);
      if (Number(them.life || 0) === life) { notes.push("The life total can't change, so nothing is exchanged."); return; }
      // Its base toughness becomes the old life total; counters and pumps still apply on top.
      src.card.temporaryEffects = [...(src.card.temporaryEffects || []), { kind: 'animate', power: null, toughness: life, addTypes: [], subtypes: [], keywords: [], colors: null, expires: null }];
      notes.push(`${them.displayName}'s life total and toughness ${tough} are exchanged: base toughness ${life}.`);
      return;
    }
    case 'b192A-tempt': {
      const yes = apnap(game).filter(p => bindings[effect.askBind]?.[p.playerId]);
      run(effect.gift);
      for (const p of yes) run(effect.gift, p.playerId);
      for (let i = 0; i < yes.length; i++) run(effect.gift);
      return;
    }
    case 'b192A-archfiend': {
      const who = playerOf(game, bindings.eventPlayer);
      if (!who) return;
      const keep = [].concat(bindings[effect.pickBind] || []);
      for (const c of creaturesOf(game, who.playerId).filter(x => !keep.includes(x.instanceId))) sacrifice(c);
      return;
    }
    case 'b192A-single-combat': {
      const keep = [].concat(bindings[effect.pickBind] || []);
      // Everything not chosen is sacrificed at the same time.
      const out = fieldOf(game).filter(({ c }) => { const d = definitionFor(game, c); return !c.phasedOut && (isType(d, 'Creature') || isType(d, 'Planeswalker')) && !keep.includes(c.instanceId); }).map(x => x.c);
      for (const c of out) sacrifice(c);
      game.castLocksB192A = [...(game.castLocksB192A || []), { playerId: controllerId, since: Number(game.turnNumber || 0) }];
      notes.push("Players can't cast creature or planeswalker spells until the end of your next turn.");
      return;
    }
    case 'b192A-convokers-connive': {
      for (const id of bindings.convokedB181B || []) {
        const hit = locateCardInGame(game, id); if (!hit) continue;
        const who = onField(game, id) ? ctrlOf(hit.card, hit.player) : controllerId;
        // ops.js runConnive draws, asks the discard and gives the counter, one creature at a time.
        (game.pendingConnives = game.pendingConnives || []).push({ playerId: who, creatureId: id, controllerId: who, amount: 1, drawFirst: true });
        notes.push(`${nameOf(game, hit.card)} connives.`);
      }
      return;
    }
    case 'b192A-insight': {
      const hit = onField(game, bindings[effect.bind]);
      if (!hit) { notes.push('No creature to watch.'); return; }
      const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId)?.card : null;
      const id = hit.card.instanceId;
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId,
        when: { event: 'combat-damage-player', afterTurn: Number(game.turnNumber || 0) - 1, b128C: { ev: 'combat-damage-player', repeat: true, self: true, selfId: id, pw: true, anyController: true, untilTurn: Number(game.turnNumber || 0) } },
        effects: [{ kind: 'draw', scope: 'you', amount: { kind: 'binding', bind: 'eventAmount' } }], sourceId: bindings.sourceId, sourceDefinitionId: src?.definitionId, sourceName: "Hunter's Insight" }];
      notes.push(`Hunter's Insight watches ${nameOf(game, hit.card)} until end of turn.`);
      return;
    }
    case 'b192A-double-permanent': {
      const hit = onField(game, bindings[effect.bind]); if (!hit) return;
      const kinds = Object.entries(hit.card.counters || {}).filter(([, v]) => Number(v) > 0);
      for (const [k, v] of kinds) run([{ kind: 'counter', bind: effect.bind, counter: k, amount: Number(v) }]);
      if (!kinds.length) notes.push('There are no counters to double.');
      return;
    }
    case 'b192A-double-player': {
      if (!me) return;
      let n = 0;
      if (Number(me.poison || 0) > 0) { me.poison = Number(me.poison) + poisonGainB215C(game, me, Number(me.poison)); n++; }   /* b215C: Melira */
      // player.counters also holds the turn's tallies (cards drawn, lands played …): only the real counter kinds are doubled.
      for (const k of ['energy', 'experience', 'rad', 'ticket', 'poison']) { const v = Number(me.counters?.[k] || 0); if (v > 0) { me.counters[k] = v * 2; n++; } }
      notes.push(n ? 'Each kind of counter you have is doubled.' : 'You have no counters.');
      return;
    }
    case 'b192A-gonti': {
      const them = playerOf(game, bindings[effect.playerBind]), lib = them?.deck?.remainingLibrary;
      if (!lib?.length) { notes.push('The library is empty.'); return; }
      const top = lib.slice(0, effect.n), chosen = top.find(c => c.instanceId === bindings[effect.pickBind]) || top[0];
      const rest = top.filter(c => c !== chosen);
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      for (const c of rest) lib.splice(lib.indexOf(c), 1);
      lib.push(...rest);
      moveCard(game, chosen.instanceId, 'exile', events);
      bindings.lastMoved = chosen.instanceId;
      run([{ kind: 'b114-permit', until: 'forever', castOnly: true, free: false, anyMana: true, one: true }]);
      return;
    }
    case 'b192A-eerie': {
      const picked = bindings[effect.pickBind] || { picks: [] };
      enterAll(game, picked.picks, () => controllerId, picked.hosts, notes, events);
      return;
    }
    case 'b192A-wave': {
      const picked = bindings[effect.pickBind] || { picks: [] };
      const revealed = (me?.deck?.remainingLibrary || []).slice(0, Number(bindings.X || 0)).map(c => c.instanceId);
      const moved = enterAll(game, picked.picks.filter(id => revealed.includes(id)), () => controllerId, picked.hosts, notes, events);
      const rest = revealed.filter(id => !moved.includes(id));
      for (const id of rest) moveCard(game, id, 'graveyard', events);
      if (rest.length) notes.push(`${rest.length} revealed card${rest.length === 1 ? ' goes' : 's go'} to the graveyard.`);
      return;
    }
    case 'b192A-dirge': {
      enterAll(game, [].concat(bindings[effect.pickBind] || []).filter(id => locateCardInGame(game, id)?.zone === 'graveyard'), () => controllerId, {}, notes, events);
      return;
    }
    case 'b192A-bidding': {
      const types = [].concat(bindings[effect.pickBind] || []);
      const ids = living(game).flatMap(p => (p.deck?.graveyard || []).filter(c => { const d = definitionFor(game, c); return isType(d, 'Creature') && types.some(t => hasType(d, t)); }).map(c => ({ id: c.instanceId, owner: p.playerId })));
      for (const x of ids) enterAll(game, [x.id], () => x.owner, {}, notes, events);
      if (!ids.length) notes.push('No creature card of a chosen type is in a graveyard.');
      return;
    }
    case 'b192A-surge': {
      const h = onField(game, bindings[effect.bind]); if (!h) return;
      const them = playerOf(game, ctrlOf(h.card, h.player)), types = surgeTypes(definitionFor(game, h.card));
      run([{ kind: 'destroy', bind: effect.bind }]);
      const lib = them?.deck?.remainingLibrary || [], at = surgeFind(game, lib, types);
      const revealed = at < 0 ? [...lib] : lib.slice(0, at + 1), found = at < 0 ? null : lib[at];
      let moved = [];
      if (found) moved = enterAll(game, [found.instanceId], () => them.playerId, { [found.instanceId]: bindings[effect.pickBind] }, notes, events);
      const rest = revealed.filter(c => !moved.includes(c.instanceId));
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      for (const c of rest) { const i = lib.indexOf(c); if (i >= 0) lib.splice(i, 1); }
      lib.push(...rest);
      notes.push(`${them.displayName} reveals ${revealed.length} card${revealed.length === 1 ? '' : 's'} and puts the rest on the bottom.`);
      return;
    }
    case 'b192A-akiri': {
      const gear = onField(game, bindings[effect.pickBind]), host = gear && onField(game, gear.card.attachedTo);
      if (!gear || !host) { notes.push('Nothing is unattached.'); return; }
      attach(game, gear.card.instanceId, null);
      bindings.__akiri192A = host.card.instanceId;
      notes.push(`${nameOf(game, gear.card)} is unattached.`);
      run([{ kind: 'tap', bind: '__akiri192A' }, { kind: 'grant-keyword', bind: '__akiri192A', keyword: 'indestructible', enabled: true, expires: 'cleanup' }]);
      return;
    }
    case 'b192A-brudiclad': {
      const pick = bindings[effect.pickBind];
      if (!pick || pick === 'none') return;
      const tokens = controlled(game, controllerId).filter(c => c.token);
      const model = pick === 'new-myr' ? tokens.filter(c => nameOf(game, c) === 'Myr').pop() : tokens.find(c => c.instanceId === pick);
      if (!model) return;
      const base = copyableDef(game, model);
      for (const c of tokens) {
        if (c === model) continue;
        c.copyDef = { ...base, definitionId: c.definitionId, keywords: [...(base.keywords || [])] };
        delete c.copyUntilTurn; delete c.b181BPriorCopy;   // it stays a copy
      }
      notes.push(`Your other tokens become copies of ${base.name}.`);
      return;
    }
    case 'b192A-spotlight': {
      let fortunes = 0;
      const taken = [];
      for (const v of Object.values(bindings[effect.pickBind] || {})) { if (!v.fame) fortunes++; else if (v.creature) taken.push(v.creature); }
      for (const id of taken) if (onField(game, id)) { bindings[effect.stealBind] = id; run(effect.steal); }
      for (let i = 0; i < fortunes; i++) run(effect.fortune);
      return;
    }
    case 'b192A-wander': {
      const h = onField(game, bindings[effect.bind]); if (!h) return;
      const owner = h.card.ownerId || h.player.playerId, id = h.card.instanceId, n = nameOf(game, h.card), token = !!h.card.token;
      moveCard(game, id, 'exile', events);
      notes.push(`${n} is exiled.`);
      if (token) return;
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: owner,   // whose: 'owner' = that player's end step
        when: { event: 'end-step', whose: 'owner', afterTurn: Number(game.turnNumber || 0) - 1 },
        effects: [{ kind: 'b192A-return', cardId: id }], sourceId: bindings.sourceId, sourceDefinitionId: locateCardInGame(game, bindings.sourceId)?.card?.definitionId, sourceName: 'The Eternal Wanderer' }];
      return;
    }
    case 'b192A-return': {
      const h = locateCardInGame(game, effect.cardId);
      if (h?.zone !== 'exile') { notes.push('The card is no longer in exile.'); return; }
      const moved = enterAll(game, [effect.cardId], () => h.card.ownerId || h.player.playerId, {}, notes, events);
      if (effect.counter && moved.length) { bindings.__b192Aback = effect.cardId; run([{ kind: 'counter', bind: '__b192Aback', counter: effect.counter, amount: 1 }]); }
      return;
    }
    case 'b192A-wander-choose': {
      const keep = [].concat(bindings[effect.pickBind] || []);
      for (const c of fieldOf(game).filter(({ c }) => !c.phasedOut && isType(definitionFor(game, c), 'Creature') && !keep.includes(c.instanceId)).map(x => x.c)) sacrifice(c);
      return;
    }
    case 'b192A-emblem-return': {
      const h = bindings.eventCard && locateCardInGame(game, bindings.eventCard);
      if (h?.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard.'); return; }
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId,
        when: { event: 'end-step', afterTurn: Number(game.turnNumber || 0) - 1 },
        effects: [{ kind: 'b192A-gy-return', cardId: bindings.eventCard, seen: h.card.gySeen ?? null }], sourceId: bindings.sourceId, sourceName: 'Daretti emblem' }];
      notes.push(`${nameOf(game, h.card)} will return at the next end step.`);
      return;
    }
    case 'b192A-gy-return': {
      const h = locateCardInGame(game, effect.cardId);
      // Only the card as it went to the graveyard (a card that left and came back is a new object).
      if (h?.zone !== 'graveyard' || (h.card.gySeen ?? null) !== effect.seen) { notes.push('The card is no longer there.'); return; }
      enterAll(game, [effect.cardId], () => controllerId, {}, notes, events);
      return;
    }
    case 'b192A-gust': {
      const h = onField(game, bindings[effect.bind]); if (!h) return;
      const id = h.card.instanceId, n = nameOf(game, h.card), token = !!h.card.token;
      moveCard(game, id, 'exile', events);
      notes.push(`${n} is exiled.`);
      if (token) return;
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId,
        when: { event: 'end-step', afterTurn: Number(game.turnNumber || 0) - 1 },
        effects: [{ kind: 'b192A-return', cardId: id, counter: '+1/+1' }], sourceId: bindings.sourceId, sourceName: 'Parting Gust' }];
      return;
    }
    case 'b192A-next-creature': {
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId,
        when: { event: 'spell-cast', afterTurn: Number(game.turnNumber || 0) - 1, b128C: { ev: 'spell-cast', mine: true, types: ['creature'], untilTurn: Number(game.turnNumber || 0) } },   // gone when the turn ends
        effects: [{ kind: 'b192A-extra-counter' }], sourceId: bindings.sourceId, sourceName: 'Summon: Fenrir' }];
      return;
    }
    case 'b192A-extra-counter': {
      const spell = (game.stack || []).find(s => s.card?.instanceId === bindings.eventCard);
      if (!spell) { notes.push('The spell is no longer on the stack.'); return; }
      spell.card.entryCountersB185A = Number(spell.card.entryCountersB185A || 0) + 1;   // ops.js gives it as the creature enters
      notes.push(`${nameOf(game, spell.card)} will enter with an additional +1/+1 counter.`);
      return;
    }
    case 'b192A-immortal': {
      const dead = bindings.eventCard && locateCardInGame(game, bindings.eventCard);
      if (dead?.zone !== 'graveyard' || dead.card.token) { notes.push('The creature card is no longer in the graveyard.'); return; }
      enterAll(game, [bindings.eventCard], h => h.card.ownerId || h.player.playerId, {}, notes, events);
      const back = onField(game, bindings.eventCard);
      if (!back) return;
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId,
        when: { event: 'end-step', afterTurn: Number(game.turnNumber || 0) - 1 },
        effects: [{ kind: 'b192A-immortal-back', auraId: bindings.sourceId, hostId: bindings.eventCard, seen: back.card.enteredStamp ?? back.card.enteredTurn ?? null }], sourceId: bindings.sourceId, sourceName: 'Gift of Immortality' }];
      return;
    }
    case 'b192A-immortal-back': {
      const aura = locateCardInGame(game, effect.auraId), host = onField(game, effect.hostId);
      if (aura?.zone !== 'graveyard') { notes.push('Gift of Immortality is no longer in the graveyard.'); return; }
      if (!host || (host.card.enteredStamp ?? host.card.enteredTurn ?? null) !== effect.seen || !isType(definitionFor(game, host.card), 'Creature')) { notes.push('The creature is gone, so it stays in the graveyard.'); return; }
      enterAll(game, [effect.auraId], h => h.card.ownerId || h.player.playerId, { [effect.auraId]: effect.hostId }, notes, events);
      return;
    }
    case 'b192A-ugin': {
      const card = me?.deck?.remainingLibrary?.[0];
      let cardId = null, stamp = null;
      if (card) { cardId = card.instanceId; moveCard(game, cardId, 'exile', events); notes.push('The top card of your library is exiled face down.'); }
      const before = new Set(controlled(game, controllerId).map(c => c.instanceId));
      run([effect.token]);
      const token = controlled(game, controllerId).find(c => !before.has(c.instanceId));
      if (!token || !cardId) return;
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId,
        when: { event: 'leaves-battlefield', b128C: { ev: 'b192A-left', cardId: token.instanceId, untilTurn: Infinity } },
        effects: [{ kind: 'b192A-ugin-take', cardId }], sourceId: bindings.sourceId, sourceName: 'Ugin, the Ineffable' }];
      return;
    }
    case 'b192A-ugin-take': {
      if (locateCardInGame(game, effect.cardId)?.zone !== 'exile') { notes.push('The card is no longer in exile.'); return; }
      moveCard(game, effect.cardId, 'hand', events);
      notes.push('The exiled card goes to your hand.');
      return;
    }
    case 'b192A-mastery': {
      const who = bindings[effect.pickBind];
      if (who) run([{ kind: 'draw', scope: 'you', amount: 1 }], who);
      return;
    }
    case 'b192A-vestige': {
      run([{ kind: 'draw', scope: 'you', amount: 1 }]);
      const picked = bindings[effect.pickBind];
      if (picked && locateCardInGame(game, picked.id)?.zone === 'hand') {
        const moved = enterAll(game, [picked.id], () => controllerId, picked.hosts, notes, events);
        const h = moved.length && onField(game, picked.id);
        if (h) h.card.tapped = true;
      }
      return;
    }
    case 'b192A-ardenn': {
      const dest = bindings[effect.bind];
      for (const id of [].concat(bindings[effect.pickBind] || [])) {
        const a = onField(game, id);
        if (!a || !canAttach(game, a.card, dest)) continue;
        attach(game, id, dest); notes.push(`${nameOf(game, a.card)} is attached.`);
      }
      return;
    }
    case 'b192A-palm': {
      const id = bindings[effect.pickBind];
      if (!id) { notes.push('There is no source to choose.'); return; }
      game.damagePrevention = game.damagePrevention || [];
      const to = effect.targetBind ? bindings[effect.targetBind] : controllerId;   // b200A: Honorable Passage protects any target
      if (!to) return;
      game.damagePrevention.push({ targetId: to, sourceId: id, amount: 99999, oneShot: true, expires: 'cleanup', b192A: { sourceId: bindings.sourceId, redOnly: !!effect.redOnly, name: effect.name || null, ...(effect.drawB205B ? { drawB205B: controllerId } : {}) } });
      notes.push(effect.targetBind ? 'The next damage that source would deal to the target this turn is prevented.' : 'The next damage that source would deal to you this turn is prevented.');
      return;
    }
    case 'b192A-well': {
      const n = Number(bindings.b192Apaid || 0);   // paid in ops.js
      if (n > 0) run([{ kind: 'draw', scope: 'you', amount: n }]);
      return;
    }
    case 'b192A-breena': {
      // Intervening "if": checked again as it resolves.
      const them = playerOf(game, bindings.defendingPlayer || bindings.eventPlayer);
      if (!them || !living(game).some(p => p.playerId !== controllerId && p.playerId !== them.playerId && Number(p.life) < Number(them.life))) { notes.push('That opponent no longer has more life than another.'); return; }
      const attacker = bindings.attackingPlayer192A;
      if (attacker) run([{ kind: 'draw', scope: 'you', amount: 1 }], attacker);
      const id = bindings[effect.pickBind];
      if (onField(game, id)) run([{ kind: 'counter', bind: effect.pickBind, counter: '+1/+1', amount: 2 }]);
      return;
    }
    default:
  }
}
