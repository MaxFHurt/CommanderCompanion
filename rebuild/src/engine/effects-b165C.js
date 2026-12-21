// Phase 15 batch 55 (agent C), third pass over the most popular by-hand cards. All code here; other files have only small hook lines.
//  - Nykthos Paragon: "put that many +1/+1 counters on each creature you control" (that many = the trigger's amount)
//  - Puppeteer Clique / Macabre Mockery / Ashen Powder: "Put target creature card from an opponent's graveyard onto the battlefield under your control." (only opponents' graveyards are offered)
//  - Mogis, God of Slaughter: "SELF deals 2 damage to that player unless they sacrifice a creature of their choice." (that player = the trigger's player decides)
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

/** Whole-text reader: returns a compiled result or null. */
export function wholeB165C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!s) return null;

  // --- Mogis: the damage to the trigger's player is skipped when that player sacrifices a creature of their choice (asked of them: requirement b101-unless)
  if ((m = s.match(/^([A-Z][\w'-]*(?:,? [A-Za-z'-]+)*?|this (?:creature|permanent|enchantment|artifact)) deals (\d+) damage to that player unless they sacrifice a creature of their choice\.?$/))
    && (/^this /i.test(m[1]) || (sourceName && sourceName.startsWith(m[1])))) {
    const r = compileFn(`This permanent deals ${m[2]} damage to that player.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.effects[0].bind !== 'eventPlayer') return null;
    return done([{ kind: 'b101-unless-do', bind: 'unless0', mode: 'sacrifice', deciderBind: 'eventPlayer', skip: 1, sourceName }, ...r.effects],
      [{ kind: 'b101-unless', bind: 'unless0', mode: 'sacrifice', deciderBind: 'eventPlayer', sourceName, what: 'the damage', label: 'Decide' }]);
  }

  // --- Nykthos Paragon: "that many" is the life gained (the trigger's amount); the counters go on each creature you control
  if ((m = s.match(/^(you may )?put that many (\+1\/\+1|-1\/-1) counters on each creature you control\.?$/i))) {
    const r = compileFn(`Put one ${m[2]} counter on each creature you control.`, { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'counter-each' || e.amount !== 1 || r.requirements.length) return null;
    const eff = { ...e, amount: { kind: 'binding', bind: 'thatMany' } };
    if (!m[1]) return done([eff]);
    return done([{ kind: 'condition', test: 'chosen', bind: 'b165Opt', skip: 1 }, eff], [{ kind: 'yes-no', bind: 'b165Opt', label: `Put that many ${m[2]} counters on each creature you control?` }]);
  }

  // --- "Put target <type> card from an opponent's graveyard onto the battlefield under your control." (+ Puppeteer Clique's haste / exile rider)
  if ((m = s.match(/^((?:put|return) target (?:creature|artifact|land|enchantment|permanent|[a-z]+) card) from an opponent's graveyard (onto|to) the battlefield under your control\.?((?: it gains haste\. at the beginning of your next end step, exile it\.)?)$/i))) {
    const r = compileFn(`${m[1]} from a graveyard ${m[2]} the battlefield under your control.${m[3]}`, { sourceName });
    const q = r?.requirements?.[0];
    if (!ok(r) || r.requirements.length !== 1 || q.kind !== 'graveyard-target' || r.effects[0]?.kind !== 'return-from-graveyard' || r.effects[0].to !== 'battlefield' || r.effects[0].tapped) return null;
    if (/\b(?:non|legendary|with)\b/i.test(q.scope)) return null;
    return { ...r, requirements: [{ ...q, scope: `${q.scope} in an opponent's graveyard`, label: `${q.label.replace(/ in a graveyard$/, '')} in an opponent's graveyard` }] };
  }
  return null;
}
