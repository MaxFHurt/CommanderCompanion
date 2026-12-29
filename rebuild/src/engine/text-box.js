// Exchanging text boxes (rules 701.10h, 612, layer 3): "As Deadpool enters, you may exchange his text box and another creature's."
// The permanent keeps its name, colours, mana cost, types and printed power and toughness; its rules text becomes the other's.
// The new text is kept on the card (card.textBox) and applied by overlay.js withOverlay, over a copy effect (layer 1) and under
// granted abilities and "loses all abilities" (layer 6). It lasts until that permanent leaves the battlefield, whatever happens to the other one.
// In the text, a card's own name means the permanent that has the text now (201.5), so it is written as "this creature".
//
// How it runs: triggers.js holds back the "enters" event of a card with this ability (holdForTextSwap), flow.js asks right after
// (op text-swap, ops.js), and then the event goes out, so the abilities it has as it enters are the ones after the exchange.

const LINE = /^As (?:~|[^\n]+?) enters(?: the battlefield)?, you may exchange (?:his|her|its|their|~['’]s|this creature['’]s) text box and another creature['’]s\.?$/i;
export const isTextSwapLine = line => LINE.test(String(line || '').replace(/\s*\([^()]*\)/g, '').trim());
export const hasTextSwap = def => String(def?.oracleText || '').split('\n').some(isTextSwapLine);

const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Rules text with the card's own name (whole, before the comma, or a legendary's first words) written as "this creature". */
export function selfNeutral(def) {
  let s = String(def?.oracleText || '');
  const full = String(def?.name || '').trim();
  if (!full) return s;
  const names = [full];
  if (full.includes(',')) names.push(full.split(',')[0].trim());
  else if (/\bLegendary\b/.test(String(def?.typeLine || ''))) {
    const w = full.split(/\s+/);
    for (let n = w.length - 1; n >= 1; n--) if (w.slice(0, n).join(' ').length >= 4 && !/^(?:The|A|An)$/.test(w[n - 1]) && !/^\p{Ll}/u.test(w[n - 1])) names.push(w.slice(0, n).join(' '));
  }
  for (const n of names) s = s.replace(new RegExp(`(?<![\\p{L}\\p{N}'’-])(?<!named )${esc(n)}(?![\\p{L}\\p{N}-])(?! (?:(?:the|of|and) )?\\p{Lu})`, 'gu'), 'this creature');
  return s.replace(/(^|\n|[.:•—"“]\s*)this creature/g, (all, lead) => `${lead}This creature`);
}

/** The text box a creature has now, to give to another one. `def` is its definition before granted and temporary changes. */
export function textBoxOf(def) {
  const star = v => (/\*/.test(String(v ?? '')) ? String(v) : null);
  return { oracleText: selfNeutral(def), keywords: [...(def?.keywords || [])], from: def?.name || 'a creature', power: star(def?.power), toughness: star(def?.toughness) };
}

// A power or toughness of "*" comes from the text ("… power and toughness are each equal to …"): it goes with the text, and without it "*" is 0.
const plain = v => (/\*/.test(String(v ?? '')) ? String((String(v).match(/\d+/) || ['0'])[0]) : v);
export function applyTextBox(def, box) {
  if (!def || !box) return def;
  return { ...def, oracleText: box.oracleText, keywords: [...(box.keywords || [])], power: box.power ?? plain(def.power), toughness: box.toughness ?? plain(def.toughness) };
}

/** The card's text box goes away as it leaves the battlefield; it is remembered for its own "dies" and "leaves" abilities. */
export function dropTextBox(card) {
  if (!card) return;
  delete card.entry; delete card.entryCopyBy;   // what was chosen as it entered (entry.js)
  delete card.lastTextBox;
  if (card.textBox) { card.lastTextBox = card.textBox; delete card.textBox; }
}
const LEFT = new Set(['dies', 'leaves-battlefield', 'sacrificed']);
/** The definition a card that just left had on the battlefield (last-known information). */
export function lastKnownText(def, box, event) {
  return box && (LEFT.has(event?.type) || (event?.type === 'zone-change' && event.from === 'battlefield')) ? applyTextBox(def, box) : def;
}

/** triggers.js queueTriggers: true = the event waits for the exchange (flow.js settle asks, then sends it). */
export function holdForTextSwap(game, event, defFor) {
  if (event?.type !== 'enters-battlefield' || !event.sourceId) return false;
  const card = (game.players || []).flatMap(p => p.deck?.battlefield || []).find(c => c.instanceId === event.sourceId);
  if (!card) return false;
  // Creatures put onto the battlefield by the same effect are not there yet as it enters (614.12).
  if (event.resolutionId) card.enteredWith = event.resolutionId; else delete card.enteredWith;
  if (event.textSwapDone || !hasTextSwap(defFor(game, card))) return false;
  game.pendingTextSwaps = [...(game.pendingTextSwaps || []), { cardId: card.instanceId, playerId: card.controllerId || event.controllerId, event: { ...event } }];
  return true;
}
