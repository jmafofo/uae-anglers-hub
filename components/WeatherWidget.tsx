'use client';

import { useEffect, useState } from 'react';
import { Wind, Droplets, Eye, Thermometer, Waves, Sunrise, Sunset, Gauge, RefreshCw, Sun, CloudSun, Cloud, CloudFog, CloudDrizzle, CloudRain, CloudRainWind, CloudLightning } from 'lucide-react';
import {
  describeWeatherCode,
  windDirection,
  calcFishingScore,
  scoreLabel,
  type Emirate,
} from '@/lib/emirates';
import { useT } from '@/components/I18nProvider';
import { intlLocale } from '@/lib/i18n/config';

interface WeatherData {
  current: {
    temperature_2m: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    weather_code: number;
    pressure_msl: number;
    visibility: number;
  };
  daily: {
    sunrise: string[];
    sunset: string[];
    uv_index_max: number[];
  };
}

interface MarineData {
  current: {
    wave_height: number;
    wave_direction: number;
    wave_period: number;
    sea_surface_temperature: number;
  };
}

function formatTime(iso: string, locale: string) {
  return new Date(iso).toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Dubai',
  });
}

export default function WeatherWidget({ emirate }: { emirate: Emirate }) {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [marine, setMarine] = useState<MarineData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const { t, locale } = useT();
  const loc = intlLocale(locale);

  async function fetchWeather() {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(
        `/api/weather?lat=${emirate.latitude}&lon=${emirate.longitude}`
      );
      if (!res.ok) throw new Error();
      const data = await res.json();
      setWeather(data.weather);
      setMarine(data.marine);
      setLastUpdated(new Date());
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchWeather();
  }, [emirate.slug]);

  if (loading) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 flex items-center justify-center min-h-[320px]">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <RefreshCw className="w-6 h-6 animate-spin" />
          <span className="text-sm">{t('weather.loading', { name: emirate.name })}</span>
        </div>
      </div>
    );
  }

  if (error || !weather) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-slate-600">
        <p className="mb-3">{t('weather.load_failed')}</p>
        <button onClick={fetchWeather} className="text-teal-800 text-sm hover:underline">
          {t('spots.try_again')}
        </button>
      </div>
    );
  }

  const c = weather.current;
  const wDesc = describeWeatherCode(c.weather_code);
  const code = c.weather_code;
  const SkyIcon = code === 0 ? Sun : code <= 2 ? CloudSun : code === 3 ? Cloud : code <= 49 ? CloudFog : code <= 59 ? CloudDrizzle : code <= 79 ? CloudRain : code <= 84 ? CloudRainWind : CloudLightning;
  const waveH = marine?.current?.wave_height ?? 0;
  const score = calcFishingScore({
    weatherCode: c.weather_code,
    windSpeed: c.wind_speed_10m,
    waveHeight: waveH,
    humidity: c.relative_humidity_2m,
  });
  const { label: sLabel, color: sColor } = scoreLabel(score);

  return (
    <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-slate-200 flex items-start justify-between">
        <div>
          <SkyIcon className="mb-2 h-9 w-9 text-[#23675e]" strokeWidth={1.4} aria-hidden="true" />
          <div className="text-3xl font-bold text-[#15313f]">{Math.round(c.temperature_2m)}°C</div>
          <div className="text-slate-600 text-sm mt-1">{t(`weather.sky_${wDesc.label.toLowerCase().replace(/[^a-z]+/g, '_')}`)}</div>
        </div>
        <div className="text-end">
          <div className="text-xs text-slate-600 mb-1">{t('weather.score')}</div>
          <div className={`text-4xl font-extrabold ${sColor}`}>{score}</div>
          <div className={`text-sm font-semibold ${sColor}`}>{t(`bite.label_${sLabel.toLowerCase()}`)}</div>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-white">
        {[
          {
            icon: Wind,
            label: t('weather.wind'),
            value: `${Math.round(c.wind_speed_10m)} km/h ${t(`weather.dir_${windDirection(c.wind_direction_10m).toLowerCase()}`)}`,
          },
          {
            icon: Droplets,
            label: t('weather.humidity'),
            value: `${c.relative_humidity_2m}%`,
          },
          {
            icon: Eye,
            label: t('weather.visibility'),
            value: `${(c.visibility / 1000).toFixed(1)} km`,
          },
          {
            icon: Gauge,
            label: t('weather.pressure'),
            value: `${Math.round(c.pressure_msl)} hPa`,
          },
          {
            icon: Waves,
            label: t('weather.wave_height'),
            value: marine ? `${marine.current.wave_height?.toFixed(1) ?? '—'} m` : '—',
          },
          {
            icon: Thermometer,
            label: t('weather.sea_temp'),
            value: marine
              ? `${Math.round(marine.current.sea_surface_temperature ?? 0)}°C`
              : '—',
          },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="bg-white p-4 flex items-center gap-3">
            <Icon className="w-4 h-4 text-teal-800 shrink-0" />
            <div>
              <div className="text-xs text-slate-600">{label}</div>
              <div className="text-sm text-[#15313f] font-medium">{value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Sunrise / Sunset */}
      <div className="p-4 flex items-center justify-between border-t border-slate-200">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Sunrise className="w-4 h-4 text-yellow-800" />
          <span>{t('weather.sunrise', { time: formatTime(weather.daily.sunrise[0], loc) })}</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Sunset className="w-4 h-4 text-orange-700" />
          <span>{t('weather.sunset', { time: formatTime(weather.daily.sunset[0], loc) })}</span>
        </div>
      </div>

      {lastUpdated && (
        <div className="px-4 pb-3 flex items-center justify-between">
          <span className="text-xs text-slate-600">
            {t('weather.updated', { time: lastUpdated.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }) })}
          </span>
          <button
            onClick={fetchWeather}
            className="flex items-center gap-1 text-xs text-slate-600 hover:text-teal-800 transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
            {t('weather.refresh')}
          </button>
        </div>
      )}
    </div>
  );
}
