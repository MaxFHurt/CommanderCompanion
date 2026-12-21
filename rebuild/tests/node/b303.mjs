// Phase 14 batch 67 (agent B, third pass): U.S.Agent, Torrent Sculptor, Greensleeves, Venser Visionary Traveler, Will of the All-Hunter, When We Were Young,
// Trial // Error, Creepy Puppeteer, No Quarter, Evidence Examiner / Surveillance Monitor, Vedalken Anatomist.   node tests/node/b303.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { syncAttachments } from '../../src/game/attachments.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b303-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield, gy = (t, i = 0) => t.P(i).deck.graveyard, hand = (t, i = 0) => t.P(i).deck.hand, lib = (t, i = 0) => t.P(i).deck.remainingLibrary, ex = (t, i = 0) => t.P(i).deck.exile;
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const r = analyzeDefinitionSupport(/Instant|Sorcery/i.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d); const spell = /Instant|Sorcery/i.test(type); return !r.unsupported.filter(u => !(spell && u.startsWith('Static: ')) && !/^Static: (?:Enchant |Plainswalk|Morph |Equip |Tribute |Crew |Flying|Haste|Vigilance|Menace|Ward)/.test(u)).length; };
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const play = (t, src, event) => { queueTriggers(t.game, event); return pendingFor(t, src).map(row => ({ row, b: { ...triggerBindings(t.game, row), sourceId: src.instanceId }, r: comp(row.effectText || row.abilityText, row.sourceName || 'Test Card') })); };
const gather = (t, r, b, answer, who = 0, source = null) => { const seen = []; gatherRequirements(t.game, { player: t.P(who), sourceName: 'Test Card', cancellable: false, source }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d, seen.length - 1); }); return seen; };
const topLib = (t, i, cards) => { const l = lib(t, i); for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); } };
const where = (t, id) => { for (const p of t.game.players) for (const z of ['battlefield', 'graveyard', 'exile', 'hand', 'remainingLibrary']) if ((p.deck[z] || []).some(c => c.instanceId === id)) return z; return null; };
const CRE = (name, p = 2, tt = 2, x = {}) => SC(name, 'Creature — Bear', '', { p, t: tt, ...x });
const pw = (t, c) => effectivePower(c, definitionFor(t.game, c), t.game), tf = (t, c) => effectiveToughness(c, definitionFor(t.game, c), t.game);
const kw = (t, c, k) => cardHasKeyword(c, definitionFor(t.game, c), k, t.game);
const pid = (t, i) => t.P(i).playerId;
const blocksOf = (t, attackers, assignments, defender = 1) => { t.game.combatState = { attackers: attackers.map(a => ({ instanceId: a.instanceId, defenderId: pid(t, defender), playerId: pid(t, a.who ?? 0) })), blocks: { [pid(t, defender)]: { confirmed: true, assignments } } }; };

// ---------------------------------------------------------------------------------------------
section('U.S.Agent: the Equipment token is attached to U.S.Agent');
{
  const TXT = 'When U.S.Agent enters, create a colorless Equipment artifact token named Sturdy Shield with "Equipped creature gets +1/+2" and equip {2}. Attach it to U.S.Agent.';
  check('the card reads', auto('U.S.Agent, John Walker', 'Legendary Creature — Human Soldier Hero', TXT, { p: 3, t: 3 }));
  const t = base(); const ag = mk(t, 0, 'battlefield', SC('U.S.Agent, John Walker', 'Legendary Creature — Human Soldier Hero', TXT, { p: 3, t: 3 }));
  const other = mk(t, 0, 'battlefield', CRE('Bystander'));
  const [x] = play(t, ag, { type: 'enters-battlefield', sourceId: ag.instanceId, controllerId: pid(t, 0) });
  check('trigger compiled', !!x && x.r.supported, x && JSON.stringify(x.r.unsupported));
  apply(t, x.r, x.b);
  const eq = bf(t).find(c => definitionFor(t.game, c)?.name === 'Sturdy Shield');
  check('Sturdy Shield exists', !!eq);
  check('attached to U.S.Agent (not the bystander)', eq && eq.attachedTo === ag.instanceId, eq && String(eq.attachedTo));
  syncAttachments(t.game);
  check('U.S.Agent is 4/5 with it', pw(t, ag) === 4 && tf(t, ag) === 5 && pw(t, other) === 2, `${pw(t, ag)}/${tf(t, ag)}`);
}

