// ===== V4 Phase 10: the Improve sheet of a saved deck (owner's directive, Part VIII section 28) =====
// Engine side: engine/improve.js (improveCheck, improvePlan, improveCompare). handleAct passes every im-* action here first
// (improveAct). The sheet only proposes: the deck changes when the player taps Apply (the version before is kept in History by
// touch -> versionMark, labelled "Improve: N changes"), or the proposal is saved as a new deck and the original left alone.
// Wording and layout picked under the roadmap rule; every pick comes from the shared engines.
(function imStyle() {
  if (typeof document === 'undefined' || document.getElementById('im-style')) return;
  const s = document.createElement('style');
  s.id = 'im-style';
  s.textContent =
    '.imgoals{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}.imgoals .btn.on{outline:2px solid var(--violet,#8a5cf6);outline-offset:-2px}' +
    '.imweak{margin:0 0 10px;padding:0;list-style:none}.imweak li{display:flex;gap:8px;align-items:center;padding:4px 0;border-bottom:1px solid var(--line,#2a1f4a)}.imweak li span{flex:1;min-width:0}' +
    '.imweak li.s2 span::before{content:"● ";color:#d9534f}.imweak li.s1 span::before{content:"● ";color:#d9a13f}' +
    '.imopts{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin:0 0 10px}.imopts label{display:flex;gap:6px;align-items:center}.imopts input[type=number]{width:90px}' +
    '.imcmp{width:100%;border-collapse:collapse;margin:4px 0 10px;font-size:14px}.imcmp th,.imcmp td{padding:3px 6px;text-align:right;border-bottom:1px solid var(--line,#2a1f4a)}.imcmp th:first-child,.imcmp td:first-child{text-align:left}' +
    '.imcmp .up{color:#3fbf7f}.imcmp .dn{color:#e0705a}' +
    '.imsw{display:grid;grid-template-columns:28px 1fr;gap:2px 8px;padding:8px 2px;border-bottom:1px solid var(--line,#2a1f4a)}.imsw>*{min-width:0}.imsw.off{opacity:.5}' +
    '.imsw .io{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:baseline}.imsw .io b{cursor:pointer;overflow-wrap:anywhere}.imsw .why{font-size:12px;opacity:.8;flex-basis:100%}' +
    '.imsw .acts{grid-column:2;display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}.imsw .acts .btn{padding:3px 9px;min-height:30px}' +
    '.imfoot{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:10px}';
  document.head.appendChild(s);
})();
const IM_KIND_LABEL = {ramp: 'Ramp', draw: 'Card draw', removal: 'Removal', wipe: 'Board wipes', landsUp: 'More lands', landsDown: 'Fewer lands', rampDown: 'Less ramp', drawDown: 'Less card draw', removalDown: 'Less removal', wipeDown: 'Fewer board wipes', curve: 'Lower curve', wins: 'Ways to win', mana: 'Better mana'};
// The sheet's state for the deck it was opened on: goal and options, cards kept or left out for this proposal, swaps unticked.
function imState(d) {
  if (!S.im || S.im.id !== d.id) {
    const k = typeof contractOf === 'function' ? contractOf(d) : null,
      b = k && k.budget && k.budget.total;
    S.im = {id: d.id, goal: 'stronger', kind: 'ramp', budget: b || '', theme: '@commander', types: 'creature', ownOnly: false, lock: [], exclude: [], off: [], P: null, C: null, busy: false};
  }
  return S.im;
}
function imOpts(I) {
  const o = {goal: I.goal, kind: I.kind, lock: I.lock, exclude: I.exclude, own: ownSet(), ownOnly: !!I.ownOnly};
  if (+I.budget > 0) o.budget = +I.budget;
  if (I.goal === 'theme' && I.theme) o.theme = {sets: [], universes: [I.theme], types: I.types === 'all' ? [] : ['creature']};
  return o;
}
function imChosen(I) {
  return I.P ? I.P.swaps.filter(p => !I.off.includes(p.cut)) : [];
}
function openImprove() {
  const d = cur();
  if (!d) return;
  if (d.format !== 'commander' || !d.commander) {
    toast('Improve works on Commander decks with a commander.');
    return;
  }
  const I = imState(d);
  let W = {items: []};
  try {
    W = improveCheck(d, {own: ownSet()});
  } catch (e) {}
  const goalBtn = (g, lab) => '<button class="btn sm' + (I.goal === g ? ' on' : '') + '" data-act="im-goal" data-v="' + g + '">' + esc(lab) + '</button>';
  const universes = [['@commander', 'Your commander’s universe']].concat(Object.keys(ARCH_UNIVERSES).map(u => [u, ARCH_UNIVERSES[u].label]));
  const opts =
    '<div class="imopts">' +
    (I.goal === 'fix'
      ? '<label>Category <select id="im-kind">' + IMPROVE_KINDS.map(k => '<option value="' + k + '"' + (I.kind === k ? ' selected' : '') + '>' + IM_KIND_LABEL[k] + '</option>').join('') + '</select></label>'
      : '') +
    (I.goal === 'theme'
      ? '<label>Theme <select id="im-theme">' + universes.map(([u, l]) => '<option value="' + u + '"' + (I.theme === u ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></label>' +
        '<label>For <select id="im-types"><option value="creature"' + (I.types !== 'all' ? ' selected' : '') + '>Creatures</option><option value="all"' + (I.types === 'all' ? ' selected' : '') + '>Every card type</option></select></label>'
      : '') +
    '<label>Budget to complete $<input type="number" id="im-budget" min="0" step="5" inputmode="decimal" placeholder="none" value="' + esc(I.budget || '') + '"></label>' +
    '<label><input type="checkbox" id="im-own"' + (I.ownOnly ? ' checked' : '') + '> Only cards I own</label>' +
    '</div>';
  const weak = W.items.length
    ? '<ul class="imweak">' +
      W.items
        .map(
          x =>
            '<li class="s' + x.sev + '"><span>' + esc(x.text) + '</span>' +
            (x.goal !== 'legal' ? '<button class="btn sm" data-act="im-weak" data-v="' + esc(x.goal) + '" data-n="' + esc(x.kind || '') + '">Fix</button>' : '') +
            '</li>'
        )
        .join('') +
      '</ul>'
    : '<p class="note">No clear weak spots: jobs, lands, curve, staples and ways to win all look right. You can still look for stronger, cheaper or more on-theme cards.</p>';
  setModal(
    '<div class="panel" role="dialog" aria-label="Improve this deck"><div class="ph"><h2>Improve · ' + esc(d.name) + '</h2><button class="ico" data-act="close" aria-label="Close">×</button></div>' +
    '<p class="note" style="margin:0 0 8px">Nothing changes until you tap Apply. The deck as it is now is kept in Version history.</p>' +
    '<span class="lab">What could be better</span>' + weak +
    (W.win && W.win.text ? '<p class="note" style="margin:0 0 10px">' + esc(W.win.text) + '</p>' : '') +
    '<span class="lab">What do you want?</span><div class="imgoals">' +
    goalBtn('stronger', 'Make it stronger') + goalBtn('fix', 'Improve a category') + goalBtn('cheaper', 'Make it cheaper') + goalBtn('theme', 'More on theme') + goalBtn('staples', 'Restore staples') + goalBtn('apex', 'Apex optimize') +
    '</div>' + opts +
    (I.lock.length || I.exclude.length
      ? '<p class="note" style="margin:0 0 8px">' +
        (I.lock.length ? 'Keeping: ' + I.lock.map(esc).join(', ') + '. ' : '') +
        (I.exclude.length ? 'Not suggesting: ' + I.exclude.map(esc).join(', ') + '. ' : '') +
        '<button class="btn sm" data-act="im-reset">Clear</button></p>'
      : '') +
    '<div class="imfoot"><button class="btn pri" data-act="im-go">' + (I.busy ? 'Working…' : 'Propose changes') + '</button></div>' +
    '<div id="im-out">' + (I.P ? imProposalHtml(d, I) : '') + '</div></div>');
  $('#modal').hidden = false;
}
function imDelta(a, b, unit, lowGood) {
  if (a == null || b == null) return '';
  const v = Math.round((b - a) * 100) / 100;
  if (!v) return '';
  const good = lowGood ? v < 0 : v > 0;
  return ' <span class="' + (good ? 'up' : 'dn') + '">(' + (v > 0 ? '+' : '−') + (unit === '$' ? '$' + Math.abs(v).toFixed(2) : Math.abs(v)) + ')</span>';
}
function imProposalHtml(d, I) {
  const P = I.P,
    C = I.C;
  if (!P.swaps.length)
    return '<p class="note">No changes to propose for this goal' + (P.notes.length ? ': ' + P.notes.map(esc).join(' ') : '.') + '</p>';
  const row = (lab, f, unit, lowGood, tgt) =>
    '<tr><td>' + lab + '</td><td>' + (unit === '$' ? '$' + f(C.before).toFixed(2) : f(C.before)) + (tgt ? ' / ' + tgt : '') + '</td><td>' + (unit === '$' ? '$' + f(C.after).toFixed(2) : f(C.after)) + imDelta(f(C.before), f(C.after), unit, lowGood) + '</td></tr>';
  const T = C.before.targets;
  const table = C
    ? '<table class="imcmp"><tr><th></th><th>Now</th><th>Proposed</th></tr>' +
      row('Cards', x => x.size) +
      row('Cost to complete', x => x.cost, '$', true) +
      row('Deck value', x => x.value, '$', true) +
      row('Cards you own', x => x.owned) +
      row('Lands', x => x.lands, '', false, T.lands) +
      row('Average mana value', x => x.avg, '', true) +
      ['ramp', 'draw', 'removal', 'wipe'].map(r => row(IM_KIND_LABEL[r], x => x.roles[r] || 0, '', false, T[r])).join('') +
      (C.before.wins != null ? row('Ways to win', x => x.wins) : '') +
      (P.budget.limit != null ? '<tr><td>Budget</td><td colspan="2">$' + P.budget.limit.toFixed(2) + (C.after.cost <= P.budget.limit ? ' · fits' : ' · still over') + '</td></tr>' : '') +
      '</table>'
    : '';
  const own = ownSet();
  const sw = P.swaps
    .map(p => {
      const off = I.off.includes(p.cut),
        ca = find(p.add),
        owned = ca && own.has(ca._n);
      return (
        '<div class="imsw' + (off ? ' off' : '') + '"><input type="checkbox" data-act="im-tick" data-n="' + esc(p.cut) + '" aria-label="Include this change"' + (off ? '' : ' checked') + '>' +
        '<div><div class="io"><span class="chip">Out</span><b data-act="card" data-n="' + esc(p.cut) + '">' + esc(p.cut) + '</b><span class="why">' + esc(p.cutWhy.join(' · ')) + '</span></div>' +
        '<div class="io"><span class="chip good">In</span><b data-act="card" data-n="' + esc(p.add) + '">' + esc(p.add) + '</b>' +
        (owned ? '<span class="chip good">Owned</span>' : '<span class="chip">' + money(ca) + '</span>' + colBusyChip(p.add, cur())) +
        (p.dp ? '<span class="note">' + (p.dp > 0 ? '+$' + p.dp.toFixed(2) : '−$' + (-p.dp).toFixed(2)) + ' to complete</span>' : '') +
        '<span class="why">' + esc(p.why.join(' · ')) + '</span></div></div>' +
        '<div class="acts"><button class="btn sm" data-act="im-keep" data-n="' + esc(p.cut) + '">Keep ' + esc(p.cut.split(' // ')[0]) + '</button>' +
        '<button class="btn sm" data-act="im-never" data-n="' + esc(p.add) + '">Don’t suggest ' + esc(p.add.split(' // ')[0]) + '</button></div></div>'
      );
    })
    .join('');
  const n = imChosen(I).length;
  return (
    '<span class="lab">Compared with your deck now</span>' + table +
    (P.notes.length ? '<p class="note">' + P.notes.map(esc).join(' ') + '</p>' : '') +
    '<span class="lab">' + P.swaps.length + ' proposed change' + (P.swaps.length === 1 ? '' : 's') + '</span>' + sw +
    '<div class="imfoot"><button class="btn" data-act="close">Cancel</button><button class="btn" data-act="im-copy"' + (n ? '' : ' disabled') + '>Save as a new deck</button>' +
    '<button class="btn pri" data-act="im-apply"' + (n ? '' : ' disabled') + '>Apply ' + n + ' change' + (n === 1 ? '' : 's') + '</button></div>'
  );
}
// Run the proposal for the sheet's goal (after the sheet shows "Working…": the upgrade search takes a moment).
function imRun(d) {
  const I = imState(d);
  I.busy = true;
  openImprove();
  setTimeout(() => {
    try {
      I.P = improvePlan(d, imOpts(I));
      I.off = [];
      I.C = improveCompare(d, I.P.swaps, {own: ownSet()});
    } catch (e) {
      I.P = {swaps: [], notes: ['Could not make a proposal for this deck.'], budget: {}};
      I.C = null;
    }
    I.busy = false;
    if (cur() && cur().id === d.id && !$('#modal').hidden) openImprove();
  }, 30);
}
function imRecompare(d) {
  const I = imState(d);
  I.C = improveCompare(d, imChosen(I), {own: ownSet()});
  openImprove();
}
// im-* actions. Returns true when handled.
function improveAct(act, v, n, d) {
  if (act === 'im-open') {
    openImprove();
    return true;
  }
  if (!d) return false;
  const I = imState(d);
  const readOpts = () => {
    const b = $('#im-budget'),
      o = $('#im-own'),
      k = $('#im-kind'),
      t = $('#im-theme'),
      ty = $('#im-types');
    if (b) I.budget = b.value;
    if (o) I.ownOnly = o.checked;
    if (k) I.kind = k.value;
    if (t) I.theme = t.value;
    if (ty) I.types = ty.value;
  };
  switch (act) {
    case 'im-goal':
      readOpts();
      I.goal = v;
      I.P = null;
      openImprove();
      return true;
    case 'im-weak':
      readOpts();
      I.goal = v === 'legal' ? 'stronger' : v;
      if (n) I.kind = n;
      imRun(d);
      return true;
    case 'im-go':
      readOpts();
      imRun(d);
      return true;
    case 'im-reset':
      I.lock = [];
      I.exclude = [];
      imRun(d);
      return true;
    case 'im-keep':
      readOpts();
      if (n && !I.lock.includes(n)) I.lock.push(n);
      imRun(d);
      return true;
    case 'im-never':
      readOpts();
      if (n && !I.exclude.includes(n)) I.exclude.push(n);
      imRun(d);
      return true;
    case 'im-tick':
      I.off = I.off.includes(n) ? I.off.filter(x => x !== n) : I.off.concat(n);
      imRecompare(d);
      return true;
    case 'im-apply': {
      const L = imChosen(I).filter(p => entryOf(d, p.cut) && !entryOf(d, p.add));
      if (!L.length) return true;
      UNDO.label = 'Improve: ' + L.length + ' change' + (L.length === 1 ? '' : 's');
      S.saveNow = true;
      L.forEach(p => doSwap(d, {cut: p.cut, add: p.add, q: p.q || 1}, 0));
      S.im = null;
      $('#modal').hidden = true;
      touch();
      render();
      toast('Applied ' + L.length + ' change' + (L.length === 1 ? '' : 's') + '. The deck before is in Version history.');
      return true;
    }
    case 'im-copy': {
      const L = imChosen(I);
      if (!L.length) return true;
      const cp = improveAfter(d, L);
      cp.id = uid();
      cp.name = d.name.replace(/ \(improved( \d+)?\)$/, '') + ' (improved)';
      cp.example = false;
      cp.libOf = libRoot(d); // the same paper deck as the one it was copied from (ui/collection.js)
      delete cp.regenUndo;
      delete cp.base;
      delete cp.versions;
      L.forEach(p => {
        const e = entryOf(cp, p.add);
        if (e) e.hist = [{n: p.cut, q: p.q || 1, step: 0}];
      });
      S.profile.decks.splice(S.profile.decks.indexOf(d) + 1, 0, cp);
      S.deckId = cp.id;
      S.im = null;
      $('#modal').hidden = true;
      S.saveNow = true;
      touch();
      render();
      toast('Saved as “' + cp.name + '”. ' + d.name + ' is unchanged.');
      return true;
    }
  }
  return false;
}
