"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ToolSignal } from "@/lib/analytics/backend/analytics-service";

interface Summary {
  onlineNow: number;
  visitorsToday: number;
  sessionsToday: number;
  pageViewsToday: number;
  visitorsThisMonth: number;
  sessionsThisMonth: number;
  pageViewsThisMonth: number;
  visitorsThisYear: number;
  sessionsThisYear: number;
  pageViewsThisYear: number;
  onlineWindowMinutes: number;
  generatedAt: string;
}
interface TopPage {
  path: string;
  views: number;
}
interface RecentVisit {
  time: string;
  path: string;
  userType: "logged" | "anonymous";
}
interface ApiResult<T> {
  configured?: boolean;
  data?: T;
  error?: string;
}

const REFRESH_MS = 60_000;
const number = new Intl.NumberFormat("pt-BR");

async function load<T>(url: string): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, { cache: "no-store" });
    const body = (await response.json()) as ApiResult<T>;
    if (!response.ok && !body.error) return { error: "Não foi possível carregar." };
    return body;
  } catch {
    return { error: "Não foi possível carregar." };
  }
}

function Card({ label, value, hint, highlight }: { label: string; value: number | null; hint?: string; highlight?: boolean }) {
  return (
    <div className={`rounded-lg border p-4 ${highlight ? "border-teal-700 bg-teal-50/60" : "border-zinc-200"}`}>
      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-zinc-900">{value === null ? "—" : number.format(value)}</p>
      {hint ? <p className="mt-1 text-xs text-zinc-500">{hint}</p> : null}
    </div>
  );
}

/** Painel de acessos (PostHog), com totais por dia, mês e ano atuais. */
export function AnalyticsDashboard() {
  const [summary, setSummary] = useState<ApiResult<Summary> | null>(null);
  const [pages, setPages] = useState<ApiResult<TopPage[]> | null>(null);
  const [recent, setRecent] = useState<ApiResult<RecentVisit[]> | null>(null);
  const [tools, setTools] = useState<ApiResult<ToolSignal[]> | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = useCallback(async () => {
    const [s, p, r, t] = await Promise.all([
      load<Summary>("/api/admin/analytics/summary"),
      load<TopPage[]>("/api/admin/analytics/pages"),
      load<RecentVisit[]>("/api/admin/analytics/recent"),
      load<ToolSignal[]>("/api/admin/analytics/tools"),
    ]);
    setSummary(s);
    setPages(p);
    setRecent(r);
    setTools(t);
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    // Atualiza a cada 60 s, só com a aba visível.
    timer.current = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, REFRESH_MS);
    return () => {
      clearTimeout(first);
      if (timer.current) clearInterval(timer.current);
    };
  }, [refresh]);

  if (summary && summary.configured === false) {
    return (
      <p className="rounded-md border border-dashed border-zinc-300 p-4 text-sm text-zinc-700">
        Analytics ainda não configurado. Defina <code>POSTHOG_PERSONAL_API_KEY</code> e <code>POSTHOG_PROJECT_ID</code> no servidor (veja docs/analytics.md).
      </p>
    );
  }

  const s = summary?.data;
  const topPages = pages?.data ?? [];
  const visits = recent?.data ?? [];
  const failed = summary?.error || pages?.error || recent?.error;

  return (
    <div className="space-y-6">
      {failed ? (
        <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {summary?.error ?? pages?.error ?? recent?.error}
        </p>
      ) : null}

      <div className="max-w-sm">
        <Card label="Online agora" value={s?.onlineNow ?? null} hint={`últimos ${s?.onlineWindowMinutes ?? 5} min`} highlight />
      </div>
      {[
        { title: "Hoje", hint: "Desde o início do dia", visitors: s?.visitorsToday, sessions: s?.sessionsToday, views: s?.pageViewsToday },
        { title: "Este mês", hint: "Desde o primeiro dia do mês atual", visitors: s?.visitorsThisMonth, sessions: s?.sessionsThisMonth, views: s?.pageViewsThisMonth },
        { title: "Este ano", hint: "Desde 1º de janeiro do ano atual", visitors: s?.visitorsThisYear, sessions: s?.sessionsThisYear, views: s?.pageViewsThisYear },
      ].map((period) => (
        <section key={period.title} aria-label={`Acessos — ${period.title}`}>
          <h2 className="text-base font-semibold text-zinc-900">{period.title}</h2>
          <p className="mt-1 text-xs text-zinc-500">{period.hint}</p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card label="Visitantes" value={period.visitors ?? null} />
            <Card label="Sessões" value={period.sessions ?? null} />
            <Card label="Visualizações" value={period.views ?? null} />
          </div>
        </section>
      ))}
      <p className="text-xs text-zinc-500">
        Visitantes são contados uma vez em cada período; visualizações contam as páginas acessadas.
        Os períodos seguem o fuso do projeto no PostHog e consideram o histórico disponível.
      </p>
      <p className="text-xs text-zinc-500">Atualiza sozinho a cada 60 segundos. Dados do PostHog (cache de até 1 minuto).</p>

      <section className="rounded-lg border border-zinc-200 p-4">
        <h2 className="text-base font-semibold text-zinc-900">Demanda por ferramentas</h2>
        <p className="mt-1 text-xs text-zinc-500">Últimos 30 dias. Buscas identificadas apenas por assunto.</p>
        {tools?.error ? <p role="alert" className="mt-2 text-sm text-amber-800">{tools.error}</p> : (
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {([["search", "Buscas sem resultado"], ["usage", "Usos concluídos"]] as const).map(([event, title]) => {
              const items = tools?.data?.filter((signal) => signal.event === event) ?? [];
              return (
                <div key={event}>
                  <h3 className="text-sm font-semibold">{title}</h3>
                  {items.length ? (
                    <ol className="divide-y divide-zinc-100 text-sm">
                      {items.map((item) => <li key={item.label} className="flex justify-between gap-3 py-2">
                        <span>{item.label}</span><strong>{number.format(item.count)}</strong>
                      </li>)}
                    </ol>
                  ) : <p className="mt-2 text-sm text-zinc-500">{tools ? "Sem dados neste período." : "Carregando…"}</p>}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-lg border border-zinc-200 p-4">
        <h2 className="text-base font-semibold text-zinc-900">Páginas mais acessadas hoje</h2>
        {topPages.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">{pages ? "Sem acessos registrados hoje." : "Carregando…"}</p>
        ) : (
          <ol className="mt-3 divide-y divide-zinc-100 text-sm">
            {topPages.map((page, index) => (
              <li key={page.path} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 truncate text-zinc-800">
                  <span className="mr-2 text-zinc-400">{index + 1}.</span>
                  {page.path}
                </span>
                <span className="shrink-0 font-semibold text-zinc-900">{number.format(page.views)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="rounded-lg border border-zinc-200 p-4">
        <h2 className="text-base font-semibold text-zinc-900">Últimos acessos</h2>
        {visits.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">{recent ? "Nenhum acesso recente." : "Carregando…"}</p>
        ) : (
          <ul className="mt-3 divide-y divide-zinc-100 text-sm">
            {visits.map((visit, index) => (
              <li key={`${visit.time}-${index}`} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 truncate text-zinc-800">{visit.path}</span>
                <span className="shrink-0 text-xs text-zinc-500">
                  {visit.userType === "logged" ? "logado" : "anônimo"} ·{" "}
                  {new Date(visit.time).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
