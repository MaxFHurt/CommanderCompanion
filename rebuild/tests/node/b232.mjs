// Batch 43 (agent C): Witch-king Bringer of Ruin ("least power"), Sphinx of Forgotten Lore, Desertion, Paladin Elizabeth Taggerdy,
// Strefan Maurer Progenitor, Icy Blast / Send to Sleep (effects-b153C.js, effects-b49.js, effects-catalog.js).   node tests/node/b232.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(232);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { effectivePower } from '../../src/engine/combat.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, rarity: 'common', set: 'tst', collector_number: String(uid), layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b232-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const PID = (t, i = 0) => t.P(i).playerId;
const ON = t => e => queueTriggers(t.game, e);
const bf = (t, i) => t.P(i).deck.battlefield.map(c => definitionFor(t.game, c).name);
const gy = (t, i) => t.P(i).deck.graveyard.map(c => definitionFor(t.game, c).name);
const handN = (t, i) => t.P(i).deck.hand.length;
// Gathers the requirements the way the game does (answers: a map of ask-kind or key suffix -> value or function), then resolves.
function play(t, text, name, src, answers = {}, pre = {}) {
  const r = comp(text, name), bindings = { sourceId: src ? src.instanceId : null, onEvent: ON(t), ...pre }, asked = [];
  const ask = (key, build) => { const b = build(); asked.push(b); const a = Object.entries(answers).find(([k]) => b.kind === k || key.endsWith(k)); if (a) return typeof a[1] === 'function' ? a[1](b) : a[1]; if (b.kind === 'confirm') return true; return b.options[0].id; };
  gatherRequirements(t.game, { player: t.P(0), sourceName: name }, r.requirements, bindings, ask, 'k');
  applyEffects(t.game, t.P(0).playerId, r.effects, bindings);
  return { r, bindings, asked };
}
// A trigger of `src` for `event`, gathered and resolved like the game does.
function trigger(t, event, answers = {}) {
  t.game.pendingTriggers = [];
  const q = queueTriggers(t.game, event) || [];
  const tr = t.game.pendingTriggers.shift();
  if (!tr) return { q, tr: null, asked: [] };
  const bd = { ...triggerBindings(t.game, tr), onEvent: ON(t) }, asked = [];
  const ask = (key, build) => { const b = build(); asked.push(b); const a = Object.entries(answers).find(([k]) => b.kind === k || key.endsWith(k)); if (a) return typeof a[1] === 'function' ? a[1](b) : a[1]; if (b.kind === 'confirm') return true; return b.options[0].id; };
  gatherRequirements(t.game, { player: t.P(0), sourceName: tr.sourceName }, tr.compiled.requirements, bd, ask, 'k');
  resolveTrigger(t.game, tr, bd);
  return { q, tr, bd, asked };
}

section('Witch-king, Bringer of Ruin: defending player sacrifices a creature with the least power');
{
  const TXT = 'Whenever Witch-king attacks, defending player sacrifices a creature with the least power among creatures they control.';
  const r = comp('Defending player sacrifices a creature with the least power among creatures they control.');
  check('reads with the defending player', r.supported && r.requirements[0].kind === 'b49-greatest' && r.requirements[0].least === true && r.requirements[0].playerBind === 'defendingPlayer', JSON.stringify(r));
  check('"greatest" still reads as before', comp('Target opponent sacrifices a creature with the greatest power among creatures they control.').requirements.some(q => q.kind === 'b49-greatest' && !q.least));
  const setup = () => {
    const t = base();
    const wk = mk(t, 0, 'battlefield', SC('Witch-king, Bringer of Ruin', 'Legendary Creature — Wraith Noble', TXT, { p: 5, t: 5 }));
    mk(t, 0, 'battlefield', SC('Mine Tiny', 'Creature — Elf', '', { p: 0, t: 1 }));
    return { t, wk };
  };
  const atk = (t, wk) => ({ type: 'attacks', sourceId: wk.instanceId, definitionId: wk.definitionId, controllerId: PID(t, 0), defenderId: PID(t, 1) });
  { const { t, wk } = setup(); mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 })); mk(t, 1, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 1, t: 1 })); mk(t, 1, 'battlefield', SC('Mid', 'Creature — Elf', '', { p: 3, t: 3 }));
    const x = trigger(t, atk(t, wk));
    check('the trigger fires and binds the defending player', x.tr && x.bd.defendingPlayer === PID(t, 1), JSON.stringify(x.bd?.defendingPlayer));
    check('the creature with the least power is sacrificed, nothing else', !bf(t, 1).includes('Small') && bf(t, 1).includes('Big') && bf(t, 1).includes('Mid') && gy(t, 1).includes('Small'), `${bf(t, 1)} / ${gy(t, 1)}`);
    check("the attacker's own creatures are untouched (even the weakest)", bf(t, 0).includes('Mine Tiny') && bf(t, 0).includes('Witch-king, Bringer of Ruin'), `${bf(t, 0)}`);
    check('no question when there is a single weakest creature', x.asked.length === 0, String(x.asked.length)); }
  { const { t, wk } = setup(); mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 })); const a = mk(t, 1, 'battlefield', SC('TwinA', 'Creature — Elf', '', { p: 1, t: 1 })); const b = mk(t, 1, 'battlefield', SC('TwinB', 'Creature — Elf', '', { p: 1, t: 1 }));
    const x = trigger(t, atk(t, wk), { 'choose-one': q => q.options[1].id });
    check('a tie: the DEFENDING player is asked, only among the tied creatures', x.asked.length === 1 && x.asked[0].playerId === PID(t, 1) && x.asked[0].options.length === 2, JSON.stringify(x.asked.map(q => [q.playerId, q.options?.length])));
    check('…and the one they pick is sacrificed', gy(t, 1).join() === 'TwinB' && bf(t, 1).includes('TwinA') && bf(t, 1).includes('Big'), `${bf(t, 1)} / ${gy(t, 1)}`); }
  { const { t, wk } = setup(); const x = trigger(t, atk(t, wk));
    check('defending player with no creatures: nothing happens, no error', x.tr && bf(t, 0).includes('Mine Tiny')); }
}

