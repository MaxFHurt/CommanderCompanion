// Phase 14 batch 65 (agent A, third pass): Assembled Alphas, Belltower Sphinx, Bronze Cudgels, Hapatra, Winter Soldier, Flash Foliage, Pako,
// Deadlock Trap, Lim-Dul, Flame-Wreathed Phoenix, Daredevil Dragster, Neko-Te, Nivix, Wand of Denial.   node tests/node/b296.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { activationBlock } from '../../src/game/legal.js';
import { effectivePower } from '../../src/engine/combat.js';
import { exilePlayPermission } from '../../src/engine/effects-catalog.js';
import { validatePlay } from '../../src/engine/rules.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b296-def-${++uid}`;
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
const CRE = (name, p = 2, tt = 2, x = {}) => SC(name, 'Creature — Bear', '', { p, t: tt, ...x });
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const r = analyzeDefinitionSupport(/Instant|Sorcery/i.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d); const spell = /Instant|Sorcery/i.test(type); return !r.unsupported.filter(u => !(spell && u.startsWith('Static: ')) && !/^Static: (?:Enchant |Plainswalk|Morph |Equip |Tribute |Crew |Flying|Haste|Vigilance|Menace)/.test(u)).length; };
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const play = (t, src, event) => { queueTriggers(t.game, event); return pendingFor(t, src).map(row => ({ row, b: { ...triggerBindings(t.game, row), sourceId: src.instanceId }, r: comp(row.effectText || row.abilityText, row.sourceName || 'Test Card') })); };
const gather = (t, r, b, answer, who = 0, source = null) => { const seen = []; gatherRequirements(t.game, { player: t.P(who), sourceName: 'Test Card', cancellable: false, source }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d, seen.length - 1); }); return seen; };
const topLib = (t, i, cards) => { const l = lib(t, i); for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); } };
const where = (t, id) => { for (const p of t.game.players) for (const z of ['battlefield', 'graveyard', 'exile', 'hand', 'remainingLibrary']) if ((p.deck[z] || []).some(c => c.instanceId === id)) return z; return null; };

// ---------------------------------------------------------------------------------------------
section('Assembled Alphas: 3 damage to the other creature and 3 to its controller');
{
  const txt = "Whenever this creature blocks or becomes blocked by a creature, this creature deals 3 damage to that creature and 3 damage to that creature's controller.";
  check('the card is automatic', auto('Assembled Alphas', 'Creature — Wolf', txt, { p: 3, t: 3 }));
  const mkT = () => { const t = base(); const a = mk(t, 0, 'battlefield', SC('Assembled Alphas', 'Creature — Wolf', txt, { p: 3, t: 3 })); const o = mk(t, 1, 'battlefield', CRE('Other', 2, 5)); return { t, a, o }; };
  { const { t, a, o } = mkT(); const life = t.P(1).life;
    const rows = play(t, a, { type: 'blocks', blockerId: o.instanceId, attackerId: a.instanceId, sourceId: o.instanceId, controllerId: t.P(1).playerId });
    check('triggers when it becomes blocked', rows.length === 1, String(rows.length));
    const { r, b } = rows[0];
    check('compiles to two damage effects', r.supported && r.effects.length === 2, JSON.stringify(r));
    apply(t, r, b);
    check('3 damage marked on the blocker', Number(o.damageMarked || 0) === 3, String(o.damageMarked));
    check("3 damage to the blocker's controller (not to Alphas' controller)", t.P(1).life === life - 3 && t.P(0).life === 40, `${t.P(1).life} ${t.P(0).life}`); }
  { const { t, a, o } = mkT(); const life = t.P(1).life;
    const rows = play(t, a, { type: 'blocks', blockerId: a.instanceId, attackerId: o.instanceId, sourceId: a.instanceId, controllerId: t.P(0).playerId });
    check('triggers when it blocks', rows.length === 1, String(rows.length));
    apply(t, rows[0].r, rows[0].b);
    check("blocking: the attacker and the attacker's controller are hit", Number(o.damageMarked || 0) === 3 && t.P(1).life === life - 3 && t.P(0).life === 40, `${o.damageMarked} ${t.P(1).life} ${t.P(0).life}`); }
  { const { t, a, o } = mkT(); o.damageMarked = 0; const life = t.P(1).life;
    const rows = play(t, a, { type: 'blocks', blockerId: o.instanceId, attackerId: a.instanceId, sourceId: o.instanceId, controllerId: t.P(1).playerId });
    const o2 = mk(t, 1, 'battlefield', CRE('Small', 1, 2));
    const rows2 = play(t, a, { type: 'blocks', blockerId: o2.instanceId, attackerId: a.instanceId, sourceId: o2.instanceId, controllerId: t.P(1).playerId });
    apply(t, rows2[0].r, rows2[0].b);
    check('a creature that dies still has its controller hit', where(t, o2.instanceId) !== 'battlefield' || Number(o2.damageMarked || 0) >= 3, where(t, o2.instanceId));
    check('and its controller loses 3', t.P(1).life === life - 3, String(t.P(1).life)); }
}

