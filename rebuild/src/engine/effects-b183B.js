// Card rules batch 73 (agent B): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line. Choices made as the spell or
// ability resolves (by any player) are custom requirement kinds (b183B-…), gathered just before it resolves.
import { definitionFor, locateCardInGame, moveCard, enterAttackingB130C, changeControl, setTapped } from './effects.js';
import { effectivePower } from './combat.js';
import { candidatesFor } from '../game/requirements.js';
import { attach, enchantTarget, enchantSupported } from '../game/attachments.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const subOf = d => String(d?.typeLine || '').split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const hasSub = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(subOf(d)) || (/\bChangeling\b/i.test(String(d?.oracleText || '')) && isType(d, 'Creature'));
const PERMANENT = /\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const alive = game => (game.players || []).filter(p => !p.eliminated);
// Turn order starting with the active player.
const inOrder = game => { const l = alive(game); const i = Math.max(0, l.findIndex(p => p.playerId === game.activePlayerId)); return [...l.slice(i), ...l.slice(0, i)]; };
const oppsOf = (game, id) => inOrder(game).filter(p => p.playerId !== id);
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };
const nameOf = (game, c) => (c?.faceDownKind ? 'a face-down creature' : definitionFor(game, c)?.name || 'a card');
const mv = d => Number(d?.manaValue ?? d?.cmc ?? 0);
const creaturesOf = (game, p) => (p?.deck?.battlefield || []).filter(c => isType(definitionFor(game, c), 'Creature'));
const powerOf = (game, c) => Number(effectivePower(c, definitionFor(game, c), game)) || 0;
const counterOn = (game, id, counter) => Number(locateCardInGame(game, id)?.card?.counters?.[counter] || 0);
const PARTY = ['Cleric', 'Rogue', 'Warrior', 'Wizard'];

/**
 * "This artifact enters with a +1/+1 counter, a flying counter, a deathtouch counter, and a shield counter on it." (Agent's
 * Toolkit): the whole unconditional line, as [{ counter, amount: 1 }]. These lists were never put on the card. Else null.
 */
