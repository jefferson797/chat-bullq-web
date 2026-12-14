'use client';

import { Reply } from 'lucide-react';
import { useResolvedMedia } from '../hooks/use-resolved-media';
import type { Message, ReplyContext } from '../services/inbox.service';

/**
 * Caixinha de citação em cima da bolha: "respondeu a esta mensagem".
 *
 * Funciona nos dois sentidos — operador respondendo pela UI e cliente
 * respondendo pelo WhatsApp (segura a foto → Responder → "imprime essa").
 * Quando a mensagem citada está carregada na conversa, usamos ela direto
 * (inclusive pra mostrar a miniatura da foto/vídeo). Isso também cobre
 * mensagens antigas que só guardaram o ID externo da citada.
 */
interface ReplyQuoteProps {
  replyTo: ReplyContext;
  original?: Message;
  isOutbound: boolean;
  contactName?: string | null;
  onJump?: (messageId: string) => void;
}

const TYPE_LABELS: Record<string, string> = {
  IMAGE: '📷 Foto',
  VIDEO: '🎥 Vídeo',
  AUDIO: '🎤 Áudio',
  DOCUMENT: '📄 Documento',
  STICKER: 'Figurinha',
  LOCATION: '📍 Localização',
};

export function previewFromMessage(m: Message): string {
  const c = m.content ?? {};
  const text = (typeof c.text === 'string' && c.text.trim()) || (typeof c.caption === 'string' && c.caption.trim()) || '';
  const label = TYPE_LABELS[m.type];
  if (label && text) return `${label} · ${text}`;
  if (label) return label;
  if (text) return text;
  return `[${m.type.toLowerCase()}]`;
}

function senderFromMessage(m: Message, contactName?: string | null): string {
  if (m.direction === 'INBOUND') return m.senderName || contactName || 'Cliente';
  return m.sender?.name || m.senderName || 'Você';
}

export function ReplyThumb({ message }: { message: Message }) {
  const { url } = useResolvedMedia(message, { mode: 'eager' });
  if (!url) {
    return <div className="h-10 w-10 shrink-0 rounded bg-zinc-200 dark:bg-zinc-700" aria-hidden />;
  }
  if (message.type === 'VIDEO') {
    return <video src={url} muted preload="metadata" className="h-10 w-10 shrink-0 rounded object-cover" />;
  }
  return <img src={url} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded object-cover" />;
}

export function ReplyQuote({ replyTo, original, isOutbound, contactName, onJump }: ReplyQuoteProps) {
  const targetId = original?.id ?? replyTo.messageId;
  const senderName = original ? senderFromMessage(original, contactName) : replyTo.senderName;
  const previewText = original
    ? previewFromMessage(original)
    : replyTo.previewText ?? (replyTo.missing || replyTo.externalMessageId ? 'Mensagem anterior (fora do histórico carregado)' : undefined);

  if (!senderName && !previewText) return null;

  const showThumb = !!original && (original.type === 'IMAGE' || original.type === 'VIDEO' || original.type === 'STICKER');

  return (
    <button
      type="button"
      onClick={() => targetId && onJump?.(targetId)}
      disabled={!targetId}
      title={targetId ? 'Ir para a mensagem respondida' : undefined}
      className={`mb-1 flex w-full items-center gap-2 rounded-md border-l-2 border-primary px-2 py-1 text-left text-xs ${
        isOutbound
          ? 'bg-primary/10 text-primary-foreground/80'
          : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800/70 dark:text-zinc-300 dark:hover:bg-zinc-800'
      } ${targetId ? 'cursor-pointer' : 'cursor-default'}`}
    >
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-[10px] font-semibold opacity-80">
          <Reply className="h-3 w-3" />
          {senderName ?? 'Respondeu'}
        </p>
        {previewText && <p className="mt-0.5 truncate">{previewText}</p>}
      </div>
      {showThumb && original && <ReplyThumb message={original} />}
    </button>
  );
}
