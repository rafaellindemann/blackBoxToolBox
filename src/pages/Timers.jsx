import { useEffect, useRef, useState } from 'react';
import './Timers.css';
const KEY = 'bbtb_timers_v2';
const blank = { name: '', days: '', hours: '', minutes: '', seconds: '', sound: true };
const remaining = (t, now) => t.end ? Math.max(0, Math.ceil((t.end - now) / 1000)) : t.left;
function format(s) {
  const days = Math.floor(s / 86400);
  return `${days ? days + 'd ' : ''}${[Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':')}`;
}
export default function Timers() {
  const [timers, setTimers] = useState(() => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } });
  const [form, setForm] = useState(blank);
  const [edit, setEdit] = useState(null);
  const [now, setNow] = useState(Date.now());
  const audio = useRef(null);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, []);
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(timers)); }, [timers]);
  useEffect(() => {
    const expired = timers.filter(t => t.end && t.end <= now);
    if (!expired.length) return;
    if (expired.some(t => t.sound)) {
      try { const ctx = audio.current; if (ctx) { const osc = ctx.createOscillator(); const gain = ctx.createGain(); osc.connect(gain); gain.connect(ctx.destination); gain.gain.value = .15; osc.frequency.value = 880; osc.start(); osc.stop(ctx.currentTime + .7); } } catch { /* visual alert remains */ }
    }
    setTimers(prev => prev.map(t => t.end && t.end <= now ? {...t, end: null, left: 0} : t));
  }, [now, timers]);
  function submit(e) {
    e.preventDefault();
    const total = Number(form.days)*86400 + Number(form.hours)*3600 + Number(form.minutes)*60 + Number(form.seconds);
    if (!Number.isSafeInteger(total) || total <= 0) return;
    if (form.sound) { try { audio.current ||= new AudioContext(); audio.current.resume().catch(() => {}); } catch {} }
    const t = { id: edit || crypto.randomUUID(), name: form.name.trim() || 'Timer', total, left: total, end: Date.now()+total*1000, sound: form.sound };
    setTimers(prev => edit ? prev.map(x => x.id === edit ? t : x) : [...prev,t]); setForm(blank); setEdit(null);
  }
  function change(id, fn) { setTimers(prev => prev.map(t => t.id === id ? fn(t) : t)); }
  return <main className="bbtb-timers"><h1>Timers</h1><form onSubmit={submit} className="bbtb-timer-form">
    <label>Name<input value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="Boss, imprint, breeding…" /></label>
    {['days','hours','minutes','seconds'].map(k => <label key={k}>{k}<input type="number" min="0" step="1" value={form[k]} placeholder="0" onChange={e => setForm({...form,[k]:e.target.value})}/></label>)}
    <label className="bbtb-sound"><input type="checkbox" checked={form.sound} onChange={e => setForm({...form,sound:e.target.checked})}/> Sound</label>
    <button type="submit">{edit ? 'Save & restart' : 'Add timer'}</button>{edit && <button type="button" onClick={() => {setEdit(null);setForm(blank);}}>Cancel</button>}
  </form><div className="bbtb-timer-grid">{[...timers].sort((a,b)=>remaining(a,now)-remaining(b,now)).map(t => { const left = remaining(t,now); return <article key={t.id} className={`bbtb-timer ${left === 0 ? 'expired' : ''}`}><h2>{t.name}</h2><strong>{format(left)}</strong><small>{left === 0 ? 'Time is up!' : t.end ? 'Running' : 'Paused'}</small><progress max={t.total} value={left}/><div className="bbtb-timer-actions"><button disabled={!left} onClick={() => change(t.id,x => x.end ? {...x,left:remaining(x,Date.now()),end:null} : {...x,end:Date.now()+x.left*1000})}>{t.end ? 'Pause' : 'Resume'}</button><button onClick={() => change(t.id,x=>({...x,left:x.total,end:Date.now()+x.total*1000}))}>Restart</button><button onClick={() => {setEdit(t.id);setForm({name:t.name,days:Math.floor(t.total/86400),hours:Math.floor(t.total/3600)%24,minutes:Math.floor(t.total/60)%60,seconds:t.total%60,sound:t.sound});}}>Edit</button><button className="danger" onClick={() => {setTimers(prev=>prev.filter(x=>x.id!==t.id));if(edit===t.id){setEdit(null);setForm(blank);}}}>Delete</button></div></article>; })}</div></main>;
}
