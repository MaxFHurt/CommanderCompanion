// Batch 44 (agent A): Liberty Prime ("{E}{E} ." gap), Dreadhorde Arcanist, Gryff's Boon, Hive of the Eye Tyrant, Great Hall of the Biblioplex, Pumpkin Bombs,
// Yennett (effects-b154A.js).   node tests/node/b233.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(233);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, rarity: 'common', set: 'tst', collector_number: String(uid), layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b233-def-${++uid}`;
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
  gatherRequirements(t.game, { player: t.P(0), sourceName: tr.sourceName, source: { ...(locateCardInGame(t.game, tr.sourceId)?.card || {}), colors: [], typeLine: '', name: tr.sourceName } }, tr.compiled.requirements, bd, ask, 'k');
  resolveTrigger(t.game, tr, bd);
  return { q, tr, bd, asked };
}

const hasKw = (t, c, k) => cardHasKeyword(c, definitionFor(t.game, c), k, t.game);
const energy = (t, i) => Number(t.P(i).counters?.energy || 0);
const names = (t, i, z) => t.P(i).deck[z].map(c => definitionFor(t.game, c).name);
const pending = t => t.game.pendingTriggers.map(q => q.abilityText);

section('Liberty Prime: "sacrifice it unless you pay {E}{E} (reminder)" reads as an ENERGY payment');
{
  const NAME = 'Liberty Prime, Recharged';
  const TXT = 'Vigilance, trample, haste\nWhenever Liberty Prime attacks or blocks, sacrifice it unless you pay {E}{E} (two energy counters).\n{2}, {T}, Sacrifice an artifact: You get {E}{E} and draw a card.';
  const r = compileEffectText('sacrifice it unless you pay {E}{E} (two energy counters).', { sourceName: NAME });
  check('reads as may-pay energy 2 (no mana cost) + sacrifice self', r.supported && r.effects[0].kind === 'may-pay' && r.effects[0].energy === 2 && !r.effects[0].cost && r.effects[1].kind === 'sacrifice' && r.effects[1].bind === 'sourceId', JSON.stringify(r.effects));
  check('another card\'s "unless you pay {E}{E}" is an energy payment too (batch 44 review)', compileEffectText('Sacrifice it unless you pay {E}{E}.', { sourceName: 'Other Card' }).effects[0]?.energy === 2);
  const setup = e => { const t = base(); const lp = mk(t, 0, 'battlefield', SC(NAME, 'Legendary Artifact Creature — Robot', TXT, { p: 8, t: 8 })); t.P(0).counters = { ...(t.P(0).counters || {}), energy: e }; return { t, lp }; };
  const atk = (t, lp) => ({ type: 'attacks', sourceId: lp.instanceId, definitionId: lp.definitionId, controllerId: PID(t, 0), defenderId: PID(t, 1) });
  { const { t, lp } = setup(3); t.game.pendingTriggers = []; queueTriggers(t.game, atk(t, lp));
    check('the attack trigger is supported now', t.game.pendingTriggers.length === 1 && t.game.pendingTriggers[0].compiled.supported, JSON.stringify(t.game.pendingTriggers.map(q => q.compiled.unsupported)));
    const tr = t.game.pendingTriggers[0];
    applyEffects(t.game, PID(t, 0), tr.compiled.effects, { ...triggerBindings(t.game, tr), mayPaid: true });
    check('paid: Prime stays and 2 of my 3 energy are spent', bf(t, 0).includes(NAME) && energy(t, 0) === 1, `${bf(t, 0)} ${energy(t, 0)}`);
    applyEffects(t.game, PID(t, 0), tr.compiled.effects, { ...triggerBindings(t.game, tr), mayPaid: false });
    check('not paid: Prime is sacrificed, no energy spent', !bf(t, 0).includes(NAME) && energy(t, 0) === 1, `${bf(t, 0)} ${energy(t, 0)}`); }
  { const { t, lp } = setup(1); t.game.pendingTriggers = []; queueTriggers(t.game, atk(t, lp)); const tr = t.game.pendingTriggers[0];
    applyEffects(t.game, PID(t, 0), tr.compiled.effects, { ...triggerBindings(t.game, tr), mayPaid: true });
    check('only 1 energy: it cannot be paid, so Prime is sacrificed', !bf(t, 0).includes(NAME) && energy(t, 0) === 1, `${bf(t, 0)} ${energy(t, 0)}`); }
}

