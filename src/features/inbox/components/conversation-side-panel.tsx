'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Image as ImageIcon, Loader2, Search, Video, X } from 'lucide-react';
import { inboxService, type Message } from '../services/inbox.service';
import { useResolvedMedia } from '../hooks/use-resolved-media';
import { downloadMediaFile, mediaFilename } from './media-bubbles';
import { previewFromMessage } from './reply-quote';

export type SidePanelMode = 'search' | 'media';

interface Props {
  conversationId: string;
  mode: SidePanelMode;
  onModeChange: (m: SidePanelMode) => void;
  onClose: () => void;
  onJump: (messageId: string) => void;
}

const fmt = (d: string) =>
  new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });

/**
 * Painel lateral da conversa:
 *  - Buscar: acha texto, legenda ou nome de arquivo em toda a conversa
 *    (inclusive mensagens antigas ainda não carregadas no chat).
 *  - Arquivos: galeria de fotos/vídeos + lista de documentos, com download.
 */
export function ConversationSidePanel({ conversationId, mode, onModeChange, onClose, onJump }: Props) {
  return (
    <aside className="absolute inset-y-0 right-0 z-30 flex w-full max-w-sm flex-col border-l border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center gap-1 border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
        {(
          [
            ['search', 'Buscar', Search],
            ['media', 'Arquivos e mídias', ImageIcon],
          ] as const
        ).map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            onClick={() => onModeChange(value)}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm ${
              mode === value
                ? 'bg-primary/10 font-medium text-primary'
                : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={onClose}
          className="ml-auto rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800"
          aria-label="Fechar painel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {mode === 'search' ? (
          <SearchTab conversationId={conversationId} onJump={onJump} />
        ) : (
          <MediaTab conversationId={conversationId} onJump={onJump} />
        )}
      </div>
    </aside>
  );
}