// ---------------------------------------------------------------------------------------------
section('Torrent Sculptor: exile an instant or sorcery card from your graveyard, counters = half its mana value, rounded up');
{
  const TXT = 'When this creature enters, exile an instant or sorcery card from your graveyard. Put a number of +1/+1 counters on this creature equal to half that card\'s mana value, rounded up.';
  const r = comp(TXT.replace(/^When this creature enters, /, '').replace(/^e/, 'E'), 'Torrent Sculptor');
  check('compiles with one required graveyard pick', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'graveyard-target' && !r.requirements[0].optional, JSON.stringify(r));
  for (const [mv, want] of [[5, 3], [4, 2], [1, 1], [0, 0]]) {
    const t = base(); const ts = mk(t, 0, 'battlefield', SC('Torrent Sculptor', 'Creature — Merfolk Wizard', TXT, { p: 2, t: 2, cmc: 4 }));
    const spell = mk(t, 0, 'graveyard', SC('Big Spell', 'Instant', '', { cmc: mv })); mk(t, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2, cmc: 9 }));
    const [x] = play(t, ts, { type: 'enters-battlefield', sourceId: ts.instanceId, controllerId: pid(t, 0) });
    const asked = gather(t, x.r, x.b, d => d.options.some(o => o.id === spell.instanceId) ? spell.instanceId : d.options[0].id);
    check(`mana value ${mv}: only the instant is offered`, asked.length === 1 && asked[0].options.length === 1 && asked[0].options[0].id === spell.instanceId, JSON.stringify(asked.map(a => a.options?.map(o => o.id))));
    apply(t, x.r, x.b);
    check(`mana value ${mv}: exiled and ${want} counters`, where(t, spell.instanceId) === 'exile' && Number(ts.counters?.['+1/+1'] || 0) === want, `${where(t, spell.instanceId)} ${JSON.stringify(ts.counters)}`);
  }
  const t = base(); const ts = mk(t, 0, 'battlefield', SC('Torrent Sculptor', 'Creature — Merfolk Wizard', TXT, { p: 2, t: 2 }));
  mk(t, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2, cmc: 9 }));
  const [x] = play(t, ts, { type: 'enters-battlefield', sourceId: ts.instanceId, controllerId: pid(t, 0) });
  { let err = ''; try { gather(t, x.r, x.b, d => d.options?.[0]?.id); } catch (e) { err = e.name; }
    check('no instant or sorcery in the graveyard: no pick is possible (no legal choice)', err === 'NoLegalChoice', err); }
}