section('Dreadhorde Arcanist: cast target instant or sorcery with mana value <= its power from my graveyard, free, exiled afterwards');
{
  const NAME = 'Dreadhorde Arcanist';
  const TXT = "Trample\nWhenever this creature attacks, you may cast target instant or sorcery card with mana value less than or equal to this creature's power from your graveyard without paying its mana cost. If that spell would be put into your graveyard, exile it instead.";
  const eff = "you may cast target instant or sorcery card with mana value less than or equal to this creature's power from your graveyard without paying its mana cost. If that spell would be put into your graveyard, exile it instead.";
  const r = comp(eff, NAME);
  check('reads (a yes/no, the target with a power limit, and the free cast with exile-instead)', r.supported && r.requirements.length === 2 && r.effects[1].kind === 'cast-from-graveyard' && r.effects[1].free && r.effects[1].exileInstead, JSON.stringify(r));
  check('"that creature\'s power" is not read by this reader', !comp("you may cast target instant or sorcery card with mana value less than or equal to that creature's power from your graveyard without paying its mana cost.", NAME).effects.some(e => e.kind === 'condition' && e.test === 'chosen'));
  const setup = (power) => {
    const t = base(); const arc = mk(t, 0, 'battlefield', SC(NAME, 'Creature — Zombie Wizard', TXT, { p: power, t: 2 }));
    const a = mk(t, 0, 'graveyard', SC('Spell One', 'Instant', 'Draw.', { cmc: 1 })), b = mk(t, 0, 'graveyard', SC('Spell Three', 'Sorcery', 'Draw.', { cmc: 3 })), c = mk(t, 0, 'graveyard', SC('Creature Two', 'Creature — Elf', '', { cmc: 2, p: 1, t: 1 }));
    return { t, arc, a, b, c };
  };
  const atk = (t, arc) => ({ type: 'attacks', sourceId: arc.instanceId, definitionId: arc.definitionId, controllerId: PID(t, 0), defenderId: PID(t, 1) });
  { const { t, arc, a, b } = setup(2); let opts = null;
    const x = trigger(t, atk(t, arc), { 'choose-one': q => { opts = q.options.map(o => o.id); return a.instanceId; } });
    check('power 2: only the instant (mana value 1) is offered, not the sorcery (3) or the creature', x.tr && opts && opts.length === 1 && opts[0] === a.instanceId, JSON.stringify(opts));
    check('it is cast free (queued) and flagged to be exiled instead of going to the graveyard', t.game.flow?.freeCast?.instanceId === a.instanceId && a.exileInsteadOfGraveyard === true, JSON.stringify(t.game.flow?.freeCast)); }
  { const { t, arc, a, b } = setup(3); let opts = null;
    trigger(t, atk(t, arc), { 'choose-one': q => { opts = q.options.map(o => o.id); return b.instanceId; } });
    check('power 3: the sorcery (3) is offered too', opts && opts.includes(a.instanceId) && opts.includes(b.instanceId) && opts.length === 2, JSON.stringify(opts));
    check('the sorcery is cast', t.game.flow?.freeCast?.instanceId === b.instanceId); }
  { const { t, arc, a } = setup(2);
    trigger(t, atk(t, arc), { confirm: false, 'choose-one': () => a.instanceId });
    check('"you may": answering no casts nothing', !t.game.flow?.freeCast && !a.exileInsteadOfGraveyard && names(t, 0, 'graveyard').includes('Spell One')); }
  { const { t, arc, a, b, c } = setup(0);
    let err = null; try { trigger(t, atk(t, arc), {}); } catch (e) { err = e; }
    check('power 0: no legal target (the game drops the trigger), nothing is cast', err && err.name === 'NoLegalChoice' && !t.game.flow?.freeCast && !a.exileInsteadOfGraveyard, String(err)); }
}

