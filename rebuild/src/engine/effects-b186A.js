// Card rules batch 76 (agent A, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line. Choices that depend on the game as
// the spell or ability resolves are custom requirement kinds (b186A-…), gathered just before it resolves.
//  - Endless Ranks of HYDRA (spell line beside its graveyard trigger), Defossilize (two explores), Fertilid's Favor,
//    Specimen Freighter, Syphon Soul, Mirrorweave, New Frontiers, Karona, Shadow Urchin.
//  - Duel for Dominance, Coordinated Clobbering, Reign of the Pit, Roots of Wisdom, Orzhov Charm (mode 1).
//  - Do or Die, Intrude on the Mind, Steam Augury (two piles), Blot Out, Highcliff Felidar, Stitcher Geralf.
//  - Rakdos's Return, Crosis, Ill-Gotten Gains, Recall, Decoy Gambit, Creeping Dread, Absorb Identity, Mirror-Mad Phantasm.
import { definitionFor, locateCardInGame, moveCard, copyableDef, changeControl } from './effects.js';
import { gatherB168A, applyB168A } from './effects-b168A.js';
import { shuffleLibrary } from './deck.js';
import { refreshManaSource } from './transactions.js';
import { effectivePower } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const subOf = d => String(d?.typeLine || '').split('\u2014')[1] || '';
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const CARD_TYPES = ['Artifact', 'Creature', 'Enchantment', 'Land', 'Planeswalker', 'Battle', 'Instant', 'Sorcery', 'Kindred'];
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const apnap = (game, id) => { const a = (game.players || []).filter(p => !p.eliminated), i = a.findIndex(p => p.playerId === id); return i < 0 ? a : [...a.slice(i), ...a.slice(0, i)]; };
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const controllerOf = hit => hit.card.controllerId || hit.player.playerId;
const creaturesOf = (game, p) => (p?.deck?.battlefield || []).filter(x => !x.phasedOut && isType(definitionFor(game, x), 'Creature'));
const powerOf = (game, c) => Number(effectivePower(c, definitionFor(game, c), game) || 0);
const listIds = v => [].concat(v || []).filter(Boolean);

