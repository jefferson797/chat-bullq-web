'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlarmClock, CheckCircle2, Clock, Copy, ExternalLink, Flame, MessageSquareWarning,
  Moon, Radar, Snowflake, Sparkles, UserX, Users,
} from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { useOrgId } from '@/hooks/use-org-query-key';
import { useAuthStore } from '@/stores/auth-store';
import {
  radarAtendimentoService,
  type AlertaAtendimento,
  type Gravidade,
  type TipoAlerta,
  type VendedorRadar,
} from '@/features/dashboard/services/radar-atendimento.service';

function duracao(min: number | null | undefined): string {
  if (min == null) return '—';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h < 24) return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
  const d = Math.floor(h / 24);
  return `${d} ${d === 1 ? 'dia' : 'dias'}`;
}

const TIPO: Record<TipoAlerta, { rotulo: string; icon: React.ElementType }> = {
  LEAD_SEM_RESPOSTA: { rotulo: 'Lead novo', icon: Flame },
  ESPERANDO: { rotulo: 'Esperando resposta', icon: AlarmClock },
  SEM_DONO: { rotulo: 'Sem vendedor', icon: UserX },
  ESFRIOU: { rotulo: 'Esfriou', icon: Snowflake },
};

const GRAV: Record<Gravidade, { borda: string; selo: string; rotulo: string }> = {
  critico: { borda: 'border-l-red-500', selo: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30', rotulo: 'Urgente' },
  atencao: { borda: 'border-l-amber-400', selo: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30', rotulo: 'Atenção' },
  info: { borda: 'border-l-sky-400', selo: 'bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30', rotulo: 'Follow-up' },
};

type Filtro = 'todos' | 'criticos' | 'leads' | 'semdono' | 'esfriou';
const FILTROS: { k: Filtro; rotulo: string; ok: (a: AlertaAtendimento) => boolean }[] = [
  { k: 'todos', rotulo: 'Tudo', ok: () => true },
  { k: 'criticos', rotulo: 'Urgentes', ok: (a) => a.gravidade === 'critico' },
  { k: 'leads', rotulo: 'Leads novos', ok: (a) => a.tipo === 'LEAD_SEM_RESPOSTA' },
  { k: 'semdono', rotulo: 'Sem vendedor', ok: (a) => a.tipo === 'SEM_DONO' },
  { k: 'esfriou', rotulo: 'Esfriaram', ok: (a) => a.tipo === 'ESFRIOU' },
];

/** "16:40" se foi hoje; "ontem 16:40"; senão "sex 16:40" (até 6 dias) ou "12/12 16:40". */
function quando(iso: string): string {
  const d = new Date(iso);
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dia = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dias = Math.round((dia(new Date()) - dia(d)) / 86_400_000);
  if (dias <= 0) return hora;
  if (dias === 1) return `ontem ${hora}`;
  if (dias < 7) return `${d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')} ${hora}`;
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hora}`;
}

async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    toast.success('Recado copiado — é só colar no WhatsApp da vendedora');
  } catch {
    toast.error('Não deu para copiar — selecione o texto');
  }
}

export default function RadarAtendimentoPage() {
  const orgId = useOrgId();
  const { organizations, activeOrgId } = useAuthStore();
  const org = organizations.find((o) => o.id === activeOrgId);
  const podeVer = org?.role === 'OWNER' || org?.role === 'ADMIN';
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [vendedorId, setVendedorId] = useState<string | null>(null);

  const { data, isLoading, isError, dataUpdatedAt } = useQuery({
    queryKey: ['radar-atendimento', orgId],
    queryFn: radarAtendimentoService.get,
    refetchInterval: 30_000,
    enabled: podeVer,
  });

  const alertas = useMemo(() => {
    const f = FILTROS.find((x) => x.k === filtro)!;
    return (data?.alertas ?? []).filter((a) => f.ok(a) && (!vendedorId || a.vendedor?.id === vendedorId));
  }, [data, filtro, vendedorId]);

  if (!podeVer) {
    return (
      <div className="p-8 text-sm text-zinc-500">O Radar do atendimento é só para o dono e administradores da empresa.</div>
    );
  }

  const r = data?.resumo;
  const vendSel = data?.vendedores.find((v) => v.id === vendedorId);

  return (
    // A área de conteúdo do layout tem altura fixa: a página rola por conta própria (igual Stories/Automações).
    <div className="h-full overflow-y-auto">
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-zinc-900 dark:text-white">
            <Radar className="h-6 w-6 text-primary" /> Radar do atendimento
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {org?.name} · conversas que pedem um toque agora — leia o card e mande o recado para a vendedora.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-500">
          {data && !data.expedienteAberto && (
            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              <Moon className="h-3.5 w-3.5" /> fora do expediente — a espera não está contando
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            ao vivo · {dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—'}
          </span>
        </div>
      </header>

      {isError && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Não foi possível carregar o radar. Tente de novo em instantes.</p>
      )}

      {/* Resumo */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          icon={AlarmClock}
          rotulo="Esperando resposta"
          valor={r ? String(r.esperandoAgora) : '…'}
          detalhe={r ? (r.criticos ? `${r.criticos} urgente${r.criticos > 1 ? 's' : ''}` : 'nenhum urgente') : ''}
          tom={r?.criticos ? 'red' : r?.esperandoAgora ? 'amber' : 'green'}
        />
        <Kpi
          icon={Flame}
          rotulo="Leads novos sem resposta"
          valor={r ? String(r.leadsSemResposta) : '…'}
          detalhe={r?.semDono ? `${r.semDono} sem vendedor` : 'todos com vendedor'}
          tom={r?.leadsSemResposta ? 'red' : 'green'}
        />
        <Kpi icon={Clock} rotulo="Maior espera agora" valor={r ? duracao(r.maiorEsperaMin) : '…'} detalhe="em horário de atendimento" tom={r && (r.maiorEsperaMin ?? 0) >= 60 ? 'red' : r && (r.maiorEsperaMin ?? 0) >= 15 ? 'amber' : 'green'} />
        <Kpi
          icon={Sparkles}
          rotulo="1ª resposta hoje"
          valor={r ? duracao(r.primeiraRespostaHojeMin) : '…'}
          detalhe={r ? `mediana · ${r.conversasHoje} conversa${r.conversasHoje === 1 ? '' : 's'} hoje` : ''}
          tom="navy"
        />
      </section>

      {/* Vendedores */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            <Users className="h-4 w-4 text-zinc-400" /> Por vendedor
          </h2>
          {vendedorId && (
            <button onClick={() => setVendedorId(null)} className="text-xs font-medium text-primary hover:underline">
              ver todos
            </button>
          )}
        </div>
        {isLoading ? (
          <Esqueleto n={3} h="h-28" />
        ) : !data?.vendedores.length ? (
          <p className="rounded-xl border border-dashed border-zinc-200 p-5 text-sm text-zinc-400 dark:border-zinc-800">Ninguém atendeu hoje ainda.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {data.vendedores.map((v) => (
              <CardVendedor key={v.id} v={v} ativo={vendedorId === v.id} onClick={() => setVendedorId(vendedorId === v.id ? null : v.id)} />
            ))}
          </div>
        )}
      </section>

      {/* Alertas */}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            <MessageSquareWarning className="h-4 w-4 text-zinc-400" /> Precisa de um toque
            {vendSel && <span className="font-normal text-zinc-500">· {vendSel.nome}</span>}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {FILTROS.map((f) => {
              const n = (data?.alertas ?? []).filter((a) => f.ok(a) && (!vendedorId || a.vendedor?.id === vendedorId)).length;
              return (
                <button
                  key={f.k}
                  onClick={() => setFiltro(f.k)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    filtro === f.k
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                      : 'bg-white text-zinc-600 ring-1 ring-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700'
                  }`}
                >
                  {f.rotulo} <span className="ml-0.5 opacity-60">{n}</span>
                </button>
              );
            })}
          </div>
        </div>

        {isLoading ? (
          <Esqueleto n={6} h="h-52" />
        ) : alertas.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/50 py-14 text-center dark:border-emerald-500/20 dark:bg-emerald-500/5">
            <CheckCircle2 className="h-10 w-10 text-emerald-500" />
            <p className="mt-3 font-medium text-emerald-800 dark:text-emerald-300">Tudo em dia por aqui 🎉</p>
            <p className="mt-1 text-sm text-emerald-700/70 dark:text-emerald-300/60">Ninguém esperando resposta além do combinado.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {alertas.map((a) => (
              <CardAlerta key={`${a.tipo}:${a.conversationId}`} a={a} />
            ))}
          </div>
        )}
      </section>

      {data && (
        <p className="text-[11px] text-zinc-400">
          Réguas: lead novo — atenção com {data.regras.lead.atencao} min, urgente com {data.regras.lead.critico} min · cliente esperando — atenção com{' '}
          {data.regras.esperando.atencao} min, urgente com {data.regras.esperando.critico} min · esfriou — {data.regras.esfriouDias.de} a{' '}
          {data.regras.esfriouDias.ate} dias sem resposta do cliente. Conta só o horário de atendimento (Respostas automáticas), sem o almoço.
        </p>
      )}
    </div>
    </div>
  );
}

