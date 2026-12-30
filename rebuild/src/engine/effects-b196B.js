// Card rules batch 86 (agent B): popular cards still by hand (fifth pass). All code here; other files have only hook lines.
// Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability
// resolves are asked by gatherB196B (hooked in ops.js, before the effects run).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { shuffleLibrary } from './deck.js';
import { counterCount } from './replacements.js';
import { candidatesFor, protectedFrom } from '../game/requirements.js';
import { attach, enchantTarget } from '../game/attachments.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\([^()]*\)/g, '').replace(/\u2019/g, "'").replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const inOrder = (game, firstId) => { const all = living(game), at = Math.max(0, all.findIndex(p => p.playerId === firstId)); return [...all.slice(at), ...all.slice(0, at)]; };
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const subs = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(head(d));
const hasSub = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(subs(d)) || /\bChangeling\b/i.test(String(d?.oracleText || ''));
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const fieldOf = game => living(game).flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut).map(c => ({ c, p, ctrl: c.controllerId || p.playerId, d: definitionFor(game, c) })));
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down card' : definitionFor(game, c)?.name || 'a card');
const opt = (game, c, sub) => { const d = definitionFor(game, c); return { id: c.instanceId, label: nameOf(game, c), sub: sub ?? (d?.typeLine || ''), instanceId: c.instanceId, definitionId: c.definitionId }; };
const gy = p => p?.deck?.graveyard || [];
const lib = p => p?.deck?.remainingLibrary || [];
const hand = p => p?.deck?.hand || [];
const manaValueOf = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const isAura = d => /\bAura\b/.test(subs(d));
const isSelf = (subject, sourceName) => /^this (?:creature|permanent|enchantment|artifact)$/i.test(subject) || [sourceName, String(sourceName || '').split(',')[0]].some(n => n && n.toLowerCase() === subject.toLowerCase());
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Aura put onto the battlefield without being cast: what it can be attached to by this player. */
export function auraHosts(game, card, pid) {   // b197C: exported (Wakanda Forever!)
  const def = definitionFor(game, card), want = enchantTarget(def), who = playerOf(game, pid);
  if (/^(?:player|opponent)$/.test(want)) return living(game).filter(p => want === 'player' || p.playerId !== pid).map(p => ({ id: p.playerId, label: p.displayName }));
  if (/graveyard/.test(want)) return [];
  return candidatesFor(game, { kind: 'choose-permanent', scope: `target ${want}` }, who, card).filter(r => {
    const h = onField(game, r.id);
    return h && !protectedFrom(game, h.card, { ...card, controllerId: pid, ...def });
  });
}