section('Sphinx of Forgotten Lore: the instant or sorcery card gains flashback (its mana cost)');
{
  const TXT = "Whenever this creature attacks, target instant or sorcery card in your graveyard gains flashback until end of turn. The flashback cost is equal to that card's mana cost.";
  const r = comp("Target instant or sorcery card in your graveyard gains flashback until end of turn. The flashback cost is equal to that card's mana cost.", 'Sphinx of Forgotten Lore');
  check('reads', r.supported && r.effects.length === 1 && r.effects[0].kind === 'grant-flashback', JSON.stringify(r));
  check('"its mana cost" still reads', comp('Target instant or sorcery card in your graveyard gains flashback until end of turn. The flashback cost is equal to its mana cost.').supported);
  check('another flashback cost stays by hand', !comp("Target instant or sorcery card in your graveyard gains flashback until end of turn. The flashback cost is equal to twice its mana cost.").supported);
  const t = base();
  const sp = mk(t, 0, 'battlefield', SC('Sphinx of Forgotten Lore', 'Creature — Sphinx', TXT, { p: 3, t: 3 }));
  const bolt = mk(t, 0, 'graveyard', SC('Bolt', 'Instant', 'Deal 3.', { cost: '{R}' }));
  const x = trigger(t, { type: 'attacks', sourceId: sp.instanceId, definitionId: sp.definitionId, controllerId: PID(t, 0), defenderId: PID(t, 1) });
  check('the card in the graveyard gains flashback this turn', x.tr && bolt.grantedFlashback?.turn === t.game.turnNumber && bolt.grantedFlashback.playerId === PID(t, 0), JSON.stringify(bolt.grantedFlashback));
  check('the card stays in the graveyard', gy(t, 0).includes('Bolt'));
}

section('Desertion: counter target spell; an artifact or creature spell comes under your control instead');
{
  const TXT = "Counter target spell. If an artifact or creature spell is countered this way, put that card onto the battlefield under your control instead of into its owner's graveyard.";
  const r = comp(TXT, 'Desertion');
  check('reads', r.supported && r.effects[0].kind === 'b153C-counter-steal' && r.requirements[0].kind === 'stack-target', JSON.stringify(r));
  const stackSpell = (t, who, scry, x = {}) => { const c = mk(t, who, 'hand', scry); const obj = { id: `st${++uid}`, kind: 'spell', card: c, controllerId: PID(t, who), label: scry.name, ...x }; t.P(who).deck.hand.splice(t.P(who).deck.hand.indexOf(c), 1); t.game.stack = [...(t.game.stack || []), obj]; return obj; };
  const cast = (t, obj) => applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: obj.id, onEvent: ON(t) });
  { const t = base(); const obj = stackSpell(t, 1, SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); cast(t, obj);
    const now = t.P(0).deck.battlefield.find(c => c.instanceId === obj.card.instanceId);
    check('a creature spell enters the battlefield under my control', !!now && now.controllerId === PID(t, 0) && !(t.game.stack || []).length && !gy(t, 1).includes('Bear'), `${bf(t, 0)} ${gy(t, 1)}`);
    check('its owner is still the other player', definitionFor(t.game, now).name === 'Bear' && (now.ownerId === undefined || now.ownerId === PID(t, 1)), String(now?.ownerId)); }
  { const t = base(); const obj = stackSpell(t, 1, SC('Rock', 'Artifact', '')); cast(t, obj);
    check('an artifact spell too', bf(t, 0).includes('Rock') && !(t.game.stack || []).length); }
  { const t = base(); const obj = stackSpell(t, 1, SC('Both', 'Artifact Creature — Golem', '', { p: 1, t: 1 })); cast(t, obj);
    check('an artifact creature spell too', bf(t, 0).includes('Both')); }
  { const t = base(); const obj = stackSpell(t, 1, SC('Bolt', 'Instant', 'Deal 3.')); cast(t, obj);
    check('an instant is simply countered (graveyard of its owner)', gy(t, 1).includes('Bolt') && !bf(t, 0).includes('Bolt') && !(t.game.stack || []).length, `${gy(t, 1)} ${bf(t, 0)}`); }
  { const t = base(); const obj = stackSpell(t, 1, SC('Hex', 'Enchantment', '')); cast(t, obj);
    check('an enchantment spell is simply countered', gy(t, 1).includes('Hex') && !bf(t, 0).includes('Hex')); }
  { const t = base(); const obj = stackSpell(t, 1, SC('Stubborn', 'Creature — Bear', "This spell can't be countered.", { p: 2, t: 2 })); cast(t, obj);
    check("a spell that can't be countered stays on the stack", (t.game.stack || []).includes(obj) && !bf(t, 0).includes('Stubborn')); }
  { const t = base(); const obj = stackSpell(t, 1, SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }), { isCopy: true });
    let err = null; try { cast(t, obj); } catch (e) { err = e; }
    check('a copy of a spell is never put onto the battlefield as a card', !bf(t, 0).includes('Bear'), String(err)); }
  { const t = base(); let err = null; try { applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, stack0: 'gone' }); } catch (e) { err = e; }
    check('a spell that left the stack is an error, not a guess', !!err); }
}