section('Gryff\'s Boon: return this card from my graveyard to the battlefield attached to target creature');
{
  const NAME = "Gryff's Boon";
  const eff = 'Return this card from your graveyard to the battlefield attached to target creature. Activate only as a sorcery.';
  const r = comp(eff, NAME);
  check('reads with one creature target', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b154A-return-attached' && r.requirements.length === 1 && r.requirements[0].kind === 'target', JSON.stringify(r));
  check('"attached to that creature" (Dragon Wings) is still the older reading', comp('Return this card from your graveyard to the battlefield attached to that creature.').effects[0].kind === 'b114-return-attached');
  const t = base(); const boon = mk(t, 0, 'graveyard', SC(NAME, 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+0 and has flying.\n{3}{W}: Return this card from your graveyard to the battlefield attached to target creature. Activate only as a sorcery.'));
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const x = play(t, eff, NAME, boon, { 'choose-one': () => bear.instanceId });
  const now = t.P(0).deck.battlefield.find(c => c.instanceId === boon.instanceId);
  check('the Aura is on the battlefield attached to the chosen creature (an opponent\'s)', !!now && now.attachedTo === bear.instanceId && !names(t, 0, 'graveyard').includes(NAME), JSON.stringify([!!now, now?.attachedTo]));
  const t2 = base(); const boon2 = mk(t2, 0, 'graveyard', SC(NAME, 'Enchantment — Aura', ''));
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: boon2.instanceId, target0: 'gone', onEvent: ON(t2) });
  check('the creature is gone: the Aura stays in the graveyard', names(t2, 0, 'graveyard').includes(NAME) && !bf(t2, 0).includes(NAME));
}

section('Hive of the Eye Tyrant: becomes a 3/3 Beholder with menace and a quoted attack trigger until end of turn');
{
  const NAME = 'Hive of the Eye Tyrant';
  const eff = 'Until end of turn, this land becomes a 3/3 black Beholder creature with menace and "Whenever this creature attacks, exile target card from defending player\'s graveyard." It\'s still a land.';
  const r = comp(eff, NAME);
  check('reads: animate (menace) + a granted trigger text until end of turn', r.supported && r.effects.length === 2 && r.effects[0].kind === 'animate' && r.effects[0].keywords.join() === 'Menace' && r.effects[1].kind === 'grant-text' && r.effects[1].until === 'turn' && /^Whenever this creature attacks/.test(r.effects[1].texts[0]), JSON.stringify(r.effects));
  const TXT = 'If you control two or more other lands, this land enters tapped.\n{T}: Add {B}.\n{3}{B}: ' + eff;
  const t = base(); const hive = mk(t, 0, 'battlefield', SC(NAME, 'Land', TXT));
  t.game.pendingTriggers = []; queueTriggers(t.game, { type: 'attacks', sourceId: hive.instanceId, definitionId: hive.definitionId, controllerId: PID(t, 0), defenderId: PID(t, 1) });
  check('before the animation it has no attack trigger', pending(t).length === 0);
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: hive.instanceId, onEvent: ON(t) });
  check('it is a 3/3 creature with menace and still a land', /Land/.test(definitionFor(t.game, hive).typeLine) && effectivePower(hive, definitionFor(t.game, hive), t.game) === 3 && hasKw(t, hive, 'menace'));
  t.game.pendingTriggers = []; queueTriggers(t.game, { type: 'attacks', sourceId: hive.instanceId, definitionId: hive.definitionId, controllerId: PID(t, 0), defenderId: PID(t, 1) });
  check('attacking now queues the granted exile-from-graveyard trigger', pending(t).some(x => /exile target card from defending player's graveyard/.test(x)), JSON.stringify(pending(t)));
}

section('Great Hall of the Biblioplex: if it is not a creature, it becomes a 2/4 Wizard (no end date) with a quoted spell trigger');
{
  const NAME = 'Great Hall of the Biblioplex';
  const eff = 'If this land isn\'t a creature, it becomes a 2/4 Wizard creature with "Whenever you cast an instant or sorcery spell, this creature gets +1/+0 until end of turn." It\'s still a land.';
  const r = comp(eff, NAME);
  check('reads: condition (skips both), animate with no end, granted text kept', r.supported && r.effects[0].kind === 'condition' && r.effects[0].skip === 2 && r.effects[1].kind === 'animate' && !r.effects[1].expires && r.effects[2].until === 'permanent', JSON.stringify(r.effects));
  const t = base(); const hall = mk(t, 0, 'battlefield', SC(NAME, 'Land', '{T}: Add {C}.\n{5}: ' + eff));
  const go = () => applyEffects(t.game, PID(t, 0), r.effects, { sourceId: hall.instanceId, onEvent: ON(t) });
  go();
  check('now a 2/4 creature land', /Creature/.test(definitionFor(t.game, hall).typeLine) && effectivePower(hall, definitionFor(t.game, hall), t.game) === 2, definitionFor(t.game, hall).typeLine);
  const n1 = (hall.grantedText || []).length; go();
  check('a second activation while it is a creature does nothing (no second grant)', (hall.grantedText || []).length === n1 && n1 === 1, String(hall.grantedText));
  t.game.pendingTriggers = []; queueTriggers(t.game, { type: 'spell-cast', controllerId: PID(t, 0), sourceId: 'sp', definitionId: 'none', typeLine: 'Instant', colors: [] });
  check('casting an instant fires its granted trigger', pending(t).some(x => /Whenever you cast an instant or sorcery spell/.test(x)), JSON.stringify(pending(t)));
  t.game.turnNumber += 3; t.game.pendingTriggers = []; queueTriggers(t.game, { type: 'spell-cast', controllerId: PID(t, 0), sourceId: 'sp', definitionId: 'none', typeLine: 'Instant', colors: [] });
  check('and it is still a creature on a later turn (not "until end of turn")', pending(t).some(x => /Whenever you cast an instant or sorcery spell/.test(x)));
}

section('Pumpkin Bombs: draw three, fuse counter, damage = fuse counters to target opponent, THAT opponent gains control');
{
  const NAME = 'Pumpkin Bombs';
  const eff = 'Draw three cards, then put a fuse counter on this artifact. It deals damage equal to the number of fuse counters on it to target opponent. They gain control of this artifact.';
  const r = comp(eff, NAME);
  check('reads (one opponent target, give control to that player)', r.supported && r.requirements.length === 1 && r.effects.some(e => e.kind === 'damage') && r.effects.at(-1).kind === 'b101-give-control' && r.effects.at(-1).playerBind === r.requirements[0].bind, JSON.stringify(r));
  const t = base(); const pb = mk(t, 0, 'battlefield', SC(NAME, 'Artifact', '{T}, Discard two cards: ' + eff)); pb.counters = { fuse: 1 };
  const h0 = handN(t, 0), life1 = t.P(1).life;
  play(t, eff, NAME, pb, { 'choose-one': () => PID(t, 1) });
  check('I drew three and the counter went up to 2', handN(t, 0) === h0 + 3 && pb.counters.fuse === 2, `${handN(t, 0) - h0} ${JSON.stringify(pb.counters)}`);
  check('the opponent lost 2 life (the counters after the new one)', t.P(1).life === life1 - 2, `${life1} -> ${t.P(1).life}`);
  check('the opponent now controls it', bf(t, 1).includes(NAME) && !bf(t, 0).includes(NAME), `${bf(t, 0)} | ${bf(t, 1)}`);
}

section('Yennett, Cryptic Sovereign: reveal the top card; cast it free if its mana value is odd, otherwise (or if I decline) draw it');
{
  const NAME = 'Yennett, Cryptic Sovereign';
  const eff = "Reveal the top card of your library. You may cast it without paying its mana cost if its mana value is odd. If you don't cast it, draw a card.";
  const r = comp(eff, NAME);
  check('reads', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b154A-reveal-cast' && r.requirements[0].parity === 'odd', JSON.stringify(r));
  const top = (t, spec) => { const lib = t.P(0).deck.remainingLibrary; const c = mk(t, 0, 'library', spec); lib.splice(lib.indexOf(c), 1); lib.unshift(c); return c; };
  const inHand = (t, c) => t.P(0).deck.hand.some(x => x.instanceId === c.instanceId);
  { const t = base(); const c = top(t, SC('Odd Spell', 'Sorcery', 'Draw.', { cmc: 3 })); const y = mk(t, 0, 'battlefield', SC(NAME, 'Creature — Human', '', { p: 3, t: 3 })); const x = play(t, eff, NAME, y, { 'choose-one': () => 'cast' });
    check('odd (3): I am asked, say yes: it is cast free from exile and not drawn', x.asked.length === 1 && t.game.flow?.freeCast?.instanceId === c.instanceId && !inHand(t, c), JSON.stringify([x.asked.length, t.game.flow?.freeCast])); }
  { const t = base(); const c = top(t, SC('Odd Spell', 'Sorcery', 'Draw.', { cmc: 3 })); const y = mk(t, 0, 'battlefield', SC(NAME, 'Creature — Human', '', { p: 3, t: 3 })); const x = play(t, eff, NAME, y, { 'choose-one': () => 'no' });
    check('odd (3), I decline: I draw it (a single draw)', !t.game.flow?.freeCast && inHand(t, c), JSON.stringify([!!t.game.flow?.freeCast, inHand(t, c)])); }
  { const t = base(); const c = top(t, SC('Even Spell', 'Sorcery', 'Draw.', { cmc: 2 })); const y = mk(t, 0, 'battlefield', SC(NAME, 'Creature — Human', '', { p: 3, t: 3 })); const x = play(t, eff, NAME, y, {});
    check('even (2): not asked, I draw it', x.asked.length === 0 && !t.game.flow?.freeCast && inHand(t, c), JSON.stringify([x.asked.length, inHand(t, c)])); }
  { const t = base(); const c = top(t, SC('Zero Land', 'Basic Land — Forest', '', { cmc: 0 })); const y = mk(t, 0, 'battlefield', SC(NAME, 'Creature — Human', '', { p: 3, t: 3 })); const x = play(t, eff, NAME, y, {});
    check('a land (mana value 0, even): not asked, I draw it', x.asked.length === 0 && inHand(t, c)); }
  { const t = base(); const c = top(t, SC('One Land', 'Land', '', { cmc: 1 })); const y = mk(t, 0, 'battlefield', SC(NAME, 'Creature — Human', '', { p: 3, t: 3 })); const x = play(t, eff, NAME, y, {});
    check('a land can never be cast: not asked, I draw it', x.asked.length === 0 && !t.game.flow?.freeCast && inHand(t, c)); }
}

section('Beatrix / Battlefield Improvisation: attach any number of my Equipment to the creature (only those chosen, only creatures)');
{
  const eff1 = 'you may attach any number of Equipment you control to target creature you control.';
  const eff2 = 'Target creature gets +2/+2 until end of turn. If that creature is attacking, you may attach any number of Equipment you control to it.';
  const r1 = comp(eff1, 'Beatrix, Loyal General'), r2 = comp(eff2, 'Battlefield Improvisation');
  check('both read, the Equipment are picked as it resolves', r1.supported && r2.supported && r1.requirements[1].kind === 'b154A-pick-equipment' && r2.effects[0].kind === 'pump' && r2.effects[1].onlyAttacking, JSON.stringify([r1.effects, r2.effects]));
  check('"attach target Equipment" (one) is untouched: still the older reading', !/b154A/.test(JSON.stringify(comp('Attach target Equipment you control to target creature you control.').effects)));
  const setup = () => { const t = base(); const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), e1 = mk(t, 0, 'battlefield', SC('Sword One', 'Artifact — Equipment', 'Equip {1}')), e2 = mk(t, 0, 'battlefield', SC('Sword Two', 'Artifact — Equipment', 'Equip {1}')), e3 = mk(t, 0, 'battlefield', SC('Sword Three', 'Artifact — Equipment', 'Equip {1}')), rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
    const theirs = mk(t, 1, 'battlefield', SC('Their Sword', 'Artifact — Equipment', 'Equip {1}')); return { t, bear, e1, e2, e3, rock, theirs }; };
  { const { t, bear, e1, e2, e3, rock, theirs } = setup(); let opts = null;
    play(t, eff1, 'Beatrix, Loyal General', null, { 'choose-one': () => bear.instanceId, 'choose-many': q => { opts = q.options.map(o => o.id); return [e1.instanceId, e3.instanceId]; } });
    check('only my Equipment are offered (not the Rock, not theirs)', opts && opts.length === 3 && !opts.includes(rock.instanceId) && !opts.includes(theirs.instanceId), JSON.stringify(opts));
    check('the two chosen are attached to the Bear, the third is not', e1.attachedTo === bear.instanceId && e3.attachedTo === bear.instanceId && !e2.attachedTo, JSON.stringify([e1.attachedTo, e2.attachedTo, e3.attachedTo])); }
  { const { t, bear, e1 } = setup(); play(t, eff1, 'Beatrix, Loyal General', null, { 'choose-one': () => bear.instanceId, 'choose-many': () => [] });
    check('"any number": choosing none attaches nothing', !e1.attachedTo); }
  { const { t, bear, e1, e2 } = setup(); t.game.combatState = { attackers: [{ playerId: PID(t, 0), instanceId: bear.instanceId, defenderId: PID(t, 1), targetId: null, blocksConfirmed: false }], blocks: {}, defenders: [PID(t, 1)] };
    const x = play(t, eff2, 'Battlefield Improvisation', null, { 'choose-one': () => bear.instanceId, 'choose-many': () => [e1.instanceId, e2.instanceId] });
    check('attacking: +2/+2 and both Equipment attached', effectivePower(bear, definitionFor(t.game, bear), t.game) === 4 && e1.attachedTo === bear.instanceId && e2.attachedTo === bear.instanceId, JSON.stringify([e1.attachedTo, e2.attachedTo])); }
  { const { t, bear, e1 } = setup(); const x = play(t, eff2, 'Battlefield Improvisation', null, { 'choose-one': () => bear.instanceId, 'choose-many': () => [e1.instanceId] });
    check('NOT attacking: +2/+2 only, nothing asked, nothing attached', effectivePower(bear, definitionFor(t.game, bear), t.game) === 4 && !e1.attachedTo && !x.asked.some(q => q.kind === 'choose-many'), JSON.stringify(x.asked.map(q => q.kind))); }
}
section('Confiscation Coup: get four energy, then I may pay energy equal to its mana value; if I do, I gain control');
{
  const NAME = 'Confiscation Coup';
  const eff = 'Choose target artifact or creature. You get {E}{E}{E}{E} (four energy counters), then you may pay an amount of {E} equal to that permanent\'s mana value. If you do, gain control of it.';
  const r = comp(eff, NAME);
  check('reads (target, +4 energy, a pay question as it resolves, then the control change)', r.supported && r.effects.map(e => e.kind).join() === 'player-counter,b154A-energy-control' && r.requirements.length === 2, JSON.stringify(r));
  const setup = (e0, mv) => { const t = base(); t.P(0).counters = { ...(t.P(0).counters || {}), energy: e0 }; const big = mk(t, 1, 'battlefield', SC('Their Golem', 'Artifact Creature — Golem', '', { p: 3, t: 3, cmc: mv })); return { t, big }; };
  { const { t, big } = setup(2, 5); const x = play(t, eff, NAME, null, { 'choose-one': q => q.options.some(o => o.id === 'pay') ? 'pay' : big.instanceId });
    check('2 + 4 = 6 energy, pay 5: I control it and have 1 left', bf(t, 0).includes('Their Golem') && energy(t, 0) === 1, `${bf(t, 0)} ${energy(t, 0)}`); }
  { const { t, big } = setup(0, 5); const x = play(t, eff, NAME, null, { 'choose-one': q => q.options.some(o => o.id === 'pay') ? 'pay' : big.instanceId });
    check('4 energy < mana value 5: not asked, no control, I keep the 4', !bf(t, 0).includes('Their Golem') && energy(t, 0) === 4 && !x.asked.some(q => q.options.some(o => o.id === 'pay')), `${bf(t, 0)} ${energy(t, 0)}`); }
  { const { t, big } = setup(2, 5); play(t, eff, NAME, null, { 'choose-one': q => q.options.some(o => o.id === 'pay') ? 'no' : big.instanceId });
    check('I decline: no control, all 6 energy kept', !bf(t, 0).includes('Their Golem') && energy(t, 0) === 6, `${energy(t, 0)}`); }
}
done();
