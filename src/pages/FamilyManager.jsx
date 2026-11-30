import {useState} from 'react';
import colors from '../data/arkColors.json';
import {defaultFamilies} from './colorFamilies';
export default function FamilyManager({families,onChange,onClose}) {
  const [selected,setSelected]=useState([]), [target,setTarget]=useState(''), [name,setName]=useState('');
  function move(id,items=selected) {
    if(!families.some(f=>f.id===id))return;
    onChange(families.map(f=>({...f,colors:[...f.colors.filter(c=>!items.includes(c)),...(f.id===id?items:[])]})));setSelected([]);
  }
  function remove(id) {
    if(!confirm('Delete this family? Its colors will become uncategorized.'))return;
    const removed=families.find(f=>f.id===id); const next=families.filter(f=>f.id!==id);
    let dest=next.find(f=>f.name==='Uncategorized');
    if(!dest){dest={id:crypto.randomUUID(),name:'Uncategorized',colors:[]};next.push(dest);}
    onChange(next.map(f=>f.id===dest.id?{...f,colors:[...f.colors,...removed.colors]}:f));
  }
  return <div className="ct-overlay" onMouseDown={onClose}><section className="ct-dialog ct-family-dialog" role="dialog" aria-modal="true" onMouseDown={e=>e.stopPropagation()}>
    <h2>Color Families Manager</h2><div className="ct-toolbar"><input placeholder="New family name" value={name} onChange={e=>setName(e.target.value)}/><button disabled={!name.trim()} onClick={()=>{onChange([...families,{id:crypto.randomUUID(),name:name.trim(),colors:[]}]);setName('');}}>Create family</button><button onClick={()=>{if(confirm('Restore default families?')){onChange(defaultFamilies());setSelected([]);}}}>Reset defaults</button><button onClick={onClose}>Done</button></div>
    <div className="ct-toolbar"><span>{selected.length} selected</span><select value={target} onChange={e=>setTarget(e.target.value)}><option value="">Move to family…</option>{families.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select><button disabled={!selected.length||!families.some(f=>f.id===target)} onClick={()=>move(target)}>Move</button><button onClick={()=>setSelected([])}>Clear selection</button></div>
    {families.map((f,i)=><div className="ct-family" key={f.id} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const id=Number(e.dataTransfer.getData('text/plain'));if(colors.some(c=>c.id===id))move(f.id,[id]);}}><div className="ct-toolbar"><input aria-label="Family name" value={f.name} onChange={e=>onChange(families.map(x=>x.id===f.id?{...x,name:e.target.value}:x))}/><span>{f.colors.length}</span>{[-1,1].map(d=><button key={d} disabled={i+d<0||i+d>=families.length} onClick={()=>{const next=[...families];[next[i],next[i+d]]=[next[i+d],next[i]];onChange(next);}}>{d<0?'↑':'↓'}</button>)}<button onClick={()=>remove(f.id)}>Delete</button></div><div className="ct-family-swatches">{f.colors.map(id=>{const c=colors.find(c=>c.id===id);return <button key={id} draggable onDragStart={e=>e.dataTransfer.setData('text/plain',String(id))} title={c.name} aria-label={c.name} aria-pressed={selected.includes(id)} style={{background:c.hex,color:'#fff',textShadow:'0 0 3px #000, 0 0 3px #000'}} onClick={()=>setSelected(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id])}>{id}{selected.includes(id)?' ✓':''}</button>;})}</div></div>)}
  </section></div>;
}
