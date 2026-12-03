const school = { ATPT_OFCDC_SC_CODE: 'B10', SD_SCHUL_CODE: '7010537' }

export default async function timetable(req, res) {
  const send = (status, body) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(body))
  }
  const params = new URL(req.url, 'http://localhost').searchParams
  const grade = params.get('grade')
  const classNo = params.get('class')
  if (!/^[1-3]$/.test(grade ?? '') || (classNo !== null && !/^[1-9]\d?$/.test(classNo))) {
    return send(400, { error: '학년과 반을 확인해 주세요.' })
  }

  const key = process.env.NEIS_API_KEY
  if (!key) return send(503, { error: '시간표 서버에 나이스 API 키를 설정해 주세요.' })
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date())
  const [year, month] = date.split('-').map(Number)
  const dataset = classNo ? 'hisTimetable' : 'classInfo'
  const filters = classNo
    ? { ALL_TI_YMD: date.replaceAll('-', ''), CLASS_NM: classNo }
    : { AY: String(month < 3 ? year - 1 : year) }

  try {
    const query = new URLSearchParams({
      KEY: key, Type: 'json', pSize: '100', ...school, GRADE: grade, ...filters,
    })
    const response = await fetch('https://open.neis.go.kr/hub/' + dataset + '?' + query, {
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) throw new Error('NEIS request failed')
    const data = await response.json()
    const rows = data[dataset]?.find(part => Array.isArray(part.row))?.row
    if (!rows && data.RESULT?.CODE !== 'INFO-200') throw new Error('Invalid NEIS response')
    if (!classNo) {
      const classes = [...new Set((rows ?? []).map(row => row.CLASS_NM))]
        .filter(name => /^[1-9]\d?$/.test(name))
        .sort((a, b) => Number(a) - Number(b))
      return send(200, { classes })
    }

    const lessons = (rows ?? []).map(row => ({
      period: Number(row.PERIO), subject: row.ITRT_CNTNT?.trim(),
    })).filter(row => Number.isInteger(row.period) && row.subject)
      .sort((a, b) => a.period - b.period)
    return send(200, { date, lessons })
  } catch {
    return send(502, { error: '나이스에서 정보를 가져오지 못했어요. 잠시 뒤 다시 시도하세요.' })
  }
}
