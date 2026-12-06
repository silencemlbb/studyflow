import { useState, useEffect } from 'react'
import { LayoutDashboard, CalendarDays, ClipboardList, BookOpen, ChartNoAxesColumn, Settings, GraduationCap, Menu, Users, MessageCircle } from 'lucide-react'
import './App.css'
import Submissions from './Submissions'
import {readAttachment,downloadAttachment} from './Attachment'
import type {Attachment} from './Attachment'
import Groups from './Groups'
import Assistant from './Assistant'
import Admin from './Admin'
import PasswordForm from './PasswordForm'
import Courses from './Courses'
import Notifications from './Notifications'
import type {Course,Lesson} from './Courses'
import type {StudyGroup} from './Groups'
import { supabase } from './supabase'
type Task = {id:number; title:string; subject:string; date:string; done:boolean}
const dict = {
 ru:{nav:['Главная','Расписание','Задания','Курсы','Успеваемость','Настройки'], welcome:'Добро пожаловать', subtitle:'Планируй обучение и следи за результатами.', stats:['Курсы','Невыполненные задания','Выполнено','Средний балл'], upcoming:'Ближайшие задания', schedule:'Расписание', days:['Понедельник','Вторник','Среда','Четверг','Пятница'], subjects:['Базы данных','Программирование','Английский язык'], add:'Добавить', title:'Название задания', subject:'Предмет', date:'Срок', remove:'Удалить', done:'Выполнено', empty:'Нет заданий', name:'Имя пользователя', language:'Язык интерфейса', demo:'Демонстрационные учебные данные', progress:'Прогресс', student:'Студент', grades:'Оценки', all:'Все задания', noLessons:'Нет занятий'},
 kk:{nav:['Басты бет','Сабақ кестесі','Тапсырмалар','Курстар','Үлгерім','Баптаулар'], welcome:'Қош келдіңіз', subtitle:'Оқуыңызды жоспарлап, нәтижелеріңізді бақылаңыз.', stats:['Курстар','Орындалмаған тапсырмалар','Орындалды','Орташа балл'], upcoming:'Алдағы тапсырмалар', schedule:'Сабақ кестесі', days:['Дүйсенбі','Сейсенбі','Сәрсенбі','Бейсенбі','Жұма'], subjects:['Деректер қоры','Бағдарламалау','Ағылшын тілі'], add:'Қосу', title:'Тапсырма атауы', subject:'Пән', date:'Мерзімі', remove:'Жою', done:'Орындалды', empty:'Тапсырмалар жоқ', name:'Пайдаланушы аты', language:'Интерфейс тілі', demo:'Үлгілік оқу деректері', progress:'Оқу барысы', student:'Студент', grades:'Бағалар', all:'Барлық тапсырмалар', noLessons:'Сабақ жоқ'}
}
const icons=[LayoutDashboard,CalendarDays,ClipboardList,BookOpen,ChartNoAxesColumn,Settings,Users,MessageCircle]
function Dashboard({userId,initialLang,onLogout}:{userId:string;initialLang:'ru'|'kk';onLogout:()=>Promise<void>}){
 const [lang,setLang]=useState<'ru'|'kk'>(initialLang)
 const [name,setName]=useState('')
 const [tasks,setTasks]=useState<Task[]>([])
 const [page,setPage]=useState(0), [open,setOpen]=useState(false)
 const [title,setTitle]=useState(''),[subject,setSubject]=useState('0'),[date,setDate]=useState('')
 const t=dict[lang]; const completed=tasks.filter(x=>x.done).length
 const [average,setAverage]=useState<number|null>(null)
 useEffect(()=>{let active=true;void supabase!.from('submissions').select('grade').eq('student_id',userId).not('grade','is',null).then(({data,error})=>{if(active&&!error&&data?.length)setAverage(Math.round(data.reduce((sum,x)=>sum+Number(x.grade),0)/data.length))});return()=>{active=false}},[userId,page])
 useEffect(()=>{localStorage.setItem('sf-lang',JSON.stringify(lang));document.documentElement.lang=lang;document.documentElement.setAttribute('translate','no')},[lang])
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[role,setRole]=useState('student'),[saving,setSaving]=useState(false)
 const [published,setPublished]=useState<{id:string;title:string;subject:string;due_date:string;teacher_id:string;group_id:string|null;description:string;criteria:string;attachment:Attachment|null}[]>([])
 const [groups,setGroups]=useState<StudyGroup[]>([]),[groupId,setGroupId]=useState('')
 async function refreshGroups(){const [g,a]=await Promise.all([supabase!.from('study_groups').select('*').order('name'),supabase!.from('class_tasks').select('id,title,subject,due_date,teacher_id,group_id,description,criteria,attachment').order('due_date')]);if(g.error||a.error){setError(g.error?.message||a.error?.message||'Error');return}setGroups(g.data);setPublished(a.data)}
 useEffect(()=>{void refreshGroups()},[userId])
 const [editing,setEditing]=useState<string|null>(null),[working,setWorking]=useState(false)
 const [announcement,setAnnouncement]=useState(''),[due,setDue]=useState('')
 const [taskSubject,setTaskSubject]=useState(''),[description,setDescription]=useState(''),[criteria,setCriteria]=useState(''),[attachment,setAttachment]=useState<Attachment|null>(null),[reading,setReading]=useState(false)
 function clearForm(){setAnnouncement('');setDue('');setTaskSubject('');setDescription('');setCriteria('');setAttachment(null)}
 const tr=(ru:string,kk:string)=>lang==='kk'?kk:ru
 useEffect(()=>{let active=true; async function fetchData(){const [p,a]=await Promise.all([supabase!.from('profiles').select('display_name,role,tasks').eq('id',userId).single(),supabase!.from('class_tasks').select('id,title,subject,due_date,teacher_id,group_id,description,criteria,attachment').order('due_date')]);if(!active)return;if(p.error||a.error){setError(p.error?.message||a.error?.message||'Error');return}setName(p.data.display_name);setRole(p.data.role);setTasks(Array.isArray(p.data.tasks)?p.data.tasks:[]);setPublished(a.data);setReady(true)}void fetchData();return()=>{active=false}},[userId])
 async function save(){setSaving(true);const {error}=await supabase!.from('profiles').update({display_name:name,tasks}).eq('id',userId);setError(error?.message||tr('Сохранено в облаке','Бұлтта сақталды'));setSaving(false)}
 async function publish(){if(!announcement.trim()||!due||!taskSubject.trim()||!description.trim()||reading)return;const {data,error}=await supabase!.from('class_tasks').insert({title:announcement.trim(),subject:taskSubject.trim(),description:description.trim(),criteria:criteria.trim(),attachment,due_date:due,teacher_id:userId,group_id:groupId||null}).select('id,title,subject,due_date,teacher_id,group_id,description,criteria,attachment').single();if(error){setError(error.message);return}setPublished(old=>[...old,data]);clearForm();setGroupId('')}

 const roleLabel=role==='teacher'?tr('Преподаватель','Оқытушы'):role==='admin'?tr('Администратор','Әкімші'):t.student
 const isTeacher=role==='teacher'
 const isAdmin=role==='admin'
 const navLabels=(isAdmin?[tr('Администрирование','Әкімші панелі'),t.nav[1],t.nav[2],t.nav[3],t.nav[4],t.nav[5],tr('Группы','Топтар')]:isTeacher?[tr('Обзор преподавателя','Оқытушы шолуы'),t.nav[1],tr('Управление заданиями','Тапсырмаларды басқару'),t.nav[3],t.nav[4],t.nav[5],tr('Группы','Топтар')]:[...t.nav,tr('Группы','Топтар')]).concat(tr('AI-помощник','AI көмекшісі'))
 const navIndices=isAdmin?[0,5]:isTeacher?[0,1,2,3,5,6,7]:[0,1,2,3,4,5,6,7]
 async function changeTask(){
   if(!announcement.trim()||!due||!taskSubject.trim()||!description.trim()||reading||working)return
   setWorking(true);setError('')
   try{if(!editing){await publish();return}
   const {data,error}=await supabase!.from('class_tasks').update({title:announcement.trim(),due_date:due,subject:taskSubject.trim(),description:description.trim(),criteria:criteria.trim(),attachment}).eq('id',editing).eq('teacher_id',userId).select('id,title,subject,due_date,teacher_id,group_id,description,criteria,attachment').single()
   if(error){setError(error.message);return}
   setPublished(old=>old.map(x=>x.id===editing?data:x));setEditing(null);clearForm()
   }finally{setWorking(false)}
 }
 async function removeTask(id:string){
   if(!window.confirm(tr('Удалить задание?','Тапсырманы жою керек пе?')))return
   setError('');const {data,error}=await supabase!.from('class_tasks').delete().eq('id',id).eq('teacher_id',userId).select('id').single()
   if(error||!data){setError(error?.message||tr('Задание не удалено','Тапсырма жойылмады'));return}
   setPublished(old=>old.filter(x=>x.id!==id));if(editing===id){setEditing(null);clearForm()}
 }
 const go=(i:number)=>{setPage(i);setOpen(false)}
 const taskList=(list:Task[])=>list.length?list.map(x=><div className="task" key={x.id}><input aria-label={t.done} type="checkbox" checked={x.done} onChange={()=>setTasks(old=>old.map(y=>y.id===x.id?{...y,done:!y.done}:y))}/><div className="task-info"><strong style={{textDecoration:x.done?'line-through':'none'}}>{x.title}</strong><span>{t.subjects[Number(x.subject)]}</span></div><span className="deadline">{x.date}</span><button className="delete" onClick={()=>setTasks(old=>old.filter(y=>y.id!==x.id))}>{t.remove}</button></div>):<p>{t.empty}</p>
 const [courses,setCourses]=useState<Course[]>([]),[schedule,setSchedule]=useState<Lesson[]>([])
 const [courseError,setCourseError]=useState('')
 async function refreshCourses(){const [c,l]=await Promise.all([supabase!.from('sf_courses').select('*').order('title'),supabase!.from('sf_lessons').select('*').order('lesson_date').order('starts')]);if(c.error||l.error){setCourseError(c.error?.message||l.error?.message||'Error');return}setCourseError('');setCourses(c.data);setSchedule(l.data)}
 useEffect(()=>{void refreshCourses()},[userId,page,groups])
 const today=new Date();const todayString=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`
 const upcoming=schedule.filter(l=>l.lesson_date>=todayString).slice(0,3)
 const language=<select aria-label={t.language} value={lang} onChange={e=>setLang(e.target.value as 'ru'|'kk')}><option value="ru">Русский</option><option value="kk">Қазақша</option></select>
 if(!ready)return <section className="panel auth-box"><p>{error||tr('Загрузка…','Жүктелуде…')}</p><button onClick={onLogout}>{tr('Выйти','Шығу')}</button></section>
 return <div className="app" translate="no"><aside className={`sidebar ${open?'open':''}`}><div className="logo"><div className="logo-icon"><GraduationCap/></div><h2>StudyFlow</h2></div><nav>{navIndices.map(i=>{const n=navLabels[i];const Icon=icons[i];return <button key={i} className={`nav-item ${page===i?'active':''}`} onClick={()=>go(i)}><Icon size={20}/>{n}</button>})}</nav></aside><main className="main"><header className="header"><button className="mobile-menu" onClick={()=>setOpen(!open)} aria-label="Menu"><Menu/></button><h3>{navLabels[page]}</h3><div className="header-right"><Notifications key={userId} userId={userId} lang={lang}/>{language}<span>{name ? `${name} · ${roleLabel}` : roleLabel}</span><button onClick={onLogout}>{tr('Выйти','Шығу')}</button></div></header><div className="content"><section className="panel" style={{marginBottom:16}}><strong>{role==='teacher'?tr('Кабинет преподавателя','Оқытушы кабинеті'):role==='admin'?tr('Кабинет администратора','Әкімші кабинеті'):tr('Кабинет студента','Студент кабинеті')}</strong><button className="primary-button" disabled={saving} onClick={save}>{tr('Сохранить личные данные в облаке','Жеке деректерді бұлтта сақтау')}</button><p role="status">{error}</p></section>
 {page===0&&isTeacher&&<><section className="welcome"><div><h1>{tr('Кабинет преподавателя','Оқытушы кабинеті')}</h1><p>{tr('Управляйте учебными заданиями','Оқу тапсырмаларын басқарыңыз')}</p></div><GraduationCap size={70}/></section><div className="dashboard-grid"><section className="panel"><h2>{tr('Мои опубликованные задания','Мен жариялаған тапсырмалар')}</h2><h2>{published.filter(x=>x.teacher_id===userId).length}</h2><button className="primary-button" onClick={()=>go(2)}>{navLabels[2]}</button></section></div></>}{page===0&&isAdmin&&<Admin userId={userId} lang={lang}/>} {page===0&&!isTeacher&&!isAdmin&&<><section className="welcome"><div><h1>{t.welcome}, {name||roleLabel}!</h1><span>{t.subtitle}</span></div><GraduationCap className="welcome-icon" size={90}/></section><div className="stats" style={{marginTop:24}}>{[courses.length,tasks.length-completed,completed,average===null?'—':average+'%'].map((v,i)=><div className="stat-card" key={i}><p>{t.stats[i]}</p><h2>{v}</h2></div>)}</div><div className="dashboard-grid"><section className="panel"><h2>{t.upcoming}</h2>{taskList(tasks.filter(x=>!x.done).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3))}<button className="primary-button" onClick={()=>go(2)}>{t.all}</button></section><section className="panel"><h2>{t.schedule}</h2>{courseError?<p>{courseError}</p>:upcoming.length?upcoming.map(l=><div className="lesson" key={l.id}><strong>{courses.find(c=>c.id===l.course_id)?.title}</strong><span>{l.lesson_date} · {l.starts.slice(0,5)}</span></div>):<p>{t.noLessons}</p>}<button className="primary-button" onClick={()=>go(1)}>{t.schedule}</button></section></div></>}
 {page===1&&<><p role="alert">{courseError}</p><Courses key="schedule" mode="schedule" lang={lang} teacher={isTeacher} groups={groups} courses={courses} lessons={schedule} onChange={refreshCourses}/></>}
 {page===2&&<section className="panel" style={{marginBottom:20}}><h2>{tr('Общие учебные задания','Ортақ оқу тапсырмалары')}</h2>{role==='teacher'&&<form style={{display:"grid",gap:12}} onSubmit={e=>{e.preventDefault();void changeTask()}}><input required value={announcement} placeholder={t.title} onChange={e=>setAnnouncement(e.target.value)}/><label>{tr('Предмет','Пән')}<input required maxLength={150} value={taskSubject} onChange={e=>setTaskSubject(e.target.value)} /></label><label>{tr('Условие задания','Тапсырма шарты')}<textarea required maxLength={20000} style={{display:'block',width:'100%',minHeight:130,padding:12}} value={description} onChange={e=>setDescription(e.target.value)}/></label><label>{tr('Критерии оценивания','Бағалау критерийлері')}<textarea maxLength={4000} style={{display:'block',width:'100%',minHeight:75,padding:12}} value={criteria} onChange={e=>setCriteria(e.target.value)}/></label><p>{tr('Максимальный балл: 100','Ең жоғары балл: 100')}</p><label>{tr('Файл (до 2 МБ)','Файл (2 МБ дейін)')}<input type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.txt" disabled={reading||working} onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;setReading(true);try{setAttachment(await readAttachment(f));setError('')}catch(err){setError(String(err))}finally{setReading(false)}}}/></label>{attachment&&<div>{attachment.name} <button type="button" onClick={()=>setAttachment(null)}>{t.remove}</button></div>}<input required type="date" value={due} onChange={e=>setDue(e.target.value)}/>{!editing&&<select aria-label={tr('Группа','Топ')} value={groupId} onChange={e=>setGroupId(e.target.value)}><option value="">{tr('Все студенты','Барлық студенттер')}</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}<button disabled={working||reading} className="primary-button">{editing?tr('Сохранить','Сақтау'):tr('Опубликовать','Жариялау')}</button>{editing&&<button type="button" onClick={()=>{setEditing(null);clearForm()}}>{tr('Отмена','Бас тарту')}</button>}</form>}{published.length?published.map(x=><div className="task" key={x.id}><div style={{flex:1,minWidth:0}}><strong>{x.title}</strong><p>{x.subject}</p><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{x.description||tr("Условие не указано","Шарты көрсетілмеген")}</p>{x.criteria&&<p style={{whiteSpace:"pre-wrap"}}>{tr("Критерии","Критерийлер")}: {x.criteria}</p>}{x.attachment&&<button onClick={()=>downloadAttachment(x.attachment!)}>{x.attachment.name}</button>}</div><span>{groups.find(g=>g.id===x.group_id)?.name||tr('Общее','Ортақ')}</span><span className="deadline">{x.due_date}</span>{isTeacher&&x.teacher_id===userId&&<><button className="primary-button" onClick={()=>{setEditing(x.id);setAnnouncement(x.title);setDue(x.due_date);setTaskSubject(x.subject);setDescription(x.description);setCriteria(x.criteria);setAttachment(x.attachment)}}>{tr('Редактировать','Өңдеу')}</button><button className="delete" onClick={()=>void removeTask(x.id)}>{t.remove}</button></>}</div>):<p>{t.empty}</p>}</section>}
 {page===2&&<Submissions userId={userId} role={role} lang={lang} tasks={published}/> }
 {page===2&&!isTeacher&&<section className="panel"><h2>{t.nav[2]}</h2><form className="task-form" onSubmit={e=>{e.preventDefault();if(!title.trim())return;setTasks(old=>[...old,{id:Date.now(),title:title.trim(),subject,date,done:false}]);setTitle('');setDate('')}}><input required placeholder={t.title} value={title} onChange={e=>setTitle(e.target.value)}/><select aria-label={t.subject} value={subject} onChange={e=>setSubject(e.target.value)}>{t.subjects.map((s,i)=><option key={i} value={i}>{s}</option>)}</select><input required aria-label={t.date} type="date" value={date} onChange={e=>setDate(e.target.value)}/><button className="primary-button" type="submit">{t.add}</button></form>{taskList(tasks)}</section>}
 {page===3&&<><p role="alert">{courseError}</p><Courses key="courses" mode="courses" lang={lang} teacher={isTeacher} groups={groups} courses={courses} lessons={schedule} onChange={refreshCourses}/></>}
 {page===4&&<Submissions userId={userId} role={role} lang={lang} tasks={published} gradesOnly/>}
 {page===5&&<section className="panel settings"><h2>{t.nav[5]}</h2><label>{t.name}<input value={name} onChange={e=>setName(e.target.value)} placeholder={t.student}/></label><label>{t.language}{language}</label><PasswordForm lang={lang}/></section>}
 {page===6&&<Groups userId={userId} role={role} lang={lang} groups={groups} tasks={published} onChange={refreshGroups}/>}
 {page===7&&!isAdmin&&<Assistant key={userId} userId={userId} lang={lang}/>}
 <footer>StudyFlow 2026</footer></div></main></div>
}
export default Dashboard
