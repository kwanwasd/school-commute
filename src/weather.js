export const cities = {
  '서울': [37.5665, 126.978],
  '인천': [37.4563, 126.7052],
  '수원': [37.2636, 127.0286],
}
export const hours = ['07:00', '08:00', '09:00']

export function forecastUrl(city) {
  const [latitude, longitude] = cities[city]
  const query = new URLSearchParams({
    latitude, longitude,
    hourly: 'temperature_2m,precipitation_probability',
    timezone: 'Asia/Seoul',
    forecast_days: '2',
  })
  return 'https://api.open-meteo.com/v1/forecast?' + query
}

export function selectHours(hourly, day) {
  if (!Array.isArray(hourly?.time)) throw new Error('예보 시간 정보가 없습니다.')
  const dates = [...new Set(hourly.time.map(time => time.slice(0, 10)))]
  const date = dates[day]
  const rows = hours.map(hour => {
    const index = hourly.time.indexOf(date + 'T' + hour)
    const temperature = hourly.temperature_2m?.[index]
    const rain = hourly.precipitation_probability?.[index]
    if (!Number.isFinite(temperature) || !Number.isFinite(rain) || rain < 0 || rain > 100) {
      throw new Error('등교 시간대 예보가 누락되었습니다.')
    }
    return { hour, temperature, rain }
  })
  return { date, rows }
}

export function suggestions(rows) {
  const items = []
  if (rows.some(row => row.rain >= 50)) items.push('접이식 우산')
  if (rows.some(row => row.temperature <= 10)) items.push('겉옷')
  return items
}

export function sampleForecast(day) {
  const now = new Date(Date.now() + day * 86400000)
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(now)
  return { date, rows: hours.map((hour, index) => ({
    hour, temperature: [8, 9, 11][index], rain: [30, 60, 50][index],
  })) }
}
