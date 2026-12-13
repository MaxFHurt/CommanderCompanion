// Table Tracker screen: every player card plus the change log on one screen.
//
// The card skeleton is built once per player. After each action only the small parts that
// show values are refreshed.

import { html, raw, esc, setHtml, on, $, debounce, clockTime } from '../dom.js';
import { go } from '../../app/router.js';
import { toast } from '../toast.js';
import { openModal, confirmDialog } from '../modal.js';
import { openJudge } from '../judge-modal.js';
import { openCardId } from '../game/panels.js';
import { saveRecord, loadRecord, deleteRecord } from '../../data/store.js';
import { playmatById, matStyle } from '../../data/playmats.js';
import { recordGame, loadProfile } from '../../data/profile.js';
import { earnedLabels } from '../../data/achievements.js';
import { searchCards } from '../../data/card-api.js';
import {
  TRACKER_SAVE_KEY, TRACKER_ROOM_KEY, MANA_COLORS, MANA_NAMES, STATUS_PRESETS, PLAYER_COUNTER_PRESETS, CARD_COUNTER_PRESETS, CARD_COUNTER_GROUPS,
  trackerPlayer, lossHints, trackerToGameRecord
} from '../../game/tracker.js';
import { newId } from '../../game/helpers.js';
import { createTrackerStore, createTrackerClientStore } from '../../app/tracker-session.js';
import { hostTrackerRoom } from '../../net/tracker-room.js';
import { newRoomCode } from '../../net/transport.js';
import { shareCodeHtml, bindShareCode } from '../share-code.js';
import { holdUpdates } from '../../app/update-check.js';

const VERDICT = { legal: ['✓', 'Own seat'], other: ['!', 'Other seat'], host: ['✎', 'Host change'] };