/** Is `words` how this card names itself? */
function selfNames(sourceName) {
  const full = String(sourceName || '').toLowerCase().split(' // ')[0], short = full.split(',')[0];
  const names = [full, short, 'this creature', 'this permanent', 'self', 'selfname'];
  return w => names.includes(String(w || '').toLowerCase());
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB186A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const self = selfNames(sourceName);
  const card = String(sourceName || '').toLowerCase();
  const asked = (kind, extra = {}, before = []) => { const bind = `${kind.slice(5)}186A`; return done([{ kind, bind, ...extra }], [...before, { kind, bind, ...extra, label: 'choose' }]); };
  const player = (scope = 'opponent') => ({ kind: 'player', bind: 'player0', scope, label: `target ${scope}` });
  const target = (bind, scope, extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });

  // Endless Ranks of HYDRA: the spell's own line; the second line is a graveyard trigger, read on its own.
  if (/^for each opponent, you create a 2\/1 black villain creature token with menace\.\nwhenever your commander enters or attacks, you may pay \{1\}\{b\}\. if you do, return this card from your graveyard to your hand$/i.test(s))
    return c('For each opponent, you create a 2/1 black Villain creature token with menace.');

  if (/^return target creature card from your graveyard to the battlefield\. that creature explores, then it explores again$/i.test(s)) {
    const a = c('Return target creature card from your graveyard to the battlefield.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'return-from-graveyard') return null;
    return done([...a.effects, { kind: 'b186A-explore-twice', bind: 'explore186A', creatureBind: a.effects[0].bind }], [...a.requirements, { kind: 'b186A-explore-twice', bind: 'explore186A', label: 'explore twice' }]);
  }

  if (/^target player searches their library for a basic land card, puts it onto the battlefield tapped, then shuffles\. put two \+1\/\+1 counters on up to one target artifact or creature$/i.test(s)) {
    const a = c('Target player searches their library for a basic land card, puts it onto the battlefield tapped, then shuffles.');
    const b = c('Put two +1/+1 counters on up to one target artifact or creature.');
    return ok(a) && ok(b) && a.requirements[0]?.bind !== b.requirements[0]?.bind ? done([...a.effects, ...b.effects], [...a.requirements, ...b.requirements]) : null;
  }

  if (/^return up to two target non-spacecraft creatures to their owners' hands$/i.test(s)) {
    const a = c("Return up to two target creatures to their owners' hands.");
    if (!ok(a) || a.effects[0]?.kind !== 'bounce-many' || a.requirements.length !== 1) return null;
    return done(a.effects, [{ ...a.requirements[0], scope: 'target non-spacecraft creature' }]);
  }

  if (/^syphon soul deals 2 damage to each other player\. you gain life equal to the damage dealt this way$/i.test(s))
    return done([{ kind: 'b186A-syphon', amount: 2, sourceName }]);

  if (/^each other creature becomes a copy of target nonlegendary creature until end of turn$/i.test(s))
    return done([{ kind: 'b186A-mirrorweave', bind: 'target0' }], [target('target0', 'target nonlegendary creature')]);

  if (/^each player may search their library for up to x basic land cards and put them onto the battlefield tapped\. then each player who searched their library this way shuffles$/i.test(s))
    return done([{ kind: 'b186A-frontiers', bind: 'search186A' }],
      [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }, { kind: 'b186A-frontiers', bind: 'search186A', label: 'search' }]);

  if ((m = s.match(/^that player untaps (.+) and gains control of it$/i)) && self(m[1]))
    return done([{ kind: 'b186A-pass-around' }]);

  if (card === 'shadow urchin' && /^exile that many cards from the top of your library\. until your next end step, you may play those cards$/i.test(s))
    return done([{ kind: 'b186A-counters-impulse' }]);

  if (/^(?:coven \u2014 )?choose target creature you control and target creature you don't control\. if you control three or more creatures with different powers, put a \+1\/\+1 counter on the chosen creature you control\. then the chosen creatures fight each other$/i.test(s)) {
    const a = c("Target creature you control fights target creature you don't control.");
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'fight') return null;
    return done([{ kind: 'b186A-coven-counter', bind: a.effects[0].sourceBind }, ...a.effects], a.requirements);
  }

  if (/^tap one or two target untapped creatures you control\. they each deal damage equal to their power to target creature an opponent controls$/i.test(s)) {
    const a = c('Tap one or two target untapped creatures you control.');
    if (!ok(a) || a.effects[0]?.kind !== 'tap-many' || a.requirements.length !== 1) return null;
    return done([...a.effects, { kind: 'b186A-each-bites', bind: a.effects[0].bind, targetBind: 'target0' }], [...a.requirements, target('target0', 'target creature an opponent controls')]);
  }

  if (/^each player sacrifices a creature of their choice\. create an x\/x black demon creature token with flying, where x is the total power of the creatures sacrificed this way$/i.test(s)) {
    const a = c('Each player sacrifices a creature of their choice.');
    if (!ok(a) || a.effects[0]?.kind !== 'sacrifice-many' || a.requirements.length !== 1) return null;
    const token = c('Create a 1/1 black Demon creature token with flying.');
    return ok(token) && token.effects[0].kind === 'create-token' ? done([{ kind: 'b186A-reign', sacrifice: a.effects[0], token: token.effects[0] }], a.requirements) : null;
  }

  if (/^mill three cards, then return a land card or elf card from your graveyard to your hand\. if you can't, draw a card$/i.test(s))
    return done([{ kind: 'mill', scope: 'you', amount: 3 }, { kind: 'b186A-roots', bind: 'roots186A' }], [{ kind: 'b186A-roots', bind: 'roots186A', label: 'a land or Elf card' }]);

  if (/^return target creature you control and all auras you control attached to it to their owner's hand$/i.test(s))
    return done([{ kind: 'b186A-bounce-with-auras', bind: 'target0' }], [target('target0', 'target creature you control')]);

  if (/^separate all creatures target player controls into two piles\. destroy all creatures in the pile of that player's choice\. they can't be regenerated$/i.test(s))
    return done([{ kind: 'b186A-do-or-die', bind: 'piles186A' }], [player('player'), { kind: 'b186A-do-or-die', bind: 'piles186A', playerBind: 'player0', label: 'two piles' }]);

  if ((m = s.match(/^reveal the top five cards of your library and separate them into two piles\. an opponent chooses one of those piles\. put that pile into your hand and the other into your graveyard(\. create a 0\/0 colorless thopter artifact creature token with flying, then put a \+1\/\+1 counter on it for each card put into your graveyard this way)?$/i))) {
    let token = null;
    if (m[1]) {
      const t = c('Create a 0/0 colorless Thopter artifact creature token with flying.');
      if (!ok(t) || t.effects[0].kind !== 'create-token') return null;
      token = t.effects[0];
    }
    return asked('b186A-augury', { amount: 5, token });
  }

  if (/^target opponent exiles a creature or planeswalker they control with the greatest mana value among creatures and planeswalkers they control$/i.test(s))
    return asked('b186A-blot-out', { playerBind: 'player0' }, [player()]);

  if (/^for each opponent, choose a creature with the greatest power among creatures that player controls\. destroy those creatures$/i.test(s))
    return asked('b186A-felidar');

  if (/^each player mills three cards\. exile up to two creature cards put into graveyards this way\. create an x\/x blue zombie creature token, where x is the total power of the cards exiled this way$/i.test(s)) {
    const token = c('Create a 1/1 blue Zombie creature token.');
    return ok(token) && token.effects[0].kind === 'create-token' ? asked('b186A-geralf', { token: token.effects[0] }) : null;
  }

  if (/^rakdos's return deals x damage to target opponent or planeswalker\. that player or that planeswalker's controller discards x cards$/i.test(s)) {
    const a = c("Rakdos's Return deals X damage to target opponent or planeswalker.");
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'damage') return null;
    const spec = { kind: 'b186A-discard-x', bind: 'discard186A', targetBind: a.effects[0].bind };
    // The cards are picked before the damage: a planeswalker that the damage destroys still has a controller.
    return done([...a.effects, spec], [...a.requirements, { ...spec, label: 'discard X cards' }]);
  }

  if (/^you may pay \{2\}\{b\}\. if you do, choose a color, then that player reveals their hand and discards all cards of that color$/i.test(s)) {
    const a = c('You may pay {2}{B}. If you do, draw a card.');
    if (!ok(a) || a.effects[0]?.kind !== 'may-pay' || a.effects[0].skip !== 1) return null;
    return done([a.effects[0], { kind: 'b186A-discard-color', bind: 'color186A' }], [...a.requirements, { kind: 'b186A-discard-color', bind: 'color186A', label: 'choose a color' }]);
  }

  if (/^exile ill-gotten gains\. each player discards their hand, then returns up to three cards from their graveyard to their hand$/i.test(s)) {
    const ex = c('Exile Ill-Gotten Gains.');
    return ok(ex) && ex.effects[0].kind === 'exile-self' ? done([{ kind: 'b186A-gains', bind: 'gains186A' }, ...ex.effects], [{ kind: 'b186A-gains', bind: 'gains186A', label: 'return up to three' }]) : null;
  }

  if (/^discard x cards, then return a card from your graveyard to your hand for each card discarded this way\. exile recall$/i.test(s)) {
    const ex = c('Exile Recall.');
    return ok(ex) && ex.effects[0].kind === 'exile-self' ? done([{ kind: 'b186A-recall', bind: 'recall186A' }, ...ex.effects],
      [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }, { kind: 'b186A-recall', bind: 'recall186A', label: 'discard and return' }]) : null;
  }

  if (/^for each opponent, choose up to one target creature that player controls, then return that creature to its owner's hand unless its controller has you draw a card$/i.test(s))
    return done([{ kind: 'b186A-decoy', bind: 'picks186A', answerBind: 'decoy186A' }],
      [{ kind: 'per-opponent-up-to-one', bind: 'picks186A', filter: 'creature', label: 'up to one creature of each opponent' }, { kind: 'b186A-decoy', bind: 'decoy186A', picksBind: 'picks186A', label: 'return or draw' }]);

  if (/^each player discards a card\. each opponent who discarded a card that shares a card type with the card you discarded loses 3 life$/i.test(s))
    return asked('b186A-dread', { life: 3 });

  if (/^return target creature to its owner's hand\. you may have shapeshifters you control become copies of that creature until end of turn$/i.test(s))
    return done([{ kind: 'b186A-absorb', bind: 'target0', mayBind: 'absorb186A' }], [target('target0', 'target creature'), { kind: 'yes-no', bind: 'absorb186A', label: 'Have your Shapeshifters become copies of it until end of turn?' }]);

  if (/^this creature's owner shuffles it into their library\. if that player does, they reveal cards from the top of that library until a card named mirror-mad phantasm is revealed\. the player puts that card onto the battlefield and all other cards revealed this way into their graveyard$/i.test(s))
    return done([{ kind: 'b186A-phantasm', name: 'Mirror-Mad Phantasm' }]);

  return null;
}

/** Choices made as a b186A spell or ability resolves. */
export function gatherB186A(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b186A-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const d = card => definitionFor(game, card);
  const row = (card, p, sub) => util.cardOption(game, card, p, sub);
  const set = v => { bindings[req.bind] = v; return true; };
  const q = (id, who, decision) => ask(`${key}:${id}`, () => ({ ...base, cancellable: false, playerId: who.playerId, ...decision }));
  const one = (id, who, prompt, options) => options.length === 1 ? options[0].id : q(id, who, { kind: 'choose-one', title: name, prompt, options });
  const many = (id, who, prompt, options, min, max, extra = {}) => !options.length || !max ? [] : listIds(q(id, who, { kind: 'choose-many', title: `${name} \u2014 ${who.displayName}`, prompt, options, min, max, ...extra }));

  if (k === 'b186A-explore-twice') {
    // Each explore is decided in turn: a land goes to the hand; a nonland card stays on top or goes to the graveyard.
    const lib = me.deck.remainingLibrary || [], choices = [];
    for (let i = 0, at = 0; i < 2; i++) {
      const top = lib[at];
      if (!top || isType(d(top), 'Land')) { choices.push(false); if (top) at++; continue; }
      const toGrave = q(`explore${i}`, me, { kind: 'confirm', private: true, title: name, definitionId: top.definitionId, prompt: `Explore ${i + 1} of 2: you reveal ${nameOf(game, top)}. It is not a land, so the creature gets a +1/+1 counter. Put ${nameOf(game, top)} into your graveyard?`, yesLabel: 'Graveyard', noLabel: 'Keep on top' });
      choices.push(!!toGrave);
      if (toGrave) at++;
    }
    return set(choices);
  }
  if (k === 'b186A-frontiers') {
    const amount = Math.max(0, Math.floor(Number(bindings.X) || 0));
    if (!amount) return set({});
    return gatherB168A(game, ctx, { kind: 'b168A-each-search', bind: req.bind, amount }, bindings, ask, key, title, base, util);
  }
  if (k === 'b186A-roots') {
    // The three cards the mill is about to put there are offered too.
    const cards = [...(me.deck.graveyard || []), ...(me.deck.remainingLibrary || []).slice(0, 3)]
      .filter(x => isType(d(x), 'Land') || /\bElf\b/i.test(subOf(d(x))) || (/\bChangeling\b/.test(d(x)?.oracleText || '') && (isType(d(x), 'Creature') || isType(d(x), 'Kindred'))));
    return set(cards.length ? one('roots', me, 'Return a land or Elf card to your hand.', cards.map(x => row(x, me, 'Your graveyard after milling'))) : null);
  }
  if (k === 'b186A-do-or-die') {
    const p = playerOf(game, bindings[req.playerBind]);
    const rows = creaturesOf(game, p).map(x => row(x, p, 'Battlefield'));
    if (!rows.length) return set([]);
    const first = many('split', me, `Choose ${p.displayName}'s creatures for the first pile. The rest form the second.`, rows, 0, rows.length);
    const second = rows.map(r => r.id).filter(id => !first.includes(id));
    const list = ids => ids.map(id => rows.find(r => r.id === id)?.label).join(', ') || 'nothing';
    const which = q('pile', p, { kind: 'choose-one', title: `${name} \u2014 ${p.displayName}`, prompt: `${p.displayName}: choose the pile to be destroyed.`, options: [{ id: 'one', label: `First pile: ${list(first)}` }, { id: 'two', label: `Second pile: ${list(second)}` }] });
    return set(which === 'one' ? first : second);
  }
  if (k === 'b186A-augury') {
    const cards = (me.deck.remainingLibrary || []).slice(0, req.amount);
    if (!cards.length) return set({ one: [], two: [], take: 'one' });
    const first = many('split', me, 'These cards are revealed. Choose the cards for the first pile. The rest form the second.', cards.map(x => row(x, me, 'Top of your library')), 0, cards.length).filter(id => cards.some(x => x.instanceId === id));
    const second = cards.map(x => x.instanceId).filter(id => !first.includes(id));
    const opps = apnap(game, me.playerId).filter(p => p.playerId !== me.playerId);
    if (!opps.length) return set({ one: first, two: second, take: 'one' });
    const who = opps.length > 1 ? playerOf(game, one('opp', me, 'Which opponent chooses a pile?', opps.map(p => ({ id: p.playerId, label: p.displayName })))) || opps[0] : opps[0];
    const list = ids => ids.map(id => nameOf(game, cards.find(x => x.instanceId === id))).join(', ') || 'no cards';
    const take = q('choose', who, { kind: 'choose-one', title: name, prompt: `Choose a pile. ${me.displayName} puts it into their hand; the other goes to their graveyard.`, options: [{ id: 'one', label: `First pile: ${list(first)}` }, { id: 'two', label: `Second pile: ${list(second)}` }] });
    return set({ one: first, two: second, take: take === 'two' ? 'two' : 'one' });
  }
  if (k === 'b186A-blot-out') {
    const p = playerOf(game, bindings[req.playerBind]);
    const all = (p?.deck.battlefield || []).filter(x => !x.phasedOut && (isType(d(x), 'Creature') || isType(d(x), 'Planeswalker')));
    const mv = x => Number(d(x)?.manaValue ?? d(x)?.cmc ?? 0), most = Math.max(0, ...all.map(mv));
    const rows = all.filter(x => mv(x) === most).map(x => row(x, p, `Mana value ${most}`));
    return set(rows.length ? one('exile', p, `${p.displayName}: exile one of your creatures or planeswalkers with the greatest mana value.`, rows) : null);
  }
  if (k === 'b186A-felidar') {
    const out = [];
    for (const p of apnap(game, me.playerId).filter(x => x.playerId !== me.playerId)) {
      const all = creaturesOf(game, p);
      if (!all.length) continue;
      const most = Math.max(...all.map(x => powerOf(game, x)));
      out.push(one(`of:${p.playerId}`, me, `Choose ${p.displayName}'s creature with the greatest power to destroy.`, all.filter(x => powerOf(game, x) === most).map(x => row(x, p, `Power ${most}`))));
    }
    return set(out);
  }
  if (k === 'b186A-geralf') {
    // The three cards each player is about to mill are already fixed, so the creature cards among them can be chosen now.
    const rows = apnap(game, me.playerId).flatMap(p => (p.deck.remainingLibrary || []).slice(0, 3).filter(x => isType(d(x), 'Creature')).map(x => ({ ...row(x, p, `Milled by ${p.displayName}`) })));
    return set(many('exile', me, 'These cards are milled. Exile up to two of the creature cards.', rows, 0, Math.min(2, rows.length)));
  }
  if (k === 'b186A-discard-x') {
    const to = bindings[req.targetBind];
    const hit = locateCardInGame(game, to);
    const p = playerOf(game, to) || (hit && hit.zone === 'battlefield' ? playerOf(game, controllerOf(hit)) : null);
    const n = Math.min(Math.max(0, Math.floor(Number(bindings.X) || 0)), p?.deck.hand.length || 0);
    if (!n) return set(null);
    const hand = p.deck.hand;
    return set({ playerId: p.playerId, ids: n === hand.length ? hand.map(x => x.instanceId) : many('discard', p, `Discard ${n} card${n === 1 ? '' : 's'}.`, hand.map(x => row(x, p, 'Your hand')), n, n, { private: true }) });
  }
  if (k === 'b186A-discard-color') {
    if (bindings.mayPaid === false) return set(null);
    const names = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
    return set(q('color', me, { kind: 'choose-one', title: name, prompt: 'Choose a color.', options: Object.entries(names).map(([id, label]) => ({ id, label, mana: id })) }));
  }
  if (k === 'b186A-gains') {
    const out = {};
    for (const p of apnap(game, game.activePlayerId || me.playerId)) {
      const cards = [...(p.deck.graveyard || []), ...(p.deck.hand || [])];
      out[p.playerId] = many(`back:${p.playerId}`, p, 'Everyone discards their hand. Then return up to three cards from your graveyard to your hand.', cards.map(x => row(x, p, (p.deck.hand || []).includes(x) ? 'In hand, about to be discarded' : 'Your graveyard')), 0, Math.min(3, cards.length), { private: true });
    }
    return set(out);
  }
  if (k === 'b186A-recall') {
    const hand = (me.deck.hand || []).filter(x => x.instanceId !== bindings.sourceId);
    const n = Math.min(Math.max(0, Math.floor(Number(bindings.X) || 0)), hand.length);
    if (!n) return set({ out: [], back: [] });
    const out = n === hand.length ? hand.map(x => x.instanceId) : many('discard', me, `Discard ${n} card${n === 1 ? '' : 's'}.`, hand.map(x => row(x, me, 'Your hand')), n, n, { private: true });
    const pool = [...(me.deck.graveyard || []), ...hand.filter(x => out.includes(x.instanceId))];
    const back = pool.length <= out.length ? pool.map(x => x.instanceId) : many('back', me, `Return ${out.length} card${out.length === 1 ? '' : 's'} from your graveyard to your hand.`, pool.map(x => row(x, me, out.includes(x.instanceId) ? 'About to be discarded' : 'Your graveyard')), out.length, out.length, { private: true });
    return set({ out, back });
  }
  if (k === 'b186A-decoy') {
    const out = {};
    for (const id of Object.values(bindings[req.picksBind] || {}).filter(Boolean)) {
      const hit = onField(game, id);
      const p = hit && playerOf(game, controllerOf(hit));
      if (!p || p.playerId === me.playerId) continue;
      out[id] = !!q(`may:${id}`, p, { kind: 'confirm', title: `${name} \u2014 ${p.displayName}`, definitionId: hit.card.definitionId, prompt: `${p.displayName}: have ${me.displayName} draw a card to keep ${nameOf(game, hit.card)}?`, yesLabel: 'They draw', noLabel: 'Return it' });
    }
    return set(out);
  }
  if (k === 'b186A-dread') {
    const out = {};
    for (const p of apnap(game, game.activePlayerId || me.playerId)) {
      const hand = p.deck.hand || [];
      if (hand.length) out[p.playerId] = one(`discard:${p.playerId}`, p, `${p.displayName}: discard a card.`, hand.map(x => row(x, p, d(x)?.typeLine || '')));
    }
    return set(out);
  }
  return false;
}

/** Apply a b186A-* effect. */
export function applyB186A(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId);
  const d = card => definitionFor(game, card);
  const chosen = effect.bind ? bindings[effect.bind] : null;
  const push = r => { if (Array.isArray(r)) notes.push(...r); };
  const move = (id, to, extra = {}) => moveCard(game, id, to, { onEvent: emit, ...extra });
  const inZone = (p, zone, id) => (p?.deck?.[zone] || []).some(x => x.instanceId === id);
  const discard = (p, ids) => {
    const have = ids.filter(id => inZone(p, 'hand', id));
    if (have.length) push(run([{ kind: 'discard', scope: 'you', amount: have.length, cardsBind: 'discard186Acards' }], { discard186Acards: have }, p.playerId));
  };
  // A copy that lasts until end of turn (what Mirrorweave and Absorb Identity give).
  const becomes = (card, def) => {
    card.copyDef = { ...def, definitionId: card.definitionId };
    card.copyUntilTurn = game.turnNumber;
    const hit = onField(game, card.instanceId);
    if (hit) refreshManaSource(game, hit.player, hit.card);
  };

  switch (effect.kind) {
    case 'b186A-explore-twice': {
      for (const i of [0, 1]) push(run([{ kind: 'explore', bind: effect.creatureBind, choiceBind: `explore186A${i}` }], { [`explore186A${i}`]: !!chosen?.[i] }));
      return;
    }
    case 'b186A-syphon': {
      let total = 0;
      for (const p of apnap(game, controllerId).filter(x => x.playerId !== controllerId)) {
        bindings.damageDealt = 0;
        push(run([{ kind: 'damage', bind: 'syphon186A', amount: effect.amount, sourceName: effect.sourceName }], { syphon186A: p.playerId }));
        total += Number(bindings.damageDealt || 0);
      }
      bindings.damageDealt = total;
      if (total) push(run([{ kind: 'life', scope: 'you', amount: total, deltaSign: 1 }]));
      return;
    }
    case 'b186A-mirrorweave': {
      const t = onField(game, chosen);
      if (!t || !isType(d(t.card), 'Creature') || /\bLegendary\b/.test(d(t.card)?.typeLine || '')) return;
      const def = copyableDef(game, t.card);
      const others = (game.players || []).flatMap(p => creaturesOf(game, p)).filter(x => x !== t.card);
      for (const x of others) becomes(x, def);
      notes.push(`${others.length} other creature${others.length === 1 ? ' becomes a copy' : 's become copies'} of ${def.name} until end of turn.`);
      return;
    }
    case 'b186A-frontiers': {
      const amount = Math.max(0, Math.floor(Number(bindings.X) || 0));
      if (amount) applyB168A(game, controllerId, { kind: 'b168A-each-search', bind: effect.bind, amount, tapped: true }, bindings, notes, run, emit);
      return;
    }
    case 'b186A-pass-around': {
      const to = playerOf(game, bindings.eventPlayer), hit = onField(game, bindings.sourceId);
      if (!to || to.eliminated || !hit) return;
      push(run([{ kind: 'untap', bind: 'sourceId' }]));
      if (controllerOf(hit) === to.playerId) return;
      const moved = changeControl(game, bindings.sourceId, to.playerId, { bindings });
      moved.controlSinceTurn = game.turnNumber;
      notes.push(`${to.displayName} gains control of ${nameOf(game, moved)}.`);
      return;
    }
    case 'b186A-counters-impulse': {
      const n = Object.values(bindings.eventCounters || {}).reduce((sum, v) => sum + Math.max(0, Number(v) || 0), 0);
      if (n > 0) push(run([{ kind: 'impulse', amount: n, until: 'your-next-end', castOnly: false, free: false, chooseBind: null, libPlayer: null }]));
      return;
    }
    case 'b186A-coven-counter': {
      const powers = new Set(creaturesOf(game, me).map(x => powerOf(game, x)));
      const hit = onField(game, chosen);
      if (powers.size >= 3 && hit && controllerOf(hit) === controllerId) push(run([{ kind: 'counter', bind: effect.bind, counter: '+1/+1', amount: 1 }]));
      return;
    }
    case 'b186A-each-bites': {
      for (const id of listIds(chosen)) {
        const from = onField(game, id), to = onField(game, bindings[effect.targetBind]);
        if (!from || !to || controllerOf(from) !== controllerId) continue;
        push(run([{ kind: 'damage-from-selected-creature', sourceBind: 'bite186A', targetBind: effect.targetBind, amount: { kind: 'source-power' } }], { bite186A: id }));
      }
      return;
    }
    case 'b186A-reign': {
      const ids = Object.values(bindings[effect.sacrifice.bind] || {}).flat();
      const power = new Map(ids.map(id => [id, onField(game, id)]).filter(([, h]) => h).map(([id, h]) => [id, powerOf(game, h.card)]));
      push(run([effect.sacrifice]));
      let total = 0;
      for (const [id, p] of power) if (!onField(game, id)) total += p;
      total = Math.max(0, total);
      push(run([{ ...effect.token, power: total, toughness: total }]));
      return;
    }
    case 'b186A-roots': {
      if (chosen && inZone(me, 'graveyard', chosen)) { notes.push(`${me.displayName} returns ${nameOf(game, locateCardInGame(game, chosen).card)} to their hand.`); move(chosen, 'hand'); }
      else push(run([{ kind: 'draw', scope: 'you', amount: 1 }]));
      return;
    }
    case 'b186A-bounce-with-auras': {
      const hit = onField(game, chosen);
      if (!hit || controllerOf(hit) !== controllerId) return;
      const auras = (game.players || []).flatMap(p => p.deck.battlefield || []).filter(x => x.attachedTo === chosen && (x.controllerId || x.ownerId) === controllerId && /\bAura\b/.test(subOf(d(x)))).map(x => x.instanceId);
      for (const id of [...auras, chosen]) { const h = onField(game, id); if (!h) continue; notes.push(`${nameOf(game, h.card)} returns to its owner's hand.`); move(id, 'hand'); }
      return;
    }
    case 'b186A-do-or-die': {
      const p = bindings.player0;
      const ids = listIds(chosen).filter(id => { const h = onField(game, id); return h && controllerOf(h) === p; });
      if (ids.length) push(run([{ kind: 'destroy-many', bind: 'doomed186A', noRegen: true }], { doomed186A: ids }));
      return;
    }
    case 'b186A-augury': {
      if (!chosen) return;
      const toHand = listIds(chosen.take === 'two' ? chosen.two : chosen.one).filter(id => inZone(me, 'remainingLibrary', id));
      const toYard = listIds(chosen.take === 'two' ? chosen.one : chosen.two).filter(id => inZone(me, 'remainingLibrary', id));
      for (const id of toHand) move(id, 'hand');
      for (const id of toYard) move(id, 'graveyard');
      notes.push(`${me.displayName} puts ${toHand.length} card${toHand.length === 1 ? '' : 's'} into their hand and ${toYard.length} into their graveyard.`);
      if (effect.token) {
        push(run([effect.token]));
        const n = toYard.filter(id => inZone(me, 'graveyard', id)).length;
        if (n) push(run([{ kind: 'counter', bind: '__lastMade', counter: '+1/+1', amount: n }]));
      }
      return;
    }
    case 'b186A-blot-out': {
      const h = onField(game, chosen);
      if (h && controllerOf(h) === bindings[effect.playerBind]) { notes.push(`${nameOf(game, h.card)} is exiled.`); move(chosen, 'exile'); }
      return;
    }
    case 'b186A-felidar': {
      const ids = listIds(chosen).filter(id => onField(game, id));
      if (ids.length) push(run([{ kind: 'destroy-many', bind: 'doomed186A' }], { doomed186A: ids }));
      return;
    }
    case 'b186A-geralf': {
      const milled = new Set();
      for (const p of apnap(game, controllerId)) {
        const top = (p.deck.remainingLibrary || []).slice(0, 3).map(x => x.instanceId);
        push(run([{ kind: 'mill', scope: 'you', amount: 3 }], null, p.playerId));
        for (const id of top) if (inZone(p, 'graveyard', id)) milled.add(id);
      }
      let total = 0;
      for (const id of listIds(chosen).slice(0, 2)) {
        const h = milled.has(id) && locateCardInGame(game, id);
        if (!h || h.zone !== 'graveyard' || !isType(d(h.card), 'Creature')) continue;
        const power = Number(d(h.card)?.power) || 0;
        notes.push(`${nameOf(game, h.card)} is exiled.`);
        move(id, 'exile');
        if (locateCardInGame(game, id)?.zone === 'exile') total += power;
      }
      total = Math.max(0, total);
      push(run([{ ...effect.token, power: total, toughness: total }]));
      return;
    }
    case 'b186A-discard-x': {
      const p = chosen && playerOf(game, chosen.playerId);
      if (p) discard(p, listIds(chosen.ids));
      return;
    }
    case 'b186A-discard-color': {
      const p = playerOf(game, bindings.eventPlayer);
      if (!p || !chosen) return;
      const ids = (p.deck.hand || []).filter(x => (d(x)?.colors || []).includes(chosen)).map(x => x.instanceId);
      notes.push(`${p.displayName} reveals their hand${ids.length ? '' : ' and has nothing to discard'}.`);
      discard(p, ids);
      return;
    }
    case 'b186A-gains': {
      const players = apnap(game, game.activePlayerId || controllerId);
      for (const p of players) discard(p, (p.deck.hand || []).map(x => x.instanceId));
      for (const p of players) for (const id of listIds(chosen?.[p.playerId]).slice(0, 3)) if (inZone(p, 'graveyard', id)) { notes.push(`${p.displayName} returns ${nameOf(game, locateCardInGame(game, id).card)}.`); move(id, 'hand'); }
      return;
    }
    case 'b186A-recall': {
      const out = listIds(chosen?.out).filter(id => inZone(me, 'hand', id));
      discard(me, out);
      for (const id of listIds(chosen?.back).slice(0, out.length)) if (inZone(me, 'graveyard', id)) { notes.push(`${me.displayName} returns ${nameOf(game, locateCardInGame(game, id).card)}.`); move(id, 'hand'); }
      return;
    }
    case 'b186A-decoy': {
      const answers = bindings[effect.answerBind] || {};
      for (const [who, id] of Object.entries(chosen || {})) {
        const h = id && onField(game, id);
        if (!h || controllerOf(h) !== who || !isType(d(h.card), 'Creature')) continue;
        if (answers[id]) push(run([{ kind: 'draw', scope: 'you', amount: 1 }]));
        else { notes.push(`${nameOf(game, h.card)} returns to its owner's hand.`); move(id, 'hand'); }
      }
      return;
    }
    case 'b186A-dread': {
      const typesOf = new Map();
      for (const [pid, id] of Object.entries(chosen || {})) {
        const p = playerOf(game, pid);
        if (!inZone(p, 'hand', id)) continue;
        const def = d(p.deck.hand.find(x => x.instanceId === id));
        typesOf.set(pid, CARD_TYPES.filter(t => isType(def, t)));
        discard(p, [id]);
      }
      const mine = typesOf.get(controllerId) || [];
      for (const [pid, types] of typesOf) {
        if (pid === controllerId || !types.some(t => mine.includes(t))) continue;
        push(run([{ kind: 'life', scope: 'you', amount: effect.life, deltaSign: -1 }], null, pid));
      }
      return;
    }
    case 'b186A-absorb': {
      const t = onField(game, chosen);
      if (!t) return;
      const def = copyableDef(game, t.card);
      move(chosen, 'hand');
      notes.push(`${def.name} returns to its owner's hand.`);
      if (!bindings[effect.mayBind]) return;
      const shifters = creaturesOf(game, me).filter(x => /\bShapeshifter\b/i.test(subOf(d(x))) || /\bChangeling\b/.test(d(x)?.oracleText || ''));
      for (const x of shifters) becomes(x, def);
      if (shifters.length) notes.push(`${shifters.length} Shapeshifter${shifters.length === 1 ? ' becomes a copy' : 's become copies'} of ${def.name} until end of turn.`);
      return;
    }
    case 'b186A-phantasm': {
      const hit = onField(game, bindings.sourceId);
      if (!hit) return;
      const owner = playerOf(game, hit.card.ownerId);
      if (!owner) return;
      move(bindings.sourceId, 'library');
      shuffleLibrary(owner.deck);
      emit({ type: 'library-shuffled', playerId: owner.playerId, controllerId: owner.playerId });
      const lib = owner.deck.remainingLibrary || [];
      const at = lib.findIndex(x => d(x)?.name === effect.name);
      if (at < 0) {
        // No card of that name (a copy of the ability on another creature): every card is revealed and put into the graveyard.
        for (const id of lib.map(x => x.instanceId)) move(id, 'graveyard');
        return;
      }
      const found = lib[at].instanceId, passed = lib.slice(0, at).map(x => x.instanceId);
      move(found, 'battlefield', { controllerId: owner.playerId });
      for (const id of passed) move(id, 'graveyard');
      notes.push(`${owner.displayName} reveals ${passed.length + 1} card${passed.length ? 's' : ''} and puts ${effect.name} onto the battlefield.`);
      return;
    }
    default: return;
  }
}
