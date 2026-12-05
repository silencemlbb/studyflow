import { useState, useEffect } from 'react'
import { LayoutDashboard, CalendarDays, ClipboardList, BookOpen, ChartNoAxesColumn, Settings, GraduationCap, Menu } from 'lucide-react'
import './App.css'
import Submissions from './Submissions'
import { supabase } from './supabase'
type Task = {id:number; title:string; subject:string; date:string; done:boolean}
const dict = {
 ru:{nav:['Главная','Расписание','Задания','Курсы','Успеваемость','Настройки'], welcome:'Добро пожаловать', subtitle:'Планируй обучение и следи за результатами.', stats:['Курсы','Невыполненные задания','Выполнено','Средний балл'], upcoming:'Ближайшие задания', schedule:'Расписание', days:['Понедельник','Вторник','Среда','Четверг','Пятница'], subjects:['Базы данных','Программирование','Английский язык'], add:'Добавить', title:'Название задания', subject:'Предмет', date:'Срок', remove:'Удалить', done:'Выполнено', empty:'Нет заданий', name:'Имя пользователя', language:'Язык интерфейса', demo:'Демонстрационные учебные данные', progress:'Прогресс', student:'Студент', grades:'Оценки', all:'Все задания', noLessons:'Нет занятий'},
 kk:{nav:['Басты бет','Сабақ кестесі','Тапсырмалар','Курстар','Үлгерім','Баптаулар'], welcome:'Қош келдіңіз', subtitle:'Оқуыңызды жоспарлап, нәтижелеріңізді бақылаңыз.', stats:['Курстар','Орындалмаған тапсырмалар','Орындалды','Орташа балл'], upcoming:'Алдағы тапсырмалар', schedule:'Сабақ кестесі', days:['Дүйсенбі','Сейсенбі','Сәрсенбі','Бейсенбі','Жұма'], subjects:['Деректер қоры','Бағдарламалау','Ағылшын тілі'], add:'Қосу', title:'Тапсырма атауы', subject:'Пән', date:'Мерзімі', remove:'Жою', done:'Орындалды', empty:'Тапсырмалар жоқ', name:'Пайдаланушы аты', language:'Интерфейс тілі', demo:'Үлгілік оқу деректері', progress:'Оқу барысы', student:'Студент', grades:'Бағалар', all:'Барлық тапсырмалар', noLessons:'Сабақ жоқ'}
}
const icons=[LayoutDashboard,CalendarDays,ClipboardList,BookOpen,ChartNoAxesColumn,Settings]
const grades=[[85,90,95],[80,88,92],[75,85,90]]
const timetable=[[0,1,2],[1,0],[2,1],[0,2],[1,2]]
function Dashboard({userId,initialLang,onLogout}:{userId:string;initialLang:'ru'|'kk';onLogout:()=>Promise<void>}){
 const [lang,setLang]=useState<'ru'|'kk'>(initialLang)
 const [name,setName]=useState('')
 const [tasks,setTasks]=useState<Task[]>([])
 const [page,setPage]=useState(0), [day,setDay]=useState(0), [open,setOpen]=useState(false)
 const [title,setTitle]=useState(''),[subject,setSubject]=useState('0'),[date,setDate]=useState('')
 const t=dict[lang]; const completed=tasks.filter(x=>x.done).length
 const [average,setAverage]=useState<number|null>(null)
 useEffect(()=>{let active=true;void supabase!.from('submissions').select('grade').eq('student_id',userId).not('grade','is',null).then(({data,error})=>{if(active&&!error&&data?.length)setAverage(Math.round(data.reduce((sum,x)=>sum+Number(x.grade),0)/data.length))});return()=>{active=false}},[userId,page])
 useEffect(()=>{localStorage.setItem('sf-lang',JSON.stringify(lang));document.documentElement.lang=lang;document.documentElement.setAttribute('translate','no')},[lang])
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[role,setRole]=useState('student'),[saving,setSaving]=useState(false)
 const [published,setPublished]=useState<{id:string;title:string;subject:string;due_date:string;teacher_id:string}[]>([])
 const [editing,setEditing]=useState<string|null>(null),[working,setWorking]=useState(false)
 const [announcement,setAnnouncement]=useState(''),[due,setDue]=useState('')
 const tr=(ru:string,kk:string)=>lang==='kk'?kk:ru
 useEffect(()=>{let active=true; async function fetchData(){const [p,a]=await Promise.all([supabase!.from('profiles').select('display_name,role,tasks').eq('id',userId).single(),supabase!.from('class_tasks').select('id,title,subject,due_date,teacher_id').order('due_date')]);if(!active)return;if(p.error||a.error){setError(p.error?.message||a.error?.message||'Error');return}setName(p.data.display_name);setRole(p.data.role);setTasks(Array.isArray(p.data.tasks)?p.data.tasks:[]);setPublished(a.data);setReady(true)}void fetchData();return()=>{active=false}},[userId])
 async function save(){setSaving(true);const {error}=await supabase!.from('profiles').update({display_name:name,tasks}).eq('id',userId);setError(error?.message||tr('Сохранено в облаке','Бұлтта сақталды'));setSaving(false)}
 async function publish(){if(!announcement.trim()||!due)return;const {data,error}=await supabase!.from('class_tasks').insert({title:announcement.trim(),subject:'StudyFlow',due_date:due,teacher_id:userId}).select('id,title,subject,due_date,teacher_id').single();if(error){setError(error.message);return}setPublished(old=>[...old,data]);setAnnouncement('');setDue('')}

 const roleLabel=role==='teacher'?tr('Преподаватель','Оқытушы'):role==='admin'?tr('Администратор','Әкімші'):t.student
 const isTeacher=role==='teacher'
 const navLabels=isTeacher?[tr('Обзор преподавателя','Оқытушы шолуы'),t.nav[1],tr('Управление заданиями','Тапсырмаларды басқару'),t.nav[3],t.nav[4],t.nav[5]]:t.nav
 const navIndices=isTeacher?[0,2,5]:[0,1,2,3,4,5]
 async function changeTask(){
   if(!announcement.trim()||!due||working)return
   setWorking(true);setError('')
   try{if(!editing){await publish();return}
   const {data,error}=await supabase!.from('class_tasks').update({title:announcement.trim(),due_date:due}).eq('id',editing).eq('teacher_id',userId).select('id,title,subject,due_date,teacher_id').single()
   if(error){setError(error.message);return}
   setPublished(old=>old.map(x=>x.id===editing?data:x));setEditing(null);setAnnouncement('');setDue('')
   }finally{setWorking(false)}
 }
 async function removeTask(id:string){
   if(!window.confirm(tr('Удалить задание?','Тапсырманы жою керек пе?')))return
   setError('');const {data,error}=await supabase!.from('class_tasks').delete().eq('id',id).eq('teacher_id',userId).select('id').single()
   if(error||!data){setError(error?.message||tr('Задание не удалено','Тапсырма жойылмады'));return}
   setPublished(old=>old.filter(x=>x.id!==id));if(editing===id){setEditing(null);setAnnouncement('');setDue('')}
 }
 const go=(i:number)=>{setPage(i);setOpen(false)}
 const taskList=(list:Task[])=>list.length?list.map(x=><div className="task" key={x.id}><input aria-label={t.done} type="checkbox" checked={x.done} onChange={()=>setTasks(old=>old.map(y=>y.id===x.id?{...y,done:!y.done}:y))}/><div className="task-info"><strong style={{textDecoration:x.done?'line-through':'none'}}>{x.title}</strong><span>{t.subjects[Number(x.subject)]}</span></div><span className="deadline">{x.date}</span><button className="delete" onClick={()=>setTasks(old=>old.filter(y=>y.id!==x.id))}>{t.remove}</button></div>):<p>{t.empty}</p>
 const lessons=(d:number)=>timetable[d].map((s,i)=><div className="lesson" key={i}><strong>{t.subjects[s]}</strong><span>{['09:00 – 10:30','10:40 – 12:10','13:00 – 14:30'][i]}</span></div>)
 const language=<select aria-label={t.language} value={lang} onChange={e=>setLang(e.target.value as 'ru'|'kk')}><option value="ru">Русский</option><option value="kk">Қазақша</option></select>
 if(!ready)return <section className="panel auth-box"><p>{error||tr('Загрузка…','Жүктелуде…')}</p><button onClick={onLogout}>{tr('Выйти','Шығу')}</button></section>
 return <div className="app" translate="no"><aside className={`sidebar ${open?'open':''}`}><div className="logo"><div className="logo-icon"><GraduationCap/></div><h2>StudyFlow</h2></div><nav>{navIndices.map(i=>{const n=navLabels[i];const Icon=icons[i];return <button key={i} className={`nav-item ${page===i?'active':''}`} onClick={()=>go(i)}><Icon size={20}/>{n}</button>})}</nav></aside><main className="main"><header className="header"><button className="mobile-menu" onClick={()=>setOpen(!open)} aria-label="Menu"><Menu/></button><h3>{navLabels[page]}</h3><div className="header-right">{language}<span>{name ? `${name} · ${roleLabel}` : roleLabel}</span><button onClick={onLogout}>{tr('Выйти','Шығу')}</button></div></header><div className="content"><section className="panel" style={{marginBottom:16}}><strong>{role==='teacher'?tr('Кабинет преподавателя','Оқытушы кабинеті'):role==='admin'?tr('Кабинет администратора','Әкімші кабинеті'):tr('Кабинет студента','Студент кабинеті')}</strong><button className="primary-button" disabled={saving} onClick={save}>{tr('Сохранить личные данные в облаке','Жеке деректерді бұлтта сақтау')}</button><p role="status">{error}</p></section>
 {page===0&&isTeacher&&<><section className="welcome"><div><h1>{tr('Кабинет преподавателя','Оқытушы кабинеті')}</h1><p>{tr('Управляйте учебными заданиями','Оқу тапсырмаларын басқарыңыз')}</p></div><GraduationCap size={70}/></section><div className="dashboard-grid"><section className="panel"><h2>{tr('Мои опубликованные задания','Мен жариялаған тапсырмалар')}</h2><h2>{published.filter(x=>x.teacher_id===userId).length}</h2><button className="primary-button" onClick={()=>go(2)}>{navLabels[2]}</button></section></div></>}{page===0&&!isTeacher&&<><section className="welcome"><div><h1>{t.welcome}, {name||roleLabel}!</h1><span>{t.subtitle}</span></div><GraduationCap className="welcome-icon" size={90}/></section><div className="stats" style={{marginTop:24}}>{[3,tasks.length-completed,completed,average===null?'—':average+'%'].map((v,i)=><div className="stat-card" key={i}><p>{t.stats[i]}</p><h2>{v}</h2></div>)}</div><div className="dashboard-grid"><section className="panel"><h2>{t.upcoming}</h2>{taskList(tasks.filter(x=>!x.done).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3))}<button className="primary-button" onClick={()=>go(2)}>{t.all}</button></section><section className="panel"><h2>{t.schedule} · {t.days[0]}</h2>{lessons(0)}<button className="primary-button" onClick={()=>go(1)}>{t.schedule}</button></section></div></>}
 {page===1&&<section className="panel"><h2>{t.schedule}</h2><div className="tabs">{t.days.map((d,i)=><button className={day===i?'selected':''} key={d} onClick={()=>setDay(i)}>{d}</button>)}</div>{lessons(day)}</section>}
 {page===2&&<section className="panel" style={{marginBottom:20}}><h2>{tr('Общие учебные задания','Ортақ оқу тапсырмалары')}</h2>{role==='teacher'&&<form className="task-form" onSubmit={e=>{e.preventDefault();void changeTask()}}><input required value={announcement} placeholder={t.title} onChange={e=>setAnnouncement(e.target.value)}/><input required type="date" value={due} onChange={e=>setDue(e.target.value)}/><button disabled={working} className="primary-button">{editing?tr('Сохранить','Сақтау'):tr('Опубликовать','Жариялау')}</button>{editing&&<button type="button" onClick={()=>{setEditing(null);setAnnouncement('');setDue('')}}>{tr('Отмена','Бас тарту')}</button>}</form>}{published.length?published.map(x=><div className="task" key={x.id}><strong>{x.title}</strong><span className="deadline">{x.due_date}</span>{isTeacher&&x.teacher_id===userId&&<><button className="primary-button" onClick={()=>{setEditing(x.id);setAnnouncement(x.title);setDue(x.due_date)}}>{tr('Редактировать','Өңдеу')}</button><button className="delete" onClick={()=>void removeTask(x.id)}>{t.remove}</button></>}</div>):<p>{t.empty}</p>}</section>}
 {page===2&&<Submissions userId={userId} role={role} lang={lang} tasks={published}/> }
 {page===2&&!isTeacher&&<section className="panel"><h2>{t.nav[2]}</h2><form className="task-form" onSubmit={e=>{e.preventDefault();if(!title.trim())return;setTasks(old=>[...old,{id:Date.now(),title:title.trim(),subject,date,done:false}]);setTitle('');setDate('')}}><input required placeholder={t.title} value={title} onChange={e=>setTitle(e.target.value)}/><select aria-label={t.subject} value={subject} onChange={e=>setSubject(e.target.value)}>{t.subjects.map((s,i)=><option key={i} value={i}>{s}</option>)}</select><input required aria-label={t.date} type="date" value={date} onChange={e=>setDate(e.target.value)}/><button className="primary-button" type="submit">{t.add}</button></form>{taskList(tasks)}</section>}
 {page===3&&<div className="course-grid">{t.subjects.map((s,i)=>{const p=Math.round(grades[i].reduce((a,b)=>a+b,0)/grades[i].length);return <section className="panel" key={s}><BookOpen color="#7c5ce7"/><h2>{s}</h2><p>{t.progress}: {p}%</p><div className="progress"><div style={{width:p+'%'}}/></div></section>})}</div>}
 {page===4&&<Submissions userId={userId} role={role} lang={lang} tasks={published} gradesOnly/>}
 {page===5&&<section className="panel settings"><h2>{t.nav[5]}</h2><label>{t.name}<input value={name} onChange={e=>setName(e.target.value)} placeholder={t.student}/></label><label>{t.language}{language}</label></section>}
 <footer>{t.demo} · StudyFlow 2026</footer></div></main></div>
}
export default Dashboard