// ---------------------------------------------------------------------------------------------
/** Whole-text reader: returns a compiled result or null. */
export function wholeB196B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.toLowerCase();
  const c = t => compileFn(t, { sourceName });
  const one = (kind, extra = {}) => done([{ kind, ...extra }]);
  let m;

  // Belbe's Portal
  if (l.replace(/^you may /, '') === 'put a creature card of the chosen type from your hand onto the battlefield') return one('b196B-portal');
  // Najal, the Storm Runner
  if ((m = l.match(/^(?:you may )?pay ((?:\{[wubrgc0-9]\})+)\. if you do, when you next cast an instant or sorcery spell this turn, copy it\. you may choose new targets for the copy$/))) {
    const later = c('When you next cast an instant or sorcery spell this turn, copy it. You may choose new targets for the copy.');
    return ok(later) && later.effects.length === 1 && !later.requirements.length ? done([{ kind: 'may-pay', cost: m[1].toUpperCase(), lifeCost: 0, skip: 1 }, later.effects[0]]) : null;
  }
  // Invert
  if (l === 'switch the power and toughness of each of up to two target creatures until end of turn')
    return done([{ kind: 'b196B-switch', bind: 'switchB196B' }], [{ kind: 'multi-target', bind: 'switchB196B', scope: 'target creature', min: 0, max: 2, label: 'Choose up to two creatures' }]);
  // Photon, Mighty Marvel
  if (l === "add that much mana of any one color. until end of turn, you don't lose this mana as steps and phases end")
    return done([{ kind: 'b196B-photon' }], [{ kind: 'color', bind: 'colorB196B', includeColorless: false, label: 'Choose a color of mana' }]);
  // Chandra, Heart of Fire (+1)
  if (l === 'discard your hand, then exile the top three cards of your library. until end of turn, you may play cards exiled this way') {
    const d = c('Discard your hand.'), x = c('Exile the top three cards of your library. Until end of turn, you may play cards exiled this way.');
    return ok(d) && ok(x) && !d.requirements.length && !x.requirements.length ? done([...d.effects, ...x.effects]) : null;
  }
  // Chandra, Heart of Fire (−9)
  if (l === 'search your graveyard and library for any number of red instant and/or sorcery cards, exile them, then shuffle. you may cast them this turn. add six {r}') return one('b196B-chandra');
  // Horrid Shadowspinner
  if (l === 'you may draw cards equal to its power. if you do, discard that many cards') return one('b196B-power-loot');
  // Ferropede
  if (l.replace(/^you may /, '') === 'remove a counter from target permanent')
    return done([{ kind: 'b196B-uncounter', bind: 'uncB196B', may: /^you may /.test(l) }], [{ kind: 'target', bind: 'uncB196B', scope: 'target permanent', label: 'target permanent' }]);
  // Cataclysm
  if (l === 'each player chooses from among the permanents they control an artifact, a creature, an enchantment, and a land, then sacrifices the rest') return one('b196B-cataclysm');
  // Tempting Wurm
  if (l === 'each opponent may put any number of artifact, creature, enchantment, and/or land cards from their hand onto the battlefield') return one('b196B-wurm');
  // Sibylline Soothsayer
  if (l === "reveal cards from the top of your library until you reveal a nonland card with mana value 3 or greater. exile that card with three time counters on it. if it doesn't have suspend, it gains suspend. put the rest of the revealed cards on the bottom of your library in a random order")
    return done([{ kind: 'b196B-foresight' }, { kind: 'time-counters-recent', amount: 3 }, { kind: 'suspend-recent' }]);
  // Mortarion, Daemon Primarch
  if ((m = s.match(/^you may pay \{X\}\. if you do, (create X .+? tokens(?: with [a-z, ]+)?)\. X can't be greater than the amount of life you lost this turn$/i))) {
    const made = c(`${m[1]}.`);
    return ok(made) && made.effects.length === 1 && made.effects[0].kind === 'create-token' && made.effects[0].amount === 'X' ? done([{ kind: 'b196B-pay-x-lost', make: made.effects[0] }]) : null;
  }
  // Ib Halfheart, Goblin Tactician
  if (l === 'sacrifice it. if you do, it deals 4 damage to each creature blocking it' && /^Ib Halfheart/.test(sourceName)) return one('b196B-halfheart');
  // Consuming Blob, Gutter Grime: a token whose power and toughness follow its own text
  if ((m = s.match(/^create a green Ooze creature token with "(This token's power is equal to the number of card types among cards in your graveyard and its toughness is equal to that number plus 1\.?)"$/i)))
    return one('b196B-ooze', { rules: m[1].replace(/\.?$/, '.') });
  if ((m = s.match(/^put a slime counter on this enchantment, then create a green Ooze creature token with "This token's power and toughness are each equal to the number of slime counters on (.+?)\.?"$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'counter', bind: 'sourceId', counter: 'slime', amount: 1 }, { kind: 'b196B-ooze', rules: `This token's power and toughness are each equal to the number of slime counters on ${m[1]}.`, linked: true }]);
  // Huatli, Warrior Poet (−X)
  if ((m = s.match(/^(.+?) deals X damage divided as you choose among any number of target creatures\. creatures dealt damage this way can't block this turn$/i)) && isSelf(m[1], sourceName)) {
    const a = c(`${m[1]} deals X damage divided as you choose among any number of target creatures.`);
    const multi = (a.requirements || []).find(r => r.kind === 'multi-target');
    return ok(a) && multi && a.effects.length === 1 && a.effects[0].kind === 'distribute'
      ? done([{ kind: 'b196B-mark-hurt', bind: multi.bind }, a.effects[0], { kind: 'b196B-hurt-cant-block' }], a.requirements) : null;
  }
  // Contagion
  if (l === 'distribute two -2/-1 counters among one or two target creatures' || l === 'distribute two -2/-1 counters among up to two target creatures') {
    const a = c('Distribute two -1/-1 counters among one or two target creatures.');
    return ok(a) && a.effects.length === 1 && a.effects[0].counter === '-1/-1' ? done([{ ...a.effects[0], counter: '-2/-1' }], a.requirements) : null;
  }
  // Helm of Obedience
  if (/^target opponent mills a card, then repeats this process until a creature card or x cards have been put into their graveyard this way, whichever comes first\. if one or more creature cards were put into that graveyard this way, sacrifice this artifact and put one of them onto the battlefield under your control\. x can't be 0$/.test(l))
    return done([{ kind: 'b196B-helm', bind: 'helmB196B' }], [{ kind: 'player', bind: 'helmB196B', scope: 'opponent', label: 'Target opponent' }]);
  // Dawnbreak Reclaimer
  if (l === "choose a creature card in an opponent's graveyard, then that player chooses a creature card in your graveyard. you may return those cards to the battlefield under their owners' control") return one('b196B-dawnbreak');
  // Spark of Creativity
  if ((m = s.match(/^choose target creature\. exile the top card of your library\. you may have (.+?) deal damage to that creature equal to the exiled card's mana value\. if you don't, you may play that card until end of turn$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b196B-spark', bind: 'sparkB196B' }], [{ kind: 'target', bind: 'sparkB196B', scope: 'target creature', label: 'target creature' }]);
  // Atris, Oracle of Half-Truths
  if (l === 'target opponent looks at the top three cards of your library and separates them into a face-down pile and a face-up pile. put one pile into your hand and the other into your graveyard')
    return done([{ kind: 'b196B-atris', bind: 'atrisB196B' }], [{ kind: 'player', bind: 'atrisB196B', scope: 'opponent', label: 'Target opponent' }]);
  // Epiphany at the Drownyard
  if (l === 'reveal the top x plus one cards of your library and separate them into two piles. an opponent chooses one of those piles. put that pile into your hand and the other into your graveyard') return one('b196B-epiphany');
  // Pain's Reward
  if (l === 'each player may bid life. you start the bidding with a bid of any number. in turn order, each player may top the high bid. the bidding ends if the high bid stands. the high bidder loses life equal to the high bid and draws four cards') return one('b196B-bid');
  // Choice of Damnations
  if (l === "target opponent chooses a number. you may have that player lose that much life. if you don't, that player sacrifices all but that many permanents of their choice")
    return done([{ kind: 'b196B-damnations', bind: 'damnB196B' }], [{ kind: 'player', bind: 'damnB196B', scope: 'opponent', label: 'Target opponent' }]);
  // Infernal Offering
  if (l === 'choose an opponent. you and that player each sacrifice a creature. each player who sacrificed a creature this way draws two cards. choose an opponent. return a creature card from your graveyard to the battlefield, then that player returns a creature card from their graveyard to the battlefield') return one('b196B-offering');
  // Lorcan, Warlock Collector
  if (l === "you may pay life equal to its mana value. if you do, put it onto the battlefield under your control. it's a warlock in addition to its other types") return one('b196B-lorcan');
  // Zimone's Experiment
  if (l === 'look at the top five cards of your library. you may reveal up to two creature and/or land cards from among them, then put the rest on the bottom of your library in a random order. put all land cards revealed this way onto the battlefield tapped and put all creature cards revealed this way into your hand') return one('b196B-zimone');
  // Wave of Vitriol
  if (l === 'each player sacrifices all artifacts, enchantments, and nonbasic lands they control. for each land sacrificed this way, its controller may search their library for a basic land card and put it onto the battlefield tapped. then each player who searched their library this way shuffles') return one('b196B-vitriol');
  // Last Light of Durin's Day
  if (l === 'put a quest counter on this enchantment. if it has six or more quest counters on it, sacrifice it. if you do, search your hand and/or library for a dragon card and put it onto the battlefield. if you search your library this way, shuffle')
    return done([{ kind: 'counter', bind: 'sourceId', counter: 'quest', amount: 1 }, { kind: 'b196B-durin' }]);
  // Custodi Squire
  if (l === 'starting with you, each player votes for an artifact, creature, or enchantment card in your graveyard. return each card with the most votes or tied for most votes to your hand') return one('b196B-squire');
  return null;
}

// --- Choices made as it resolves (ops.js) ---------------------------------------------------------------------------------------
export function gatherB196B(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b196B-'))) {
    const source = top.name || top.sourceName || definitionFor(game, top.card || { definitionId: top.sourceDefinitionId })?.name || 'Card';
    const head_ = who => ({ playerId: who.playerId, cancellable: false, source, title: `${source} \u2014 ${who.displayName}` });
    const one = (k, who, prompt, options, extra = {}) => { const v = ask(`b196B:${k}`, () => ({ ...head_(who), kind: 'choose-one', prompt, options, ...extra })); return options.some(o => o.id === v) ? v : options[0]?.id ?? null; };
    const many = (k, who, prompt, options, min, max, extra = {}) => (!options.length || max <= 0 ? [] : [].concat(ask(`b196B:${k}`, () => ({ ...head_(who), kind: 'choose-many', prompt, options, min, max, ...extra })) || []).filter(id => options.some(o => o.id === id)).slice(0, max));
    const number = (k, who, prompt, min, max) => Math.max(min, Math.min(max, Math.floor(Number(ask(`b196B:${k}`, () => ({ ...head_(who), kind: 'number', prompt, min, max }))) || 0)));
    const exactly = (k, who, prompt, cards, n, extra = {}) => {
      if (n <= 0) return [];
      if (cards.length <= n) return cards.map(x => x.instanceId);
      const got = many(k, who, prompt, cards.map(x => opt(game, x)), n, n, extra);
      for (const x of cards) if (got.length < n && !got.includes(x.instanceId)) got.push(x.instanceId);
      return got;
    };
    const yes = (k, who, prompt, doLabel, noLabel = 'Don\u2019t') => one(k, who, prompt, [{ id: 'no', label: noLabel }, { id: 'yes', label: doLabel }]) === 'yes';

    switch (e.kind) {
      case 'b196B-portal': {
        const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId)?.card, type = src?.chosenCreatureType;
        const rows = type ? hand(you).filter(x => { const d = definitionFor(game, x); return isType(d, 'Creature') && hasSub(d, type); }) : [];
        if (!rows.length) break;
        const v = one('portal', you, `You may put a ${type} creature card from your hand onto the battlefield.`, [{ id: 'no', label: 'Don\u2019t' }, ...rows.map(x => opt(game, x))], { private: true });
        if (v !== 'no') bindings.b196Bportal = v;
        break;
      }
      case 'b196B-chandra': {
        const rows = [...gy(you), ...lib(you)].filter(x => { const d = definitionFor(game, x); return (isType(d, 'Instant') || isType(d, 'Sorcery')) && (d?.colors || []).includes('R'); });
        bindings.b196Bchandra = many('chandra', you, 'Search your graveyard and library for any number of red instant and sorcery cards to exile. You may cast them this turn.', rows.map(x => opt(game, x, gy(you).includes(x) ? 'in your graveyard' : 'in your library')), 0, rows.length, { private: true });
        break;
      }
      case 'b196B-power-loot': {
        const hit = onField(game, bindings.sourceId);
        const n = Math.max(0, Number(hit ? effectivePower(hit.card, definitionFor(game, hit.card), game) : bindings.eventLastPower ?? 0) || 0);
        if (!yes('loot', you, `Draw ${plural(n, 'card')}, then discard ${plural(n, 'card')}?`, 'Draw and discard')) break;
        const cards = [...hand(you), ...lib(you).slice(0, n)];
        bindings.b196Bloot = { n, discard: exactly('loot-discard', you, `Discard ${plural(Math.min(n, cards.length), 'card')} (after drawing).`, cards, n, { private: true }) };
        break;
      }
      case 'b196B-uncounter': {
        const hit = onField(game, bindings[e.bind]);
        const kinds = Object.entries(hit?.card?.counters || {}).filter(([, v]) => Number(v) > 0);
        if (!kinds.length) break;
        const rows = kinds.map(([k, n]) => ({ id: k, label: `Remove a ${k} counter`, sub: `it has ${n}` }));
        // Only a "you may" may be declined (Spinal Parasite must remove one). One kind and no choice: no question.
        const v = !e.may && rows.length === 1 ? rows[0].id : one('uncounter', you, `Remove a counter from ${nameOf(game, hit.card)}.`, [...(e.may ? [{ id: 'none', label: 'Don\u2019t remove one' }] : []), ...rows]);
        if (v !== 'none') bindings.b196Bcounter = v;
        break;
      }
      case 'b196B-cataclysm': {
        const keep = {};
        for (const q of inOrder(game, game.activePlayerId || you.playerId)) {
          const mine = fieldOf(game).filter(x => x.ctrl === q.playerId);
          const kept = [];
          for (const type of ['Artifact', 'Creature', 'Enchantment', 'Land']) {
            const rows = mine.filter(x => isType(x.d, type)).map(x => x.c);
            if (!rows.length) continue;
            kept.push(rows.length === 1 ? rows[0].instanceId : one(`keep:${q.playerId}:${type}`, q, `${q.displayName}: choose ${/^[AE]/.test(type) ? 'an' : 'a'} ${type.toLowerCase()} to keep.`, rows.map(x => opt(game, x, kept.includes(x.instanceId) ? 'already kept' : undefined))));
          }
          keep[q.playerId] = kept;
        }
        bindings.b196Bkeep = keep;
        break;
      }
      case 'b196B-wurm': {
        const out = [];
        for (const q of inOrder(game, you.playerId).filter(x => x.playerId !== you.playerId)) {
          const rows = hand(q).filter(x => { const d = definitionFor(game, x); return ['Artifact', 'Creature', 'Enchantment', 'Land'].some(t => isType(d, t)); });
          const picked = many(`wurm:${q.playerId}`, q, 'You may put any number of artifact, creature, enchantment and land cards from your hand onto the battlefield.', rows.map(x => opt(game, x)), 0, rows.length, { private: true });
          for (const id of picked) {
            const card = rows.find(x => x.instanceId === id), row = { id, pid: q.playerId };
            if (isAura(definitionFor(game, card))) {
              const hosts = auraHosts(game, card, q.playerId);
              if (!hosts.length) continue;   // an Aura with nothing to enchant stays where it is
              row.host = hosts.length === 1 ? hosts[0].id : one(`wurm-host:${id}`, q, `Attach ${nameOf(game, card)} to what?`, hosts);
            }
            out.push(row);
          }
        }
        bindings.b196Bwurm = out;
        break;
      }
      case 'b196B-pay-x-lost': {
        const t = game.b114Tally, lost = t && t.turn === Number(game.turnNumber || 0) ? Number(t.lifeLost?.[you.playerId] || 0) : 0;
        bindings.b196Bx = 0;
        if (lost <= 0 || !bindings.b196BplanFor) break;
        let max = lost;
        while (max > 0 && !bindings.b196BplanFor(max).ok) max--;
        if (max <= 0) break;
        const n = number('x', you, `Pay {X}? X can be at most ${max}. You create that many tokens.`, 0, max);
        if (n > 0) { bindings.b196Bpay(n); bindings.b196Bx = n; }
        break;
      }
      case 'b196B-dawnbreak': {
        const creature = x => isType(definitionFor(game, x), 'Creature');
        const theirs = living(game).filter(p => p.playerId !== you.playerId).flatMap(p => gy(p).filter(creature).map(x => ({ x, p })));
        if (!theirs.length) break;
        const a = one('dawn-a', you, 'Choose a creature card in an opponent\u2019s graveyard. Its owner then chooses one in yours.', theirs.map(r => opt(game, r.x, `${r.p.displayName}\u2019s graveyard`)));
        const owner = theirs.find(r => r.x.instanceId === a).p, mine = gy(you).filter(creature);
        const b = mine.length ? (mine.length === 1 ? mine[0].instanceId : one('dawn-b', owner, `Choose a creature card in ${you.displayName}\u2019s graveyard.`, mine.map(x => opt(game, x)))) : null;
        if (yes('dawn-ok', you, `Return ${[a, b].filter(Boolean).map(id => nameOf(game, locateCardInGame(game, id).card)).join(' and ')} to the battlefield?`, 'Return them')) bindings.b196Bdawn = [a, b].filter(Boolean);
        break;
      }
      case 'b196B-spark': {
        const card = lib(you)[0];
        if (!card) break;
        const n = manaValueOf(definitionFor(game, card));
        bindings.b196Bspark = yes('spark', you, `The top card is ${nameOf(game, card)}. Deal ${n} damage with it? If you don\u2019t, you may play that card until end of turn.`, `Deal ${n} damage`, 'Keep it to play');
        break;
      }
      case 'b196B-atris': {
        const q = playerOf(game, bindings[e.bind]), cards = lib(you).slice(0, 3);
        if (!q || !cards.length) break;
        const down = many('atris-split', q, `Look at these cards of ${you.displayName}\u2019s library. Choose the ones for the face-down pile; the rest are face up.`, cards.map(x => opt(game, x)), 0, cards.length, { private: true });
        const up = cards.filter(x => !down.includes(x.instanceId));
        const v = one('atris-pick', you, `Which pile goes to your hand? The other goes to your graveyard. Face up: ${up.map(x => nameOf(game, x)).join(', ') || 'nothing'}.`,
          [{ id: 'up', label: `Face-up pile (${plural(up.length, 'card')})`, sub: up.map(x => nameOf(game, x)).join(', ') }, { id: 'down', label: `Face-down pile (${plural(down.length, 'card')})` }]);
        bindings.b196Bpiles = { hand: v === 'up' ? up.map(x => x.instanceId) : down, grave: v === 'up' ? down : up.map(x => x.instanceId) };
        break;
      }
      case 'b196B-epiphany': {
        const cards = lib(you).slice(0, Math.max(0, Number(bindings.X || 0)) + 1);
        if (!cards.length) break;
        const opps = living(game).filter(p => p.playerId !== you.playerId);
        const a = many('epi-split', you, `Revealed: ${cards.map(x => nameOf(game, x)).join(', ')}. Choose the cards of the first pile; the rest form the second. An opponent then chooses which pile you get.`, cards.map(x => opt(game, x)), 0, cards.length);
        const b = cards.filter(x => !a.includes(x.instanceId)).map(x => x.instanceId);
        const whoId = opps.length > 1 ? one('epi-who', you, 'Which opponent chooses the pile?', opps.map(p => ({ id: p.playerId, label: p.displayName, playerId: p.playerId }))) : opps[0]?.playerId;
        const q = playerOf(game, whoId);
        if (!q) break;
        const label = ids => ids.map(id => nameOf(game, cards.find(x => x.instanceId === id))).join(', ') || 'nothing';
        const v = one('epi-pick', q, `Choose the pile ${you.displayName} puts into their hand. The other goes to their graveyard.`, [{ id: 'a', label: 'First pile', sub: label(a) }, { id: 'b', label: 'Second pile', sub: label(b) }]);
        bindings.b196Bpiles = { hand: v === 'a' ? a : b, grave: v === 'a' ? b : a };
        break;
      }
      case 'b196B-bid': {
        const order = inOrder(game, you.playerId);
        let high = number('bid:0', you, 'Start the bidding: how much life do you bid?', 0, 999), winner = you, at = 1;
        for (let i = 1, quiet = 0; quiet < order.length - 1 && i < 200; i++, at = (at + 1) % order.length) {
          const q = order[at];
          if (q.playerId === winner.playerId) { quiet++; continue; }
          const n = number(`bid:${i}`, q, `The high bid is ${high} (${winner.displayName}). Bid more than ${high} to top it, or 0 to pass. Your life: ${q.life}.`, 0, 999);
          if (n > high) { high = n; winner = q; quiet = 0; }
          else quiet++;
        }
        bindings.b196Bbid = { high, id: winner.playerId };
        break;
      }
      case 'b196B-damnations': {
        const q = playerOf(game, bindings[e.bind]);
        if (!q) break;
        const n = number('damn-n', q, `${you.displayName} casts Choice of Damnations. Choose a number: you either lose that much life or keep only that many permanents (their choice).`, 0, 999);
        const mine = fieldOf(game).filter(x => x.ctrl === q.playerId).map(x => x.c);
        const life = yes('damn-life', you, `${q.displayName} chose ${n}. They have ${q.life} life and ${plural(mine.length, 'permanent')}.`, `They lose ${n} life`, `They keep only ${n} permanents`);
        bindings.b196Bdamn = { n, life, keep: life ? [] : exactly('damn-keep', q, `Choose ${plural(n, 'permanent')} to keep. The rest are sacrificed.`, mine, Math.min(n, mine.length)) };
        break;
      }
      case 'b196B-offering': {
        const opps = living(game).filter(p => p.playerId !== you.playerId);
        const pick = (k, prompt) => (opps.length > 1 ? playerOf(game, one(k, you, prompt, opps.map(p => ({ id: p.playerId, label: p.displayName, playerId: p.playerId })))) : opps[0] || null);
        const a = pick('off-a', 'Choose an opponent: you and that player each sacrifice a creature and draw two cards.');
        const sacs = [];
        for (const q of [you, a].filter(Boolean)) {
          const rows = fieldOf(game).filter(x => x.ctrl === q.playerId && isType(x.d, 'Creature')).map(x => x.c);
          if (rows.length) sacs.push({ pid: q.playerId, id: rows.length === 1 ? rows[0].instanceId : one(`off-sac:${q.playerId}`, q, 'Sacrifice a creature.', rows.map(x => opt(game, x))) });
        }
        const b = pick('off-b', 'Choose an opponent: you return a creature card from your graveyard to the battlefield, then they return one from theirs.');
        const picks = [];
        for (const q of [you, b].filter(Boolean)) {
          const going = sacs.map(x => locateCardInGame(game, x.id)?.card).filter(x => x && !x.token && x.ownerId === q.playerId);
          const rows = [...gy(q), ...going].filter(x => isType(definitionFor(game, x), 'Creature'));
          if (rows.length) picks.push({ pid: q.playerId, id: rows.length === 1 ? rows[0].instanceId : one(`off-ret:${q.playerId}`, q, 'Return a creature card from your graveyard to the battlefield.', rows.map(x => opt(game, x))) });
        }
        bindings.b196Boffer = { sacs, picks };
        break;
      }
      case 'b196B-lorcan': {
        const id = bindings.eventCard?.instanceId || bindings.eventCard;
        const h = id && locateCardInGame(game, id);
        if (!h || h.zone !== 'graveyard') break;
        const n = manaValueOf(definitionFor(game, h.card));
        if (Number(you.life || 0) < n) break;
        bindings.b196Blorcan = yes('lorcan', you, `Pay ${n} life to put ${nameOf(game, h.card)} onto the battlefield under your control?`, `Pay ${n} life`);
        break;
      }
      case 'b196B-zimone': {
        const cards = lib(you).slice(0, 5);
        if (!cards.length) break;
        const fits = cards.filter(x => { const d = definitionFor(game, x); return isType(d, 'Creature') || isType(d, 'Land'); });
        bindings.b196Bzimone = many('zimone', you, `You look at ${cards.map(x => nameOf(game, x)).join(', ')}. Reveal up to two creature and/or land cards: lands go onto the battlefield tapped, creatures into your hand.`, fits.map(x => opt(game, x)), 0, Math.min(2, fits.length), { private: true });
        break;
      }
      case 'b196B-vitriol': {
        const out = {};
        for (const q of inOrder(game, game.activePlayerId || you.playerId)) {
          const n = fieldOf(game).filter(x => x.ctrl === q.playerId && isType(x.d, 'Land') && !isType(x.d, 'Basic')).length;
          const rows = lib(q).filter(x => { const d = definitionFor(game, x); return isType(d, 'Basic') && isType(d, 'Land'); });
          if (n && rows.length) out[q.playerId] = many(`vitriol:${q.playerId}`, q, `Search your library for up to ${plural(n, 'basic land card')} to put onto the battlefield tapped (choose none to skip the search).`, rows.map(x => opt(game, x)), 0, Math.min(n, rows.length), { private: true });
        }
        bindings.b196Bvitriol = out;
        break;
      }
      case 'b196B-durin': {
        const src = onField(game, bindings.sourceId);
        if (!src || Number(src.card.counters?.quest || 0) + counterCount(game, you.playerId, 'quest', 1, { creature: false }) < 6) break;   // this resolution's counter is added first
        const rows = [...hand(you), ...lib(you)].filter(x => hasSub(definitionFor(game, x), 'Dragon'));
        const v = rows.length ? one('durin', you, 'Search your hand and/or library for a Dragon card to put onto the battlefield.', [{ id: 'none', label: 'Find nothing' }, ...rows.map(x => opt(game, x, hand(you).includes(x) ? 'in your hand' : 'in your library'))], { private: true }) : 'none';
        bindings.b196Bdurin = v;
        break;
      }
      case 'b196B-squire': {
        const rows = gy(you).filter(x => { const d = definitionFor(game, x); return ['Artifact', 'Creature', 'Enchantment'].some(t => isType(d, t)); });
        if (!rows.length) break;
        const votes = {};
        for (const q of inOrder(game, you.playerId)) {
          const so = Object.values(votes).map(id => nameOf(game, rows.find(x => x.instanceId === id)));
          votes[q.playerId] = rows.length === 1 ? rows[0].instanceId : one(`vote:${q.playerId}`, q, `${q.displayName}: vote for a card in ${you.displayName}\u2019s graveyard.${so.length ? ` Votes so far: ${so.join(', ')}.` : ''}`, rows.map(x => opt(game, x)));
        }
        bindings.b196Bvotes = Object.values(votes);
        break;
      }
      default: break;
    }
  }
}

// ---------------------------------------------------------------------------------------------
export function applyB196B(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId);
  const move = (id, to, extra = {}) => { if (locateCardInGame(game, id)) moveCard(game, id, to, { onEvent: emit, ...extra }); };
  const sacrifice = id => { if (!onField(game, id)) return false; move(id, 'graveyard', { moveReason: 'sacrifice' }); return true; };
  const shuffle = p => { shuffleLibrary(p.deck); emit({ type: 'library-shuffled', playerId: p.playerId, controllerId: p.playerId }); };
  const loseLife = (pid, n) => { bindings.__b196Bwho = pid; run([{ kind: 'life', scope: 'player', bind: '__b196Bwho', amount: n, deltaSign: -1 }]); };
  const piles = () => {
    const p = bindings.b196Bpiles || { hand: [], grave: [] };
    for (const id of p.hand) if (lib(me).some(x => x.instanceId === id)) move(id, 'hand');
    for (const id of p.grave) if (lib(me).some(x => x.instanceId === id)) move(id, 'graveyard');
    notes.push(`${me.displayName} puts ${plural(p.hand.length, 'card')} into their hand and ${plural(p.grave.length, 'card')} into their graveyard.`);
  };

  if (k === 'b196B-portal') {
    const id = bindings.b196Bportal;
    if (id && hand(me).some(x => x.instanceId === id)) move(id, 'battlefield', { controllerId });
  } else if (k === 'b196B-chandra') {
    const ids = [].concat(bindings.b196Bchandra || []).filter(id => [...gy(me), ...lib(me)].some(x => x.instanceId === id));
    for (const id of ids) {
      move(id, 'exile');
      const h = locateCardInGame(game, id);
      if (h?.zone === 'exile') h.card.playPermission = { playerId: controllerId, until: 'turn', grantedTurn: game.turnNumber, castOnly: true, free: false };
    }
    shuffle(me);
    notes.push(`${me.displayName} exiles ${plural(ids.length, 'card')} to cast this turn.`);
    run([{ kind: 'add-mana', amount: 6, color: 'R' }]);
  } else if (k === 'b196B-switch') {
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const h = onField(game, id);
      if (!h) continue;
      h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'switch-pt', expires: 'cleanup' }];
      notes.push(`${nameOf(game, h.card)}\u2019s power and toughness are switched until end of turn.`);
    }
  } else if (k === 'b196B-photon') {
    const n = Math.max(0, Number(bindings.eventAmount || 0));
    if (n) run([{ kind: 'add-mana', amount: n, colorBind: 'colorB196B' }, { kind: 'keep-mana' }]);
  } else if (k === 'b196B-power-loot') {
    const l = bindings.b196Bloot;
    if (!l) return true;
    run([{ kind: 'draw', scope: 'you', amount: l.n }]);
    for (const id of l.discard) if (hand(me).some(x => x.instanceId === id)) move(id, 'graveyard', { moveReason: 'discard' });
    notes.push(`${me.displayName} discards ${plural(l.discard.length, 'card')}.`);
  } else if (k === 'b196B-uncounter') {
    const h = onField(game, bindings[effect.bind]), c = bindings.b196Bcounter;
    if (h && c && Number(h.card.counters?.[c] || 0) > 0) {
      h.card.counters[c] = Number(h.card.counters[c]) - 1;
      if (!h.card.counters[c]) delete h.card.counters[c];
      notes.push(`A ${c} counter is removed from ${nameOf(game, h.card)}.`);
      // A planeswalker with no loyalty left goes to its owner's graveyard.
      if (c === 'loyalty' && !h.card.counters.loyalty && isType(definitionFor(game, h.card), 'Planeswalker')) move(h.card.instanceId, 'graveyard');
    }
  } else if (k === 'b196B-cataclysm') {
    const keep = bindings.b196Bkeep || {};
    const gone = fieldOf(game).filter(x => keep[x.ctrl] && !keep[x.ctrl].includes(x.c.instanceId)).map(x => x.c.instanceId);
    for (const id of gone) sacrifice(id);
    notes.push(`Cataclysm: ${plural(gone.length, 'permanent')} sacrificed.`);
  } else if (k === 'b196B-wurm') {
    const rows = [].concat(bindings.b196Bwurm || []).filter(r => hand(playerOf(game, r.pid)).some(x => x.instanceId === r.id));
    for (const r of rows) move(r.id, 'battlefield', { controllerId: r.pid });
    for (const r of rows) if (r.host) attach(game, r.id, r.host);
    notes.push(`${plural(rows.length, 'card')} put onto the battlefield.`);
  } else if (k === 'b196B-foresight') {
    const cards = [...lib(me)];
    const at = cards.findIndex(x => { const d = definitionFor(game, x); return !isType(d, 'Land') && manaValueOf(d) >= 3; });
    const revealed = at < 0 ? cards : cards.slice(0, at + 1);
    const hit = at < 0 ? null : revealed[at];
    notes.push(`${me.displayName} reveals ${revealed.map(x => nameOf(game, x)).join(', ') || 'nothing'}.`);
    const rest = revealed.filter(x => x !== hit);
    if (hit) move(hit.instanceId, 'exile');
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    for (const x of rest) move(x.instanceId, 'library', { position: 'bottom' });
    bindings.lastMoved = hit ? [hit.instanceId] : [];
  } else if (k === 'b196B-pay-x-lost') {
    const n = Number(bindings.b196Bx || 0);
    if (n > 0) { bindings.X = n; run([effect.make]); }
  } else if (k === 'b196B-halfheart') {
    const gob = bindings.eventCard?.instanceId || bindings.eventCard;
    const blockers = Object.entries(game.combatState?.blocks || {}).filter(([a]) => a === gob).flatMap(([, row]) => (row?.assignments || []).map(x => x.blockerId));
    if (!sacrifice(gob)) return true;
    const was = bindings.sourceId;
    for (const id of blockers) if (onField(game, id)) { bindings.sourceId = gob; bindings.__b196Bblk = id; run([{ kind: 'damage', bind: '__b196Bblk', amount: 4 }]); }
    bindings.sourceId = was;
  } else if (k === 'b196B-ooze') {
    const grime = effect.linked ? bindings.sourceId : null;
    bindings.lastCreated = [];
    run([{ kind: 'create-token', amount: 1, power: 0, toughness: 0, name: 'Ooze', typeLine: 'Token Creature \u2014 Ooze', keywords: [], colors: ['G'], oracleText: effect.rules }]);
    for (const id of bindings.lastCreated || []) { const h = onField(game, id); const g = grime && onField(game, grime); if (h && g) { h.card.b196Bgrime = grime; h.card.b196BgrimeSince = g.card.enteredTurn; } }
  } else if (k === 'b196B-mark-hurt') {
    bindings.b196Bbefore = Object.fromEntries([].concat(bindings[effect.bind] || []).map(id => [id, Number(onField(game, id)?.card.damageMarked || 0)]));
  } else if (k === 'b196B-hurt-cant-block') {
    for (const [id, before] of Object.entries(bindings.b196Bbefore || {})) {
      const h = onField(game, id);
      if (!h || Number(h.card.damageMarked || 0) <= before) continue;
      bindings.__b196Bhurt = id;
      run([{ kind: 'combat-restriction', bind: '__b196Bhurt', restriction: 'cant-block', expires: 'cleanup' }]);
    }
  } else if (k === 'b196B-helm') {
    const q = playerOf(game, bindings[effect.bind]), x = Math.max(0, Number(bindings.X || 0));
    if (!q) return true;
    let put = 0, hit = null;
    while (put < x && !hit && lib(q).length) {
      const card = lib(q)[0], creature = isType(definitionFor(game, card), 'Creature');
      bindings.__b196Bwho = q.playerId;
      run([{ kind: 'mill', scope: 'player', bind: '__b196Bwho', amount: 1 }]);
      if (gy(q).some(c => c.instanceId === card.instanceId)) { put++; if (creature) hit = card.instanceId; }
    }
    if (hit) {
      sacrifice(bindings.sourceId);
      if (gy(q).some(c => c.instanceId === hit)) move(hit, 'battlefield', { controllerId });
    }
  } else if (k === 'b196B-dawnbreak') {
    for (const id of [].concat(bindings.b196Bdawn || [])) { const h = locateCardInGame(game, id); if (h?.zone === 'graveyard') move(id, 'battlefield', { controllerId: h.card.ownerId || h.player.playerId }); }
  } else if (k === 'b196B-spark') {
    const card = lib(me)[0];
    if (!card) return true;
    if (bindings.b196Bspark) {
      const n = manaValueOf(definitionFor(game, card));
      move(card.instanceId, 'exile');
      notes.push(`${nameOf(game, card)} is exiled.`);
      if (n && onField(game, bindings[effect.bind])) run([{ kind: 'damage', bind: effect.bind, amount: n }]);
    } else run([{ kind: 'impulse', amount: 1, until: 'turn', castOnly: false, free: false, chooseBind: null, libPlayer: null }]);
  } else if (k === 'b196B-atris' || k === 'b196B-epiphany') {
    piles();
  } else if (k === 'b196B-bid') {
    const b = bindings.b196Bbid;
    if (!b) return true;
    const q = playerOf(game, b.id);
    notes.push(`${q.displayName} wins the bidding with ${b.high}.`);
    if (b.high) loseLife(b.id, b.high);
    run([{ kind: 'draw', scope: 'you', amount: 4 }], {}, b.id);
  } else if (k === 'b196B-damnations') {
    const q = playerOf(game, bindings[effect.bind]), d = bindings.b196Bdamn;
    if (!q || !d) return true;
    if (d.life) { if (d.n) loseLife(q.playerId, d.n); }
    else for (const id of fieldOf(game).filter(x => x.ctrl === q.playerId && !d.keep.includes(x.c.instanceId)).map(x => x.c.instanceId)) sacrifice(id);
  } else if (k === 'b196B-offering') {
    const o = bindings.b196Boffer || { sacs: [], picks: [] };
    const gave = o.sacs.filter(r => sacrifice(r.id)).map(r => r.pid);
    for (const pid of gave) run([{ kind: 'draw', scope: 'you', amount: 2 }], {}, pid);
    for (const r of o.picks) if (gy(playerOf(game, r.pid)).some(x => x.instanceId === r.id)) move(r.id, 'battlefield', { controllerId: r.pid });
  } else if (k === 'b196B-lorcan') {
    const id = bindings.eventCard?.instanceId || bindings.eventCard, h = id && locateCardInGame(game, id);
    if (!bindings.b196Blorcan || !h || h.zone !== 'graveyard') return true;
    const n = manaValueOf(definitionFor(game, h.card));
    if (Number(me.life || 0) < n) return true;
    if (n) loseLife(controllerId, n);
    move(id, 'battlefield', { controllerId });
    const now = onField(game, id);
    if (now) now.card.temporaryEffects = [...(now.card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: ['Warlock'], keywords: [], expires: null }];
  } else if (k === 'b196B-zimone') {
    const seen = lib(me).slice(0, 5);
    const chosen = seen.filter(x => [].concat(bindings.b196Bzimone || []).includes(x.instanceId));
    const rest = seen.filter(x => !chosen.includes(x));
    notes.push(`${me.displayName} reveals ${chosen.map(x => nameOf(game, x)).join(', ') || 'nothing'}.`);
    const lands = chosen.filter(x => isType(definitionFor(game, x), 'Land'));
    for (const x of lands) move(x.instanceId, 'battlefield', { controllerId, tapped: true });
    for (const x of chosen) if (!lands.includes(x)) move(x.instanceId, 'hand');
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    for (const x of rest) move(x.instanceId, 'library', { position: 'bottom' });
  } else if (k === 'b196B-vitriol') {
    const gone = fieldOf(game).filter(x => isType(x.d, 'Artifact') || isType(x.d, 'Enchantment') || (isType(x.d, 'Land') && !isType(x.d, 'Basic'))).map(x => x.c.instanceId);
    for (const id of gone) sacrifice(id);
    notes.push(`${plural(gone.length, 'permanent')} sacrificed.`);
    for (const [pid, ids] of Object.entries(bindings.b196Bvitriol || {})) {
      const p = playerOf(game, pid), found = ids.filter(id => lib(p).some(x => x.instanceId === id));
      if (!found.length) continue;
      for (const id of found) move(id, 'battlefield', { controllerId: pid, tapped: true });
      shuffle(p);
    }
  } else if (k === 'b196B-durin') {
    const src = onField(game, bindings.sourceId);
    if (!src || Number(src.card.counters?.quest || 0) < 6 || !sacrifice(bindings.sourceId)) return true;
    const id = bindings.b196Bdurin;
    if (id && id !== 'none' && [...hand(me), ...lib(me)].some(x => x.instanceId === id)) move(id, 'battlefield', { controllerId });
    shuffle(me);
  } else if (k === 'b196B-squire') {
    const votes = [].concat(bindings.b196Bvotes || []), tally = {};
    for (const id of votes) tally[id] = (tally[id] || 0) + 1;
    const best = Math.max(0, ...Object.values(tally));
    for (const [id, n] of Object.entries(tally)) if (n === best && gy(me).some(x => x.instanceId === id)) move(id, 'hand');
  }
  return true;
}

/** combat.js: the power and toughness of Consuming Blob and of the Ooze tokens it and Gutter Grime make. */
export function ptB196B(game, card, def, controllerOf) {
  const text = String(def?.oracleText || '');
  if (!game || !card) return null;
  const types = () => { const p = controllerOf(game, card); return ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'].filter(t => gy(p).some(c => isType(definitionFor(game, c), t))).length; };
  // Consuming Blob itself: its printed toughness "1+*" already counts as 1, so both get the number of card types.
  if (/(?:^|\n)Consuming Blob's power is equal to the number of card types among cards in your graveyard and its toughness is equal to that number plus 1/.test(text) && card.zone === 'battlefield') { const n = types(); return { power: n, toughness: n }; }
  if (!card.token) return null;
  if (/This token's power is equal to the number of card types among cards in your graveyard/.test(text)) { const n = types(); return { power: n, toughness: n + 1 }; }
  if (/This token's power and toughness are each equal to the number of slime counters on /.test(text)) {
    const g = onField(game, card.b196Bgrime);
    const n = g && g.card.enteredTurn === card.b196BgrimeSince ? Number(g.card.counters?.slime || 0) : 0;
    return { power: n, toughness: n };
  }
  return null;
}
