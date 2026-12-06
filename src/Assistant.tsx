import { useState } from 'react'

type Message = { role: 'user' | 'assistant'; content: string }

export default function Assistant({ userId, lang }: { userId: string; lang: 'ru' | 'kk' }) {
  const tr = (ru: string, kk: string) => lang === 'kk' ? kk : ru
  const local = import.meta.env.DEV && ['localhost', '127.0.0.1'].includes(window.location.hostname)
  const storageKey = `studyflow-local-ai:${userId}`
  const [messages, setMessages] = useState<Message[]>(() => {
    if (!local) return []
    try {
      const data: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]')
      return Array.isArray(data) ? data.filter((m): m is Message => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string').slice(-30) : []
    } catch { return [] }
  })
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  async function send() {
    const question = input.trim()
    if (!local || !question || question.length > 2000 || busy) return
    setBusy(true); setError(''); setNotice('')
    try {
      const response = await fetch('http://127.0.0.1:11434/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(180000),
        body: JSON.stringify({ model: 'qwen3:1.7b', stream: false, think: false,
          options: { num_ctx: 4096, num_predict: 600 },
          messages: [{ role: 'system', content: `You are an age-appropriate educational assistant for school and college students, including minors. Explain academic concepts, give hints and practice. Do not assist with dangerous activities, weapons, self-harm, drugs, sexual content or bypassing restrictions. Do not request personal data. Acknowledge uncertainty. Answer in ${lang === 'kk' ? 'Kazakh' : 'Russian'}.` }, ...messages.slice(-6), { role: 'user', content: question }] })
      })
      if (!response.ok) throw new Error(`Ollama HTTP ${response.status}`)
      const data = await response.json()
      const answer = data?.message?.content
      if (typeof answer !== 'string' || !answer.trim()) throw new Error(tr('Пустой ответ модели', 'Модель бос жауап берді'))
      const next: Message[] = [...messages, { role: 'user', content: question }, { role: 'assistant', content: answer }].slice(-30) as Message[]
      setMessages(next); setInput('')
      try { localStorage.setItem(storageKey, JSON.stringify(next)) } catch { setNotice(tr('История не сохранена на устройстве.', 'Тарих құрылғыда сақталмады.')) }
    } catch (e) {
      setError(e instanceof Error && e.name === 'TimeoutError' ? tr('Модель не успела ответить. Повторите попытку.', 'Модель уақытында жауап бермеді. Қайталап көріңіз.') : tr('Не удалось получить ответ. Проверьте запуск Ollama и наличие qwen3:1.7b.', 'Жауап алынбады. Ollama мен qwen3:1.7b моделін тексеріңіз.') + ' (' + String(e) + ')')
    } finally { setBusy(false) }
  }
  return <section className="panel"><h2>{tr('AI-помощник', 'AI көмекшісі')}</h2>
    <p>{tr('Локальный режим · Qwen3 1.7B', 'Жергілікті режим · Qwen3 1.7B')}</p>
    {!local ? <p>{tr('AI доступен только при локальном запуске проекта с Ollama. Остальные функции сайта работают в обычном режиме.', 'AI тек Ollama арқылы жобаны жергілікті іске қосқанда қолжетімді. Сайттың басқа функциялары әдеттегідей жұмыс істейді.')}</p> : <>
    <p>{tr('Не отправляйте персональные данные. Ответы могут содержать ошибки. История хранится в этом браузере.', 'Жеке деректерді жібермеңіз. Жауаптарда қате болуы мүмкін. Тарих осы браузерде сақталады.')}</p>
    <div style={{maxHeight:480,overflowY:'auto',display:'grid',gap:12}}>{messages.map((m,i)=><div key={i} style={{background:m.role==='user'?'#eee9ff':'#f7f8fc',padding:16,borderRadius:12,whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}><strong>{m.role==='user'?tr('Вы','Сіз'):'StudyFlow AI'}</strong><p>{m.content}</p></div>)}</div>
    <form onSubmit={e=>{e.preventDefault();void send()}}><textarea style={{width:'100%',padding:12,border:'1px solid #ddd',borderRadius:10,marginTop:16}} rows={4} maxLength={2000} value={input} onChange={e=>setInput(e.target.value)} placeholder={tr('Например: объясни JOIN в SQL','Мысалы: SQL тіліндегі JOIN түсіндір')} disabled={busy}/><button className="primary-button" disabled={busy||!input.trim()}>{busy?tr('Ответ формируется…','Жауап дайындалуда…'):tr('Отправить','Жіберу')}</button></form>
    <button type="button" disabled={busy} onClick={()=>{setMessages([]);try{localStorage.removeItem(storageKey)}catch{setNotice(tr('Не удалось очистить сохранённую историю.', 'Сақталған тарих өшірілмеді.'))}}}>{tr('Очистить историю','Тарихты тазарту')}</button>
    <p role="status">{error || notice}</p></>}
  </section>
}
