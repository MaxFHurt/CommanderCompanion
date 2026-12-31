// The one reading of "does a built deck have a health problem" for the test tools (genhealth.js, health.js), so they can't drift from
// the Health tab. A check is a problem when the tab reads it Okay or Bad (ui/health.js hpLevel; Great and Good are healthy), less what
// Aaron left to the tab as a warning only: too many of something (UP.hOver 0, 28 Dec: "I don't want new decks mana capped. Just
// clearly warned") and the main plan count (UP.planFill 0). Cards the deck can't use count as well (UP.hUse 1).
// Usage: require('./healthread.js')(H.run, engineDir); then inside run(): hrRows(d), hrRead(d), hrOver(d).
const fs = require('fs'), path = require('path');
module.exports = (run, dir) => {
  run(/^function hpLevel[\s\S]*?^}/m.exec(fs.readFileSync(path.join(dir, 'ui/health.js'), 'utf8'))[0]);
  // every check that isn't on target, with its level
  run(`function hrRows(x) { const A = analyze(x), e = evaluateDeck(x); return deckHealth(x, A, e).map(y => Object.assign(y, {lv: hpLevel(y, x, A, e)})).filter(y => y.s !== 'good'); }`);
  run(`const hrLow = y => y.lv === 'okay' || y.lv === 'bad' || y.k === 'Legal'`);
  // the problems a built deck must not start with
  run(`function hrRead(x) { return hrRows(x).filter(y => hrLow(y) && (UP.hOver || y.side !== 'over')).filter(y => y.k !== 'Main plan' || UP.planFill).map(y => y.k + ' ' + y.t)
    .concat(UP.hUse ? cardUse(x).list.filter(y => !entryOf(x, y.n).l).map(y => 'Card use ' + y.n) : []); }`);
  // the warnings the Health tab still shows for too many (allowed in a built deck)
  run(`function hrOver(x) { return UP.hOver ? [] : hrRows(x).filter(y => hrLow(y) && y.side === 'over').map(y => y.k + ' ' + y.t); }`);
};
