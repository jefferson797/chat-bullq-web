'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Star, Loader2, CheckCircle2 } from 'lucide-react';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1';

type Phase = 'form' | 'sending' | 'done' | 'already';

/** Pergunta extra configurada pela empresa (Organization.settings.csat.questions). */
interface Pergunta {
  id: string;
  label: string;
  type: 'choice' | 'multi' | 'text';
  options?: string[];
  required?: boolean;
}

export default function AvaliarPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token;

  const [score, setScore] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [phase, setPhase] = useState<Phase>('form');
  const [error, setError] = useState<string | null>(null);
  const [brand, setBrand] = useState<{ orgName: string | null; logoUrl: string | null }>({ orgName: null, logoUrl: null });
  const [perguntas, setPerguntas] = useState<Pergunta[]>([]);
  const [respostas, setRespostas] = useState<Record<string, string | string[]>>({});
  const responder = (id: string, v: string | string[]) => {
    setRespostas((r) => ({ ...r, [id]: v }));
    setError(null);
  };

  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/ratings/public/${token}/branding`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const b = j?.data ?? j;
        if (b && (b.orgName || b.logoUrl)) setBrand({ orgName: b.orgName ?? null, logoUrl: b.logoUrl ?? null });
        if (Array.isArray(b?.questions)) setPerguntas(b.questions);
      })
      .catch(() => undefined);
  }, [token]);

  const submit = async () => {
    if (score < 1) {
      setError('Toque em uma estrela pra dar sua nota 🙂');
      return;
    }
    const faltando = perguntas.find((q) => {
      const v = respostas[q.id];
      return q.required && (v == null || v === '' || (Array.isArray(v) && v.length === 0));
    });
    if (faltando) {
      setError(`Responda: ${faltando.label}`);
      return;
    }
    setError(null);
    setPhase('sending');
    try {
      const resp = await fetch(`${API_URL}/ratings/public/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          score,
          comment: comment.trim() || undefined,
          ...(perguntas.length ? { answers: respostas } : {}),
        }),
      });
      if (resp.ok) {
        setPhase('done');
        return;
      }
      const data = await resp.json().catch(() => ({}));
      const msg: string = Array.isArray(data?.message)
        ? data.message[0]
        : data?.message || '';
      if (resp.status === 400 && /already/i.test(msg)) {
        setPhase('already');
        return;
      }
      if (resp.status === 404) {
        setError('Link de avaliação inválido ou expirado.');
        setPhase('form');
        return;
      }
      if (resp.status === 400 && msg) {
        setError(msg);
        setPhase('form');
        return;
      }
      setError('Não foi possível enviar. Tente de novo em instantes.');
      setPhase('form');
    } catch {
      setError('Sem conexão. Verifique sua internet e tente de novo.');
      setPhase('form');
    }
  };

  const stars = [1, 2, 3, 4, 5];
  const active = hover || score;
  const LABELS: Record<number, string> = {
    1: 'Péssimo',
    2: 'Ruim',
    3: 'Ok',
    4: 'Bom',
    5: 'Excelente',
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-100 p-4 dark:bg-zinc-950">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900 sm:p-8">
        {(brand.logoUrl || brand.orgName) && (
          <div className="mb-5 flex flex-col items-center gap-2">
            {brand.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.logoUrl} alt={brand.orgName || 'logo'} className="max-h-14 max-w-[60%] object-contain" />
            )}
            {brand.orgName && !brand.logoUrl && (
              <span className="text-lg font-bold text-zinc-800 dark:text-zinc-100">{brand.orgName}</span>
            )}
          </div>
        )}
        {phase === 'done' || phase === 'already' ? (
          <div className="flex flex-col items-center text-center">
            <CheckCircle2 className="h-14 w-14 text-emerald-500" />
            <h1 className="mt-4 text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              {phase === 'done' ? 'Obrigado pela avaliação! 🙏' : 'Você já avaliou 🙏'}
            </h1>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              {phase === 'done'
                ? 'Seu retorno ajuda a gente a melhorar cada vez mais o atendimento.'
                : 'Obrigado! Já registramos sua nota deste atendimento.'}
            </p>
          </div>
        ) : (
          <>
            <h1 className="text-center text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              Como foi seu atendimento?
            </h1>
            <p className="mt-1.5 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Toque nas estrelas pra dar sua nota. É rapidinho!
            </p>

            <div className="mt-6 flex justify-center gap-1.5">
              {stars.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-label={`${s} estrela${s > 1 ? 's' : ''}`}
                  onClick={() => {
                    setScore(s);
                    setError(null);
                  }}
                  onMouseEnter={() => setHover(s)}
                  onMouseLeave={() => setHover(0)}
                  className="p-1 transition-transform hover:scale-110"
                >
                  <Star
                    className={`h-10 w-10 ${
                      s <= active
                        ? 'fill-amber-400 text-amber-400'
                        : 'fill-transparent text-zinc-300 dark:text-zinc-600'
                    }`}
                  />
                </button>
              ))}
            </div>
            <p className="mt-2 h-5 text-center text-sm font-medium text-amber-600 dark:text-amber-400">
              {active ? LABELS[active] : ''}
            </p>

            {perguntas.map((q) => (
              <fieldset key={q.id} className="mt-5">
                <legend className="text-sm font-medium text-zinc-800 dark:text-zinc-100">
                  {q.label}
                  {!q.required && <span className="font-normal text-zinc-400"> (opcional)</span>}
                </legend>
                {q.type === 'text' ? (
                  <textarea
                    value={(respostas[q.id] as string) ?? ''}
                    onChange={(e) => responder(q.id, e.target.value)}
                    rows={2}
                    maxLength={500}
                    className="mt-2 w-full resize-y rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                  />
                ) : (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {q.options!.map((o) => {
                      const atual = respostas[q.id];
                      const marcado = q.type === 'multi' ? Array.isArray(atual) && atual.includes(o) : atual === o;
                      return (
                        <button
                          key={o}
                          type="button"
                          aria-pressed={marcado}
                          onClick={() => {
                            if (q.type === 'multi') {
                              const lista = Array.isArray(atual) ? atual : [];
                              responder(q.id, marcado ? lista.filter((x) => x !== o) : [...lista, o]);
                            } else {
                              responder(q.id, marcado ? '' : o);
                            }
                          }}
                          className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                            marcado
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-zinc-300 text-zinc-700 hover:border-zinc-400 dark:border-zinc-600 dark:text-zinc-200'
                          }`}
                        >
                          {o}
                        </button>
                      );
                    })}
                  </div>
                )}
              </fieldset>
            ))}

            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Quer deixar um comentário? (opcional)"
              rows={3}
              maxLength={1000}
              className="mt-4 w-full resize-y rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />

            {error && (
              <p className="mt-3 text-center text-sm text-red-500">{error}</p>
            )}

            <button
              type="button"
              onClick={submit}
              disabled={phase === 'sending'}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              {phase === 'sending' && <Loader2 className="h-4 w-4 animate-spin" />}
              Enviar avaliação
            </button>
          </>
        )}
      </div>
    </div>
  );
}