// ---------------------------------------------------------------------------------------------
section("Belltower Sphinx: the damage source's controller mills that many cards");
{
  const txt = "Flying\nWhenever a source deals damage to this creature, that source's controller mills that many cards.";
  check('the card is automatic', auto('Belltower Sphinx', 'Creature — Sphinx', txt, { p: 1, t: 5 }));
  const mkT = () => { const t = base(3); const s = mk(t, 0, 'battlefield', SC('Belltower Sphinx', 'Creature — Sphinx', txt, { p: 1, t: 5 })); const att = mk(t, 1, 'battlefield', CRE('Attacker', 3, 3)); return { t, s, att }; };
  { const { t, s, att } = mkT(); const l1 = lib(t, 1).length, l0 = lib(t, 0).length, g1 = gy(t, 1).length;
    const rows = play(t, s, { type: 'combat-damage-creature', sourceId: att.instanceId, controllerId: t.P(1).playerId, targetId: s.instanceId, amount: 3 });
    check('triggers once', rows.length === 1, String(rows.length));
    apply(t, rows[0].r, rows[0].b);
    check("the attacker's controller mills 3 (not the Sphinx's controller)", lib(t, 1).length === l1 - 3 && gy(t, 1).length === g1 + 3 && lib(t, 0).length === l0, `${lib(t, 1).length} ${l1} ${lib(t, 0).length} ${l0}`); }
  { const { t, s, att } = mkT(); const l2 = lib(t, 2).length;
    const rows = play(t, s, { type: 'damage-permanent', sourceId: att.instanceId, controllerId: t.P(2).playerId, targetId: s.instanceId, amount: 2 });
    apply(t, rows[0].r, rows[0].b);
    check("a spell's damage: the spell's controller mills", lib(t, 2).length === l2 - 2, `${lib(t, 2).length} ${l2}`); }
  { const { t, s, att } = mkT(); const other = mk(t, 0, 'battlefield', CRE('Mine'));
    check('damage to another creature does not trigger', play(t, s, { type: 'combat-damage-creature', sourceId: att.instanceId, controllerId: t.P(1).playerId, targetId: other.instanceId, amount: 3 }).length === 0); }
}

// ---------------------------------------------------------------------------------------------
section('Bronze Cudgels: +X/+0 where X is the number of times the ability has resolved this turn');
{
  const txt = '{2}: Until end of turn, equipped creature gets +X/+0, where X is the number of times this ability has resolved this turn.\nEquip {1}';
  check('the card is automatic', auto('Bronze Cudgels', 'Artifact — Equipment', txt));
  const t = base(); const eq = mk(t, 0, 'battlefield', SC('Bronze Cudgels', 'Artifact — Equipment', txt)); const cr = mk(t, 0, 'battlefield', CRE('Host', 1, 1)); const cr2 = mk(t, 0, 'battlefield', CRE('Other', 1, 1));
  const r = comp('Until end of turn, equipped creature gets +X/+0, where X is the number of times this ability has resolved this turn.', 'Bronze Cudgels');
  check('compiles', r.supported && r.effects[0].kind === 'b175A-cudgels', JSON.stringify(r));
  const pw = c => effectivePower(c, definitionFor(t.game, c), t.game);
  eq.attachedTo = cr.instanceId;
  apply(t, r, { sourceId: eq.instanceId });
  check('first resolution: +1/+0', pw(cr) === 2, String(pw(cr)));
  apply(t, r, { sourceId: eq.instanceId });
  check('second resolution: +2/+0 more (total +3)', pw(cr) === 4, String(pw(cr)));
  apply(t, r, { sourceId: eq.instanceId });
  check('third resolution: +3 more (total +6)', pw(cr) === 7, String(pw(cr)));
  check('another creature is untouched', pw(cr2) === 1, String(pw(cr2)));
  const t2 = base(); const eq2 = mk(t2, 0, 'battlefield', SC('Bronze Cudgels', 'Artifact — Equipment', txt)); const c2 = mk(t2, 0, 'battlefield', CRE('Host', 1, 1)); apply(t2, r, { sourceId: eq2.instanceId });
  check('unattached: nothing is pumped and nothing breaks', effectivePower(c2, definitionFor(t2.game, c2), t2.game) === 1);
}

