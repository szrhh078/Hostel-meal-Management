import { LayoutDashboard, Users, BedDouble, Utensils, Wallet, Package, Settings, LogOut, Building2, X, UserRound, Boxes, Sparkles, ShoppingBasket, CreditCard } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageProvider';
import type { LucideIcon } from 'lucide-react';

export type Page = 'Overview'|'Residents'|'Rooms'|'Meals'|'Bazar Expenses'|'Meal Advances'|'Finance'|'Inventory'|'Settings'|'Profile'|'Operations'|'Smart Tools';
const links:{label:Page;icon:LucideIcon;group:string}[]=[
 {label:'Overview',icon:LayoutDashboard,group:'WORKSPACE'},
 {label:'Residents',icon:Users,group:'MANAGEMENT'},
 {label:'Rooms',icon:BedDouble,group:'MANAGEMENT'},
 {label:'Meals',icon:Utensils,group:'MANAGEMENT'},
 {label:'Bazar Expenses',icon:ShoppingBasket,group:'MANAGEMENT'},
 {label:'Meal Advances',icon:CreditCard,group:'MANAGEMENT'},
 {label:'Finance',icon:Wallet,group:'MANAGEMENT'},
 {label:'Inventory',icon:Package,group:'MANAGEMENT'},
 {label:'Operations',icon:Boxes,group:'MANAGEMENT'},
 {label:'Smart Tools',icon:Sparkles,group:'MANAGEMENT'},
 {label:'Settings',icon:Settings,group:'SYSTEM'},
 {label:'Profile',icon:UserRound,group:'SYSTEM'}
];
type WorkspaceOption={hostelId:string;hostelName:string;role:string};
type Props={active:Page;onChange:(page:Page)=>void;mobileOpen:boolean;onClose:()=>void;userName:string;userEmail:string;initials:string;onSignOut:()=>Promise<void>;hostelName:string;role:string;workspaces:WorkspaceOption[];activeHostelId:string;onWorkspaceChange:(hostelId:string)=>void};

export default function Sidebar({active,onChange,mobileOpen,onClose,userName,userEmail,initials,onSignOut,hostelName,role,workspaces,activeHostelId,onWorkspaceChange}:Props){
 const {t}=useLanguage();
 const isResident=role==='resident';
 const go=(page:Page)=>{onChange(page);onClose();};
 return <>
  {mobileOpen&&<button className="mobile-scrim" aria-label="Close menu" onClick={onClose}/>}
  <aside className={`sidebar ${mobileOpen?'sidebar-open':''}`}>
   <div className="brand"><div className="brand-mark"><Building2 size={21}/></div><div><strong>HMS<span>Pro</span></strong><small>HOSTEL MANAGEMENT</small></div><button className="icon-button mobile-close" onClick={onClose}><X size={18}/></button></div>
   <div className="hostel-switch"><div className="hostel-avatar">{hostelName.slice(0,2).toUpperCase()}</div><div><strong>{hostelName}</strong><small>Active workspace</small></div></div>
   {workspaces.length>1&&<div className="workspace-switcher"><select aria-label="Switch hostel workspace" value={activeHostelId} onChange={e=>onWorkspaceChange(e.target.value)}>{workspaces.map(w=><option key={w.hostelId} value={w.hostelId}>{w.hostelName}</option>)}</select></div>}
   {['WORKSPACE','MANAGEMENT','SYSTEM'].map(group=><div className="nav-group" key={group}>
    <p>{t(group==='WORKSPACE'?'common.workspace':group==='MANAGEMENT'?'common.management':'common.system')}</p>
    {links.filter(l=>l.group===group&&(!isResident || ['Overview','Meals','Bazar Expenses','Meal Advances','Operations','Smart Tools','Profile'].includes(l.label))).map(({label,icon:Icon})=>
      <button key={label} className={`nav-link ${active===label?'active':''}`} onClick={()=>go(label)}><Icon size={18}/><span>{t(`nav.${label==='Smart Tools'?'smart':label==='Bazar Expenses'?'bazarExpenses':label==='Meal Advances'?'mealAdvances':label.toLowerCase()}`)}</span>{label==='Inventory'&&<em className="nav-soon">NEW</em>}</button>
    )}
   </div>)}
   <div className="sidebar-bottom"><div className="help-card"><div className="help-icon">✦</div><strong>Need a hand?</strong><p>Manage your hostel with less manual work.</p><button onClick={()=>go('Settings')}>Workspace settings ↗</button></div><button className="nav-link logout" onClick={()=>{void onSignOut().catch(e=>alert(e.message));}}><LogOut size={18}/><span>Sign out</span></button><button className="profile-row profile-button" onClick={()=>go('Profile')}><div className="avatar">{initials}</div><div className="profile-details"><strong>{userName}</strong><small title={userEmail}>{userEmail}</small></div></button></div>
  </aside>
 </>;
}