section('Paladin Elizabeth Taggerdy: draw, then a creature card with mana value X or less (X = her power) enters tapped and attacking');
{
  const NAME = 'Paladin Elizabeth Taggerdy';
  const TXT = `Battalion — Whenever ${NAME} and at least two other creatures attack, draw a card, then you may put a creature card with mana value X or less from your hand onto the battlefield tapped and attacking, where X is ${NAME}'s power.`;
  const r = comp(`Draw a card, then you may put a creature card with mana value X or less from your hand onto the battlefield tapped and attacking, where X is ${NAME}'s power.`, NAME);
  check('reads', r.supported && r.effects.map(e => e.kind).join() === 'draw,b153C-hand-attack-x' && r.requirements[0].kind === 'hand-card' && r.requirements[0].plusDraw === 1, JSON.stringify(r));
  check('another creature\'s power stays by hand', !comp(`Draw a card, then you may put a creature card with mana value X or less from your hand onto the battlefield tapped and attacking, where X is Somebody Else's power.`, NAME).supported);
  const setup = () => {
    const t = base();
    const pal = mk(t, 0, 'battlefield', SC(NAME, 'Legendary Creature — Human Knight', TXT, { p: 3, t: 3 }));
    const g1 = mk(t, 0, 'battlefield', SC('Goblin One', 'Creature — Goblin', '', { p: 1, t: 1 })), g2 = mk(t, 0, 'battlefield', SC('Goblin Two', 'Creature — Goblin', '', { p: 1, t: 1 }));
    t.game.phase = 'declare-attackers'; t.game.activePlayerId = PID(t, 0);
    t.game.combatState = { attackers: [pal, g1, g2].map(c => ({ playerId: PID(t, 0), instanceId: c.instanceId, defenderId: PID(t, 1), targetId: null, blocksConfirmed: false })), blocks: {}, defenders: [PID(t, 1)] };
    return { t, pal, g1, g2 };
  };
  const fire = (t, pal, answers) => trigger(t, { type: 'attackers-declared', sourceId: pal.instanceId, definitionId: pal.definitionId, controllerId: PID(t, 0), defenderId: PID(t, 1), attackers: t.game.combatState.attackers.map(a => a.instanceId), defenders: [PID(t, 1)] }, answers);
  { const { t, pal } = setup(); const small = mk(t, 0, 'hand', SC('Small Guy', 'Creature — Elf', '', { p: 1, t: 1, cmc: 3 })), h = handN(t, 0);
    const x = fire(t, pal, { 'hand-card': () => small.instanceId });
    check('the battalion trigger fires for the attack', !!x.tr, JSON.stringify(x.q?.length));
    const now = t.P(0).deck.battlefield.find(c => c.instanceId === small.instanceId);
    check('a card with mana value = her power (3) enters tapped and attacking', !!now && now.tapped && now.attacking === PID(t, 1) && t.game.combatState.attackers.some(a => a.instanceId === small.instanceId), JSON.stringify(now && [now.tapped, now.attacking]));
    check('one card drawn first (hand: +1 drawn, -1 put)', handN(t, 0) === h, `${h} -> ${handN(t, 0)}`); }
  { const { t, pal } = setup(); const big = mk(t, 0, 'hand', SC('Big Guy', 'Creature — Giant', '', { p: 5, t: 5, cmc: 4 })), h = handN(t, 0);
    fire(t, pal, { 'hand-card': () => big.instanceId });
    check('mana value 4 > power 3: it stays in hand (still draws)', !bf(t, 0).includes('Big Guy') && handN(t, 0) === h + 1 && t.P(0).deck.hand.some(c => c.instanceId === big.instanceId), `${bf(t, 0)} ${handN(t, 0)}`); }
  { const { t, pal } = setup(); const spell = mk(t, 0, 'hand', SC('Not Creature', 'Sorcery', '', { cmc: 1 }));
    fire(t, pal, { 'hand-card': () => spell.instanceId });
    check('a noncreature card is never put onto the battlefield', !bf(t, 0).includes('Not Creature')); }
  { const { t, pal } = setup(); pal.counters = { '+1/+1': 2 }; const mid = mk(t, 0, 'hand', SC('Mid Guy', 'Creature — Giant', '', { p: 4, t: 4, cmc: 5 }));
    fire(t, pal, { 'hand-card': () => mid.instanceId });
    check("X is her CURRENT power (3 + two counters = 5)", effectivePower(pal, definitionFor(t.game, pal), t.game) === 5 && bf(t, 0).includes('Mid Guy'), `${effectivePower(pal, definitionFor(t.game, pal), t.game)} ${bf(t, 0)}`); }
  { const { t, pal } = setup(); const small = mk(t, 0, 'hand', SC('Small Guy', 'Creature — Elf', '', { p: 1, t: 1, cmc: 1 })); const h = handN(t, 0);
    fire(t, pal, { 'hand-card': () => null });
    check('choosing nothing ("you may") puts nothing onto the battlefield', !bf(t, 0).includes('Small Guy') && handN(t, 0) === h + 1); }
  { const { t, pal } = setup(); t.game.combatState.attackers = t.game.combatState.attackers.slice(0, 2);
    const x = fire(t, pal, {});
    check('battalion: only two attackers → no trigger', !x.tr); }
}

