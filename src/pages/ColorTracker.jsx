import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import './ColorTracker.css'
import colors from '../data/arkColors.json';
import '../data/arkColors.json';
const KEY = 'bbtb_color_tracker';
const ids = new Set(colors.map(c => c.id));
const empty = { version: 0, species: [], updatedAt: null };
const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
function validate(x) {
    if (!x || !Number.isSafeInteger(x.version) || x.version < 0 || !Array.isArray(x.species))
        throw Error('Invalid save format');
    const seen = new Set(), names = new Set();
    const species = x.species.map(s => {
        if (!s || typeof s.id !== 'string' || !s.id || seen.has(s.id) || typeof s.name !== 'string' || !s.name.trim() || names.has(s.name.trim().toLowerCase()) || !Array.isArray(s.regions) || !s.regions.length || s.regions.some(r => !Number.isInteger(r) || r < 0 || r > 5) || !Array.isArray(s.marks))
            throw Error('Invalid species');
        seen.add(s.id);
        names.add(s.name.trim().toLowerCase());
        const regions = [...new Set(s.regions)].sort();
        if (s.marks.some(m => typeof m !== 'string' || !/^\d:[0-9]+$/.test(m) || !regions.includes(Number(m.split(':')[0])) || !ids.has(Number(m.split(':')[1]))))
            throw Error('Invalid color entry');
        return { id: s.id, name: s.name.trim(), regions, marks: [...new Set(s.marks)] };
    });
    return { version: x.version, species, updatedAt: typeof x.updatedAt === 'string' ? x.updatedAt : null };
}
function diff(a, b) { const rows = []; const add = (species, type, detail) => rows.push({ species, type, detail }); const A = new Map(a.species.map(s => [s.id, s])), B = new Map(b.species.map(s => [s.id, s])); for (const id of new Set([...A.keys(), ...B.keys()])) {
    const x = A.get(id), y = B.get(id), name = y?.name || x.name;
    if (!x)
        add(name, 'Added', 'Species');
    if (!y)
        add(name, 'Removed', 'Species');
    if (x && y && x.name !== y.name)
        add(name, 'Changed', `Name: ${x.name} → ${y.name}`);
    for (const r of y?.regions || [])
        if (!x?.regions.includes(r))
            add(name, 'Added', `Region R${r}`);
    for (const r of x?.regions || [])
        if (!y?.regions.includes(r))
            add(name, 'Removed', `Region R${r}`);
    for (const [from, to, type] of [[y, x, 'Added'], [x, y, 'Removed']]) {
        const other = new Set(to?.marks || []);
        for (const m of from?.marks || [])
            if (!other.has(m)) {
                const [r, c] = m.split(':');
                add(name, type, `R${r} · #${c} ${colors.find(k => k.id === Number(c))?.name}`);
            }
    }
} return rows; }
function ink(hex) { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140 ? '#111' : '#fff'; }
export default function ColorTracker() {
    const [initial] = useState(() => { try {
        const raw = localStorage.getItem(KEY);
        return { data: raw ? validate(JSON.parse(raw)) : empty, error: '' };
    }
    catch {
        return { data: empty, error: 'Stored save could not be read. Import a backup before editing.' };
    } });
    const [data, setData] = useState(initial.data), [selected, select] = useState(initial.data.species[0]?.id), [collapsed, collapse] = useState(false), [query, setQuery] = useState(''), [mode, setMode] = useState('matrix'), [region, setRegion] = useState(0), [focus, setFocus] = useState(false), [size, setSize] = useState({ w: 1200, h: 750 }), [modal, setModal] = useState(null), [notice, setNotice] = useState(initial.error), [busy, setBusy] = useState(false);
    const area = useRef(null), grid = useRef(null), dirty = useRef(false);
    const s = data.species.find(x => x.id === selected) || data.species[0];
    const active = s?.regions.includes(region) ? region : s?.regions[0];
    const marks = new Set(s?.marks || []);
    useEffect(() => { if (!dirty.current)
        return; try {
        localStorage.setItem(KEY, JSON.stringify(data));
    }
    catch {
        setNotice('Local save failed. Export a backup.');
    } }, [data]);
    useLayoutEffect(() => { if (!grid.current)
        return; const el = grid.current; const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); return () => ro.disconnect(); }, [!!s, focus, collapsed, mode]);
    useEffect(() => { const f = () => { if (!document.fullscreenElement)
        setFocus(false); }; document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
    useEffect(() => { const f = e => { if (e.key === 'Escape') {
        setModal(null);
        if (!document.fullscreenElement)
            setFocus(false);
    } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
    function update(fn) { dirty.current = true; setData(d => ({ ...fn(d), updatedAt: new Date().toISOString() })); }
    function toggle(r, c) { update(d => ({ ...d, species: d.species.map(x => { if (x.id !== s.id)
            return x; const k = `${r}:${c}`, m = new Set(x.marks); m.has(k) ? m.delete(k) : m.add(k); return { ...x, marks: [...m] }; }) })); }
    function edit(x) { setModal({ kind: 'edit', id: x?.id, name: x?.name || '', regions: x?.regions || [0, 1, 2, 3, 4, 5] }); }
    function saveSpecies() { const name = modal.name.trim(); if (!name || !modal.regions.length || data.species.some(x => x.id !== modal.id && x.name.toLowerCase() === name.toLowerCase())) {
        setNotice('Enter a unique name and at least one region.');
        return;
    } const old = data.species.find(x => x.id === modal.id); const kept = (old?.marks || []).filter(m => modal.regions.includes(Number(m.split(':')[0]))); if (old && kept.length !== old.marks.length && !modal.confirmLoss) {
        setModal({ ...modal, confirmLoss: true });
        return;
    } const item = { id: old?.id || uid(), name, regions: [...modal.regions].sort(), marks: kept }; update(d => ({ ...d, species: old ? d.species.map(x => x.id === old.id ? item : x) : [...d.species, item] })); select(item.id); setModal(null); }
    async function exportSave() { setBusy(true); try {
        const next = { ...data, version: data.version + 1, updatedAt: new Date().toISOString() };
        await navigator.clipboard.writeText(JSON.stringify(next, null, 2));
        dirty.current = true;
        setData(next);
        setNotice(`Version ${next.version} copied to clipboard.`);
    }
    catch {
        setNotice('Clipboard write failed. Use HTTPS and allow clipboard access.');
    }
    finally {
        setBusy(false);
    } }
    async function importSave() { try {
        const incoming = validate(JSON.parse(await navigator.clipboard.readText()));
        setModal({ kind: 'import', incoming });
    }
    catch (e) {
        setNotice(`Import failed: ${e.message}.`);
    } }
    async function fullscreen() { if (focus) {
        setFocus(false);
        if (document.fullscreenElement)
            await document.exitFullscreen();
    }
    else {
        setFocus(true);
        try {
            await area.current.requestFullscreen();
        }
        catch { /* CSS focus fallback */ }
    } }
    const width = 40 + (s?.regions.length || 6) * 25;
    const maxBlocks = Math.max(1, Math.floor(size.w / width));
    const desired = Math.ceil(colors.length / Math.max(1, Math.floor((size.h - 24) / 20)));
    const blocks = Math.min(maxBlocks, desired);
    const rows = Math.ceil(colors.length / blocks);
    const height = Math.max(20, Math.min(30, Math.floor((size.h - 24) / rows)));
    const changes = modal?.kind === 'import' ? diff(data, modal.incoming) : [];
    return <div className="ct"><header className="ct-header"><svg viewBox="0 0 16 16" width="30" height="30" aria-hidden="true"><path fill="#a72e09" d="M8.186 1.113a.5.5 0 0 0-.372 0L1.846 3.5L8 5.961L14.154 3.5zM15 4.239l-6.5 2.6v7.922l6.5-2.6V4.24zM7.5 14.762V6.838L1 4.239v7.923zM7.443.184a1.5 1.5 0 0 1 1.114 0l7.129 2.852A.5.5 0 0 1 16 3.5v8.662a1 1 0 0 1-.629.928l-7.185 2.874a.5.5 0 0 1-.372 0L.63 13.09a1 1 0 0 1-.63-.928V3.5a.5.5 0 0 1 .314-.464z"/></svg><strong>Black Box Toolbox <small> / Color Tracker</small></strong><span className="ct-spacer"/><span>v{data.version}</span><button disabled={busy} onClick={importSave}>Import</button><button disabled={busy} onClick={exportSave}>Export</button></header>
 <div className="ct-body"><aside className={collapsed ? 'ct-side ct-collapsed' : 'ct-side'}><button onClick={() => collapse(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{collapsed ? '»' : '«'}</button>{!collapsed && <><h3>SPECIES</h3><input placeholder="Search species…" value={query} onChange={e => setQuery(e.target.value)}/><div className="ct-list">{data.species.filter(x => x.name.toLowerCase().includes(query.toLowerCase())).map(x => <button key={x.id} className={s?.id === x.id ? 'ct-active' : ''} onClick={() => select(x.id)}>{x.name}</button>)}</div><button onClick={() => edit()}>+ Add species</button><h3>DATA</h3><small>{data.species.length} species · v{data.version}</small><small>{data.updatedAt ? new Date(data.updatedAt).toLocaleString('en-GB') : 'No changes yet'}</small></>}</aside>
 <main ref={area} className={`ct-main ${focus ? 'ct-focus' : ''}`}>{s ? <><div className="ct-toolbar"><strong>{s.name}</strong><span className="ct-spacer"/><button className={mode === 'matrix' ? 'ct-active' : ''} onClick={() => setMode('matrix')}>Matrix</button><button className={mode === 'region' ? 'ct-active' : ''} onClick={() => setMode('region')}>By region</button>{!focus && <button onClick={() => edit(s)}>Edit species</button>}<button onClick={fullscreen} aria-label={focus ? 'Exit fullscreen' : 'Fullscreen'}>{focus ? 'Exit ⛶' : '⛶'}</button></div>{mode === 'region' && <div className="ct-regions">{s.regions.map(r => <button key={r} className={r === active ? 'ct-active' : ''} onClick={() => setRegion(r)}>R{r}</button>)}</div>}<div className="ct-grid" ref={grid}>{mode === 'matrix' ? <div className="ct-blocks" style={{ gridTemplateColumns: `repeat(${blocks}, minmax(0,1fr))`, '--ct-row': `${height}px` }}>{Array.from({ length: blocks }, (_, i) => <div key={i} className="ct-block" style={{ gridTemplateColumns: `40px repeat(${s.regions.length},minmax(0,1fr))` }}><span className="ct-th">#</span>{s.regions.map(r => <span key={r} className="ct-th">R{r}</span>)}{colors.slice(i * rows, (i + 1) * rows).map(c => <React.Fragment key={c.id}><span className="ct-id" title={`${c.id} — ${c.name} (${c.hex})`} style={{ background: c.hex, color: ink(c.hex) }}>{c.id}</span>{s.regions.map(r => <button key={r} disabled={busy} className={`ct-cell ${marks.has(`${r}:${c.id}`) ? 'ct-mark' : ''}`} aria-label={`${c.name}, region ${r}`} aria-pressed={marks.has(`${r}:${c.id}`)} onClick={() => toggle(r, c.id)}><span>{marks.has(`${r}:${c.id}`) ? '✓' : ''}</span></button>)}</React.Fragment>)}</div>)}</div> : <div className="ct-palette">{colors.map(c => <button key={c.id} disabled={busy} title={`${c.name} (${c.hex})`} aria-label={`${c.name}, region ${active}`} aria-pressed={marks.has(`${active}:${c.id}`)} style={{ background: c.hex, color: ink(c.hex) }} onClick={() => toggle(active, c.id)}>{c.id}{marks.has(`${active}:${c.id}`) && <b> ✓</b>}</button>)}</div>}</div></> : <div className="ct-empty"><h2>No species yet</h2><button onClick={() => edit()}>+ Add species</button></div>}</main></div>
 {notice && <div role="status" className="ct-notice" onClick={() => setNotice('')}>{notice} <button aria-label="Dismiss">×</button></div>}
 {modal && <div className="ct-overlay" onMouseDown={() => setModal(null)}><section role="dialog" aria-modal="true" className="ct-dialog" onMouseDown={e => e.stopPropagation()}>{modal.kind === 'edit' ? <><h2>{modal.id ? 'Edit species' : 'New species'}</h2><label>Species name<input autoFocus value={modal.name} onChange={e => setModal({ ...modal, name: e.target.value })}/></label><p>Available regions</p><div className="ct-regions">{[0, 1, 2, 3, 4, 5].map(r => <button key={r} aria-pressed={modal.regions.includes(r)} className={modal.regions.includes(r) ? 'ct-active' : ''} onClick={() => setModal({ ...modal, confirmLoss: false, regions: modal.regions.includes(r) ? modal.regions.filter(x => x !== r) : [...modal.regions, r] })}>R{r}</button>)}</div>{modal.confirmLoss && <p className="ct-minus">Disabled regions will lose their collected colors. Save again to confirm.</p>}<footer>{modal.id && <button onClick={() => setModal({ kind: 'delete', id: modal.id, name: modal.name })}>Delete</button>}<span className="ct-spacer"/><button onClick={() => setModal(null)}>Cancel</button><button className="ct-primary" onClick={saveSpecies}>Save species</button></footer></> : modal.kind === 'delete' ? <><h2>Delete {modal.name}?</h2><p>All collected colors for this species will be removed.</p><footer><button onClick={() => setModal(null)}>Cancel</button><button className="ct-primary" onClick={() => { update(d => ({ ...d, species: d.species.filter(x => x.id !== modal.id) })); setModal(null); }}>Delete species</button></footer></> : <><h2>Import data — Review changes</h2><p>Current: v{data.version} → Incoming: v{modal.incoming.version}</p>{modal.incoming.version < data.version && <p className="ct-minus">Warning: incoming version is older.</p>}<p>{['Added', 'Removed', 'Changed'].map(t => `${changes.filter(x => x.type === t).length} ${t.toLowerCase()}`).join(' · ')}</p><div className="ct-diff">{changes.length ? changes.map((x, i) => <div key={i}><b className={x.type === 'Removed' ? 'ct-minus' : 'ct-plus'}>{x.type}</b><span>{x.species}</span><span>{x.detail}</span></div>) : 'No content changes.'}</div><p>This replaces the entire local save.</p><footer><button onClick={() => setModal(null)}>Cancel</button><button className="ct-primary" onClick={() => { dirty.current = true; setData(modal.incoming); select(modal.incoming.species[0]?.id); setModal(null); }}>Confirm import</button></footer></>}</section></div>}
 </div>;
}
