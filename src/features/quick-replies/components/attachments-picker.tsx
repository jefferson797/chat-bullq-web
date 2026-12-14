'use client';

import { useRef, useState } from 'react';
import { FileText, Loader2, Paperclip, Video, X } from 'lucide-react';
import { toast } from 'sonner';
import { inboxService } from '@/features/inbox/services/inbox.service';
import type { QuickReplyAttachment } from '../services/quick-replies.service';

const MAX = 5;

export function attachmentFromUpload(
  up: { url: string; mimeType: string; size: number; filename: string },
  file: File,
): QuickReplyAttachment {
  const mime = up.mimeType || file.type || '';
  return {
    type: mime.startsWith('image/') ? 'IMAGE' : mime.startsWith('video/') ? 'VIDEO' : 'DOCUMENT',
    url: up.url,
    mimeType: mime,
    fileName: up.filename || file.name,
    size: up.size,
  };
}

/** Miniaturas dos anexos de uma resposta rápida (com X opcional). */
export function AttachmentChips({
  items,
  onRemove,
}: {
  items: QuickReplyAttachment[];
  onRemove?: (index: number) => void;
}) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((a, i) => (
        <div
          key={`${a.url}-${i}`}
          className="relative flex h-14 items-center gap-2 overflow-hidden rounded-md border border-zinc-200 bg-white pr-2 dark:border-zinc-700 dark:bg-zinc-800"
          title={a.fileName}
        >
          {a.type === 'IMAGE' ? (
            <img src={a.url} alt="" className="h-14 w-14 object-cover" />
          ) : (
            <span className="flex h-14 w-10 items-center justify-center text-zinc-400">
              {a.type === 'VIDEO' ? <Video className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
            </span>
          )}
          {a.type !== 'IMAGE' && (
            <span className="max-w-[140px] truncate text-xs text-zinc-600 dark:text-zinc-300">{a.fileName}</span>
          )}
          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(i)}
              className="absolute right-0.5 top-0.5 rounded-full bg-black/55 p-0.5 text-white hover:bg-black/75"
              aria-label={`Remover ${a.fileName ?? 'anexo'}`}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/** Lista editável + botão "Anexar" que sobe o arquivo e devolve a URL. */
export function AttachmentsPicker({
  value,
  onChange,
}: {
  value: QuickReplyAttachment[];
  onChange: (next: QuickReplyAttachment[]) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const add = async (files: File[]) => {
    const room = MAX - value.length;
    if (room <= 0) {
      toast.error(`Máximo de ${MAX} anexos por resposta.`);
      return;
    }
    setUploading(true);
    const added: QuickReplyAttachment[] = [];
    for (const f of files.slice(0, room)) {
      try {
        const up = await inboxService.uploadMedia(f);
        added.push(attachmentFromUpload(up, f));
      } catch (err: any) {
        toast.error(`${f.name}: ${err?.response?.data?.message || err?.message || 'erro no upload'}`);
      }
    }
    setUploading(false);
    if (added.length) onChange([...value, ...added]);
  };

  return (
    <div className="space-y-2">
      <AttachmentChips items={value} onRemove={(i) => onChange(value.filter((_, k) => k !== i))} />
      <input
        ref={ref}
        type="file"
        multiple
        accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          void add(files);
        }}
      />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        disabled={uploading || value.length >= MAX}
        className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
      >
        {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Paperclip className="h-3.5 w-3.5" />}
        {uploading ? 'Enviando…' : 'Anexar foto ou arquivo'}
      </button>
    </div>
  );
}