function SearchTab({ conversationId, onJump }: { conversationId: string; onJump: (id: string) => void }) {
  const [term, setTerm] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebounced(term.trim()), 300);
    return () => clearTimeout(t);
  }, [term]);

  const { data, isFetching } = useQuery({
    queryKey: ['conv-search', conversationId, debounced],
    queryFn: () => inboxService.getMessages(conversationId, 1, 100, { q: debounced }),
    enabled: debounced.length >= 2,
  });
  const results = [...(data?.messages ?? [])].reverse();

  return (
    <div className="p-3">
      <div className="flex items-center gap-2 rounded-md border border-zinc-300 bg-white px-2.5 focus-within:ring-2 focus-within:ring-primary dark:border-zinc-700 dark:bg-zinc-900">
        <Search className="h-4 w-4 shrink-0 text-zinc-400" />
        <input
          autoFocus
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Ex: A3, orçamento, 300"
          className="w-full bg-transparent py-2 text-sm focus:outline-none dark:text-zinc-100"
        />
        {isFetching && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-zinc-400" />}
      </div>
      {debounced.length < 2 ? (
        <p className="mt-4 text-center text-xs text-zinc-500">Digite pelo menos 2 letras.</p>
      ) : !isFetching && results.length === 0 ? (
        <p className="mt-4 text-center text-xs text-zinc-500">Nada encontrado para “{debounced}”.</p>
      ) : (
        <>
          {data && data.pagination?.total > results.length && (
            <p className="mt-2 text-[11px] text-zinc-500">Mostrando os {results.length} mais recentes de {data.pagination.total}.</p>
          )}
          <ul className="mt-2 divide-y divide-zinc-100 dark:divide-zinc-800">
            {results.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => onJump(m.id)}
                  className="w-full px-1 py-2 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900"
                >
                  <p className="text-[11px] text-zinc-500">
                    {m.direction === 'INBOUND' ? m.senderName || 'Cliente' : m.sender?.name || 'Você'} · {fmt(m.createdAt)}
                  </p>
                  <p className="line-clamp-3 text-sm text-zinc-800 dark:text-zinc-200">
                    <Highlight text={previewFromMessage(m)} term={debounced} />
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Highlight({ text, term }: { text: string; term: string }) {
  if (!term) return <>{text}</>;
  const lower = text.toLowerCase();
  const t = term.toLowerCase();
  const parts: React.ReactNode[] = [];
  let i = 0;
  let k = 0;
  while (true) {
    const at = lower.indexOf(t, i);
    if (at < 0) break;
    parts.push(text.slice(i, at));
    parts.push(
      <mark key={k++} className="rounded bg-amber-200 px-0.5 text-inherit dark:bg-amber-500/40">
        {text.slice(at, at + term.length)}
      </mark>,
    );
    i = at + term.length;
  }
  parts.push(text.slice(i));
  return <>{parts}</>;
}

function MediaTab({ conversationId, onJump }: { conversationId: string; onJump: (id: string) => void }) {
  const { data: visual, isLoading: l1 } = useQuery({
    queryKey: ['conv-media', conversationId, 'visual'],
    queryFn: () => inboxService.getMessages(conversationId, 1, 120, { types: ['IMAGE', 'VIDEO'] }),
  });
  const { data: docs, isLoading: l2 } = useQuery({
    queryKey: ['conv-media', conversationId, 'docs'],
    queryFn: () => inboxService.getMessages(conversationId, 1, 120, { types: ['DOCUMENT'] }),
  });
  const media = [...(visual?.messages ?? [])].reverse();
  const files = [...(docs?.messages ?? [])].reverse();

  if (l1 || l2) {
    return (
      <div className="flex justify-center p-6">
        <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
      </div>
    );
  }
  if (media.length === 0 && files.length === 0) {
    return <p className="p-6 text-center text-sm text-zinc-500">Nenhuma foto, vídeo ou arquivo nesta conversa.</p>;
  }

  return (
    <div className="space-y-4 p-3">
      {media.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
            Fotos e vídeos ({visual?.pagination?.total ?? media.length})
          </h3>
          <div className="grid grid-cols-3 gap-1.5">
            {media.map((m) => (
              <MediaTile key={m.id} message={m} onJump={onJump} />
            ))}
          </div>
        </section>
      )}
      {files.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
            Arquivos ({docs?.pagination?.total ?? files.length})
          </h3>
          <ul className="space-y-1">
            {files.map((m) => (
              <DocRow key={m.id} message={m} onJump={onJump} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function MediaTile({ message, onJump }: { message: Message; onJump: (id: string) => void }) {
  const { url } = useResolvedMedia(message, { mode: 'eager' });
  return (
    <div className="group relative aspect-square overflow-hidden rounded-md bg-zinc-100 dark:bg-zinc-800">
      <button type="button" onClick={() => onJump(message.id)} className="h-full w-full" title={fmt(message.createdAt)}>
        {url ? (
          message.type === 'VIDEO' ? (
            <video src={url} muted preload="metadata" className="h-full w-full object-cover" />
          ) : (
            <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
          )
        ) : (
          <span className="flex h-full items-center justify-center text-zinc-400">
            {message.type === 'VIDEO' ? <Video className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />}
          </span>
        )}
      </button>
      {message.type === 'VIDEO' && (
        <Video className="pointer-events-none absolute bottom-1 left-1 h-3.5 w-3.5 text-white drop-shadow" />
      )}
      {url && (
        <button
          type="button"
          onClick={() => void downloadMediaFile(url, mediaFilename(message))}
          className="absolute right-1 top-1 rounded-full bg-black/55 p-1 text-white opacity-0 hover:bg-black/75 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
          aria-label="Baixar"
          title="Baixar"
        >
          <Download className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

function DocRow({ message, onJump }: { message: Message; onJump: (id: string) => void }) {
  const { url, retry } = useResolvedMedia(message);
  const name = (message.content?.fileName as string | undefined) || 'Documento';
  const download = async () => {
    const target = url || (await retry());
    if (target) await downloadMediaFile(target, name);
  };
  return (
    <li className="flex items-center gap-2 rounded-md px-1 py-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900">
      <FileText className="h-5 w-5 shrink-0 text-zinc-400" />
      <button type="button" onClick={() => onJump(message.id)} className="min-w-0 flex-1 text-left">
        <p className="truncate text-sm text-zinc-800 dark:text-zinc-200">{name}</p>
        <p className="text-[11px] text-zinc-500">
          {message.direction === 'INBOUND' ? 'Cliente' : 'Você'} · {fmt(message.createdAt)}
        </p>
      </button>
      <button
        type="button"
        onClick={() => void download()}
        className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
        aria-label={`Baixar ${name}`}
        title="Baixar"
      >
        <Download className="h-4 w-4" />
      </button>
    </li>
  );
}
