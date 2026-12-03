import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { cities, forecastUrl, sampleForecast, selectHours, suggestions } from './weather.js'
import Timetable from './Timetable.jsx'
import './style.css'

const storageKey = 'school-commute-checklist-v1'
const defaults = [
  { id: 'bag', name: '가방과 교과서', done: false },
  { id: 'school-id', name: '학생증', done: false },
]

function loadItems() {
  try {
    const items = JSON.parse(localStorage.getItem(storageKey))
    if (Array.isArray(items) && items.every(item =>
      typeof item?.id === 'string' && typeof item.name === 'string' && typeof item.done === 'boolean'
    )) return items
  } catch {
    // A missing or corrupted record falls back to the default checklist.
  }
  return defaults
}

function App() {
  const [city, setCity] = useState('서울')
  const [day, setDay] = useState(0)
  const [status, setStatus] = useState({ type: 'idle' })
  const [items, setItems] = useState(loadItems)
  const [name, setName] = useState('')
  const [editing, setEditing] = useState(null)
  const [listMessage, setListMessage] = useState('')
  const [storageError, setStorageError] = useState(false)
  const activeRequest = useRef(null)
  const itemInput = useRef(null)

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(items))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }, [items])

  function resetForecast() {
    activeRequest.current?.abort()
    activeRequest.current = null
    setStatus({ type: 'idle' })
  }

  async function loadForecast() {
    resetForecast()
    const controller = new AbortController()
    activeRequest.current = controller
    setStatus({ type: 'loading' })
    const timeout = setTimeout(() => controller.abort(), 10000)
    try {
      const response = await fetch(forecastUrl(city), { signal: controller.signal })
      if (!response.ok) throw new Error('날씨 서버가 요청에 응답하지 못했습니다.')
      const data = await response.json()
      if (activeRequest.current === controller) {
        setStatus({ type: 'success', forecast: selectHours(data.hourly, day) })
      }
    } catch {
      if (activeRequest.current === controller) setStatus({ type: 'error' })
    } finally {
      clearTimeout(timeout)
      if (activeRequest.current === controller) activeRequest.current = null
    }
  }

  useEffect(() => {
    loadForecast()
    return () => activeRequest.current?.abort()
  }, [])

  function addItems(names) {
    setItems(current => [
      ...current,
      ...names.filter(itemName => !current.some(item => item.name === itemName))
        .map(itemName => ({ id: crypto.randomUUID(), name: itemName, done: false })),
    ])
    setListMessage('추천 준비물을 확인하세요.')
  }

  function saveItem(event) {
    event.preventDefault()
    const cleanName = name.trim()
    if (!cleanName) {
      setListMessage('준비물 이름을 입력하세요.')
      itemInput.current.focus()
      return
    }
    if (items.some(item => item.id !== editing && item.name === cleanName)) {
      setListMessage('이미 목록에 있는 준비물이에요.')
      return
    }
    if (editing) {
      setItems(current => current.map(item => item.id === editing ? { ...item, name: cleanName } : item))
    } else {
      setItems(current => [...current, { id: crypto.randomUUID(), name: cleanName, done: false }])
    }
    setListMessage(editing ? '준비물을 수정했어요.' : '준비물을 추가했어요.')
    setEditing(null)
    setName('')
    itemInput.current.focus()
  }

  const recommended = status.forecast ? suggestions(status.forecast.rows) : []
  const doneCount = items.filter(item => item.done).length

  return (
    <>
      <header>
        <div className="header-inner">
          <h1>등교 준비 도우미</h1>
          <p>아침 날씨를 확인하고 학교 갈 준비물을 챙겨요.</p>
        </div>
      </header>
      <main>
        <section className="card">
          <h2>등교 시간대 날씨</h2>
          <div className="filters">
            <label>지역<select value={city} onChange={event => { resetForecast(); setCity(event.target.value) }}>
              {Object.keys(cities).map(option => <option key={option}>{option}</option>)}
            </select></label>
            <label>날짜<select value={day} onChange={event => { resetForecast(); setDay(Number(event.target.value)) }}>
              <option value={0}>오늘</option><option value={1}>내일</option>
            </select></label>
          </div>
          <div className="actions">
            <button disabled={status.type === 'loading'} onClick={loadForecast}>
              {status.type === 'loading' ? '조회 중…' : '예보 조회'}
            </button>
            <button className="secondary" onClick={() => { resetForecast(); setStatus({ type: 'sample', forecast: sampleForecast(day) }) }}>예시 보기</button>
          </div>
          <div className="forecast" aria-live="polite">
            {status.type === 'idle' && <p>오전 7시부터 9시까지의 예보를 조회할 수 있어요.</p>}
            {status.type === 'loading' && <p>날씨 데이터를 불러오는 중이에요.</p>}
            {status.type === 'error' && <p className="error">예보를 못 불러왔어요. 인터넷 연결을 확인한 뒤 다시 조회하세요. 예시 보기로 화면을 확인할 수도 있어요.</p>}
            {status.forecast && <>
              <p className="forecast-date">{status.type === 'sample' ? '예시 데이터 · 실제 예보 아님' : city + ' · ' + status.forecast.date}</p>
              <table aria-label="등교 시간대 기온과 강수확률">
                <thead><tr><th scope="col">시간</th><th scope="col">기온</th><th scope="col">강수확률</th></tr></thead>
                <tbody>{status.forecast.rows.map(row => <tr key={row.hour}>
                  <th scope="row">{row.hour}</th><td>{row.temperature}℃</td><td>{row.rain}%</td>
                </tr>)}</tbody>
              </table>
              <div className="recommend">
                <strong>날씨에 따른 준비물</strong>
                <p>{recommended.length ? recommended.join(', ') : '이 시간대에 추가로 권장하는 물품이 없어요.'}</p>
                {recommended.length > 0 && <button onClick={() => addItems(recommended)}>체크리스트에 추가</button>}
                <small>강수확률 50% 이상이면 우산, 기온 10℃ 이하면 겉옷을 추천해요.</small>
              </div>
            </>}
          </div>
          <p className="credit">예보 제공 <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></p>
        </section>
        <Timetable addItems={addItems} />
        <section className="card">
          <div className="list-heading"><h2>준비물 목록</h2><span>{doneCount} / {items.length} 완료</span></div>
          <form onSubmit={saveItem}>
            <label htmlFor="item-name">준비물 이름</label>
            <div className="actions item-input">
              <input id="item-name" ref={itemInput} value={name} onChange={event => setName(event.target.value)} maxLength={60} placeholder="예) 체육복" />
              <button>{editing ? '저장' : '추가'}</button>
              {editing && <button type="button" className="secondary" onClick={() => { setEditing(null); setName(''); setListMessage('') }}>취소</button>}
            </div>
          </form>
          {listMessage && <p className="list-message" role="status">{listMessage}</p>}
          {storageError && <p className="error" role="alert">브라우저에 저장하지 못했어요. 새로고침하면 변경사항이 사라질 수 있어요.</p>}
          {items.length ? <ul>{items.map(item => <li key={item.id}>
            <label className={item.done ? 'done' : ''}>
              <input type="checkbox" checked={item.done} onChange={() => setItems(current =>
                current.map(entry => entry.id === item.id ? { ...entry, done: !entry.done } : entry)
              )} />
              <span>{item.name}</span>
            </label>
            <button className="quiet" aria-label={item.name + ' 수정'} onClick={() => {
              setEditing(item.id); setName(item.name); setListMessage(''); itemInput.current.focus()
            }}>수정</button>
            <button className="quiet" aria-label={item.name + ' 삭제'} onClick={() => {
              setItems(current => current.filter(entry => entry.id !== item.id))
              if (editing === item.id) { setEditing(null); setName('') }
              setListMessage('준비물을 삭제했어요.')
            }}>삭제</button>
          </li>)}</ul> : <p>등록한 준비물이 없어요.</p>}
          <p className="credit">목록은 이 브라우저에 저장돼요.</p>
        </section>
      </main>
    </>
  )
}

createRoot(document.getElementById('root')).render(<App />)