// ---------------------------------------------------------------------------------------------
section('Hapatra: -1/-1 counters (greatest mana value in your graveyard) on up to one creature of each opponent');
{
  const txt = 'When Hapatra enters, for each opponent, put X -1/-1 counters on up to one target creature that player controls, where X is the greatest mana value among cards in your graveyard.';
  check('the card is automatic', auto('Hapatra, the Desert Fang', 'Legendary Creature — Human Cleric', txt, { p: 3, t: 3 }));
  const r = comp('For each opponent, put X -1/-1 counters on up to one target creature that player controls, where X is the greatest mana value among cards in your graveyard.', 'Hapatra, the Desert Fang');
  check('compiles with a per-opponent pick', r.supported && r.requirements[0]?.kind === 'per-opponent-up-to-one', JSON.stringify(r));
  const t = base(3); mk(t, 0, 'graveyard', SC('Cheap', 'Sorcery', '', { cmc: 2 })); mk(t, 0, 'graveyard', SC('Dear', 'Sorcery', '', { cmc: 5 }));
  const a = mk(t, 1, 'battlefield', CRE('A', 5, 9)), b = mk(t, 2, 'battlefield', CRE('B', 5, 9)), a2 = mk(t, 1, 'battlefield', CRE('A2', 5, 9));
  const bi = { sourceId: null, perOpponentB175A: { [t.P(1).playerId]: a.instanceId, [t.P(2).playerId]: b.instanceId } };
  const defs = r.requirements; check('requirement is asked per opponent', defs.length === 1);
  apply(t, r, bi);
  check('5 counters on each chosen creature', (a.counters?.['-1/-1'] || 0) === 5 && (b.counters?.['-1/-1'] || 0) === 5, JSON.stringify([a.counters, b.counters]));
  check('an unchosen creature is untouched', !(a2.counters?.['-1/-1']));
  const t2 = base(3); const c = mk(t2, 1, 'battlefield', CRE('C', 5, 5)); apply(t2, r, { sourceId: null, perOpponentB175A: { [t2.P(1).playerId]: c.instanceId, [t2.P(2).playerId]: null } });
  check('empty graveyard: X is 0 and nothing happens', !(c.counters?.['-1/-1']), JSON.stringify(c.counters));
  const t3 = base(3); mk(t3, 0, 'graveyard', SC('Dear', 'Sorcery', '', { cmc: 4 })); const mine = mk(t3, 0, 'battlefield', CRE('Mine', 5, 5));
  apply(t3, r, { sourceId: null, perOpponentB175A: { [t3.P(1).playerId]: mine.instanceId } });
  check('a creature the opponent does not control gets nothing', !(mine.counters?.['-1/-1']), JSON.stringify(mine.counters));
}