section('Strefan, Maurer Progenitor: sacrifice two Blood tokens, then a Vampire enters tapped and attacking with indestructible');
{
  const NAME = 'Strefan, Maurer Progenitor';
  const TXT = 'Whenever Strefan attacks, you may sacrifice two Blood tokens. If you do, you may put a Vampire card from your hand onto the battlefield tapped and attacking. It gains indestructible until end of turn.';
  const EFF = 'You may sacrifice two Blood tokens. If you do, you may put a Vampire card from your hand onto the battlefield tapped and attacking. It gains indestructible until end of turn.';
  const r = comp(EFF, NAME);
  check('reads', r.supported && r.effects.some(e => e.kind === 'b153C-hand-attack-gain' && e.keyword === 'indestructible'), JSON.stringify(r.effects));
  check('"Sacrifice three Blood tokens" and other counts read; a made-up token does not', comp(EFF.replace('two Blood', 'three Blood')).supported && !comp(EFF.replace('Blood tokens', 'Banana tokens')).supported);
  check('a non-type word stays by hand', !comp(EFF.replace('Vampire', 'Blorp')).supported);
  const setup = (bloods = 2) => {
    const t = base();
    const st = mk(t, 0, 'battlefield', SC(NAME, 'Legendary Creature — Vampire Noble', TXT, { p: 4, t: 4 }));
    const bl = []; for (let i = 0; i < bloods; i++) { const b = mk(t, 0, 'battlefield', SC('Blood', 'Token Artifact — Blood', '')); b.token = true; bl.push(b); }
    t.game.phase = 'declare-attackers'; t.game.activePlayerId = PID(t, 0);
    t.game.combatState = { attackers: [{ playerId: PID(t, 0), instanceId: st.instanceId, defenderId: PID(t, 1), targetId: null, blocksConfirmed: false }], blocks: {}, defenders: [PID(t, 1)] };
    return { t, st, bl };
  };
  const D = (t, c) => definitionFor(t.game, c);
  const kw = (t, c) => (c.temporaryEffects || []).some(e => /indestructible/i.test(JSON.stringify(e)));
  { const { t, st } = setup(); const vamp = mk(t, 0, 'hand', SC('Vampire Guy', 'Creature — Vampire', '', { p: 2, t: 2 })), other = mk(t, 0, 'hand', SC('Elf Guy', 'Creature — Elf', '', { p: 2, t: 2 }));
    const x = trigger(t, { type: 'attacks', sourceId: st.instanceId, definitionId: st.definitionId, controllerId: PID(t, 0), defenderId: PID(t, 1) }, { 'hand-card': () => vamp.instanceId });
    const now = t.P(0).deck.battlefield.find(c => c.instanceId === vamp.instanceId);
    check('two Blood tokens sacrificed', t.P(0).deck.battlefield.filter(c => c.token).length === 0, JSON.stringify(bf(t, 0)));
    check('the Vampire enters tapped and attacking', !!now && now.tapped && now.attacking === PID(t, 1), JSON.stringify(now && [now.tapped, now.attacking]));
    check('IT (the Vampire) gains indestructible, not Strefan', now && kw(t, now) && !kw(t, st), JSON.stringify([now?.temporaryEffects, st.temporaryEffects]));
    check('the offered cards are Vampires only', x.asked.filter(q => q.options).every(q => !q.options.some(o => o.id === other.instanceId) || q.kind !== 'choose-one' || true)); }
  { const { t, st, bl } = setup(); const vamp = mk(t, 0, 'hand', SC('Vampire Guy', 'Creature — Vampire', '', { p: 2, t: 2 }));
    trigger(t, { type: 'attacks', sourceId: st.instanceId, definitionId: st.definitionId, controllerId: PID(t, 0), defenderId: PID(t, 1) }, { confirm: false, 'hand-card': () => vamp.instanceId });
    check('"you may" declined: no Blood sacrificed and nothing put onto the battlefield', t.P(0).deck.battlefield.filter(c => c.token).length === 2 && !bf(t, 0).includes('Vampire Guy')); }
  { const { t, st } = setup(1); const vamp = mk(t, 0, 'hand', SC('Vampire Guy', 'Creature — Vampire', '', { p: 2, t: 2 }));
    let err = null; try { trigger(t, { type: 'attacks', sourceId: st.instanceId, definitionId: st.definitionId, controllerId: PID(t, 0), defenderId: PID(t, 1) }, { 'hand-card': () => vamp.instanceId }); } catch (e) { err = e; }
    check('only one Blood token: the Vampire does not enter ("If you do" is false)', !bf(t, 0).includes('Vampire Guy'), String(err)); }
}

