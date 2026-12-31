// b204C: Cases (rules 719). A Case's "To solve — <condition>" is a triggered ability at the beginning of its controller's end step
// (keyword-triggers.js adds it while the condition holds; it is checked again as it resolves) that gives the permanent the solved
// designation (card.solved, cleared when it changes zones). overlay.js removes the "Solved —" lines from an unsolved Case on the
// battlefield, so their static, triggered and activated abilities only exist while it is solved.
import { parseCondition, conditionHolds, definitionFor, locateCardInGame } from './effects.js';

const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20 };
const num = w => NUM[String(w).toLowerCase()] ?? (/^\d+$/.test(w) ? Number(w) : null);

export const isCaseB204C = def => /\bCase\b/.test(String(def?.typeLine || '')) && /(?:^|\n)To solve — /.test(String(def?.oracleText || ''));
const toSolveText = text => String(text || '').replace(/\r|\([^()]*\)/g, '').match(/(?:^|\n)To solve — ([^\n]+?)\.?\s*(?:\n|$)/)?.[1]?.replace(/’/g, "'") || null;

/** The "To solve" condition as a test, or null when the game cannot read it (the Case then stays by hand). */
export function parseToSolveB204C(oracleText) {
  const t = toSolveText(oracleText);
  if (!t) return null;
  let m;
  if ((m = t.match(/^you've gained (\w+) or more life this turn$/i)) && num(m[1]) != null) return { b204C: 'gained', n: num(m[1]) };
  if ((m = t.match(/^you control no suspected (\w+?)s$/i))) return { b204C: 'no-suspected', type: m[1] };
  if ((m = t.match(/^there are (\w+) or more cards in your graveyard$/i)) && num(m[1]) != null) return { b204C: 'graveyard', n: num(m[1]) };
  if (/^there are five colors among permanents you control$/i.test(t)) return { b204C: 'colors', n: 5 };
  if ((m = t.match(/^(\w+) or more creatures attacked this turn$/i)) && num(m[1]) != null) return { b204C: 'attacked', n: num(m[1]) };
  if ((m = t.match(/^(\w+) or more creature cards were put into graveyards from anywhere this turn$/i)) && num(m[1]) != null) return { b204C: 'creature-cards', n: num(m[1]) };
  if ((m = t.match(/^(\w+) or more sources you controlled dealt damage this turn$/i)) && num(m[1]) != null) return { b204C: 'sources', n: num(m[1]) };
  const c = parseCondition(t);
  return c && !Object.values(c).includes(null) ? c : null;
}

function holds(game, controllerId, cond, sourceId) {
  if (!cond.b204C) return !!conditionHolds(game, controllerId, cond, { sourceId });
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const field = me?.deck?.battlefield || [], tally = game.caseTallyB204C?.turn === game.turnNumber ? game.caseTallyB204C : null;
  switch (cond.b204C) {
    case 'gained': { const g = game.gainedLifeTurn?.[controllerId]; return g?.turn === game.turnNumber && g.n >= cond.n; }
    case 'no-suspected': return !field.some(c => { const d = definitionFor(game, c); return c.suspected && !c.phasedOut && (new RegExp(`\\b${cond.type}\\b`).test(d?.typeLine || '') || /\bChangeling\b/i.test(d?.oracleText || '')); });
    case 'graveyard': return (me?.deck?.graveyard || []).length >= cond.n;
    case 'colors': return new Set(field.filter(c => !c.phasedOut).flatMap(c => definitionFor(game, c)?.colors || [])).size >= cond.n;
    case 'attacked': return (tally?.attackers || []).length >= cond.n;
    case 'creature-cards': return (tally?.creatureCards || 0) >= cond.n;
    case 'sources': return (tally?.sources?.[controllerId] || []).length >= cond.n;
    default: return false;
  }
}

/** This turn's attackers, creature cards put into graveyards and damage sources (triggers.js, for every event). */
export function noteB204C(game, event) {
  const type = event?.type;
  const damage = ['combat-damage-player', 'combat-damage-creature', 'damage-player', 'damage-permanent'].includes(type) && Number(event.amount || 0) > 0 && event.sourceId;
  const buried = type === 'put-into-graveyard' && !event.token && /\bCreature\b/.test(String(event.typeLine || '').split('—')[0]);
  if (!damage && !buried && type !== 'attackers-declared') return;
  if (game.caseTallyB204C?.turn !== game.turnNumber) game.caseTallyB204C = { turn: game.turnNumber, attackers: [], creatureCards: 0, sources: {} };
  const t = game.caseTallyB204C;
  if (type === 'attackers-declared') t.attackers = [...new Set([...t.attackers, ...(event.attackers || [])])];
  if (buried) t.creatureCards++;
  if (damage) {
    const hit = locateCardInGame(game, event.sourceId), who = hit?.card?.controllerId || hit?.card?.ownerId || event.controllerId;
    if (who) t.sources[who] = [...new Set([...(t.sources[who] || []), event.sourceId])];
  }
}

/** keyword-triggers.js: "At the beginning of your end step, if this Case is unsolved and <condition>, it becomes solved." */
export function caseTriggerB204C(game, row, event, add) {
  if (event.type !== 'end-step' || row.zone !== 'battlefield' || row.lastKnown || row.card.solved) return;
  if (event.playerId !== row.player.playerId || !isCaseB204C(row.definition)) return;
  const cond = parseToSolveB204C(row.definition.oracleText);
  if (!cond || !holds(game, row.player.playerId, cond, row.card.instanceId)) return;
  add('case-solve', `To solve — ${toSolveText(row.definition.oracleText)}.`, '', { compiled: { supported: true, requirements: [], unsupported: [], effects: [{ kind: 'b204C-solve' }] } });
}

export function applySolveB204C(game, controllerId, bindings, notes) {
  const hit = locateCardInGame(game, bindings.sourceId);
  if (!hit || hit.zone !== 'battlefield' || hit.card.solved) return;
  const def = definitionFor(game, hit.card), cond = parseToSolveB204C(def?.oracleText);
  if (!cond || !holds(game, controllerId, cond, hit.card.instanceId)) { notes.push(`${def?.name || 'The Case'} is not solved: its condition is no longer met.`); return; }
  hit.card.solved = true;
  notes.push(`${def?.name || 'The Case'} is solved.`);
}

/** Case of the Gateway Express: "each creature you control deals 1 damage to that creature" was read as one damage in all. */
export function compileVolleyB204C(text) {
  if (!/^choose target creature you don['’]t control\. each creature you control deals 1 damage to that creature\.?$/i.test(String(text || '').trim())) return null;
  const scope = "target creature you don't control";
  return { supported: true, unsupported: [], requirements: [{ kind: 'target', bind: 'target0', scope, label: scope }], effects: [{ kind: 'b204C-volley', bind: 'target0', amount: 1 }] };
}

/** abilities.js: a Case's static lines the game does not apply (the audit's looser verdict must not pass them). Cost reductions are read by casting.js. */
export const caseGapsB204C = unsupported => unsupported.filter(u => u.startsWith('Static: ') && !/^Static: [A-Za-z ]+ spells you cast cost \{\d+\} less to cast\.?$/.test(u)).map(u => `Other: a Case line the game does not apply: ${u.slice(8)}`);
