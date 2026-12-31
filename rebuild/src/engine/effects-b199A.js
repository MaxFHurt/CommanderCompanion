// Card rules batch 89 (agent A): popular cards still by hand (fifth pass). All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability
// resolves are asked by gatherB199A (hooked in ops.js, before the effects run).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { goadersOf } from './rules.js';
import { candidatesFor } from '../game/requirements.js';
import { enchantTarget, attach } from '../game/attachments.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\u2019/g, "'").replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
/** Living players in turn order, starting with `me`. */
const seats = (game, me) => { const all = game.players || [], at = Math.max(0, all.findIndex(p => p.playerId === me)); return [...all.slice(at), ...all.slice(0, at)].filter(p => !p.eliminated); };
const headOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const isPermanentCard = d => !/\b(?:Instant|Sorcery)\b/.test(headOf(d));
const subtypesOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[1] || '';
const hasSubtype = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(subtypesOf(d)) || /\bChangeling\b/.test(String(d?.oracleText || ''));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const def = (game, c) => definitionFor(game, c);
const nameOf = (game, c) => def(game, c)?.name || 'a card';
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const controllerOf = h => h.card.controllerId || h.player?.playerId;
const fieldOf = p => (p?.deck?.battlefield || []).filter(c => !c.phasedOut);
const lib = p => p?.deck?.remainingLibrary || [];
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const COLORS = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const COUNT = { one: 1, two: 2, three: 3, four: 4, five: 5 };
const PERMANENT_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Land', 'Planeswalker'];
const counterKinds = card => Object.entries(card?.counters || {}).filter(([, n]) => Number(n) > 0).map(([k]) => k);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB199A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase();
  const full = String(sourceName || ''), short = full.split(',')[0].trim();
  const c = t => compileFn(t, { sourceName });
  const one = (kind, extra = {}, reqs = []) => done([{ kind, ...extra }], reqs);
  /** The single target requirement of "Destroy <what>." with our own bind, or null. */
  const target = (what, bind) => {
    const r = c(`Destroy ${what}.`), q = r?.requirements?.[0];
    return ok(r) && r.requirements.length === 1 && q.kind === 'target' ? { ...q, bind } : null;
  };
  const multi = (bind, scope, min, max, label) => ({ kind: 'multi-target', bind, scope, min, max, label });
  const isName = n => n === full.toLowerCase() || n === short.toLowerCase() || n === 'this creature';
  let m;

  // ---- damage redirects (the shields of effects-b179B.js) ----
  if ((m = s.match(/^the next (\d+) damage that would be dealt to (.+?) this turn is dealt to target creature you control instead$/i)) && isName(m[2].toLowerCase())) {
    const q = target('target creature you control', 'targetDestB199A');
    return q ? done([{ kind: 'b179B-redirect', bind: 'sourceId', amount: Number(m[1]), to: { bind: q.bind } }], [q]) : null;
  }
  if ((m = s.match(/^the next (\d+) damage that would be dealt to target creature you control this turn is dealt to another target creature instead$/i))) {
    const a = target('target creature you control', 'targetB199A'), b = target('target creature', 'targetDestB199A');
    return a && b ? done([{ kind: 'b179B-redirect', bind: a.bind, amount: Number(m[1]), to: { bind: b.bind } }], [a, { ...b, excludeBind: a.bind, label: 'Another target creature (the damage goes there)' }]) : null;
  }
  if (l === 'all damage that would be dealt to target creature this turn is dealt to you instead') {
    const q = target('target creature', 'targetB199A');
    return q ? done([{ kind: 'b179B-redirect', bind: q.bind, amount: 99999, to: 'controller' }], [q]) : null;
  }
  // Divert
  if (l === "change the target of target spell with a single target unless that spell's controller pays {2}") {
    const r = c('Change the target of target spell with a single target.');
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'retarget-stack') return null;
    return done([{ kind: 'b199A-spell-controller', bind: e.stackBind }, { kind: 'unless-pays', cost: '{2}', xFromPower: false, payerBind: 'b199Apayer', skip: 1 }, e], r.requirements);
  }
  // Nectar Faerie: "Target Faerie or Elf gains lifelink until end of turn."
  if ((m = s.match(/^Target ([A-Z][a-z]+) or ([A-Z][a-z]+) gains (flying|lifelink|deathtouch|trample|haste|vigilance|first strike) until end of turn$/))) {
    const r = c(`Target ${m[1]} gains ${m[3]} until end of turn.`);
    const q = r?.requirements?.[0];
    if (!ok(r) || r.requirements.length !== 1 || q.kind !== 'target') return null;
    return done(r.effects, [{ ...q, scope: `target ${m[1]} or ${m[2]} creature`, label: `target ${m[1]} or ${m[2]}` }]);
  }
  // Wondrous Revival (a creature type the shared reader does not know)
  if ((m = l.match(/^return up to (one|two|three|four) target hero creature cards from your graveyard to the battlefield$/))) {
    return done([{ kind: 'graveyard-to-battlefield-many', bind: 'graveMultiB199A', tapped: false }], [{ kind: 'graveyard-multi', bind: 'graveMultiB199A', filter: 'Hero creature', max: COUNT[m[1]], min: 0, label: `up to ${m[1]} Hero creature cards in your graveyard` }]);
  }
  // Iname, Life Aspect
  if (l === 'you may exile it. if you do, return any number of target spirit cards from your graveyard to your hand') {
    const r = c('You may exile it. If you do, draw a card.');
    const i = (r?.effects || []).findIndex(e => e.kind === 'draw');
    if (!ok(r) || i !== r.effects.length - 1) return null;
    const effects = r.effects.slice(0, i).concat({ kind: 'graveyard-to-hand-many', bind: 'graveMultiB199A' });
    return done(effects, [...r.requirements, { kind: 'graveyard-multi', bind: 'graveMultiB199A', filter: 'Spirit', max: 99, min: 0, label: 'any number of Spirit cards in your graveyard' }]);
  }
  // Split the Party
  if (l === "choose target player. return half the creatures they control to their owner's hand, rounded up") {
    const r = c('Target player draws a card.'), q = r?.requirements?.[0];
    if (!ok(r) || r.requirements.length !== 1 || q.kind !== 'target' && q.kind !== 'player') return null;
    return done([{ kind: 'b199A-split', playerBind: q.bind }], [q]);
  }
  // Cabal Conditioning
  if (l === 'any number of target players each discard a number of cards equal to the greatest mana value among permanents you control')
    return one('b199A-cabal', { bind: 'multiB199A' }, [multi('multiB199A', 'target player', 0, 99, 'Choose any number of players')]);
  // Revival Experiment
  if (l === 'for each permanent type, return up to one card of that type from your graveyard to the battlefield. you lose 3 life for each card returned this way. exile revival experiment' && short === 'Revival Experiment')
    return done([{ kind: 'b199A-revival', lifeEach: 3 }, { kind: 'exile-self' }]);
  // Evil's Thrall
  if ((m = s.match(/^(Gain control of target creature until end of turn)\. If you control a Villain with greater mana value than that creature, gain control of that creature until the end of your next turn instead\. (Untap that creature\. It gains haste until end of turn)$/i))) {
    const r = c(`${m[1]}. ${m[2]}.`);
    const e = r?.effects?.[0];
    if (!ok(r) || e.kind !== 'gain-control' || !e.untilEndOfTurn) return null;
    return done([e, { kind: 'b199A-villain-longer', bind: e.bind }, ...r.effects.slice(1)], r.requirements);
  }
  // Inspire Awe
  if (l === 'prevent all combat damage that would be dealt this turn except combat damage that would be dealt by enchanted creatures and enchantment creatures. scry 2') {
    const r = c('Scry 2.');
    return ok(r) ? done([{ kind: 'b199A-awe' }, ...r.effects], r.requirements) : null;
  }
  // Serene Sunset
  if (l === 'prevent all combat damage x target creatures would deal this turn')
    return one('b199A-fog-many', { bind: 'multiB199A' }, [multi('multiB199A', 'target creature', 'X', 'X', 'Choose X creatures')]);
  // Prismatic Boon
  if (l === 'choose a color. x target creatures gain protection from the chosen color until end of turn') {
    const r = c('Choose a color. Target creature gains protection from the chosen color until end of turn.');
    const e = r?.effects?.[0], pick = r?.requirements?.find(q => q.kind === 'b110-pick-color');
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'b110-grant-protection-choice' || !pick || r.requirements.length !== 2) return null;
    return done([{ kind: 'b199A-protect-many', bind: 'multiB199A', colorBind: e.colorBind }], [multi('multiB199A', 'target creature', 'X', 'X', 'Choose X creatures'), pick]);
  }
  // Vitality Hunter (when it becomes monstrous)
  if (l === 'put a lifelink counter on each of up to x target creatures')
    return one('b199A-counter-many', { bind: 'multiB199A', counter: 'lifelink' }, [multi('multiB199A', 'target creature', 0, 'X', 'Choose up to X creatures')]);
  // Kaboom!
  if (l === "choose any number of target players or planeswalkers. for each of them, reveal cards from the top of your library until you reveal a nonland card, kaboom! deals damage equal to that card's mana value to that player or planeswalker, then you put the revealed cards on the bottom of your library in any order")
    return one('b199A-kaboom', { bind: 'multiB199A' }, [multi('multiB199A', 'target player or planeswalker', 0, 99, 'Choose any number of players or planeswalkers')]);
  // Render Inert, Mabel
  if ((m = l.match(/^remove up to (three|five) counters from (another )?target (permanent|creature or planeswalker)(\. draw a card)?$/))) {
    const q = target(`${m[2] || ''}target ${m[3]}`, 'targetB199A');
    if (!q) return null;
    return done([{ kind: 'b199A-strip-counters', bind: q.bind, max: COUNT[m[1]] }, ...(m[4] ? [{ kind: 'draw', scope: 'you', amount: 1 }] : [])], [q]);
  }
  // Dramatist's Puppet
  if (l === 'for each kind of counter on target permanent, put another counter of that kind on it or remove one from it') {
    const q = target('target permanent', 'targetB199A');
    return q ? done([{ kind: 'b199A-puppet', bind: q.bind }], [q]) : null;
  }
  // Bribe Taker
  if (l === 'for each kind of counter on permanents you control, you may put your choice of a +1/+1 counter or a counter of that kind on this creature' || l === 'for each kind of counter on permanents you control, put your choice of a +1/+1 counter or a counter of that kind on this creature')
    return one('b199A-bribe');
  // Dathon
  if (/^choose a counter on target enchantment you control\. put another counter of that kind on it(\. activate only as a sorcery)?$/.test(l)) {
    const q = target('target enchantment you control', 'targetB199A');
    return q ? done([{ kind: 'b199A-another-counter', bind: q.bind }], [q]) : null;
  }
  // Phyrexian Purge: the life is part of the cost (paid in ops.js as it is cast)
  if (l === 'this spell costs 3 life more to cast for each target. destroy any number of target creatures') {
    const r = c('Destroy any number of target creatures.');
    return ok(r) ? done(r.effects, r.requirements) : null;
  }
  // Kaervek's Torch: the tax on spells that target it is charged in ops.js
  if ((m = s.match(/^As long as (.+?) is on the stack, spells that target it cost \{2\} more to cast\. (.+)$/i)) && isName(m[1].toLowerCase())) {
    const r = c(`${m[2]}.`);
    return ok(r) ? done(r.effects, r.requirements) : null;
  }
  // Nimble Hobbit
  if (l === 'you may sacrifice a food or pay {2}{w}. when you do, tap target creature an opponent controls' || l === 'sacrifice a food or pay {2}{w}. when you do, tap target creature an opponent controls')
    return one('b199A-hobbit');
  // Aethermage's Touch
  if (l === 'reveal the top four cards of your library. you may put a creature card from among them onto the battlefield. it gains "at the beginning of your end step, return this creature to its owner\'s hand." then put the rest of the cards revealed this way on the bottom of your library in any order')
    return one('b199A-touch');
  // Elemental Resonance
  if (l === "add mana equal to enchanted permanent's mana cost" || l === "add mana equal to enchanted permanent's mana cost. " )
    return one('b199A-resonance');
  // Sarpadian Empires, Vol. VII
  if (l === 'create a 1/1 creature token of the chosen color and type') return one('b199A-kind-token');
  // Beckoning Will-o'-Wisp
  if (l === 'choose an opponent' && short === "Beckoning Will-o'-Wisp")
    return one('b199A-choose-opponent', { bind: 'playerB199A' }, [{ kind: 'player', bind: 'playerB199A', scope: 'opponent', notTargeted: true, label: 'Choose an opponent' }]);
  // Thunderkin Awakener
  if (l === "choose target elemental creature card in your graveyard with toughness less than this creature's toughness. return that card to the battlefield tapped and attacking. sacrifice it at the beginning of the next end step") {
    const r = c('Return target creature card from your graveyard to the battlefield tapped and attacking. Sacrifice it at the beginning of the next end step.');
    const q = r?.requirements?.[0];
    if (!ok(r) || r.requirements.length !== 1 || q.kind !== 'graveyard-target') return null;
    return done(r.effects, [{ ...q, scope: "target elemental creature card with toughness less than this creature's toughness in your graveyard", label: 'Elemental creature card with lesser toughness in your graveyard' }]);
  }
  // Livio, Oathsworn Sentinel
  if (l === 'choose another target creature. its controller may exile it with an aegis counter on it') {
    const q = target('another target creature', 'targetB199A');
    return q ? done([{ kind: 'b199A-aegis-exile', bind: q.bind }], [q]) : null;
  }
  if (l === "return all exiled cards with aegis counters on them to the battlefield under their owners' control") return one('b199A-aegis-return');
  // Oath of Lim-Dûl
  if (/^for each 1 life you lost, sacrifice a permanent other than this enchantment unless you discard a card$/.test(l)) return one('b199A-oath');
  // Razia's Purification, Disciple of Caelus Nin, Tectonic Hellion, Liege of the Hollows
  if (l === 'each player chooses three permanents they control, then sacrifices the rest') return one('b199A-keep', { n: 3, upTo: false, out: 'sacrifice' });
  if (l === "starting with you, each player chooses up to five permanents they control. all permanents other than this creature that weren't chosen this way phase out") return one('b199A-keep', { n: 5, upTo: true, out: 'phase' });
  if (l === 'each player who controls the most lands sacrifices two lands of their choice') return one('b199A-hellion');
  if (l === 'each player may pay any amount of mana. then each player creates a number of 1/1 green squirrel creature tokens equal to the amount of mana they paid this way') {
    const r = c('Create a 1/1 green Squirrel creature token.');
    return ok(r) && r.effects[0].kind === 'create-token' ? one('b199A-liege', { token: r.effects[0] }) : null;
  }
  // Extirpate
  if (l === "choose target card in a graveyard other than a basic land card. search its owner's graveyard, hand, and library for all cards with the same name as that card and exile them. then that player shuffles")
    return one('b199A-extirpate', { bind: 'graveB199A' }, [{ kind: 'graveyard-target', bind: 'graveB199A', scope: 'target nonbasic card in a graveyard', label: 'a card in a graveyard (not a basic land)' }]);
  // Serene Sleuth
  if (l === 'investigate for each goaded creature you control. then each creature you control is no longer goaded') {
    const r = c('Investigate.');
    return ok(r) && r.effects[0].kind === 'create-token' ? one('b199A-sleuth', { token: r.effects[0] }) : null;
  }
  // Story Circle: the same ability as Prismatic Circle
  if (short === 'Story Circle' && l === 'the next time a source of your choice of the chosen color would deal damage to you this turn, prevent that damage') {
    const r = compileFn(`${s}.`, { sourceName: 'Prismatic Circle' });
    return ok(r) ? done(r.effects, r.requirements) : null;
  }
  // Creeping Chill: the second paragraph is its own trigger from the graveyard (triggers.js), not part of the spell
  if (short === 'Creeping Chill' && (m = s.match(/^(Creeping Chill deals 3 damage to each opponent and you gain 3 life)\. When Creeping Chill is put into your graveyard from your library, you may exile it\. If you do, Creeping Chill deals 3 damage to each opponent and you gain 3 life$/))) {
    const r = c(`${m[1]}.`);
    return ok(r) ? done(r.effects, r.requirements) : null;
  }
  // Foster
  if (l === 'you may pay {1}. if you do, reveal cards from the top of your library until you reveal a creature card. put that card into your hand and the rest into your graveyard') {
    const r = c('Reveal cards from the top of your library until you reveal a creature card. Put that card into your hand and the rest into your graveyard.');
    return ok(r) && r.effects.length === 1 && !r.requirements.length ? done([{ kind: 'may-pay', cost: '{1}', lifeCost: 0, skip: 1 }, ...r.effects]) : null;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
const row = (game, c, sub) => ({ id: c.instanceId, label: nameOf(game, c), sub: sub || def(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId });

/** The permanents an Aura card could be put onto the battlefield attached to (only the simple "enchant …" kinds). */
function auraHosts(game, aura, me) {
  const words = enchantTarget(def(game, aura));
  if (!words || !/^(?:creature|land|artifact|permanent|creature or planeswalker)(?: you control)?$/.test(words)) return [];
  const mine = / you control$/.test(words), want = words.replace(/ you control$/, '').split(' or ');
  return (game.players || []).flatMap(p => fieldOf(p)).filter(c => (!mine || (c.controllerId || me) === me) && want.some(w => w === 'permanent' || isType(def(game, c), w)));
}

/** Gather, as the spell or ability resolves, the choices its b199A effects need. `pay` = { planMana, pay } from ops.js. */
export function gatherB199A(game, top, player, bindings, ask, pay) {
  const effects = (top.effects || []).filter(e => String(e?.kind || '').startsWith('b199A-'));
  if (!effects.length) return;
  const me = player.playerId, title = top.label || 'Effect';
  const base = who => ({ playerId: who.playerId, cancellable: false, source: title, title });
  const one = (key, who, prompt, options, extra = {}) => ask(`b199A-${key}`, () => ({ ...base(who), kind: 'choose-one', prompt, options, ...extra }));
  const many = (key, who, prompt, rows, min, max, extra = {}) => {
    if (max <= 0 || !rows.length) return [];
    if (min >= rows.length) return rows.map(o => o.id);
    return [].concat(ask(`b199A-${key}`, () => ({ ...base(who), kind: 'choose-many', prompt, options: rows, min, max, ...extra })) || []);
  };
  const number = (key, who, prompt, max) => (max > 0 ? Math.min(max, Math.max(0, Number(ask(`b199A-${key}`, () => ({ ...base(who), kind: 'number', prompt, min: 0, max }))) || 0)) : 0);
  const answers = {};
  for (const e of effects) {
    if (e.kind === 'b199A-split') {
      const who = playerOf(game, bindings[e.playerBind]);
      const rows = fieldOf(who).filter(c => isType(def(game, c), 'Creature')).map(c => row(game, c));
      const n = Math.ceil(rows.length / 2);
      answers.split = many('split', player, `Return ${plural(n, 'creature')} that ${who?.displayName || 'the player'} controls to hand.`, rows, n, n);
    }
    if (e.kind === 'b199A-cabal') {
      const x = Math.max(0, ...fieldOf(player).map(c => mv(def(game, c))));
      answers.cabal = {};
      for (const who of seats(game, game.activePlayerId || me).filter(p => [].concat(bindings[e.bind] || []).includes(p.playerId))) {
        const rows = (who.deck.hand || []).map(c => row(game, c)), n = Math.min(x, rows.length);
        answers.cabal[who.playerId] = many(`cabal:${who.playerId}`, who, `Discard ${plural(n, 'card')}.`, rows, n, n, { private: true });
      }
    }
    if (e.kind === 'b199A-revival') {
      const taken = [], hosts = {};
      for (const type of PERMANENT_TYPES) {
        const rows = (player.deck.graveyard || []).filter(c => { const d = def(game, c); return !taken.includes(c.instanceId) && isType(d, type) && isPermanentCard(d) && (!/\bAura\b/.test(subtypesOf(d)) || auraHosts(game, c, me).length); }).map(c => row(game, c));
        if (!rows.length) continue;
        const id = one(`revival:${type}`, player, `Return up to one ${type.toLowerCase()} card from your graveyard.`, rows, { allowNone: true, noneLabel: `No ${type.toLowerCase()} card` });
        if (!id || id === 'none' || !rows.some(r => r.id === id)) continue;
        taken.push(id);
        const card = locateCardInGame(game, id)?.card;
        if (card && /\bAura\b/.test(subtypesOf(def(game, card)))) hosts[id] = one(`revival-host:${id}`, player, `Choose what ${nameOf(game, card)} enchants.`, auraHosts(game, card, me).map(c => row(game, c)));
      }
      answers.revival = { ids: taken, hosts };
    }
    if (e.kind === 'b199A-strip-counters') {
      const hit = onField(game, bindings[e.bind]);
      let left = e.max;
      answers.strip = {};
      for (const kind of hit ? counterKinds(hit.card) : []) {
        const n = number(`strip:${kind}`, player, `Remove how many ${kind} counters from ${nameOf(game, hit.card)}? (${left} more at most)`, Math.min(left, Number(hit.card.counters[kind])));
        answers.strip[kind] = n; left -= n;
      }
    }
    if (e.kind === 'b199A-puppet') {
      const hit = onField(game, bindings[e.bind]);
      answers.puppet = {};
      for (const kind of hit ? counterKinds(hit.card) : []) answers.puppet[kind] = one(`puppet:${kind}`, player, `${kind} counters on ${nameOf(game, hit.card)}: one more or one fewer?`, [{ id: 'add', label: `Put another ${kind} counter on it` }, { id: 'remove', label: `Remove a ${kind} counter` }]);
    }
    if (e.kind === 'b199A-bribe') {
      const kinds = [...new Set(fieldOf(player).flatMap(counterKinds))];
      answers.bribe = kinds.map(kind => one(`bribe:${kind}`, player, `For ${kind} counters: put which counter on ${title}?`, kind === '+1/+1' ? [{ id: '+1/+1', label: 'A +1/+1 counter' }] : [{ id: '+1/+1', label: 'A +1/+1 counter' }, { id: kind, label: `A ${kind} counter` }], { allowNone: true, noneLabel: 'No counter' })).filter(x => x && x !== 'none');
    }
    if (e.kind === 'b199A-another-counter') {
      const hit = onField(game, bindings[e.bind]), kinds = hit ? counterKinds(hit.card) : [];
      answers.another = kinds.length > 1 ? one('another', player, 'Choose a counter: put another of that kind on it.', kinds.map(k => ({ id: k, label: k }))) : kinds[0] || null;
    }
    if (e.kind === 'b199A-hobbit') {
      const foods = fieldOf(player).filter(c => hasSubtype(def(game, c), 'Food'));
      const source = locateCardInGame(game, bindings.sourceId)?.card || null;
      const targets = candidatesFor(game, { kind: 'target', scope: 'target creature an opponent controls' }, player, source);
      const canPay = !!pay?.planMana(player, '{2}{W}')?.ok;
      const options = [...(foods.length ? [{ id: 'food', label: 'Sacrifice a Food' }] : []), ...(canPay ? [{ id: 'mana', label: 'Pay {2}{W}' }] : [])];
      const how = options.length ? one('hobbit', player, 'Sacrifice a Food or pay {2}{W} to tap a creature?', options, { allowNone: true, noneLabel: 'Neither' }) : null;
      answers.hobbit = null;
      if (how === 'food' || how === 'mana') {
        const food = how === 'food' ? (foods.length === 1 ? foods[0].instanceId : one('hobbit-food', player, 'Sacrifice which Food?', foods.map(c => row(game, c)))) : null;
        if (how === 'mana') pay.pay(player, pay.planMana(player, '{2}{W}'), `${player.displayName} pays {2}{W}.`);
        // The reflexive trigger's target is chosen once the cost is paid (the Food just sacrificed is never a creature an opponent controls).
        answers.hobbit = { food, target: targets.length ? one('hobbit-target', player, 'Tap which creature?', targets, { targeting: true }) : null };
      }
    }
    if (e.kind === 'b199A-touch') {
      const top4 = lib(player).slice(0, 4);
      const rows = top4.filter(c => isType(def(game, c), 'Creature')).map(c => row(game, c));
      const id = rows.length ? one('touch', player, `Top four cards: ${top4.map(c => nameOf(game, c)).join(', ')}. Put a creature card onto the battlefield?`, rows, { allowNone: true, noneLabel: 'No creature', private: true }) : null;
      answers.touch = id && id !== 'none' ? id : null;
    }
    if (e.kind === 'b199A-resonance') {
      const host = onField(game, locateCardInGame(game, bindings.sourceId)?.card?.attachedTo);
      const symbols = host ? String(def(game, host.card)?.manaCost || '').split('//')[0].match(/\{[^}]+\}/g) || [] : [];
      const mana = {};
      symbols.forEach((sym, i) => {
        const inner = sym.slice(1, -1).toUpperCase(), colors = inner.split('/').filter(x => /^[WUBRGC]$/.test(x));
        if (/^\d+$/.test(inner)) mana.C = (mana.C || 0) + Number(inner);
        else if (colors.length === 1) mana[colors[0]] = (mana[colors[0]] || 0) + 1;
        else if (colors.length > 1) { const pick = one(`resonance:${i}`, player, `${sym}: add which mana?`, colors.map(x => ({ id: x, label: x, mana: x }))); mana[pick] = (mana[pick] || 0) + 1; }
      });
      answers.resonance = mana;
    }
    if (e.kind === 'b199A-aegis-exile') {
      const hit = onField(game, bindings[e.bind]), who = hit && playerOf(game, controllerOf(hit));
      answers.aegis = who ? one('aegis', who, `Exile ${nameOf(game, hit.card)} with an aegis counter on it?`, [{ id: 'yes', label: 'Exile it' }, { id: 'no', label: 'No' }]) === 'yes' : false;
    }
    if (e.kind === 'b199A-oath') {
      const gone = new Set();
      answers.oath = [];
      for (let i = 0; i < Math.max(0, Number(bindings.eventAmount || 0)); i++) {
        const hand = (player.deck.hand || []).filter(c => !gone.has(c.instanceId)), perms = fieldOf(player).filter(c => !gone.has(c.instanceId) && c.instanceId !== bindings.sourceId);
        const options = [...hand.map(c => ({ ...row(game, c, 'Discard this card'), label: `Discard ${nameOf(game, c)}` })), ...perms.map(c => ({ ...row(game, c, 'Sacrifice this permanent'), label: `Sacrifice ${nameOf(game, c)}` }))];
        if (!options.length) break;
        const id = options.length === 1 ? options[0].id : one(`oath:${i}`, player, `Life lost ${i + 1} of ${bindings.eventAmount}: sacrifice a permanent or discard a card.`, options, { private: true });
        gone.add(id); answers.oath.push(id);
      }
    }
    if (e.kind === 'b199A-keep') {
      const kept = [];
      for (const who of seats(game, e.out === 'phase' ? me : game.activePlayerId || me)) {
        const rows = fieldOf(who).map(c => row(game, c)), n = Math.min(e.n, rows.length);
        kept.push(...many(`keep:${who.playerId}`, who, `Choose ${e.upTo ? 'up to ' : ''}${plural(n, 'permanent')} to keep.`, rows, e.upTo ? 0 : n, n));
      }
      answers.keep = kept;
    }
    if (e.kind === 'b199A-hellion') {
      const count = p => fieldOf(p).filter(c => isType(def(game, c), 'Land')).length;
      const all = seats(game, game.activePlayerId || me), most = Math.max(0, ...all.map(count));
      answers.hellion = [];
      for (const who of most ? all.filter(p => count(p) === most) : []) {
        const rows = fieldOf(who).filter(c => isType(def(game, c), 'Land')).map(c => row(game, c, c.tapped ? 'tapped' : 'untapped')), n = Math.min(2, rows.length);
        answers.hellion.push(...many(`hellion:${who.playerId}`, who, `Sacrifice ${plural(n, 'land')}.`, rows, n, n));
      }
    }
    if (e.kind === 'b199A-liege') {
      answers.liege = {};
      for (const who of seats(game, game.activePlayerId || me)) {
        const can = n => !!pay?.planMana(who, `{${n}}`)?.ok;
        let max = 0; while (max < 60 && can(max + 1)) max++;
        const n = number(`liege:${who.playerId}`, who, 'Pay how much mana? You create that many 1/1 Squirrels.', max);
        if (n > 0) pay.pay(who, pay.planMana(who, `{${n}}`), `${who.displayName} pays {${n}}.`);
        answers.liege[who.playerId] = n;
      }
    }
  }
  bindings.b199A = answers;
}

// ---------------------------------------------------------------------------------------------
/** Apply a b199A effect. `apply(effects, extraBindings, controllerId)` runs further effects; `emit` sends a game event. */
export function applyB199A(game, controllerId, effect, bindings, notes, apply, emit) {
  const me = playerOf(game, controllerId), a = bindings.b199A || {};
  const ids = () => [].concat(bindings[effect.bind] || []);
  const move = (id, to, extra = {}) => moveCard(game, id, to, { onEvent: emit, ...extra });
  const sacrifice = id => { const h = onField(game, id); if (h) { notes.push(`${playerOf(game, controllerOf(h))?.displayName || 'A player'} sacrifices ${nameOf(game, h.card)}.`); move(id, 'graveyard', { moveReason: 'sacrifice' }); } };
  const discard = (who, cards) => { if (cards.length) apply([{ kind: 'discard', scope: 'you', amount: cards.length, cardsBind: 'b199Acards', forPlayerBind: 'b199Awho' }], { b199Acards: cards, b199Awho: who }); };
  switch (effect.kind) {
    case 'b199A-spell-controller': bindings.b199Apayer = (game.stack || []).find(x => x.id === bindings[effect.bind])?.controllerId || controllerId; return;
    case 'b199A-split': {
      for (const id of a.split || []) if (onField(game, id)) { notes.push(`${nameOf(game, onField(game, id).card)} returns to its owner's hand.`); move(id, 'hand'); }
      return;
    }
    case 'b199A-cabal': {
      for (const [who, cards] of Object.entries(a.cabal || {})) discard(who, cards);
      return;
    }
    case 'b199A-revival': {
      let n = 0;
      for (const id of a.revival?.ids || []) {
        const hit = locateCardInGame(game, id);
        if (hit?.zone !== 'graveyard') continue;
        const d = def(game, hit.card), host = a.revival.hosts?.[id];
        if (/\bAura\b/.test(subtypesOf(d)) && !onField(game, host)) continue;
        move(id, 'battlefield', { controllerId });
        n++;
        const now = onField(game, id);
        if (now && isType(d, 'Planeswalker') && !(Number(now.card.counters?.loyalty) > 0) && Number(d.loyalty) > 0) now.card.counters = { ...(now.card.counters || {}), loyalty: Number(d.loyalty) };
        if (now && isType(d, 'Battle') && !(Number(now.card.counters?.defense) > 0) && Number(d.defense) > 0) now.card.counters = { ...(now.card.counters || {}), defense: Number(d.defense) };
        if (now && host && /\bAura\b/.test(subtypesOf(d))) attach(game, id, host);
        notes.push(`${d?.name || 'A card'} returns to the battlefield.`);
      }
      if (n) apply([{ kind: 'life', scope: 'you', amount: n * effect.lifeEach, deltaSign: -1 }]);
      return;
    }
    case 'b199A-villain-longer': {
      const hit = onField(game, bindings[effect.bind]);
      if (!hit) return;
      const limit = mv(def(game, hit.card));
      const villain = fieldOf(me).some(c => c.instanceId !== hit.card.instanceId && hasSubtype(def(game, c), 'Villain') && mv(def(game, c)) > limit);
      const held = [...(hit.card.temporaryEffects || [])].reverse().find(e => e?.kind === 'control');
      if (!villain || !held) return;
      held.expires = 'b199A-next'; held.ownerB199A = controllerId; held.turnB199A = game.turnNumber;   // phase.js: ends in the cleanup of your next turn
      notes.push(`You keep ${nameOf(game, hit.card)} until the end of your next turn.`);
      return;
    }
    case 'b199A-awe': game.combatPrevention = [...(game.combatPrevention || []), { scope: 'b199A-awe', turn: game.turnNumber }]; notes.push('Combat damage is prevented this turn, except from enchanted creatures and enchantment creatures.'); return;
    case 'b199A-fog-many': for (const id of ids()) if (onField(game, id)) game.combatPrevention = [...(game.combatPrevention || []), { scope: 'by-card', cardId: id, turn: game.turnNumber }]; return;
    case 'b199A-protect-many': for (const id of ids()) if (onField(game, id)) apply([{ kind: 'b110-grant-protection-choice', bind: 'b199Aone', colorBind: effect.colorBind }], { b199Aone: id }); return;
    case 'b199A-counter-many': for (const id of ids()) if (onField(game, id)) apply([{ kind: 'counter', bind: 'b199Aone', counter: effect.counter, amount: 1 }], { b199Aone: id }); return;
    case 'b199A-kaboom': {
      for (const id of ids()) {
        const player = playerOf(game, id);
        if (player ? player.eliminated : !onField(game, id)) continue;
        const all = lib(me), at = all.findIndex(c => !isType(def(game, c), 'Land'));
        const shown = at < 0 ? [...all] : all.slice(0, at + 1);
        if (!shown.length) continue;
        const card = at < 0 ? null : all[at];
        notes.push(`${me.displayName} reveals ${shown.map(c => nameOf(game, c)).join(', ')}.`);
        if (card && mv(def(game, card)) > 0) apply([{ kind: 'damage', amount: mv(def(game, card)), targetId: id, sourceName: 'Kaboom!' }]);
        const gone = new Set(shown.map(c => c.instanceId));
        me.deck.remainingLibrary = [...lib(me).filter(c => !gone.has(c.instanceId)), ...shown];
      }
      return;
    }
    case 'b199A-strip-counters': {
      const hit = onField(game, bindings[effect.bind]);
      if (!hit) return;
      for (const [kind, n] of Object.entries(a.strip || {})) if (n > 0) { hit.card.counters[kind] = Math.max(0, Number(hit.card.counters[kind] || 0) - n); notes.push(`${plural(n, `${kind} counter`)} removed from ${nameOf(game, hit.card)}.`); }
      return;
    }
    case 'b199A-puppet': {
      const hit = onField(game, bindings[effect.bind]);
      if (!hit) return;
      for (const [kind, how] of Object.entries(a.puppet || {})) {
        if (how === 'add') apply([{ kind: 'counter', bind: 'b199Aone', counter: kind, amount: 1 }], { b199Aone: hit.card.instanceId });
        else if (how === 'remove') { hit.card.counters[kind] = Math.max(0, Number(hit.card.counters[kind] || 0) - 1); notes.push(`A ${kind} counter is removed from ${nameOf(game, hit.card)}.`); }
      }
      return;
    }
    case 'b199A-bribe': {
      const src = bindings.sourceId;
      if (onField(game, src)) for (const kind of a.bribe || []) apply([{ kind: 'counter', bind: 'b199Aone', counter: kind, amount: 1 }], { b199Aone: src });
      return;
    }
    case 'b199A-another-counter': {
      const id = bindings[effect.bind];
      if (a.another && onField(game, id)) apply([{ kind: 'counter', bind: 'b199Aone', counter: a.another, amount: 1 }], { b199Aone: id });
      return;
    }
    case 'b199A-hobbit': {
      if (!a.hobbit) return;
      if (a.hobbit.food) sacrifice(a.hobbit.food);
      if (a.hobbit.target && onField(game, a.hobbit.target)) apply([{ kind: 'tap', bind: 'b199Aone' }], { b199Aone: a.hobbit.target });
      return;
    }
    case 'b199A-touch': {
      const shown = lib(me).slice(0, 4);
      if (!shown.length) return;
      notes.push(`${me.displayName} reveals ${shown.map(c => nameOf(game, c)).join(', ')}.`);
      const chosen = shown.find(c => c.instanceId === a.touch);
      const gone = new Set(shown.map(c => c.instanceId));
      const rest = shown.filter(c => c !== chosen);
      me.deck.remainingLibrary = [...lib(me).filter(c => !gone.has(c.instanceId) || c === chosen), ...rest];
      if (!chosen) return;
      move(chosen.instanceId, 'battlefield', { controllerId });
      const now = onField(game, chosen.instanceId);
      if (now) {   // attachments.js rebuilds grantedText from temporaryGrants
        const text = "At the beginning of your end step, return this creature to its owner's hand.";
        now.card.temporaryGrants = [...(now.card.temporaryGrants || []), { text, until: 'permanent', turn: game.turnNumber }];
        now.card.grantedText = [...(now.card.grantedText || []), text];
      }
      return;
    }
    case 'b199A-resonance': for (const [color, amount] of Object.entries(a.resonance || {})) if (amount > 0) apply([{ kind: 'add-mana', amount, color, colorBind: null }]); return;
    case 'b199A-kind-token': {
      const chosen = locateCardInGame(game, bindings.sourceId)?.card?.chosenCreatureType || '';
      const [color, type] = String(chosen).split(' ');
      if (!type || !COLORS[color]) { notes.push('No kind was chosen as it entered.'); return; }
      apply([{ kind: 'create-token', amount: 1, power: 1, toughness: 1, name: type, typeLine: `Token Creature \u2014 ${type}`, keywords: [], colors: [COLORS[color]] }]);
      return;
    }
    case 'b199A-choose-opponent': {
      const src = onField(game, bindings.sourceId), who = playerOf(game, bindings[effect.bind]);
      if (src && who) { src.card.chosenPlayerId = who.playerId; notes.push(`${who.displayName} is the chosen player.`); }
      return;
    }
    case 'b199A-aegis-exile': {
      const hit = onField(game, bindings[effect.bind]);
      if (!hit || !a.aegis) return;
      const id = hit.card.instanceId;
      notes.push(`${nameOf(game, hit.card)} is exiled with an aegis counter on it.`);
      move(id, 'exile');
      const now = locateCardInGame(game, id);
      if (now?.zone === 'exile') now.card.counters = { ...(now.card.counters || {}), aegis: 1 };
      return;
    }
    case 'b199A-aegis-return': {
      const back = (game.players || []).flatMap(p => (p.deck.exile || []).filter(c => Number(c.counters?.aegis) > 0 && isPermanentCard(def(game, c)))).map(c => c.instanceId);
      for (const id of back) { const h = locateCardInGame(game, id); if (h?.zone === 'exile') { notes.push(`${nameOf(game, h.card)} returns to the battlefield.`); delete h.card.counters.aegis; move(id, 'battlefield', { controllerId: h.card.ownerId }); } }
      return;
    }
    case 'b199A-oath': {
      const cards = (a.oath || []).filter(id => locateCardInGame(game, id)?.zone === 'hand');
      for (const id of a.oath || []) if (!cards.includes(id)) sacrifice(id);
      discard(controllerId, cards);
      return;
    }
    case 'b199A-keep': {
      const kept = new Set(a.keep || []);
      const rest = (game.players || []).filter(p => !p.eliminated).flatMap(p => fieldOf(p)).map(c => c.instanceId).filter(id => !kept.has(id) && (effect.out !== 'phase' || id !== bindings.sourceId));
      if (effect.out === 'phase') { if (rest.length) apply([{ kind: 'phase-out', bind: 'b199Aphase' }], { b199Aphase: rest }); return; }
      for (const id of rest) sacrifice(id);
      return;
    }
    case 'b199A-hellion': for (const id of a.hellion || []) sacrifice(id); return;
    case 'b199A-liege': for (const [who, n] of Object.entries(a.liege || {})) if (n > 0) apply([{ ...effect.token, amount: n }], {}, who); return;
    case 'b199A-extirpate': {
      const hit = locateCardInGame(game, [].concat(bindings[effect.bind])[0]);
      if (hit?.zone !== 'graveyard') return;
      const owner = hit.player, name = def(game, hit.card)?.name;
      const found = ['graveyard', 'hand', 'remainingLibrary'].flatMap(z => owner.deck[z] || []).filter(c => def(game, c)?.name === name).map(c => c.instanceId);
      for (const id of found) move(id, 'exile');
      shuffle(owner.deck.remainingLibrary);
      notes.push(`${plural(found.length, 'card')} named ${name} exiled from ${owner.displayName}'s graveyard, hand and library.`);
      return;
    }
    case 'b199A-sleuth': {
      const goaded = fieldOf(me).filter(c => isType(def(game, c), 'Creature') && goadersOf(game, c, controllerId).size);
      if (goaded.length) apply([{ ...effect.token, amount: goaded.length }]);
      for (const c of fieldOf(me)) if (c.temporaryEffects?.some(e => e?.kind === 'goad')) c.temporaryEffects = c.temporaryEffects.filter(e => e?.kind !== 'goad');
      return;
    }
    default: notes.push('That part is done by hand.');
  }
}

// ---- hooks used by other files ----

/** combat.js: Inspire Awe prevents this creature's combat damage unless it is enchanted or an enchantment creature. */
export function combatPreventsB199A(game, x, source, sourceDef) {
  if (x.scope !== 'b199A-awe' || !source) return false;
  if (/\bEnchantment\b/.test(headOf(sourceDef))) return false;
  return !(game.players || []).some(p => (p.deck?.battlefield || []).some(c => c.attachedTo === source.instanceId && /\bAura\b/.test(subtypesOf(def(game, c)))));
}
/** combat.js: "Creatures attacking the last chosen player get +1/+0." (Beckoning Will-o'-Wisp) */
export function attackBonusB199A(game, card) {
  const attack = (game?.combatState?.attackers || []).find(x => x.instanceId === card?.instanceId);
  if (!attack) return 0;
  let n = 0;
  for (const p of game.players || []) for (const c of p.deck?.battlefield || []) if (c.chosenPlayerId && !c.phasedOut && attack.defenderId === c.chosenPlayerId && !attack.targetId && /Creatures attacking the last chosen player get \+1\/\+0/.test(String(def(game, c)?.oracleText || ''))) n++;
  return n;
}
/** flow.js: "Permanents can't phase in." (Disciple of Caelus Nin) */
export function noPhaseInB199A(game) {
  return (game.players || []).some(p => (p.deck?.battlefield || []).some(c => !c.phasedOut && /(?:^|\n)Permanents can['\u2019]t phase in\./.test(String(def(game, c)?.oracleText || ''))));
}
/** ops.js (casting): "costs 3 life more to cast for each target" (Phyrexian Purge). */
export function lifePerTargetB199A(oracleText, targets) {
  const m = String(oracleText || '').match(/(?:^|\n)This spell costs (\d+) life more to cast for each target\./);
  return m ? Number(m[1]) * targets : 0;
}
/** ops.js (casting): "As long as … is on the stack, spells that target it cost {2} more to cast." (Kaervek's Torch) */
export function stackTaxB199A(game, targetIds) {
  let extra = '';
  for (const x of game.stack || []) if (targetIds.includes(x.id) && (x.kind === 'spell' || x.kind === 'spell-copy')) {
    const m = String(def(game, x.card)?.oracleText || '').match(/is on the stack, spells that target it cost (\{\d+\}) more to cast\./);
    if (m) extra += m[1];
  }
  return extra;
}
