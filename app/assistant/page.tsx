'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Send, RefreshCw, Waves, Wind, Thermometer, LogIn, BookOpen, MessageCircle } from 'lucide-react';
import { EMIRATES, calcFishingScore, describeWeatherCode } from '@/lib/emirates';
import { getSupabase } from '@/lib/supabase';
import { useT } from '@/components/I18nProvider';

const MAX_INPUT_CHARS = 2000;

interface Message { role: 'user' | 'assistant'; content: string }
interface Weather  { temp: number; wind: number; description: string; wave: number; score: number }

const SUGGESTION_KEYS = ['chat.suggest_kingfish', 'chat.suggest_bait', 'chat.suggest_tonight', 'chat.suggest_rules', 'chat.suggest_beginners', 'chat.suggest_fujairah'];

export default function AssistantPage() {
  const { t, dir, locale } = useT();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedEmirate, setSelectedEmirate] = useState(EMIRATES[0]);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [weatherError, setWeatherError] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const sb = getSupabase();
    sb.auth.getSession().then(({ data: { session } }) => {
      setToken(session?.access_token ?? null);
      setAuthChecked(true);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      setToken(session?.access_token ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setWeatherError(false);
    fetch(`/api/weather?lat=${selectedEmirate.latitude}&lon=${selectedEmirate.longitude}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`weather ${r.status}`))))
      .then((data) => {
        if (cancelled) return;
        const c = data.weather?.current;
        if (!c) return;
        const wave = data.marine?.current?.wave_height ?? 0;
        const score = calcFishingScore({
          weatherCode: c.weather_code,
          windSpeed: c.wind_speed_10m,
          waveHeight: wave,
          humidity: c.relative_humidity_2m,
        });
        setWeather({
          temp: Math.round(c.temperature_2m),
          wind: Math.round(c.wind_speed_10m),
          description: describeWeatherCode(c.weather_code).label,
          wave,
          score,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn('[assistant] weather fetch failed:', err);
        setWeather(null);
        setWeatherError(true);
      });
    return () => { cancelled = true; };
  }, [selectedEmirate]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading || !token) return;
    if (trimmed.length > MAX_INPUT_CHARS) return;
    const userMsg: Message = { role: 'user', content: trimmed };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          // The assistant replies in the reader's language.
          'X-App-Language': locale,
        },
        body: JSON.stringify({ messages: newMessages, weather }),
      });

      // Auth/validation/rate-limit errors come back as JSON, not a stream.
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const msg = data.allowanceUsed
          ? t(data.premiumRequired ? 'chat.allowance_free' : 'chat.allowance_premium', { n: data.allowance ?? 10 })
          : res.status === 429
            ? t('chat.rate_limited', { s: data.retryAfterSec ?? 60 })
            : data.error || t('chat.connect_error');
        setMessages((m) => [...m, { role: 'assistant', content: msg }]);
        return;
      }

      if (!res.body) throw new Error('No response body');

      // Push an empty assistant message and append text deltas as they arrive.
      setMessages((m) => [...m, { role: 'assistant', content: '' }]);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((m) => {
          const next = m.slice();
          const last = next[next.length - 1];
          if (last && last.role === 'assistant') {
            next[next.length - 1] = { ...last, content: acc };
          }
          return next;
        });
      }
    } catch {
      setMessages((m) => [...m, { role: 'assistant', content: t('chat.connect_error') }]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(input); }
  }

  if (authChecked && !token) {
    return (
      <div dir={dir} className="min-h-screen pt-14 flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center bg-white border border-slate-200 rounded-2xl p-8">
          <div className="w-12 h-12 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center mx-auto mb-4">
            <MessageCircle className="w-6 h-6 text-teal-800" />
          </div>
          <h1 className="text-[#15313f] font-serif tracking-tight text-lg mb-2">{t('chat.signin_title')}</h1>
          <p className="text-slate-600 text-sm mb-6">
            {t('chat.signin_body')}
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#23675e] hover:bg-[#174e47] text-white text-sm font-semibold transition-colors"
          >
            <LogIn className="w-4 h-4 rtl:-scale-x-100" />
            {t('chat.signin_button')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div dir={dir} className="min-h-screen pt-14 flex flex-col">
      {/* Header */}
      <div className="border-b border-slate-200 bg-white px-4 py-4">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center">
                <MessageCircle className="w-4 h-4 text-teal-800" />
              </div>
              <div>
                <h1 className="font-serif tracking-tight text-[#15313f] text-sm">{t('chat.title')}</h1>
                <p className="text-slate-600 text-xs">{t('chat.subtitle')}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {EMIRATES.map((em) => (
                <button key={em.slug} onClick={() => setSelectedEmirate(em)}
                  className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${selectedEmirate.slug === em.slug ? 'bg-[#23675e] border-teal-700 text-white' : 'border-slate-300 text-slate-600 hover:border-teal-500/40 hover:text-[#15313f]'}`}>
                  {em.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          {/* Weather context bar */}
          {weather && (
            <div className="flex items-center gap-4 p-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-600">
              <span className="font-medium text-[#15313f]">{selectedEmirate.name}</span>
              <span className="flex items-center gap-1"><Thermometer className="w-3 h-3 text-teal-800" />{weather.temp}°C</span>
              <span className="flex items-center gap-1"><Wind className="w-3 h-3 text-teal-800" />{weather.wind} km/h</span>
              <span className="flex items-center gap-1"><Waves className="w-3 h-3 text-teal-800" />{weather.wave}m</span>
              <span className={`ms-auto font-bold ${weather.score >= 70 ? 'text-teal-800' : weather.score >= 50 ? 'text-yellow-800' : 'text-red-700'}`}>
                {t('chat.score', { score: weather.score })}
              </span>
            </div>
          )}
          {weatherError && !weather && (
            <div className="p-2.5 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-xs text-yellow-800">
              {t('chat.weather_error')}
            </div>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div
          className="max-w-3xl mx-auto space-y-4"
          role="log"
          aria-live="polite"
          aria-label={t('chat.conversation_aria')}
        >
          {messages.length === 0 && (
            <div className="text-center py-8">
              <BookOpen className="w-12 h-12 text-teal-800 mx-auto mb-4" />
              <p className="text-[#15313f] font-semibold mb-1">{t('chat.empty_title')}</p>
              <p className="text-slate-600 text-sm mb-8">{t('chat.empty_body')}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SUGGESTION_KEYS.map((k) => t(k)).map((s) => (
                  <button key={s} onClick={() => sendMessage(s)}
                    className="text-start px-4 py-3 rounded-xl bg-white border border-slate-200 hover:border-teal-500/40 text-slate-700 hover:text-[#15313f] text-sm transition-all">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'assistant' && (
                <div className="w-7 h-7 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center me-2 mt-1 shrink-0">
                  <MessageCircle className="w-3.5 h-3.5 text-teal-800" />
                </div>
              )}
              <div dir="auto" className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-[#23675e] text-white rounded-ee-sm'
                  : 'bg-white border border-slate-200 text-slate-800 rounded-es-sm'
              }`}>
                {m.content}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start" aria-label={t('chat.typing_aria')}>
              <div className="w-7 h-7 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center me-2 shrink-0">
                <MessageCircle className="w-3.5 h-3.5 text-teal-800" />
              </div>
              <div className="px-4 py-3 rounded-2xl bg-white border border-slate-200 rounded-es-sm">
                <RefreshCw className="w-4 h-4 text-teal-800 animate-spin" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Input */}
      <div className="border-t border-slate-200 bg-white px-4 py-4">
        <div className="max-w-3xl mx-auto flex gap-3 items-end">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value.slice(0, MAX_INPUT_CHARS))}
            onKeyDown={handleKeyDown}
            rows={1}
            maxLength={MAX_INPUT_CHARS}
            dir="auto"
            aria-label={t('chat.ask_aria')}
            placeholder={t('chat.placeholder')}
            className="flex-1 bg-white border border-slate-300 focus:border-teal-700 rounded-xl px-4 py-3 text-[#15313f] placeholder-slate-500 outline-none text-sm resize-none"
            style={{ maxHeight: '120px' }}
          />
          <button
            onClick={() => sendMessage(input)}
            disabled={loading || !input.trim() || !token}
            aria-label={t('chat.send_aria')}
            className="w-11 h-11 rounded-xl bg-[#23675e] hover:bg-[#174e47] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center transition-colors shrink-0"
          >
            <Send className="w-4 h-4 text-white rtl:-scale-x-100" />
          </button>
        </div>
        <p className="text-center text-slate-600 text-xs mt-2">{t('chat.enter_hint')}</p>
      </div>
    </div>
  );
}
