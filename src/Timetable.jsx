import React, { useEffect, useState } from 'react'

const selectionKey = 'school-commute-class-v1'
const sports = /체육|스포츠|운동과\s*건강/
const sportsItems = ['체육복', '운동화']

function readSelection() {
  try {
    const saved = JSON.parse(localStorage.getItem(selectionKey))
    if (['1', '2', '3'].includes(saved?.grade) && /^[1-9]\d?$/.test(saved.classNo)) return saved
  } catch {
    // The selectors are still usable when storage is unavailable.
  }
  return { grade: '', classNo: '' }
}

function useSchoolData(query, retry) {
  const [state, setState] = useState(null)
  useEffect(() => {
    if (!query) return
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch('/api/timetable?' + query, { signal: controller.signal })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error)
        if (!controller.signal.aborted) setState({ query, retry, data })
      } catch (error) {
        if (!controller.signal.aborted) setState({ query, retry, error: error.message })
      }
    }
    load()
    return () => controller.abort()
  }, [query, retry])
  return state && state.query === query && state.retry === retry ? state : null
}

export default function Timetable({ addItems }) {
  const [{ grade, classNo }, setSelection] = useState(readSelection)
  const [retry, setRetry] = useState(0)
  const classes = useSchoolData(grade && new URLSearchParams({ grade }).toString(), retry)
  const validClass = classes?.data?.classes.includes(classNo)
  const schedule = useSchoolData(validClass && new URLSearchParams({ grade, class: classNo }).toString(), retry)
  const lessons = schedule?.data?.lessons
  const hasSports = lessons?.some(({ subject }) => sports.test(subject))
  const error = classes?.error || schedule?.error

  function select(next) {
    setSelection(next)
    try {
      localStorage.setItem(selectionKey, JSON.stringify(next))
    } catch {
      // Selection still works for the current visit.
    }
  }

  return <section className="card">
    <h2>오늘 시간표</h2>
    <p>세명컴퓨터고등학교</p>
    <div className="filters">
      <label>학년<select value={grade} onChange={event => select({ grade: event.target.value, classNo: '' })}>
        <option value="">학년 선택</option>
        {[1, 2, 3].map(value => <option key={value} value={value}>{value}학년</option>)}
      </select></label>
      <label>반<select disabled={!classes?.data?.classes.length} value={validClass ? classNo : ''}
        onChange={event => select({ grade, classNo: event.target.value })}>
        <option value="">반 선택</option>
        {classes?.data?.classes.map(value => <option key={value} value={value}>{value}반</option>)}
      </select></label>
    </div>
    <div aria-live="polite">
      {!grade && <p>학년과 반을 선택하면 오늘 수업이 표시돼요.</p>}
      {grade && (!classes || (validClass && !schedule)) && <p>나이스 정보를 불러오는 중이에요.</p>}
      {classes?.data?.classes.length === 0 && <p>등록된 반 정보가 없어요.</p>}
      {error && <><p className="error">{error}</p><button onClick={() => setRetry(value => value + 1)}>다시 조회</button></>}
      {lessons?.length === 0 && <p>오늘 등록된 시간표가 없어요.</p>}
      {lessons?.length > 0 && <table aria-label="오늘 교시별 수업">
        <thead><tr><th scope="col">교시</th><th scope="col">과목</th></tr></thead>
        <tbody>{lessons.map(({ period, subject }, index) => <tr key={index}>
          <th scope="row">{period}교시</th><td>{subject}</td>
        </tr>)}</tbody>
      </table>}
      {hasSports && <div className="recommend">
        <strong>체육 수업 준비물</strong>
        <p>{sportsItems.join(', ')}</p>
        <button onClick={() => addItems(sportsItems)}>체크리스트에 추가</button>
      </div>}
    </div>
  </section>
}
