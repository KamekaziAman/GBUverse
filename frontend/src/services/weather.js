const WEATHER_API_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=28.422679&longitude=77.524641&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone=Asia%2FKolkata&forecast_days=7';

const WEATHER_CACHE_KEY = 'gbu_campus_weather_v1';
const CACHE_TTL_MS = 10 * 60 * 1000;

function readCachedWeather() {
  try {
    const raw = sessionStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.data?.current || !parsed?.data?.daily || typeof parsed?.fetchedAt !== 'number') {
      return null;
    }
    if (Date.now() - parsed.fetchedAt > CACHE_TTL_MS) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedWeather(payload) {
  try {
    sessionStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

/**
 * Fetches live current weather and 7-day forecast for GBU campus from Open-Meteo.
 */
export async function fetchCampusWeather({ force = false, signal } = {}) {
  if (!force) {
    const cached = readCachedWeather();
    if (cached) {
      return cached;
    }
  }

  const response = await fetch(WEATHER_API_URL, { signal });
  if (!response.ok) {
    throw new Error(`Weather request failed (${response.status})`);
  }

  const data = await response.json();
  if (!data?.current || !data?.daily) {
    throw new Error('Unexpected weather response format');
  }

  const payload = { data, fetchedAt: Date.now() };
  writeCachedWeather(payload);
  return payload;
}

/**
 * Maps a WMO weather interpretation code and day/night flag to UI metadata.
 */
export function getWeatherMeta(weatherCode, isDay = 1) {
  const day = isDay === 1;

  if (weatherCode === 0) {
    return {
      label: day ? 'Sunny' : 'Clear',
      iconKey: day ? 'sun' : 'moon',
      iconClass: day ? 'text-amber-500 fill-amber-400' : 'text-indigo-500 fill-indigo-200',
      bgClass: day ? 'bg-amber-50/70 border-amber-200/60' : 'bg-indigo-50/60 border-slate-200/60',
    };
  }

  if (weatherCode === 1) {
    return {
      label: day ? 'Mainly Clear' : 'Mostly Clear',
      iconKey: day ? 'sun' : 'moon',
      iconClass: day ? 'text-amber-500 fill-amber-400' : 'text-indigo-500 fill-indigo-200',
      bgClass: day ? 'bg-amber-50/70 border-amber-200/60' : 'bg-indigo-50/60 border-slate-200/60',
    };
  }

  if (weatherCode === 2) {
    return {
      label: 'Partly Cloudy',
      iconKey: day ? 'cloud-sun' : 'cloud-moon',
      iconClass: day ? 'text-amber-500' : 'text-slate-500',
      bgClass: day ? 'bg-amber-50/60 border-amber-100/80' : 'bg-slate-100/70 border-slate-200/60',
    };
  }

  if (weatherCode === 3) {
    return {
      label: 'Cloudy',
      iconKey: 'cloud',
      iconClass: 'text-slate-500 fill-slate-200',
      bgClass: 'bg-slate-100/70 border-slate-200/60',
    };
  }

  if (weatherCode === 45 || weatherCode === 48) {
    return {
      label: 'Foggy',
      iconKey: 'fog',
      iconClass: 'text-slate-500',
      bgClass: 'bg-slate-100/70 border-slate-200/60',
    };
  }

  if ([51, 53, 55, 56, 57].includes(weatherCode)) {
    return {
      label: 'Drizzle',
      iconKey: 'drizzle',
      iconClass: 'text-sky-500',
      bgClass: 'bg-blue-50/70 border-slate-200/60',
    };
  }

  if ([61, 63, 65, 66, 67].includes(weatherCode)) {
    return {
      label: 'Rainy',
      iconKey: 'rain',
      iconClass: 'text-blue-500 fill-blue-200',
      bgClass: 'bg-blue-50/70 border-slate-200/60',
    };
  }

  if ([71, 73, 75, 77, 85, 86].includes(weatherCode)) {
    return {
      label: 'Snow',
      iconKey: 'snow',
      iconClass: 'text-sky-500',
      bgClass: 'bg-blue-50/70 border-slate-200/60',
    };
  }

  if ([80, 81, 82].includes(weatherCode)) {
    return {
      label: 'Showers',
      iconKey: 'rain',
      iconClass: 'text-blue-500 fill-blue-200',
      bgClass: 'bg-blue-50/70 border-slate-200/60',
    };
  }

  if ([95, 96, 99].includes(weatherCode)) {
    return {
      label: 'Storm',
      iconKey: 'storm',
      iconClass: 'text-amber-500',
      bgClass: 'bg-indigo-50/60 border-slate-200/60',
    };
  }

  return {
    label: 'Cloudy',
    iconKey: 'cloud',
    iconClass: 'text-slate-500 fill-slate-200',
    bgClass: 'bg-slate-100/70 border-slate-200/60',
  };
}

/**
 * Formats an Open-Meteo local ISO timestamp ("2026-11-27T06:51") as "6:51 AM".
 */
export function formatWeatherTime(isoDateTime) {
  if (!isoDateTime || typeof isoDateTime !== 'string') return '--:--';
  const timePart = isoDateTime.split('T')[1];
  if (!timePart) return '--:--';
  const [hourStr, minuteStr] = timePart.split(':');
  const hour24 = Number(hourStr);
  if (Number.isNaN(hour24)) return '--:--';
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minuteStr} ${period}`;
}

/**
 * Formats an ISO date ("2026-11-27") as "Today", "Tomorrow", or short weekday.
 */
export function formatForecastDay(isoDate, index) {
  if (index === 0) return 'Today';
  if (index === 1) return 'Tomorrow';
  if (!isoDate) return '';
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
}

/**
 * Formats an ISO date ("2026-11-27") as "Nov 27".
 */
export function formatShortDate(isoDate) {
  if (!isoDate) return '';
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