export function entryCounterListB183B(definition) {
  const m = String(definition?.oracleText || '').replace(/ ?\([^()]*\)/g, '').match(/(?:^|\n)This (?:artifact|creature|enchantment|permanent|land) enters with ((?:an? [^ ,.\n]+(?: strike)? counter(?:, and |, | and ))+an? [^ ,.\n]+(?: strike)? counter) on it\.(?=\n|$)/);
  return m ? [...m[1].matchAll(/an? ([^ ,.\n]+(?: strike)?) counter/g)].map(x => ({ counter: x[1], amount: 1 })) : null;
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB183B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  // One effect whose choices are gathered as it resolves.
  const asked = kind => done([{ kind, bind: `${kind}0` }], [{ kind, bind: `${kind}0`, label: 'choose' }]);
  let m;

  // Duneblast
  if (/^choose up to one creature\. destroy the rest$/i.test(s)) return asked('b183B-duneblast');
  // Primal Surge
  if (/^exile the top card of your library\. if it's a permanent card, you may put it onto the battlefield\. if you do, repeat this process$/i.test(s))
    return asked('b183B-surge');
  // Tasigur, the Golden Fang
  if (/^mill two cards, then return a nonland card of an opponent's choice from your graveyard to your hand$/i.test(s)) return asked('b183B-tasigur');
  // Stick Together
  if (/^each player chooses a party from among creatures they control, then sacrifices the rest$/i.test(s)) return asked('b183B-stick');
  // Sigarda's Vanguard
  if (/^choose any number of creatures with different powers\. those creatures gain double strike until end of turn$/i.test(s)) return asked('b183B-vanguard');
  // Seasons Past
  if ((m = s.match(/^return any number of cards with different mana values from your graveyard to your hand\. (put .+ on the bottom of its owner's library)$/i))) {
    const b = c(`${m[1]}.`), a = asked('b183B-seasons');
    return ok(b) && b.effects.length === 1 && b.effects[0].kind === 'self-library-nth' ? done([...a.effects, b.effects[0]], a.requirements) : null;
  }
  // Coronation of Chaos
  if (/^up to three target creatures can't block this turn\. goad them$/i.test(s)) {
    const r = c("Up to three target creatures can't block this turn.");
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'restrict-many' && r.requirements.length === 1
      ? done([...r.effects, { kind: 'b162B-goad-many', bind: r.effects[0].bind }], r.requirements) : null;
  }
  // Risk Factor
  if ((m = s.match(/^target opponent may have (.+?) deal (\d+) damage to them\. if that player doesn't, you draw three cards$/i))) {
    const d = c(`${m[1]} deals ${m[2]} damage to target opponent.`);
    return ok(d) && d.effects.length === 1 && d.effects[0].kind === 'damage' && d.requirements.length === 1
      ? done([{ kind: 'b183B-risk', fx: d.effects[0], mayBind: 'may183B' }], [...d.requirements, { kind: 'b183B-risk', bind: 'may183B', targetBind: d.requirements[0].bind, amount: Number(m[2]), label: 'damage?' }]) : null;
  }
  // Parker Luck
  if (/^two target players each reveal the top card of their library\. they each lose life equal to the mana value of the card revealed by the other player\. then they each put the card they revealed into their hand$/i.test(s)) {
    const r = c('Two target players exchange life totals.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b171C-swap-life') return null;
    return done([{ kind: 'b183B-parker', aBind: r.effects[0].aBind, bBind: r.effects[0].bBind }], r.requirements);
  }
  // Faerie Slumber Party
  if (/^return all creatures to their owners' hands\. for each opponent who controlled a creature returned this way, you create two 1\/1 blue faerie creature tokens with flying and "this token can block only creatures with flying\."$/i.test(s)) {
    const back = c("Return all creatures to their owners' hands."), tok = c('Create two 1/1 blue Faerie creature tokens with flying and "This token can block only creatures with flying."');
    return ok(back) && ok(tok) && tok.effects[0].kind === 'create-token' ? done([{ kind: 'b183B-slumber', back: back.effects, token: tok.effects[0] }]) : null;
  }
  // Smokestack / Tangle Wire
  if (/^that player sacrifices a permanent of their choice for each soot counter on this artifact$/i.test(s)) return asked('b183B-smokestack');
  if (/^that player taps an untapped artifact, creature, or land they control for each fade counter on this artifact$/i.test(s)) return asked('b183B-wire');
  // Angelic Aberration
  if (/^sacrifice any number of creatures each with base power or toughness 1 or less\. create that many 4\/4 colorless eldrazi angel creature tokens with flying and vigilance$/i.test(s)) {
    const t = c('Create a 4/4 colorless Eldrazi Angel creature token with flying and vigilance.'), a = asked('b183B-aberration');
    return ok(t) && t.effects.length === 1 && t.effects[0].kind === 'create-token' ? done([{ ...a.effects[0], token: t.effects[0] }], a.requirements) : null;
  }
  // Lena, Selfless Champion
  if ((m = s.match(/^creatures you control with power less than (.+?)'s power gain indestructible until end of turn$/i))
    && String(sourceName).toLowerCase().startsWith(m[1].toLowerCase()))
    return done([{ kind: 'b183B-lena' }]);
  // Agent's Toolkit
  if (/^(?:you may )?move a counter from this artifact onto that creature$/i.test(s)) return asked('b183B-toolkit');
  // Progenitor Exarch
  if (/^incubate 3 x times$/i.test(s)) return done([{ kind: 'b183B-incubate-x' }]);
  // Guidelight Matrix
  if (/^target mount you control becomes saddled until end of turn(?:\. activate only as a sorcery)?$/i.test(s))
    return done([{ kind: 'b183B-saddle', bind: 'mount183B' }], [{ kind: 'target', bind: 'mount183B', scope: 'target mount creature you control', label: 'target Mount you control' }]);
  // Witherbloom Command (one mode)
  if (/^target player mills three cards, then you return a land card from your graveyard to your hand$/i.test(s))
    return done([{ kind: 'mill', scope: 'target-player', amount: 3, bind: 'player0' }, { kind: 'b183B-land-back', bind: 'land183B' }],
      [{ kind: 'player', bind: 'player0', scope: 'any', label: 'Target player' }, { kind: 'b183B-land-back', bind: 'land183B', millBind: 'player0', label: 'choose' }]);
  // Desecration Demon
  if (/^any opponent may sacrifice a creature of their choice\. if a player does, tap this creature and put a \+1\/\+1 counter on it$/i.test(s))
    return asked('b183B-demon');
  // Dr. Eggman
  if (/^draw a card\. then each opponent faces a villainous choice \u2014 that player discards a card, or you may put a construct, robot, or vehicle card from your hand onto the battlefield$/i.test(s)) {
    const a = asked('b183B-eggman');
    return done([{ kind: 'draw', scope: 'you', amount: 1 }, ...a.effects], a.requirements);
  }
  // This Is How It Ends
  if (/^target creature's owner shuffles it into their library, then faces a villainous choice \u2014 they lose 5 life, or they shuffle another creature they own into their library$/i.test(s))
    return done([{ kind: 'b183B-ends', bind: 'ends183B', targetBind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }, { kind: 'b183B-ends', bind: 'ends183B', targetBind: 'target0', label: 'choose' }]);
  // Midnight Crusader Shuttle
  if (/^defending player faces a villainous choice \u2014 that player sacrifices a creature of their choice, or you gain control of a creature of your choice that player controls until end of turn\. if you gain control of a creature this way, tap it, and it's attacking that player$/i.test(s))
    return asked('b183B-shuttle');
  // Arena Rector
  if ((m = s.match(/^(you may )?exile it\. if you do, search your library for a planeswalker card, put it onto the battlefield, then shuffle$/i))) {
    const mayBind = m[1] ? 'may183B' : null;
    return done([{ kind: 'b183B-rector', bind: 'walker183B' }], [...(mayBind ? [{ kind: 'yes-no', bind: mayBind, label: 'Exile it and search for a planeswalker?' }] : []), { kind: 'b183B-rector', bind: 'walker183B', mayBind, label: 'search' }]);
  }
  // Geth, Lord of the Vault
  if (/^put target artifact or creature card with mana value x from an opponent's graveyard onto the battlefield tapped under your control\. then that player mills x cards$/i.test(s))
    return done([{ kind: 'b183B-geth', bind: 'grave0' }], [{ kind: 'graveyard-target', bind: 'grave0', scope: "target artifact or creature card with mana value x in an opponent's graveyard", label: 'artifact or creature card with mana value X' }]);
  // Launch the Fleet
  if ((m = s.match(/^(?:strive \u2014 )?until end of turn, any number of target creatures each gain "(whenever this creature attacks, create a 1\/1 white soldier creature token that's tapped and attacking\.)"$/i))) {
    const g = c(`Until end of turn, target creature gains "${m[1]}"`);
    return ok(g) && g.effects.length === 1 && g.effects[0].kind === 'grant-text' ? done([{ kind: 'b183B-fleet', bind: 'multi0', fx: g.effects[0] }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target creature', min: 0, max: 99, label: 'any number of target creatures' }]) : null;
  }
  // Valgavoth's Onslaught
  if (/^manifest dread x times, then put x \+1\/\+1 counters on each of those creatures$/i.test(s)) return asked('b183B-onslaught');
  return null;
}

// ---------------------------------------------------------------- choices (gathered just before it resolves)

export function gatherB183B(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b183B-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const row = (card, p, sub) => util.cardOption(game, card, p, sub);
  const one = (sub, who, rows, prompt, extra = {}) => ask(`${key}:${sub}`, () => ({ ...base, playerId: who.playerId, cancellable: false, kind: 'choose-one', title: `${name} \u2014 ${who.displayName}`, prompt, options: rows, ...extra }));
  const optional = (sub, who, rows, prompt, noneLabel = 'None', extra = {}) => (rows.length ? one(sub, who, rows, prompt, { allowNone: true, noneLabel, ...extra }) : null);
  const exactly = (sub, who, rows, n, prompt) => {
    const k2 = Math.min(n, rows.length);
    if (!k2) return [];
    if (k2 === rows.length) return rows.map(r => r.id);
    return ask(`${key}:${sub}`, () => ({ ...base, playerId: who.playerId, cancellable: false, kind: 'choose-many', title: `${name} \u2014 ${who.displayName}`, prompt, options: rows, min: k2, max: k2 }));
  };
  const confirm = (sub, who, prompt, yesLabel, noLabel) => !!ask(`${key}:${sub}`, () => ({ ...base, playerId: who.playerId, cancellable: false, kind: 'confirm', title: `${name} \u2014 ${who.displayName}`, prompt, yesLabel, noLabel }));
  const set = v => { bindings[req.bind] = v; return true; };
  // Pick one at a time until "done", each new pick limited to what `left` still allows.
  const repeated = (who, left, prompt) => {
    const ids = [];
    for (let i = 0; i < 100; i++) {
      const rows = left(ids);
      const pick = optional(`pick${i}`, who, rows, prompt, 'Done');
      if (!pick || !rows.some(r => r.id === pick)) break;
      ids.push(pick);
    }
    return ids;
  };

  if (k === 'b183B-duneblast') {
    const rows = alive(game).flatMap(p => creaturesOf(game, p).map(x => row(x, p, p.displayName)));
    return set(optional('keep', me, rows, 'Choose up to one creature. All the others are destroyed.') || null);
  }
  if (k === 'b183B-surge') {
    const steps = [], lib = me.deck.remainingLibrary || [];
    for (let i = 0; i < lib.length; i++) {
      const card = lib[i], d = definitionFor(game, card);
      const step = { id: card.instanceId, put: false, host: null };
      steps.push(step);
      if (!d || !PERMANENT.test(headOf(d))) break;
      if (!confirm(`may${i}`, me, `${d.name} is exiled. Put it onto the battlefield and continue?`, 'Put it onto the battlefield', 'Leave it in exile')) break;
      if (/\bAura\b/.test(subOf(d))) {
        // An Aura put onto the battlefield without being cast is attached to something it can enchant, or stays in exile.
        const phrase = enchantTarget(d);
        const rows = phrase && enchantSupported(phrase) && !/player|opponent|graveyard/.test(phrase)
          ? candidatesFor(game, { kind: 'target', scope: `target ${phrase}` }, me).filter(r => onField(game, r.id)) : [];
        if (!rows.length) break;
        step.host = rows.length === 1 ? rows[0].id : one(`host${i}`, me, rows, `Choose what ${d.name} enchants.`);
      }
      step.put = true;
    }
    return set(steps);
  }
  if (k === 'b183B-tasigur') {
    const opps = oppsOf(game, me.playerId);
    const cards = [...(me.deck.graveyard || []), ...(me.deck.remainingLibrary || []).slice(0, 2)].filter(x => !isType(definitionFor(game, x), 'Land'));
    if (!opps.length || !cards.length) return set(null);
    const who = opps.length === 1 ? opps[0] : playerOf(game, one('opp', me, opps.map(p => ({ id: p.playerId, label: p.displayName })), 'Which opponent chooses the card?')) || opps[0];
    const rows = cards.map(x => row(x, me, (me.deck.graveyard || []).includes(x) ? 'In the graveyard' : 'About to be milled'));
    return set(one('pick', who, rows, `${who.displayName}: choose a nonland card. ${me.displayName} returns it to their hand.`));
  }
  if (k === 'b183B-stick') {
    const keep = {};
    for (const p of inOrder(game)) {
      const chosen = [];
      for (const role of PARTY) {
        const rows = creaturesOf(game, p).filter(x => !x.faceDownKind && !chosen.includes(x.instanceId) && hasSub(definitionFor(game, x), role)).map(x => row(x, p, p.displayName));
        const pick = optional(`${p.playerId}:${role}`, p, rows, `${p.displayName}: choose up to one ${role} for your party.`);
        if (pick) chosen.push(pick);
      }
      keep[p.playerId] = chosen;
    }
    return set(keep);
  }
  if (k === 'b183B-vanguard') {
    const all = alive(game).flatMap(p => creaturesOf(game, p).map(x => ({ x, p })));
    const powerById = id => { const h = all.find(a => a.x.instanceId === id); return h ? powerOf(game, h.x) : null; };
    return set(repeated(me, ids => {
      const used = new Set(ids.map(powerById));
      return all.filter(a => !used.has(powerOf(game, a.x))).map(a => row(a.x, a.p, `${a.p.displayName} \u2014 power ${powerOf(game, a.x)}`));
    }, 'Choose creatures with different powers (they gain double strike).'));
  }
  if (k === 'b183B-seasons') {
    const gy = me.deck.graveyard || [], value = x => mv(definitionFor(game, x));
    return set(repeated(me, ids => {
      const used = new Set(ids.map(id => value(gy.find(x => x.instanceId === id))));
      return gy.filter(x => !used.has(value(x))).map(x => row(x, me, `Mana value ${value(x)}`));
    }, 'Return cards with different mana values to your hand.'));
  }
  if (k === 'b183B-risk') {
    const who = playerOf(game, bindings[req.targetBind]);
    if (!who) return set(false);
    return set(confirm('may', who, `Have ${name} deal ${req.amount} damage to you? If you don't, ${me.displayName} draws three cards.`, `Take ${req.amount} damage`, 'No'));
  }
  if (k === 'b183B-smokestack' || k === 'b183B-wire') {
    const who = playerOf(game, bindings.eventPlayer);
    if (!who) return set([]);
    if (k === 'b183B-smokestack') {
      const rows = (who.deck.battlefield || []).map(x => row(x, who));
      return set(exactly('sac', who, rows, counterOn(game, bindings.sourceId, 'soot'), `${who.displayName}: choose permanents to sacrifice.`));
    }
    const rows = (who.deck.battlefield || []).filter(x => !x.tapped && /\b(?:Artifact|Creature|Land)\b/.test(headOf(definitionFor(game, x)))).map(x => row(x, who));
    return set(exactly('tap', who, rows, counterOn(game, bindings.sourceId, 'fade'), `${who.displayName}: choose untapped artifacts, creatures or lands to tap.`));
  }
  if (k === 'b183B-aberration') {
    const low = d => Number(d?.power) <= 1 || Number(d?.toughness) <= 1;   // base: the printed values (as b170C reads them)
    const rows = creaturesOf(game, me).filter(x => !x.faceDownKind && low(definitionFor(game, x))).map(x => row(x, me));
    return set(rows.length ? ask(`${key}:pick`, () => ({ ...base, cancellable: false, kind: 'choose-many', title: name, prompt: 'Sacrifice any number of creatures with base power or toughness 1 or less.', options: rows, min: 0, max: rows.length })) : []);
  }
  if (k === 'b183B-toolkit') {
    const src = onField(game, bindings.sourceId);
    const kinds = src ? Object.keys(src.card.counters || {}).filter(x => Number(src.card.counters[x]) > 0) : [];
    return set(kinds.length ? optional('kind', me, kinds.map(x => ({ id: x, label: `${x} counter` })), 'You may move a counter onto that creature.', 'Don\u2019t move one') : null);
  }
  if (k === 'b183B-land-back') {
    const coming = bindings[req.millBind] === me.playerId ? (me.deck.remainingLibrary || []).slice(0, 3) : [];
    const rows = [...(me.deck.graveyard || []), ...coming].filter(x => isType(definitionFor(game, x), 'Land')).map(x => row(x, me, (me.deck.graveyard || []).includes(x) ? 'In your graveyard' : 'About to be milled'));
    return set(rows.length ? (rows.length === 1 ? rows[0].id : one('land', me, rows, 'Return which land card to your hand?')) : null);
  }
  if (k === 'b183B-demon') {
    const picks = [];
    for (const p of oppsOf(game, me.playerId)) {
      const pick = optional(p.playerId, p, creaturesOf(game, p).map(x => row(x, p)), `${p.displayName}: you may sacrifice a creature (${name} then gets tapped and a +1/+1 counter).`, 'Don\u2019t sacrifice');
      if (pick) picks.push({ playerId: p.playerId, id: pick });
    }
    return set(picks);
  }
  if (k === 'b183B-eggman') {
    // The card drawn first is offered too.
    const mine = [...(me.deck.hand || []), ...(me.deck.remainingLibrary || []).slice(0, 1)];
    const fits = x => ['Construct', 'Robot', 'Vehicle'].some(t => hasSub(definitionFor(game, x), t));
    const out = [], put = [];
    for (const p of oppsOf(game, me.playerId)) {
      const discard = confirm(`choice:${p.playerId}`, p, `${p.displayName}: discard a card, or let ${me.displayName} put a Construct, Robot or Vehicle card onto the battlefield?`, 'Discard a card', `Let ${me.displayName} put one`);
      if (discard) {
        const rows = (p.deck.hand || []).map(x => row(x, p, 'Your hand'));
        out.push({ playerId: p.playerId, discard: rows.length ? (rows.length === 1 ? rows[0].id : one(`discard:${p.playerId}`, p, rows, 'Discard which card?', { private: true })) : null });
      } else {
        const rows = mine.filter(x => fits(x) && !put.includes(x.instanceId)).map(x => row(x, me, 'Your hand'));
        const pick = optional(`put:${p.playerId}`, me, rows, 'You may put a Construct, Robot or Vehicle card onto the battlefield.', 'None', { private: true });
        if (pick) put.push(pick);
        out.push({ playerId: p.playerId, put: pick || null });
      }
    }
    return set(out);
  }
  if (k === 'b183B-ends') {
    const h = onField(game, bindings[req.targetBind]);
    const owner = h && (playerOf(game, h.card.ownerId) || h.player);
    if (!owner) return set(null);
    const others = alive(game).flatMap(p => creaturesOf(game, p).filter(x => x.instanceId !== h.card.instanceId && (x.ownerId || p.playerId) === owner.playerId).map(x => row(x, p)));
    if (confirm('choice', owner, `${owner.displayName}: lose 5 life, or shuffle another creature you own into your library?`, 'Lose 5 life', 'Shuffle another creature')) return set({ lose: true });
    return set({ lose: false, other: others.length ? (others.length === 1 ? others[0].id : one('other', owner, others, 'Shuffle which creature you own into your library?')) : null });
  }
  if (k === 'b183B-shuttle') {
    const def = playerOf(game, bindings.defendingPlayer);
    if (!def) return set(null);
    const rows = creaturesOf(game, def).map(x => row(x, def));
    const sac = confirm('choice', def, `${def.displayName}: sacrifice a creature of your choice, or let ${me.displayName} take control of one until end of turn?`, 'Sacrifice a creature', `Let ${me.displayName} take one`);
    return set({ sac, who: def.playerId, id: rows.length ? (rows.length === 1 ? rows[0].id : one('creature', sac ? def : me, rows, sac ? 'Sacrifice which creature?' : 'Gain control of which creature?')) : null });
  }
  if (k === 'b183B-rector') {
    if (req.mayBind && !bindings[req.mayBind]) return set(null);
    const rows = (me.deck.remainingLibrary || []).filter(x => isType(definitionFor(game, x), 'Planeswalker')).map(x => row(x, me, 'Library'));
    return set({ id: optional('walker', me, rows, 'Search your library for a planeswalker card.', 'None', { private: true, searchable: true }) || null });
  }
  if (k === 'b183B-onslaught') {
    const lib = me.deck.remainingLibrary || [], x = Math.max(0, Number(bindings.X || 0)), picks = [];
    for (let i = 0; i < x && lib.length > 2 * i; i++) {
      const rows = lib.slice(2 * i, 2 * i + 2).map(card => row(card, me, definitionFor(game, card)?.typeLine || ''));
      picks.push(rows.length === 1 ? rows[0].id : one(`dread${i}`, me, rows, `Manifest dread ${i + 1} of ${x}: choose one to manifest; the other goes to your graveyard.`, { private: true }));
    }
    return set(picks);
  }
  return false;
}

// ---------------------------------------------------------------- effects

export function applyB183B(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b183B-')) return false;
  const me = playerOf(game, controllerId);
  const chosen = bindings[effect.bind];
  const toZone = (id, zone, opts = {}) => moveCard(game, id, zone, { ...opts, onEvent: emitFx });
  const inZone = (id, zone) => { const z = locateCardInGame(game, id)?.zone; return z === zone || (zone === 'library' && z === 'remainingLibrary'); };
  const controls = (id, p) => { const h = onField(game, id); return !!h && (h.card.controllerId || h.player.playerId) === p.playerId; };
  const sacrifice = (id, p) => {
    if (!controls(id, p)) return false;
    const n = nameOf(game, onField(game, id).card);
    toZone(id, 'graveyard', { moveReason: 'sacrifice' });
    notes.push(`${p.displayName} sacrifices ${n}.`);
    return true;
  };
  const toHand = id => { if (!id || !inZone(id, 'graveyard')) return; const n = nameOf(game, locateCardInGame(game, id).card); toZone(id, 'hand'); notes.push(`${me.displayName} returns ${n} to their hand.`); };
  // moveCard puts no loyalty on a planeswalker it puts onto the battlefield, so it is added here.
  const arrive = (id, opts) => {
    toZone(id, 'battlefield', opts);
    const h = onField(game, id), d = h && definitionFor(game, h.card);
    if (d && isType(d, 'Planeswalker') && Number(d.loyalty) > 0) h.card.counters = { ...(h.card.counters || {}), loyalty: Number(d.loyalty) };
  };
  const shuffleLib = p => run([{ kind: 'shuffle', scope: 'you' }], null, p.playerId);
  const creatures = () => alive(game).flatMap(p => creaturesOf(game, p).map(x => x.instanceId));

  if (k === 'b183B-duneblast') {
    run([{ kind: 'destroy-many', bind: 'rest183B' }], { rest183B: creatures().filter(id => id !== chosen) });
    return true;
  }
  if (k === 'b183B-surge') {
    for (const step of chosen || []) {
      if (!inZone(step.id, 'library')) continue;
      const n = nameOf(game, locateCardInGame(game, step.id).card);
      toZone(step.id, 'exile');
      notes.push(`${me.displayName} exiles ${n}.`);
      if (!step.put || (step.host && !onField(game, step.host))) continue;
      arrive(step.id, { controllerId });
      if (step.host) attach(game, step.id, step.host);
      notes.push(`${n} enters the battlefield.`);
    }
    return true;
  }
  if (k === 'b183B-tasigur') {
    run([{ kind: 'mill', scope: 'you', amount: 2 }]);
    toHand(chosen);
    return true;
  }
  if (k === 'b183B-stick') {
    for (const p of inOrder(game)) {
      const keep = new Set(chosen?.[p.playerId] || []);
      for (const id of creaturesOf(game, p).map(x => x.instanceId)) if (!keep.has(id)) sacrifice(id, p);
    }
    return true;
  }
  if (k === 'b183B-vanguard') {
    for (const id of chosen || []) if (onField(game, id)) run([{ kind: 'grant-keyword', bind: 'vg183B', keyword: 'Double strike', enabled: true, expires: 'cleanup' }], { vg183B: id });
    return true;
  }
  if (k === 'b183B-seasons') {
    for (const id of chosen || []) toHand(id);
    return true;
  }
  if (k === 'b183B-risk') {
    if (bindings[effect.mayBind]) run([effect.fx]);
    else run([{ kind: 'draw', scope: 'you', amount: 3 }]);
    return true;
  }
  if (k === 'b183B-parker') {
    const a = playerOf(game, bindings[effect.aBind]), b = playerOf(game, bindings[effect.bBind]);
    if (!a || !b) return true;
    const ca = a.deck.remainingLibrary?.[0], cb = b.deck.remainingLibrary?.[0];
    const va = ca ? mv(definitionFor(game, ca)) : 0, vb = cb ? mv(definitionFor(game, cb)) : 0;
    for (const [p, card] of [[a, ca], [b, cb]]) if (card) notes.push(`${p.displayName} reveals ${definitionFor(game, card)?.name || 'a card'} (mana value ${mv(definitionFor(game, card))}).`);
    if (vb) run([{ kind: 'life', scope: 'you', amount: vb, deltaSign: -1 }], null, a.playerId);
    if (va) run([{ kind: 'life', scope: 'you', amount: va, deltaSign: -1 }], null, b.playerId);
    for (const card of [ca, cb]) if (card && inZone(card.instanceId, 'library')) toZone(card.instanceId, 'hand');
    return true;
  }
  if (k === 'b183B-slumber') {
    const had = oppsOf(game, controllerId).filter(p => creaturesOf(game, p).length);
    run(effect.back);
    if (had.length) run([{ ...effect.token, amount: 2 * had.length }]);
    return true;
  }
  if (k === 'b183B-smokestack') {
    const who = playerOf(game, bindings.eventPlayer);
    if (who) for (const id of chosen || []) sacrifice(id, who);
    return true;
  }
  if (k === 'b183B-wire') {
    for (const id of chosen || []) if (onField(game, id)) run([{ kind: 'tap', bind: 'wire183B' }], { wire183B: id });
    return true;
  }
  if (k === 'b183B-aberration') {
    let n = 0;
    for (const id of chosen || []) if (sacrifice(id, me)) n++;
    if (n) run([{ ...effect.token, amount: n }]);
    return true;
  }
  if (k === 'b183B-lena') {
    const src = onField(game, bindings.sourceId);
    const limit = bindings.sacrificedPower != null ? Number(bindings.sacrificedPower) || 0 : src ? powerOf(game, src.card) : 0;
    for (const id of creaturesOf(game, me).filter(x => powerOf(game, x) < limit).map(x => x.instanceId))
      run([{ kind: 'grant-keyword', bind: 'lena183B', keyword: 'Indestructible', enabled: true, expires: 'cleanup' }], { lena183B: id });
    return true;
  }
  if (k === 'b183B-toolkit') {
    const src = onField(game, bindings.sourceId);
    const id = typeof bindings.eventCard === 'string' ? bindings.eventCard : bindings.eventCard?.instanceId;
    const to = onField(game, id);
    if (!chosen || !src || !to || !(Number(src.card.counters?.[chosen]) > 0)) return true;
    src.card.counters[chosen] -= 1;
    if (!src.card.counters[chosen]) delete src.card.counters[chosen];
    run([{ kind: 'counter', bind: 'tk183B', counter: chosen, amount: 1 }], { tk183B: id });
    notes.push(`${me.displayName} moves a ${chosen} counter onto ${nameOf(game, to.card)}.`);
    return true;
  }
  if (k === 'b183B-incubate-x') {
    const x = Math.max(0, Number(bindings.X || 0));
    for (let i = 0; i < x; i++) run([{ kind: 'incubate', amount: 3 }]);
    return true;
  }
  if (k === 'b183B-saddle') {
    const h = onField(game, chosen);
    if (!h) return true;
    h.card.saddledTurn = game.turnNumber;
    h.card.saddledBy = h.card.saddledBy || [];
    notes.push(`${nameOf(game, h.card)} is saddled until end of turn.`);
    return true;
  }
  if (k === 'b183B-land-back') {
    toHand(chosen);
    return true;
  }
  if (k === 'b183B-demon') {
    let any = false;
    for (const p of chosen || []) { const q = playerOf(game, p.playerId); if (q && sacrifice(p.id, q)) any = true; }
    if (any && onField(game, bindings.sourceId)) run([{ kind: 'tap', bind: 'dd183B' }, { kind: 'counter', bind: 'dd183B', counter: '+1/+1', amount: 1 }], { dd183B: bindings.sourceId });
    return true;
  }
  if (k === 'b183B-eggman') {
    for (const step of chosen || []) {
      const p = playerOf(game, step.playerId);
      if (step.discard && p && (p.deck.hand || []).some(x => x.instanceId === step.discard))
        run([{ kind: 'discard', scope: 'you', amount: 1, cardsBind: 'eg183B' }], { eg183B: [step.discard] }, p.playerId);
      if (step.put && (me.deck.hand || []).some(x => x.instanceId === step.put)) toZone(step.put, 'battlefield', { controllerId });
    }
    return true;
  }
  if (k === 'b183B-ends') {
    const h = onField(game, bindings[effect.targetBind]);
    if (!h) return true;   // the target is gone: the spell does nothing
    const owner = playerOf(game, h.card.ownerId) || h.player;
    const intoLibrary = id => { const n = nameOf(game, locateCardInGame(game, id).card); toZone(id, 'library', { position: 'bottom' }); notes.push(`${n} is shuffled into its owner's library.`); };
    intoLibrary(h.card.instanceId);
    shuffleLib(owner);
    if (chosen?.lose) run([{ kind: 'life', scope: 'you', amount: 5, deltaSign: -1 }], null, owner.playerId);
    else if (chosen?.other && onField(game, chosen.other)) { intoLibrary(chosen.other); shuffleLib(owner); }
    return true;
  }
  if (k === 'b183B-shuttle') {
    const def = chosen && playerOf(game, chosen.who);
    if (!def || !chosen.id || !controls(chosen.id, def)) return true;
    if (chosen.sac) { sacrifice(chosen.id, def); return true; }
    changeControl(game, chosen.id, controllerId, { untilEndOfTurn: true, bindings });
    const h = onField(game, chosen.id);
    if (!h || !controls(chosen.id, me)) return true;
    setTapped(h.card, true);
    enterAttackingB130C(game, controllerId, h.card, { ...bindings, eventCard: null });
    notes.push(`${me.displayName} gains control of ${nameOf(game, h.card)}; it is attacking.`);
    return true;
  }
  if (k === 'b183B-rector') {
    const id = bindings.sourceId;
    if (!chosen || !inZone(id, 'graveyard')) return true;   // declined, or it left the graveyard
    toZone(id, 'exile');
    if (chosen.id && inZone(chosen.id, 'library')) arrive(chosen.id, { controllerId });
    shuffleLib(me);
    return true;
  }
  if (k === 'b183B-geth') {
    const h = chosen && locateCardInGame(game, chosen);
    if (!h || h.zone !== 'graveyard') return true;
    const owner = h.player;
    toZone(chosen, 'battlefield', { controllerId, tapped: true });
    const x = Math.max(0, Number(bindings.X || 0));
    if (x) run([{ kind: 'mill', scope: 'you', amount: x }], null, owner.playerId);
    return true;
  }
  if (k === 'b183B-fleet') {
    for (const id of [].concat(chosen || [])) if (onField(game, id)) run([{ ...effect.fx, bind: 'fl183B' }], { fl183B: id });
    return true;
  }
  if (k === 'b183B-onslaught') {
    const made = [];
    for (const pick of chosen || []) {
      const before = new Set((me.deck.battlefield || []).map(x => x.instanceId));
      run([{ kind: 'manifest', whose: 'you', dreadBind: 'vd183B' }], { vd183B: { manifest: pick } });
      made.push(...(me.deck.battlefield || []).filter(x => !before.has(x.instanceId)).map(x => x.instanceId));
    }
    const x = Math.max(0, Number(bindings.X || 0));
    if (x) for (const id of made) run([{ kind: 'counter', bind: 'vc183B', counter: '+1/+1', amount: x }], { vc183B: id });
    return true;
  }
  return false;
}
