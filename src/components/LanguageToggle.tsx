import {Globe2} from 'lucide-react';
import {useLanguage} from '../i18n/LanguageProvider';
export default function LanguageToggle(){const {language,setLanguage}=useLanguage();return <label className="language-toggle" title="Application language"><Globe2 size={15}/><select aria-label="Application language" value={language} onChange={e=>setLanguage(e.target.value as 'en'|'bn')}><option value="en">English</option><option value="bn">বাংলা</option></select></label>}