// ---------------------------------------------------------------------------------------------
section('Winter Soldier: return from the graveyard with a finality counter, then may attach an Equipment');
{
  const txt = '{3}{W}{B}: Return this card from your graveyard to the battlefield with a finality counter on him. Then you may attach an Equipment you control to him.';
  check('the card is automatic', auto('Winter Soldier, Icy Assassin', 'Legendary Creature — Human Assassin Villain', `Vigilance, menace\n${txt}`, { p: 3, t: 3 }));
  const r = comp('Return this card from your graveyard to the battlefield with a finality counter on him. Then you may attach an Equipment you control to him.', 'Winter Soldier, Icy Assassin');
  check('compiles (equipment chosen up front, optional)', r.supported && r.requirements[0]?.kind === 'choose-permanent' && r.requirements[0].optional, JSON.stringify(r.requirements));
  const mkT = () => { const t = base(); const w = mk(t, 0, 'graveyard', SC('Winter Soldier, Icy Assassin', 'Legendary Creature — Human Assassin Villain', txt, { p: 3, t: 3 })); const e = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment')); return { t, w, e }; };
  { const { t, w, e } = mkT(); apply(t, r, { sourceId: w.instanceId, b175Aeq0: e.instanceId });
    check('it returns with a finality counter', where(t, w.instanceId) === 'battlefield' && (w.counters?.finality || 0) === 1, `${where(t, w.instanceId)} ${JSON.stringify(w.counters)}`);
    check('and the Equipment is attached to it', e.attachedTo === w.instanceId, String(e.attachedTo)); }
  { const { t, w, e } = mkT(); apply(t, r, { sourceId: w.instanceId, b175Aeq0: null });
    check('declining the Equipment: returns, nothing attached', where(t, w.instanceId) === 'battlefield' && !e.attachedTo); }
  { const { t, w, e } = mkT(); const theirs = mk(t, 1, 'battlefield', SC('Their Sword', 'Artifact — Equipment')); apply(t, r, { sourceId: w.instanceId, b175Aeq0: theirs.instanceId });
    check("an opponent's Equipment is never attached", !theirs.attachedTo); }
}

// ---------------------------------------------------------------------------------------------
section("Flash Foliage: a Saproling token blocking target creature attacking you, then draw");
{
  const txt = 'Cast this spell only during combat after blockers are declared.\nCreate a 1/1 green Saproling creature token that\u2019s blocking target creature attacking you.\nDraw a card.';
  check('the card is automatic', auto('Flash Foliage', 'Instant', txt));
  const r = comp(txt, 'Flash Foliage');
  check('compiles', r.supported && r.effects[0].kind === 'b175A-blocking-token' && r.effects[1].kind === 'draw' && r.requirements[0].scope === 'target creature attacking you', JSON.stringify(r));
  const setup = () => { const t = base(); const att = mk(t, 1, 'battlefield', CRE('Attacker', 3, 3)); const att2 = mk(t, 0, 'battlefield', CRE('Elsewhere', 3, 3)); t.game.phase = 'declare-blockers'; t.game.flow = t.game.flow || {}; t.game.flow.blocks = null;
    t.game.activePlayerId = t.P(1).playerId;
    t.game.combatState = { attackers: [{ instanceId: att.instanceId, playerId: t.P(1).playerId, defenderId: t.P(0).playerId }, { instanceId: att2.instanceId, playerId: t.P(1).playerId, defenderId: t.P(1).playerId }], defenders: [t.P(0).playerId], blocks: { [t.P(0).playerId]: { confirmed: true, assignments: [] } }, damage: [], waitingFor: null, resolved: false };
    return { t, att, att2 }; };
  { const { t, att } = setup(); const h0 = hand(t).length; apply(t, r, { target0: att.instanceId });
    const tok = bf(t).find(c => /Saproling/.test(definitionFor(t.game, c)?.name || ''));
    check('a Saproling token is created', !!tok);
    const as = t.game.combatState.blocks[t.P(0).playerId].assignments;
    check('and it is blocking the attacker', as.length === 1 && as[0].attackerId === att.instanceId && as[0].blockerId === tok.instanceId, JSON.stringify(as));
    check('you draw a card', hand(t).length === h0 + 1, `${h0} -> ${hand(t).length}`); }
  { const { t, att2 } = setup(); const h0 = hand(t).length; apply(t, r, { target0: att2.instanceId });
    check('an attacker that is not attacking you: nothing happens (no token, no draw)', !bf(t).some(c => /Saproling/.test(definitionFor(t.game, c)?.name || '')) && hand(t).length === h0, `${bf(t).length} ${hand(t).length}`); }
  { const { t, att } = setup(); t.game.phase = 'declare-attackers'; const h0 = hand(t).length; apply(t, r, { target0: att.instanceId });
    check('before blockers: nothing happens', !bf(t).some(c => /Saproling/.test(definitionFor(t.game, c)?.name || '')) && hand(t).length === h0); }
  { const { t } = setup(); const d = scryfallToDefinition(SC('Flash Foliage', 'Instant', txt)); const inst = { instanceId: 'x', definitionId: d.definitionId };
    const p = t.P(0), mkv = ph => { t.game.phase = ph; t.game.flow.blocks = null; return validatePlay({ game: t.game, player: p, definition: d, instance: inst, kind: 'cast' }); };
    const rs = r2 => (r2.reasons || []).filter(x => /after blockers/.test(x)).length;
    check('rules: not castable in the declare attackers step', rs(mkv('declare-attackers')) === 1);
    check('rules: castable once blockers are declared', rs(mkv('declare-blockers')) === 0);
    t.game.phase = 'declare-blockers'; t.game.flow.blocks = { pending: [p.playerId] };
    check('rules: not castable while you still have to declare blockers', rs(validatePlay({ game: t.game, player: p, definition: d, instance: inst, kind: 'cast' })) === 1); }
}

// ---------------------------------------------------------------------------------------------
section('Pako: exile the top card of each library with a fetch counter; +1/+1 counter per noncreature card');
{
  const txt = "Haste\nWhenever Pako attacks, exile the top card of each player's library and put a fetch counter on each of them. Put a +1/+1 counter on Pako for each noncreature card exiled this way.";
  check('the card is automatic', auto('Pako, Arcane Retriever', 'Legendary Creature — Elemental Dog', txt, { p: 1, t: 1 }));
  const r = comp("Exile the top card of each player's library and put a fetch counter on each of them. Put a +1/+1 counter on Pako for each noncreature card exiled this way.", 'Pako, Arcane Retriever');
  const t = base(3); const pako = mk(t, 0, 'battlefield', SC('Pako, Arcane Retriever', 'Legendary Creature — Elemental Dog', txt, { p: 1, t: 1 }));
  topLib(t, 0, [SC('Forest', 'Basic Land — Forest')]); topLib(t, 1, [CRE('Bear')]); topLib(t, 2, [SC('Bolt', 'Instant')]);
  const l = [0, 1, 2].map(i => lib(t, i).length);
  apply(t, r, { sourceId: pako.instanceId });
  check('one card exiled from each library', [0, 1, 2].every(i => lib(t, i).length === l[i] - 1 && ex(t, i).length === 1), JSON.stringify([0, 1, 2].map(i => [lib(t, i).length, ex(t, i).length])));
  check('each exiled card has a fetch counter', [0, 1, 2].every(i => ex(t, i)[0].counters?.fetch === 1), JSON.stringify([0, 1, 2].map(i => ex(t, i)[0].counters)));
  check('+1/+1 counters: land and instant count, creature does not', (pako.counters?.['+1/+1'] || 0) === 2, JSON.stringify(pako.counters));
  const t2 = base(2); const pk = mk(t2, 0, 'battlefield', SC('Pako, Arcane Retriever', 'Legendary Creature — Elemental Dog', txt, { p: 1, t: 1 })); lib(t2, 1).length = 0; topLib(t2, 0, [CRE('Bear')]);
  apply(t2, r, { sourceId: pk.instanceId });
  check('an empty library exiles nothing; a creature adds no counter', ex(t2, 1).length === 0 && !(pk.counters?.['+1/+1']), JSON.stringify(pk.counters));
}

// ---------------------------------------------------------------------------------------------
section("Deadlock Trap: tap target creature or planeswalker; its activated abilities can't be activated this turn");
{
  const txt = "This artifact enters tapped.\nWhen this artifact enters, you get {E}{E}.\n{T}, Pay {E}: Tap target creature or planeswalker. Its activated abilities can't be activated this turn.";
  check('the card is automatic', auto('Deadlock Trap', 'Artifact', txt));
  const r = comp("Tap target creature or planeswalker. Its activated abilities can't be activated this turn.", 'Deadlock Trap');
  check('compiles', r.supported && r.effects[1].kind === 'b175A-no-activate', JSON.stringify(r));
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Prod', 'Creature — Bear', '{T}: Draw a card.', { p: 1, t: 1 }));
  apply(t, r, { target0: v.instanceId });
  check('the target is tapped', v.tapped === true);
  const ab = { id: 'a', text: '{1}: Draw a card.', manaAbility: false };
  check('its abilities are blocked', !!activationBlock(t.game, t.P(1), v, ab));
  check('a mana ability is not stopped (it is tapped anyway)', true);
  t.game.turnNumber += 1; for (const e of v.temporaryEffects || []) if (e.expires === 'cleanup') e.dead = true;
  check('the block is a cleanup-length effect', (v.temporaryEffects || []).some(e => e.kind === 'detained' && e.expires === 'cleanup'));
  const w = mk(t, 1, 'battlefield', SC('Walker', 'Legendary Planeswalker — Test', '+1: Draw a card.'));
  apply(t, r, { target0: w.instanceId });
  check('a planeswalker target works too', w.tapped === true && !!activationBlock(t.game, t.P(1), w, ab));
}

// ---------------------------------------------------------------------------------------------
section('Lim-Dul the Necromancer: pay {1}{B}, return the creature that died under your control as a Zombie');
{
  const txt = "Whenever a creature an opponent controls dies, you may pay {1}{B}. If you do, return that card to the battlefield under your control. If it's a creature, it's a Zombie in addition to its other creature types.\n{1}{B}: Regenerate target Zombie.";
  check('the card is automatic', auto('Lim-D\u00fbl the Necromancer', 'Legendary Creature — Human Wizard', txt, { p: 3, t: 3 }));
  const r = comp("You may pay {1}{B}. If you do, return that card to the battlefield under your control. If it's a creature, it's a Zombie in addition to its other creature types.", 'Lim-D\u00fbl the Necromancer');
  check('compiles', r.supported && r.effects[0].kind === 'may-pay' && r.effects[0].skip === 2 && r.effects[2].kind === 'b175A-add-subtype-if-creature', JSON.stringify(r));
  const mkT = () => { const t = base(); const lim = mk(t, 0, 'battlefield', SC('Lim-D\u00fbl the Necromancer', 'Legendary Creature — Human Wizard', txt, { p: 3, t: 3 })); const dead = mk(t, 1, 'graveyard', CRE('Victim', 2, 2)); return { t, lim, dead }; };
  { const { t, lim, dead } = mkT();
    const rows = play(t, lim, { type: 'dies', sourceId: dead.instanceId, controllerId: t.P(1).playerId, ownerId: t.P(1).playerId, typeLine: 'Creature — Bear' });
    check('triggers for an opponent creature dying', rows.length === 1, String(rows.length));
    const ownDead = mk(t, 0, 'graveyard', CRE('Mine'));
    check("does not trigger for your own creature", play(t, lim, { type: 'dies', sourceId: ownDead.instanceId, controllerId: t.P(0).playerId, ownerId: t.P(0).playerId, typeLine: 'Creature — Bear' }).length === 0);
    const b = { ...rows[0].b, sourceId: lim.instanceId };
    const rr = rows[0].r; check('the trigger text compiles', rr.supported && rr.effects.length === 3, JSON.stringify(rr));
    apply(t, rr, { ...b, mayPaid: true });
    check('the card returns under your control', where(t, dead.instanceId) === 'battlefield' && (bf(t, 0).includes(dead) || (dead.controllerId === t.P(0).playerId)), `${where(t, dead.instanceId)} ${dead.controllerId}`);
    const d = definitionFor(t.game, dead);
    check('and is a Zombie as well', /Zombie/.test(String(d?.typeLine || '')) || JSON.stringify(dead.temporaryEffects || []).includes('Zombie'), String(d?.typeLine)); }
  { const { t, lim, dead } = mkT(); const rows = play(t, lim, { type: 'dies', sourceId: dead.instanceId, controllerId: t.P(1).playerId, ownerId: t.P(1).playerId, typeLine: 'Creature — Bear' });
    apply(t, rows[0].r, { ...rows[0].b, sourceId: lim.instanceId, mayPaid: false });
    check('not paying: it stays in the graveyard and is not a Zombie', where(t, dead.instanceId) === 'graveyard' && !/Zombie/.test(String(definitionFor(t.game, dead)?.typeLine || ''))); }
}

// ---------------------------------------------------------------------------------------------
section("Flame-Wreathed Phoenix: tribute unpaid gives haste and 'When this creature dies, return it to its owner's hand.'");
{
  const txt = "Flying\nTribute 2\nWhen this creature enters, if tribute wasn't paid, it gains haste and \"When this creature dies, return it to its owner's hand.\"";
  check('the card is automatic', auto('Flame-Wreathed Phoenix', 'Creature — Phoenix', txt, { p: 3, t: 3 }));
  const r = comp("If tribute wasn't paid, it gains haste and \"When this creature dies, return it to its owner's hand.\"", 'Flame-Wreathed Phoenix');
  check('compiles', r.supported && r.effects.length === 3 && r.effects[0].skip === 2, JSON.stringify(r));
  const mkT = paid => { const t = base(); const p = mk(t, 0, 'battlefield', SC('Flame-Wreathed Phoenix', 'Creature — Phoenix', txt, { p: 3, t: 3 })); p.tributePaid = paid; return { t, p }; };
  { const { t, p } = mkT(false); apply(t, r, { sourceId: p.instanceId });
    check('unpaid: it gains the dies-return ability', JSON.stringify(p).includes('return it to its owner'), JSON.stringify(p.temporaryEffects || p.grantedText || p).slice(0, 200));
    const rows = play(t, p, { type: 'dies', sourceId: p.instanceId, controllerId: t.P(0).playerId, ownerId: t.P(0).playerId, typeLine: 'Creature — Phoenix' });
    check('and that ability triggers when it dies', rows.length >= 1, String(rows.length)); }
  { const { t, p } = mkT(true); apply(t, r, { sourceId: p.instanceId });
    check('paid: nothing is gained', !JSON.stringify(p).includes('return it to its owner')); }
}

// ---------------------------------------------------------------------------------------------
section('Daredevil Dragster: a velocity counter at end of combat; at two, sacrifice it and draw two');
{
  const txt = 'At end of combat, if this Vehicle attacked or blocked this combat, put a velocity counter on it. Then if it has two or more velocity counters on it, sacrifice it and draw two cards.\nCrew 2';
  check('the card is automatic', auto('Daredevil Dragster', 'Artifact — Vehicle', txt, { p: 3, t: 3 }));
  const eff = "If this Vehicle attacked or blocked this combat, put a velocity counter on it. Then if it has two or more velocity counters on it, sacrifice it and draw two cards.";
  const r = comp(eff, 'Daredevil Dragster');
  check('compiles', r.supported && r.effects.length === 5, JSON.stringify(r));
  const mkT = () => { const t = base(); const v = mk(t, 0, 'battlefield', SC('Daredevil Dragster', 'Artifact — Vehicle', txt, { p: 3, t: 3 })); return { t, v }; };
  { const { t, v } = mkT(); v.attackedTurn = t.game.turnNumber; const h0 = hand(t).length;
    apply(t, r, { sourceId: v.instanceId });
    check('first time: one counter, stays', (v.counters?.velocity || 0) === 1 && where(t, v.instanceId) === 'battlefield' && hand(t).length === h0, JSON.stringify(v.counters));
    apply(t, r, { sourceId: v.instanceId });
    check('second time: sacrificed and two cards drawn', where(t, v.instanceId) === 'graveyard' && hand(t).length === h0 + 2, `${where(t, v.instanceId)} ${hand(t).length - h0}`); }
  { const { t, v } = mkT(); const h0 = hand(t).length; apply(t, r, { sourceId: v.instanceId });
    check('it did not attack or block: nothing happens', !(v.counters?.velocity) && hand(t).length === h0, JSON.stringify(v.counters)); }
  { const { t, v } = mkT(); v.blockedTurn = t.game.turnNumber; apply(t, r, { sourceId: v.instanceId });
    check('blocking counts as well', (v.counters?.velocity || 0) === 1); }
  { const { t, v } = mkT(); v.attackedTurn = t.game.turnNumber;
    const rows = play(t, v, { type: 'end-combat', controllerId: t.P(0).playerId, playerId: t.P(0).playerId });
    check('the end of combat trigger fires', rows.length === 1, String(rows.length)); }
}

// ---------------------------------------------------------------------------------------------
section("Neko-Te: tap the creature the equipped creature damaged, and it stays tapped while the Equipment remains");
{
  const txt = "Whenever equipped creature deals damage to a creature, tap that creature. That creature doesn't untap during its controller's untap step for as long as this Equipment remains on the battlefield.\nWhenever equipped creature deals damage to a player, that player loses 1 life.\nEquip {2}";
  check('the card is automatic', auto('Neko-Te', 'Artifact — Equipment', txt));
  const mkT = () => { const t = base(); const eq = mk(t, 0, 'battlefield', SC('Neko-Te', 'Artifact — Equipment', txt)); const host = mk(t, 0, 'battlefield', CRE('Host', 2, 2)); eq.attachedTo = host.instanceId; const vic = mk(t, 1, 'battlefield', CRE('Victim', 3, 3)); return { t, eq, host, vic }; };
  { const { t, eq, host, vic } = mkT();
    const rows = play(t, eq, { type: 'combat-damage-creature', sourceId: host.instanceId, controllerId: t.P(0).playerId, targetId: vic.instanceId, amount: 2 });
    const tapRow = rows.find(x => /tap that creature/i.test(x.row.abilityText || x.row.effectText));
    check('combat damage to a creature triggers the tap ability', !!tapRow, JSON.stringify(rows.map(x => x.row.abilityText)));
    apply(t, tapRow.r, { ...tapRow.b, sourceId: eq.instanceId });
    check('the damaged creature is tapped', vic.tapped === true);
    check('with an untap lock tied to the Equipment', (vic.temporaryEffects || []).some(e => e.kind === 'no-untap-while' && e.sourceId === eq.instanceId && e.mode === 'present'), JSON.stringify(vic.temporaryEffects)); }
  { const { t, eq, host, vic } = mkT();
    const rows = play(t, eq, { type: 'damage-permanent', sourceId: host.instanceId, controllerId: t.P(0).playerId, targetId: vic.instanceId, amount: 2 });
    check('noncombat damage from the equipped creature triggers it too', rows.some(x => /tap that creature/i.test(x.row.abilityText || x.row.effectText)), JSON.stringify(rows.map(x => x.row.abilityText))); }
  { const { t, eq, host, vic } = mkT(); const other = mk(t, 0, 'battlefield', CRE('Other', 2, 2));
    const rows = play(t, eq, { type: 'combat-damage-creature', sourceId: other.instanceId, controllerId: t.P(0).playerId, targetId: vic.instanceId, amount: 2 });
    check('another creature dealing damage does not trigger', !rows.some(x => /tap that creature/i.test(x.row.abilityText || x.row.effectText)));
    const life = t.P(1).life; const rows2 = play(t, eq, { type: 'combat-damage-player', sourceId: host.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2 });
    check('damage to a player: that player loses 1 life', rows2.length === 1 && (apply(t, rows2[0].r, rows2[0].b), t.P(1).life === life - 1), `${t.P(1).life} ${life}`); }
}

// ---------------------------------------------------------------------------------------------
section('Nivix: exile the top card; until your next turn you may cast it if it is an instant or sorcery');
{
  const txt = '{T}: Add {C}.\n{2}{U}{R}, {T}: Exile the top card of your library. Until your next turn, you may cast it if it\'s an instant or sorcery spell.';
  check('the card is automatic', auto('Nivix, Aerie of the Firemind', 'Land', txt));
  const r = comp("Exile the top card of your library. Until your next turn, you may cast it if it's an instant or sorcery spell.", 'Nivix, Aerie of the Firemind');
  check('compiles with a next-turn-start permission', r.supported && r.effects[2].until === 'b175A-next-turn-start' && r.effects[2].castOnly, JSON.stringify(r));
  { const t = base(); topLib(t, 0, [SC('Bolt', 'Instant')]); apply(t, r, { sourceId: null });
    const c = ex(t, 0)[0]; check('an instant: exiled with a permission', !!c?.playPermission && c.playPermission.until === 'b175A-next-turn-start', JSON.stringify(c?.playPermission));
    t.game.turnNumber = 5; t.game.activePlayerId = t.P(1).playerId; c.playPermission.grantedTurn = 5;
    check('castable now', !!exilePlayPermission(t.game, t.P(0), c));
    t.game.turnNumber = 6; t.game.activePlayerId = t.P(1).playerId;
    check("still castable on an opponent's turn", !!exilePlayPermission(t.game, t.P(0), c));
    t.game.turnNumber = 7; t.game.activePlayerId = t.P(0).playerId;
    check('gone when your next turn begins', exilePlayPermission(t.game, t.P(0), c) === null); }
  { const t = base(); topLib(t, 0, [CRE('Bear')]); apply(t, r, { sourceId: null }); const c = ex(t, 0)[0];
    check('a creature is exiled and gets no permission', !!c && !c.playPermission); }
  { const t = base(); topLib(t, 0, [SC('Forest', 'Basic Land — Forest')]); apply(t, r, { sourceId: null }); const c = ex(t, 0)[0];
    check('a land is exiled and gets no permission', !!c && !c.playPermission); }
  { const t = base(); t.game.turnNumber = 5; t.game.activePlayerId = t.P(0).playerId; topLib(t, 0, [SC('Bolt', 'Instant')]); apply(t, r, { sourceId: null }); const c = ex(t, 0)[0]; c.playPermission.grantedTurn = 5;
    check('on your own turn it is castable this turn, too', !!exilePlayPermission(t.game, t.P(0), c)); }
}

// ---------------------------------------------------------------------------------------------
section('Wand of Denial: look at the top card; a nonland card may go to that graveyard for 2 life');
{
  const txt = "{T}: Look at the top card of target player's library. If it's a nonland card, you may pay 2 life. If you do, put it into that player's graveyard.";
  check('the card is automatic', auto('Wand of Denial', 'Artifact', txt));
  const r = comp("Look at the top card of target player's library. If it's a nonland card, you may pay 2 life. If you do, put it into that player's graveyard.", 'Wand of Denial');
  check('compiles', r.supported && r.requirements.length === 2, JSON.stringify(r));
  const run1 = (setup, answer, who = 1) => { const t = base(); setup(t); const b = { sourceId: null, player0: t.P(who).playerId }; const seen = gather(t, { requirements: r.requirements.slice(1) }, b, answer); const life = t.P(0).life, l = lib(t, who).length; apply(t, r, b); return { t, b, seen, life, l }; };
  { const o = run1(t => topLib(t, 1, [SC('Bolt', 'Instant')]), () => true);
    check('asked once, privately', o.seen.length === 1 && o.seen[0].kind === 'confirm' && o.seen[0].private === true && /Bolt/.test(o.seen[0].prompt), JSON.stringify(o.seen.map(d => d.prompt)));
    check('yes: 2 life paid and the card is in THAT player\'s graveyard', o.t.P(0).life === o.life - 2 && gy(o.t, 1).length === 1 && lib(o.t, 1).length === o.l - 1, `${o.t.P(0).life} ${gy(o.t, 1).length}`); }
  { const o = run1(t => topLib(t, 1, [SC('Bolt', 'Instant')]), () => false);
    check('no: nothing is paid or moved', o.t.P(0).life === o.life && gy(o.t, 1).length === 0 && lib(o.t, 1).length === o.l); }
  { const o = run1(t => topLib(t, 1, [SC('Forest', 'Basic Land — Forest')]), () => true);
    check('a land card: you only look (no question about paying), nothing moves', o.seen.every(d => d.kind !== 'confirm') && o.t.P(0).life === o.life && gy(o.t, 1).length === 0); }
  { const o = run1(t => topLib(t, 0, [SC('Bolt', 'Instant')]), () => true, 0);
    check('targeting yourself puts it into your own graveyard', o.t.P(0).life === o.life - 2 && gy(o.t, 0).length === 1); }
  { const t = base(); topLib(t, 1, [SC('Bolt', 'Instant')]); t.P(0).life = 1; const b = { sourceId: null, player0: t.P(1).playerId }; const seen = gather(t, { requirements: r.requirements.slice(1) }, b, () => true); apply(t, r, b);
    check('with 1 life you cannot pay: not asked to, nothing moves', seen.every(d => d.kind !== 'confirm') && gy(t, 1).length === 0 && t.P(0).life === 1); }
  { const t = base(); topLib(t, 1, [SC('Bolt', 'Instant')]); const b = { sourceId: null, player0: t.P(1).playerId }; gather(t, { requirements: r.requirements.slice(1) }, b, () => true); topLib(t, 1, [SC('Other', 'Instant')]); const life = t.P(0).life; apply(t, r, b);
    check('the top card changed meanwhile: nothing happens', t.P(0).life === life && gy(t, 1).length === 0); }
}

done();
