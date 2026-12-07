// ----- goldfish judge (idea practicejudge, 7 Dec 2026) -----
// Seeded solo games played to a win, to tell two builds of one commander apart. The practice-match bot (src/game) plays a full
// table on the rules engine, but it cannot play most combo and engine cards until the card long tail is automated, and the
// precons won most tables, so its games rarely separated two strong decks. These games use practice.js's mana model (lands,
// rocks, dorks, land ramp, one-shot draw, colours) and add what makes a strong deck faster:
//   - winning combos (Commander Spellbook, COMBOS): the game is won the turn every piece is out (permanents in play, the
//     commander cast, instants and sorceries in hand with the mana left to cast them);
//   - tutors: fetch the missing piece of the nearest winning combo, else the best card for the turn (mana early, threats later);
//   - engines: a permanent that draws on a repeated trigger or an ability draws one card a turn (at most three engines count);
//     repeated drain ("whenever ... each opponent loses N life") and token makers add their damage each turn;
//   - combat: every creature that is not summoning sick attacks the opponent with the least life; commander damage counts.
// A table of three stand-in opponents (40 life each), not real decks: each builds a board of a precon's pace (grow power a
// turn), blocks part of the attack, attacks back (a third of their power comes at this deck) and removes this deck's best
// creature now and then (half as often with protection out; a removed commander comes back with tax). This deck's removal and
// counterspells shrink the biggest opposing board, and a board wipe clears the table when it is behind. So interaction,
// protection and a faster clock all count, without the rules engine. The deck wins when all three opponents are out (or a
// combo goes off) and loses at 0 life. judgeGames is pure and seeded: the same deck gives the same result.
const JG = {opp: 3, life: 40, turns: 12, engines: 3, grow: 1.4, block: 0.4, hitBack: 1 / 3, kill: 0.45, str: 6};
const JG_WORD = {a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, x: 2};
const jgNum = s => (JG_WORD[String(s).toLowerCase()] !== undefined ? JG_WORD[String(s).toLowerCase()] : parseInt(s, 10) || 0);
// What a card adds to the goldfish beyond simCard's mana and draw (cached on the card as c._jg). Read line by line: a line that
// starts "Whenever" / "At the beginning of", or an ability whose cost is only {T} and mana, repeats each turn; an enters trigger or
// a spell's text happens once.
function jgCard(c) {
  if (c._jg) return c._jg;
  const o = (c.o || '').split(' // ')[0],
    t = frontType(c),
    tg = tags(c),
    perm = !/^(Instant|Sorcery)/.test(t),
    x = {tutor: false, engine: 0, drain: 0, drainEach: 0, tokens: 0, tokensEach: 0, burn: 0};
  // a tutor that finds any card (not a land, not "basic"): its job tag, read by functions.js
  x.tutor = tg.roles.has('tutor') && /search your library for (?:a|an|up to \w+) (?:card|[\w-]+ card)/i.test(o) && !/land card/i.test(o);
  for (const line of o.split('\n')) {
    const act = /^([^:"]{1,60}):/.exec(line),
      cheap = act && /^(?:\{[^}]+\}(?:, )?)+$/.test(act[1].trim()),
      trig = /^(whenever|at the beginning of)\b/i.test(line) && !/\bdies\b|deals combat damage/i.test(line.split(',')[0]),
      each = perm && (trig || cheap),
      once = !perm || /^when\b/i.test(line) || (!act && !trig && !/^(whenever|at)\b/i.test(line));
    if (!each && !once) continue;
    // engines: repeated card draw
    if (each && /\bdraws? (?:a|an|one|two|\w+) cards?\b/i.test(line) && !/opponent draws|each player draws/i.test(line)) x.engine = 1;
    // drain: "each opponent loses N life" (and "deals N damage to each opponent")
    const dm = /each opponent loses (\w+) life|deals? (\w+) damage to each opponent/i.exec(line);
    if (dm) {
      const n = jgNum(dm[1] || dm[2]) || 1;
      if (each) x.drainEach = Math.max(x.drainEach, Math.min(n, 3));
      else x.drain += n;
    }
    // burn to one player's face (a spell's "deals N damage to any target / target player")
    const bm = !perm && /deals? (\w+) damage to (?:any target|target player|target opponent)/i.exec(line);
    if (bm) x.burn = Math.max(x.burn, jgNum(bm[1]));
    // token makers: the creatures made, by total power
    const tm = /create (\w+) (\d+)\/(\d+)[^.]*creature tokens?/i.exec(line);
    if (tm) {
      const p = jgNum(tm[1]) * (parseInt(tm[2], 10) || 0);
      if (each) x.tokensEach = Math.max(x.tokensEach, Math.min(p, 4));
      else x.tokens += Math.min(p, 8);
    }
  }
  return (c._jg = x);
}
// The deck's winning combos as lists of library keys (commanders included), the ones the deck holds in full.
function jgCombos(d, ident) {
  if (typeof combosOf !== 'function' || !COMBOS || !COMBOS.list.length) return [];
  return combosOf(d, ident).full.filter(x => x.win).map(x => x.keys);
}
// One deck's games. Returns {games, killT (the turn of each win; turns + 1 = no win, turns + 2 = lost), fin (a finer per-game
// result for comparing: the win turn, or past the last turn by how much of the table's life is left, or lost), median, mean,
// byT6, byT8, winRate, lost, combo (share of wins by combo), combos, cmdMedian}. opts: JG's fields (table: false = no opponents).
function judgeGames(d, games, seed, opts) {
  const P = Object.assign({table: true}, JG, opts || {});
  const ctx = ctxOf(d),
    ident = ctx.ident.length ? ctx.ident : ['C'],
    cmds = [d.commander, d.partner].filter(Boolean).map(find).filter(Boolean);
  const lib0 = [];
  d.cards.forEach(e => {
    const c = find(e.n);
    if (c) for (let i = 0; i < e.q; i++) lib0.push(c);
  });
  const combos = jgCombos(d, ident),
    inCombo = new Set(combos.flat());
  const reach = UP.lfix ? fetchReach(lib0, ident) : null;
  const colsOf = s => (s.cols.length ? s.cols.filter(k => k === 'C' || ident.includes(k)) : ['C']);
  // opts.str (a weight): cards the goldfish cannot read still count, by their strength rating (engine/strength.js, 0..1): a
  // permanent adds str x its rating to the clock each turn it is out, a spell str x 2 x its rating once
  const strK = P.str && typeof cardStrength === 'function' && strengthOn(d) ? P.str : 0,
    stOf = c => (strK && c.n && c.n !== '(basic)' && !tags(c).land ? cardStrength(c, d, false) || 0 : 0);
  const role = (c, r) => !!c.n && c.n !== '(basic)' && tags(c).roles.has(r);
  const N = games || 300,
    S0 = seed || 1,
    killT = [],
    fin = [],
    cmdT = [];
  let comboWins = 0,
    lost = 0;
  for (let g = 0; g < N; g++) {
    const rnd = rng32((S0 * 7919 + g * 104729) >>> 0);
    let lib = keyedShuffle(lib0.slice(), S0, g, 1),
      pass = 1;
    let hand = lib.splice(0, 7);
    const nl = () => hand.filter(c => simCard(c, ident).land).length;
    if (nl() < 2 || nl() > 5) {
      lib = keyedShuffle(lib.concat(hand), S0, g, ++pass);
      hand = lib.splice(0, 7);
      const spare = nl() > 4 ? hand.findIndex(c => simCard(c, ident).land) : hand.reduce((b, c, i) => (simCard(c, ident).land ? b : b < 0 || c.cmc > hand[b].cmc ? i : b), -1);
      if (spare >= 0) lib.push(hand.splice(spare, 1)[0]);
    }
    const bf = [],
      cz = cmds.slice(),
      tax = new Map(),
      out = new Set(), // keys of permanents in play (the commander included)
      opp = Array.from({length: P.opp}, () => ({life: P.life, pow: 0, cd: 0}));
    let me = 40,
      won = 0,
      byCombo = false,
      cmdAt = 0,
      engines = 0,
      drainEach = 0,
      tokensEach = 0;
    const alive = () => opp.filter(o => o.life > 0);
    const weakest = () => alive().sort((a, b) => a.life - b.life)[0];
    const hit = n => {
      // damage or life loss at the opponent with the least life, the rest at the next
      while (n > 0) {
        const o = weakest();
        if (!o) return;
        const take = Math.min(n, o.life);
        o.life -= take;
        n -= take;
      }
    };
    const drainAll = n => alive().forEach(o => (o.life = Math.max(0, o.life - n)));
    const dead = () => !alive().length;
    const biggest = () => alive().sort((a, b) => b.pow - a.pow)[0];
    // a permanent leaves play (removed by an opponent, or a wipe): engines and repeated effects it gave stop
    const leave = s => {
      bf.splice(bf.indexOf(s), 1);
      if (s.c) {
        out.delete(s.c._k);
        const j = jgCard(s.c);
        if (j.engine) engines = Math.max(0, engines - 1);
        drainEach -= j.drainEach;
        tokensEach -= j.tokensEach;
        if (s.cmd) {
          cz.push(s.c);
          tax.set(s.c, (tax.get(s.c) || 0) + 2);
        }
      }
    };
    for (let turn = 1; turn <= P.turns && !won && me > 0; turn++) {
      if (lib.length) hand.push(lib.shift());
      for (let e = 0; e < Math.min(engines, P.engines); e++) if (lib.length) hand.push(lib.shift());
      if (turn > 1) {
        if (drainEach > 0) drainAll(drainEach);
        if (tokensEach > 0) bf.push({mana: 0, cols: [], power: tokensEach, creature: true, sickNow: true, token: true});
      }
      bf.forEach(s => {
        s.sickNow = false;
        if (s.wake === turn) s.tappedNow = false;
      });
      // land: the untapped one adding a colour the hand needs
      const lands = hand.map((c, i) => [c, i]).filter(([c]) => simCard(c, ident).land);
      if (lands.length) {
        const needCol = new Set();
        hand.forEach(c => Object.keys(simCard(c, ident).pips).forEach(k => k.split('/').forEach(z => needCol.add(z))));
        const have = new Set(bf.flatMap(s => colsOf(s)));
        const score = ([c]) => {
          const s = simCard(c, ident);
          return colsOf(s).filter(k => needCol.has(k) && !have.has(k)).length * 2 + (s.tapped ? 0 : 1) + (s.cond && bf.length >= 2 ? 1 : 0);
        };
        const [c, i] = lands.sort((a, b) => score(b) - score(a))[0],
          s = simCard(c, ident);
        hand.splice(i, 1);
        const tap = s.tapped || (s.cond && bf.filter(z => z.land).length < 2);
        bf.push(Object.assign({}, s, {tappedNow: tap, land: true, cols: UP.lfix ? simLandCols(c, s, ident, reach, needCol, have, colsOf) : s.fetch ? ident.slice() : colsOf(s)}));
      }
      const missing = keys => keys.filter(k => !out.has(k));
      const nearest = () => {
        let best = null;
        for (const keys of combos) {
          const m = missing(keys);
          if (!best || m.length < best.length) best = m;
        }
        return best || [];
      };
      const myPow = () => bf.reduce((a, s) => a + (s.creature ? s.power || 0 : 0), 0);
      for (let k = 0; k < 14 && !won; k++) {
        const srcs = bf.filter(s => s.mana && !s.tappedNow && !s.sickNow && !s.used),
          pool = [];
        srcs.forEach(s => {
          for (let m = 0; m < s.mana; m++) pool.push({s, cols: s.cols.length ? s.cols : ['C']});
        });
        const poolCols = pool.map(p => p.cols);
        let order = null;
        const red = x => (x.redPower ? myPow() : x.redEach ? bf.filter(s => (x.redEach === 'creature' ? s.creature : s.artifact)).length : 0);
        const costOf = c => {
          const x = simCard(c, ident),
            pp = pipsOf(x);
          return pp + Math.max(0, c.cmc - pp - red(x)) + (tax.get(c) || 0);
        };
        const can = c => {
          const x = simCard(c, ident),
            pp = pipsOf(x);
          return payableN(needOf(x), Math.max(0, c.cmc - pp - red(x)) + (tax.get(c) || 0), poolCols, order || (order = srcOrder(poolCols)));
        };
        // the combo check: every piece out, or the last piece (an instant, a sorcery, the commander) castable now
        for (const keys of combos) {
          const m = missing(keys);
          if (m.length > 1) continue;
          if (!m.length) won = turn;
          else {
            const c = hand.find(z => z._k === m[0]) || cz.find(z => z._k === m[0]);
            if (c && (!simCard(c, ident).perm || cz.includes(c)) && can(c)) won = turn;
          }
          if (won) byCombo = true;
          if (won) break;
        }
        if (won) break;
        const near = combos.length ? nearest() : [];
        const big = P.table ? biggest() : null,
          theirs = P.table ? alive().reduce((a, o) => a + o.pow, 0) : 0;
        let pick = null,
          from = null,
          use = null;
        for (const c of cz) {
          const u = can(c);
          if (u) {
            pick = c;
            from = 'cz';
            use = u;
            break;
          }
        }
        if (!pick) {
          const lands0 = bf.filter(s => s.land).length;
          const opts = hand
            .map((c, i) => ({c, i, x: simCard(c, ident), j: jgCard(c)}))
            .filter(o => !o.x.land)
            // interaction waits for a target: removal for a board of 4 power, a wipe for being well behind
            .filter(o => !P.table || !role(o.c, 'wipe') || theirs >= myPow() + 8)
            .map(o => Object.assign(o, {u: can(o.c)}))
            .filter(o => o.u);
          const answer = o => P.table && big && big.pow >= 4 && !o.x.creature && (role(o.c, 'removal') || role(o.c, 'counter'));
          const pri = o =>
            (near.includes(o.c._k) ? 300 : 0) +
            (o.j.tutor && near.length ? 250 : 0) +
            (o.x.mana || o.x.ramp ? (lands0 < 7 ? 200 : 20) : 0) +
            (P.table && role(o.c, 'wipe') ? 180 : 0) +
            (answer(o) ? 150 : 0) +
            (o.j.engine ? 120 : 0) +
            (o.x.draw ? 60 : 0) +
            (o.j.tutor ? 40 : 0) +
            (o.j.drainEach || o.j.tokensEach ? 60 : 0) +
            (o.x.creature ? o.x.power * 3 : 0) +
            costOf(o.c) -
            // a counterspell or a removal spell with nothing to hit is held (cast last)
            (P.table && !answer(o) && !o.x.creature && !o.x.perm && (role(o.c, 'removal') || role(o.c, 'counter')) ? 400 : 0);
          opts.sort((a, b) => pri(b) - pri(a));
          if (opts.length && pri(opts[0]) > -300) {
            pick = opts[0].c;
            from = opts[0].i;
            use = opts[0].u;
          }
        }
        if (!pick) break;
        use.forEach((u, j) => {
          if (u) pool[j].s.usedCount = (pool[j].s.usedCount || 0) + 1;
        });
        srcs.forEach(s => {
          if ((s.usedCount || 0) >= s.mana) s.used = true;
          s.usedCount = s.usedCount || 0;
        });
        const x = simCard(pick, ident),
          j = jgCard(pick),
          isCmd = from === 'cz';
        if (isCmd) {
          cz.splice(cz.indexOf(pick), 1);
          if (!cmdAt) cmdAt = turn;
        } else hand.splice(from, 1);
        if (x.perm) out.add(pick._k);
        if (x.mana) bf.push(Object.assign({}, x, {c: pick, sickNow: x.sick, tappedNow: !!x.tappedRock, at: turn, cols: x.cols.length ? x.cols.filter(k => ident.includes(k)) : ['C'], cmd: isCmd}));
        else if (x.perm) bf.push({c: pick, mana: 0, cols: [], power: x.power, creature: x.creature, artifact: x.artifact, evasive: x.evasive, sickNow: x.creature && !x.haste, cmd: isCmd, prot: role(pick, 'protect')});
        if (x.ramp) {
          for (let r = 0; r < x.ramp; r++) bf.push({land: true, mana: 1, cols: ident.slice(), tappedNow: true, wake: turn + 1});
          if (x.rampHand) hand.push({n: '(basic)', _k: '(basic)', cmc: 0, m: '', t: 'Basic Land', o: '', _sim: {land: true, mana: 1, cols: ident.slice(), pips: {}, cmc: 0}, ci: []});
        }
        for (let q = 0; q < (x.draw || 0); q++) if (lib.length) hand.push(lib.shift());
        if (j.engine && x.perm) engines++;
        if (x.perm) {
          drainEach += j.drainEach;
          tokensEach += j.tokensEach;
        }
        if (j.drain) drainAll(j.drain);
        if (j.burn) hit(j.burn);
        if (strK && !x.perm) hit(stOf(pick) * strK * 2);
        if (j.tokens) bf.push({mana: 0, cols: [], power: j.tokens, creature: true, sickNow: true, token: true});
        if (P.table) {
          if (role(pick, 'wipe') && !x.creature) {
            alive().forEach(o => (o.pow = 0));
            bf.filter(s => s.creature && !s.land).forEach(leave);
          } else if ((role(pick, 'removal') || role(pick, 'counter')) && big) big.pow = Math.max(0, big.pow - (role(pick, 'counter') ? 3 : 4));
        }
        if (j.tutor) {
          // the missing piece of the nearest combo, else mana while short of it, else the biggest threat
          let i = near.length ? lib.findIndex(z => near.includes(z._k)) : -1;
          if (i < 0) {
            const srcN = bf.filter(s => s.land || s.mana).length;
            let bi = -1,
              bv = -1;
            lib.forEach((z, zi) => {
              const zx = simCard(z, ident);
              if (zx.land) return;
              const v = srcN < 6 ? (zx.mana || zx.ramp ? 50 : 0) + z.cmc : (zx.creature ? zx.power * 2 : 0) + (jgCard(z).engine ? 8 : 0) + (inCombo.has(z._k) ? 6 : 0) + z.cmc;
              if (v > bv) (bv = v), (bi = zi);
            });
            i = bi;
          }
          if (i >= 0) hand.push(lib.splice(i, 1)[0]);
        }
        if (dead()) won = turn;
      }
      if (!won) {
        // combat: creatures that are not summoning sick and were not tapped for mana go at the weakest opponent, whose board
        // blocks part of the non-evasive power; commander damage counts toward 21
        const o = weakest();
        let att = 0,
          cmdPow = 0;
        bf.forEach(s => {
          if (s.creature && s.power > 0 && !s.sickNow && !s.usedCount) {
            const through = P.table && o && !s.evasive ? s.power * (1 - Math.min(1, (P.block * o.pow) / Math.max(1, myPow()))) : s.power;
            att += through;
            if (s.cmd) cmdPow += through;
          }
        });
        if (o && cmdPow) {
          o.cd += cmdPow;
          if (o.cd >= 21) o.life = 0;
        }
        if (strK) att += bf.reduce((a, s) => a + (s.c && !s.sickNow ? stOf(s.c) * strK : 0), 0);
        hit(Math.floor(att));
        if (dead()) won = turn;
      }
      bf.forEach(s => {
        s.used = false;
        s.usedCount = 0;
        s.tappedNow = false;
      });
      if (!won && P.table) {
        // the opponents' turns: their boards grow, a third of their power comes at this deck, and now and then one removes
        // this deck's best creature (or engine); protection out halves the chance
        alive().forEach(o => (o.pow = Math.min(40, o.pow + (turn >= 2 ? P.grow : 0))));
        const blockers = myPow() * 0.3;
        me -= Math.max(0, alive().reduce((a, o) => a + o.pow, 0) * P.hitBack - blockers);
        if (turn >= 3) {
          const prot = bf.some(s => s.prot);
          if (rnd() < P.kill * (prot ? 0.5 : 1)) {
            const best = bf.filter(s => s.c && !s.land && (s.creature || jgCard(s.c).engine)).sort((a, b) => (b.cmd ? 3 : 0) + (b.power || 0) + (jgCard(b.c).engine ? 4 : 0) - ((a.cmd ? 3 : 0) + (a.power || 0) + (jgCard(a.c).engine ? 4 : 0)))[0];
            if (best) leave(best);
          }
        }
      }
    }
    const lose = !won && me <= 0;
    if (lose) lost++;
    killT.push(won || (lose ? P.turns + 2 : P.turns + 1));
    fin.push(won || (lose ? P.turns + 3 : P.turns + 1 + alive().reduce((a, o) => a + o.life, 0) / (P.opp * P.life)));
    cmdT.push(cmdAt || P.turns + 1);
    if (won && byCombo) comboWins++;
  }
  const sorted = killT.slice().sort((a, b) => a - b),
    wins = killT.filter(t => t <= P.turns).length;
  return {
    games: N,
    killT,
    fin,
    median: sorted[N >> 1],
    mean: +(fin.reduce((a, b) => a + b, 0) / N).toFixed(2),
    byT6: +(killT.filter(t => t <= 6).length / N).toFixed(3),
    byT8: +(killT.filter(t => t <= 8).length / N).toFixed(3),
    winRate: +(wins / N).toFixed(3),
    lost: +(lost / N).toFixed(3),
    combo: wins ? +(comboWins / wins).toFixed(3) : 0,
    combos: combos.length,
    cmdMedian: cmdT.slice().sort((a, b) => a - b)[N >> 1]
  };
}
// Which of two decks does better, game by game on the same seeds (both decks are dealt from keyed shuffles, so the cards they
// share sit at the same depth, and the table acts the same). Returns {verdict: 'a' | 'b' | '', a, b, wonA, wonB, tie, diff
// (mean of b - a per game; positive: a is better), se}. Clear only when one deck does better in 60% of the decided games, by at
// least 0.3 turns on average, and the difference is beyond twice its standard error.
function judgeVerdict(A, B) {
  const fa = A.fin || A.killT,
    fb = B.fin || B.killT,
    n = Math.min(fa.length, fb.length);
  let wa = 0,
    wb = 0,
    tie = 0,
    s = 0,
    s2 = 0;
  for (let i = 0; i < n; i++) {
    const d = fb[i] - fa[i];
    if (d > 0.05) wa++;
    else if (d < -0.05) wb++;
    else tie++;
    s += d;
    s2 += d * d;
  }
  const mean = n ? s / n : 0,
    sd = n > 1 ? Math.sqrt(Math.max(0, (s2 - n * mean * mean) / (n - 1))) : 0,
    se = n ? sd / Math.sqrt(n) : 0,
    dec = wa + wb;
  let verdict = '';
  if (dec && Math.abs(mean) >= 0.3 && Math.abs(mean) > 2 * se) {
    if (mean > 0 && wa / dec >= 0.6) verdict = 'a';
    if (mean < 0 && wb / dec >= 0.6) verdict = 'b';
  }
  return {verdict, a: A.mean, b: B.mean, wonA: wa, wonB: wb, tie, diff: +mean.toFixed(2), se: +se.toFixed(2)};
}