export const trackerScreen = {
  mount(root, params = {}) {
    const client = params.client || null;   // joined someone else's table
    let state = client ? client.lastState?.state || null : params.state || null;
    let disposed = false;
    const cleanups = [];

    let resumeRoom = null;   // the room this table had open before the app restarted
    if (client && !state) { go('tracker-join'); return () => {}; }
    if (state) start();
    else {
      Promise.all([loadRecord(TRACKER_SAVE_KEY), loadRecord(TRACKER_ROOM_KEY)]).then(([saved, room]) => {
        if (disposed) return;
        if (!saved) return go('tracker-setup');
        state = saved;
        resumeRoom = room?.tableId === saved.id ? room : null;
        start();
      });
    }

    function start() {
      const lastLife = new Map();
      // Hosting: this device owns the table and other phones join. Joined: the host owns it.
      const hostRole = client ? null : params.host || resumeRoom?.role || null;
      const hostSeat = hostRole === 'host-player' ? (resumeRoom?.seatId && trackerPlayer(state, resumeRoom.seatId) ? resumeRoom.seatId : state.players[0].id) : null;
      const store = client ? createTrackerClientStore(client)
        : createTrackerStore(state, { role: hostRole || 'local', seatId: hostSeat });
      const hosting = !!hostRole;
      const ui = { screen: 'table' };
      let room = null;
      const mySeat = () => client ? store.seatId() : store.seatId;
      if (hosting || client) cleanups.push(holdUpdates());

      const save = debounce(() => {
        if (client) return;
        state.savedAt = new Date().toISOString();
        saveRecord(TRACKER_SAVE_KEY, state).catch(error => toast(error.message, { bad: true }));
      }, 600);
      const flushSave = () => save.flush();
      window.addEventListener('pagehide', flushSave);
      cleanups.push(() => { window.removeEventListener('pagehide', flushSave); flushSave(); });

      // ── Actions ────────────────────────────────────────────────────────────────
      function act(action) {
        if (action.type === 'card-add' && !action.id) action.id = newId('tc');
        try {
          return store.act(action) !== false;
        } catch (error) {
          toast(error.message, { bad: true });
          return false;
        }
      }

      async function undo() {
        try {
          const result = await store.undo();
          if (result && result.ok === false) return toast(result.error, { bad: true });
          toast('Last change undone.');
        } catch (error) { toast(error.message, { bad: true }); }
      }

      // Every change, from this device or another, redraws from the store.
      const seatsKey = s => s.players.map(p => p.id).join('|');
      cleanups.push(store.onChange(info => {
        if (info?.error) toast(info.error, { bad: true });
        const next = store.state();
        if (!next || disposed) return;
        const rebuild = seatsKey(next) !== seatsKey(state);
        state = next;
        if (rebuild) buildPlayers(); else refresh();
        save();
      }));
      if (client) cleanups.push(() => client.close());
      if (client) cleanups.push(client.onStatus(() => { if (client.status() === 'closed') { toast(client.reason || 'The host closed the table.', { bad: true }); go('landing'); } }));

      if (hosting) {
        const rememberRoom = () => room && saveRecord(TRACKER_ROOM_KEY, {
          tableId: state.id, code: room.code, role: hostRole, seatId: hostSeat,
          devices: room.devices().map(d => ({ clientId: d.clientId, name: d.name, seatId: d.seatId }))
        }).catch(() => {});
        (async () => {
          // After a restart, reopen the same room (the connection service may hold it briefly).
          if (resumeRoom?.code) {
            for (let attempt = 0; attempt < 8 && !room && !disposed; attempt++) {
              try { room = await hostTrackerRoom(resumeRoom.code, store, { known: resumeRoom.devices || [] }); }
              catch { await new Promise(r => setTimeout(r, 2500)); }
            }
          }
          for (let attempt = 0; attempt < 3 && !room && !disposed; attempt++) {
            try { room = await hostTrackerRoom(newRoomCode(), store); } catch (error) { if (attempt === 2) toast(error.message, { bad: true, ms: 5000 }); }
          }
          if (disposed) return room?.close();
          if (!room) return;
          window.__ccRoomCode = room.code;
          rememberRoom();
          cleanups.push(room.onChange(() => { if (!disposed) { refresh(); rememberRoom(); } }));
          cleanups.push(() => room.close());
          toast(resumeRoom?.code === room.code ? `Room ${room.code} is open again — phones reconnect to their seats.` : `Table open — room code ${room.code}`, { ms: 4500 });
          refresh();
        })();
      }

      // ── Rendering ──────────────────────────────────────────────────────────────
      setHtml(root, html`
        <main class="tracker">
          <header class="tracker__head">
            <div class="tracker__turn">
              <button type="button" class="btn-pill" data-act="home"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5V21h-6v-6H9v6H3z" fill="currentColor"/></svg><span>Home</span></button>
              <button type="button" class="btn-pill" data-act="next-turn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4l9 8-9 8zM16 4h3v16h-3z" fill="currentColor"/></svg><span>Next Turn</span></button>
            </div>
            <div class="tracker__title">
              ${hosting ? html`<div class="screen-switch" role="tablist" id="trackerScreens"></div>` : html`<h1 class="chrome-text">Table Tracker</h1>`}
              <small id="trackerTurn"></small>
            </div>
            <div class="tracker__head-end">
              <button type="button" class="btn-pill" data-act="undo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5 3 10l6 5v-3.4h5a4 4 0 0 1 0 8H8v2.8h6a6.8 6.8 0 0 0 0-13.6H9z" fill="currentColor"/></svg><span>Undo</span></button>
              <button type="button" class="btn-pill" data-act="menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6zm9 5.3v-3l-2.6-.5a7 7 0 0 0-.8-1.9l1.5-2.2-2.1-2.1-2.2 1.5a7 7 0 0 0-1.9-.8L13.500 2h-3l-.5 2.600a7 7 0 0 0-1.900.8L5.900 3.900 3.800 6l1.500 2.200a7 7 0 0 0-.8 1.900L2 10.500v3l2.500.5a7 7 0 0 0 .8 1.900L3.800 18l2.100 2.100 2.200-1.500a7 7 0 0 0 1.900.8l.5 2.600h3l.5-2.600a7 7 0 0 0 1.900-.8l2.200 1.500 2.100-2.100-1.500-2.100a7 7 0 0 0 .8-1.900z" fill="currentColor" fill-rule="evenodd"/></svg><span>Settings</span></button>
              <button type="button" class="btn-pill" data-act="profile"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.2" fill="currentColor"/><path d="M3.500 21a8.500 8.500 0 0 1 17 0z" fill="currentColor"/></svg><span>Profile</span></button>
            </div>
          </header>
          <div class="tracker__body" id="trackerBody">
            <section class="tracker__players" id="trackerPlayers"></section>
            <aside class="tlog">
              <div class="tlog__head">
                <div class="tlog__title"><h2>Game Log</h2><small id="trackerLogCount"></small></div>
                <button type="button" class="judge-btn" data-act="judge"><img src="assets/img/ui/crest.webp" alt="">Ask the Judge</button>
                <button type="button" class="judge-btn" data-act="card-id">Card ID</button>
              </div>
              <div class="tlog__list scroll-y" id="trackerLog"></div>
              ${client ? '' : html`<div class="tlog__foot"><button type="button" class="btn btn--small btn--ghost" data-act="clear-log">Clear Log</button></div>`}
            </aside>
            ${hosting ? html`<aside class="judge tjudge" id="trackerJudge" hidden></aside>` : ''}
          </div>
          <footer class="tracker__foot ${client ? 'tracker__foot--joined' : ''}">
            ${client ? '' : html`
            <button type="button" class="btn-frame" data-act="tool" data-tool="players"><span class="tracker__foot-long">Edit </span>Players</button>
            <button type="button" class="btn-frame" data-act="tool" data-tool="decks"><span class="tracker__foot-long">Edit </span>Decks</button>`}
            <button type="button" class="btn-frame" data-act="tool" data-tool="stats"><span class="tracker__foot-long">Game </span>Stats</button>
            ${client ? '' : html`<button type="button" class="btn-frame" data-act="tool" data-tool="reset">Reset<span class="tracker__foot-long"> Game</span></button>`}
            <i class="tracker__foot-sep"></i>
            <button type="button" class="btn-frame" data-act="tool" data-tool="counters">Counters</button>
            <button type="button" class="btn-frame" data-act="tool" data-tool="life">Life</button>
            <button type="button" class="btn-frame" data-act="tool" data-tool="status">Status</button>
            <button type="button" class="btn-frame" data-act="tool" data-tool="mana">Mana</button>
            <button type="button" class="btn-frame tracker__logkey" data-act="toggle-log" aria-pressed="false">Log</button>
          </footer>
        </main>`);

      const playersHost = $('#trackerPlayers', root);

      function buildPlayers() {
        lastLife.clear();
        playersHost.dataset.count = String(state.players.length);
        setHtml(playersHost, html`
          ${state.players.map(p => html`
            <article class="tp" data-player="${p.id}" style="--player:${p.color};${matStyle(playmatById(p.matId))}">
              <div class="tp__top">
                <button type="button" class="tp__avatar" data-act="set-active" aria-label="Make active player"></button>
                <input class="tp__name" data-act-input="name" maxlength="24" value="${p.name}" aria-label="Player name" autocomplete="off" spellcheck="false">
                <div class="tp__status-box"><span class="tp__label">Status</span><button type="button" class="tp__statuses" data-act="status" aria-label="Status"></button></div>
              </div>
              <div class="tp__mid">
                <div class="tp__life tp__glass">
                  <span class="tp__label tp__life-label">Life</span>
                  <button type="button" class="icon-btn" data-act="life" data-delta="-1" aria-label="Lose 1 life">−</button>
                  <button type="button" class="tp__life-value" data-act="life-editor" data-life aria-label="Edit life"></button>
                  <button type="button" class="icon-btn" data-act="life" data-delta="1" aria-label="Gain 1 life">+</button>
                </div>
                <div class="tp__counters tp__glass" data-part="counters"></div>
              </div>
              <span class="tp__label tp__row-label">Mana (Available)</span>
              <div class="tp__mana-row" data-part="mana"></div>
              <span class="tp__label tp__row-label" data-part="cards-label">Tracked Cards</span>
              <div class="tp__cards" data-part="cards"></div>
            </article>`)}
          <button type="button" class="judge-btn judge-btn--center" data-act="judge"><img src="assets/img/ui/crest.webp" alt="">Ask the Judge</button>`);
        refresh();
      }

      function refresh() {
        const active = trackerPlayer(state, state.activeId);
        const turn = `Turn ${state.turn} — ${active?.name || ''}`;
        const you = trackerPlayer(state, mySeat());
        $('#trackerTurn', root).textContent = hosting ? `Room ${room?.code || '····'} • ${turn}`
          : client ? `Room ${client.code} • ${you ? `You: ${you.name}` : 'Watching'}${client.status() === 'online' ? '' : ' • reconnecting…'} • Turn ${state.turn}` : turn;
        for (const p of state.players) refreshPlayer(p);
        refreshLog();
        if (hosting) refreshHost();
      }

      // ── Host screens: the table, and Judge mode (the table plus the judge's record) ──
      function refreshHost() {
        const issues = store.issues();
        setHtml($('#trackerScreens', root), ['table', 'judge'].map(k => html`
          <button type="button" role="tab" class="screen-switch__btn ${ui.screen === k ? 'is-on' : ''}" aria-selected="${ui.screen === k ? 'true' : 'false'}" data-act="screen" data-screen="${k}">
            <span>${k === 'table' ? 'Table' : 'Judge'}</span>
            ${k === 'judge' ? (issues.length ? html`<i class="legal-badge is-bad" title="Rules problems">✕${issues.length}</i>` : html`<i class="legal-badge is-ok" title="Table state legal">✓</i>`) : ''}
          </button>`));
        const judgeMode = ui.screen === 'judge';
        $('#trackerBody', root).classList.toggle('is-judge', judgeMode);
        $('.tlog', root).hidden = judgeMode;
        const panel = $('#trackerJudge', root);
        panel.hidden = !judgeMode;
        if (!judgeMode) return;
        const plays = store.plays();
        const devices = room ? room.devices() : [];
        const keep = $('.judge__plays', panel)?.scrollTop || 0;
        setHtml(panel, html`
          <header class="judge__head"><h4>Judge</h4><button type="button" class="chip ${devices.some(d => d.online) ? 'chip--good' : 'chip--none'}" data-act="devices">Devices (${devices.filter(d => d.online).length})</button></header>
          <div class="judge__status ${issues.length ? 'is-bad' : 'is-ok'}">
            <b>${issues.length ? '✕' : '✓'}</b>
            <span>${issues.length ? issues.map(i => html`<em class="judge__issue">${i.text}</em>`) : 'Table state legal'}</span>
          </div>
          <ol class="judge__plays">${plays.length ? plays.map(p => html`
            <li class="jplay jplay--${p.verdict}">
              <i class="jplay__mark" title="${VERDICT[p.verdict]?.[1] || ''}">${VERDICT[p.verdict]?.[0] || '•'}</i>
              <span class="jplay__text"><b>${p.text}</b><small>${clockTime(p.at)} • by ${p.by}${p.taps > 1 ? ` • ${p.taps} taps` : ''}${p.note ? ` • ${p.note}` : ''}</small></span>
              <button type="button" class="jplay__undo" data-act="reverse" data-id="${p.id}">Reverse</button>
            </li>`) : html`<li class="judge__empty">Changes appear here as they happen, with who made them.</li>`}</ol>
          <footer class="judge__foot">
            <button type="button" class="btn btn--small" data-act="screen" data-screen="table">Game Log</button>
            <button type="button" class="btn btn--small" data-act="undo" ${plays.length ? '' : html`disabled`}>Undo Last</button>
          </footer>`);
        const list = $('.judge__plays', panel);
        if (list) list.scrollTop = keep;
      }

      function openDevices() {
        const devices = room ? room.devices() : [];
        openModal({
          title: `Room ${room?.code || ''} — devices`, route: { size: 'x', panel: 'Devices', panelCls: 'route-panel--list' },
          body: html`<p class="muted">On each phone: Start Game → Table Tracker → Join a table, then enter ${room?.code || 'the code'} — or scan the QR code.</p>${room ? shareCodeHtml({ code: room.code, kind: 'table', what: 'table' }) : ''}
            <div class="option-list">${devices.length ? devices.map(d => html`<div class="option ${d.online ? 'is-on' : ''}"><span><strong>${d.name}</strong><small>${d.online ? 'Connected' : 'Disconnected'} • ${trackerPlayer(state, d.seatId)?.name ? `Seat: ${trackerPlayer(state, d.seatId).name}` : 'Watching'}</small></span>
              <span class="option__end"><button type="button" class="chip chip--bad" data-kick="${d.clientId}">Remove</button></span></div>`) : html`<p class="muted">No devices have joined yet.</p>`}</div>`,
          actions: [{ label: 'Close', kind: 'cancel' }],
          onMount(el, { close }) { bindShareCode(el); on(el, 'click', '[data-kick]', (event, b) => { room?.kick(b.dataset.kick); close(); }); }
        });
      }

      function refreshPlayer(p) {
        const card = $(`.tp[data-player="${p.id}"]`, playersHost);
        if (!card) return;
        const isActive = p.id === state.activeId;
        card.classList.toggle('is-active', isActive);
        card.classList.toggle('is-you', !!mySeat() && p.id === mySeat());
        card.classList.toggle('is-out', !!p.eliminated);
        card.setAttribute('style', `--player:${p.color};${matStyle(playmatById(p.matId))}`);

        const avatar = $('.tp__avatar', card);
        const monarch = p.statuses.includes('Monarch');
        avatar.classList.toggle('has-art', !!p.commander.image);
        avatar.style.backgroundImage = p.commander.image ? `url('${p.commander.image}')` : '';
        avatar.title = p.commander.name || '';
        setHtml(avatar, html`${p.commander.image ? '' : (p.name.trim()[0] || '?').toUpperCase()}${monarch ? html`<i class="tp__crown">♛</i>` : ''}`);
        loadCommanderArt(p);
        const nameInput = $('.tp__name', card);
        if (document.activeElement !== nameInput) nameInput.value = p.name;
        nameInput.readOnly = !!client && p.id !== mySeat();

        const hints = lossHints(state, p);
        const chips = [
          ...p.statuses.map(s => html`<span class="chip chip--gold">${s}</span>`),
          p.poison > 0 ? html`<span class="chip chip--good">Poison ×${p.poison}</span>` : '',
          hints.length ? html`<span class="chip chip--bad">${hints[0]}</span>` : ''
        ];
        const hasChips = p.statuses.length || p.poison > 0 || hints.length;
        setHtml($('.tp__statuses', card), hasChips ? chips : html`<span class="chip chip--none">None</span>`);
        $('[data-part="cards-label"]', card).textContent = `Tracked Cards (${p.cards.length})`;

        // Life: white normally, flashing green on gain and red on loss.
        const lifeEl = $('[data-life]', card);
        const previous = lastLife.get(p.id);
        lifeEl.textContent = String(p.life);
        lifeEl.dataset.life = String(p.life);
        lifeEl.dataset.digits = String(String(p.life).length);   // long totals use a smaller size
        if (previous !== undefined && previous !== p.life) {
          lifeEl.classList.remove('is-gain', 'is-loss');
          void lifeEl.offsetWidth;   // restart the flash if it is already running
          lifeEl.classList.add(p.life > previous ? 'is-gain' : 'is-loss');
          clearTimeout(lifeEl._flash);
          lifeEl._flash = setTimeout(() => lifeEl.classList.remove('is-gain', 'is-loss'), 1600);
        }
        lastLife.set(p.id, p.life);

        const counters = Object.entries(p.counters);
        setHtml($('[data-part="counters"]', card), html`
          <div class="tp__counters-head"><span class="tp__label">Counters</span><button type="button" class="tp__counters-add" data-act="counters" aria-label="Add or edit counters">+</button></div>
          <div class="tp__counter tp__counter--tax" data-act="life-editor">
            <span>Cmd tax</span>
            <button type="button" data-act="tax" data-delta="-2" aria-label="Lower commander tax">−</button>
            <b>${p.commander.tax}</b>
            <button type="button" data-act="tax" data-delta="2" aria-label="Raise commander tax">+</button>
          </div>
          ${counters.length ? counters.map(([name, value]) => html`
            <div class="tp__counter" data-act="counters">
              <span>${name}</span>
              <button type="button" data-act="counter" data-name="${name}" data-delta="-1" aria-label="Remove one ${name}">−</button>
              <b>${value}</b>
              <button type="button" data-act="counter" data-name="${name}" data-delta="1" aria-label="Add one ${name}">+</button>
            </div>`) : html`<span class="tp__counters-empty">None</span>`}`);

        setHtml($('[data-part="mana"]', card), html`
          <div class="tp__mana tp__glass" aria-label="Mana pool">
            ${MANA_COLORS.map(c => html`
              <button type="button" class="mana-pip ${p.mana[c] ? '' : 'is-zero'}" data-act="mana" data-color="${c}" aria-label="Add ${MANA_NAMES[c]} mana">
                <img src="assets/img/mana/${c}.webp" alt=""><b>${p.mana[c]}</b>
              </button>`)}
          </div>
          <button type="button" class="tp__tax tp__glass" data-act="life-editor"><span>Tax</span><b>${p.commander.tax}</b></button>
          <button type="button" class="chip tp__counter-count" data-act="counters" aria-label="Counters">${counters.length ? `◈ ${counters.length}` : '◈ +'}</button>
          <button type="button" class="btn-frame tp__add-counter" data-act="counters">+ Counter</button>`);

        setHtml($('[data-part="cards"]', card), html`
          ${p.cards.map(c => {
            const total = Object.values(c.counters).reduce((n, v) => n + v, 0);
            return html`<button type="button" class="tcard" data-act="card" data-card="${c.id}" style="${c.image ? `background-image:url('${c.image}')` : ''}">
              <span class="tcard__name">${c.name}</span>${total ? html`<span class="tcard__badge">${total}</span>` : ''}
            </button>`;
          })}
          <button type="button" class="tcard tcard--add" data-act="card-add" aria-label="Track a card">+</button>`);
      }

      const artTried = new Set();
      /** Look up art for a named commander once, so the player card shows it. */
      function loadCommanderArt(p) {
        const name = p.commander.name;
        if (!name || p.commander.image || artTried.has(`${p.id}:${name}`)) return;
        artTried.add(`${p.id}:${name}`);
        searchCards(name, { allPrintings: false }).then(rows => {
          const hit = rows.find(d => d.name.toLowerCase() === name.toLowerCase()) || rows[0];
          const live = trackerPlayer(state, p.id);
          if (disposed || !hit?.imageUris?.art_crop || !live || live.commander.name !== name) return;
          act({ type: 'art', playerId: p.id, name, image: hit.imageUris.art_crop });
        }).catch(() => {});
      }

      function refreshLog() {
        $('#trackerLogCount', root).textContent = `${state.log.length} event${state.log.length === 1 ? '' : 's'}`;
        setHtml($('#trackerLog', root), state.log.length
          ? state.log.slice(0, 80).map(e => html`
              <div class="tlog__entry" style="--player:${trackerPlayer(state, e.playerId)?.color || 'var(--accent)'}">
                <small>${clockTime(e.at)}</small><span>${e.text}</span>
              </div>`)
          : html`<p class="tlog__empty">No changes yet. Edits you make will appear here.</p>`);
      }

      // ── Popups ─────────────────────────────────────────────────────────────────
      const attr = (name, value) => raw(`${name}="${esc(value)}"`);
      const stepper = (act, value, attrs = '') => html`
        <span class="stepper">
          <button type="button" class="icon-btn" data-pop="${act}" data-delta="-1" ${attrs}>−</button>
          <span class="stepper__value">${value}</span>
          <button type="button" class="icon-btn" data-pop="${act}" data-delta="1" ${attrs}>+</button>
        </span>`;

      /** Open a popup whose body is redrawn after every change made inside it. */
      function popup({ title, size, top = '', render, handle, onDraw, actions = [] }) {
        return openModal({
          title, route: { size: 'x', panel: 'Table Tracker', panelCls: 'route-panel--list' },
          // `top` is drawn once and kept; the part below it is redrawn after each change.
          body: html`${top}<div class="kv-list" data-popup-body></div>`,
          actions: actions.length ? actions : [{ label: 'Done', kind: 'confirm' }],
          onMount(el, api) {
            const body = $('[data-popup-body]', el);
            const draw = () => { setHtml(body, render()); onDraw?.(el); };
            draw();
            on(el, 'click', '[data-pop]', (event, target) => { handle(target, { ...api, el, draw }); if (document.contains(el)) draw(); });
          }
        });
      }

      function openLifeEditor(playerId) {
        const others = () => state.players.filter(x => x.id !== playerId);
        popup({
          title: `${trackerPlayer(state, playerId).name} — Life`,
          top: html`
            <div class="life-editor">
              <div class="life-editor__row">
                <button type="button" class="btn" data-pop="life" data-delta="-5">−5</button>
                <button type="button" class="btn" data-pop="life" data-delta="-1">−1</button>
                <strong class="life-editor__value" id="lifeEditorValue"></strong>
                <button type="button" class="btn" data-pop="life" data-delta="1">+1</button>
                <button type="button" class="btn" data-pop="life" data-delta="5">+5</button>
              </div>
            </div>`,
          onDraw(el) {
            $('#lifeEditorValue', el).textContent = String(trackerPlayer(state, playerId).life);
          },
          render() {
            const p = trackerPlayer(state, playerId);
            return html`
              <div class="row" style="justify-content:center">
                <input class="input" id="lifeExact" type="number" inputmode="numeric" min="0" max="999999" placeholder="Set exact" style="width:11rem">
                <button type="button" class="btn btn--small" data-pop="life-set">Set</button>
              </div>
              <div class="kv"><span>Poison counters</span>${stepper('poison', p.poison)}</div>
              <div class="kv"><span>Commander tax${p.commander.name ? ` — ${p.commander.name}` : ''}</span>
                <span class="stepper">
                  <button type="button" class="icon-btn" data-pop="tax" data-delta="-2">−</button>
                  <span class="stepper__value">${p.commander.tax}</span>
                  <button type="button" class="icon-btn" data-pop="tax" data-delta="2">+</button>
                </span>
              </div>
              ${others().map(o => html`<div class="kv"><span>Commander damage from ${o.name}</span>${stepper('cmd', p.commanderDamage[o.id] || 0, attr('data-from', o.id))}</div>`)}
              <button type="button" class="option" data-pop="eliminate"><span><strong>${p.eliminated ? 'Return to the game' : 'Mark as out of the game'}</strong>
                <small>${p.eliminated ? 'This player is currently out.' : 'Dims the card and skips this player on Next Turn.'}</small></span></button>`;
          },
          handle(target, { el }) {
            const delta = Number(target.dataset.delta || 0);
            switch (target.dataset.pop) {
              case 'life': act({ type: 'life', playerId, delta }); break;
              case 'life-set': {
                const value = $('#lifeExact', el).value;
                if (value !== '') act({ type: 'life', playerId, set: Number(value) });
                break;
              }
              case 'poison': act({ type: 'poison', playerId, delta }); break;
              case 'tax': act({ type: 'tax', playerId, delta }); break;
              case 'cmd': act({ type: 'commander-damage', playerId, fromId: target.dataset.from, delta }); break;
              case 'eliminate': act({ type: 'eliminate', playerId, eliminated: !trackerPlayer(state, playerId).eliminated }); break;
            }
          }
        });
      }

      function openStatus(playerId) {
        popup({
          title: `${trackerPlayer(state, playerId).name} — Status`,
          render() {
            const p = trackerPlayer(state, playerId);
            const names = [...new Set([...STATUS_PRESETS, ...p.statuses])];
            return html`
              <div class="kv"><span>Poison counters</span>${stepper('poison', p.poison)}</div>
              <div class="grid-2">
                ${names.map(name => html`<button type="button" class="option ${p.statuses.includes(name) ? 'is-on' : ''}" data-pop="status" data-status="${name}"><strong>${name}</strong></button>`)}
              </div>
              <div class="row">
                <input class="input" id="customStatus" maxlength="28" placeholder="Custom status" autocomplete="off">
                <button type="button" class="btn btn--small" data-pop="status-custom">Add</button>
              </div>`;
          },
          handle(target, { el }) {
            if (target.dataset.pop === 'poison') act({ type: 'poison', playerId, delta: Number(target.dataset.delta) });
            if (target.dataset.pop === 'status') act({ type: 'status', playerId, status: target.dataset.status });
            if (target.dataset.pop === 'status-custom') {
              const value = $('#customStatus', el).value.trim();
              if (value) act({ type: 'status', playerId, status: value, enabled: true });
            }
          }
        });
      }

      function openCounters(playerId) {
        popup({
          title: `${trackerPlayer(state, playerId).name} — Counters`,
          render() {
            const p = trackerPlayer(state, playerId);
            const tracked = Object.entries(p.counters);
            const presets = PLAYER_COUNTER_PRESETS.filter(name => !(name in p.counters));
            return html`
              <div class="kv-list">
                ${tracked.length ? tracked.map(([name, value]) => html`
                  <div class="kv"><span>${name}</span>${stepper('counter', value, attr('data-name', name))}
                    <button type="button" class="chip chip--bad" data-pop="counter-remove" data-name="${name}">Remove</button></div>`)
                  : html`<p class="muted">No counters tracked for this player yet.</p>`}
              </div>
              <h3 class="section-title">Add a counter</h3>
              <div class="grid-3">
                ${presets.map(name => html`<button type="button" class="option" data-pop="counter-add" data-name="${name}"><strong>${name}</strong></button>`)}
              </div>
              <div class="row">
                <input class="input" id="customCounter" maxlength="28" placeholder="Custom counter name" autocomplete="off">
                <button type="button" class="btn btn--small" data-pop="counter-custom">Add</button>
              </div>
              <h3 class="section-title">Counters that go on a card</h3>
              <p class="muted">These sit on one specific card. Pick the counter, then choose the card it goes on.</p>
              ${CARD_COUNTER_GROUPS.map(([group, names]) => html`
                <span class="tp__label">${group}</span>
                <div class="grid-3">${names.map(name => html`<button type="button" class="option option--slim" data-pop="counter-card" data-name="${name}"><strong>${name}</strong></button>`)}</div>`)}`;
          },
          handle(target, { el }) {
            const name = target.dataset.name;
            switch (target.dataset.pop) {
              case 'counter': act({ type: 'counter', playerId, name, delta: Number(target.dataset.delta) }); break;
              case 'counter-remove': act({ type: 'counter', playerId, name, remove: true }); break;
              case 'counter-add': act({ type: 'counter', playerId, name, set: 1 }); break;
              case 'counter-card': pickCardForCounter(playerId, name); break;
              case 'counter-custom': {
                const value = $('#customCounter', el).value.trim();
                if (value) act({ type: 'counter', playerId, name: value, set: 1 });
                break;
              }
            }
          }
        });
      }

      /** A card counter must be anchored to a card: choose a tracked card, or track a new one first. */
      function pickCardForCounter(playerId, name) {
        const p = trackerPlayer(state, playerId);
        openModal({
          title: `${name} counter — which card?`, route: { size: 'x', panel: 'Tracked cards', panelCls: 'route-panel--list' },
          body: html`
            ${p.cards.length ? '' : html`<p class="muted">${p.name} has no tracked cards yet. Track the card first, then the counter goes on it.</p>`}
            <div class="option-list">
              ${p.cards.map(c => html`<button type="button" class="option" data-anchor="${c.id}"><span><strong>${c.name}</strong><small>${Object.entries(c.counters).map(([k, v]) => `${k} ×${v}`).join(' • ') || 'No counters yet'}</small></span></button>`)}
              <button type="button" class="option" data-anchor="new"><span><strong>+ Track a new card…</strong><small>Add the card, then put the counter on it</small></span></button>
            </div>`,
          actions: [{ label: 'Cancel', kind: 'cancel' }],
          onMount(el, { close }) {
            on(el, 'click', '[data-anchor]', (event, b) => {
              close();
              if (b.dataset.anchor !== 'new') return void act({ type: 'card-counter', playerId, cardId: b.dataset.anchor, name, delta: 1 });
              openAddCard(playerId, cardId => act({ type: 'card-counter', playerId, cardId, name, delta: 1 }));
            });
          }
        });
      }

      function pickPlayer(title, onPick) {
        openModal({
          title, route: { size: 'm', panel: 'Choose a player', panelCls: 'route-panel--list' },
          body: html`<div class="option-list">${state.players.map(p => html`<button type="button" class="option ${p.id === state.activeId ? 'is-on' : ''}" data-pick="${p.id}"><span><strong>${p.name}</strong><small>${p.id === state.activeId ? 'Active player' : `Life ${p.life}`}</small></span></button>`)}</div>`,
          actions: [{ label: 'Cancel', kind: 'cancel' }],
          onMount(el, { close }) { on(el, 'click', '[data-pick]', (event, b) => { close(); onPick(b.dataset.pick); }); }
        });
      }

      function openDecks() {
        openModal({
          title: 'Edit Decks', route: { size: 'x', panel: 'Commanders' },
          body: html`<p class="muted">Name each player's commander. Its art appears on their card.</p>
            <div class="kv-list">${state.players.map(p => html`<label class="field">${p.name}<input class="input" data-cmd="${p.id}" maxlength="60" placeholder="Commander name" value="${p.commander.name}" autocomplete="off"></label>`)}</div>`,
          actions: [{ label: 'Cancel', kind: 'cancel' }, { label: 'Save', kind: 'confirm', onClick: ({ close, el }) => {
            for (const input of el.querySelectorAll('[data-cmd]')) {
              const p = trackerPlayer(state, input.dataset.cmd), name = input.value.trim();
              if (p && name !== p.commander.name) act({ type: 'commander', playerId: p.id, name });
            }
            close(); refresh();
          } }]
        });
      }

      function openStats() {
        const dmg = p => Object.entries(p.commanderDamage || {}).filter(([, v]) => v > 0).map(([id, v]) => `${trackerPlayer(state, id)?.name || '?'} ${v}`).join(', ');
        openModal({
          title: 'Game Stats', route: { size: 'x', panel: 'This table', panelCls: 'route-panel--list' },
          body: html`<p class="modal__message">Turn ${state.turn} • ${state.log.length} logged change${state.log.length === 1 ? '' : 's'}</p>
            <div class="kv-list">${state.players.map(p => html`<div class="kv"><span><strong>${p.name}</strong>${p.commander.name ? ` — ${p.commander.name}` : ''}${p.eliminated ? ' (out)' : ''}<br>
              <small class="muted">Poison ${p.poison} • Cmd tax ${p.commander.tax} • Cmd damage taken: ${dmg(p) || 'none'}<br>
              Counters: ${Object.entries(p.counters).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'} • Tracked cards: ${p.cards.length}${p.statuses.length ? ` • ${p.statuses.join(', ')}` : ''}</small></span><b class="stepper__value">${p.life}</b></div>`)}</div>`,
          actions: [{ label: 'End game…', kind: 'cancel', onClick: ({ close }) => { close(); openEndGame(); } }, { label: 'Done', kind: 'confirm' }]
        });
      }

      async function resetGame() {
        const ok = await confirmDialog({ title: 'Reset Game', message: 'Start a new game with the same players? Life, counters, mana, tracked cards and the log are cleared.', confirmLabel: 'Reset Game', danger: true });
        if (ok) act({ type: 'reset' });
      }

      function openMana(playerId) {
        popup({
          title: `${trackerPlayer(state, playerId).name} — Mana Pool`,
          size: 'small',
          render() {
            const p = trackerPlayer(state, playerId);
            return html`
              <div class="kv-list">
                ${MANA_COLORS.map(c => html`<div class="kv"><span class="row"><span class="mana-pip"><img src="assets/img/mana/${c}.webp" alt=""></span>${MANA_NAMES[c]}</span>${stepper('mana', p.mana[c], attr('data-color', c))}</div>`)}
                <button type="button" class="btn btn--ghost" data-pop="mana-clear">Empty mana pool</button>
              </div>`;
          },
          handle(target) {
            if (target.dataset.pop === 'mana') act({ type: 'mana', playerId, color: target.dataset.color, delta: Number(target.dataset.delta) });
            if (target.dataset.pop === 'mana-clear') act({ type: 'mana', playerId, clear: true });
          }
        });
      }

      function openCard(playerId, cardId) {
        const find = () => trackerPlayer(state, playerId)?.cards.find(c => c.id === cardId);
        if (!find()) return;
        popup({
          title: find().name,
          render() {
            const card = find();
            if (!card) return html`<p class="muted">This card is no longer tracked.</p>`;
            return html`
              <div class="kv-list">
                ${Object.keys(card.counters).length ? Object.keys(card.counters).map(name => html`<div class="kv"><span>${name}</span>${stepper('card-counter', card.counters[name] || 0, attr('data-name', name))}</div>`) : html`<p class="muted">No counters on this card yet.</p>`}
              </div>
              ${CARD_COUNTER_GROUPS.map(([group, list]) => html`
                <span class="tp__label">${group}</span>
                <div class="grid-3">${list.filter(n => !(n in card.counters)).map(name => html`<button type="button" class="option option--slim" data-pop="card-counter" data-delta="1" data-name="${name}"><strong>${name}</strong></button>`)}</div>`)}
              <div class="row">
                <input class="input" id="customCardCounter" maxlength="28" placeholder="Custom counter name" autocomplete="off">
                <button type="button" class="btn btn--small" data-pop="card-counter-custom">Add</button>
              </div>
              <button type="button" class="btn btn--danger" data-pop="card-remove">Stop tracking this card</button>`;
          },
          handle(target, { el, close }) {
            switch (target.dataset.pop) {
              case 'card-counter': act({ type: 'card-counter', playerId, cardId, name: target.dataset.name, delta: Number(target.dataset.delta) }); break;
              case 'card-counter-custom': {
                const value = $('#customCardCounter', el).value.trim();
                if (value) act({ type: 'card-counter', playerId, cardId, name: value, delta: 1 });
                break;
              }
              case 'card-remove': act({ type: 'card-remove', playerId, cardId }); close(); break;
            }
          }
        });
      }

      function openAddCard(playerId, onAdded) {
        let results = [], status = '', timer = null, token = 0;
        const modal = openModal({
          title: 'Track a Card', route: { size: 'x', panel: 'Find the card' },
          body: html`
            <div class="row">
              <input class="input" id="trackCardName" maxlength="80" placeholder="Card name" autocomplete="off">
              <button type="button" class="btn btn--small" data-add="typed">Track</button>
            </div>
            <p class="muted" id="trackCardStatus">Type a name and press Track, or pick a match to include its art.</p>
            <div class="search-results" id="trackCardResults"></div>`,
          actions: [{ label: 'Cancel', kind: 'cancel' }],
          onMount(el, { close }) {
            const input = $('#trackCardName', el);
            const drawResults = () => {
              $('#trackCardStatus', el).textContent = status || 'Type a name and press Track, or pick a match to include its art.';
              setHtml($('#trackCardResults', el), results.map((d, i) => html`
                <button type="button" class="search-result" data-add="result" data-index="${i}">
                  ${d.imageUris?.art_crop ? html`<img src="${d.imageUris.art_crop}" alt="">` : ''}
                  <span><strong>${d.name}</strong><small>${d.typeLine || ''}</small></span>
                </button>`));
            };
            const search = async () => {
              const query = input.value.trim();
              if (query.length < 3) { results = []; status = ''; return drawResults(); }
              const mine = ++token;
              status = 'Searching…'; drawResults();
              try {
                const rows = await searchCards(query, { allPrintings: false });
                if (mine !== token) return;
                results = rows.slice(0, 12);
                status = results.length ? '' : 'No matching card found — you can still track it by name.';
              } catch {
                if (mine !== token) return;
                results = [];
                status = 'Card lookup is offline — you can still track it by name.';
              }
              drawResults();
            };
            input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 350); });
            input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addTyped(); } });
            const addTyped = () => {
              const name = input.value.trim();
              if (!name) return toast('Enter a card name.', { bad: true });
              const id = newId('tc');
              if (act({ type: 'card-add', playerId, name, id })) { close(); onAdded?.(id); }
            };
            on(el, 'click', '[data-add]', (event, target) => {
              if (target.dataset.add === 'typed') return addTyped();
              const d = results[Number(target.dataset.index)];
              const id = newId('tc');
              if (d && act({ type: 'card-add', playerId, name: d.name, image: d.imageUris?.art_crop || '', id })) { close(); onAdded?.(id); }
            });
            input.focus();
          }
        });
        return modal;
      }

      function openMenu() {
        openModal({
          title: 'Table Menu',
          route: { size: 'm', panel: 'Table', panelCls: 'route-panel--list' },
          body: html`
            <div class="option-list">
              ${client ? html`<p class="muted">The host saves the table, changes players and ends the game.</p>` : html`
              <button type="button" class="option" data-menu="save"><span><strong>Save now</strong><small>The table also saves itself as you go.</small></span></button>
              ${hosting ? html`<button type="button" class="option" data-menu="devices"><span><strong>Devices in this room</strong><small>Room ${room?.code || '····'} — who joined and which seat they track.</small></span></button>` : ''}
              <button type="button" class="option" data-menu="players"><span><strong>Add or remove players</strong><small>${state.players.length} at the table (2–6).</small></span></button>
              <button type="button" class="option" data-menu="end"><span><strong>End game</strong><small>Pick the winner and record the game to your profile.</small></span></button>
              <button type="button" class="option" data-menu="reset"><span><strong>Reset table</strong><small>New game with the same players.</small></span></button>`}
            </div>`,
          actions: [{ label: 'Close', kind: 'cancel' }],
          onMount(el, { close }) {
            on(el, 'click', '[data-menu]', async (event, target) => {
              const choice = target.dataset.menu;
              close();
              if (choice === 'save') { save.flush(); toast('Table saved.'); }
              if (choice === 'players') openPlayers();
              if (choice === 'devices') openDevices();
              if (choice === 'end') openEndGame();
              if (choice === 'reset') {
                const ok = await confirmDialog({ title: 'Reset Table', message: 'Start a new game with the same players? Life, counters, mana, tracked cards and the change log are cleared.', confirmLabel: 'Reset Table', danger: true });
                if (ok) act({ type: 'reset' });
              }
            });
          }
        });
      }

      function openPlayers() {
        popup({
          title: 'Players',
          size: 'small',
          render() {
            return html`
              <div class="kv-list">
                ${state.players.map(p => html`<div class="kv"><span>${p.name}</span>
                  ${state.players.length > 2 ? html`<button type="button" class="chip chip--bad" data-pop="remove" data-player="${p.id}">Remove</button>` : ''}</div>`)}
                ${state.players.length < 6 ? html`<button type="button" class="btn" data-pop="add">+ Add player</button>` : ''}
              </div>`;
          },
          handle(target) {
            if (target.dataset.pop === 'add') act({ type: 'add-player' });
            if (target.dataset.pop === 'remove') act({ type: 'remove-player', playerId: target.dataset.player });
          }
        });
      }

      function openEndGame() {
        openModal({
          title: 'End Game',
          route: { size: 'm', panel: 'Who won?', panelCls: 'route-panel--list' },
          body: html`
            <p class="modal__message">Who won?</p>
            <div class="option-list">
              ${state.players.map(p => html`<button type="button" class="option" data-winner="${p.id}"><strong>${p.name}</strong></button>`)}
              <button type="button" class="option" data-winner=""><strong>Draw — no winner</strong></button>
            </div>`,
          actions: [{ label: 'Cancel', kind: 'cancel' }],
          onMount(el, { close }) {
            on(el, 'click', '[data-winner]', async (event, target) => {
              close();
              const before = earnedLabels(loadProfile());
              act({ type: 'end-game', winnerId: target.dataset.winner || null });
              save.flush();
              // Player 1 is the profile owner, so their result counts toward wins.
              let unlocked = [];
              try {
                const profile = await recordGame(trackerToGameRecord(state), state.players[0].id);
                unlocked = earnedLabels(profile).filter(label => !before.includes(label));
              } catch (error) {
                toast('The game could not be saved to your profile.', { bad: true });
              }
              const winner = trackerPlayer(state, state.result?.winnerId);
              openModal({
                title: 'Game Complete',
                route: { size: 'm', panel: 'Result' },
                dismissible: false,
                body: html`
                  <p class="modal__message"><strong>${winner ? `${winner.name} wins` : 'The game is a draw'}</strong> after ${state.turn} turn${state.turn === 1 ? '' : 's'}.</p>
                  ${unlocked.length ? html`<p class="modal__message">Achievement unlocked: <strong>${unlocked.join(', ')}</strong></p>` : ''}`,
                actions: [
                  { label: 'Home', kind: 'cancel', onClick: () => go('landing') },
                  { label: 'New Game', kind: 'confirm', onClick: ({ close: done }) => { done(); act({ type: 'reset' }); } }
                ]
              });
            });
          }
        });
      }

      // ── Events ─────────────────────────────────────────────────────────────────
      const playerOf = el => el.closest('.tp')?.dataset.player || null;

      cleanups.push(on(root, 'click', '[data-act]', async (event, el) => {
        const playerId = playerOf(el);
        switch (el.dataset.act) {
          case 'life': return void act({ type: 'life', playerId, delta: Number(el.dataset.delta) });
          case 'life-editor': return void openLifeEditor(playerId);
          case 'status': return void openStatus(playerId);
          case 'counter': return void act({ type: 'counter', playerId, name: el.dataset.name, delta: Number(el.dataset.delta) });
          case 'counters': return void openCounters(playerId);
          case 'tax': return void act({ type: 'tax', playerId, delta: Number(el.dataset.delta) });
          case 'mana': return void act({ type: 'mana', playerId, color: el.dataset.color, delta: 1 });
          case 'card': return void openCard(playerId, el.dataset.card);
          case 'card-add': return void openAddCard(playerId);
          case 'set-active': return void act({ type: 'active', playerId });
          case 'next-turn': return void act({ type: 'next-turn' });
          case 'undo': return void undo();
          case 'screen': ui.screen = el.dataset.screen; return void refresh();
          case 'devices': return void openDevices();
          case 'reverse': {
            const plays = store.plays();
            const i = plays.findIndex(p => p.id === el.dataset.id);
            if (i < 0) return;
            const ok = await confirmDialog({ title: 'Reverse change', message: `Take back "${plays[i].text}"${i ? ` and the ${i} change${i === 1 ? '' : 's'} after it` : ''}? The table goes back to just before it.`, confirmLabel: 'Reverse' });
            if (ok) { try { store.reverse(el.dataset.id); } catch (error) { toast(error.message, { bad: true }); } }
            return;
          }
          case 'judge': return void openJudge();
          case 'menu': return void openMenu();
          case 'card-id': return void openCardId({});
          // phones: the log column is a panel that slides over the player cards (styles/skin-routes.css section 11)
          case 'toggle-log': { const on = $('#trackerBody', root).classList.toggle('is-log'); el.setAttribute('aria-pressed', String(on)); return; }
          case 'profile': save.flush(); return void go('profile');
          case 'tool': switch (el.dataset.tool) {
            case 'players': return void openPlayers();
            case 'decks': return void openDecks();
            case 'stats': return void openStats();
            case 'reset': return void resetGame();
            case 'counters': return void pickPlayer('Counters — which player?', openCounters);
            case 'life': return void pickPlayer('Life — which player?', openLifeEditor);
            case 'status': return void pickPlayer('Status — which player?', openStatus);
            case 'mana': return void pickPlayer('Mana — which player?', openMana);
          } return;
          case 'home': {
            if (hosting && room && !(await confirmDialog({ title: 'Leave table', message: 'Close the room? Joined phones are disconnected. The table stays saved on this device.', confirmLabel: 'Leave' }))) return;
            save.flush();
            if (client) client.close();
            if (hosting) deleteRecord(TRACKER_ROOM_KEY);   // left on purpose: Continue later is a one-device table
            return void go('landing');
          }
          case 'clear-log':
            if (await confirmDialog({ title: 'Clear Log', message: 'Clear the change log for this table?', confirmLabel: 'Clear Log', danger: true })) act({ type: 'clear-log' });
            return;
        }
      }));

      // Long-press a mana symbol to open the pool editor (a tap adds one).
      let holdTimer = null, suppressClick = false;
      const cancelHold = () => { clearTimeout(holdTimer); holdTimer = null; };
      playersHost.addEventListener('pointerdown', event => {
        const pip = event.target instanceof Element ? event.target.closest('[data-act="mana"]') : null;
        if (!pip) return;
        const playerId = playerOf(pip);
        cancelHold();
        holdTimer = setTimeout(() => { holdTimer = null; suppressClick = true; openMana(playerId); }, 450);
      });
      for (const type of ['pointerup', 'pointercancel', 'pointerleave']) playersHost.addEventListener(type, cancelHold);
      playersHost.addEventListener('click', event => {
        if (!suppressClick) return;
        suppressClick = false;
        event.stopPropagation();
        event.preventDefault();
      }, true);

      // Inline name editing.
      cleanups.push(on(root, 'change', '[data-act-input="name"]', (event, input) => {
        const playerId = playerOf(input);
        const value = input.value.trim();
        if (!value) { input.value = trackerPlayer(state, playerId).name; return; }
        act({ type: 'name', playerId, name: value });
      }));
      cleanups.push(on(root, 'keydown', '[data-act-input="name"]', (event, input) => { if (event.key === 'Enter') input.blur(); }));

      buildPlayers();
    }

    return () => {
      disposed = true;
      for (const cleanup of cleanups) { try { cleanup(); } catch (error) { console.error(error); } }
    };
  }
};

