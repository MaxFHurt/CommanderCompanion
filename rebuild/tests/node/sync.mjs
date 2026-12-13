// Cross-save (owner, 13 Dec): two devices' saves are combined piece by piece, never one thrown away. src/app/sync-merge.js
import { mergeSaves } from '../../src/app/sync-merge.js';

let bad = 0, n = 0;
const check = (name, ok, extra = '') => { n++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ' ' + extra}`); if (!ok) bad++; };
const clone = x => structuredClone(x);
const names = b => b.deckBuilder.decks.map(d => d.name);

const base = {
  format: 'commander-companion-profile', backupVersion: 2, exportedAt: '2026-12-01T00:00:00Z',
  profile: {
    games: 10, wins: 4, awards: { MVP: 2 }, streaks: { win: 1, bestWin: 3 }, playDays: ['2026-11-30'],
    history: [{ completionId: 'g1', at: '2026-11-30T10:00:00Z', winner: 'Max' }],
    players: { max: { name: 'Max', games: 10, wins: 4, decks: { d1: { id: 'd1', games: 5, wins: 2 } } } },
    account: { displayName: 'Max', tagline: '', updatedAt: '2026-11-30T00:00:00Z' }
  },
  decks: [],
  deckBuilder: { name: 'Max', updatedAt: 1, saveRev: 1, library: { 'Sol Ring': 1 }, want: [], decks: [
    { id: 'a', name: 'Atraxa', updatedAt: 100, cards: ['x'] },
    { id: 'b', name: 'Bello', updatedAt: 100, cards: ['y'] },
    { id: 'c', name: 'Chulane', updatedAt: 100, cards: ['z'] }
  ] },
  playmats: [], onlineGames: [{ code: 'AAAAAA', at: 1 }], currentGame: null
};

// --- nothing changed
check('same copies: unchanged', JSON.stringify(mergeSaves(base, clone(base), clone(base)).merged) === JSON.stringify(base));

// --- only one side changed: that side wins, deletions stay deleted
{
  const l = clone(base); l.deckBuilder.decks = l.deckBuilder.decks.filter(d => d.id !== 'b'); l.deckBuilder.decks[0].name = 'Atraxa 2'; l.deckBuilder.decks[0].updatedAt = 200;
  const { merged, replaced } = mergeSaves(base, l, clone(base));
  check('this device deleted a deck and renamed one: both kept', names(merged).join() === 'Atraxa 2,Chulane', names(merged).join());
  check('nothing from this device replaced', replaced === 0);
  const { merged: m2 } = mergeSaves(base, clone(base), l);
  check('the other device deleted a deck: deleted here too', names(m2).join() === 'Atraxa 2,Chulane', names(m2).join());
}

// --- both changed different things: everything kept
{
  const l = clone(base), r = clone(base);
  l.deckBuilder.decks[0] = { ...l.deckBuilder.decks[0], name: 'Atraxa L', updatedAt: 300 };
  l.deckBuilder.decks.push({ id: 'n1', name: 'New on phone', updatedAt: 310 });
  r.deckBuilder.decks[2] = { ...r.deckBuilder.decks[2], name: 'Chulane R', updatedAt: 320 };
  r.deckBuilder.decks.push({ id: 'n2', name: 'New on iPad', updatedAt: 330 });
  l.deckBuilder.library['Arcane Signet'] = 1; r.deckBuilder.library['Command Tower'] = 2;
  l.profile.games = 12; l.profile.wins = 5; l.profile.awards.MVP = 3; l.profile.players.max.games = 12;
  l.profile.history.unshift({ completionId: 'g2', at: '2026-12-02T10:00:00Z' }, { completionId: 'g3', at: '2026-12-02T11:00:00Z' });
  r.profile.games = 11; r.profile.wins = 4; r.profile.players.max.games = 11;
  r.profile.history.unshift({ completionId: 'g4', at: '2026-12-03T10:00:00Z' });
  l.profile.playDays.push('2026-12-02'); r.profile.playDays.push('2026-12-03');
  r.profile.account = { ...r.profile.account, displayName: 'Max H', updatedAt: '2026-12-03T00:00:00Z' };
  const { merged, replaced } = mergeSaves(base, l, r);
  const ns = names(merged);
  check('both devices\' deck edits kept', ns.includes('Atraxa L') && ns.includes('Chulane R') && ns.includes('Bello'), ns.join());
  check('new decks from both devices kept', ns.includes('New on phone') && ns.includes('New on iPad'), ns.join());
  check('collection cards from both devices kept', merged.deckBuilder.library['Arcane Signet'] === 1 && merged.deckBuilder.library['Command Tower'] === 2 && merged.deckBuilder.library['Sol Ring'] === 1);
  check('games add up: 10 + 2 + 1 = 13', merged.profile.games === 13 && merged.profile.wins === 5, `${merged.profile.games}/${merged.profile.wins}`);
  check('per-player games add up too', merged.profile.players.max.games === 13, merged.profile.players.max.games);
  check('awards add up', merged.profile.awards.MVP === 3);
  check('game history from both, newest first', merged.profile.history.map(h => h.completionId).join() === 'g4,g3,g2,g1', merged.profile.history.map(h => h.completionId).join());
  check('play days from both', merged.profile.playDays.join() === '2026-11-30,2026-12-02,2026-12-03', merged.profile.playDays.join());
  check('a name changed on one device only: taken', merged.profile.account.displayName === 'Max H');
  check('nothing from this device lost', replaced === 0, replaced);
}

// --- both edited the same deck: the newer edit wins whole, the other is counted as replaced
{
  const l = clone(base), r = clone(base);
  l.deckBuilder.decks[1] = { ...l.deckBuilder.decks[1], name: 'Bello phone', cards: ['p'], updatedAt: 400 };
  r.deckBuilder.decks[1] = { ...r.deckBuilder.decks[1], name: 'Bello iPad', cards: ['i'], updatedAt: 500 };
  const { merged, replaced } = mergeSaves(base, l, r);
  const b = merged.deckBuilder.decks.find(d => d.id === 'b');
  check('same deck edited on both: newer edit wins whole', b.name === 'Bello iPad' && b.cards.join() === 'i', JSON.stringify(b));
  check('and this device\'s older edit is counted (backup kept by the caller)', replaced === 1, replaced);
  const { merged: m2, replaced: r2 } = mergeSaves(base, r, l);
  check('the other way round: this device\'s newer edit stays', m2.deckBuilder.decks.find(d => d.id === 'b').name === 'Bello iPad' && r2 === 0);
}

// --- one device deleted a deck the other edited: the edit wins (nothing lost)
{
  const l = clone(base), r = clone(base);
  l.deckBuilder.decks = l.deckBuilder.decks.filter(d => d.id !== 'c');
  r.deckBuilder.decks[2] = { ...r.deckBuilder.decks[2], name: 'Chulane kept', updatedAt: 600 };
  check('deleted here, edited there: the edited deck is kept', names(mergeSaves(base, l, r).merged).includes('Chulane kept'));
}

// --- no base (first sign-in): everything kept, counters take the larger
{
  const phone = clone(base), ipad = clone(base);
  phone.deckBuilder.decks = [{ id: 'a', name: 'Atraxa old', updatedAt: 100 }, { id: 'old', name: 'Old only', updatedAt: 50 }];
  ipad.deckBuilder.decks = [{ id: 'a', name: 'Atraxa new', updatedAt: 900 }, { id: 'z', name: 'iPad only', updatedAt: 900 }];
  phone.profile.games = 10; ipad.profile.games = 25;
  ipad.profile.history.unshift({ completionId: 'g9', at: '2026-12-05T00:00:00Z' });
  const { merged } = mergeSaves(null, ipad, phone);
  const ns = names(merged);
  check('first sign-in: newer deck edit wins, decks from both kept', ns.includes('Atraxa new') && !ns.includes('Atraxa old') && ns.includes('Old only') && ns.includes('iPad only'), ns.join());
  check('first sign-in: games take the larger count, not the sum', merged.profile.games === 25, merged.profile.games);
  check('first sign-in: history joined without doubles', merged.profile.history.map(h => h.completionId).join() === 'g9,g1');
}

// --- a game in progress is one piece (never mixed field by field)
{
  const l = clone(base), r = clone(base);
  l.currentGame = { savedAt: '2026-12-02T00:00:00Z', status: 'active', game: { turn: 3, life: [40, 30] } };
  r.currentGame = { savedAt: '2026-12-03T00:00:00Z', status: 'active', game: { turn: 7, life: [12, 9] } };
  const g = mergeSaves(base, l, r).merged.currentGame;
  check('game in progress: the newer save whole', g.game.turn === 7 && g.game.life.join() === '12,9', JSON.stringify(g));
}

// --- history stays capped at 50
{
  const l = clone(base), r = clone(base);
  for (let i = 0; i < 40; i++) l.profile.history.unshift({ completionId: `l${i}`, at: new Date(Date.UTC(2026, 11, 2, 0, i)).toISOString() });
  for (let i = 0; i < 40; i++) r.profile.history.unshift({ completionId: `r${i}`, at: new Date(Date.UTC(2026, 11, 3, 0, i)).toISOString() });
  const h = mergeSaves(base, l, r).merged.profile.history;
  check('history capped at the newest 50', h.length === 50 && h[0].completionId === 'r39', `${h.length} ${h[0].completionId}`);
}

console.log(`${n - bad}/${n} sync checks passed`);
process.exit(bad ? 1 : 0);
