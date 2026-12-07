// Seats played by the practice bot in a game on this device (idea testbot: Test Deck against a precon, no second person).
// The bot is the one the practice games use (src/game/bot.js, run by src/game/practice-match.js); here it plays one
// move at a time, a moment apart, whenever the game waits on a bot seat, so the person can follow what it does.
// The refusal handling is the same as in practice-match.js playMatch: a refused play is given up for the turn, a refused
// answer tries the next-best answer, and a turn that never ends is ended.
//
// attachBots(game, controller) → { stop } ; nothing happens in a game without bot seats.

import { botIntent } from '../game/bot.js';

const QUICK = 150, SLOW = 650;          // ms before a bot answers or passes / before it plays, attacks or blocks
const MAX_TURN_MOVES = 500;

export const isBot = (game, playerId) => !!game.players.find(p => p.playerId === playerId)?.bot;
export const hasBots = game => game.players.some(p => p.bot);

export function attachBots(game, controller, { quick = QUICK, slow = SLOW } = {}) {
  if (!hasBots(game)) return { stop() {}, tick() {} };
  const memos = new Map();          // playerId → the bot's memory for this turn (bot.js)
  let timer = null, stopped = false, turnAt = -1, turnMoves = 0;
  const memoOf = id => { if (!memos.has(id)) memos.set(id, { failed: new Set(), used: new Set(), idle: 0 }); return memos.get(id); };
  const as = id => ({ playerId: id, isHost: true });

  function step() {
    timer = null;
    if (stopped || game.status === 'complete') return;
    const actor = controller.actorId();
    if (!actor || !isBot(game, actor)) return;
    if (game.turnNumber !== turnAt) { turnAt = game.turnNumber; turnMoves = 0; }
    if (++turnMoves > MAX_TURN_MOVES) {
      // A loop the bot cannot see: give up on what it is doing and end its turn.
      if (game.flow.op?.decision?.cancellable !== false) controller.dispatch({ type: 'cancel' }, as(actor));
      controller.dispatch({ type: 'end-turn' }, as(actor));
      turnMoves = 0;
      return schedule();
    }
    const i = game.players.findIndex(p => p.playerId === actor);
    const memo = memoOf(actor);
    let intent;
    try { ({ intent } = botIntent(game, controller.view(as(actor)), i, memo, Math.random)); }
    catch (error) { console.warn('Practice bot', error); intent = null; }
    if (!intent) intent = { type: 'pass' };
    let r;
    try { r = controller.dispatch(intent, as(actor)); }
    catch (error) { console.warn('Practice bot', error); r = { ok: false, error: String(error?.message || error) }; }
    if (r.ok) {
      memo.idle = 0;
      if (intent.type !== 'answer') { memo.tries = 0; memo.lastKey = null; }
      if (intent.type === 'play' || intent.type === 'activate') memo.lastPlay = intent.instanceId;
    } else {
      memo.idle = (memo.idle || 0) + 1;
      if (intent.type === 'answer') {
        memo.lastKey = intent.key; memo.tries = (memo.tries || 0) + 1;
        if (memo.tries > 3 && game.flow.op?.decision?.cancellable !== false) { controller.dispatch({ type: 'cancel' }, as(actor)); memo.tries = 0; memo.lastKey = null; if (memo.lastPlay) memo.failed.add(memo.lastPlay); }
      } else if (intent.type === 'play' || intent.type === 'activate') {
        memo.failed.add(intent.instanceId);
        if (game.flow.op?.decision?.cancellable) controller.dispatch({ type: 'cancel' }, as(actor));
      } else if (intent.type === 'attack') memo.attacked = true;
      if (game.flow.op && game.flow.op.decision?.cancellable && memo.idle > 8) { controller.dispatch({ type: 'cancel' }, as(actor)); if (memo.lastPlay) memo.failed.add(memo.lastPlay); }
      if (memo.idle > 30) { const n = controller.dispatch({ type: 'next-phase' }, as(actor)); if (!n.ok) controller.dispatch({ type: 'pass' }, as(actor)); }
      if (memo.idle > 80) { memo.idle = 0; controller.dispatch({ type: 'end-turn' }, as(actor)); }
    }
    schedule();
  }

  function schedule() {
    if (stopped || timer || game.status === 'complete') return;
    const actor = controller.actorId();
    if (!actor || !isBot(game, actor)) return;
    const kind = game.flow.op ? 'decision' : '';
    timer = setTimeout(step, kind ? quick : nextDelay(game, actor, quick, slow));
  }

  const off = controller.subscribe ? controller.subscribe(() => schedule()) : () => {};
  return { stop() { stopped = true; clearTimeout(timer); timer = null; off(); }, tick: schedule };
}

// Passing priority is quick; the bot's own turn and combat get a pause so the person sees each play.
function nextDelay(game, actor, quick, slow) {
  return game.activePlayerId === actor ? slow : quick;
}
