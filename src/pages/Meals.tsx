import {useMemo,useState} from 'react';
import {CalendarDays,CheckCircle2,Circle,Info,LoaderCircle,ChevronLeft,ChevronRight,CalendarCheck2,ShoppingBasket,CreditCard} from 'lucide-react';
import type {MealEntry,Resident} from '../types';
type Props={meals:MealEntry[];residents:Resident[];onSave:(meal:{residentId:string;date:string;breakfast:boolean;lunch:boolean;dinner:boolean})=>Promise<void>;onNavigate:(page:'Bazar Expenses'|'Meal Advances')=>void};
const localDate=(date=new Date())=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const shiftDate=(value:string,days:number)=>{const d=new Date(`${value}T12:00:00`);d.setDate(d.getDate()+days);return localDate(d)};
const prettyDate=(value:string)=>new Date(`${value}T12:00:00`).toLocaleDateString('en-GB',{weekday:'short',day:'2-digit',month:'long',year:'numeric'});
export default function Meals({meals,residents,onSave,onNavigate}:Props){
 const [selectedDate,setSelectedDate]=useState(localDate());
 const [busy,setBusy]=useState<string|null>(null);const [error,setError]=useState('');
 const selectedMeals=useMemo(()=>meals.filter(m=>m.date===selectedDate),[meals,selectedDate]);
 const rows=residents.map(r=>selectedMeals.find(m=>m.residentId===r.id)||{id:`new-${r.id}`,resident:r.name,residentId:r.id,date:selectedDate,breakfast:false,lunch:false,dinner:false});
 const total=selectedMeals.reduce((s,m)=>s+Number(m.breakfast)+Number(m.lunch)+Number(m.dinner),0),today=localDate();
 const toggle=async(m:MealEntry,key:'breakfast'|'lunch'|'dinner')=>{if(!m.residentId)return;setBusy(`${m.residentId}-${key}`);setError('');try{await onSave({residentId:m.residentId,date:selectedDate,breakfast:key==='breakfast'?!m.breakfast:m.breakfast,lunch:key==='lunch'?!m.lunch:m.lunch,dinner:key==='dinner'?!m.dinner:m.dinner})}catch(e){setError(e instanceof Error?e.message:'Could not save meal entry.')}finally{setBusy(null)}};
 return <div className="page-content">
  <div className="page-title-row meal-page-heading"><div><div className="eyebrow-label">HOSTEL OPERATIONS</div><h2>Meal management</h2><p className="muted">Track daily attendance and keep every meal record organised.</p></div>
   <div className="meal-date-control"><button type="button" className="date-nav-button" aria-label="Previous day" onClick={()=>setSelectedDate(v=>shiftDate(v,-1))}><ChevronLeft size={18}/></button>
    <label className="meal-date-input"><CalendarDays size={17}/><span>{prettyDate(selectedDate)}</span><input aria-label="Choose meal date" type="date" value={selectedDate} max={today} onChange={e=>e.target.value&&setSelectedDate(e.target.value)}/></label>
    <button type="button" className="date-nav-button" aria-label="Next day" disabled={selectedDate>=today} onClick={()=>setSelectedDate(v=>shiftDate(v,1))}><ChevronRight size={18}/></button><button type="button" className="today-button" onClick={()=>setSelectedDate(today)}><CalendarCheck2 size={15}/> Today</button>
   </div>
  </div>
  <div className="meal-quick-actions"><button type="button" className="outline-button" onClick={()=>onNavigate('Bazar Expenses')}><ShoppingBasket size={16}/> Bazar expenses</button><button type="button" className="outline-button" onClick={()=>onNavigate('Meal Advances')}><CreditCard size={16}/> Advance payments</button></div>
  <div className="meal-stats"><div className="panel mini-summary"><span>Registered residents</span><strong>{residents.length}</strong><small>Active hostel list</small></div><div className="panel mini-summary"><span>Meals served</span><strong>{total}</strong><small>{selectedMeals.length} resident records</small></div><div className="panel mini-summary"><span>Average per resident</span><strong>{(total/(residents.length||1)).toFixed(1)}</strong><small>Out of 3 meals</small></div></div>
  {error&&<div className="auth-message error">{error}</div>}
  <div className="panel table-panel meal-register-panel"><div className="table-toolbar"><div className="table-count"><strong>Daily meal register</strong><span>{prettyDate(selectedDate)} · {selectedMeals.length} saved</span></div><span className="status-pill active">Live register</span></div>
   <div className="table-scroll"><table><thead><tr><th>RESIDENT</th><th>BREAKFAST</th><th>LUNCH</th><th>DINNER</th><th>DAILY TOTAL</th></tr></thead><tbody>{rows.map(m=><tr key={m.residentId}><td><div className="resident-cell"><div className="resident-avatar">{m.resident.split(' ').map(x=>x[0]).slice(0,2).join('')}</div><strong>{m.resident}</strong></div></td>
    {(['breakfast','lunch','dinner'] as const).map(key=><td key={key}><button type="button" className={m[key]?'meal-yes meal-toggle':'meal-no meal-toggle'} disabled={busy!==null||selectedDate>today} onClick={()=>void toggle(m,key)}>{busy===`${m.residentId}-${key}`?<LoaderCircle size={15} className="spin"/>:m[key]?<><CheckCircle2 size={15}/> Served</>:<><Circle size={15}/> Not served</>}</button></td>)}
    <td><span className="meal-total-pill">{Number(m.breakfast)+Number(m.lunch)+Number(m.dinner)} <small>/ 3</small></span></td></tr>)}</tbody></table>{rows.length===0&&<div className="empty-state">Add residents before recording meals.</div>}</div>
   {selectedDate>today&&<div className="info-banner"><Info size={16}/><span>Future dates are view-only. Meal attendance can be recorded up to today.</span></div>}
   <div className="meal-register-footer"><span>Changes save automatically to your hostel database.</span><span>{rows.filter(r=>r.breakfast||r.lunch||r.dinner).length} residents have at least one meal</span></div>
  </div>
 </div>
}