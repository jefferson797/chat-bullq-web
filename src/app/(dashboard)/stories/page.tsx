'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleDashed, ImageIcon, Loader2, Send, Type, Video, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { inboxService } from '@/features/inbox/services/inbox.service';
import {
  statusPostsService,
  STATUS_COLORS,
  STATUS_FONTS,
  type StatusPost,
  type StatusPostType,
} from '@/features/status-posts/services/status-posts.service';
import { useOrgId } from '@/hooks/use-org-query-key';

const DEFAULT_MAX_RECIPIENTS = 500;

const inputCls =
  'w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100';
const labelCls = 'mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400';

export default function StoriesPage() {
  const qc = useQueryClient();
  const orgId = useOrgId();
  const fileRef = useRef<HTMLInputElement>(null);

  const [type, setType] = useState<StatusPostType>('IMAGE');
  const [channelId, setChannelId] = useState('');
  const [text, setText] = useState('');
  const [color, setColor] = useState(19);
  const [font, setFont] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [maxRecipients, setMaxRecipients] = useState(DEFAULT_MAX_RECIPIENTS);
  const [posting, setPosting] = useState(false);

  const { data: channels = [], isLoading: loadingChannels } = useQuery({
    queryKey: ['status-channels', orgId],
    queryFn: statusPostsService.channels,
  });
  const { data: posts = [] } = useQuery({
    queryKey: ['status-posts', orgId],
    queryFn: statusPostsService.list,
  });

  useEffect(() => {
    if (!channelId && channels.length > 0) setChannelId(channels[0].id);
  }, [channels, channelId]);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pickFile = (f: File | null) => {
    if (!f) return;
    if (f.type.startsWith('image/')) setType('IMAGE');
    else if (f.type.startsWith('video/')) setType('VIDEO');
    else {
      toast.error('Escolha uma foto ou um vídeo.');
      return;
    }
    setFile(f);
  };

  const reset = () => {
    setText('');
    setFile(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const canPost =
    !!channelId && !posting && (type === 'TEXT' ? text.trim().length > 0 : !!file);

  const handlePost = async () => {
    if (!canPost) return;
    setPosting(true);
    try {
      let mediaUrl: string | undefined;
      if (type !== 'TEXT' && file) {
        const up = await inboxService.uploadMedia(file);
        mediaUrl = up.url;
      }
      await statusPostsService.create({
        channelId,
        type,
        text: text.trim() || undefined,
        mediaUrl,
        backgroundColor: type === 'TEXT' ? color : undefined,
        font: type === 'TEXT' ? font : undefined,
        maxRecipients,
      });
      toast.success('Story publicado no WhatsApp!');
      reset();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Não foi possível publicar');
    } finally {
      setPosting(false);
      qc.invalidateQueries({ queryKey: ['status-posts'] });
    }
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <header className="border-b border-zinc-200 px-4 py-4 sm:px-6 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <CircleDashed className="h-5 w-5 text-emerald-500" />
          <div>
            <h1 className="text-lg font-semibold">Stories</h1>
            <p className="text-xs text-zinc-500">
              Publique no status do WhatsApp — aparece pra quem tem o número salvo na agenda.
            </p>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-5xl gap-6 p-4 sm:p-6 lg:grid-cols-[1fr_280px]">
        <section className="space-y-4 rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          {!loadingChannels && channels.length === 0 && (
            <div className="flex items-start gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              Nenhum número conectado pela Zappfy. Stories não funcionam na API oficial do WhatsApp (Meta).
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Número que publica</label>
              <select className={inputCls} value={channelId} onChange={(e) => setChannelId(e.target.value)}>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Tipo</label>
              <div className="flex gap-1 rounded-md border border-zinc-300 p-1 dark:border-zinc-700">
                {(
                  [
                    ['IMAGE', 'Foto', ImageIcon],
                    ['VIDEO', 'Vídeo', Video],
                    ['TEXT', 'Texto', Type],
                  ] as const
                ).map(([value, label, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setType(value);
                      if (value === 'TEXT') setFile(null);
                    }}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded px-2 py-1.5 text-sm ${
                      type === value
                        ? 'bg-primary text-primary-foreground'
                        : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {type !== 'TEXT' && (
            <div>
              <label className={labelCls}>{type === 'IMAGE' ? 'Foto' : 'Vídeo'}</label>
              <input
                ref={fileRef}
                type="file"
                accept={type === 'IMAGE' ? 'image/*' : 'video/*'}
                className="block w-full text-sm text-zinc-600 file:mr-3 file:rounded-md file:border-0 file:bg-zinc-100 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-zinc-200 dark:text-zinc-300 dark:file:bg-zinc-800"
                onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
              />
            </div>
          )}

          <div>
            <label className={labelCls}>{type === 'TEXT' ? 'Texto do story' : 'Legenda (opcional)'}</label>
            <textarea
              className={`${inputCls} min-h-[90px]`}
              maxLength={656}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={type === 'TEXT' ? 'Ex: Hoje rodando 300 camisetas DTF pra formatura!' : 'Ex: Saindo do forno agora 🔥'}
            />
            <p className="mt-1 text-right text-[11px] text-zinc-400">{text.length}/656</p>
          </div>

          {type === 'TEXT' && (
            <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
              <div>
                <label className={labelCls}>Cor de fundo</label>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(STATUS_COLORS).map(([idx, hex]) => (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`Cor ${idx}`}
                      onClick={() => setColor(Number(idx))}
                      className={`h-7 w-7 rounded-full border-2 ${
                        color === Number(idx) ? 'border-primary ring-2 ring-primary/40' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className={labelCls}>Fonte</label>
                <select className={inputCls} value={font} onChange={(e) => setFont(Number(e.target.value))}>
                  {STATUS_FONTS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <details className="rounded-md border border-zinc-200 p-3 text-sm dark:border-zinc-800">
            <summary className="cursor-pointer text-zinc-600 dark:text-zinc-300">Avançado: limite de contatos</summary>
            <div className="mt-3 space-y-1">
              <input
                type="number"
                min={1}
                max={5000}
                className={`${inputCls} max-w-[160px]`}
                value={maxRecipients}
                onChange={(e) => setMaxRecipients(Math.max(1, Math.min(5000, Number(e.target.value) || 1)))}
              />
              <p className="text-xs text-zinc-500">
                O WhatsApp pode bloquear stories enviados pra muitos contatos de uma vez. Comece com {DEFAULT_MAX_RECIPIENTS} e aumente aos poucos.
              </p>
            </div>
          </details>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handlePost}
              disabled={!canPost}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {posting ? 'Publicando…' : 'Publicar story'}
            </button>
          </div>
        </section>

        <aside className="space-y-2">
          <p className={labelCls}>Prévia</p>
          <div className="relative mx-auto aspect-[9/16] w-full max-w-[280px] overflow-hidden rounded-xl bg-zinc-900 shadow">
            {type === 'TEXT' ? (
              <div
                className="flex h-full items-center justify-center p-6 text-center text-xl font-semibold text-white"
                style={{ backgroundColor: STATUS_COLORS[color] }}
              >
                <span className="whitespace-pre-wrap break-words">{text || 'Seu texto aqui'}</span>
              </div>
            ) : preview ? (
              <>
                {type === 'IMAGE' ? (
                  <img src={preview} alt="" className="h-full w-full object-contain" />
                ) : (
                  <video src={preview} className="h-full w-full object-contain" controls muted />
                )}
                <button
                  type="button"
                  onClick={reset}
                  aria-label="Remover"
                  className="absolute right-2 top-2 rounded-full bg-black/50 p-1 text-white hover:bg-black/70"
                >
                  <X className="h-4 w-4" />
                </button>
                {text && (
                  <p className="absolute inset-x-0 bottom-0 bg-black/50 p-3 text-center text-sm text-white">{text}</p>
                )}
              </>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-zinc-400">
                Escolha {type === 'IMAGE' ? 'uma foto' : 'um vídeo'}
              </div>
            )}
          </div>
        </aside>
      </div>

      <section className="mx-auto w-full max-w-5xl px-4 pb-8 sm:px-6">
        <h2 className="mb-1 text-sm font-semibold text-zinc-700 dark:text-zinc-300">Publicados recentemente</h2>
        <p className="mb-2 text-xs text-zinc-500">
          O WhatsApp não informa quem visualizou — só para quantos contatos foi entregue e quem respondeu.
          Quem não vê o story: confira se o número está salvo na agenda do celular da empresa (e vice-versa).
        </p>
        {posts.length === 0 ? (
          <p className="text-sm text-zinc-500">Nenhum story publicado ainda.</p>
        ) : (
          <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
            {posts.map((p) => (
              <PostRow key={p.id} post={p} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

const PRIVACY_LABEL: Record<string, string> = {
  contacts: 'Meus contatos',
  contact: 'Meus contatos',
  blacklist: 'Meus contatos, exceto…',
  contact_blacklist: 'Meus contatos, exceto…',
  whitelist: 'Só compartilhar com…',
  allowlist: 'Só compartilhar com…',
};

function PostRow({ post }: { post: StatusPost }) {
  const when = new Date(post.createdAt).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  const kind = post.type === 'TEXT' ? 'Texto' : post.type === 'IMAGE' ? 'Foto' : 'Vídeo';
  return (
    <li className="flex items-center gap-3 p-3 text-sm">
      {post.type === 'IMAGE' && post.mediaUrl ? (
        <img src={post.mediaUrl} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />
      ) : (
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded text-white"
          style={{ backgroundColor: post.backgroundColor ? STATUS_COLORS[post.backgroundColor] : '#3f3f46' }}
        >
          {post.type === 'VIDEO' ? <Video className="h-4 w-4" /> : <Type className="h-4 w-4" />}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-zinc-800 dark:text-zinc-200">{post.text || kind}</p>
        <p className="text-xs text-zinc-500">
          {kind} · {post.channel?.name ?? 'Canal'} · {when}
          {post.createdByName ? ` · ${post.createdByName}` : ''}
        </p>
        {post.status === 'SENT' && (
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-zinc-600 dark:text-zinc-400">
            {typeof post.sendInfo?.selectedCount === 'number' && (
              <span title="Contatos para quem o WhatsApp entregou o story">
                📤 Enviado para <b>{post.sendInfo.selectedCount}</b>
                {typeof post.sendInfo.audienceCount === 'number' && post.sendInfo.audienceCount > post.sendInfo.selectedCount
                  ? ` de ${post.sendInfo.audienceCount}`
                  : ''}{' '}
                contatos
              </span>
            )}
            <span title="Pessoas que responderam ao story (as respostas aparecem nas conversas)">
              💬 <b>{post.replyCount ?? 0}</b> {post.replyCount === 1 ? 'resposta' : 'respostas'}
            </span>
            {post.sendInfo?.privacyType && (
              <span title="Privacidade de status configurada no celular do número">
                🔒 {PRIVACY_LABEL[post.sendInfo.privacyType] ?? post.sendInfo.privacyType}
              </span>
            )}
          </p>
        )}
        {post.status === 'FAILED' && post.error && (
          <p className="truncate text-xs text-red-600 dark:text-red-400">{post.error}</p>
        )}
      </div>
      {post.status === 'SENT' ? (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-label="Publicado" />
      ) : (
        <AlertCircle className="h-4 w-4 shrink-0 text-red-500" aria-label="Falhou" />
      )}
    </li>
  );
}