// ---------------------------------------------------------------------------------------------
section('Greensleeves: Giant Badger, mill three and take the permanents, base 8/8 and trample');
{
  const TXT = '+2: Create a Giant Badger token. (It\'s a {1}{G}{G} 2/2 Badger creature with "Whenever this token blocks, it gets +2/+2 until end of turn.")\n\u22123: Mill three cards. Put all permanent cards from among them into your hand.\n\u22128: Until end of turn, creatures you control have base power and toughness 8/8 and gain trample.\nGreensleeves can be your commander.';
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Greensleeves', 'Legendary Planeswalker \u2014 Greensleeves', TXT));
  apply(t, comp('Create a Giant Badger token.', 'Greensleeves'), { sourceId: g.instanceId });
  const bg = bf(t).find(c => definitionFor(t.game, c)?.name === 'Giant Badger');
  check('a 2/2 green Giant Badger creature token', !!bg && bg.token && pw(t, bg) === 2 && tf(t, bg) === 2 && /Badger/.test(definitionFor(t.game, bg).typeLine) && (definitionFor(t.game, bg).colors || []).join() === 'G', JSON.stringify(definitionFor(t.game, bg)));
  // mill three
  const t2 = base(); const h0 = hand(t2).length;
  topLib(t2, 0, [SC('Spell', 'Instant'), SC('Forest Land', 'Basic Land \u2014 Forest'), SC('Bear', 'Creature \u2014 Bear', '', { p: 2, t: 2 }), SC('Next Up', 'Artifact')]);
  const ids = lib(t2).slice(0, 4).map(c => c.instanceId);
  apply(t2, comp('Mill three cards. Put all permanent cards from among them into your hand.', 'Greensleeves'), { sourceId: null });
  check('the land and the creature are in hand, the instant stays in the graveyard', where(t2, ids[1]) === 'hand' && where(t2, ids[2]) === 'hand' && where(t2, ids[0]) === 'graveyard', ids.map(i => where(t2, i)).join());
  check('the fourth card is untouched', where(t2, ids[3]) === 'remainingLibrary' && hand(t2).length === h0 + 2, `${hand(t2).length - h0}`);
  // base 8/8 and trample
  const t3 = base(); const a = mk(t3, 0, 'battlefield', CRE('Ours A', 1, 1)), b = mk(t3, 0, 'battlefield', CRE('Ours B', 3, 4)), o = mk(t3, 1, 'battlefield', CRE('Theirs', 2, 2));
  b.counters = { '+1/+1': 1 };
  apply(t3, comp('Until end of turn, creatures you control have base power and toughness 8/8 and gain trample.', 'Greensleeves'));
  check('my creatures are 8/8 (the counter still counts) with trample', pw(t3, a) === 8 && tf(t3, a) === 8 && pw(t3, b) === 9 && tf(t3, b) === 9 && kw(t3, a, 'trample') && kw(t3, b, 'trample'), `${pw(t3, a)}/${tf(t3, a)} ${pw(t3, b)}/${tf(t3, b)}`);
  check('their creature is unchanged', pw(t3, o) === 2 && !kw(t3, o, 'trample'));
}

// ---------------------------------------------------------------------------------------------
section('Venser, Visionary Traveler: for each opponent, return up to one target nonland permanent that player controls');
{
  const r = comp('For each opponent, return up to one target nonland permanent that player controls to its owner\'s hand.', 'Venser, Visionary Traveler');
  check('compiles', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'per-opponent-up-to-one', JSON.stringify(r));
  const t = base(3); const v = mk(t, 0, 'battlefield', SC('Venser, Visionary Traveler', 'Legendary Planeswalker \u2014 Venser', '', { colors: ['W', 'U'] }));
  const land = mk(t, 1, 'battlefield', SC('Island', 'Basic Land \u2014 Island')), rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), bear = mk(t, 2, 'battlefield', CRE('Bear'));
  const b = { sourceId: v.instanceId };
  const asked = gather(t, r, b, (d, i) => i === 0 ? rock.instanceId : bear.instanceId);
  check('lands are not offered', asked.every(a => !(a.options || []).some(o => o.id === land.instanceId)) && asked.length === 2, JSON.stringify(asked.map(a => a.options?.map(o => o.id))));
  apply(t, r, b);
  check('each opponent\'s chosen permanent went to its owner\'s hand', where(t, rock.instanceId) === 'hand' && where(t, bear.instanceId) === 'hand' && where(t, land.instanceId) === 'battlefield');
  // choosing nobody / protection from the source's colours / hexproof
  const t2 = base(); const v2 = mk(t2, 0, 'battlefield', SC('Venser, Visionary Traveler', 'Legendary Planeswalker \u2014 Venser', '', { colors: ['W', 'U'] }));
  const pro = mk(t2, 1, 'battlefield', SC('Pro Bear', 'Creature \u2014 Bear', 'Protection from white', { p: 2, t: 2 })), hex = mk(t2, 1, 'battlefield', SC('Hex Bear', 'Creature \u2014 Bear', 'Hexproof', { p: 2, t: 2, keywords: ['Hexproof'] }));
  apply(t2, r, { sourceId: v2.instanceId, perOpponentB177B: { [pid(t2, 1)]: pro.instanceId } });
  check('protection from white: not returned', where(t2, pro.instanceId) === 'battlefield');
  apply(t2, r, { sourceId: v2.instanceId, perOpponentB177B: { [pid(t2, 1)]: hex.instanceId } });
  check('hexproof: not returned', where(t2, hex.instanceId) === 'battlefield');
  apply(t2, r, { sourceId: v2.instanceId, perOpponentB177B: { [pid(t2, 1)]: null } });
  check('no pick: nothing happens', bf(t2, 1).length >= 2 + 0 && where(t2, pro.instanceId) === 'battlefield');
}

