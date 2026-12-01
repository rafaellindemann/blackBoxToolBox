import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import './ColorTracker.css';
import colors from '../data/arkColors.json';
import { defaultFamilies, validateFamilies } from './colorFamilies';
import FamilyManager from './FamilyManager';
const KEY = 'bbtb_color_tracker';
const ids = new Set(colors.map(c => c.id));
const empty = { version: 0, species: [], colorFamilies: defaultFamilies(), updatedAt: null };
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
    return { version: x.version, species, colorFamilies: validateFamilies(x.colorFamilies), updatedAt: typeof x.updatedAt === 'string' ? x.updatedAt : null };
}
function diff(a, b) {
    const rows = [];
    const add = (species, type, detail) => rows.push({ species, type, detail });
    const A = new Map(a.species.map(s => [s.id, s])), B = new Map(b.species.map(s => [s.id, s]));
    for (const id of new Set([...A.keys(), ...B.keys()])) {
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
    }
    if (JSON.stringify(a.colorFamilies) !== JSON.stringify(b.colorFamilies))
        add("Color families", "Changed", "Family configuration");
    return rows;
}
function ink(hex) { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140 ? '#111' : '#fff'; }
export default function ColorTracker() {
    const [initial] = useState(() => {
        try {
            const raw = localStorage.getItem(KEY);
            return { data: raw ? validate(JSON.parse(raw)) : empty, error: '' };
        }
        catch {
            return { data: empty, error: 'Stored save could not be read. Import a backup before editing.' };
        }
    });
    const [data, setData] = useState(initial.data), [selected, select] = useState(initial.data.species[0]?.id), [collapsed, collapse] = useState(() => window.innerWidth < 800), [query, setQuery] = useState(''), [mode, setMode] = useState('matrix'), [region, setRegion] = useState(0), [focus, setFocus] = useState(false), [size, setSize] = useState({ w: 1200, h: 750 }), [modal, setModal] = useState(null), [notice, setNotice] = useState(initial.error), [busy, setBusy] = useState(false);
    const [familyManager, setFamilyManager] = useState(false), [family, setFamily] = useState(""), [sort, setSort] = useState("id"), [completeOnly, setCompleteOnly] = useState(false), [checks, setChecks] = useState(true);
    const [quickOpen, setQuickOpen] = useState(false);
    const [quickValue, setQuickValue] = useState('');
    const [quickFeedback, setQuickFeedback] = useState(null);
    const quickInput = useRef(null);
    const quickButton = useRef(null);
    const area = useRef(null), grid = useRef(null), dirty = useRef(false);
    const s = data.species.find(x => x.id === selected) || data.species[0];
    const active = s?.regions.includes(region) ? region : s?.regions[0];
    const marks = new Set(s?.marks || []);
    useEffect(() => {
        if (!dirty.current)
            return;
        try {
            localStorage.setItem(KEY, JSON.stringify(data));
        }
        catch {
            setNotice('Local save failed. Export a backup.');
        }
    }, [data]);
    useLayoutEffect(() => {
        if (!grid.current)
            return;
        const el = grid.current;
        const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
        ro.observe(el);
        return () => ro.disconnect();
    }, [!!s, focus, collapsed, mode]);
    useEffect(() => {
        const f = () => {
            if (!document.fullscreenElement)
                setFocus(false);
        };
        document.addEventListener('fullscreenchange', f);
        return () => document.removeEventListener('fullscreenchange', f);
    }, []);
    useEffect(() => {
        const f = e => {
            if (e.key === 'Escape') {
                setModal(null);
                if (!document.fullscreenElement)
                    setFocus(false);
            }
        };
        window.addEventListener('keydown', f);
        return () => window.removeEventListener('keydown', f);
    }, []);
    function update(fn) { dirty.current = true; setData(d => ({ ...fn(d), updatedAt: new Date().toISOString() })); }
    function toggle(r, c) {
        update(d => ({ ...d, species: d.species.map(x => {
                if (x.id !== s.id)
                    return x;
                const k = `${r}:${c}`, m = new Set(x.marks);
                m.has(k) ? m.delete(k) : m.add(k);
                return { ...x, marks: [...m] };
            }) }));
    }
    function openQuickAdd() {
        setQuickValue('');
        setQuickFeedback(null);
        setQuickOpen(true);
    }

    function closeQuickAdd() {
        setQuickOpen(false);
        quickButton.current?.focus();
    }

    function addQuickColor(event) {
        event.preventDefault();
        if (!s || busy) return;

        const match = quickValue.trim().match(/^(\d+)\s+(\d+)$/);
        const feedback = (type, message, color = null) => {
            setQuickFeedback({ type, message, color });
            quickInput.current?.focus();
            quickInput.current?.select();
        };

        if (!match) {
            feedback('error', 'Enter a color ID and region, e.g. 79 2.');
            return;
        }

        const colorId = Number(match[1]);
        const regionId = Number(match[2]);
        const color = colors.find(item => item.id === colorId);
        if (!color) {
            feedback('error', 'Invalid color ID.');
            return;
        }
        if (!s.regions.includes(regionId)) {
            feedback('error', 'This region is not enabled for this species.', color);
            return;
        }

        const key = `${regionId}:${colorId}`;
        if (marks.has(key)) {
            feedback('duplicate', `[${key}] — Already collected.`, color);
            return;
        }

        const completed = s.regions.every(r => r === regionId || marks.has(`${r}:${colorId}`));
        update(d => ({
            ...d,
            species: d.species.map(item => item.id === s.id
                ? { ...item, marks: [...new Set([...item.marks, key])] }
                : item)
        }));
        setQuickValue('');
        feedback(completed ? 'complete' : 'new',
            `[${key}] — ${completed ? 'Color completed!' : 'New color/region collected!'}`, color);
    }

    function edit(x) { setModal({ kind: 'edit', id: x?.id, name: x?.name || '', regions: x?.regions || [0, 1, 2, 3, 4, 5] }); }
    function saveSpecies() {
        const name = modal.name.trim();
        if (!name || !modal.regions.length || data.species.some(x => x.id !== modal.id && x.name.toLowerCase() === name.toLowerCase())) {
            setNotice('Enter a unique name and at least one region.');
            return;
        }
        const old = data.species.find(x => x.id === modal.id);
        const kept = (old?.marks || []).filter(m => modal.regions.includes(Number(m.split(':')[0])));
        if (old && kept.length !== old.marks.length && !modal.confirmLoss) {
            setModal({ ...modal, confirmLoss: true });
            return;
        }
        const item = { id: old?.id || uid(), name, regions: [...modal.regions].sort(), marks: kept };
        update(d => ({ ...d, species: old ? d.species.map(x => x.id === old.id ? item : x) : [...d.species, item] }));
        select(item.id);
        setModal(null);
    }
    async function exportSave() {
        setBusy(true);
        try {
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
        }
    }
    async function importSave() {
        try {
            const incoming = validate(JSON.parse(await navigator.clipboard.readText()));
            setModal({ kind: 'import', incoming });
        }
        catch (e) {
            setNotice(`Import failed: ${e.message}.`);
        }
    }
    async function fullscreen() {
        if (focus) {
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
        }
    }
    const families = data.colorFamilies;
    const complete = c => !!s && s.regions.every(r => marks.has(`${r}:${c.id}`));
    const ordered = sort === "family" ? families.flatMap(f => f.colors.map(id => colors.find(c => c.id === id))) : colors;
    const visible = ordered.filter(c => (!completeOnly || complete(c)) && (!family || families.find(f => f.id === family)?.colors.includes(c.id)));
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const minRow = touch ? 34 : 20;
    const width = 40 + (s?.regions.length || 6) * (touch ? 38 : 25);
    const maxBlocks = Math.max(1, Math.floor(size.w / width));
    const desired = Math.ceil(Math.max(1, visible.length) / Math.max(1, Math.floor((size.h - 24) / minRow)));
    const blocks = Math.min(maxBlocks, desired);
    const rows = Math.max(1, Math.ceil(visible.length / blocks));
    const height = Math.max(minRow, Math.min(touch ? 44 : 30, Math.floor((size.h - 24) / rows)));
    const changes = modal?.kind === 'import' ? diff(data, modal.incoming) : [];
    return <div className="ct">
            <header className="ct-header">
                <strong>Color Tracker</strong>
                <span className="ct-spacer"/>
                <span>v{data.version}</span>
                <button onClick={() => setFamilyManager(true)}>Manage families</button>
                <button disabled={busy} onClick={importSave}>Import</button>
                <button disabled={busy} onClick={exportSave}>Export</button>
            </header>

 
            <div className="ct-body">
                <aside className={collapsed ? 'ct-side ct-collapsed' : 'ct-side'}>
                    <button onClick={() => collapse(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
                        {collapsed ? '»' : '«'}
                    </button>
                    {!collapsed && <>
                        <h3>SPECIES</h3>
                        <input placeholder="Search species…" value={query} onChange={e => setQuery(e.target.value)}/>
                        <div className="ct-list">
                            {data.species.filter(x => x.name.toLowerCase().includes(query.toLowerCase())).map(x => <button key={x.id} className={s?.id === x.id ? 'ct-active' : ''} onClick={() => select(x.id)}>
                                {x.name}
                            </button>)}
                        </div>
                        <button onClick={() => edit()}>+ Add species</button>
                        <h3>DATA</h3>
                        <small>{data.species.length} species · v{data.version}</small>
                        <small>
                            {data.updatedAt ? new Date(data.updatedAt).toLocaleString('en-GB') : 'No changes yet'}
                        </small>
                    </>}
                </aside>

 
                <main ref={area} className={`ct-main ${focus ? 'ct-focus' : ''}`}>
                    {s ? <>
                        <div className="ct-toolbar">
                            <select aria-label="Species" value={s.id} onChange={e => select(e.target.value)}>
                                {data.species.map(x => <option key={x.id} value={x.id}>
                                    {x.name}
                                </option>)}
                            </select>
                            <small>{marks.size} / {colors.length * s.regions.length} collected</small>
                            <small>{colors.filter(complete).length} / {colors.length} complete</small>
                            <select aria-label="Sort colors" value={sort} onChange={e => setSort(e.target.value)}>
                                <option value="id">By ID</option>
                                <option value="family">By family</option>
                            </select>
                            <select aria-label="Filter family" value={family} onChange={e => setFamily(e.target.value)}>
                                <option value="">All families</option>
                                {families.map(f => <option key={f.id} value={f.id}>
                                    {f.name}
                                </option>)}
                            </select>
                            <label><input type="checkbox" checked={completeOnly} onChange={e => setCompleteOnly(e.target.checked)}/> Complete only</label>
                            <label><input type="checkbox" checked={checks} onChange={e => setChecks(e.target.checked)}/> Show checkmarks</label>
                            <button ref={quickButton} disabled={busy} onClick={openQuickAdd}>
                                + Quick Add
                            </button>
                            <span className="ct-spacer"/>
                            <button className={mode === 'matrix' ? 'ct-active' : ''} onClick={() => setMode('matrix')}>Matrix</button>
                            <button className={mode === 'region' ? 'ct-active' : ''} onClick={() => setMode('region')}>By region</button>
                            {!focus && <button onClick={() => edit(s)}>Edit species</button>}
                            <button onClick={fullscreen} aria-label={focus ? 'Exit fullscreen' : 'Fullscreen'}>
                                {focus ? 'Exit fullscreen' : 'Fullscreen'}
                            </button>
                        </div>
                        {mode === 'region' && <div className="ct-regions">
                            {s.regions.map(r => <button key={r} className={r === active ? 'ct-active' : ''} onClick={() => setRegion(r)}>R{r}</button>)}
                        </div>}
                        <div className="ct-grid" ref={grid}>
                            {!visible.length && <p>No matching colors.</p>}
                            {mode === 'matrix' ? <div className="ct-blocks" style={{ gridTemplateColumns: `repeat(${blocks}, minmax(0,1fr))`, '--ct-row': `${height}px` }}>
                                {Array.from({ length: blocks }, (_, i) => <div key={i} className="ct-block" onPointerOver={e => {
                        if (e.pointerType === 'touch')
                            return;
                        const cell = e.target.closest('.ct-cell');
                        const block = e.currentTarget;
                        block.querySelectorAll('.ct-crosshair').forEach(el => el.classList.remove('ct-crosshair'));
                        if (!cell)
                            return;
                        block.querySelectorAll(`[data-color="${cell.dataset.color}"], [data-region="${cell.dataset.region}"]`).forEach(el => el.classList.add('ct-crosshair'));
                    }} onPointerLeave={e => e.currentTarget.querySelectorAll('.ct-crosshair').forEach(el => el.classList.remove('ct-crosshair'))} style={{ gridTemplateColumns: `40px repeat(${s.regions.length},minmax(0,1fr))` }}>
                                    <span className="ct-th">#</span>
                                    {s.regions.map(r => <span key={r} className="ct-th" data-region={r}>R{r}</span>)}
                                    {visible.slice(i * rows, (i + 1) * rows).map(c => <React.Fragment key={c.id}>
                                        <span className="ct-id" data-color={c.id} title={`${c.id} — ${c.name} (${c.hex})`} style={{ background: c.hex, color: ink(c.hex) }}>
                                            {c.id}
                                        </span>
                                        {s.regions.map(r => <button key={r} disabled={busy} data-color={c.id} data-region={r} title={`[${r}:${c.id}]`} className={`ct-cell ${marks.has(`${r}:${c.id}`) ? 'ct-mark' : ''}`} style={marks.has(`${r}:${c.id}`) ? { background: c.hex, color: ink(c.hex), borderColor: "#888" } : undefined} aria-label={`${c.name}, region ${r}`} aria-pressed={marks.has(`${r}:${c.id}`)} onClick={() => toggle(r, c.id)}>
                                            <span>
                                                {checks && marks.has(`${r}:${c.id}`) ? '✓' : ''}
                                            </span>
                                        </button>)}
                                    </React.Fragment>)}
                                </div>)}
                            </div> : <div className="ct-palette">
                                {visible.map(c => <button key={c.id} disabled={busy} title={`[${active}:${c.id}] — ${c.name}`} aria-label={`${c.name}, region ${active}`} aria-pressed={marks.has(`${active}:${c.id}`)} style={{ background: marks.has(`${active}:${c.id}`) ? c.hex : undefined, color: marks.has(`${active}:${c.id}`) ? ink(c.hex) : undefined, borderColor: c.hex }} onClick={() => toggle(active, c.id)}>
                                    {c.id}
                                    {checks && marks.has(`${active}:${c.id}`) && <b> ✓</b>}
                                </button>)}
                            </div>}
                        </div>
                    </> : <div className="ct-empty">
                        <h2>No species yet</h2>
                        <button onClick={() => edit()}>+ Add species</button>
                    </div>}
                    {quickOpen && s && (
                        <div className="ct-overlay" onMouseDown={closeQuickAdd}>
                            <section
                                role="dialog"
                                aria-modal="true"
                                aria-labelledby="ct-quick-title"
                                className="ct-dialog ct-quick-dialog"
                                onMouseDown={event => event.stopPropagation()}
                                onKeyDown={event => {
                                    if (event.key === 'Escape') {
                                        event.stopPropagation();
                                        closeQuickAdd();
                                    }
                                }}
                            >
                                <h2 id="ct-quick-title">Quick Add</h2>
                                <p>{s.name} · {s.regions.map(r => `R${r}`).join(' · ')}</p>
                                <form onSubmit={addQuickColor}>
                                    <label>
                                        Color ID + region
                                        <input
                                            ref={quickInput}
                                            autoFocus
                                            autoComplete="off"
                                            placeholder="79 2"
                                            value={quickValue}
                                            onChange={event => setQuickValue(event.target.value)}
                                        />
                                    </label>
                                    <small>Press Enter to add. Example: 79 2 → [2:79].</small>
                                    <div className="ct-quick-feedback" role="status" aria-live="polite">
                                        {quickFeedback && (
                                            <div className={`ct-quick-result ct-quick-${quickFeedback.type}`}>
                                                {quickFeedback.color && (
                                                    <span className="ct-quick-swatch" style={{ background: quickFeedback.color.hex }} />
                                                )}
                                                <span>{quickFeedback.message}</span>
                                            </div>
                                        )}
                                    </div>
                                    <footer>
                                        <button type="button" onClick={closeQuickAdd}>Close</button>
                                        <button type="submit" className="ct-primary" disabled={busy}>Add</button>
                                    </footer>
                                </form>
                            </section>
                        </div>
                    )}
                    {familyManager && <FamilyManager families={families} onChange={value => { update(d => ({ ...d, colorFamilies: value })); setFamily(""); }} onClose={() => setFamilyManager(false)}/>}
                </main>
            </div>

 
            {notice && <div role="status" className="ct-notice" onClick={() => setNotice('')}>
                {notice}
 
                <button aria-label="Dismiss">×</button>
            </div>}

 
            {modal && <div className="ct-overlay" onMouseDown={() => setModal(null)}>
                <section role="dialog" aria-modal="true" className="ct-dialog" onMouseDown={e => e.stopPropagation()}>
                    {modal.kind === 'edit' ? <>
                        <h2>
                            {modal.id ? 'Edit species' : 'New species'}
                        </h2>
                        <label>Species name<input autoFocus value={modal.name} onChange={e => setModal({ ...modal, name: e.target.value })}/></label>
                        <p>Available regions</p>
                        <div className="ct-regions">
                            {[0, 1, 2, 3, 4, 5].map(r => <button key={r} aria-pressed={modal.regions.includes(r)} className={modal.regions.includes(r) ? 'ct-active' : ''} onClick={() => setModal({ ...modal, confirmLoss: false, regions: modal.regions.includes(r) ? modal.regions.filter(x => x !== r) : [...modal.regions, r] })}>R{r}</button>)}
                        </div>
                        {modal.confirmLoss && <p className="ct-minus">Disabled regions will lose their collected colors. Save again to confirm.</p>}
                        <footer>
                            {modal.id && <button onClick={() => setModal({ kind: 'delete', id: modal.id, name: modal.name })}>Delete</button>}
                            <span className="ct-spacer"/>
                            <button onClick={() => setModal(null)}>Cancel</button>
                            <button className="ct-primary" onClick={saveSpecies}>Save species</button>
                        </footer>
                    </> : modal.kind === 'delete' ? <>
                        <h2>Delete {modal.name}?</h2>
                        <p>All collected colors for this species will be removed.</p>
                        <footer>
                            <button onClick={() => setModal(null)}>Cancel</button>
                            <button className="ct-primary" onClick={() => { update(d => ({ ...d, species: d.species.filter(x => x.id !== modal.id) })); setModal(null); }}>Delete species</button>
                        </footer>
                    </> : <>
                        <h2>Import data — Review changes</h2>
                        <p>Current: v{data.version} → Incoming: v{modal.incoming.version}</p>
                        {modal.incoming.version < data.version && <p className="ct-minus">Warning: incoming version is older.</p>}
                        <p>
                            {['Added', 'Removed', 'Changed'].map(t => `${changes.filter(x => x.type === t).length} ${t.toLowerCase()}`).join(' · ')}
                        </p>
                        <div className="ct-diff">
                            {changes.length ? changes.map((x, i) => <div key={i}>
                                <b className={x.type === 'Removed' ? 'ct-minus' : 'ct-plus'}>
                                    {x.type}
                                </b>
                                <span>
                                    {x.species}
                                </span>
                                <span>
                                    {x.detail}
                                </span>
                            </div>) : 'No content changes.'}
                        </div>
                        <p>This replaces the entire local save.</p>
                        <footer>
                            <button onClick={() => setModal(null)}>Cancel</button>
                            <button className="ct-primary" onClick={() => { dirty.current = true; setData(modal.incoming); select(modal.incoming.species[0]?.id); setModal(null); }}>Confirm import</button>
                        </footer>
                    </>}
                </section>
            </div>}

        </div>;
}