const TOM = {
  red: { icone: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400', valor: 'text-red-600 dark:text-red-400' },
  amber: { icone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400', valor: 'text-amber-600 dark:text-amber-400' },
  green: { icone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400', valor: 'text-zinc-900 dark:text-white' },
  navy: { icone: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300', valor: 'text-zinc-900 dark:text-white' },
};

function Kpi({ icon: Icon, rotulo, valor, detalhe, tom }: { icon: React.ElementType; rotulo: string; valor: string; detalhe: string; tom: keyof typeof TOM }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">{rotulo}</span>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${TOM[tom].icone}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className={`mt-2 text-3xl font-bold tabular-nums ${TOM[tom].valor}`}>{valor}</p>
      <p className="mt-0.5 text-xs text-zinc-500">{detalhe}</p>
    </div>
  );
}

function CardVendedor({ v, ativo, onClick }: { v: VendedorRadar; ativo: boolean; onClick: () => void }) {
  const cor = v.situacao === 'critico' ? 'ring-red-400' : v.situacao === 'atencao' ? 'ring-amber-400' : 'ring-emerald-400';
  const selo =
    v.situacao === 'critico'
      ? { t: 'Precisa de você', c: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300' }
      : v.situacao === 'atencao'
        ? { t: 'Atenção', c: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300' }
        : { t: 'Em dia', c: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' };
  return (
    <button
      onClick={onClick}
      className={`rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:shadow-md dark:bg-zinc-900 ${
        ativo ? 'border-zinc-900 ring-2 ring-zinc-900/10 dark:border-white' : 'border-zinc-200 dark:border-zinc-800'
      }`}
    >
      <div className="flex items-center gap-3">
        <Avatar src={v.avatarUrl} initials={v.nome.slice(0, 2).toUpperCase()} className={`size-10 ring-2 ring-offset-2 dark:ring-offset-zinc-900 ${cor}`} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-zinc-900 dark:text-white">{v.nome}</p>
          <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${selo.c}`}>{selo.t}</span>
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
        <div>
          <dt className="text-zinc-400">Esperando</dt>
          <dd className={`text-base font-semibold tabular-nums ${v.esperando ? 'text-zinc-900 dark:text-white' : 'text-zinc-300 dark:text-zinc-600'}`}>{v.esperando}</dd>
        </div>
        <div>
          <dt className="text-zinc-400">Maior espera</dt>
          <dd className="text-base font-semibold tabular-nums text-zinc-900 dark:text-white">{duracao(v.maiorEsperaMin)}</dd>
        </div>
        <div>
          <dt className="text-zinc-400">Leads sem resposta</dt>
          <dd className={`font-semibold tabular-nums ${v.leadsSemResposta ? 'text-red-600' : 'text-zinc-300 dark:text-zinc-600'}`}>{v.leadsSemResposta}</dd>
        </div>
        <div>
          <dt className="text-zinc-400">Hoje</dt>
          <dd className="font-medium text-zinc-700 dark:text-zinc-300">
            {v.conversasHoje} conv. · 1ª resp. {duracao(v.primeiraRespostaHojeMin)}
          </dd>
        </div>
      </dl>
    </button>
  );
}

function CardAlerta({ a }: { a: AlertaAtendimento }) {
  const T = TIPO[a.tipo];
  const G = GRAV[a.gravidade];
  return (
    <article className={`flex flex-col rounded-2xl border border-l-4 border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 ${G.borda}`}>
      <div className="flex items-start justify-between gap-2">
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${G.selo}`}>
          <T.icon className="h-3 w-3" /> {T.rotulo} · {G.rotulo}
        </span>
        <span className="text-[11px] tabular-nums text-zinc-400" title={new Date(a.desde).toLocaleString('pt-BR')}>
          desde {quando(a.desde)}
        </span>
      </div>
      <h3 className="mt-2 text-[15px] font-semibold leading-snug text-zinc-900 dark:text-white">{a.titulo}</h3>
      <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
        <span className="font-medium text-zinc-800 dark:text-zinc-200">{a.contato.nome}</span>
        {' · '}
        {a.vendedor ? <>com {a.vendedor.nome.split(' ')[0]}</> : <span className="font-medium text-red-600">sem vendedor</span>}
      </p>
      <blockquote className="mt-3 line-clamp-3 rounded-xl bg-zinc-50 px-3 py-2 text-[13px] text-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-300">
        {a.tipo === 'ESFRIOU' ? <span className="mr-1 text-zinc-400">nós:</span> : <span className="mr-1 text-zinc-400">cliente:</span>}
        {a.ultimaMensagem}
      </blockquote>
      <div className="mt-3 rounded-xl border border-dashed border-zinc-200 p-3 dark:border-zinc-700">
        <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">Recado para a vendedora</p>
        <p className="mt-1 text-[13px] text-zinc-800 dark:text-zinc-200">{a.recado}</p>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          onClick={() => copiar(a.recado)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Copy className="h-3.5 w-3.5" /> Copiar recado
        </button>
        <Link
          href={`/inbox?conversationId=${a.conversationId}`}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-50 dark:text-zinc-300 dark:ring-zinc-700 dark:hover:bg-zinc-800"
        >
          <ExternalLink className="h-3.5 w-3.5" /> Abrir conversa
        </Link>
      </div>
    </article>
  );
}

function Esqueleto({ n, h }: { n: number; h: string }) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className={`${h} animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800`} />
      ))}
    </div>
  );
}