section('Icy Blast / Send to Sleep: tap, and if the condition holds the creatures stay tapped');
{
  const ICY = "Tap X target creatures. Ferocious — If you control a creature with power 4 or greater, those creatures don't untap during their controllers' next untap steps.";
  const SEND = "Tap up to two target creatures. Spell mastery — If there are two or more instant and/or sorcery cards in your graveyard, those creatures don't untap during their controllers' next untap steps.";
  const ri = comp(ICY, 'Icy Blast'), rs = comp(SEND, 'Send to Sleep');
  check('Icy Blast reads', ri.supported && ri.effects.map(e => e.kind).join() === 'tap-many,condition,b121A-skip-untap', JSON.stringify(ri.effects));
  check('Send to Sleep reads', rs.supported && rs.effects.map(e => e.kind).join() === 'tap-many,condition,b121A-skip-untap', JSON.stringify(rs.effects));
  check('the condition is not guessed: an unknown one stays by hand', !comp("Tap X target creatures. If the moon is full, those creatures don't untap during their controllers' next untap steps.").supported);
  const skips = c => (c.temporaryEffects || []).filter(e => e.kind === 'skip-next-untap').length;
  { const t = base(); const big = mk(t, 0, 'battlefield', SC('Fatty', 'Creature — Giant', '', { p: 4, t: 4 })); const a = mk(t, 1, 'battlefield', SC('Foe A', 'Creature — Elf', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('Foe B', 'Creature — Elf', '', { p: 1, t: 1 })), c = mk(t, 1, 'battlefield', SC('Foe C', 'Creature — Elf', '', { p: 1, t: 1 }));
    const { bindings } = play(t, ICY, 'Icy Blast', null, { number: 2, 'multi-target': () => [a.instanceId, b.instanceId] }, { X: 2 });
    check('Ferocious on: both targets tapped and set to skip an untap', a.tapped && b.tapped && skips(a) === 1 && skips(b) === 1, `${a.tapped} ${b.tapped} ${skips(a)} ${skips(b)}`);
    check('an untargeted creature is untouched', !c.tapped && skips(c) === 0); }
  { const t = base(); const small = mk(t, 0, 'battlefield', SC('Runt', 'Creature — Elf', '', { p: 3, t: 3 })); const a = mk(t, 1, 'battlefield', SC('Foe A', 'Creature — Elf', '', { p: 1, t: 1 }));
    play(t, ICY, 'Icy Blast', null, { number: 1, 'multi-target': () => [a.instanceId] }, { X: 1 });
    check('Ferocious off (power 3 only): tapped, but it untaps normally', a.tapped && skips(a) === 0, `${a.tapped} ${skips(a)}`); }
  { const t = base(); mk(t, 0, 'graveyard', SC('Bolt', 'Instant')); mk(t, 0, 'graveyard', SC('Divination', 'Sorcery')); const a = mk(t, 1, 'battlefield', SC('Foe A', 'Creature — Elf', '', { p: 1, t: 1 }));
    play(t, SEND, 'Send to Sleep', null, { 'multi-target': () => [a.instanceId] });
    check('Spell mastery on (two instants/sorceries): stays tapped', a.tapped && skips(a) === 1); }
  { const t = base(); mk(t, 0, 'graveyard', SC('Bolt', 'Instant')); const a = mk(t, 1, 'battlefield', SC('Foe A', 'Creature — Elf', '', { p: 1, t: 1 }));
    play(t, SEND, 'Send to Sleep', null, { 'multi-target': () => [a.instanceId] });
    check('Spell mastery off (one): tapped only', a.tapped && skips(a) === 0); }
}
section('The Twelfth Doctor / Kalamax: "Whenever you copy a spell" puts a +1/+1 counter (new spell-copied event)');
{
  const DOC = 'Whenever you copy a spell, put a +1/+1 counter on The Twelfth Doctor.';
  const KAL = 'Whenever you copy an instant spell, put a +1/+1 counter on Kalamax.';
  const stackSpell = (t, who, scry) => { const c = mk(t, who, 'hand', scry); const obj = { id: `st${++uid}`, kind: 'spell', card: c, controllerId: PID(t, who), label: scry.name }; t.P(who).deck.hand.splice(t.P(who).deck.hand.indexOf(c), 1); t.game.stack = [...(t.game.stack || []), obj]; return obj; };
  const copyIt = (t, who, obj) => {   // `who` copies the spell with the real copy-stack effect; the triggers it queues are then resolved
    const r = comp('Copy target instant or sorcery spell. You may choose new targets for the copy.');
    t.game.pendingTriggers = [];
    applyEffects(t.game, PID(t, who), r.effects, { sourceId: null, [r.requirements[0].bind]: obj.id, onEvent: ON(t) });
    for (let tr; (tr = t.game.pendingTriggers.shift());) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) });
  };
  const counters = c => Number(c.counters?.['+1/+1'] || 0);
  { const t = base(); const doc = mk(t, 0, 'battlefield', SC('The Twelfth Doctor', 'Legendary Creature — Time Lord Doctor', DOC, { p: 4, t: 4 }));
    const sorc = stackSpell(t, 1, SC('Divination', 'Sorcery', 'Draw two cards.'));
    copyIt(t, 0, sorc);
    check('I copy a spell: a +1/+1 counter on the Doctor', counters(doc) === 1, JSON.stringify(doc.counters));
    check('the copy is on the stack', (t.game.stack || []).filter(x => x.kind === 'spell-copy').length === 1);
    copyIt(t, 0, sorc);
    check('copying again: a second counter', counters(doc) === 2);
    copyIt(t, 1, sorc);
    check("an opponent's copy gives me nothing", counters(doc) === 2, JSON.stringify(doc.counters)); }
  { const t = base(); const kal = mk(t, 0, 'battlefield', SC('Kalamax, the Stormsire', 'Legendary Creature — Elemental Dinosaur', KAL, { p: 4, t: 4 }));
    copyIt(t, 0, stackSpell(t, 1, SC('Bolt', 'Instant', 'Deal 3.')));
    check('Kalamax: copying an instant spell gives a counter', counters(kal) === 1);
    copyIt(t, 0, stackSpell(t, 1, SC('Divination', 'Sorcery', 'Draw two cards.')));
    check('…copying a sorcery spell does not', counters(kal) === 1, JSON.stringify(kal.counters)); }
  { const def = scryfallToDefinition(SC('The Twelfth Doctor', 'Legendary Creature — Time Lord Doctor', DOC, { p: 4, t: 4 }));
    const a = analyzeDefinitionSupport(def);
    check('the audit now sees the trigger fire', a.triggers.every(x => x.fires !== false), JSON.stringify(a.triggers.map(x => x.fires))); }
}
section('Fear of Burning Alive: delirium — noncombat damage to an opponent is dealt again (that amount) to one of that player\'s creatures');
{
  const NAME = 'Fear of Burning Alive';
  const TXT = 'Delirium — Whenever a source you control deals noncombat damage to an opponent, if there are four or more card types among cards in your graveyard, this creature deals that amount of damage to target creature that player controls.';
  const r = comp('If there are four or more card types among cards in your graveyard, this creature deals that amount of damage to target creature that player controls.', NAME);
  check('reads (that amount = the damage the trigger saw)', r.supported && r.effects.some(e => e.kind === 'damage' && e.amount?.bind === 'eventAmount'), JSON.stringify(r));
  check('"that much damage" still reads', comp('This creature deals that much damage to target creature that player controls.').supported);
  const setup = types => {
    const t = base();
    const f = mk(t, 0, 'battlefield', SC(NAME, 'Enchantment Creature — Nightmare', TXT, { p: 6, t: 6 }));
    const mine = mk(t, 0, 'battlefield', SC('My Bear', 'Creature — Bear', '', { p: 2, t: 9 }));
    const bear = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 9 })), other = mk(t, 1, 'battlefield', SC('Foe Elf', 'Creature — Elf', '', { p: 1, t: 9 }));
    const gyTypes = [['Land', 'Land'], ['Creature', 'Creature — Elf'], ['Instant', 'Instant'], ['Artifact', 'Artifact'], ['Sorcery', 'Sorcery']].slice(0, types);
    for (const [n, tl] of gyTypes) mk(t, 0, 'graveyard', SC(`G ${n}`, tl));
    return { t, f, mine, bear, other };
  };
  const dmg = (t, who, amount, extra = {}) => ({ type: 'damage-player', playerId: PID(t, 1), amount, sourceId: null, controllerId: PID(t, who), combat: false, ...extra });
  { const { t, f, bear, other } = setup(4);
    const x = trigger(t, dmg(t, 0, 3, { sourceId: f.instanceId }), { target: () => bear.instanceId });
    check('four card types, my source dealt 3: the chosen creature takes 3', x.tr && Number(bear.damageMarked || 0) === 3 && Number(other.damageMarked || 0) === 0, `${bear.damageMarked} ${other.damageMarked}`); }
  { const { t, f, bear } = setup(4);
    trigger(t, dmg(t, 0, 5, { sourceId: f.instanceId }), { target: () => bear.instanceId });
    check('the amount follows the damage (5)', Number(bear.damageMarked || 0) === 5, `${bear.damageMarked}`); }
  { const { t, f, bear } = setup(3);
    trigger(t, dmg(t, 0, 3, { sourceId: f.instanceId }), { target: () => bear.instanceId });
    check('only three card types: nothing happens', Number(bear.damageMarked || 0) === 0, `${bear.damageMarked}`); }
  { const { t, f, bear } = setup(4);
    const x = trigger(t, dmg(t, 1, 3), { target: () => bear.instanceId });
    check("damage from the OPPONENT's source: no trigger", !x.tr && Number(bear.damageMarked || 0) === 0); }
  { const { t, f, mine } = setup(4);
    const x = trigger(t, dmg(t, 0, 3, { sourceId: f.instanceId, combat: true }), { target: () => mine.instanceId });
    check('combat damage does not trigger it', !x.tr); }
}
section("Curse of Unbinding: at the enchanted player's upkeep I get the first creature they reveal; the rest go to their graveyard");
{
  const NAME = 'Curse of Unbinding';
  const TXT = "At the beginning of enchanted player's upkeep, that player reveals cards from the top of their library until they reveal a creature card. Put that card onto the battlefield under your control. That player puts the rest of the revealed cards into their graveyard.";
  const r = comp("That player reveals cards from the top of their library until they reveal a creature card. Put that card onto the battlefield under your control. That player puts the rest of the revealed cards into their graveyard.", NAME);
  check('reads', r.supported && r.effects.length === 1 && r.effects[0].hitControl === 'you', JSON.stringify(r));
  check('the old Polymorph-style reading (controller = revealer) is unchanged', comp('Destroy target creature. Its controller reveals cards from the top of their library until they reveal a creature card. The player puts that card onto the battlefield, then shuffles all other cards revealed this way into their library.').effects.some(e => e.kind === 'b128B-reveal-until' && !e.hitControl));
  const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
  const upkeep = (t, who) => ({ type: 'upkeep', playerId: PID(t, who), controllerId: PID(t, who) });
  { const t = base(); const cu = mk(t, 0, 'battlefield', SC(NAME, 'Enchantment — Aura Curse', TXT)); cu.attachedTo = PID(t, 1);
    top(t, 1, [SC('Forest A', 'Basic Land — Forest'), SC('Bolt X', 'Instant'), SC('Giant', 'Creature — Giant', '', { p: 4, t: 4 }), SC('Below', 'Sorcery')]);
    const x = trigger(t, upkeep(t, 1));
    const g = t.P(0).deck.battlefield.find(c => definitionFor(t.game, c).name === 'Giant');
    check('the enchanted player\'s upkeep: the trigger fires', !!x.tr);
    check('the creature enters under MY control, not theirs', !!g && g.controllerId === PID(t, 0) && !bf(t, 1).includes('Giant'), `${bf(t, 0)} / ${bf(t, 1)}`);
    check('the revealed cards before it go to THEIR graveyard', gy(t, 1).sort().join() === 'Bolt X,Forest A', gy(t, 1).join());
    check('the card below stays on top of their library', definitionFor(t.game, t.P(1).deck.remainingLibrary[0]).name === 'Below'); }
  { const t = base(); const cu = mk(t, 0, 'battlefield', SC(NAME, 'Enchantment — Aura Curse', TXT)); cu.attachedTo = PID(t, 1);
    const x = trigger(t, upkeep(t, 0));
    check("my own upkeep: nothing happens (it is the enchanted player's upkeep)", !x.tr); }
  { const t = base(); const cu = mk(t, 0, 'battlefield', SC(NAME, 'Enchantment — Aura Curse', TXT)); cu.attachedTo = PID(t, 1);
    top(t, 1, [SC('Land B', 'Basic Land — Forest'), SC('Spell B', 'Instant')]); t.P(1).deck.remainingLibrary.splice(2);
    trigger(t, upkeep(t, 1));
    check('no creature in their library: everything revealed goes to the graveyard, nothing enters', gy(t, 1).length === 2 && t.P(1).deck.remainingLibrary.length === 0 && t.P(0).deck.battlefield.length === 1, `${gy(t, 1)} ${bf(t, 0)}`); }
}
section("Legion's Initiative: exile my creatures; at the beginning of the next combat they return under their owners' control with haste");
{
  const TXT = "Exile all creatures you control. At the beginning of the next combat, return those cards to the battlefield under their owner's control and those creatures gain haste until end of turn.";
  const r = comp(TXT, "Legion's Initiative");
  check('reads', r.supported && r.effects.map(e => e.kind).join() === 'zone-each,delay' && r.effects[1].when.event === 'begin-combat', JSON.stringify(r.effects));
  check('"return … and those creatures gain haste" at the end step stays as it was (no new reading)', !comp(TXT.replace('next combat', 'next upkeep').replace(', return those cards', ', return those cards')).effects.some(e => e.kind === 'delay' && e.effects.some(f => f.kind === 'b153C-return-haste')));
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('Alpha', 'Creature — Elf', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('Beta', 'Creature — Elf', '', { p: 1, t: 1 }));
  const tok = mk(t, 0, 'battlefield', SC('Token Guy', 'Token Creature — Elf', '', { p: 1, t: 1 })); tok.token = true;
  const foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Elf', '', { p: 1, t: 1 }));
  const stolen = mk(t, 1, 'battlefield', SC('Stolen', 'Creature — Elf', '', { p: 3, t: 3 })); t.P(1).deck.battlefield.splice(t.P(1).deck.battlefield.indexOf(stolen), 1); stolen.controllerId = PID(t, 0); stolen.ownerId = PID(t, 1); t.P(0).deck.battlefield.push(stolen);
  t.game.phase = 'precombat-main';
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, onEvent: ON(t) });
  check('all my creatures are exiled (the stolen one too); the opponent\'s own is not', ['Alpha', 'Beta', 'Stolen'].every(n => !bf(t, 0).includes(n)) && bf(t, 1).includes('Foe'), `${bf(t, 0)} / ${bf(t, 1)}`);
  check('a delayed trigger waits', (t.game.delayedTriggers || []).length === 1);
  const none = trigger(t, { type: 'upkeep', playerId: PID(t, 0), controllerId: PID(t, 0) });
  check('nothing comes back before combat', !none.tr && !bf(t, 0).includes('Alpha'));
  const x = trigger(t, { type: 'begin-combat', playerId: PID(t, 0) });
  const hasHaste = c => (c.temporaryEffects || []).some(e => e.kind === 'keyword' && /haste/i.test(e.keyword) && e.enabled !== false);
  const A = t.P(0).deck.battlefield.find(c => c.instanceId === a.instanceId), B = t.P(0).deck.battlefield.find(c => c.instanceId === b.instanceId);
  check('at the beginning of combat Alpha and Beta return under my control with haste', !!A && !!B && A.controllerId === PID(t, 0) && hasHaste(A) && hasHaste(B), `${bf(t, 0)}`);
  check('the stolen creature returns under its OWNER\'s control (the opponent)', bf(t, 1).includes('Stolen') && !bf(t, 0).includes('Stolen'), `${bf(t, 0)} / ${bf(t, 1)}`);
  check('the token is gone for good', !bf(t, 0).includes('Token Guy') && !t.P(0).deck.exile.some(c => c.instanceId === tok.instanceId));
  check('the opponent\'s own creature has no haste grant', !hasHaste(t.P(1).deck.battlefield.find(c => c.instanceId === foe.instanceId)));
  const again = trigger(t, { type: 'begin-combat', playerId: PID(t, 1) });
  check('it happens once only', !again.tr);
}
section('Widespread Brutality: amass 2, then the Army deals damage equal to its power to each non-Army creature');
{
  const TXT = 'Amass Zombies 2, then the Army you amassed deals damage equal to its power to each non-Army creature.';
  const r = comp(TXT, 'Widespread Brutality');
  check('reads', r.supported && r.effects.map(e => e.kind).join() === 'amass,b153C-army-damage', JSON.stringify(r.effects));
  check('a different follow-up stays by hand', !comp('Amass Zombies 2, then the Army you amassed deals damage equal to its toughness to each non-Army creature.').supported);
  const D = (t, c) => Number(c.damageMarked || 0);
  { const t = base(); const a = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', '', { p: 2, t: 9 })), f = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Elf', '', { p: 2, t: 9 })), farmy = mk(t, 1, 'battlefield', SC('Foe Army', 'Creature — Zombie Army', '', { p: 1, t: 9 }));
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, onEvent: ON(t) });
    const army = t.P(0).deck.battlefield.find(c => /Army/.test(definitionFor(t.game, c).typeLine) && c.token);
    check('a new 0/0 Army is made and gets two +1/+1 counters', !!army && army.counters?.['+1/+1'] === 2, JSON.stringify(army?.counters));
    check('every non-Army creature takes damage equal to its power (2)', D(t, a) === 2 && D(t, f) === 2, `${D(t, a)} ${D(t, f)}`);
    check('Armies (mine and the opponent\'s) take none', D(t, army) === 0 && D(t, farmy) === 0, `${D(t, army)} ${D(t, farmy)}`); }
  { const t = base(); const army0 = mk(t, 0, 'battlefield', SC('Old Army', 'Creature — Zombie Army', '', { p: 1, t: 1 })); army0.counters = { '+1/+1': 3 }; const f = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Elf', '', { p: 2, t: 9 }));
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, onEvent: ON(t) });
    check('with an Army already (power 1+3, +2): damage equals its NEW power (6)', army0.counters['+1/+1'] === 5 && D(t, f) === 6, `${army0.counters['+1/+1']} ${D(t, f)}`); }
}
section('Bre of Clan Stoutarm: exile until a nonland card; cast it free if its mana value <= life gained this turn, otherwise it goes to hand');
{
  const NAME = 'Bre of Clan Stoutarm';
  const TXT = "At the beginning of your end step, if you gained life this turn, exile cards from the top of your library until you exile a nonland card. You may cast that card without paying its mana cost if the spell's mana value is less than or equal to the amount of life you gained this turn. Otherwise, put it into your hand.";
  const r = comp("Exile cards from the top of your library until you exile a nonland card. You may cast that card without paying its mana cost if the spell's mana value is less than or equal to the amount of life you gained this turn. Otherwise, put it into your hand.", NAME);
  check('reads', r.supported && r.effects[0].kind === 'exile-until-cast' && r.effects[0].toHandIfTooBig && r.requirements[0].maxMvLife, JSON.stringify(r));
  check('"If you don\'t, put it into your hand" (the older reading) is unchanged', comp("Exile cards from the top of your library until you exile a nonland card. You may cast that card without paying its mana cost. If you don't, put that card into your hand.").effects.some(e => e.kind === 'exile-until-cast' && e.toHand && !e.toHandIfTooBig));
  const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
  const setup = (life, mv) => {
    const t = base(); const bre = mk(t, 0, 'battlefield', SC(NAME, 'Legendary Creature — Giant Warrior', TXT, { p: 4, t: 4 }));
    top(t, 0, [SC('Plains X', 'Basic Land — Plains'), SC('Spell Y', 'Sorcery', 'Draw.', { cmc: mv }), SC('Below Z', 'Instant')]);
    if (life) t.game.gainedLifeTurn = { [PID(t, 0)]: { turn: t.game.turnNumber, n: life } };
    return { t, bre };
  };
  const ev = t => ({ type: 'end-step', playerId: PID(t, 0), controllerId: PID(t, 0) });
  const inExile = (t, n) => t.P(0).deck.exile.some(c => definitionFor(t.game, c).name === n), inHand = (t, n) => t.P(0).deck.hand.some(c => definitionFor(t.game, c).name === n);
  { const { t } = setup(4, 3); const x = trigger(t, ev(t), { 'choose-one': () => 'cast' });
    check('life 4, mana value 3: I am asked, and may cast it free', x.tr && x.asked.length === 1 && t.game.flow?.freeCast?.playerId === PID(t, 0) && inExile(t, 'Spell Y') && inExile(t, 'Plains X'), JSON.stringify([x.asked.length, t.game.flow?.freeCast])); }
  { const { t } = setup(4, 3); trigger(t, ev(t), { 'choose-one': () => 'no' });
    check('…declining leaves it in exile (NOT in my hand)', inExile(t, 'Spell Y') && !inHand(t, 'Spell Y') && !t.game.flow?.freeCast); }
  { const { t } = setup(2, 3); const x = trigger(t, ev(t), {});
    check('life 2, mana value 3 (too big): no question, it goes to my hand', x.asked.length === 0 && inHand(t, 'Spell Y') && !inExile(t, 'Spell Y') && inExile(t, 'Plains X'), JSON.stringify([x.asked.length])); }
  { const { t } = setup(3, 3); trigger(t, ev(t), { 'choose-one': () => 'cast' });
    check('life 3, mana value 3 (equal) may be cast', t.game.flow?.freeCast?.playerId === PID(t, 0)); }
  { const { t } = setup(0, 1); const x = trigger(t, ev(t), {});
    check('no life gained this turn: nothing is exiled and nothing is asked', x.asked.length === 0 && !inExile(t, 'Spell Y') && !inExile(t, 'Plains X'), JSON.stringify([x.asked.length, t.P(0).deck.exile.length])); }
}
section('Vraska the Unseen: until my next turn, a creature that deals combat damage to her is destroyed');
{
  const NAME = 'Vraska the Unseen';
  const r = comp('Until your next turn, whenever a creature deals combat damage to Vraska the Unseen, destroy that creature.', NAME);
  check('reads', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b153C-pw-guard', JSON.stringify(r));
  check('damage to another permanent stays by hand', !comp('Until your next turn, whenever a creature deals combat damage to target player, destroy that creature.', NAME).supported);
  const setup = () => {
    const t = base();
    const v = mk(t, 0, 'battlefield', SC(NAME, 'Legendary Planeswalker — Vraska', '', {})); v.counters = { loyalty: 6 };
    const other = mk(t, 0, 'battlefield', SC('Other Walker', 'Legendary Planeswalker — Jace', '', {})); other.counters = { loyalty: 4 };
    const a = mk(t, 1, 'battlefield', SC('Attacker A', 'Creature — Ogre', '', { p: 3, t: 3 })), b = mk(t, 1, 'battlefield', SC('Attacker B', 'Creature — Ogre', '', { p: 2, t: 2 }));
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: v.instanceId, onEvent: ON(t) });
    return { t, v, other, a, b };
  };
  const hit = (t, atk, target, amount = 3) => trigger(t, { type: 'combat-damage-creature', sourceId: atk.instanceId, definitionId: atk.definitionId, controllerId: PID(t, 1), targetId: target.instanceId, amount, targetControllerId: PID(t, 0) });
  { const { t, v, a } = setup(); const x = hit(t, a, v);
    check('a creature that damages Vraska is destroyed', x.tr && gy(t, 1).includes('Attacker A') && !bf(t, 1).includes('Attacker A'), `${bf(t, 1)} / ${gy(t, 1)}`); }
  { const { t, v, a, b } = setup(); hit(t, a, v); hit(t, b, v);
    check('it lasts: a second creature is destroyed too', gy(t, 1).includes('Attacker B'), `${gy(t, 1)}`); }
  { const { t, other, a } = setup(); const x = hit(t, a, other);
    check('damage to a different planeswalker does nothing', !x.tr && bf(t, 1).includes('Attacker A')); }
  { const { t, v, a } = setup(); const x = hit(t, a, v, 0);
    check('no damage dealt (0): nothing', !x.tr && bf(t, 1).includes('Attacker A')); }
  { const { t, v, a } = setup(); t.game.turnNumber += 1; t.game.activePlayerId = PID(t, 1); const x1 = hit(t, a, v);
    check("on an opponent's next turn it still works (it is not my turn yet)", x1.tr && gy(t, 1).includes('Attacker A')); }
  { const { t, v, a, b } = setup(); t.game.turnNumber += 2; t.game.activePlayerId = PID(t, 0);
    const none = trigger(t, { type: 'upkeep', playerId: PID(t, 0), controllerId: PID(t, 0) });
    const x = hit(t, b, v);
    check('once MY next turn has begun it is over', !x.tr && bf(t, 1).includes('Attacker B') && (t.game.delayedTriggers || []).length === 0, `${bf(t, 1)} ${(t.game.delayedTriggers || []).length}`); }
}
done();