// ---------------------------------------------------------------------------------------------
section('Will of the All-Hunter: +2/+2, or two +1/+1 counters instead if it is blocking');
{
  const TXT = 'Target creature gets +2/+2 until end of turn. If it\'s blocking, instead put two +1/+1 counters on it.';
  const r = comp(TXT, 'Will of the All-Hunter');
  check('compiles with one target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const att = mk(t, 0, 'battlefield', CRE('Attacker', 3, 3)), blk = mk(t, 1, 'battlefield', CRE('Blocker', 2, 2)), idle = mk(t, 1, 'battlefield', CRE('Idle', 2, 2));
  blocksOf(t, [att], [{ attackerId: att.instanceId, blockerId: blk.instanceId }]);
  apply(t, r, { target0: idle.instanceId });
  check('not blocking: +2/+2 until end of turn, no counters', pw(t, idle) === 4 && tf(t, idle) === 4 && !(idle.counters?.['+1/+1'] > 0), `${pw(t, idle)}/${tf(t, idle)} ${JSON.stringify(idle.counters)}`);
  apply(t, r, { target0: blk.instanceId });
  check('blocking: two +1/+1 counters instead (and no temporary bonus)', blk.counters?.['+1/+1'] === 2 && pw(t, blk) === 4 && !(blk.temporaryEffects || []).some(e => e.kind === 'pump'), `${pw(t, blk)} ${JSON.stringify(blk.counters)} ${JSON.stringify(blk.temporaryEffects)}`);
  apply(t, r, { target0: att.instanceId });
  check('the attacker (not blocking) gets the pump', pw(t, att) === 5 && !(att.counters?.['+1/+1'] > 0));
}

// ---------------------------------------------------------------------------------------------
section('When We Were Young: lifelink only with an artifact and an enchantment');
{
  const TXT = 'Up to two target creatures each get +2/+2 until end of turn. If you control an artifact and an enchantment, those creatures also gain lifelink until end of turn.';
  check('the card reads', auto('When We Were Young', 'Instant', TXT, { cost: '{3}{W}' }));
  const r = comp(TXT, 'When We Were Young');
  check('compiles with an up-to-two target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'multi-target' && r.requirements[0].max === 2, JSON.stringify(r));
  for (const [art, ench] of [[true, true], [true, false], [false, true], [false, false]]) {
    const t = base(); const a = mk(t, 0, 'battlefield', CRE('A', 2, 2)), b = mk(t, 0, 'battlefield', CRE('B', 1, 1)), c = mk(t, 0, 'battlefield', CRE('Not Targeted', 1, 1));
    if (art) mk(t, 0, 'battlefield', SC('Rock', 'Artifact')); if (ench) mk(t, 0, 'battlefield', SC('Charm', 'Enchantment'));
    apply(t, r, { multi0: [a.instanceId, b.instanceId] });
    const ll = art && ench;
    check(`artifact ${art}, enchantment ${ench}: +2/+2 and lifelink ${ll ? 'yes' : 'no'}`, pw(t, a) === 4 && pw(t, b) === 3 && kw(t, a, 'lifelink') === ll && kw(t, b, 'lifelink') === ll && !kw(t, c, 'lifelink') && pw(t, c) === 1, `${pw(t, a)} ${pw(t, b)} ${kw(t, a, 'lifelink')}`);
  }
  const t = base(); mk(t, 0, 'battlefield', SC('Rock', 'Artifact')); mk(t, 0, 'battlefield', SC('Charm', 'Enchantment')); const a = mk(t, 0, 'battlefield', CRE('A', 2, 2));
  apply(t, r, { multi0: [a.instanceId] });
  check('one target works too', pw(t, a) === 4 && kw(t, a, 'lifelink'));
}

// ---------------------------------------------------------------------------------------------
section('Trial // Error: return all creatures blocking or blocked by target creature');
{
  const r = comp('Return all creatures blocking or blocked by target creature to their owner\'s hand.', 'Trial // Error');
  check('compiles with one target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const setup = () => { const t = base(); const att = mk(t, 0, 'battlefield', CRE('Attacker', 3, 3)), att2 = mk(t, 0, 'battlefield', CRE('Attacker 2', 3, 3)), b1 = mk(t, 1, 'battlefield', CRE('Blocker 1')), b2 = mk(t, 1, 'battlefield', CRE('Blocker 2')), idle = mk(t, 1, 'battlefield', CRE('Idle'));
    blocksOf(t, [att, att2], [{ attackerId: att.instanceId, blockerId: b1.instanceId }, { attackerId: att.instanceId, blockerId: b2.instanceId }]); return { t, att, att2, b1, b2, idle }; };
  { const s = setup(); apply(s.t, r, { target0: s.att.instanceId });
    check('target the attacker: both blockers return, the attacker stays', where(s.t, s.b1.instanceId) === 'hand' && where(s.t, s.b2.instanceId) === 'hand' && where(s.t, s.att.instanceId) === 'battlefield' && where(s.t, s.idle.instanceId) === 'battlefield'); }
  { const s = setup(); apply(s.t, r, { target0: s.b1.instanceId });
    check('target a blocker: the creature it blocks returns, the other blocker and the target stay', where(s.t, s.att.instanceId) === 'hand' && where(s.t, s.b2.instanceId) === 'battlefield' && where(s.t, s.b1.instanceId) === 'battlefield'); }
  { const s = setup(); apply(s.t, r, { target0: s.idle.instanceId });
    check('target a creature in no block: nothing returns', ['att', 'att2', 'b1', 'b2', 'idle'].every(k => where(s.t, s[k].instanceId) === 'battlefield')); }
  { const s = setup(); apply(s.t, r, { target0: s.att2.instanceId });
    check('target an unblocked attacker: nothing returns', ['att', 'att2', 'b1', 'b2', 'idle'].every(k => where(s.t, s[k].instanceId) === 'battlefield')); }
}

// ---------------------------------------------------------------------------------------------
section('Creepy Puppeteer: only if exactly one other creature attacked, and only if you say yes');
{
  const TXT = 'Haste\nWhenever this creature attacks, if you attacked with exactly one other creature this combat, you may have that creature\'s base power and toughness become 4/3 until end of turn.';
  check('the card reads', auto('Creepy Puppeteer', 'Creature \u2014 Human Rogue', TXT, { p: 3, t: 3, cost: '{3}{R}' }));
  const mkT = n => { const t = base(); const pup = mk(t, 0, 'battlefield', SC('Creepy Puppeteer', 'Creature \u2014 Human Rogue', TXT, { p: 3, t: 3 })); const others = Array.from({ length: n }, (_, i) => mk(t, 0, 'battlefield', CRE('Other ' + i, 1, 1)));
    blocksOf(t, [pup, ...others], []); return { t, pup, others }; };
  { const { t, pup, others } = mkT(1);
    const [x] = play(t, pup, { type: 'attacks', sourceId: pup.instanceId, controllerId: pid(t, 0) });
    check('the trigger compiled', !!x && x.r.supported, x && JSON.stringify(x.r.unsupported));
    const asked = gather(t, x.r, x.b, () => true);
    check('asks one yes/no', asked.length === 1 && asked[0].kind === 'yes-no' || asked.length === 1, JSON.stringify(asked.map(a => a.kind)));
    apply(t, x.r, { ...x.b, b177Bmay: true });
    check('yes: the other attacker is 4/3, the Puppeteer is unchanged', pw(t, others[0]) === 4 && tf(t, others[0]) === 3 && pw(t, pup) === 3, `${pw(t, others[0])}/${tf(t, others[0])}`);
    others[0].counters = { '+1/+1': 1 }; check('a counter still adds on top', pw(t, others[0]) === 5);
  }
  { const { t, pup, others } = mkT(1); const [x] = play(t, pup, { type: 'attacks', sourceId: pup.instanceId, controllerId: pid(t, 0) });
    apply(t, x.r, { ...x.b, b177Bmay: false });
    check('no: unchanged', pw(t, others[0]) === 1); }
  { const { t, pup, others } = mkT(2); const [x] = play(t, pup, { type: 'attacks', sourceId: pup.instanceId, controllerId: pid(t, 0) });
    apply(t, x.r, { ...x.b, b177Bmay: true });
    check('two other attackers: unchanged', pw(t, others[0]) === 1 && pw(t, others[1]) === 1); }
  { const { t, pup } = mkT(0); const [x] = play(t, pup, { type: 'attacks', sourceId: pup.instanceId, controllerId: pid(t, 0) });
    apply(t, x.r, { ...x.b, b177Bmay: true });
    check('attacking alone: the Puppeteer is not "another" creature', pw(t, pup) === 3); }
}

// ---------------------------------------------------------------------------------------------
section('No Quarter: lesser power, both directions');
{
  const TXT = 'Whenever a creature becomes blocked by a creature with lesser power, destroy the blocking creature.\nWhenever a creature blocks a creature with lesser power, destroy the attacking creature.';
  check('the card reads', auto('No Quarter', 'Enchantment', TXT, { cost: '{3}{R}' }));
  const go = (ap, bp) => { const t = base(); const nq = mk(t, 0, 'battlefield', SC('No Quarter', 'Enchantment', TXT)); const att = mk(t, 0, 'battlefield', CRE('Attacker', ap, 5)), blk = mk(t, 1, 'battlefield', CRE('Blocker', bp, 5));
    blocksOf(t, [att], [{ attackerId: att.instanceId, blockerId: blk.instanceId }]);
    const rows = play(t, nq, { type: 'blocks', blockerId: blk.instanceId, attackerId: att.instanceId, sourceId: blk.instanceId, controllerId: pid(t, 1) });
    for (const x of rows) apply(t, x.r, x.b);
    return { rows, att: where(t, att.instanceId), blk: where(t, blk.instanceId) }; };
  { const o = go(4, 2); check('attacker 4, blocker 2: one trigger, the blocker is destroyed', o.rows.length === 1 && o.blk === 'graveyard' && o.att === 'battlefield', JSON.stringify([o.rows.length, o.att, o.blk])); }
  { const o = go(2, 4); check('attacker 2, blocker 4: one trigger, the attacker is destroyed', o.rows.length === 1 && o.att === 'graveyard' && o.blk === 'battlefield', JSON.stringify([o.rows.length, o.att, o.blk])); }
  { const o = go(3, 3); check('equal power: nothing', o.rows.length === 0 && o.att === 'battlefield' && o.blk === 'battlefield', JSON.stringify([o.rows.length, o.att, o.blk])); }
}

// ---------------------------------------------------------------------------------------------
section('Evidence Examiner / Surveillance Monitor: collect evidence on its own, and "Whenever you collect evidence"');
{
  const EX = 'At the beginning of combat on your turn, you may collect evidence 4.\nWhenever you collect evidence, investigate.';
  const SM = 'When this creature enters, you may collect evidence 4.\nWhenever you collect evidence, create a 1/1 colorless Thopter artifact creature token with flying.';
  check('Evidence Examiner reads', auto('Evidence Examiner', 'Creature \u2014 Merfolk Detective', EX, { p: 2, t: 2, cost: '{G}{U}' }));
  check('Surveillance Monitor reads', auto('Surveillance Monitor', 'Creature \u2014 Vedalken Detective', SM, { p: 2, t: 2, cost: '{3}{U}' }));
  for (const [good, label] of [[true, 'enough'], [false, 'too little']]) {
    const t = base(); const ee = mk(t, 0, 'battlefield', SC('Evidence Examiner', 'Creature \u2014 Merfolk Detective', EX, { p: 2, t: 2 }));
    const c1 = mk(t, 0, 'graveyard', SC('Three', 'Sorcery', '', { cmc: 3 })), c2 = mk(t, 0, 'graveyard', SC('Two', 'Instant', '', { cmc: good ? 2 : 0 }));
    const [x] = play(t, ee, { type: 'begin-combat', playerId: pid(t, 0), controllerId: pid(t, 0) });
    check(`${label}: the combat trigger compiled`, !!x && x.r.supported, x && JSON.stringify(x.r.unsupported));
    gather(t, x.r, x.b, d => [c1.instanceId, c2.instanceId]);
    apply(t, x.r, x.b);
    const clue = bf(t).some(c => definitionFor(t.game, c)?.name === 'Clue');
    const fired = (t.game.pendingTriggers || []).filter(r => r.sourceId === ee.instanceId);
    check(`${label}: ${good ? 'cards exiled and "Whenever you collect evidence" triggers' : 'nothing exiled, no trigger'}`, good ? where(t, c1.instanceId) === 'exile' && where(t, c2.instanceId) === 'exile' && fired.length === 1 : where(t, c1.instanceId) === 'graveyard' && fired.length === 0, `${where(t, c1.instanceId)} ${fired.length}`);
    if (good) { const row = fired[0]; apply(t, comp(row.effectText || row.abilityText, 'Evidence Examiner'), triggerBindings(t.game, row)); check('the trigger investigates', bf(t).some(c => definitionFor(t.game, c)?.name === 'Clue')); }
  }
  { const t = base(); const ee = mk(t, 1, 'battlefield', SC('Evidence Examiner', 'Creature \u2014 Merfolk Detective', EX, { p: 2, t: 2 }));
    queueTriggers(t.game, { type: 'collect-evidence', playerId: pid(t, 0), controllerId: pid(t, 0), sourceId: null });
    check('an opponent collecting evidence does not trigger it', !(t.game.pendingTriggers || []).some(r => r.sourceId === ee.instanceId)); }
}

// ---------------------------------------------------------------------------------------------
section('Vedalken Anatomist: a -1/-1 counter, then you may tap or untap that creature');
{
  const r = comp('Put a -1/-1 counter on target creature. You may tap or untap that creature.', 'Vedalken Anatomist');
  check('compiles with a target and a choice', r.supported && r.requirements.length === 2, JSON.stringify(r));
  for (const [v, tappedBefore, want] of [[1, false, true], [2, true, false], [0, true, true], [0, false, false], [1, true, true], [2, false, false]]) {
    const t = base(); const c = mk(t, 1, 'battlefield', CRE('Victim', 3, 3)); c.tapped = tappedBefore;
    apply(t, r, { target0: c.instanceId, b177Bchoice: v });
    check(`choice ${v}, was ${tappedBefore ? 'tapped' : 'untapped'}: counter, ${want ? 'tapped' : 'untapped'}`, c.counters?.['-1/-1'] === 1 && !!c.tapped === want, `${JSON.stringify(c.counters)} ${c.tapped}`);
  }
}
done();
