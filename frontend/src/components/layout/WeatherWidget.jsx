import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Sun,
  Moon,
  Cloud,
  CloudSun,
  CloudMoon,
  CloudRain,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudSnow,
  Droplets,
  Wind,
  Sunrise,
  Sunset,
  RefreshCw,
  MapPin,
  Umbrella,
} from 'lucide-react';
import { dropdownVariants } from '../../utils/motionPresets';
import {
  fetchCampusWeather,
  getWeatherMeta,
  formatWeatherTime,
} from '../../services/weather';

const WEATHER_ICONS = {
  sun: Sun,
  moon: Moon,
  cloud: Cloud,
  'cloud-sun': CloudSun,
  'cloud-moon': CloudMoon,
  rain: CloudRain,
  drizzle: CloudDrizzle,
  fog: CloudFog,
  storm: CloudLightning,
  snow: CloudSnow,
};

const REFRESH_INTERVAL_MS = 15 * 60 * 1000;

function WeatherConditionIcon({ iconKey, className }) {
  const Icon = WEATHER_ICONS[iconKey] || Cloud;
  return <Icon className={className} />;
}

export default function WeatherWidget() {
  const [open, setOpen] = useState(false);
  const [weather, setWeather] = useState(null);
  const [fetchedAt, setFetchedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const containerRef = useRef(null);

  const loadWeather = useCallback(async ({ force = false, signal } = {}) => {
    try {
      const result = await fetchCampusWeather({ force, signal });
      setWeather(result.data);
      setFetchedAt(result.fetchedAt);
      setError('');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setError('Unable to load live campus weather.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const handleManualRefresh = () => {
    setRefreshing(true);
    setError('');
    loadWeather({ force: true });
  };

  useEffect(() => {
    const controller = new AbortController();
    loadWeather({ signal: controller.signal });

    const intervalId = setInterval(() => {
      loadWeather({ force: true });
    }, REFRESH_INTERVAL_MS);

    return () => {
      controller.abort();
      clearInterval(intervalId);
    };
  }, [loadWeather]);

  useEffect(() => {
    if (!open) return undefined;

    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const current = weather?.current;
  const daily = weather?.daily;
  const currentMeta = current
    ? getWeatherMeta(current.weather_code, current.is_day)
    : {
        label: loading ? 'Loading' : 'Weather',
        iconKey: 'cloud',
        iconClass: 'text-slate-500 fill-slate-200',
        bgClass: 'bg-slate-100/70 border-slate-200/60',
      };

  const pillTemp =
    typeof current?.temperature_2m === 'number'
      ? `${Math.round(current.temperature_2m)}°C`
      : '--°C';

  const updatedLabel = fetchedAt
    ? new Date(fetchedAt).toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="GBU Campus Weather — click for details"
        className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-full ${currentMeta.bgClass} border text-xs sm:text-sm cursor-pointer transition-all hover:scale-105 active:scale-95 shadow-xs select-none`}
      >
        <WeatherConditionIcon
          iconKey={currentMeta.iconKey}
          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${currentMeta.iconClass} ${
            loading && !current ? 'animate-pulse' : ''
          }`}
        />
        <span className="font-bold text-slate-800 text-xs sm:text-sm">{pillTemp}</span>
        <span className="text-slate-600 text-xs font-medium hidden sm:inline">
          {currentMeta.label}
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="GBU Campus Weather Details"
            variants={dropdownVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="fixed left-3 right-3 top-[4.25rem] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-3 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-50 origin-top sm:origin-top-right"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#ee6963] shrink-0" />
                  <h3 className="font-bold text-sm text-slate-900 truncate">GBU Campus Weather</h3>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Greater Noida • {updatedLabel ? `Updated ${updatedLabel}` : 'Live Forecast'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={refreshing}
                title="Refresh weather"
                aria-label="Refresh weather"
                className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Body */}
            {loading && !current ? (
              <div className="p-5 space-y-3">
                <div className="h-16 rounded-xl skeleton-shimmer" />
                <div className="grid grid-cols-2 gap-2">
                  <div className="h-12 rounded-xl skeleton-shimmer" />
                  <div className="h-12 rounded-xl skeleton-shimmer" />
                </div>
                <div className="h-32 rounded-xl skeleton-shimmer" />
              </div>
            ) : error && !current ? (
              <div className="p-6 text-center space-y-3">
                <Cloud className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-500">{error}</p>
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  className="px-3.5 py-1.5 rounded-xl bg-[#ee6963] text-white text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity"
                >
                  Retry
                </button>
              </div>
            ) : (
              <div className="p-4 space-y-3.5 max-h-[75vh] overflow-y-auto">
                {error && (
                  <div className="px-3 py-1.5 rounded-xl bg-amber-50/70 border border-amber-200/60 text-[11px] text-amber-800">
                    {error} Showing last cached reading.
                  </div>
                )}

                {/* Current Summary */}
                <div className={`p-3.5 rounded-2xl border ${currentMeta.bgClass} flex items-center justify-between gap-3`}>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-white/80 border border-slate-100 flex items-center justify-center shrink-0">
                      <WeatherConditionIcon
                        iconKey={currentMeta.iconKey}
                        className={`w-6 h-6 ${currentMeta.iconClass}`}
                      />
                    </div>
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-extrabold text-slate-900 leading-none">
                          {current.temperature_2m.toFixed(1)}°C
                        </span>
                        <span className="text-xs font-semibold text-slate-600">
                          {currentMeta.label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Feels like {Math.round(current.apparent_temperature)}°C
                        {daily?.temperature_2m_max?.[0] !== undefined &&
                          daily?.temperature_2m_min?.[0] !== undefined && (
                            <>
                              {' '}
                              • H {Math.round(daily.temperature_2m_max[0])}° / L{' '}
                              {Math.round(daily.temperature_2m_min[0])}°
                            </>
                          )}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Live Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      <Droplets className="w-3 h-3 text-sky-500" /> Humidity
                    </div>
                    <div className="text-sm font-bold text-slate-800 mt-0.5">
                      {current.relative_humidity_2m}%
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      <Wind className="w-3 h-3 text-teal-500" /> Wind
                    </div>
                    <div className="text-sm font-bold text-slate-800 mt-0.5">
                      {Math.round(current.wind_speed_10m)} km/h
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      <Umbrella className="w-3 h-3 text-indigo-500" /> Rain
                    </div>
                    <div className="text-sm font-bold text-slate-800 mt-0.5">
                      {daily?.precipitation_probability_max?.[0] ?? 0}%
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      {current.is_day === 1 ? (
                        <>
                          <Sunset className="w-3 h-3 text-amber-500" /> Sunset
                        </>
                      ) : (
                        <>
                          <Sunrise className="w-3 h-3 text-amber-500" /> Sunrise
                        </>
                      )}
                    </div>
                    <div className="text-xs font-bold text-slate-800 mt-1">
                      {current.is_day === 1
                        ? formatWeatherTime(daily?.sunset?.[0])
                        : formatWeatherTime(daily?.sunrise?.[1] || daily?.sunrise?.[0])}
                    </div>
                  </div>
                </div>

                {/* Today Sunrise / Sunset Strip */}
                {daily?.sunrise?.[0] && daily?.sunset?.[0] && (
                  <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Sunrise className="w-3.5 h-3.5 text-amber-500" />
                      Sunrise {formatWeatherTime(daily.sunrise[0])}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Sunset className="w-3.5 h-3.5 text-rose-500" />
                      Sunset {formatWeatherTime(daily.sunset[0])}
                    </span>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
