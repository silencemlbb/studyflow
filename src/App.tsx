import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import Dashboard from './Dashboard'
import './App.css'
export default function App() {
 const [session,setSession]=useState<Session|null>(null)
 const [loading,setLoading]=useState(true)
 const [lang,setLang]=useState<'ru'|'kk'>(()=>localStorage.getItem('sf-auth-lang')==='kk'?'kk':'ru')
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[register,setRegister]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
 const kk=lang==='kk'; const tr=(ru:string,kz:string)=>kk?kz:ru
 useEffect(()=>{document.documentElement.lang=lang; document.documentElement.setAttribute('translate','no');localStorage.setItem('sf-auth-lang',lang)},[lang])
 useEffect(()=>{if(!supabase){setLoading(false);return} const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>{setSession(s);setLoading(false)});return ()=>subscription.unsubscribe()},[])
 if(!supabase)return <div className="auth-box">Настройте .env.local (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) и перезапустите Vite.</div>
 if(loading)return <div className="auth-box">{tr('Загрузка…','Жүктелуде…')}</div>
 if(session)return <Dashboard key={session.user.id} userId={session.user.id} initialLang={lang} onLogout={async()=>{const {error}=await supabase!.auth.signOut();if(error)alert(error.message)}}/>
 return <main className="auth-shell" translate="no"><section className="panel auth-box"><select value={lang} onChange={e=>setLang(e.target.value as 'ru'|'kk')}><option value="ru">Русский</option><option value="kk">Қазақша</option></select><h1>StudyFlow</h1><h2>{register?tr('Регистрация','Тіркелу'):tr('Вход','Кіру')}</h2><form onSubmit={async e=>{e.preventDefault();setBusy(true);setMessage('');try{const result=register?await supabase!.auth.signUp({email,password,options:{emailRedirectTo:window.location.origin}}):await supabase!.auth.signInWithPassword({email,password});if(result.error)setMessage(result.error.message);else if(register&&!result.data.session)setMessage(tr('Подтвердите адрес по письму.','Электрондық пошта арқылы растаңыз.'));}catch{setMessage(tr('Ошибка сети','Желі қатесі'))}finally{setBusy(false)}}}><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>{tr('Пароль','Құпиясөз')}<input type="password" required minLength={8} value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary-button" disabled={busy}>{register?tr('Зарегистрироваться','Тіркелу'):tr('Войти','Кіру')}</button></form><button className="primary-button" onClick={()=>{setRegister(!register);setMessage('')}}>{register?tr('Уже есть аккаунт','Аккаунтым бар'):tr('Создать аккаунт','Аккаунт ашу')}</button><p role="status">{message}</p></section></main>
}
